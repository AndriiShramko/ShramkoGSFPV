// Lane m93-paths: the path walker's eyes inside the page. `install` runs before the page's own code (addInitScript): it keeps the
// frames, the progress line and the drone's first flown pose, and answers `window.__walk.read()`. It only reads the page's
// hook and its elements; the one write is `place` (the drone at a free place, the pilot's flight there without the minutes).
import type { Own } from './answers';
import type { Pose } from './rules';

export interface PageState {
    status: string | null;
    /** the state of docs/course-flows.md section 1 */
    kind: 'loading' | 'flying' | 'menu' | 'dialog' | 'noroom' | 'making' | 'editor' | 'edfly' | 'question' | 'form' | 'window' | 'crash';
    lock: boolean; text: boolean; paused: boolean; windows: string[];
    editor: { open: boolean; flying: boolean; selected: number; changed: boolean; said: string; eye: number[] | null } | null;
    on: boolean; source: string; id: string | null; seed: number | null; gates: number; serverTracks: number; saved: string | null;
    problem: string | null; progress: string | null; box: string | null;
    /** the scan has no walls yet and the page builds them: a course asked for now waits behind the walls box, which shows it */
    wallsBusy: boolean;
    /** gates as drawn (flown frame) and as the course file holds them (scan frame) */
    flown: Pose[]; scan: Pose[] | null;
    drone: Pose | null; spawn: number[] | null; size: number | null;
    bounds: { min: number[]; max: number[] } | null;
    link: string | null; url: string; messages: string[]; store: Record<string, string>;
}

export interface Probe { frames: { worst: number; at: number }; progress: { t: number; text: string | null }[]; flown: { pose: Pose; at: number } | null }

/** Runs in the page: no import, no outer name. `readOnly`: the site's own (a real pilot may be in a room there). */
export function install(readOnly = false): void {
    const w = window as unknown as Record<string, any>;
    if (w.__walk || window.top !== window) return;
    // what leaves a page past the routes of the driver (explore-paths.ts openBrowser): none of it on a site that is only read. The page
    // has a usage note (app/env.ts, sendBeacon); it has no EventSource, no WebRTC and no WebTransport today, and gets none here
    if (readOnly) {
        Object.defineProperty(Navigator.prototype, 'sendBeacon', { value: () => true, configurable: true });
        for (const k of ['EventSource', 'RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) Object.defineProperty(w, k, { value: undefined, configurable: true });
    }
    // checkVisibility, not getClientRects alone: Chrome lays out what stands in a closed <details>, and a pilot does not see it
    const vis = (e: Element): boolean => e.getClientRects().length > 0 && e.checkVisibility({ visibilityProperty: true });
    const all = (s: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(s)].filter(vis);
    const g = (): any => w.__gsfpv ?? {};
    const nameOf = (e: HTMLElement): string => {
        const d = e.dataset;
        for (const k of ['action', 'top', 'bar', 'item', 'add', 'ask', 'exit', 'share', 'testid'] as const) if (d[k]) return `${k}=${d[k]}`;
        return `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`;
    };
    /** the windows over the flight; what stands on the flight screen all the time is no window */
    const STANDING = /walls-menu|voxpanel|course-hud|(^| )ce-(?!exit-ask)|cl-edge|course-editor|test-mode/;
    /** a button behind an open window is not there for a pilot: no overlap to report, nothing to press */
    const under = (e: Element, top: Element | null): boolean => { const p = top?.closest('.panel, .screen, [role=dialog], .life-ask, .life-ask-back'); return !!p && !p.contains(e) && !STANDING.test(p.className); };
    const windows = (): string[] => all('.panel, .screen, [role=dialog], .life-ask, .ce-exit-ask').filter((e) => !STANDING.test(e.className) && !e.closest('.course-editor'))
        .map((e) => e.dataset.testid || String(e.className).replace(/\b(interactive|panel|screen)\b/g, '').trim().split(/\s+/).join('.') || 'window');
    const drone = (): Pose | null => {
        const s = g().session?.runner?.sim?.s;
        return s ? { pos: [s[0], s[1], s[2]], quat: [s[6], s[7], s[8], s[9]] } : null;
    };
    const plain = (q: any): Pose => ({ pos: [...q.pos], quat: [...q.quat] });
    const P = { worst: 0, at: 0, progress: [] as { t: number; text: string | null }[], flown: null as { pose: Pose; at: number } | null, armed: false };
    let last = performance.now();
    const frame = (now: number): void => {
        if (now - last > P.worst && document.visibilityState === 'visible') [P.worst, P.at] = [now - last, now];
        last = now;
        if (P.armed && !P.flown) {
            const c = g().course;
            const pose = drone();
            if (pose && c && (c.editor?.open ? c.editor.flying : true) && !g().session?.paused) P.flown = { pose, at: now };
        }
        requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setInterval(() => {
        const text = g().course?.progress ?? null;
        const p = P.progress;
        if (text !== null || (p.length && p[p.length - 1]!.text !== null)) p.push({ t: performance.now(), text });
    }, 200);

    /** what the pilot can see change: every element's own words and state, by its kind */
    const look = (): string[] => {
        const out: string[] = [];
        for (const e of document.querySelectorAll<HTMLElement>('body *')) {
            if (!vis(e) || e.tagName === 'SCRIPT' || e.tagName === 'STYLE') continue;
            let own = '';
            for (const n of e.childNodes) if (n.nodeType === 3) own += n.textContent;
            const a = ['aria-pressed', 'aria-checked', 'aria-expanded', 'aria-selected', 'open', 'disabled'].map((k) => e.getAttribute(k) ?? '').join(',');
            const v = 'value' in e ? String((e as HTMLInputElement).value) + ((e as HTMLInputElement).checked ?? '') : '';
            if (own.trim() || v || a.length > 5 || e.matches('button,.panel,.screen,.msg')) out.push(`${nameOf(e)}|${e.className}|${a}|${own.trim()}|${v}`);
        }
        const s = g();
        const r = (x: number[] | null | undefined): string => (x ? x.map((n) => n.toFixed(1)).join() : '');
        const c = s.course ?? {};
        out.push(`@url|${location.href}`, `@full|${!!document.fullscreenElement}`, `@paused|${s.session?.paused}`, `@spawn|${r(s.session?.spawn)}`, `@size|${s.session?.transform?.s}`,
            `@eye|${r(c.editor?.view?.eye)}|${r(c.editor?.view?.look)}`, `@course|${c.on}${c.seed}${c.gates}${c.track?.id}${c.editor?.selected}`, `@pose|${JSON.stringify(c.editor?.pose ?? null)}`,
            `@scan|${JSON.stringify(scan())}`, `@said|${c.editor?.said ?? ''}`, `@drone|${r(drone()?.pos)}`, `@store|${JSON.stringify({ ...localStorage })}`);
        return out;
    };
    const scan = (): Pose[] | null => {
        try { return (g().course?.shareTrack?.() as any)?.gates?.map(plain) ?? null; } catch { return null; }
    };
    const kind = (win: string[]): PageState['kind'] => {
        const s = g();
        const c = s.course;
        if (s.status !== 'ready') return 'loading';
        if (s.crash?.active) return 'crash';
        if (all('.life-ask, .life-ask-back, .ce-exit-ask').length) return 'question';
        if (all('[data-testid=gen-dialog]').length) return 'dialog';
        if (all('.panel.feedback').length) return 'form';
        if (all('[data-action="pause.continue"]').length) return 'menu';
        if (win.length) return all('[data-testid=gen-noroom]').length && win.length === 1 ? 'noroom' : 'window';
        if (all('[data-testid=gen-noroom]').length) return 'noroom';
        if (c?.progress) return 'making';
        if (c?.editor?.open) return c.editor.flying ? 'edfly' : 'editor';
        return 'flying';
    };
    const bounds = (): PageState['bounds'] => {
        const c = g().session?.collision;
        const v = c?.voxelResolution ?? c?._voxelResolution;
        if (!c || typeof c._gridMinX !== 'number' || !v) return null;
        const min = [c._gridMinX, c._gridMinY, c._gridMinZ];
        const max = [min[0] + c._numVoxelsX * v, min[1] + c._numVoxelsY * v, min[2] + c._numVoxelsZ * v];
        // a scan's walls answer in the page's frame but keep their grid in the file's own (x and y turned about): the subclass of
        // the vendored collision, known by a second isFreeAt below its own
        const base = Object.getPrototypeOf(Object.getPrototypeOf(c));
        return typeof base?.isFreeAt === 'function' ? { min: [-max[0], -max[1], min[2]], max: [-min[0], -min[1], max[2]] } : { min, max };
    };
    /** links out, files, downloads and what loads another scene are not pressed; on a site that is only read no room either: joining or
     *  making one speaks to the room's server, and a real pilot may sit there */
    const NO = /export|import|folder|download|bake|walls-clear|cinema|rec-|record|fullscreen|scene|open-link|share=|flyBySound|sonic|lesson|video|radio|language|reload|messages?-send|library/i;
    const never = (name: string): boolean => NO.test(name) || (readOnly && /rooms-/.test(name));
    /** where a pilot presses a button: its middle, or where it looks out from under a window that lies over its middle */
    const spot = (e: HTMLElement): { x: number; y: number; top: HTMLElement | null } => {
        const b = e.getBoundingClientRect();
        const to = (k: number, m: number): { x: number; y: number; top: HTMLElement | null } => {
            const [x, y] = [b.left + b.width * k, b.top + b.height * m];
            return { x, y, top: document.elementFromPoint(x, y) as HTMLElement | null };
        };
        const mid = to(0.5, 0.5);
        if (!under(e, mid.top)) return mid;
        for (const k of [0.15, 0.85, 0.5]) for (const m of [0.5, 0.2, 0.8]) { const p = to(k, m); if (p.top && e.contains(p.top)) return p; }
        return mid;
    };
    const behind = (e: HTMLElement): boolean => under(e, spot(e).top);
    const pressable = (off: boolean): string[] => [...new Set(all('button, summary, [role=button]').filter((e) => !!(e as HTMLButtonElement).disabled === off && !behind(e) && !e.closest('a[href]') && !never(nameOf(e))).map(nameOf))];
    /** the button a press is about (`mark`), so that `own` tells of the same one afterwards */
    let marked: { e: HTMLElement; name: string; one: boolean } | null = null;
    const stateOf = (e: HTMLElement): string => [e.className, ...['aria-pressed', 'aria-checked', 'aria-expanded', 'aria-selected', 'aria-current'].map((k) => e.getAttribute(k) ?? ''), e.tagName === 'SUMMARY' ? !!(e.parentElement as HTMLDetailsElement | null)?.open : ''].join('|');
    /** the button a click is meant for (`at`) and whether the press reached it (null: no press since): the row jumps while a course is made */
    let aimed: HTMLElement | null = null;
    let landed: boolean | null = null;
    window.addEventListener('pointerdown', (ev) => { if (aimed) landed = ev.target instanceof Node && (aimed.contains(ev.target) || ev.target.contains(aimed)); }, true);
    w.__walk = {
        landed: (): boolean | null => landed,
        look,
        mark(name: string): boolean {
            const same = all('button, summary, [role=button]').filter((x) => nameOf(x) === name && !(x as HTMLButtonElement).disabled);
            marked = same[0] ? { e: same[0], name, one: same.length === 1 } : null;
            return !!marked;
        },
        own(): Own | null {
            if (!marked) return null;
            // painted anew under the same name it is the same button; of several with one name only the marked one is meant
            const e = marked.e.isConnected && vis(marked.e) ? marked.e : marked.one ? all('button, summary, [role=button]').find((x) => nameOf(x) === marked!.name) : undefined;
            if (!e) return { shown: false, text: '', state: '', chosen: false };
            return { shown: true, text: (e.innerText ?? '').trim(), state: stateOf(e), chosen: /^(radio|menuitemradio|tab)$/.test(e.getAttribute('role') ?? '') ? (e.getAttribute('aria-checked') ?? e.getAttribute('aria-selected')) === 'true' : e.classList.contains('gen-choice') && e.getAttribute('aria-pressed') === 'true' };
        },
        read(): PageState {
            const s = g();
            const c = s.course ?? {};
            const win = windows();
            const a = document.activeElement as HTMLElement | null;
            const ed = c.editor;
            let flown: Pose[] = [];
            try { flown = (c.gatePoses?.() ?? []).map(plain); } catch { /* no course */ }
            const box = all('[data-testid=gen-noroom]')[0];
            return {
                status: s.status ?? null, kind: kind(win), lock: !!document.pointerLockElement, paused: !!s.session?.paused, windows: win,
                text: !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/checkbox|radio|range|button/.test((a as HTMLInputElement).type))),
                editor: ed ? { open: !!ed.open, flying: !!ed.flying, selected: ed.selected, changed: !!ed.changed, said: ed.said ?? '', eye: ed.view?.eye ? [...ed.view.eye] : null } : null,
                on: !!c.on, source: c.source ?? 'none', id: c.track?.id ?? null, seed: c.seed ?? null, gates: c.gates ?? 0, serverTracks: c.serverTracks ?? -1, saved: c.saved ?? null,
                wallsBusy: !s.session?.baseCollision && ['checking', 'baking', 'queued'].includes(s.walls?.state),
                problem: c.problem ?? null, progress: c.progress ?? null, box: box ? (box.innerText || '').replace(/\s+/g, ' ').slice(0, 300) : null,
                flown, scan: scan(), drone: drone(), spawn: s.session?.spawn ? [...s.session.spawn] : null, size: s.session?.transform?.s ?? null, bounds: bounds(),
                link: new URL(location.href).searchParams.get('course'), url: location.href, messages: all('.msg-text').map((e) => (e.textContent ?? '').slice(0, 160)),
                store: Object.fromEntries(Object.entries(localStorage).filter(([k]) => /^gsfpv\.(prefs|course\.(drafts|tokens|off))/.test(k)).map(([k, v]) => [k, String(v)]))
            };
        },
        /** starts a step's own count of frames, progress and the first flown pose */
        begin(): void { Object.assign(P, { worst: 0, at: 0, progress: [], flown: null, armed: false }); last = performance.now(); },
        /** from now the first frame that flies gives the pose of the start */
        watchStart(): void { P.flown = null; P.armed = true; },
        probe(): Probe { return { frames: { worst: Math.round(P.worst), at: Math.round(P.at) }, progress: P.progress.slice(-900), flown: P.flown }; },
        /** the buttons a pilot can press now */
        buttons: (): string[] => pressable(false),
        /** those in sight that cannot be pressed: the page shows them switched off, the walker cannot judge them */
        off: (): string[] => pressable(true),
        /** the place to press a button by its name (scrolled into view), and what lies there */
        at(name: string): { x: number; y: number; hit: string | null; covered: boolean; window: boolean } | null {
            const e = all('button, summary, [role=button], input, textarea, select').find((x) => nameOf(x) === name && !(x as HTMLButtonElement).disabled);
            if (!e) return null;
            e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            // 'nearest' can leave it under the window's own head, which stays while the rest scrolls: a pilot scrolls on
            if (spot(e).top && !e.contains(spot(e).top) && !under(e, spot(e).top)) e.scrollIntoView({ block: 'center', inline: 'nearest' });
            const { x, y, top } = spot(e);
            aimed = e;
            landed = null;
            return { x, y, window: under(e, top), hit: top ? nameOf((top.closest('button, summary, input, textarea, label') as HTMLElement) ?? top) : null, covered: !!top && !e.contains(top) && !top.contains(e) };
        },
        /** the window's own cross, as a pilot closes it when Escape does nothing: the last one opened */
        cross(): { x: number; y: number; seen: boolean } | null {
            const e = all('.panel .panel-x, .screen .panel-x, .life-ask [data-ask=close], .life-ask [data-exit=close], [data-testid=gen-noroom] .panel-x').filter((x) => !x.closest('.walls-menu, .msg, .course-editor')).pop();
            if (!e) return null;
            const mid = (): { x: number; y: number } => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
            const at = mid();
            const top = document.elementFromPoint(at.x, at.y);
            // a cross scrolled away with the window's head: the pilot has to look for it; `seen` says it was not in sight
            e.scrollIntoView({ block: 'nearest' });
            return { ...mid(), seen: !!top && (e.contains(top) || top.contains(e)) };
        },
        /** the drone at a free place of the scan (each draw in 0..1); the place, or null when none of the draws is free */
        place(draws: number[][]): number[] | null {
            const ses = g().session;
            const box = bounds();
            const s = ses?.runner?.sim?.s;
            if (!box || !s) return null;
            for (const d of draws) {
                const p = d.map((v, i) => box.min[i]! + v * (box.max[i]! - box.min[i]!));
                if (!ses.collision.isFreeAt(p[0], p[1], p[2]) || ses.collision.querySphere(p[0], p[1], p[2], 0.6, { x: 0, y: 0, z: 0 })) continue;
                [s[0], s[1], s[2], s[3], s[4], s[5]] = [p[0], p[1], p[2], 0, 0, 0];
                return p;
            }
            return null;
        }
    };
}
