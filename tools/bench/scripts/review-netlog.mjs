// Review of lane m93-paths: what left the browser, from Chrome's own network log (--log-net-log), not from the walker's word.
//   node review-netlog.mjs <folder of logs> <name of the run>
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [dir, name] = process.argv.slice(2);
const count = {};
const sent = new Set();
let lines = 0;
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
for (const f of files) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
        lines++;
        const m = /"method":"([A-Z]+)"/.exec(line);
        const u = /"url":"((?:https?|wss?):\/\/[^"]+)"/.exec(line);
        if (!u || !(m || /^wss?:/.test(u[1]))) continue;
        const url = new URL(u[1]);
        const what = /^ws/.test(url.protocol) ? 'WEBSOCKET' : m[1];
        const at = `${what} ${url.host}`;
        count[at] = (count[at] ?? 0) + 1;
        if (!['GET', 'HEAD', 'OPTIONS'].includes(what)) sent.add(`${what} ${url.host}${url.pathname}`);
    }
}
console.log(JSON.stringify({ netlog: name, browsers: files.length, lines, count, notReads: [...sent] }, null, 1));
