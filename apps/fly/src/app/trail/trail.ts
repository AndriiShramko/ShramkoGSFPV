// The page's event trail (lane m92-log, the owner's message 92: "if you do not find it in the log, the log is bad"): what the
// pilot did, what the page showed and where the drone was, so a bug report can be replayed step by step. It lives in memory
// and leaves the page only inside a bug report whose sender ticked the box (app/diagnostics.ts).
//
// This file is the core: the ring, the poses, the sections and the privacy rule; no DOM. What fills it:
//   trail/page.ts    keys, buttons, fields, dialogs, the lines shown, focus, pointer lock, gamepads
//   trail/flight.ts  scenes, arming, crashes, starts, pauses, walls, the course on screen, the pose once a second
//   trail/editor.ts  the course editor's events (course/editor/seam.ts)
//   app/keys.ts      the action a key ran; app/diagnostics.ts errors and warnings
//
// A module with a record of its own adds a named section, one call: trail.section('generator', () => ring). It is asked when
// a report is made and becomes the report's field of that name. The reader: tools/bench/scripts/report-read.mjs.
//
// Privacy: never a letter typed into a text field, never an e-mail address, never a person's name. `typed()` takes what a field
// holds only to cut it out of everything else; scrub() runs when an event is added and again when the trail is read.

export const TRAIL_FORMAT = 'gsfpv-trail/1';
export const TRAIL_MAX_EVENTS = 3000;
export const TRAIL_MAX_MS = 15 * 60_000;
/** one pose a second for the last 3 minutes */
export const POSES_MAX = 180;
/** an event's data above this is replaced by its size */
export const EVENT_MAX_CHARS = 2000;
/** a section above this is replaced by its size: one module cannot push the rest out of the report */
export const SECTION_MAX_CHARS = 60_000;

export type TrailKind = 'page' | 'scene' | 'key' | 'press' | 'button' | 'value' | 'field' | 'dialog' | 'line' | 'course' | 'editor' | 'fly' | 'pause' | 'walls' | 'input' | 'focus' | 'error';
export type TrailData = Readonly<Record<string, unknown>>;

/** The drone in the flown frame: x, y, z (m), heading and pitch (degrees), speed (m/s). */
export type TrailPose = readonly [number, number, number, number, number, number];

export interface TrailEvent {
    /** ms since the page was opened */
    readonly t: number;
    readonly k: TrailKind;
    /** what it was: an action, a button's id, a text's key, a dialog's name */
    readonly n: string;
    /** where the drone was; absent before a flight */
    readonly at?: TrailPose;
    readonly d?: TrailData;
    /** how many times in a row (errors), and when last */
    x?: number;
    last?: number;
}

export interface TrailReport {
    readonly format: typeof TRAIL_FORMAT;
    /** when the page was opened, and the page's clock when the report was made */
    readonly openedAt: string;
    readonly nowMs: number;
    readonly events: readonly TrailEvent[];
    /** events the ring let go (older than 15 minutes, or more than 3000) */
    readonly dropped: number;
    /** what the trail's own work took since the page was opened, ms (timed()) */
    readonly costMs: number;
    /** the longest single piece of that work, ms: a hitch would show here */
    readonly worstMs: number;
    readonly poseFields: readonly string[];
    readonly poses: readonly (readonly number[])[];
    /** the end of the trail of the page before this one in the same tab (a reload) */
    readonly before?: unknown;
}

const EMAIL = /[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[^\s@<>"'(),;:]{2,}/g;
/** a text's arguments that name a person */
const PERSON_ARGS = new Set(['nick', 'who', 'email', 'contact']);
/** what the pilot does: the state he does it in is written down before it */
const PILOT: ReadonlySet<TrailKind> = new Set<TrailKind>(['key', 'press', 'button']);
const TYPED_KEPT = 100;
const TYPED_MIN = 3;

const round = (v: number, k: number): number => Math.round(v * k) / k;
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class Trail {
    private ring: TrailEvent[] = [];
    private gone = 0;
    private cost = 0;
    private worst = 0;
    private poses: number[][] = [];
    private pose: (() => TrailPose | null) | null = null;
    private readonly makers = new Map<string, () => unknown>();
    private readonly flushers = new Set<() => void>();
    private readonly lookers = new Set<() => void>();
    private looking = false;
    /** what text fields hold or held, only to cut it out; the pattern is rebuilt when it changes */
    private readonly secrets = new Map<string, string>();
    private secretRe: RegExp | null = null;
    private before: unknown = undefined;
    private readonly now: () => number;
    private readonly openedAt: string;

    constructor(now: () => number = () => performance.now(), wall: () => number = Date.now) {
        this.now = now;
        this.openedAt = new Date(wall() - now()).toISOString();
    }

    add(k: TrailKind, n: string, d?: TrailData): void {
        if (PILOT.has(k)) this.look();
        const t = Math.round(this.now());
        const at = this.poseNow();
        this.ring.push({ t, k, n: this.scrubText(n), ...(at ? { at } : {}), ...(d ? { d: this.bounded(d) } : {}) });
        this.trim(t);
    }

    /** An error or a warning; the same one again within the last few events is counted, not repeated. */
    error(n: string, text: string): void {
        const msg = this.scrubText(text);
        for (let i = this.ring.length - 1; i >= Math.max(0, this.ring.length - 8); i--) {
            const e = this.ring[i]!;
            if (e.k !== 'error' || e.n !== n || e.d?.text !== msg) continue;
            e.x = (e.x ?? 1) + 1;
            e.last = Math.round(this.now());
            return;
        }
        this.add('error', n, { text: msg });
    }

    /** Where the drone is, asked at every event; null takes it away. */
    setPose(f: (() => TrailPose | null) | null): void {
        this.pose = f;
    }

    /** The once-a-second pose (trail/flight.ts). `armed` 1 or 0. */
    keepPose(armed: number): void {
        const at = this.poseNow();
        if (!at) return;
        this.poses.push([Math.round(this.now()), ...at, armed]);
        if (this.poses.length > POSES_MAX) this.poses.shift();
    }

    /** A module's own record as the report's field `name`; the returned function takes it out. The last one given stands. */
    section(name: string, make: () => unknown): () => void {
        this.makers.set(name, make);
        return () => { if (this.makers.get(name) === make) this.makers.delete(name); };
    }

    /** Runs a watcher's work and counts its time: what the trail costs is in every report. */
    timed(f: () => void): void {
        const t = this.now();
        f();
        const took = this.now() - t;
        this.cost += took;
        this.worst = Math.max(this.worst, took);
    }

    /**
     * A state that is only looked at now and then (the course on screen, the walls): `f` writes down what changed. It also runs
     * before every key and button and before the trail is read, so a course stands before the key pressed after it came.
     */
    watch(f: () => void): () => void {
        this.lookers.add(f);
        return () => { this.lookers.delete(f); };
    }

    private look(): void {
        if (this.looking || this.lookers.size === 0) return;
        this.looking = true;
        try {
            this.timed(() => { for (const f of this.lookers) f(); });
        } finally {
            this.looking = false;
        }
    }

    /** Called before the trail is read: a watcher writes down what it still counts. */
    beforeRead(f: () => void): () => void {
        this.flushers.add(f);
        return () => { this.flushers.delete(f); };
    }

    /** What the text field `field` holds now. It is never kept in the trail: it is cut out of everything the trail keeps. */
    typed(field: string, value: string): void {
        const v = value.trim().slice(0, 2000);
        const short = v.length < TYPED_MIN || /^[\d\s.,-]{1,5}$/.test(v);
        if (short) return;
        // a value that grew letter by letter replaces itself; another value of the same field is one more to cut out
        const had = this.secrets.get(field);
        if (had === v) return;
        this.secrets.delete(field);
        if (had !== undefined && !v.startsWith(had) && ![...this.secrets.values()].some((s) => s.startsWith(had))) this.secrets.set(`#${had}`, had);
        this.secrets.set(field, v);
        while (this.secrets.size > TYPED_KEPT) this.secrets.delete(this.secrets.keys().next().value!);
        this.secretRe = null;
    }

    /** The named sections, for the report's top level. */
    sections(): Record<string, unknown> {
        const out: Record<string, unknown> = {};
        for (const [name, make] of this.makers) {
            try {
                const v = this.scrub(make());
                const chars = JSON.stringify(v)?.length ?? 0;
                out[name] = chars > SECTION_MAX_CHARS ? { omitted: 'too long', chars } : v;
            } catch (e) {
                out[name] = { failed: this.scrubText(String(e)) };
            }
        }
        return out;
    }

    report(): TrailReport {
        this.look();
        for (const f of this.flushers) f();
        const nowMs = Math.round(this.now());
        this.trim(nowMs);
        return {
            format: TRAIL_FORMAT, openedAt: this.openedAt, nowMs,
            events: this.ring.map((e) => this.scrub(e) as TrailEvent),
            dropped: this.gone,
            costMs: Math.round(this.cost * 10) / 10,
            worstMs: Math.round(this.worst * 10) / 10,
            poseFields: ['t', 'x', 'y', 'z', 'heading', 'pitch', 'speed', 'armed'],
            poses: this.poses.map((p) => [...p]),
            ...(this.before === undefined ? {} : { before: this.before })
        };
    }

    /** The trail's end for the next page of this tab: the newest events that fit in `maxChars`. */
    tail(maxEvents: number, maxChars: number): string {
        const r = this.report();
        let n = Math.min(maxEvents, r.events.length);
        for (;;) {
            const s = JSON.stringify({ openedAt: r.openedAt, nowMs: r.nowMs, events: r.events.slice(r.events.length - n) });
            if (s.length <= maxChars || n === 0) return s;
            n = Math.floor(n / 2);
        }
    }

    /** What the page before this one left (trail/page.ts reads it from the tab's session storage). */
    setBefore(v: unknown): void {
        this.before = v;
    }

    /** Every string of `v` without what was typed, without e-mail addresses and without persons' names. */
    scrub(v: unknown): unknown {
        if (typeof v === 'string') return this.scrubText(v);
        if (Array.isArray(v)) return v.map((x) => this.scrub(x));
        if (v && typeof v === 'object') {
            const out: Record<string, unknown> = {};
            for (const [k, x] of Object.entries(v)) out[k] = PERSON_ARGS.has(k) && typeof x === 'string' ? '[name]' : this.scrub(x);
            return out;
        }
        return v;
    }

    private scrubText(s: string): string {
        const a = s.includes('@') ? s.replace(EMAIL, '[e-mail]') : s;
        const re = this.secretPattern();
        return re ? a.replace(re, '[typed]') : a;
    }

    /** the typed values as whole words, the longest first; null without any */
    private secretPattern(): RegExp | null {
        if (this.secrets.size === 0) return null;
        if (!this.secretRe) {
            const parts = [...new Set(this.secrets.values())].sort((a, b) => b.length - a.length).map(escapeRe);
            this.secretRe = new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join('|')})(?![\\p{L}\\p{N}])`, 'gu');
        }
        return this.secretRe;
    }

    private bounded(d: TrailData): TrailData {
        const s = this.scrub(d) as TrailData;
        const chars = JSON.stringify(s).length;
        return chars > EVENT_MAX_CHARS ? { omitted: 'too long', chars } : s;
    }

    private poseNow(): TrailPose | null {
        const p = this.pose?.() ?? null;
        return p ? [round(p[0], 100), round(p[1], 100), round(p[2], 100), Math.round(p[3]), Math.round(p[4]), round(p[5], 10)] : null;
    }

    private trim(now: number): void {
        let n = Math.max(0, this.ring.length - TRAIL_MAX_EVENTS);
        while (n < this.ring.length && now - this.ring[n]!.t > TRAIL_MAX_MS) n++;
        if (n === 0) return;
        this.ring.splice(0, n);
        this.gone += n;
    }
}

/** The page's one trail. */
export const trail = new Trail();
