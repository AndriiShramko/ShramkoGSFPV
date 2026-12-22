// Reads a bug report for the lead (lane m92-log): the head (what was on screen at the end, the last 20 lines the page
// showed, the errors, the sections other modules added), then the timeline, one line for every step, with the drone's
// place. A report made before the trail existed (release 79a57eff and older) says so and prints what it has.
//   node tools/bench/scripts/report-read.mjs <report.json> [--poses] [--head] [--kind line,course,editor]
// --poses adds the pose of every second (the last 3 minutes), --head leaves the timeline out, --kind keeps some kinds only.
// <report.json> is the file the server keeps (reports/<id>.json: {id, ts, diagnostics}), or the diagnostics object alone.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LINES_SHOWN = 20;
/** the report's own fields; any other is a section of a module (trail.section in apps/fly/src/app/trail/trail.ts) */
const OWN = new Set(['release', 'page', 'browser', 'scene', 'walls', 'settings', 'errors', 'frames', 'lod', 'flightLog', 'trail', 'screenshot', 'tune', 'failed']);

const clock = (ms) => {
    const s = ms / 1000, m = Math.floor(s / 60);
    return `${String(m).padStart(3)}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
};
const place = (at) => (at ? `  @ ${at.slice(0, 3).map((v) => v.toFixed(1)).join(' ')} heading ${at[3]} pitch ${at[4]} ${at[5]} m/s` : '');

/** A value on one line without the quotes and braces a person has to skip. */
export function short(v, max = 400) {
    const go = (x) => {
        if (x === null || x === undefined) return '-';
        if (Array.isArray(x)) return x.every((y) => typeof y === 'number') ? `(${x.join(' ')})` : `[${x.map(go).join(', ')}]`;
        if (typeof x === 'object') return Object.entries(x).map(([k, y]) => `${k}=${y && typeof y === 'object' && !Array.isArray(y) ? `{${go(y)}}` : go(y)}`).join(' ');
        return String(x);
    };
    const s = go(v);
    return s.length > max ? `${s.slice(0, max)}... (${s.length})` : s;
}

/** One step of the timeline. A line the page showed is its words first, its key after them. */
export function eventLine(e) {
    const { text, vars, ...rest } = e.d ?? {};
    const says = e.k === 'line' || e.k === 'error' ? `"${text ?? ''}"${e.k === 'line' ? `  [${e.n}${vars ? ` ${short(vars)}` : ''}]` : ''}` : null;
    const body = says ? `${e.k === 'error' ? `${e.n} ` : ''}${says}${Object.keys(rest).length ? `  ${short(rest)}` : ''}` : `${e.n}${e.d ? `  ${short(e.d)}` : ''}`;
    return `${clock(e.t)}  ${e.k.padEnd(7)} ${body}${e.x ? `  (${e.x} times, last ${clock(e.last)})` : ''}${place(e.at)}`;
}

/** The report as text. */
export function readReport(file, o = {}) {
    const d = file.diagnostics ?? file;
    const out = [];
    const t = d.trail;
    const kinds = o.kinds ? new Set(o.kinds) : null;
    out.push(`report ${file.id ?? '-'}  ${file.ts ?? d.page?.at ?? ''}  release ${d.release?.sha ?? '-'}`);
    out.push(`scene ${d.scene?.id ?? '-'} v${d.scene?.version ?? '-'} "${d.scene?.title ?? ''}"  transform ${short(d.scene?.transform)}`);
    out.push(`input ${d.browser?.input ?? '-'}  canvas ${short(d.browser?.canvas)}  ${d.browser?.gpu?.name ?? ''}  ${d.frames?.renderHz ?? '-'} Hz p99 ${d.frames?.p99ms ?? '-'} ms`);
    out.push(`walls has=${d.walls?.has} on=${d.walls?.on}  voxels ${d.walls?.voxels?.state ?? '-'}  settings ${short(Object.fromEntries((d.settings ?? []).map((s) => [s.id, s.value])))}`);
    const f = d.flightLog;
    out.push(`flight log ${f ? (f.omitted ? `left out: ${f.omitted} (${f.records} records)` : `${f.records} records, ${f.endTick} ticks`) : '-'}`);
    if (!t) {
        out.push('', 'NO TRAIL in this report: the page was older than the trail. No steps, no lines shown, no places, no course.');
    } else {
        out.push('', `ON SCREEN AT THE END  (page open ${clock(t.nowMs).trim()}, opened ${t.openedAt})`);
        const s = d.screen;
        for (const x of s?.dialogs ?? []) out.push(`  dialog ${x.name}  ${short(x.set)}`);
        for (const x of s?.lines ?? []) out.push(`  line "${x.text}"  [${x.key}]`);
        out.push(`  focus ${s?.focus ?? '-'}  pointer lock ${s?.pointerLock ?? '-'}  window ${short(s?.window)}`);
        out.push(`  course ${short(d.course?.now)}`);
        if (d.course?.asked) out.push(`  last asked ${short(d.course.asked)}`);
        // a line that only counts on (the generator's progress) shows its last state here; the timeline keeps every one
        const lines = t.events.filter((e) => e.k === 'line').filter((e, i, all) => all[i + 1]?.n !== e.n || !/progress/i.test(e.n)).slice(-LINES_SHOWN);
        out.push('', `THE LAST ${lines.length} LINES SHOWN`, ...lines.map((e) => `  ${eventLine({ ...e, at: undefined })}`));
    }
    const errors = t ? t.events.filter((e) => e.k === 'error').map((e) => eventLine({ ...e, at: undefined })) : d.errors ?? [];
    out.push('', `ERRORS AND WARNINGS (${errors.length})`, ...errors.map((e) => `  ${e}`));
    for (const [name, v] of Object.entries(d)) if (!OWN.has(name) && name !== 'screen' && name !== 'course') out.push('', `SECTION ${name}`, ...JSON.stringify(v, null, 1).split('\n').map((l) => `  ${l}`));
    if (!t || o.head) return out.join('\n');
    const row = (e) => (kinds && !kinds.has(e.k) ? [] : [eventLine(e)]);
    if (t.before) out.push('', `THE PAGE BEFORE THIS ONE (opened ${t.before.openedAt}, left at ${clock(t.before.nowMs).trim()})`, ...t.before.events.flatMap(row));
    out.push('', `TIMELINE (${t.events.length} steps${t.dropped ? `, ${t.dropped} older ones let go` : ''}; minutes:seconds since the page was opened)`, ...t.events.flatMap(row));
    if (o.poses) out.push('', `POSES (${t.poseFields.join(' ')})`, ...t.poses.map((p) => `${clock(p[0])}  ${p.slice(1).join('  ')}`));
    return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    const at = args.indexOf('--kind');
    const kinds = at >= 0 ? args.splice(at, 2)[1]?.split(',') : null;
    const path = args.find((a) => !a.startsWith('--'));
    if (!path) {
        console.error('usage: report-read.mjs <report.json> [--poses] [--head] [--kind line,course,editor]');
        process.exit(2);
    }
    console.log(readReport(JSON.parse(readFileSync(path, 'utf8')), { poses: args.includes('--poses'), head: args.includes('--head'), kinds }));
}
