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
