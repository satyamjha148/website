// Portfolio entry: loads content.json, renders sections, wires the theme panel.

const $ = (s, r = document) => r.querySelector(s);

/** Build an element. Text goes in via textContent, so content.json can't inject HTML. */
function h(tag, attrs = {}, kids = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'text') n.textContent = v;
        else n.setAttribute(k, v);
    }
    for (const c of [].concat(kids)) if (c) n.append(c);
    return n;
}

const isExternal = (href) => /^https?:/.test(href);
function link(text, href, cls) {
    return h('a', { href, class: cls, text, ...(isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}) });
}
const tagList = (items) => h('ul', { class: 'tags' }, items.map((t) => h('li', { text: t })));
const heading = (label, title, intro) => [
    h('p', { class: 'label', text: label }),
    h('h2', { class: 'title', text: title }),
    intro && h('p', { class: 'lead', text: intro })
].filter(Boolean);

/* ---------- Sections ---------- */

function renderHero(c) {
    $('#top').append(
        h('p', { class: 'label', text: c.role }),
        h('h1', { text: c.headline }),
        h('p', { class: 'lead', text: c.summary }),
        h('dl', { class: 'facts' }, c.facts.map(([k, v]) => h('div', {}, [h('dt', { text: k }), h('dd', { text: v })]))),
        h('div', { class: 'actions' }, [
            link('View apps', '#apps', 'btn primary'),
            h('a', { href: c.resume, class: 'btn', download: '', text: 'Download resume' }),
            link('Contact me', '#contact', 'btn')
        ]),
        h('p', { class: 'socials' }, c.socials.flatMap(([n, u], i) => [i ? ' · ' : '', link(n, u)]).filter((x) => x !== ''))
    );
}

function renderApps(c) {
    const apps = c.items.map((a) => h('article', { class: 'app' }, [
        h('div', {}, [
            h('div', { class: 'app-head' }, [
                h('img', { src: a.icon, alt: '', width: 56, height: 56, loading: 'lazy' }),
                h('div', {}, [h('h3', { text: a.name }), h('p', { class: 'kind', text: `${a.kind} · ${a.period}` })])
            ]),
            h('p', { text: a.summary }),
            tagList(a.stack),
            h('div', { class: 'links' }, a.links.map((l) => link(l.label, l.href)))
        ]),
        h('div', { class: 'shots', tabindex: 0, role: 'group', 'aria-label': `${a.name} screenshots` },
            a.shots.map((s, i) => h('img', { src: `assets/img/apps/${s}.jpg`, alt: `${a.name} screenshot ${i + 1}`, loading: 'lazy' })))
    ]));
    $('#apps').append(...heading('01 · mobile', c.title, c.intro), ...apps);
}

function renderWeb(c) {
    const wrap = h('div', { class: 'sites' });
    const empty = h('p', { class: 'web-empty', hidden: '', text: 'All windows closed. Refresh the page to bring them back.' });
    let open = c.items.length;

    c.items.forEach((s, idx) => {
        const light = (cls, label, fn) => { const b = h('button', { type: 'button', class: `light ${cls}`, 'aria-label': label, title: label }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
        const card = h('article', { class: 'win' });
        const toggleMin = () => card.classList.toggle('min');
        const close = () => {
            card.classList.add('closing');
            setTimeout(() => { card.remove(); if (--open === 0) empty.hidden = false; }, 260);
        };
        const maximize = () => window.Demo && window.Demo.open(idx + 1);

        const bar = h('div', { class: 'win-bar' }, [
            h('div', { class: 'lights' }, [light('close', `Close ${s.name}`, close), light('min', `Minimize ${s.name}`, toggleMin), light('max', `Maximize ${s.name}`, maximize)]),
            h('span', { class: 'win-url', text: s.url.replace(/^https?:\/\//, '') })
        ]);
        bar.addEventListener('dblclick', toggleMin);

        const shot = h('button', { type: 'button', class: 'win-shot', 'aria-label': `Open the ${s.name} tour` }, [
            h('img', { src: s.image, alt: `${s.name} homepage`, loading: 'lazy' }),
            h('span', { class: 'play', text: 'Watch tour' })
        ]);
        shot.addEventListener('click', maximize);

        const pages = s.tour.map((p) => p.label).join(' · ');
        card.append(bar, h('div', { class: 'win-body' }, [h('div', {}, [
            shot,
            h('div', { class: 'site-body' }, [
                h('h3', { text: s.name }),
                h('p', { text: s.summary }),
                h('p', { class: 'kind', text: `Tour: ${pages}` }),
                tagList(s.stack),
                h('div', { class: 'links' }, [link('Visit site', s.url)])
            ])
        ])]));
        wrap.append(card);
    });
    $('#web').append(...heading('02 · web', c.title, c.intro), wrap, empty);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parseYM = (s) => { const [y, m] = s.split('-').map(Number); return { y, m: m - 1 }; };
const fmtYM = (s) => { const { y, m } = parseYM(s); return `${MONTHS[m]} ${y}`; };
function span(start, end) {
    const a = parseYM(start);
    const now = new Date();
    const b = end ? parseYM(end) : { y: now.getFullYear(), m: now.getMonth() };
    const total = (b.y - a.y) * 12 + (b.m - a.m) + 1; // inclusive of the start month
    const yrs = Math.floor(total / 12), mos = total % 12;
    return [yrs && `${yrs} yr${yrs > 1 ? 's' : ''}`, mos && `${mos} mo${mos > 1 ? 's' : ''}`].filter(Boolean).join(' ') || '1 mo';
}

function renderExperience(c) {
    const jobs = c.items.map((j) => {
        const starts = j.roles.map((r) => r.start).sort();
        const ends = j.roles.map((r) => r.end);
        const current = ends.some((e) => !e);
        const overall = span(starts[0], current ? null : ends.sort().at(-1));
        return h('article', { class: 'job reveal' }, [
            h('span', { class: current ? 'node live' : 'node', 'aria-hidden': 'true' }),
            h('div', { class: 'job-head' }, [
                h('h3', { text: j.company }),
                h('p', { class: 'meta', text: `${j.type} · ${j.place} · ${overall}` })
            ]),
            h('ul', { class: 'roles' }, j.roles.map((r) => h('li', {}, [
                h('strong', { text: r.title }),
                h('span', { text: `${fmtYM(r.start)} – ${r.end ? fmtYM(r.end) : 'Present'} · ${span(r.start, r.end)}` }),
                !r.end && h('em', { class: 'badge', text: 'Present' })
            ]))),
            h('div', { class: 'metrics' }, j.metrics.map(([v, l]) => h('div', {}, [h('b', { text: v }), h('span', { text: l })]))),
            h('ul', { class: 'did' }, j.points.map((p) => h('li', { text: p }))),
            tagList(j.stack)
        ]);
    });
    $('#experience').append(...heading('03 · experience', c.title, c.intro),
        h('div', { class: 'timeline' }, jobs), h('p', { class: 'edu', text: c.education }));
    observeReveal();
}

function observeReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        items.forEach((i) => i.classList.add('in')); return;
    }
    const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    items.forEach((i) => io.observe(i));
}

function renderSkills(c) {
    $('#skills').append(...heading('04 · skills', c.title),
        h('dl', { class: 'skills-list' }, c.groups.map(([k, v]) => h('div', { class: 'skill' }, [h('dt', { text: k }), h('dd', { text: v })]))));
}

function renderContact(c) {
    $('#contact').append(...heading('05 · contact', c.title, c.intro),
        h('div', { class: 'contact-list' }, c.links.map((l) =>
            h('a', { class: l.primary ? 'primary' : null, href: l.href, ...(isExternal(l.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}) },
                [h('span', { class: 'k', text: l.label }), h('span', { class: 'v', text: l.value })]))));
}

function renderChrome(content) {
    const links = [['apps', 'apps'], ['web', 'web'], ['experience', 'experience'], ['skills', 'skills'], ['contact', 'contact']];
    $('#nav').append(h('button', { type: 'button', class: 'nav-demo', 'data-demo-toggle': '', 'aria-expanded': 'false', 'aria-controls': 'demoWin', text: '▶ demo' }), ...links.map(([id, label]) => h('a', { href: `#${id}`, text: label })));
    $('#foot').textContent = `© ${new Date().getFullYear()} ${content.meta.name} · Delhi, India`;
}

/* ---------- Active nav link (one observer, no scroll handlers) ---------- */

function watchSections() {
    const links = new Map([...document.querySelectorAll('#nav a')].map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
            if (!e.isIntersecting) continue;
            links.forEach((a) => a.classList.remove('on'));
            links.get(e.target.id)?.classList.add('on');
        }
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => io.observe($(`#${id}`)));
}

/* ---------- Theme customizer ---------- */

const PRESETS = [
    ['matte', 'Matte black', '#111111'],
    ['graphite', 'Graphite', '#1e2023'],
    ['mono', 'True black', '#000000'],
    ['paper', 'Paper', '#f2f2f0']
];
const ACCENTS = ['#ffffff', '#9aa0a6', '#4ade80', '#60a5fa', '#fbbf24', '#f87171', '#c084fc'];
const root = document.documentElement;

const loadPalette = () => { try { return JSON.parse(localStorage.getItem('palette')) || {}; } catch { return {}; } };
const savePalette = (p) => { try { localStorage.setItem('palette', JSON.stringify(p)); } catch { /* storage blocked */ } };

const hex = (v) => {
    const m = String(v).trim().match(/^#([0-9a-f]{3})$/i);
    return m ? '#' + [...m[1]].map((c) => c + c).join('') : String(v).trim();
};

function syncPickers() {
    const cs = getComputedStyle(root);
    $('#pBg').value = hex(cs.getPropertyValue('--bg'));
    $('#pFg').value = hex(cs.getPropertyValue('--fg'));
    $('#pAccent').value = hex(cs.getPropertyValue('--accent'));
    const bg = $('#pBg').value;
    $('meta[name="theme-color"]').setAttribute('content', bg);
    document.querySelectorAll('.preset').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.preset === root.getAttribute('data-theme') && !root.style.getPropertyValue('--bg'))));
}

function initTheme() {
    const state = loadPalette();
    const panel = $('#themePanel');
    const btn = $('#themeBtn');

    $('#presets').append(...PRESETS.map(([id, name, c]) => {
        const b = h('button', { class: 'preset', type: 'button', 'data-preset': id }, [h('i', { style: `background:${c}` }), name]);
        b.addEventListener('click', () => {
            ['bg', 'fg', 'accent'].forEach((k) => root.style.removeProperty('--' + k));
            root.setAttribute('data-theme', id);
            savePalette({ preset: id });
            Object.keys(state).forEach((k) => delete state[k]);
            Object.assign(state, { preset: id });
            syncPickers();
        });
        return b;
    }));

    $('#swatches').append(...ACCENTS.map((c) => {
        const b = h('button', { class: 'swatch', type: 'button', style: `background:${c}`, 'aria-label': `Accent ${c}` });
        b.addEventListener('click', () => setCustom('accent', c));
        return b;
    }));

    function setCustom(key, value) {
        root.style.setProperty('--' + key, value);
        state.custom = { ...(state.custom || {}), [key]: value };
        savePalette(state);
        syncPickers();
    }
    [['pBg', 'bg'], ['pFg', 'fg'], ['pAccent', 'accent']].forEach(([id, key]) =>
        $('#' + id).addEventListener('input', (e) => setCustom(key, e.target.value)));

    $('#resetTheme').addEventListener('click', () => {
        ['bg', 'fg', 'accent'].forEach((k) => root.style.removeProperty('--' + k));
        root.setAttribute('data-theme', 'matte');
        try { localStorage.removeItem('palette'); } catch { /* ignore */ }
        Object.keys(state).forEach((k) => delete state[k]);
        syncPickers();
    });

    const toggle = (open) => { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', () => toggle(panel.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
    document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target) && e.target !== btn) toggle(false); });

    syncPickers();
}

/* ---------- Boot ---------- */

function boot() {
    const content = window.CONTENT;
    if (!content) { $('#bootError').hidden = false; return; }
    document.title = content.meta.title;
    renderHero(content.hero);
    renderApps(content.apps);
    renderWeb(content.web);
    renderExperience(content.experience);
    renderSkills(content.skills);
    renderContact(content.contact);
    renderChrome(content);
    initTheme();
    watchSections();
}

boot();
