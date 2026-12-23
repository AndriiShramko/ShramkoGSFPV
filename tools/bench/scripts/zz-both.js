// experiment of lane c24-load (never merged): the walls' body is read in a worker, the page gets it whole
(() => {
    const f = window.fetch.bind(window);
    const src = "onmessage = async (e) => { try { const r = await fetch(e.data.u, { headers: e.data.h }); const b = r.status === 304 ? null : await r.arrayBuffer(); postMessage({ s: r.status, h: [...r.headers], b }, b ? [b] : []); } catch (x) { postMessage({ err: String(x) }); } };";
    window.fetch = (u, i) => {
        if (!String(u).endsWith('.voxel.bin')) return f(u, i);
        return new Promise((ok, no) => {
            const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
            w.onerror = (e) => no(new Error(e.message));
            w.onmessage = (e) => {
                w.terminate();
                if (e.data.err) return no(new Error(e.data.err));
                (window.__workerRead ??= []).push(Math.round(performance.now()));
                console.log('worker read the body', Math.round(performance.now()));
                ok(new Response(e.data.b, { status: e.data.s, headers: e.data.h }));
            };
            w.postMessage({ u: String(new URL(u, location.href)), h: i?.headers ?? {} });
        });
    };
})();
// experiment of lane c24-load (never merged): no drawn frame until the walls' body is read and stored
(() => {
    const raf = window.requestAnimationFrame.bind(window), kept = [];
    let hold = false;
    window.requestAnimationFrame = (cb) => { if (!hold) return raf(cb); kept.push(cb); return 0; };
    const f = window.fetch.bind(window), put = Cache.prototype.put;
    window.fetch = (u, i) => { if (String(u).endsWith('.voxel.bin')) hold = true; return f(u, i); };
    Cache.prototype.put = async function (u, r) {
        try { return await put.call(this, u, r); } finally { if (String(u).endsWith('.voxel.bin')) { hold = false; for (const cb of kept.splice(0)) raf(cb); } }
    };
})();
