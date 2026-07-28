/**
 * 3D particle field rendered on a canvas.
 *
 * Real perspective projection (no library): points live in a 3D box, the box
 * rotates, and each point is projected to 2D with fov / (fov + z). Near points
 * are bigger and brighter; nearby points are wired together.
 *
 * Colours are read from the CSS custom properties so the scene follows the theme.
 */

import { prefersReducedMotion } from './utils/dom.js';

const CONFIG = {
    count: 90,          // particles — pair count is count^2/2, keep it modest
    depth: 900,         // z spread
    spread: 1.35,       // x/y spread relative to viewport
    fov: 700,
    linkDistance: 130,  // px, in projected space
    rotationSpeed: 0.00008,
    parallax: 0.06,
    maxDpr: 1.75        // 2 doubled the fill cost for no visible gain on links
};

const LINK_DISTANCE_SQ = CONFIG.linkDistance * CONFIG.linkDistance;

export function initScene3D() {
    const canvas = document.getElementById('scene3d');
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particles = [];
    let accent = { r: 167, g: 139, b: 250 };

    let targetRotX = 0;
    let targetRotY = 0;
    let rotX = 0;
    let rotY = 0;
    let spin = 0;
    let scrollOffset = 0;
    let running = true;

    /* ---------------------------------------------------------------- setup */

    function readAccent() {
        const raw = getComputedStyle(document.documentElement)
            .getPropertyValue('--accent-light')
            .trim();

        const hex = raw.match(/^#([0-9a-f]{6})$/i);
        if (hex) {
            const n = parseInt(hex[1], 16);
            accent = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
            return;
        }

        const rgb = raw.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
        if (rgb) accent = { r: +rgb[1], g: +rgb[2], b: +rgb[3] };
    }

    function seed() {
        particles.length = 0;
        for (let i = 0; i < CONFIG.count; i++) {
            particles.push({
                x: (Math.random() - 0.5) * width * CONFIG.spread,
                y: (Math.random() - 0.5) * height * CONFIG.spread,
                z: (Math.random() - 0.5) * CONFIG.depth,
                r: Math.random() * 1.6 + 0.6,
                // gentle individual drift so the field never looks frozen
                dx: (Math.random() - 0.5) * 0.12,
                dy: (Math.random() - 0.5) * 0.12,
                dz: (Math.random() - 0.5) * 0.18
            });
        }
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
        width = window.innerWidth;
        height = window.innerHeight;

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        seed();
    }

    /* --------------------------------------------------------------- render */

    function project(p) {
        // rotate around Y then X
        const cosY = Math.cos(rotY + spin);
        const sinY = Math.sin(rotY + spin);
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);

        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y1 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;

        const scale = CONFIG.fov / (CONFIG.fov + z2 + CONFIG.depth * 0.75);

        return {
            x: width / 2 + x1 * scale,
            y: height / 2 + y1 * scale - scrollOffset,
            scale,
            depth: z2
        };
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        rotX += (targetRotX - rotX) * 0.05;
        rotY += (targetRotY - rotY) * 0.05;

        const projected = [];

        for (const p of particles) {
            if (!reduced) {
                p.x += p.dx;
                p.y += p.dy;
                p.z += p.dz;

                // wrap inside the box
                const bx = (width * CONFIG.spread) / 2;
                const by = (height * CONFIG.spread) / 2;
                const bz = CONFIG.depth / 2;
                if (p.x > bx) p.x = -bx; else if (p.x < -bx) p.x = bx;
                if (p.y > by) p.y = -by; else if (p.y < -by) p.y = by;
                if (p.z > bz) p.z = -bz; else if (p.z < -bz) p.z = bz;
            }

            projected.push(project(p));
        }

        // links first, so dots sit on top
        ctx.lineWidth = 1;
        for (let i = 0; i < projected.length; i++) {
            const a = projected[i];
            for (let j = i + 1; j < projected.length; j++) {
                const b = projected[j];
                const dx = a.x - b.x;
                // cheap axis reject before any multiply
                if (dx > CONFIG.linkDistance || dx < -CONFIG.linkDistance) continue;
                const dy = a.y - b.y;
                if (dy > CONFIG.linkDistance || dy < -CONFIG.linkDistance) continue;

                const distSq = dx * dx + dy * dy;   // no sqrt in the hot loop
                if (distSq > LINK_DISTANCE_SQ) continue;

                const dist = Math.sqrt(distSq);
                const strength = (1 - dist / CONFIG.linkDistance) * 0.5
                    * Math.min(a.scale, b.scale);

                ctx.strokeStyle = `rgba(${accent.r},${accent.g},${accent.b},${strength * 0.55})`;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
        }

        for (let i = 0; i < projected.length; i++) {
            const p = projected[i];
            const radius = particles[i].r * p.scale * 1.8;
            if (radius <= 0.1) continue;

            ctx.fillStyle = `rgba(${accent.r},${accent.g},${accent.b},${Math.min(p.scale, 1) * 0.85})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function loop() {
        if (!running) return;
        if (!reduced) spin += CONFIG.rotationSpeed * 16;
        draw();
        requestAnimationFrame(loop);
    }

    /* ---------------------------------------------------------------- input */

    resize();
    readAccent();

    window.addEventListener('resize', debounce(resize, 150));

    if (!reduced) {
        window.addEventListener('mousemove', (event) => {
            const nx = event.clientX / window.innerWidth - 0.5;
            const ny = event.clientY / window.innerHeight - 0.5;
            targetRotY = nx * CONFIG.parallax * Math.PI;
            targetRotX = -ny * CONFIG.parallax * Math.PI;
        }, { passive: true });

        window.addEventListener('scroll', () => {
            scrollOffset = window.scrollY * 0.08;
        }, { passive: true });
    }

    // Stop burning frames on a hidden tab
    document.addEventListener('visibilitychange', () => {
        running = !document.hidden;
        if (running) loop();
    });

    // Follow theme changes
    new MutationObserver(readAccent).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

    if (reduced) {
        draw(); // one static frame
        return;
    }

    loop();
}

function debounce(fn, wait) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), wait);
    };
}
