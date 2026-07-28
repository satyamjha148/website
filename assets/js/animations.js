/**
 * Scroll-driven animations: section reveals and counting stat numbers.
 */

import { $$, prefersReducedMotion } from './utils/dom.js';

const COUNT_DURATION = 1600; // ms

export function initAnimations() {
    initScrollReveal();
    initCounters();
}

/* ------------------------------------------------------------------------- */

function initScrollReveal() {
    const targets = $$('.scroll-animate');
    if (!targets.length) return;

    if (prefersReducedMotion()) {
        targets.forEach((target) => target.classList.add('active'));
        return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('active');
            obs.unobserve(entry.target); // reveal once, then stop watching
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -100px 0px' });

    targets.forEach((target) => observer.observe(target));
}

/* ------------------------------------------------------------------------- */

function initCounters() {
    const counters = $$('.stat-number[data-value]');
    if (!counters.length) return;

    // Reduced motion: leave the final numbers rendered by render.js in place.
    if (prefersReducedMotion()) return;

    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            countUp(entry.target);
            obs.unobserve(entry.target);
        });
    }, { threshold: 0.5 });

    counters.forEach((counter) => observer.observe(counter));
}

function countUp(node) {
    const target = Number(node.dataset.value) || 0;
    const suffix = node.dataset.suffix || '';
    const start = performance.now();

    function tick(now) {
        const progress = Math.min((now - start) / COUNT_DURATION, 1);
        // easeOutCubic — fast start, gentle landing
        const eased = 1 - Math.pow(1 - progress, 3);

        node.textContent = `${Math.round(target * eased)}${suffix}`;

        if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
}
