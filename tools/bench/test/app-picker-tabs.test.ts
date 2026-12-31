// The extra tabs of the scene picker (apps/fly/src/ui/picker-tabs.ts): sorted by `order` whatever order they were
// added in, one tab per id, the picker's own three names refused, and a removed tab stays removed.
import { afterEach, describe, expect, it } from 'vitest';
import { pickerTabs, registerPickerTab, type PickerTab } from '../../../apps/fly/src/ui/picker-tabs';

const tab = (id: string, order: number): PickerTab => ({ id, labelKey: `tab.${id}`, order, mount: () => {} });

describe('picker tabs', () => {
    // The list lives in the module, so every tab a test adds is removed after it.
    const added: Array<() => void> = [];
    const add = (t: PickerTab): (() => void) => {
        const remove = registerPickerTab(t);
        added.push(remove);
        return remove;
    };
    const ids = (): string[] => pickerTabs().map((t) => t.id);

    afterEach(() => {
        for (const remove of added.splice(0)) remove();
        expect(ids()).toEqual([]);
    });

    it('come out sorted by order, whatever order they were added in', () => {
        add(tab('last', 60));
        add(tab('first', 40));
        add(tab('middle', 50));
        expect(ids()).toEqual(['first', 'middle', 'last']);
    });

    it('a second tab with an id that is already there throws and changes nothing', () => {
        const original = tab('catalogue', 40);
        add(original);
        expect(() => add(tab('catalogue', 50))).toThrow('picker tab "catalogue" exists');
        expect(pickerTabs()).toEqual([original]);
    });

    it.each(['showcase', 'recent', 'favourites'])('the built-in name %s is refused', (id) => {
        expect(() => add(tab(id, 40))).toThrow(`picker tab "${id}" exists`);
        expect(ids()).toEqual([]);
    });

    it('the returned function removes only its own tab, and a second call does no harm', () => {
        const remove = add(tab('gone', 40));
        add(tab('stays', 50));
        expect(ids()).toEqual(['gone', 'stays']); // there before it is taken away (#61, DivyashreeR008)
        remove();
        expect(ids()).toEqual(['stays']);
        remove();
        expect(ids()).toEqual(['stays']);
    });
});
