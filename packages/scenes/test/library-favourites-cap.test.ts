// The scene library cap keeps a favourite's entry (title, walls, version) alive when the history
// reaches 100. Each case has a negative control that shows what was lost before the fix.
import { describe, expect, it } from 'vitest';
import { library as L, emptyLibrary, HISTORY_CAP, pickerList, favouriteEntries, lastScene, DEFAULT_FILTER } from '../src/index';
import type { CuratedCard, SceneLibraryData } from '../src/index';

const CURATED: readonly CuratedCard[] = [{ id: '39e63ce9', title: 'Modlinek Villa', collision: true, kind: 'interior' }];
const favRows = (d: SceneLibraryData) => pickerList('favourites', CURATED, d, DEFAULT_FILTER).rows;
const open = (d: SceneLibraryData, id: string, now: number): SceneLibraryData =>
    L.recordOpen(d, { id, version: 1, hasCollision: true }, now);

describe('scene library: favourites survive a full history', () => {
    it('starred with a full history: the new favourite keeps its title, walls and version, and the oldest non-favourite falls out', () => {
        let d = emptyLibrary();
        for (let i = 0; i < HISTORY_CAP; i++) d = open(d, `s${i}`, 1000 + i);
        d = L.toggleFavourite(d, 'ab12cd34', { title: 'Old mill', hasCollision: true, version: 3 }).data;
        expect(d.history.length).toBe(HISTORY_CAP);
        expect(favRows(d)).toEqual([{ id: 'ab12cd34', title: 'Old mill', collision: true, flights: 0, fav: true }]);
        expect(favouriteEntries(d)[0]).toEqual(expect.objectContaining({ id: 'ab12cd34', title: 'Old mill', hasCollision: true, version: 3 }));
        expect(d.history.some((e) => e.id === 's0')).toBe(false);
        expect(d.history.some((e) => e.id === 's99')).toBe(true);
    });

    it('starred before 100 other opens: the favourite keeps its title and walls after the history fills up', () => {
        let d = L.toggleFavourite(emptyLibrary(), 'ab12cd34', { title: 'Old mill', hasCollision: true, version: 3 }).data;
        for (let i = 0; i < HISTORY_CAP; i++) d = open(d, `s${i}`, 1000 + i);
        expect(d.history.length).toBe(HISTORY_CAP);
        expect(favRows(d)).toEqual([{ id: 'ab12cd34', title: 'Old mill', collision: true, flights: 0, fav: true }]);
        expect(favouriteEntries(d)[0]).toEqual(expect.objectContaining({ id: 'ab12cd34', title: 'Old mill', hasCollision: true, version: 3 }));
        expect(d.history.some((e) => e.id === 's0')).toBe(false);
        expect(d.history.some((e) => e.id === 's99')).toBe(true);
    });

    it('starred with 100 favourites already in history: the new star is kept and the oldest favourite falls out', () => {
        let d = emptyLibrary();
        for (let i = 0; i < HISTORY_CAP; i++) d = L.toggleFavourite(d, `fav${i}`, { title: `Old ${i}`, hasCollision: true }).data;
        d = L.toggleFavourite(d, 'newfav', { title: 'New mill', hasCollision: false, version: 2 }).data;
        expect(d.history.length).toBe(HISTORY_CAP);
        expect(favouriteEntries(d)[0]).toEqual(expect.objectContaining({ id: 'newfav', title: 'New mill', hasCollision: false, version: 2 }));
        expect(d.history.some((e) => e.id === 'newfav')).toBe(true);
        expect(d.history.some((e) => e.id === 'fav0')).toBe(false);
        expect(d.favourites[0]).toBe('newfav');
    });

    it('99 favourites and one scene opened last: a new star keeps that scene, Continue still offers it', () => {
        let d = open(emptyLibrary(), 'villa', 5000);
        for (let i = 0; i < HISTORY_CAP - 1; i++) d = L.toggleFavourite(d, `fav${i}`, { title: `Old ${i}` }).data;
        expect(d.history.length).toBe(HISTORY_CAP);
        d = L.toggleFavourite(d, 'newfav', { title: 'New mill' }).data;
        expect(d.history.length).toBe(HISTORY_CAP);
        expect(lastScene(d)?.id).toBe('villa');
        expect(d.history.some((e) => e.id === 'newfav')).toBe(true);
    });

    it('control: with no favourites, opening a scene still drops the oldest history entry', () => {
        let d = emptyLibrary();
        for (let i = 0; i < HISTORY_CAP; i++) d = open(d, `s${i}`, 1000 + i);
        d = open(d, 'new', 5000);
        expect(d.history.length).toBe(HISTORY_CAP);
        expect(d.history.some((e) => e.id === 's0')).toBe(false);
        expect(d.history.some((e) => e.id === 'new')).toBe(true);
    });
});
