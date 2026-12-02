// Dotted rotating globe centred on Delhi. Scattered by scrolling, re-forms when you scroll back up.
// One canvas, one rAF loop that only draws while the hero is still on screen.
(function () {
    const canvas = document.getElementById('globe');
    const mask = window.LAND_MASK;
    if (!canvas || !mask) return;
    const ctx = canvas.getContext('2d');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const DELHI = { lat: 28.61, lon: 77.21 };
    const rad = Math.PI / 180;

    /* ---- land lookup ---- */
    const bytes = Uint8Array.from(atob(mask.data), (c) => c.charCodeAt(0));
    const isLand = (lat, lon) => {
        const i = Math.min(mask.w - 1, Math.floor((lon + 180) / 1.5));
        const j = Math.min(mask.h - 1, Math.floor((90 - lat) / 1.5));
        const k = j * mask.w + i;
        return (bytes[k >> 3] >> (7 - (k & 7))) & 1;
    };

    /* ---- dots: Fibonacci sphere, keep land only ---- */
    const dots = [];
    const N = 18000, golden = Math.PI * (3 - Math.sqrt(5));
    for (let n = 0; n < N; n++) {
        const y = 1 - (2 * (n + 0.5)) / N;
        const r = Math.sqrt(1 - y * y);
        const th = golden * n;
        const lat = Math.asin(y) / rad;
        const lon = ((th / rad + 180) % 360 + 360) % 360 - 180;
        if (!isLand(lat, lon)) continue;
        // unit vector in globe space (before rotation)
        const sx = Math.random() * 2 - 1, sy = Math.random() * 2 - 1, sz = Math.random() * 2 - 1;
        const sl = Math.hypot(sx, sy, sz) || 1;
        dots.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, lat, lon,
            vx: sx / sl, vy: sy / sl, vz: sz / sl, mag: 0.8 + Math.random() * 2.6, size: 0.9 + Math.random() * 0.7 });
    }
    // Convert lat/lon to xyz so rotation about the polar axis is simple.
    for (const d of dots) {
        const la = d.lat * rad, lo = d.lon * rad;
        d.x = Math.cos(la) * Math.sin(lo); d.y = Math.sin(la); d.z = Math.cos(la) * Math.cos(lo);
    }

    const hero = document.getElementById('top');

    /* ---- layout ---- */
    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, wide = true;
    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth; H = window.innerHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        wide = W >= 900;
        const hh = hero ? hero.offsetHeight : H * 0.7, top = 56;
        if (wide) { R = Math.min(hh * 0.3, W * 0.1, 150); cx = W * 0.8; cy = top + hh * 0.58; }
        else { R = Math.min(W * 0.2, 100); cx = W * 0.78; cy = top + hh * 0.2; }
        if (typeof hit !== 'undefined') { hit.style.width = hit.style.height = (R * 2) + 'px'; }
    }
    window.addEventListener('resize', () => resize());

    /* ---- theme colours ---- */
    let fg = '#e8e8e8', accent = '#ffffff';
    const readColors = () => {
        const cs = getComputedStyle(document.documentElement);
        fg = cs.getPropertyValue('--fg').trim() || fg;
        accent = cs.getPropertyValue('--accent').trim() || accent;
    };
    readColors();
    new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });

    /* ---- scroll progress (0 = top, 1 = fully scattered) ---- */
    let scrollY = window.scrollY;
    window.addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });
    const ease = (t) => t * t * (3 - 2 * t);

    /* ---- play with it: drag in any direction, flick it, hover to light up dots ---- */
    const hit = document.createElement('div');
    hit.className = 'globe-hit'; hit.setAttribute('aria-hidden', 'true');
    document.body.append(hit);
    let tilt = 0, vRot = 0, vTilt = 0, dragging = false, lastX = 0, lastY = 0, lastT = 0, moved = 0;
    let idleSince = 0, hoverX = 0, hoverY = 0, hovering = false, touched = false;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    hit.addEventListener('pointerdown', (e) => {
        dragging = true; touched = true; moved = 0; vRot = vTilt = 0;
        lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
        hit.setPointerCapture(e.pointerId); hit.classList.add('grab');
    });
    hit.addEventListener('pointermove', (e) => {
        hoverX = e.clientX; hoverY = e.clientY; hovering = true;
        if (!dragging) return;
        const now = performance.now(), dtm = Math.max(1, now - lastT);
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        rot += dx / R; tilt = clamp(tilt + dy / R, -1.3, 1.3);   // the surface follows the pointer
        moved += Math.abs(dx) + Math.abs(dy);
        vRot = 0.7 * vRot + 0.3 * (dx / R / dtm); vTilt = 0.7 * vTilt + 0.3 * (dy / R / dtm);
        lastX = e.clientX; lastY = e.clientY; lastT = now;
    });
    const release = () => {
        if (!dragging) return;
        dragging = false; hit.classList.remove('grab'); idleSince = performance.now();
        if (performance.now() - lastT > 90) vRot = vTilt = 0;          // stopped before letting go
        if (moved < 6) { vRot = (Math.random() < 0.5 ? -1 : 1) * (0.004 + Math.random() * 0.003); vTilt = (Math.random() - 0.5) * 0.002; }  // a tap spins it
        if (reduceMotion) vRot = vTilt = 0;
    };
    hit.addEventListener('pointerup', release); hit.addEventListener('pointercancel', release);
    hit.addEventListener('pointerleave', () => { hovering = false; });

    resize();

    /* ---- loop ---- */
    // Start with Delhi facing the viewer.
    let rot = -DELHI.lon * rad;
    let last = performance.now(), t0 = last, shown = true, curRaw = 0;
    const REFORM_MS = 1600; // time to fully re-form from scattered

    function frame(now) {
        const dt = Math.min(now - last, 50); last = now;
        const heroH = hero ? hero.offsetHeight : H;
        const target = Math.min(1, Math.max(0, scrollY / heroH));
        // Scattering follows the scroll; re-forming is animated at a fixed pace so it is
        // always visible, however quickly the user jumps back to the top.
        if (target >= curRaw) curRaw = target;
        else curRaw = Math.max(target, curRaw - dt / REFORM_MS);
        const raw = curRaw;
        const p = ease(raw);

        if (raw >= 1) {                       // fully scattered: stop drawing
            if (shown) { ctx.clearRect(0, 0, canvas.width, canvas.height); shown = false; }
            requestAnimationFrame(frame); return;
        }
        shown = true;
        if (!dragging) {
            // slow spin (faster as it breaks apart) plus whatever momentum the last flick left
            rot += vRot * dt + (reduceMotion ? 0 : -dt * 0.00012 * (1 + p * 3));
            tilt = clamp(tilt + vTilt * dt, -1.3, 1.3);
            const fr = Math.exp(-dt / 500); vRot *= fr; vTilt *= fr;
            if (Math.abs(vRot) < 1e-6) vRot = 0; if (Math.abs(vTilt) < 1e-6) vTilt = 0;
            if (now - idleSince > 2200) tilt += (0 - tilt) * Math.min(1, dt * 0.0012);   // drift back upright
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);

        const gy = cy - raw * heroH * 0.6;        // globe drifts up with the page
        const cosR = Math.cos(rot), sinR = Math.sin(rot), cosT = Math.cos(tilt), sinT = Math.sin(tilt);
        const interactive = raw < 0.12;
        if (interactive !== hit._on) { hit._on = interactive; hit.style.display = interactive ? 'block' : 'none'; if (!interactive) { hovering = false; } }
        if (interactive) hit.style.transform = `translate(${(cx - R).toFixed(1)}px, ${(gy - R).toFixed(1)}px)`;
        const spread = p * R * 1.6;

        // faint sphere body
        if (p < 0.6) {
            ctx.globalAlpha = (1 - p / 0.6) * 0.06;
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(cx, gy, R, 0, Math.PI * 2); ctx.fill();
        }

        ctx.fillStyle = fg;
        for (let i = 0; i < dots.length; i++) {
            const d = dots[i];
            // rotate about the vertical axis
            const x = d.x * cosR + d.z * sinR;
            const z1 = -d.x * sinR + d.z * cosR;
            const y = d.y * cosT - z1 * sinT;       // tilt about the horizontal axis
            const z = d.y * sinT + z1 * cosT;
            let alpha;
            if (z > 0) alpha = (0.25 + 0.75 * z) * (1 - p * 0.85);
            else alpha = p * 0.35 * (1 + z);       // back-facing dots only appear as it breaks apart
            if (alpha < 0.02) continue;
            const m = d.mag * spread;
            const px = cx + (x * R) + d.vx * m;
            const py = gy + (y * -R) + d.vy * m * 0.8;
            if (px < -10 || px > W + 10 || py < -10 || py > H + 10) continue;
            let s = d.size * (0.7 + 0.5 * Math.max(z, 0));
            if (hovering && z > 0) {                  // dots near the pointer light up and swell
                const hx = px - hoverX, hy = py - hoverY, dd = hx * hx + hy * hy;
                if (dd < 3600) { const k = 1 - Math.sqrt(dd) / 60; alpha = Math.min(1, alpha + k * 0.7); s *= 1 + k * 1.6; }
            }
            ctx.globalAlpha = alpha;
            ctx.fillRect(px, py, s, s);
        }

        // Delhi marker
        const la = DELHI.lat * rad, lo = DELHI.lon * rad;
        const mx0 = Math.cos(la) * Math.sin(lo), my0 = Math.sin(la), mz0 = Math.cos(la) * Math.cos(lo);
        const mx = mx0 * cosR + mz0 * sinR, mz1 = -mx0 * sinR + mz0 * cosR;
        const my = my0 * cosT - mz1 * sinT, mz = my0 * sinT + mz1 * cosT;
        if (mz > 0.05 && p < 0.7) {
            const a = Math.min(1, mz * 2) * (1 - p / 0.7);
            const px = cx + mx * R, py = gy - my * R;
            const pulse = ((now - t0) % 2200) / 2200;
            ctx.globalAlpha = a * (1 - pulse) * 0.6;
            ctx.strokeStyle = accent; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(px, py, 5 + pulse * 20, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = a;
            ctx.fillStyle = accent;
            ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
            // label
            ctx.font = '12px ui-monospace, "SF Mono", Menlo, monospace';
            const label = 'Delhi, India', tw = ctx.measureText(label).width;
            const lx = px + 16, ly = py - 22;
            ctx.strokeStyle = fg; ctx.globalAlpha = a * 0.5; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(px + 3, py - 3); ctx.lineTo(lx, ly + 4); ctx.lineTo(lx + tw + 12, ly + 4); ctx.stroke();
            ctx.globalAlpha = a; ctx.fillStyle = fg;
            ctx.fillText(label, lx + 6, ly - 1);
        }
        if (!touched && p < 0.2) {                 // little hint until the first touch
            ctx.font = '11px ui-monospace, "SF Mono", Menlo, monospace'; ctx.textAlign = 'center';
            ctx.globalAlpha = 0.55 * (1 - p / 0.2); ctx.fillStyle = fg;
            ctx.fillText('drag to spin', cx, gy + R + 22); ctx.textAlign = 'start';
        }
        ctx.globalAlpha = 1;
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();
