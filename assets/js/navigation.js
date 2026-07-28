/**
 * Navigation: mobile menu, smooth scrolling and the active-section highlight.
 */

import { $, $$, prefersReducedMotion } from './utils/dom.js';

export function initNavigation() {
    initMobileMenu();
    initSmoothScroll();
    initActiveSection();
}

/* ------------------------------------------------------------------------- */

function initMobileMenu() {
    const toggle = $('#menuToggle');
    const links = $('#navLinks');
    if (!toggle || !links) return;

    const setOpen = (open) => {
        links.classList.toggle('active', open);
        toggle.setAttribute('aria-expanded', String(open));

        const menuIcon = toggle.querySelector('i');
        if (menuIcon) {
            menuIcon.classList.toggle('fa-bars', !open);
            menuIcon.classList.toggle('fa-times', open);
        }
    };

    toggle.addEventListener('click', () => {
        setOpen(!links.classList.contains('active'));
    });

    // Close after picking a destination
    links.addEventListener('click', (event) => {
        if (event.target.closest('a')) setOpen(false);
    });

    // Close on outside click or Escape
    document.addEventListener('click', (event) => {
        if (!links.classList.contains('active')) return;
        if (event.target.closest('nav')) return;
        setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && links.classList.contains('active')) {
            setOpen(false);
            toggle.focus();
        }
    });
}

/* ------------------------------------------------------------------------- */

function initSmoothScroll() {
    document.addEventListener('click', (event) => {
        const anchor = event.target.closest('a[href^="#"]');
        if (!anchor) return;

        const hash = anchor.getAttribute('href');
        if (!hash || hash === '#') return;

        const target = document.querySelector(hash);
        if (!target) return;

        event.preventDefault();
        target.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'start'
        });

        // Keep the URL shareable without the extra jump default anchors cause
        history.replaceState(null, '', hash);
    });
}

/* ------------------------------------------------------------------------- */

function initActiveSection() {
    const links = $$('.nav-links a');
    if (!links.length) return;

    const byId = new Map(
        links.map((link) => [link.getAttribute('href').slice(1), link])
    );

    const sections = [...byId.keys()]
        .map((id) => document.getElementById(id))
        .filter(Boolean);

    if (!sections.length) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            links.forEach((link) => link.classList.remove('active'));
            byId.get(entry.target.id)?.classList.add('active');
        });
    }, {
        // Trigger when a section crosses the middle of the viewport
        rootMargin: '-45% 0px -45% 0px',
        threshold: 0
    });

    sections.forEach((section) => observer.observe(section));
}
