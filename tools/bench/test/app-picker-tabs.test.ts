import { describe, expect, it } from 'vitest';
import { registerPickerTab, pickerTabs } from '../../../apps/fly/src/ui/picker-tabs';
import type { PickerTab } from '../../../apps/fly/src/ui/picker-tabs';

const makeTab = (id: string, order: number): PickerTab => ({
  id,
  labelKey: `tab.${id}`,
  order,
  mount: () => {},
});

describe('registerPickerTab and pickerTabs', () => {
  it('tabs come out sorted by order, whatever order they were added in', () => {
    const unregister1 = registerPickerTab(makeTab('tab-a', 20));
    const unregister2 = registerPickerTab(makeTab('tab-b', 10));

    const tabs = pickerTabs();
    const aIndex = tabs.findIndex((t) => t.id === 'tab-a');
    const bIndex = tabs.findIndex((t) => t.id === 'tab-b');
    expect(bIndex).toBeLessThan(aIndex);

    unregister1();
    unregister2();
  });

  it('adding a second tab with an id that is already there throws', () => {
    const unregister = registerPickerTab(makeTab('dup-tab', 5));
    expect(() => registerPickerTab(makeTab('dup-tab', 6))).toThrow();
    unregister();
  });

  it('the three built-in names (showcase, recent, favourites) are refused', () => {
    expect(() => registerPickerTab(makeTab('showcase', 1))).toThrow();
    expect(() => registerPickerTab(makeTab('recent', 1))).toThrow();
    expect(() => registerPickerTab(makeTab('favourites', 1))).toThrow();
  });

  it('the function you get back removes the tab, and calling it twice does no harm', () => {
    const unregister = registerPickerTab(makeTab('removable-tab', 5));
    expect(pickerTabs().some((t) => t.id === 'removable-tab')).toBe(true);

    unregister();
    expect(pickerTabs().some((t) => t.id === 'removable-tab')).toBe(false);

    // calling it twice does no harm
    expect(() => unregister()).not.toThrow();
  });
});