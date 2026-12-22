// What a button of the top row does while a window is open (lane m93-fix, the walker's N5 and N6: Pause over the course editor,
// Pause beside the report form and the second press on Share, Settings, Feedback and Messages did nothing and said nothing).
// THE ONE RULE for every button that opens a window (builtin/top.ts, builtin/share.ts, ui/messages-panel.ts):
//  - its own window lies on top: the press closes it, as its cross does;
//  - its own window lies under another: the other goes, its own is in sight;
//  - another window is open: that one goes and its own opens. The report form alone opens over the others: the pilot writes about
//    what he sees (`over`). What he wrote in it is kept when it goes (builtin/feedback.ts kept).
// Nothing here knows a feature: a window is closed by its own cross, so each keeps and says what it does at its close.
import { editModeOpen } from '../devices/keyboard';
import { topPanel } from '../ui/panel-head';
import { t } from '../i18n';
import type { FlightContext } from './context';

/** Closes the drone picker and every window but the pause menu and `keep`; says whether one was open. The pause menu gives way in
 *  the opening code of each window (it hands its pause over). */
export function closeWindows(ui: ParentNode, keep?: string): boolean {
    const but = `:not(.pause-menu)${keep ? `:not(${keep})` : ''}`;
    const crosses = [...ui.querySelectorAll<HTMLButtonElement>(`[data-action="drone-close"], .panel${but} .panel-x`)];
    for (const x of crosses) x.click();
    return crosses.length > 0;
}

/** One press of the button whose window is `own` (a selector). */
export function pressTop(ui: ParentNode, own: string, open: () => void, o: { over?: boolean } = {}): void {
    if (topPanel(ui)?.matches(own)) {
        closeCross(ui, own);
        return;
    }
    const mine = ui.querySelector(own) !== null;
    if (!o.over || mine) closeWindows(ui, own);
    if (!mine) open();
}

function closeCross(ui: ParentNode, own: string): void {
    ui.querySelector(own)?.querySelector<HTMLButtonElement>('.panel-x')?.click();
}

/** The Pause button: the pause menu, or away with it. Over the course editor there is no flight to pause: the page says so and how
 *  to go on. */
export function pressPause(ctx: FlightContext): void {
    pressTop(ctx.ui, '.pause-menu', () => {
        if (editModeOpen()) ctx.hud.flash(t('top.pause.editing'), 6000);
        else ctx.menu.open();
    });
}
