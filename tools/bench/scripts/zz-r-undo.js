// Independent check of c24-load: undo only the repair. The walls' worker does not start, so the page reads the walls itself.
(() => {
    const W = window.Worker;
    window.Worker = class extends W {
        constructor(u, o) {
            if (String(u).includes('walls-read')) { window.__undone = true; throw new Error('undone by the check'); }
            super(u, o);
        }
    };
})();
