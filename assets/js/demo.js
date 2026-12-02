// Demo window: a floating, draggable macOS-style window (not modal, the page keeps scrolling).
// Tabs: the portfolio walkthrough video + an automatic scrolling tour of each client site.
(function () {
    const SPEEDS = { d: 280, t: 240, m: 220 };   // px/s of the on-screen image, per device (2x the original pace)
    const PAUSE_TOP = 350, PAUSE_END = 500;
    const MAX_SCROLL = 2600;           // each page is toured for at most this many on-screen px
    // Which version of the screenshots / video to show: phone, tablet or desktop layout
    const modeNow = () => (innerWidth <= 600 ? 'm' : innerWidth <= 1024 ? 't' : 'd');
    const suffix = { d: '', t: 'T', m: 'M' };
    const pick = (o, key) => o[key + suffix[modeNow()]] || o[key];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C = window.CONTENT;
    if (!C) return;

    const tabsData = [{ label: 'portfolio.webm', type: 'video' }]
        .concat(C.web.items.map((s) => ({ label: s.name, type: 'tour', site: s })));

    let win = null, built = false, active = 0, raf = 0;
    let playing = false, pos = 0, hold = 0, atEnd = false, page = 0;
    let els = {};

    const el = (tag, attrs, kids) => {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) { if (k === 'text') n.textContent = v; else if (v !== false && v != null) n.setAttribute(k, v); }
        (kids || []).forEach((c) => c && n.append(c));
        return n;
    };
    const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const syncToggles = (open) => document.querySelectorAll('[data-demo-toggle]').forEach((b) => b.setAttribute('aria-expanded', String(open)));

    function build() {
        built = true;
        const light = (cls, label, fn) => { const b = el('button', { type: 'button', class: `light ${cls}`, 'aria-label': label, title: label }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
        els.tabs = el('nav', { class: 'd-tabs', 'aria-label': 'Demos' });
        tabsData.forEach((t, i) => {
            const b = el('button', { type: 'button', class: 'd-tab', text: t.label });
            b.addEventListener('click', () => select(i));
            els.tabs.append(b);
        });
        els.stage = el('div', { class: 'd-stage' });
        els.foot = el('div', { class: 'd-foot' });
        els.status = el('div', { class: 'd-status' });
        els.bar = el('div', { class: 'win-bar d-bar' }, [
            el('div', { class: 'lights' }, [light('close', 'Close demo', close), light('min', 'Minimize demo', () => win.classList.toggle('min')), light('max', 'Make demo larger or smaller', () => { win.style.width = ''; win.style.height = ''; win.classList.toggle('big'); })]),
            el('span', { class: 'win-url', text: 'demo — ~/satyam.dev' })
        ]);
        win = el('div', { class: 'dwin', id: 'demoWin', role: 'dialog', 'aria-label': 'Demo', hidden: '' }, [
            els.bar,
            el('div', { class: 'd-body' }, [els.tabs, el('div', { class: 'd-main' }, [els.stage, els.foot])]),
            els.status
        ]);
        document.body.append(win);
        win.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
        els.bar.addEventListener('dblclick', () => win.classList.toggle('min'));
        drag();
    }

    /* ---- dragging by the title bar ---- */
    function drag() {
        let sx, sy, ox, oy, on = false;
        els.bar.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button')) return;
            const r = win.getBoundingClientRect();
            // freeze the current size, then position by left/top so it can go anywhere
            win.style.width = r.width + 'px'; if (!win.classList.contains('min')) win.style.height = r.height + 'px';
            win.style.left = r.left + 'px'; win.style.top = r.top + 'px'; win.style.right = 'auto'; win.style.bottom = 'auto';
            sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; on = true;
            els.bar.setPointerCapture(e.pointerId); win.classList.add('dragging');
        });
        els.bar.addEventListener('pointermove', (e) => {
            if (!on) return;
            const r = win.getBoundingClientRect();
            const lo = r.width <= innerWidth ? 0 : 60 - r.width, hi = r.width <= innerWidth ? innerWidth - r.width : innerWidth - 60;
            win.style.left = Math.min(hi, Math.max(lo, ox + e.clientX - sx)) + 'px';
            win.style.top = Math.min(innerHeight - 44, Math.max(0, oy + e.clientY - sy)) + 'px';
        });
        const up = () => { on = false; win.classList.remove('dragging'); };
        els.bar.addEventListener('pointerup', up); els.bar.addEventListener('pointercancel', up);
    }

    /* ---- tab content ---- */
    function stopAll() {
        cancelAnimationFrame(raf); raf = 0;
        const v = els.stage.querySelector('video'); if (v) v.pause();
    }
    function select(i) {
        stopAll(); active = i;
        [...els.tabs.children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', String(k === i)); });
        els.stage.textContent = ''; els.foot.textContent = '';
        const t = tabsData[i];
        t.type === 'video' ? showVideo() : showTour(t.site);
    }

    function showVideo() {
        const d = C.demo;
        const v = el('video', { controls: '', playsinline: '', preload: 'metadata', poster: pick(d, 'poster'), src: pick(d, 'video') });
        els.stage.append(v);
        (pick(d, 'chapters') || []).forEach(([t, label]) => {
            const b = el('button', { type: 'button', class: 'chip', text: `${fmt(t)} ${label}` });
            b.addEventListener('click', () => { v.currentTime = t; v.play(); });
            els.foot.append(b);
        });
        els.status.innerHTML = '';
        els.status.append(el('b', { text: '$ ' }), document.createTextNode('play portfolio.webm'));
        if (!reduce) v.play().catch(() => {});
    }

    function showTour(site) {
        const view = el('div', { class: 'd-view', 'data-lenis-prevent': '' });
        const img = el('img', { alt: '' }); view.append(img);
        els.stage.append(view);
        els.view = view; els.img = img;
        const prog = el('div', { class: 'd-prog' }, [el('i')]);
        const prev = el('button', { type: 'button', class: 'chip sq', 'aria-label': 'Previous page', text: '‹' });
        const play = el('button', { type: 'button', class: 'chip sq', 'aria-label': 'Pause tour' });
        const next = el('button', { type: 'button', class: 'chip sq', 'aria-label': 'Next page', text: '›' });
        const chips = site.tour.map((p, k) => { const b = el('button', { type: 'button', class: 'chip', text: p.label }); b.addEventListener('click', () => goto(k)); return b; });
        const visit = el('a', { class: 'chip', href: site.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open live ↗' });
        els.foot.append(prog, prev, play, next, ...chips, visit);

        const setPlay = (v) => { playing = v; play.textContent = v ? '❚❚' : '▶'; play.setAttribute('aria-label', v ? 'Pause tour' : 'Play tour'); status(); };
        const status = () => {
            els.status.textContent = '';
            els.status.append(el('b', { text: '$ ' }), document.createTextNode(`tour ${site.url.replace(/^https?:\/\//, '').replace(/\/$/, '')} — ${site.tour[page].label} ${page + 1}/${site.tour.length}${playing ? '' : ' (paused)'}`));
        };
        let swapId = 0;
        async function goto(k, keep) {
            page = (k + site.tour.length) % site.tour.length;
            const p = site.tour[page], id = ++swapId, url = pick(p, 'image');
            hold = 1e9;                                   // stand still until the next page has loaded
            chips.forEach((c, j) => c.classList.toggle('on', j === page));
            visit.href = p.url;
            if (!keep) status();
            const pre = new Image(); pre.src = url;
            try { await pre.decode(); } catch (e) { /* show whatever loads */ }
            if (id !== swapId) return;
            img.src = url; img.alt = `${site.name} — ${p.label}`;
            pos = 0; view.scrollTop = 0; hold = PAUSE_TOP;
            view.classList.remove('flash'); void view.offsetWidth; view.classList.add('flash');
        }
        play.addEventListener('click', () => setPlay(!playing));
        prev.addEventListener('click', () => goto(page - 1));
        next.addEventListener('click', () => goto(page + 1));
        const manual = () => { if (playing) setPlay(false); };
        view.addEventListener('wheel', manual, { passive: true });
        view.addEventListener('touchstart', manual, { passive: true });
        view.addEventListener('scroll', () => { if (!playing) pos = view.scrollTop; });

        page = 0; atEnd = false; goto(0); setPlay(!reduce); hold = 400;
        let last = performance.now();
        const frame = (now) => {
            const dt = Math.min(now - last, 50); last = now;
            if (!win.hidden && !win.classList.contains('min')) {
                if (playing) {
                    if (hold > 0) hold -= dt;
                    else {
                        const max = Math.min(view.scrollHeight - view.clientHeight, MAX_SCROLL);
                        if (pos >= max - 1) { hold = PAUSE_END; atEnd = true; }
                        else { pos += SPEEDS[modeNow()] * dt / 1000; view.scrollTop = pos; }
                    }
                    if (atEnd && hold <= 0) { atEnd = false; goto(page + 1, true); status(); }
                }
                const max = Math.max(1, Math.min(view.scrollHeight - view.clientHeight, MAX_SCROLL));
                prog.firstChild.style.width = ((page + Math.min(1, view.scrollTop / max)) / site.tour.length * 100) + '%';
            }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
    }

    /* ---- public ---- */
    function open(tab) {
        if (!built) build();
        win.hidden = false; win.classList.remove('min');
        if (typeof tab === 'number' || !els.stage.firstChild) select(typeof tab === 'number' ? tab : 0);
        else if (tab === undefined && tabsData[active].type === 'video') { const v = els.stage.querySelector('video'); if (v && !reduce) v.play().catch(() => {}); }
        syncToggles(true);
    }
    function close() {
        if (!win) return;
        stopAll(); win.hidden = true; els.stage.textContent = ''; els.foot.textContent = '';
        syncToggles(false);
    }
    function toggle() { (win && !win.hidden) ? close() : open(0); }

    let lastMode = modeNow();
    window.addEventListener('resize', () => {
        const m = modeNow();
        if (m !== lastMode) { lastMode = m; if (win && !win.hidden) select(active); }
    });
    window.Demo = { open, close, toggle };
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-demo-toggle]'); if (b) toggle(); });
})();
