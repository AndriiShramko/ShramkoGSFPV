// The credit drawn into the picture of a share (app/builtin/share.ts): a scan's names its source, a lesson world
// of Fly by Sound has none, because nobody scanned it. The picture itself is not drawn here, only its words are read.
import { expect, it, vi } from 'vitest';
import { mkStore } from '../../../packages/prefs/test/helpers';
import { lessonSceneId } from '../../../apps/fly/src/sonic/lesson-world';
import type { FlightContext } from '../../../apps/fly/src/app/context';
import type { ShareWords } from '../../../apps/fly/src/share/picture';

const drawn = vi.hoisted((): { credit: string | null }[] => []);
vi.mock('../../../apps/fly/src/i18n', () => ({ locale: 'en', t: (k: string, v?: Record<string, unknown>) => k + (v ? JSON.stringify(v) : '') }));
vi.mock('../../../apps/fly/src/app/env', () => ({ beacon: () => undefined, liveSearch: () => '' }));
vi.mock('../../../apps/fly/src/share/picture', () => ({
    sharePicture: async (_r: unknown, _c: unknown, words: ShareWords) => { drawn.push(words); return null; }
}));
import { flightShareRequest } from '../../../apps/fly/src/app/builtin/share';

it('the shared picture of a lesson world has no credit line; a scan\'s names its source', async () => {
    const words = async (id: string): Promise<(string | null)[]> => {
        drawn.length = 0;
        const ctx = { scene: { id }, prefs: mkStore(), session: { transform: undefined, baseCollision: null }, hook: {} } as unknown as FlightContext;
        await flightShareRequest(ctx, 'video').picture!();
        return drawn.map((w) => w.credit);
    };
    expect(await words(lessonSceneId('first-sounds'))).toEqual([null]);
    expect(await words('beef0002')).toEqual([expect.stringContaining('superspl.at/scene/beef0002')]);
});
