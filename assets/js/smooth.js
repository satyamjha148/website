// Smooth scrolling (Lenis, MIT licence). Skipped for visitors who prefer reduced motion.
(function () {
    if (!window.Lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    window.lenis = lenis;
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);

    // In-page links glide instead of jumping (offset leaves room for the sticky bar)
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || e.defaultPrevented) return;
        const id = a.getAttribute('href').slice(1);
        const target = id === 'top' ? 0 : document.getElementById(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: id === 'top' ? 0 : -56, duration: 1.3 });
    });
})();
