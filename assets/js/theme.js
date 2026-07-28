/**
 * Dark / light theme switching.
 *
 * The saved theme is applied by an inline script in index.html before first
 * paint; this module only wires up the toggle button and keeps the icon and
 * <meta name="theme-color"> in sync.
 */

import { $ } from './utils/dom.js';

const STORAGE_KEY = 'theme';
const THEME_COLORS = { dark: '#0a0a0a', light: '#e0f2f1' };

export function initTheme() {
    const toggle = $('#themeToggle');
    const root = document.documentElement;

    applyTheme(root.getAttribute('data-theme') || preferredTheme(), { persist: false });

    if (toggle) {
        toggle.addEventListener('click', () => {
            const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            applyTheme(next);
        });
    }

    // Follow the OS only while the visitor hasn't made an explicit choice.
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', (event) => {
        if (readStoredTheme()) return;
        applyTheme(event.matches ? 'light' : 'dark', { persist: false });
    });
}

function applyTheme(theme, { persist = true } = {}) {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);

    const themeIcon = $('#themeToggle i');
    if (themeIcon) {
        themeIcon.classList.toggle('fa-moon', theme === 'dark');
        themeIcon.classList.toggle('fa-sun', theme === 'light');
    }

    const themeColor = document.head.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', THEME_COLORS[theme]);

    if (persist) {
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch (error) {
            /* storage blocked (private mode) — the theme still applies for this visit */
        }
    }
}

function readStoredTheme() {
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        return value === 'dark' || value === 'light' ? value : null;
    } catch (error) {
        return null;
    }
}

function preferredTheme() {
    return readStoredTheme()
        || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
}
