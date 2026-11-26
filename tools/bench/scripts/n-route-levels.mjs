// Lane n-route S5: merge the per-scene level audits (gen4-place-audit --levels --out aud-<id>.json) into one evidence
// file and print the measured table of docs/course-levels.md.
// Usage: node tools/bench/scripts/n-route-levels.mjs <dir with aud-*.json> <out levels.json>
// Exit 1 when a course is outside its level on any rule but `wide` (that one is reported, see docs/course-levels.md).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) {
    console.error('usage: n-route-levels.mjs <dir> <out.json>');
    process.exit(2);
}
const files = readdirSync(dir).filter((f) => /^aud-[0-9a-f]{8}\.json$/.test(f)).sort();
const audits = files.map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
const rows = audits.flatMap((a) => a.rows);
const levels = ['beginner', 'medium', 'pro'];
const r2 = (x) => Math.round(x * 100) / 100;
const summary = {};
for (const level of levels) {
    const all = rows.filter((r) => r.level === level);
    const routed = all.filter((r) => r.measure && r.measure.generation === 'route');
    const m = (f) => routed.map((r) => r.measure[f]).filter((x) => Number.isFinite(x));
    const compact = routed.filter((r) => r.spread === 'compact');
    summary[level] = {
        courses: all.length,
        routeCourses: routed.length,
        walkFallback: all.filter((r) => r.measure && r.measure.generation !== 'route').map((r) => `${r.id} ${r.spread}`),
        refused: all.filter((r) => !r.measure).map((r) => `${r.id} ${r.spread}`),
        passAllButWide: all.filter((r) => r.failed.every((f) => f === 'wide')).length,
        gates: [Math.min(...m('gates')), Math.max(...m('gates'))],
        // the smallest radius against the level's radius at the lap's own scale (1 = exactly the limit)
        radiusOverLimit: r2(Math.min(...routed.map((r) => r.measure.minRadiusM / (audits[0].levelTable[level].minRadiusM * (r.measure.routeScale < 1 ? r.measure.routeScale : 1))))),
        maxTurnDeg: Math.max(...m('maxTurnDeg')),
        maxClimbM: Math.max(...m('maxClimbM')),
        minAirM: Math.min(...m('minAirM')),
        lapM: [Math.min(...m('lapM')), Math.max(...m('lapM'))],
        routeScale: [Math.min(...m('routeScale')), Math.max(...m('routeScale'))],
        startM: [Math.min(...m('startM')), Math.max(...m('startM'))],
        startFacingDegMax: Math.max(...m('startFacingDeg')),
        nearShareCompactMedian: (() => {
            const s = compact.map((r) => r.measure.nearShare).sort((x, y) => x - y);
            return s.length ? s[Math.floor(s.length / 2)] : null;
        })(),
        wideRatio: (() => {
            const w = all.map((r) => r.wideRatio).filter((x) => Number.isFinite(x));
            return w.length ? [Math.min(...w), Math.max(...w)] : null;
        })(),
        wideFail: all.filter((r) => r.failed.includes('wide')).length,
    };
}
const bad = rows.filter((r) => r.failed.some((f) => f !== 'wide'));
const doc = {
    what: 'n-route S5: the 12-scene level audit merged (gen4-place-audit --levels, 5 inch, seed 1); per level the measured numbers of the route courses',
    craftRadiusM: audits[0]?.craftRadiusM,
    scenes: audits.map((a) => a.rows[0]?.id),
    levelTable: audits[0]?.levelTable,
    summary,
    outsideLevel: bad.map((r) => `${r.id} ${r.level} ${r.spread}: ${r.failed.join(',')}`),
    rows,
};
writeFileSync(out, JSON.stringify(doc, null, 1) + '\n');
console.log('| level | courses | route | walk | all rules but wide | gates | radius / limit | turn max | climb max | lap m | lap scale | start m | wide ratio |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const level of levels) {
    const s = summary[level];
    console.log(`| ${level} | ${s.courses} | ${s.routeCourses} | ${s.walkFallback.length} | ${s.passAllButWide} | ${s.gates.join('-')} | >= ${s.radiusOverLimit} | ${s.maxTurnDeg} | ${s.maxClimbM} | ${s.lapM.map(Math.round).join('-')} | ${s.routeScale.join('-')} | ${s.startM.join('-')} | ${s.wideRatio ? s.wideRatio.join('-') : '-'} |`);
}
console.log(JSON.stringify({ verdict: bad.length ? 'FAIL' : 'PASS', outsideLevel: doc.outsideLevel }));
process.exit(bad.length ? 1 : 0);
