/**
 * Signature UI details: scroll progress, sliding nav indicator, staggered card
 * reveals, hero text scramble and the tech ticker.
 *
 * Every scroll handler is passive and rAF-throttled; nothing here measures the
 * DOM inside an event listener.
 */

import { $, $$, el, prefersReducedMotion } from './utils/dom.js';

export function initUI(content = {}) {
    initScrollProgress();
    initNavIndicator();
    initStagger();
    initTicker(content.ticker);
    initScramble();
}

/* ----------------------------------------------------------- progress bar */

function initScrollProgress() {
    const bar = $('#scrollProgress');
    if (!bar) return;

    let ticking = false;

    const update = () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        const ratio = max > 0 ? scrollY / max : 0;
        bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
        ticking = false;
    };

    addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }, { passive: true });

    update();
}

/* ------------------------------------------------------- nav pill indicator */

function initNavIndicator() {
    const list = $('#navLinks');
    if (!list || !matchMedia('(min-width: 769px)').matches) return;

    const pill = el('span', { class: 'nav-pill', 'aria-hidden': 'true' });
    list.append(pill);

    const moveTo = (link) => {
        if (!link) {
            pill.style.opacity = '0';
            return;
        }
        const rect = link.getBoundingClientRect();
        const base = list.getBoundingClientRect();
        pill.style.opacity = '1';
        pill.style.width = `${rect.width + 26}px`;
        pill.style.transform =
            `translate3d(${rect.left - base.left - 13}px, 0, 0)`;
    };

    const activeLink = () => list.querySelector('a.active');

    list.addEventListener('pointerover', (event) => {
        const link = event.target.closest('a');
        if (link) moveTo(link);
    });

    list.addEventListener('pointerleave', () => moveTo(activeLink()));

    // navigation.js toggles .active as sections scroll past
    new MutationObserver(() => {
        if (!list.matches(':hover')) moveTo(activeLink());
    }).observe(list, { attributes: true, subtree: true, attributeFilter: ['class'] });

    addEventListener('resize', () => moveTo(activeLink()), { passive: true });
    requestAnimationFrame(() => moveTo(activeLink()));
}

/* ------------------------------------------------------- staggered reveals */

function initStagger() {
    if (prefersReducedMotion()) return;

    const groups = $$('.skills-grid, .projects-grid, .stats-grid, .pricing-grid, .contact-grid');

    groups.forEach((group) => {
        const children = Array.from(group.children);
        children.forEach((child, index) => {
            child.classList.add('reveal-item');
            // each card trails the one before it
            child.style.transitionDelay = `${Math.min(index * 90, 600)}ms`;
        });

        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                children.forEach((child) => child.classList.add('is-in'));
                obs.disconnect();
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -80px 0px' });

        observer.observe(group);
    });
}

/* ------------------------------------------------------------------ ticker */

function initTicker(items) {
    const track = $('#tickerTrack');
    if (!track || !items || !items.length) return;

    // Rendered twice so the loop has no visible seam
    const build = () => items.map((item) =>
        el('span', { class: 'ticker-item' }, [
            el('i', { class: item.icon, 'aria-hidden': 'true' }),
            item.label
        ])
    );

    track.append(...build(), ...build());
}

/* ---------------------------------------------------------------- scramble */

function initScramble() {
    const node = $('.hero h1 .highlight');
    if (!node || prefersReducedMotion()) return;

    const finalText = node.textContent;
    const chars = '!<>-_\\/[]{}—=+*^?#________';
    const duration = 1100;
    const start = performance.now();

    // Lock the box so the layout doesn't jitter while characters change
    node.style.minHeight = `${node.getBoundingClientRect().height}px`;

    function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const settled = Math.floor(finalText.length * progress);

        let out = finalText.slice(0, settled);
        for (let i = settled; i < finalText.length; i++) {
            out += finalText[i] === ' '
                ? ' '
                : chars[Math.floor(Math.random() * chars.length)];
        }

        node.textContent = out;

        if (progress < 1) {
            requestAnimationFrame(tick);
        } else {
            node.textContent = finalText;
            node.style.minHeight = '';   // release the lock so it can reflow
        }
    }

    requestAnimationFrame(tick);
}
