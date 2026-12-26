// "Fly in Million Moves" (Settings, Data; docs/wip/moves-button.md): the pilot's own drone, rates, camera and radios for the
// owner's game Shramko Million Moves, whose flight model is this simulator's. The game reads the text of a settings file, so what
// is handed over is that file cut down to how the pilot flies. It goes through the clipboard (or a file, when the browser refuses
// the clipboard) and never into the address: an address stays in histories and logs.
import type { PrefsFile, PrefsStore, RadioProfileItem, SettingsMap } from '@gsfpv/prefs';
import { maskSerial } from '../../devices/usb-look';
import { copyText } from '../../share/clipboard';
import { h } from '../dom';
import { t } from '../../i18n';
import { downloadJson } from './file-io';

export const MOVES_URL = 'https://moves.flyreelstudio.eu/world/?fly=1';

/**
 * The settings that travel: how the drone flies and what the pilot sees of it. A list of what goes, not of what stays: a group
 * added later stays here until somebody decides. Not taken: the screen, language and speed of this device (display, ui, voxels),
 * scans and recordings (scene, scenes, course, recording), the wind (it belongs to a scan) and stats.
 */
const TRAVELS = /^(drone|physics|camera|flight|level|tune|crash|respawn|battery|crosshair|sound|input)\./;

/** The parts of a radio's setup the game flies with (packages/input Profile); the day it was made (`created`) stays here. */
const RADIO_PARTS = ['version', 'deviceKey', 'deviceName', 'axes', 'arm', 'angleMode', 'deadband', 'mode', 'wizard', 'modeSwitch', 'switches', 'channels', 'known', 'throttleStyle', 'throttleRest'] as const;

const travelling = (m: SettingsMap): SettingsMap => Object.fromEntries(Object.entries(m).filter(([id]) => TRAVELS.test(id)));

/**
 * A radio is found again by its key, which holds the model's USB name, so key and name must stay as they are. Some DJI devices
 * put their serial number into that name (usb-look.ts maskSerial): such a radio stays here and is set up once in the game.
 */
const hasSerial = (p: RadioProfileItem): boolean => [p.deviceKey, String(p.deviceName ?? '')].some((s) => maskSerial(s) !== s.trim());

const radioOf = (p: RadioProfileItem): RadioProfileItem =>
    Object.fromEntries(RADIO_PARTS.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])) as unknown as RadioProfileItem;

/** What the game gets, cut from a whole export: no scans, stats, page flags or Fly by Sound progress, no times and no origin. */
export function movesFileOf(all: PrefsFile): Pick<PrefsFile, 'format' | 'version' | 'app' | 'settings' | 'collections'> {
    const drone: Record<string, SettingsMap> = {};
    for (const [id, m] of Object.entries(all.settings.drone)) {
        const own = travelling(m);
        if (Object.keys(own).length) drone[id] = own;
    }
    const radios = all.collections.radioProfiles;
    const items = Object.fromEntries(Object.entries(radios?.items ?? {}).filter(([, p]) => !hasSerial(p)).map(([k, p]) => [k, radioOf(p)]));
    const last = radios?.last ?? null;
    return {
        format: all.format, version: all.version, app: all.app,
        settings: { global: travelling(all.settings.global), drone, scene: {} },
        collections: { radioProfiles: { v: 1, items, last: last?.key !== undefined && Object.hasOwn(items, last.key) ? { kind: last.kind, key: last.key } : null } }
    };
}

/** What the button needs of the page: the real one in the browser, fakes in tests. */
export interface MovesEnv {
    copy(text: string): Promise<boolean>;
    save(json: unknown, name: string): void;
    /** false: the browser kept the new tab closed */
    open(url: string): boolean;
}

const pageEnv: MovesEnv = {
    copy: (text) => copyText(text),
    save: downloadJson,
    open: (url) => {
        // not the 'noopener' feature: with it window.open answers null for an opened tab too
        const w = window.open(url, '_blank');
        if (w) w.opener = null;
        return w !== null;
    }
};

/** The button, the line that says what to press in the game (there before the press: afterwards the pilot looks at the other tab), and what happened. */
export function movesPart(store: PrefsStore, env: MovesEnv = pageEnv): HTMLElement {
    const msg = h('p', { class: 'small', role: 'status', 'data-testid': 'moves-msg' });
    const link = (): HTMLElement => h('a', { class: 'btn', href: MOVES_URL, target: '_blank', rel: 'noopener', 'data-action': 'moves-open' }, t('prefs.moves.open'));
    const go = async (): Promise<void> => {
        store.flush();
        const file = movesFileOf(store.exportFile({ include: ['radioProfiles'] }));
        // one line: the game's field is an <input>. The tab opens after the copy: a page that lost the focus may not write the clipboard
        if (await env.copy(JSON.stringify(file))) {
            const opened = env.open(MOVES_URL);
            msg.replaceChildren(t('prefs.moves.copied'), ...(opened ? [] : [' ', link()]));
            return;
        }
        // the tab stays closed here, so the pilot reads what to do with the file
        const name = 'gsfpv-for-million-moves.json';
        env.save(file, name);
        msg.replaceChildren(t('prefs.moves.file', { file: name }), ' ', link());
    };
    return h('div', { class: 'data-row', 'data-testid': 'moves' },
        h('button', { type: 'button', class: 'btn', 'data-action': 'settings-moves', 'aria-describedby': 'moves-how', onclick: () => { void go(); } }, t('prefs.moves')),
        h('p', { class: 'muted small', id: 'moves-how' }, t('prefs.moves.how')),
        msg);
}
