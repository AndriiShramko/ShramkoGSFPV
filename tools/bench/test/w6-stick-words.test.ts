// Stick modes 1 to 4 in words and drawings (lane w6-mode3, S2): every text that names a stick says what that stick
// carries in the pilot's mode: the touch hint, the controls card's pads and its radio row, the touch arm line, the drawn
// wells' labels. Mode 2 says what the page said before (left: throttle and yaw). Every text exists in en, es, pl, ru.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { STICK_MODES } from '@gsfpv/input';
import type { StickMode } from '@gsfpv/input';
import { REPO } from '../../../packages/prefs/test/helpers';
import { stickText, sticksLine, throttleDownText, wellLabel } from '../../../apps/fly/src/ui/stick-words';
import { cardModel } from '../../../apps/fly/src/ui/controls-card-logic';
import type { CardEnv } from '../../../apps/fly/src/ui/controls-card-logic';

const FLY = join(REPO, 'packages', 'i18n', 'locales', 'fly');
const LANGS = ['en', 'es', 'pl', 'ru'] as const;
function dict(lang: string): Record<string, string> {
    const d = JSON.parse(readFileSync(join(FLY, `${lang}.json`), 'utf8')) as Record<string, string>;
    for (const ns of readdirSync(FLY)) if (!ns.endsWith('.json')) Object.assign(d, JSON.parse(readFileSync(join(FLY, ns, `${lang}.json`), 'utf8')));
    return d;
}
const DICTS = Object.fromEntries(LANGS.map((l) => [l, dict(l)])) as Record<string, Record<string, string>>;
const strictT = (lang: string): CardEnv['t'] => (key, params) => {
    const v = DICTS[lang][key];
    if (v === undefined) throw new Error(`missing text ${key} (${lang})`);
    return v.replace(/\{(\w+)\}/g, (_m, k: string) => String(params?.[k] ?? `{${k}}`));
};
const en = strictT('en');
const E = DICTS.en;

/** What each mode's sticks carry, in the shipped English words (up/down first). */
const WANT: Record<StickMode, { L: string; R: string; thr: 'L' | 'R' }> = {
    1: { L: 'stick.pair.pitch.yaw', R: 'stick.pair.throttle.roll', thr: 'R' },
    2: { L: 'stick.pair.throttle.yaw', R: 'stick.pair.pitch.roll', thr: 'L' },
    3: { L: 'stick.pair.pitch.roll', R: 'stick.pair.throttle.yaw', thr: 'R' },
    4: { L: 'stick.pair.throttle.roll', R: 'stick.pair.pitch.yaw', thr: 'L' }
};

describe('the words follow the stick mode', () => {
    for (const m of STICK_MODES) {
        it(`Mode ${m}: each stick's text, the hint, the card's pads and the well labels`, () => {
            expect(stickText(en, m, 'L')).toBe(E[WANT[m].L]);
            expect(stickText(en, m, 'R')).toBe(E[WANT[m].R]);
            expect(sticksLine(en, m)).toBe(`Left stick: ${E[WANT[m].L]}. Right stick: ${E[WANT[m].R]}.`);
            const card = cardModel('touch', { t: en, caps: () => [], altitudeHelp: false, armKind: null, armLabel: '', stickMode: m });
            expect(card.pads).toMatchObject({ leftText: E[WANT[m].L], rightText: E[WANT[m].R] });
            const thrLabel = `${E['wizard.axis.throttle']} · ${E[`wizard.axis.${WANT[m].thr === 'L' ? STICK_X[m].L : STICK_X[m].R}`]}`;
            expect(wellLabel(en, m, WANT[m].thr)).toBe(thrLabel);
            expect(throttleDownText(en, m, 'ARM')).toContain(WANT[m].thr === 'L' ? 'left pad' : 'right pad');
        });
    }

    it('Mode 2 says what the page said before: left throttle and turn, right forward, back, left and right', () => {
        expect(stickText(en, 2, 'L')).toBe('throttle (it stays) and turn');
        expect(stickText(en, 2, 'L', true)).toBe('up / down and turn');
        expect(wellLabel(en, 2, 'L')).toBe('Throttle · Yaw');
        expect(wellLabel(en, 2, 'R')).toBe('Pitch · Roll');
        expect(throttleDownText(en, 2, 'ARM')).toBe('Slide the left pad all the way down, then tap ARM.');
        // the card without a mode (an older caller) is Mode 2
        const card = cardModel('touch', { t: en, caps: () => [], altitudeHelp: true, armKind: null, armLabel: '' });
        expect(card.pads?.leftText).toBe('up / down and turn');
    });

    it('Mode 3 (the pilot of 2026-11-28): the left stick pitches and rolls, the right one is the throttle and the yaw', () => {
        expect(sticksLine(en, 3)).toBe('Left stick: forward, back, left and right. Right stick: throttle (it stays) and turn.');
        expect(wellLabel(en, 3, 'L')).toBe('Pitch · Roll');
        expect(wellLabel(en, 3, 'R')).toBe('Throttle · Yaw');
    });

    it("the radio card names the mode and where to change it", () => {
        const card = cardModel('radio', { t: en, caps: () => [], altitudeHelp: false, armKind: 'axis', armLabel: 'CH5', stickMode: 3 });
        const row = card.rows.find((r) => r.id === 'sticks');
        expect(row).toMatchObject({ tag: 'Sticks', text: `Mode 3. ${sticksLine(en, 3)} ${E['stick.where']}` });
    });

    it('every text is in en, es, pl and ru, and the wizard offers all four modes', () => {
        for (const l of LANGS) {
            const t = strictT(l);
            for (const m of STICK_MODES) {
                expect(() => [sticksLine(t, m), sticksLine(t, m, true), wellLabel(t, m, 'L'), throttleDownText(t, m, 'ARM'), t(`wizard.mode.${m}`), t(`set.input.stickMode.opt.${m}`)]).not.toThrow();
            }
            expect(() => [t('wizard.modeAsk'), t('wizard.modeWhere'), t('stick.where')]).not.toThrow();
        }
    });
});

/** The left/right function of each mode's sticks (the other half of the well label). */
const STICK_X: Record<StickMode, { L: string; R: string }> = { 1: { L: 'yaw', R: 'roll' }, 2: { L: 'yaw', R: 'roll' }, 3: { L: 'roll', R: 'yaw' }, 4: { L: 'roll', R: 'yaw' } };
