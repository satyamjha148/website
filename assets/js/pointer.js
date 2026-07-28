/**
 * Unified pointer engine.
 *
 * Replaces cursor.js + interactions.js. Everything that reacts to the mouse —
 * the cursor, the spotlight, card tilt, magnetic buttons, the hero device —
 * shares ONE pointermove listener and ONE requestAnimationFrame loop.
 *
 * Why it's built this way (the old version was janky):
 *   · Listeners never touch the DOM. They only record coordinates. All reads
 *     and writes happen once per frame, so the browser can't be forced into a
 *     read → write → read layout thrash.
 *   · getBoundingClientRect() is called on enter, not on every move. Rects are
 *     invalidated on scroll/resize instead of re-measured 120×/second.
 *   · Only transforms and opacity animate — no gradient interpolation, no
 *     mix-blend-mode, both of which repainted the whole viewport each frame.
 */

import { $, $$, el, prefersReducedMotion } from './utils/dom.js';

const MORPH_SELECTOR = 'a, button, .tag';
const TILT_SELECTOR = '.skill-card, .project-card, .stat-card, .pricing-card, .contact-card';
const MAGNET_SELECTOR = '.btn, .pricing-button, .theme-toggle';

const RING_EASE = 0.22;   // higher = tighter to the pointer
const DOT_EASE = 0.55;
const SHAPE_EASE = 0.25;
const MAX_TILT = 8;       // degrees
const MAGNET_PULL = 0.3;
const MORPH_MAX_WIDTH = 300;

export function initPointer() {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const ring = $('.cursor');
    const dot = $('.cursor-dot');
    const spotlight = $('#spotlight');

    if (!finePointer || prefersReducedMotion()) {
        [ring, dot, spotlight].forEach((node) => node && node.remove());
        document.body.style.cursor = 'auto';
        return;
    }

    /* ------------------------------------------------------------- state */

    const pointer = { x: innerWidth / 2, y: innerHeight / 2 };

    const cursor = {
        x: pointer.x, y: pointer.y,          // ring position
        dx: pointer.x, dy: pointer.y,        // dot position
        w: 22, h: 22, r: 11,                 // current shape
        tw: 22, th: 22, tr: 11,              // target shape
        tx: pointer.x, ty: pointer.y,        // target position (may snap to a box)
        boxed: false
    };

    const tilt = { node: null, rect: null, glare: null, rx: 0, ry: 0, trx: 0, try_: 0 };
    const magnet = { node: null, rect: null, x: 0, y: 0 };
    const phone = { node: $('.phone'), rx: 6, ry: -18 };

    prepareCards();

    /* --------------------------------------------------------- listeners */

    addEventListener('pointermove', (event) => {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
    }, { passive: true });

    // Cached rects go stale when the page moves under the pointer
    const invalidate = () => {
        if (tilt.node) tilt.rect = tilt.node.getBoundingClientRect();
        if (magnet.node) magnet.rect = magnet.node.getBoundingClientRect();
        if (cursor.boxed) cursor.boxed = false;
    };
    addEventListener('scroll', invalidate, { passive: true });
    addEventListener('resize', invalidate, { passive: true });

    addEventListener('pointerover', (event) => {
        const target = event.target;

        // --- cursor shape -------------------------------------------------
        const morph = target.closest?.(MORPH_SELECTOR);
        const card = target.closest?.(TILT_SELECTOR);

        if (morph) {
            const rect = morph.getBoundingClientRect();
            if (rect.width <= MORPH_MAX_WIDTH) {
                // Wrap the element like a focus ring
                const radius = parseFloat(getComputedStyle(morph).borderRadius) || 8;
                cursor.tw = rect.width + 14;
                cursor.th = rect.height + 12;
                cursor.tr = Math.min(radius + 7, cursor.th / 2);
                cursor.tx = rect.left + rect.width / 2;
                cursor.ty = rect.top + rect.height / 2;
                cursor.boxed = true;
                ring.classList.add('is-boxed');
            }
        } else if (card) {
            setFreeCursor(56);
        } else {
            setFreeCursor(22);
        }

        // --- tilt ---------------------------------------------------------
        if (card && card !== tilt.node) {
            releaseTilt();
            tilt.node = card;
            tilt.rect = card.getBoundingClientRect();
            tilt.glare = card.querySelector('.tilt-glare');
            card.style.willChange = 'transform';
        } else if (!card && tilt.node) {
            releaseTilt();
        }

        // --- magnet -------------------------------------------------------
        const pull = target.closest?.(MAGNET_SELECTOR);
        if (pull && pull !== magnet.node) {
            releaseMagnet();
            magnet.node = pull;
            magnet.rect = pull.getBoundingClientRect();
        } else if (!pull && magnet.node) {
            releaseMagnet();
        }
    }, { passive: true });

    addEventListener('pointerdown', () => ring.classList.add('is-down'));
    addEventListener('pointerup', () => ring.classList.remove('is-down'));

    document.addEventListener('pointerleave', () => {
        ring.style.opacity = '0';
        dot.style.opacity = '0';
    });
    document.addEventListener('pointerenter', () => {
        ring.style.opacity = '1';
        dot.style.opacity = '1';
    });

    function setFreeCursor(size) {
        cursor.tw = size;
        cursor.th = size;
        cursor.tr = size / 2;
        cursor.boxed = false;
        ring.classList.remove('is-boxed');
    }

    function releaseTilt() {
        if (!tilt.node) return;
        tilt.node.style.transform = '';
        tilt.node.style.willChange = '';
        if (tilt.glare) tilt.glare.style.opacity = '0';
        tilt.node = null;
        tilt.rect = null;
        tilt.glare = null;
        tilt.trx = 0;
        tilt.try_ = 0;
    }

    function releaseMagnet() {
        if (!magnet.node) return;
        magnet.node.style.transform = '';
        magnet.node = null;
        magnet.rect = null;
    }

    /* -------------------------------------------------------------- loop */

    let prevW = 0;
    let prevH = 0;

    function frame() {
        // --- cursor -------------------------------------------------------
        const targetX = cursor.boxed ? cursor.tx : pointer.x;
        const targetY = cursor.boxed ? cursor.ty : pointer.y;

        cursor.x += (targetX - cursor.x) * RING_EASE;
        cursor.y += (targetY - cursor.y) * RING_EASE;
        cursor.dx += (pointer.x - cursor.dx) * DOT_EASE;
        cursor.dy += (pointer.y - cursor.dy) * DOT_EASE;

        cursor.w += (cursor.tw - cursor.w) * SHAPE_EASE;
        cursor.h += (cursor.th - cursor.h) * SHAPE_EASE;
        cursor.r += (cursor.tr - cursor.r) * SHAPE_EASE;

        ring.style.transform =
            `translate3d(${cursor.x - cursor.w / 2}px, ${cursor.y - cursor.h / 2}px, 0)`;

        // Writing width/height forces layout — only do it when it actually moved
        if (Math.abs(cursor.w - prevW) > 0.25 || Math.abs(cursor.h - prevH) > 0.25) {
            ring.style.width = `${cursor.w}px`;
            ring.style.height = `${cursor.h}px`;
            ring.style.borderRadius = `${cursor.r}px`;
            prevW = cursor.w;
            prevH = cursor.h;
        }

        dot.style.transform = `translate3d(${cursor.dx - 3}px, ${cursor.dy - 3}px, 0)`;

        // --- spotlight (transform, not a gradient re-render) ---------------
        if (spotlight) {
            spotlight.style.transform =
                `translate3d(${pointer.x - 450}px, ${pointer.y - 450}px, 0)`;
        }

        // --- card tilt ----------------------------------------------------
        if (tilt.node && tilt.rect) {
            const px = (pointer.x - tilt.rect.left) / tilt.rect.width;
            const py = (pointer.y - tilt.rect.top) / tilt.rect.height;

            tilt.trx = (0.5 - py) * MAX_TILT * 2;
            tilt.try_ = (px - 0.5) * MAX_TILT * 2;
            tilt.rx += (tilt.trx - tilt.rx) * 0.18;
            tilt.ry += (tilt.try_ - tilt.ry) * 0.18;

            tilt.node.style.transform =
                `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-8px) scale(1.015)`;

            if (tilt.glare) {
                tilt.glare.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
                tilt.glare.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
                tilt.glare.style.opacity = '1';
            }
        }

        // --- magnetic buttons ---------------------------------------------
        if (magnet.node && magnet.rect) {
            const cx = magnet.rect.left + magnet.rect.width / 2;
            const cy = magnet.rect.top + magnet.rect.height / 2;
            magnet.x += ((pointer.x - cx) * MAGNET_PULL - magnet.x) * 0.2;
            magnet.y += ((pointer.y - cy) * MAGNET_PULL - magnet.y) * 0.2;
            magnet.node.style.transform =
                `translate3d(${magnet.x.toFixed(2)}px, ${magnet.y.toFixed(2)}px, 0)`;
        } else {
            magnet.x *= 0.85;
            magnet.y *= 0.85;
        }

        // --- hero device ----------------------------------------------------
        if (phone.node) {
            const nx = pointer.x / innerWidth - 0.5;
            const ny = pointer.y / innerHeight - 0.5;
            phone.ry += ((-18 + nx * 18) - phone.ry) * 0.07;
            phone.rx += ((6 - ny * 13) - phone.rx) * 0.07;
            phone.node.style.transform =
                `rotateY(${phone.ry.toFixed(2)}deg) rotateX(${phone.rx.toFixed(2)}deg)`;
        }

        requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
}

/** Add the tilt class + glare layer once, up front. */
function prepareCards() {
    $$(TILT_SELECTOR).forEach((card) => {
        card.classList.add('tilt');
        card.append(el('span', { class: 'tilt-glare', 'aria-hidden': 'true' }));
    });
}
