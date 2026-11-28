// The one hang-safe job runner of tools/bench (lane w1-gentest, point 7): a plan is synchronous JavaScript, so a plan that
// never ends can only be cut from outside. The parent starts the script again as a child (`<script> --child <args>`); the
// child prints `BEGIN <key>` before a job (`PREP <key>` before its untimed set-up, with a clock of its own) and `DONE <key>` after it and writes its own rows (resuming by key). A job that
// runs past `hangMs`, or a child that dies inside a job, is killed, handed to `lost` (the caller writes its row: a hang or
// a crash) and the child starts again after it. Used by gen-quality.ts and gen4-place-audit.ts; never copy it.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

export interface ChildRun {
    /** a short name for the log lines */
    label: string;
    /** the arguments after `--child` */
    args: string[];
    /** the deadline of one job in ms */
    hangMs: number;
    /** the deadline of the child's start, before its first job (loading walls, a scan from the CDN); default
     *  max(hangMs, 300 000) */
    loadMs?: number;
    /** a job that did not end: hang = killed at the deadline, else the child crashed with `code`. key null: the child
     *  was lost before any job (its start hung or failed: a broken import, a scan that does not load); it is not
     *  restarted then */
    lost: (key: string | null, hang: boolean, code: number | null) => void;
    /** at most this many lost jobs before the runner gives up on the child (default 50) */
    maxLost?: number;
    /** the child script (default: the calling script, process.argv[1]) */
    script?: string;
    /** extra node flags for the child */
    nodeArgs?: string[];
}

/** run the calling script as a child until it ends with no job open; resolves with the number of lost jobs */
export function runChild(o: ChildRun): Promise<number> {
    return new Promise((resolve) => {
        let lostN = 0;
        const start = (): void => {
            const p = spawn(process.execPath, [...process.execArgv, ...(o.nodeArgs ?? []), o.script ?? process.argv[1]!, '--child', ...o.args], { stdio: ['ignore', 'pipe', 'pipe'] });
            let current = '', timer: NodeJS.Timeout | null = null, killed = false, began = false;
            const arm = (ms: number): void => { if (timer) clearTimeout(timer); timer = setTimeout(() => { killed = true; p.kill(); }, ms); };
            arm(o.loadMs ?? Math.max(o.hangMs, 300_000));
            p.stdout.on('data', (b: Buffer) => {
                for (const l of b.toString().split('\n')) {
                    // PREP: a job's untimed set-up (gen-quality's Add here first lays the course it adds to): its own clock
                    const m = /^(?:BEGIN|PREP) (\S+)/.exec(l);
                    if (m) { current = m[1]!; began = true; arm(o.hangMs); } else if (/^DONE /.test(l)) current = '';
                    if (l.trim()) console.log(`[${o.label}] ${l.trim()}`);
                }
            });
            p.stderr.on('data', (b: Buffer) => console.error(`[${o.label}] ERR ${b.toString().trim().slice(0, 400)}`));
            p.on('exit', (code) => {
                if (timer) clearTimeout(timer);
                if (current && lostN < (o.maxLost ?? 50)) {
                    o.lost(current, killed, code);
                    console.log(`[${o.label}] ${killed ? 'HANG' : 'CRASH'} ${current}`);
                    lostN++;
                    start();
                } else if (!began && (killed || code)) {
                    // lost at its start: nothing would go better on a restart
                    o.lost(null, killed, code);
                    console.log(`[${o.label}] LOST AT START (${killed ? 'hang' : `exit ${code}`})`);
                    resolve(++lostN);
                } else {
                    if (code) console.log(`[${o.label}] exit ${code}`);
                    resolve(lostN);
                }
            });
        };
        start();
    });
}

/** run `f` over `items`, at most `n` at a time */
export async function pool<T>(items: T[], n: number, f: (t: T) => Promise<void>): Promise<void> {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await f(items[i++]!); }));
}

/** the keys a rows file (JSON lines with a `key`) already holds: the child skips them */
export function doneKeys(rowsFile: string): Set<string> {
    return new Set(existsSync(rowsFile) ? readFileSync(rowsFile, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { key: string }).key) : []);
}
