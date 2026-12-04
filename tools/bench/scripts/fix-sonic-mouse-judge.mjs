// Pure judging helpers of tools/bench/scripts/fix-sonic-mouse-probe.mjs (lane fix-mouse2, train 5). No browser, no clock: they take the
// page's state samples the probe records (its readState) and say what state the craft is in and what to do with a run. Kept apart so
// that a unit test can run them (the probe itself opens a browser when it is imported).
//
// Why they exist (docs/wip/fix-mouse2.md): the probe used to move the mouse while the craft sat on the ground at the spawn, in
// contact with the scan; in 2 of 20 live runs it was pinned or wedged there and the heading stood while the page followed the mouse
// (aim and gimbal right). That is not a pilot steering a craft in flight. The row now measures only in the flying state.

/** the craft is airborne when it is this high over the ground, metres */
export const AIR_M = 1.5;
/** the row waits at most this long for the flying state, seconds */
export const TAKEOFF_S = 10;
/** a row is flown again at most this many times after a crash or a craft that never lifted */
export const MAX_RETRIES = 2;

/** a card name the page always shows and that holds nothing: the walls panel */
const ALWAYS_THERE = new Set(['walls-panel']);

/** cards or dialogs open that hold the game (the walls panel excluded) */
export const openCards = (s) => (s?.cards ?? []).filter((c) => !ALWAYS_THERE.has(c));

/**
 * The flying state: motors armed, not crashed, not paused, no card open, and in the air: airM over the ground below AND, when the
 * height where the run began (y0) is known, airM over that too (at a spawn under the floor of the collision the page's ground
 * reading is a long way down while the craft sits on the surface: the ground reading alone says "flying" there).
 * @param {object|null} s one readState sample
 * @param {number|null} [y0] the craft's height (pos[1], up) before it took off
 * @param {number} [airM]
 */
export function isFlying(s, y0 = null, airM = AIR_M) {
    if (!s) return false;
    const climbed = y0 === null || (Array.isArray(s.pos) && s.pos[1] - y0 >= airM);
    // no ground reading at all (null: nothing within the probe's range below) is a craft high in the air, once it has climbed
    const high = typeof s.groundM === 'number' ? s.groundM >= airM : s.groundM === null && y0 !== null;
    return s.armed === true && s.crashed === false && s.paused === false && openCards(s).length === 0 && high && climbed;
}

/**
 * Whether the craft crashed or was put back (a respawn) between `from` and `to`: its crashed flag in either, or the page's
 * crash or respawn counts higher than at `from`.
 */
export function crashedBetween(from, to) {
    if (!from || !to) return false;
    return to.crashed === true || from.crashed === true || (to.crashes ?? 0) > (from.crashes ?? 0) || (to.respawns ?? 0) > (from.respawns ?? 0);
}

/**
 * What a flight attempt of the row came to, from the states before the move (`before`) and with every trail sample (`states`).
 *  - 'not-flying': the craft was not in the flying state when the mouse was to move (the row is flown again);
 *  - 'crashed': it crashed or was respawned during the move (flown again);
 *  - 'measure': it flew all the way: the heading is judged.
 * `reachedAt` (the first trail sample at which the heading reached the asked turn, -1 never; null unknown): a crash after free
 * samples in which the heading had NOT reached the turn is not flown again: that flight was free and did not follow the mouse,
 * so it is judged ('measure', and the heading never reached the turn: FAIL). A crash at the first sample, or after the heading
 * reached the turn, is flown again.
 */
export function attemptKind(before, states, y0 = null, reachedAt = null) {
    if (!isFlying(before, y0)) return 'not-flying';
    const k = crashIndex(before, states);
    if (k < 0) return 'measure';
    if (reachedAt === null || k === 0 || (reachedAt >= 0 && reachedAt < k)) return 'crashed';
    return 'measure';
}

/** the first trail sample at which the craft had crashed or been put back since `before`, -1 none */
export const crashIndex = (before, states) => states.findIndex((s) => crashedBetween(before, s));

/**
 * The row's final verdict from its attempts. `kind` is the last attempt's kind, `followed` whether the heading and the camera followed
 * the mouse in that attempt. A craft that flew and did not follow is a FAIL ('flying-no-follow'); a row that never reached the
 * flying state or kept crashing is a FAIL with that reason.
 * @returns {{verdict: 'PASS'|'FAIL', reason: string|null}}
 */
export function rowVerdict(kind, followed) {
    if (kind === 'not-flying') return { verdict: 'FAIL', reason: 'never-flying' };
    if (kind === 'crashed') return { verdict: 'FAIL', reason: 'crashed-every-attempt' };
    return followed ? { verdict: 'PASS', reason: null } : { verdict: 'FAIL', reason: 'flying-no-follow' };
}
