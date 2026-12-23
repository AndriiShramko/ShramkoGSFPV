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
