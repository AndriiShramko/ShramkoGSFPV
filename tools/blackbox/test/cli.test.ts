import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const HERE = __dirname;
const ROOT = join(HERE, '..', '..', '..');
const CLI = join(HERE, '..', 'src', 'cli.ts');
const FIXTURE = join(HERE, '..', 'fixtures', 'pid-analyzer-good_tune-first64k.bbl');
const TSX = pathToFileURL(join(ROOT, 'node_modules', 'tsx', 'dist', 'loader.mjs')).href;

let tmp: string;
let input: string;
let notALog: string;
let empty: string;

function runCli(args: string[], cwd = ROOT): { status: number | null; stdout: string; stderr: string } {
    const r = spawnSync(process.execPath, ['--import', TSX, CLI, ...args], { cwd, encoding: 'utf8' });
    return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

function expectOneLineError(args: string[], word: string, cwd = ROOT): void {
    const r = runCli(args, cwd);
    expect(r.status, r.stderr).toBe(1);
    expect(r.stdout).toBe('');
    const lines = r.stderr.trimEnd().split(/\r?\n/);
    expect(lines, r.stderr).toHaveLength(1);
    expect(lines[0]).toContain(word);
}

beforeAll(() => {
    tmp = mkdtempSync(join(tmpdir(), 'gsfpv-blackbox-cli-'));
    input = join(tmp, 'fixture.bbl');
    copyFileSync(FIXTURE, input);
    notALog = join(tmp, 'notalog.bbl');
    writeFileSync(notALog, 'not a blackbox log\n');
    empty = join(tmp, 'empty.bbl');
    writeFileSync(empty, '');
});

afterAll(() => {
    rmSync(tmp, { recursive: true, force: true });
});

describe('cli valid commands', () => {
    it('info prints the same summary', () => {
        const r = runCli(['info', FIXTURE]);
        expect(r.status, r.stderr).toBe(0);
        expect(r.stderr).toBe('');
        expect(r.stdout).toBe(
            'log 1: Betaflight 3.1.5 (4646f9d) OMNIBUSF4 | 2133 main frames (I 534, P 1599), S 5, G 0, E 3 | corrupt 1, rejected 0, clean end false\n'
        );
    });

    it('decode writes the same CSV', () => {
        const out = join(tmp, 'good.csv');
        const r = runCli(['decode', FIXTURE, '--out', out]);
        expect(r.status, r.stderr).toBe(0);
        expect(r.stderr).toBe('');
        expect(r.stdout).toBe(`log 1 -> ${out} (2133 rows)\n`);
        const lines = readFileSync(out, 'utf8').trimEnd().split('\n');
        expect(lines).toHaveLength(2134);
        expect(lines[0]).toContain('loopIteration');
    });

    it('fit with a preset and mass still prints the report', () => {
        const r = runCli(['fit', FIXTURE, '--preset', 'pavo20pro-3s', '--mass', '151']);
        expect(r.status, r.stderr).toBe(0);
        expect(r.stderr).toBe('');
        expect(r.stdout).toContain('Proposed changes to preset pavo20pro-3s');
    });
});

describe('cli input errors', () => {
    it('reports a missing file in one line', () => {
        expectOneLineError(['info', join(tmp, 'missing.bbl')], 'missing.bbl');
    });

    it('reports a file without a log in one line', () => {
        expectOneLineError(['info', notALog], 'notalog.bbl');
        expectOneLineError(['info', empty], 'empty.bbl');
        expectOneLineError(['decode', notALog, '--out', join(tmp, 'notalog.csv')], 'notalog.bbl');
        expect(existsSync(join(tmp, 'notalog.csv'))).toBe(false);
    });

    it('reports an unknown command in one line', () => {
        expectOneLineError(['bogus', FIXTURE], 'bogus');
    });

    it('reports an unknown option in one line', () => {
        const out = join(tmp, 'unknown-option.csv');
        expectOneLineError(['decode', FIXTURE, '--indx', '1', '--out', out], '--indx');
        expect(existsSync(out)).toBe(false);
    });

    it('reports an option without a value in one line', () => {
        expectOneLineError(['decode', input, '--out'], '--out');
        expect(readdirSync(tmp).filter((f) => f.endsWith('.gsfpv.csv'))).toEqual([]);

        expectOneLineError(['decode', input, '--out', '--index', '1'], '--out', tmp);
        expect(existsSync(join(tmp, '--index'))).toBe(false);

        expectOneLineError(['fit', FIXTURE, '--mass'], '--mass');
        expectOneLineError(['fit', FIXTURE, '--preset'], '--preset');
        expectOneLineError(['fit', FIXTURE, '--index'], '--index');
        expectOneLineError(['fit', FIXTURE, '--json'], '--json');
    });

    it('rejects a mass that is not a number above 0 in one line', () => {
        for (const value of ['abc', '0', '-5', 'NaN', 'Infinity']) {
            expectOneLineError(['fit', FIXTURE, '--mass', value], value);
        }
    });

    it('reports a preset that does not exist in one line', () => {
        expectOneLineError(['fit', FIXTURE, '--preset', 'does-not-exist'], 'does-not-exist');
    });

    it('reports a log number that does not exist in one line', () => {
        const out = join(tmp, 'index.csv');
        expectOneLineError(['fit', FIXTURE, '--index', '99'], '99');
        expectOneLineError(['decode', FIXTURE, '--index', '99', '--out', out], '99');
        expect(existsSync(out)).toBe(false);
        expectOneLineError(['fit', FIXTURE, '--index', 'abc'], 'abc');
    });
});
