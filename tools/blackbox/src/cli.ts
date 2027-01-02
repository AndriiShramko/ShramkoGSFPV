// Blackbox tooling command line (Node only).
//
//   npx tsx tools/blackbox/src/cli.ts info    <log.bbl>
//   npx tsx tools/blackbox/src/cli.ts decode  <log.bbl> [--index N] [--out file.csv]
//   npx tsx tools/blackbox/src/cli.ts compare <log.bbl> <official.csv> [--gps official.gps.csv] [--index N]
//   npx tsx tools/blackbox/src/cli.ts fit     <log.bbl> [--index N] [--preset pavo20pro-3s] [--mass 151] [--json out.json]
//
// `compare` expects a CSV from the official decoder run as
//   blackbox_decode --unit-vbat raw --unit-amperage raw --unit-flags raw <log>

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PresetJson } from '@gsfpv/sim-core';
import { decodeBlackbox, type DecodedLog } from './decode';
import { compareGpsWithOfficialCsv, compareWithOfficialCsv } from './compare';
import { extractSignals } from './signals';
import { fitLog, presetHover } from './fit';
import { renderReport } from './report';

const HERE = dirname(fileURLToPath(import.meta.url));
const PRESETS = join(HERE, '..', '..', '..', 'packages', 'sim-core', 'presets');
const USAGE = 'usage: cli.ts info|decode|compare|fit <log> [...]  (see the header of this file)';

const COMMAND_OPTIONS: Record<string, readonly string[]> = {
    info: [],
    decode: ['index', 'out'],
    compare: ['index', 'gps'],
    fit: ['index', 'preset', 'mass', 'json'],
};

interface CliArgs {
    positionals: string[];
    options: Map<string, string>;
}

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

function parseArgs(cmd: string, args: string[]): CliArgs {
    const allowed = COMMAND_OPTIONS[cmd]!;
    const positionals: string[] = [];
    const options = new Map<string, string>();
    for (let i = 0; i < args.length; i++) {
        const token = args[i]!;
        if (!token.startsWith('--')) {
            positionals.push(token);
            continue;
        }
        const name = token.slice(2);
        if (!allowed.includes(name)) fail(`unknown option ${token}`);
        const value = args[i + 1];
        if (value === undefined || value === '' || value.startsWith('--')) fail(`option ${token} needs a value`);
        options.set(name, value);
        i++;
    }
    return { positionals, options };
}

function parseIndex(raw: string | undefined): number | undefined {
    if (raw === undefined) return undefined;
    if (!/^[1-9]\d*$/.test(raw)) fail(`--index needs a positive whole number, got ${raw}`);
    return Number(raw);
}

function parseMass(raw: string | undefined): number | undefined {
    if (raw === undefined) return undefined;
    const mass = Number(raw);
    if (!Number.isFinite(mass) || mass <= 0) fail(`--mass must be a number above 0, got ${raw}`);
    return mass;
}

function readLog(path: string): DecodedLog[] {
    let bytes: Uint8Array;
    try {
        bytes = new Uint8Array(readFileSync(path));
    } catch {
        fail(`cannot read log file ${path}`);
    }
    const logs = decodeBlackbox(bytes);
    if (logs.length === 0) fail(`no blackbox log in ${path}`);
    return logs;
}

function readText(path: string, what: string): string {
    try {
        return readFileSync(path, 'utf8');
    } catch {
        return fail(`cannot read ${what} ${path}`);
    }
}

function writeText(path: string, text: string, what: string): void {
    try {
        writeFileSync(path, text);
    } catch {
        fail(`cannot write ${what} ${path}`);
    }
}

function readPreset(id: string | undefined): PresetJson | undefined {
    if (id === undefined) return undefined;
    const path = join(PRESETS, `${id}.json`);
    try {
        return JSON.parse(readFileSync(path, 'utf8')) as PresetJson;
    } catch {
        return fail(`unknown preset ${id}`);
    }
}

function pick(logs: DecodedLog[], index: number | undefined): DecodedLog[] {
    if (index === undefined) return logs;
    const l = logs[index - 1];
    if (!l) fail(`log ${index} not in the file (it has ${logs.length})`);
    return [l];
}

export function toCsv(log: DecodedLog): string {
    const lines = [[...log.main.names, ...log.slow.names].join(',')];
    const cols = log.main.names.map((n) => log.main.col(n));
    for (let k = 0; k < log.main.length; k++) {
        const s = log.mainSlow[k] >= 0 ? log.slow.row(log.mainSlow[k]) : log.slow.names.map(() => 0);
        lines.push([...cols.map((c) => c[k]), ...s].join(','));
    }
    return lines.join('\n') + '\n';
}

function main(): void {
    const args = process.argv.slice(2);
    if (args.length === 0) {
        console.log(USAGE);
        process.exit(2);
    }
    const [cmd, ...rest] = args;
    if (!Object.hasOwn(COMMAND_OPTIONS, cmd)) fail(`unknown command ${cmd}`);
    const { positionals, options } = parseArgs(cmd, rest);
    const [file, second] = positionals;
    if (!file) {
        console.log(USAGE);
        process.exit(2);
    }
    const index = parseIndex(options.get('index'));
    if (cmd === 'info') {
        const logs = readLog(file);
        for (const l of logs) {
            const s = l.stats;
            console.log(`log ${l.index}: ${l.sys.firmware} | ${l.main.length} main frames (I ${s.frames.I}, P ${s.frames.P}), S ${s.frames.S}, G ${s.frames.G}, E ${s.frames.E} | corrupt ${s.corrupt}, rejected ${s.rejectedMain}, clean end ${s.cleanEnd}`);
        }
        return;
    }
    if (cmd === 'decode') {
        const out = options.get('out');
        const logs = pick(readLog(file), index);
        for (const l of logs) {
            const target = out ?? file.replace(/\.[^.]+$/, `.${String(l.index).padStart(2, '0')}.gsfpv.csv`);
            writeText(target, toCsv(l), 'CSV');
            console.log(`log ${l.index} -> ${target} (${l.main.length} rows)`);
        }
        return;
    }
    if (cmd === 'compare') {
        if (!second) fail('compare needs the official CSV');
        const l = pick(readLog(file), index)[0]!;
        const res = compareWithOfficialCsv(l, readText(second, 'official CSV'));
        const gpsFile = options.get('gps');
        const gps = gpsFile ? compareGpsWithOfficialCsv(l, readText(gpsFile, 'GPS CSV')) : null;
        console.log(JSON.stringify({ log: l.index, firmware: l.sys.firmware, stats: l.stats, main: res, gps }, null, 1));
        return;
    }
    if (cmd === 'fit') {
        const preset = readPreset(options.get('preset'));
        const massG = parseMass(options.get('mass'));
        const logs = pick(readLog(file), index);
        const reports = [];
        for (const l of logs) {
            const sig = extractSignals(l);
            if (sig.n < 1000) {
                console.log(`log ${l.index}: ${sig.n} frames, too short to fit`);
                continue;
            }
            const r = fitLog(sig, { preset, massG });
            reports.push({ index: l.index, report: r });
            console.log(renderReport(r, `${file} log ${l.index}`));
            if (preset) {
                const h = presetHover(preset);
                console.log(`  (the preset hovers today at motor output ${h.motor.toFixed(3)}, throttle stick ${h.throttlePct.toFixed(1)} %)`);
            }
            console.log('');
        }
        const json = options.get('json');
        if (json) writeText(json, JSON.stringify(reports, null, 1) + '\n', 'JSON report');
        return;
    }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    try {
        main();
    } catch (err) {
        fail(err instanceof Error && err.message ? err.message.split('\n')[0]! : String(err));
    }
}
