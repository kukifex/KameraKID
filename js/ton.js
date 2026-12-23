/* KameraKID - ton.js: a few synthesised sounds (no audio files). The first touch unlocks the sound. */
(function () {
    'use strict';
    var KK = window.KK, T = KK.ton = {};
    var ac = null;

    function kontext() {
        if (ac) { return ac; }
        var K = window.AudioContext || window.webkitAudioContext;
        if (!K) { return null; }
        try { ac = new K(); } catch (e) { ac = null; }
        return ac;
    }
    function wecken() {
        var a = kontext();
        if (a && a.state === 'suspended' && a.resume) { a.resume(); }
    }
    window.addEventListener('pointerdown', wecken, true);
    window.addEventListener('touchend', wecken, true);

    function rausch(a, dauer) {
        var n = Math.floor(a.sampleRate * dauer), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0), i;
        for (i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
        var q = a.createBufferSource(); q.buffer = b;
        return q;
    }
    function ton(a, art, f0, f1, t0, dauer, laut) {
        var o = a.createOscillator(), g = a.createGain();
        o.type = art; o.frequency.setValueAtTime(f0, t0);
        if (f1 !== f0) { o.frequency.exponentialRampToValueAtTime(f1, t0 + dauer); }
        g.gain.setValueAtTime(laut, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dauer);
        o.connect(g); g.connect(a.destination);
        o.start(t0); o.stop(t0 + dauer + 0.02);
    }
    function rauschTon(a, t0, dauer, laut, f0, f1) {
        var q = rausch(a, dauer), f = a.createBiquadFilter(), g = a.createGain();
        f.type = 'bandpass'; f.Q.value = 1.2;
        f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dauer);
        g.gain.setValueAtTime(laut, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dauer);
        q.connect(f); f.connect(g); g.connect(a.destination);
        q.start(t0);
    }

    T.spiel = function (name) {
        var a = kontext();
        if (!a || a.state !== 'running') { return; }
        var t = a.currentTime + 0.005;
        try {
            if (name === 'foto') {                          // shutter: two short clicks with a hiss
                rauschTon(a, t, 0.05, 0.5, 3500, 1200);
                ton(a, 'square', 1800, 900, t, 0.03, 0.12);
                rauschTon(a, t + 0.09, 0.07, 0.4, 2500, 700);
                ton(a, 'square', 1200, 500, t + 0.09, 0.04, 0.1);
            } else if (name === 'wisch') {                  // swipe to the next effect
                rauschTon(a, t, 0.16, 0.22, 500, 3200);
            } else if (name === 'dreh') {                   // camera turns
                ton(a, 'sine', 300, 700, t, 0.12, 0.18);
                ton(a, 'sine', 700, 300, t + 0.12, 0.12, 0.14);
            } else if (name === 'auf') {                    // menu opens
                ton(a, 'sine', 520, 780, t, 0.09, 0.16);
            } else if (name === 'zu') {
                ton(a, 'sine', 780, 520, t, 0.09, 0.14);
            } else if (name === 'wahl') {                   // effect picked in the menu
                ton(a, 'triangle', 660, 660, t, 0.07, 0.18);
                ton(a, 'triangle', 990, 990, t + 0.07, 0.11, 0.18);
            } else if (name === 'weg') {                    // photo deleted
                ton(a, 'sawtooth', 400, 90, t, 0.25, 0.12);
            } else if (name === 'film-an') {
                ton(a, 'sine', 880, 880, t, 0.12, 0.2);
            } else if (name === 'film-aus') {
                ton(a, 'sine', 880, 880, t, 0.08, 0.2); ton(a, 'sine', 660, 660, t + 0.1, 0.14, 0.2);
            } else if (name === 'plopp') {                  // a balloon / bubble bursts (deko of the hand effects)
                rauschTon(a, t, 0.05, 0.5, 1800, 500); ton(a, 'sine', 700, 180, t, 0.08, 0.25);
            } else if (name === 'tipp') {
                ton(a, 'sine', 900, 1300, t, 0.05, 0.08);
            }
        } catch (e) { /* sound is never worth an error */ }
    };
})();
