// A bug report inside the API's limits (lane m92-log): the page measures it as the form sends it and leaves out what is worth
// least, so a report is never refused for its size. No page here: tools/bench/test/m92-log-trail.test.ts runs it in Node.
import type { TrailReport } from './trail';

/** The report on the wire (gzip where the browser has it) and unpacked: under the API's 512 KB and 2 MB (apps/api/server.py MAX_UPLOAD, MAX_INFLATED) with room for the message. */
export const WIRE_MAX_BYTES = 480 * 1024;
export const UNPACKED_MAX_BYTES = 1900 * 1024;

/** The bytes `v` takes on the wire as the form sends it (feedback.ts post), and unpacked. */
async function sizeOf(v: unknown): Promise<{ wire: number; unpacked: number }> {
    const blob = new Blob([JSON.stringify(v)]);
    if (typeof CompressionStream === 'undefined') return { wire: blob.size, unpacked: blob.size };
    const gz = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    return { wire: gz.byteLength, unpacked: blob.size };
}

/**
 * The report inside the API's limits: a report that is refused for its size tells nobody anything. What goes first is what
 * is worth least for a replay: the flight log (stick input alone), then the oldest half of the trail, again and again.
 */
export async function fitReport(d: Record<string, unknown>, size: (v: unknown) => Promise<{ wire: number; unpacked: number }> = sizeOf): Promise<Record<string, unknown>> {
    let out = d;
    for (;;) {
        const s = await size(out);
        if (s.wire <= WIRE_MAX_BYTES && s.unpacked <= UNPACKED_MAX_BYTES) return out;
        const log = out.flightLog as { omitted?: string; records?: number } | undefined;
        const t = out.trail as TrailReport | undefined;
        if (log && !log.omitted) out = { ...out, flightLog: { omitted: 'no room in the report', records: log.records } };
        else if (t && (t.events.length > 1 || t.before !== undefined)) {
            const half = Math.ceil(t.events.length / 2);
            const { before: _gone, ...rest } = t;
            out = { ...out, trail: { ...rest, events: t.events.slice(half), dropped: t.dropped + half } };
        } else return out;
    }
}
