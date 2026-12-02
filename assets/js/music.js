// Music player: a real playlist (HTML audio), so it behaves like any player:
// tracks play one after another, then loop the playlist. Prev / next / shuffle / volume.
// Autoplay: browsers only allow *audible* sound after a user gesture, so we start the playlist
// muted at once (allowed) and switch the sound on at the visitor's first click, tap or key press.
// To add your own songs, append to CUSTOM (any browser-playable file you have the rights to).
(function () {
    const CUSTOM = [
        // { title: 'Your track', artist: 'Your name', src: 'assets/audio/your-track.mp3' }
    ];
    const BUILT_IN = [
        { title: 'Midnight Loop', artist: 'Lo-fi', src: 'assets/audio/midnight-loop.webm' },
        { title: 'Slow Drive', artist: 'Chill hop', src: 'assets/audio/slow-drive.webm' },
        { title: 'Rainy Window', artist: 'Soft keys', src: 'assets/audio/rainy-window.webm' },
        { title: 'Night Code', artist: 'Synthwave', src: 'assets/audio/night-code.webm' },
        { title: 'Deep Focus', artist: 'Ambient', src: 'assets/audio/deep-focus.webm' }
    ];
    const TRACKS = BUILT_IN.concat(CUSTOM);

    const root = document.getElementById('player');
    if (!root) return;
    const $ = (s) => root.querySelector(s);
    const playBtn = $('.p-btn'), prevBtn = $('.p-prev'), nextBtn = $('.p-next'), shuffleBtn = $('.p-shuffle');
    const muteBtn = $('.p-mute'), range = $('.p-range'), titleEl = $('.p-title'), artistEl = $('.p-artist'), prog = $('.p-prog i');

    let prefs = { track: 0, vol: 0.7, muted: false, shuffle: false };
    try { Object.assign(prefs, JSON.parse(localStorage.getItem('music2') || '{}')); } catch (e) { /* ignore */ }
    const save = () => { try { localStorage.setItem('music2', JSON.stringify(prefs)); } catch (e) { /* ignore */ } };
    if (!TRACKS[prefs.track]) prefs.track = 0;

    // A (hidden) <video> element plays the audio files: browsers let it start muted without a gesture,
    // which plain <audio> elements are not allowed to do.
    const audio = document.createElement('video');
    audio.playsInline = true; audio.setAttribute('playsinline', '');
    root._audio = audio;     // handle for tests / debugging
    audio.preload = 'auto';
    let idx = prefs.track, locked = false, pending = false, failures = 0, playing = false;

    /* ---------- UI ---------- */
    function setUI() {
        root.classList.toggle('playing', playing);
        playBtn.setAttribute('aria-pressed', String(playing));
        playBtn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
        titleEl.textContent = TRACKS[idx].title;
        artistEl.textContent = TRACKS[idx].artist;
        const silent = prefs.muted || prefs.vol === 0 || locked || pending;
        muteBtn.classList.toggle('muted', silent);
        muteBtn.classList.toggle('locked', locked || pending);   // gently pulses until the browser lets sound start
        muteBtn.setAttribute('aria-label', (locked || pending) ? 'Turn sound on' : silent ? 'Unmute' : 'Mute');
        range.value = prefs.muted ? 0 : prefs.vol;
        shuffleBtn.setAttribute('aria-pressed', String(prefs.shuffle));
        shuffleBtn.setAttribute('aria-label', prefs.shuffle ? 'Shuffle on' : 'Shuffle off');
    }
    function applyVolume() { audio.volume = prefs.vol; audio.muted = prefs.muted || locked; }

    /* ---------- playlist ---------- */
    function load(i) {
        idx = (i + TRACKS.length) % TRACKS.length;
        prefs.track = idx; save();
        audio.src = TRACKS[idx].src;
        prog.style.width = '0';
        applyVolume();
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({ title: TRACKS[idx].title, artist: 'Satyam Kumar Jha', album: 'satyam.dev' });
        }
        setUI();
    }
    function nextIndex() {
        if (!prefs.shuffle || TRACKS.length < 2) return idx + 1;
        let n; do { n = Math.floor(Math.random() * TRACKS.length); } while (n === idx);
        return n;
    }
    function playCurrent() { return audio.play().then(() => true, () => false); }
    function next() { load(nextIndex()); playCurrent(); }
    function prev() {
        if (audio.currentTime > 3) { audio.currentTime = 0; return; }
        load(idx - 1); playCurrent();
    }

    audio.addEventListener('playing', () => { playing = true; failures = 0; setUI(); });
    audio.addEventListener('pause', () => { playing = false; setUI(); });
    audio.addEventListener('ended', next);                       // song over -> next song
    audio.addEventListener('error', () => { if (++failures < TRACKS.length) next(); });  // skip broken files
    audio.addEventListener('timeupdate', () => {
        if (isFinite(audio.duration) && audio.duration > 0) prog.style.width = (audio.currentTime / audio.duration * 100) + '%';
    });

    /* ---------- controls ---------- */
    playBtn.addEventListener('click', () => {
        unlock();
        if (audio.paused) playCurrent(); else audio.pause();
    });
    nextBtn.addEventListener('click', () => { unlock(); next(); });
    prevBtn.addEventListener('click', () => { unlock(); prev(); });
    shuffleBtn.addEventListener('click', () => { prefs.shuffle = !prefs.shuffle; save(); setUI(); });
    muteBtn.addEventListener('click', () => {
        if (locked || pending) { unlock(); return; }       // first click just turns the sound on
        prefs.muted = !prefs.muted;
        if (!prefs.muted && prefs.vol === 0) prefs.vol = 0.7;
        applyVolume(); save(); setUI();
    });
    range.addEventListener('input', () => { unlock(); prefs.vol = +range.value; prefs.muted = prefs.vol === 0; applyVolume(); save(); setUI(); });

    if ('mediaSession' in navigator) {
        navigator.mediaSession.setActionHandler('play', () => { unlock(); playCurrent(); });
        navigator.mediaSession.setActionHandler('pause', () => audio.pause());
        navigator.mediaSession.setActionHandler('nexttrack', next);
        navigator.mediaSession.setActionHandler('previoustrack', prev);
    }

    /* ---------- autoplay ---------- */
    const GESTURES = ['pointerdown', 'keydown', 'touchend'];
    function disarm() { GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true)); }
    function unlock() {                      // first user gesture: turn the sound on
        if (!locked && !pending) return;
        disarm();
        const wasPending = pending; locked = false; pending = false;
        applyVolume(); setUI();
        if (wasPending) playCurrent();
    }
    function onGesture() { unlock(); }
    function arm() { GESTURES.forEach((g) => document.addEventListener(g, onGesture, true)); }

    async function start() {
        load(idx);
        audio.muted = prefs.muted;
        if (await playCurrent()) return;     // audible autoplay was allowed
        locked = true; applyVolume();        // otherwise start muted (always allowed) ...
        if (await playCurrent()) { setUI(); arm(); return; }
        locked = false; pending = true; setUI(); arm();   // ... or wait for the first gesture
    }
    setUI();
    start();
})();
