/**
 * Renders every section from the content object.
 *
 * Each renderer is independent and gets its own slice of the JSON, so adding a
 * section means: add a key to content.json + a renderer here + a <section> in
 * index.html.
 */

import { el, icon, mount, template, $ } from './utils/dom.js';

/* -------------------------------------------------------------------------
   Entry point
   ------------------------------------------------------------------------- */

export function renderAll(content) {
    renderMeta(content.meta);
    renderNav(content.nav);
    renderHero(content.hero);
    renderSkills(content.skills);
    renderProjects(content.projects);
    renderAbout(content.about);
    renderPricing(content.pricing);
    renderContact(content.contact);
    renderFooter(content.footer, content.meta);
}

/* -------------------------------------------------------------------------
   Document head
   ------------------------------------------------------------------------- */

function renderMeta(meta = {}) {
    if (meta.title) {
        document.title = meta.title;
        setMetaContent('property', 'og:title', meta.title);
    }
    if (meta.description) {
        setMetaContent('name', 'description', meta.description);
        setMetaContent('property', 'og:description', meta.description);
    }
    if (meta.author) {
        setMetaContent('name', 'author', meta.author);
    }
}

function setMetaContent(attr, key, value) {
    let tag = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!tag) {
        tag = el('meta', { [attr]: key });
        document.head.append(tag);
    }
    tag.setAttribute('content', value);
}

/* -------------------------------------------------------------------------
   Navigation
   ------------------------------------------------------------------------- */

function renderNav(nav = {}) {
    const list = $('#navLinks');
    const links = (nav.links || []).map((link) =>
        el('li', {}, [el('a', { href: `#${link.id}`, text: link.label })])
    );
    mount(list, links);

    const menuToggle = $('#menuToggle');
    if (menuToggle && nav.menuLabel) menuToggle.setAttribute('aria-label', nav.menuLabel);

    const themeToggle = $('#themeToggle');
    if (themeToggle && nav.themeToggleLabel) {
        themeToggle.setAttribute('aria-label', nav.themeToggleLabel);
    }
}

/* -------------------------------------------------------------------------
   Hero
   ------------------------------------------------------------------------- */

function renderHero(hero = {}) {
    const buttons = (hero.buttons || []).map((button) =>
        el('a', {
            href: button.href,
            class: `btn btn-${button.variant || 'primary'}`
        }, [button.label, icon(button.icon)])
    );

    const text = el('div', { class: 'hero-text' }, [
        hero.badge && el('div', { class: 'hero-badge' }, [el('span', { text: hero.badge })]),
        el('h1', {}, [
            hero.greeting,
            hero.highlight && el('span', { class: 'highlight', text: hero.highlight })
        ]),
        hero.description && el('p', { class: 'hero-description', text: hero.description }),
        buttons.length ? el('div', { class: 'hero-buttons' }, buttons) : null
    ]);

    mount($('#home'), [text, renderDevice(hero.showcase)]);
}

/**
 * The 3D phone in the hero — a CSS-only device rendering a mock app screen
 * described by `hero.showcase` in content.json.
 */
function renderDevice(showcase) {
    if (!showcase) return null;

    const metrics = (showcase.metrics || []).map((metric) =>
        el('div', { class: 'phone-metric' }, [
            el('strong', { text: metric.value }),
            el('span', { text: metric.label })
        ])
    );

    // Deterministic bar heights so the chart looks designed, not random
    const bars = [42, 68, 55, 88, 61, 96, 74].map((height, index) =>
        el('span', {
            style: `height:${height}%;animation-delay:${index * 0.18}s`
        })
    );

    const rows = (showcase.rows || []).map((row) =>
        el('div', { class: 'phone-row' }, [icon(row.icon), row.label])
    );

    const tabs = (showcase.tabs || []).map((tabIcon) => icon(tabIcon));

    const chips = (showcase.chips || []).map((chip) =>
        el('div', { class: 'phone-chip' }, [icon(chip.icon), chip.label])
    );

    return el('div', { class: 'hero-visual' }, [
        el('div', { class: 'phone-stage' }, [
            el('div', { class: 'phone' }, [
                el('div', { class: 'phone-island' }),
                el('div', { class: 'phone-screen' }, [
                    el('div', { class: 'phone-status' }, [
                        el('span', { text: showcase.statusTime || '9:41' }),
                        el('span', {}, [
                            icon('fas fa-signal'),
                            icon('fas fa-wifi'),
                            icon('fas fa-battery-three-quarters')
                        ])
                    ]),
                    el('div', { class: 'phone-greeting' }, [
                        el('h4', { text: showcase.headline }),
                        el('p', { text: showcase.subline })
                    ]),
                    metrics.length ? el('div', { class: 'phone-metrics' }, metrics) : null,
                    el('div', { class: 'phone-chart' }, bars),
                    rows.length ? el('div', { class: 'phone-rows' }, rows) : null,
                    tabs.length ? el('div', { class: 'phone-tabs' }, tabs) : null
                ])
            ]),
            ...chips
        ])
    ]);
}

/* -------------------------------------------------------------------------
   Skills
   ------------------------------------------------------------------------- */

function renderSkills(skills = {}) {
    const cards = (skills.items || []).map((item) =>
        el('article', { class: 'skill-card' }, [
            el('div', { class: 'skill-icon' }, [icon(item.icon)]),
            el('h3', { text: item.title }),
            el('p', { text: item.description })
        ])
    );

    mount($('#skills'), [
        sectionTitle('skills', skills.title),
        el('div', { class: 'skills-grid' }, cards)
    ]);
}

/* -------------------------------------------------------------------------
   Projects
   ------------------------------------------------------------------------- */

function renderProjects(projects = {}) {
    const cards = (projects.items || []).map((project) => {
        const tags = (project.tags || []).map((tag) => el('span', { class: 'tag', text: tag }));

        const links = (project.links || []).map((link) => {
            const parts = link.iconPosition === 'before'
                ? [icon(link.icon), link.label]
                : [link.label, icon(link.icon)];

            return el('a', {
                href: link.href,
                class: 'project-link',
                ...externalAttrs(link.href)
            }, parts);
        });

        return el('article', { class: 'project-card' }, [
            el('div', { class: 'project-image' }, [
                el('img', {
                    src: project.image,
                    alt: project.alt || project.title || '',
                    loading: 'lazy',
                    decoding: 'async'
                })
            ]),
            el('div', { class: 'project-content' }, [
                tags.length ? el('div', { class: 'project-tags' }, tags) : null,
                el('h3', { text: project.title }),
                el('p', { text: project.description }),
                links.length ? el('div', { class: 'project-links' }, links) : null
            ])
        ]);
    });

    mount($('#projects'), [
        sectionTitle('projects', projects.title),
        el('div', { class: 'projects-grid' }, cards)
    ]);
}

/* -------------------------------------------------------------------------
   About
   ------------------------------------------------------------------------- */

function renderAbout(about = {}) {
    const paragraphs = (about.paragraphs || []).map((text) => el('p', { text }));

    const stats = (about.stats || []).map((stat) =>
        el('div', { class: 'stat-card' }, [
            el('div', {
                class: 'stat-number',
                // animations.js counts up to these values when the card scrolls in
                dataset: { value: String(stat.value), suffix: stat.suffix || '' },
                text: `${stat.value}${stat.suffix || ''}`
            }),
            el('div', { class: 'stat-label', text: stat.label })
        ])
    );

    mount($('#about'), [
        el('div', { class: 'about-content' }, [
            sectionTitle('about', about.title),
            ...paragraphs,
            stats.length ? el('div', { class: 'stats-grid' }, stats) : null
        ])
    ]);
}

/* -------------------------------------------------------------------------
   Pricing
   ------------------------------------------------------------------------- */

function renderPricing(pricing = {}) {
    const cards = (pricing.plans || []).map((plan) => {
        const features = (plan.features || []).map((feature) => el('li', { text: feature }));

        return el('article', {
            class: `pricing-card${plan.featured ? ' featured' : ''}`
        }, [
            plan.badge && el('span', { class: 'pricing-badge', text: plan.badge }),
            el('h3', { text: plan.name }),
            plan.description && el('p', { class: 'pricing-description', text: plan.description }),
            el('div', { class: 'pricing-price' }, [
                plan.price,
                plan.priceNote && el('span', { text: plan.priceNote })
            ]),
            features.length ? el('ul', { class: 'pricing-features' }, features) : null,
            plan.cta && el('a', {
                href: plan.cta.href,
                class: 'pricing-button',
                ...externalAttrs(plan.cta.href)
            }, [plan.cta.label])
        ]);
    });

    mount($('#pricing'), [
        sectionTitle('pricing', pricing.title),
        el('div', { class: 'pricing-grid' }, cards)
    ]);
}

/* -------------------------------------------------------------------------
   Contact
   ------------------------------------------------------------------------- */

function renderContact(contact = {}) {
    const cards = (contact.channels || []).map((channel) =>
        el('a', {
            href: channel.href,
            class: 'contact-card',
            ...(channel.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})
        }, [
            el('div', { class: 'contact-icon' }, [icon(channel.icon)]),
            el('h3', { text: channel.title }),
            el('p', { text: channel.value })
        ])
    );

    mount($('#contact'), [
        el('div', { class: 'contact-content' }, [
            sectionTitle('contact', contact.title),
            contact.intro && el('p', { class: 'contact-intro', text: contact.intro }),
            el('div', { class: 'contact-grid' }, cards)
        ])
    ]);
}

/* -------------------------------------------------------------------------
   Footer
   ------------------------------------------------------------------------- */

function renderFooter(footer = {}, meta = {}) {
    const year = meta.year || new Date().getFullYear();

    mount($('#siteFooter'), [
        footer.copyright && el('p', { text: template(footer.copyright, { year }) }),
        footer.note && el('p', { class: 'footer-note', text: footer.note })
    ]);
}

/* -------------------------------------------------------------------------
   Shared bits
   ------------------------------------------------------------------------- */

/** Section heading wired to the section's `aria-labelledby`. */
function sectionTitle(sectionId, text) {
    if (!text) return null;
    return el('h2', { class: 'section-title', id: `${sectionId}-title`, text });
}

/** Open off-site links in a new tab, safely. */
function externalAttrs(href) {
    return /^https?:\/\//i.test(href || '')
        ? { target: '_blank', rel: 'noopener noreferrer' }
        : {};
}
