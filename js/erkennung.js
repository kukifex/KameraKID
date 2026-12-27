/* KameraKID - erkennung.js: face points, person outline and hands, computed on the device with MediaPipe
   (lib/mediapipe, Apache-2.0). Nothing is sent anywhere.

   KK.gesicht / KK.person / KK.hand  .zustand: 'aus' | 'laedt' | 'bereit' | 'geht-nicht'   .lade()
   KK.gesicht.finde(el, w, h, jetztMs) -> faces in camera coordinates (0..1, y down), see gl.js gesichterZuBuehne
   KK.person.finde(el, w, h, jetztMs)  -> canvas with the person white on black, or null
   KK.hand.finde(el, w, h, jetztMs)    -> [{ rechts, p: [21 points] }], see gl.js haendeZuBuehne
   KK.erkennungVorbereiten()           -> loads the three one after the other in the background */
(function () {
    'use strict';
    var KK = window.KK;
    var ORDNER = 'lib/mediapipe/';
    var basis = null;            // promise: library + wasm fileset

    function skript(url) {
        return new Promise(function (ja, nein) {
            var s = document.createElement('script');
            s.src = url; s.onload = ja; s.onerror = function () { nein(new Error('nicht geladen: ' + url)); };
            document.head.appendChild(s);
        });
    }
    function bibliothek() {
        if (!basis) {
            if (typeof WebAssembly !== 'object') { basis = Promise.reject(new Error('kein WebAssembly')); return basis; }
            basis = skript(ORDNER + 'vision_bundle.js').then(function () {
                return window.Vision.FilesetResolver.forVisionTasks(ORDNER + 'wasm');
            });
            basis.catch(function () { basis = null; });          // offline at the first start: the next try may succeed
        }
        return basis;
    }
    // try the graphics card first, then the processor
    function baue(Klasse, optionen, modell) {
        return bibliothek().then(function (satz) {
            function mit(delegate) {
                var o = {}; Object.keys(optionen).forEach(function (k) { o[k] = optionen[k]; });
                o.baseOptions = { modelAssetPath: ORDNER + modell, delegate: delegate };
                return window.Vision[Klasse].createFromOptions(satz, o);
            }
            return mit('GPU').catch(function () { return mit('CPU'); });
        });
    }
    function zeitstempel(o, jetzt) {             // MediaPipe wants strictly rising integers
        var t = Math.round(jetzt);
        if (t <= o.letzteZeit) { t = o.letzteZeit + 1; }
        o.letzteZeit = t;
        return t;
    }
    // one detector: loading, state, promise for "done one way or the other"
    function dienst(Klasse, optionen, modell, wort) {
        var o = { zustand: 'aus', letzteZeit: 0, wann: -1e9, werk: null, fertig: null, dauer: 0 };
        /* The detection stops the page while it runs. dauer = how long it takes on this device (smoothed); the pause between
           two runs grows with it, so that it never eats more than about 40 % of the time. 30 a second at most, 10 at least. */
        o.zuFrueh = function (jetzt) { return jetzt - o.wann < Math.max(33, Math.min(100, o.dauer * 2.4)); };
        o.miss = function (t0) { var d = performance.now() - t0; o.dauer = o.dauer ? o.dauer + (Math.min(d, 120) - o.dauer) * 0.15 : Math.min(d, 20); };
        o.lade = function () {
            if (o.fertig) { return o.fertig; }
            o.zustand = 'laedt';
            o.fertig = baue(Klasse, optionen, modell).then(function (w) { o.werk = w; o.zustand = 'bereit'; })
                .catch(function (e) {
                    o.zustand = 'geht-nicht'; KK.fehl(e, wort);
                    if (/nicht geladen|fetch|network/i.test(String(e && e.message))) { o.zustand = 'aus'; o.fertig = null; }   // no network: may work later
                }).then(function () { KK.melde('erkennung'); });
            return o.fertig;
        };
        o.stoppe = function (e) { KK.fehl(e, wort); o.zustand = 'geht-nicht'; KK.melde('erkennung'); };
        return o;
    }

    // ---------------- faces ----------------
    function ab(a, b, seite) { return Math.sqrt(Math.pow((a.x - b.x) * seite, 2) + Math.pow(a.y - b.y, 2)); }
    function mit(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    function klemm(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }

    /* Points tremble a little even when nobody moves. neu glides towards the measured value: slowly for tiny
       changes (calm hat), at once for real movement (no lag). groesse = size of the object for the comparison. */
    function ruhig(alt, neu, groesse) {
        if (!alt) { return { x: neu.x, y: neu.y }; }
        var d = Math.sqrt(Math.pow(neu.x - alt.x, 2) + Math.pow(neu.y - alt.y, 2)) / Math.max(1e-4, groesse);
        var f = klemm(0.28 + d * 14);
        return { x: alt.x + (neu.x - alt.x) * f, y: alt.y + (neu.y - alt.y) * f };
    }
    // keeps the order of two faces / hands: each new one goes to the place of the nearest old one
    function ordne(alt, neu, ort) {
        if (alt.length === 2 && neu.length >= 1) {
            var weit = function (a, b) { return Math.abs(ort(a).x - ort(b).x) + Math.abs(ort(a).y - ort(b).y); };
            if (neu.length === 2 && weit(alt[0], neu[1]) + weit(alt[1], neu[0]) < weit(alt[0], neu[0]) + weit(alt[1], neu[1])) { neu.reverse(); }
        }
        return neu;
    }

    var Ge = KK.gesicht = dienst('FaceLandmarker', { runningMode: 'VIDEO', numFaces: 2 }, 'face_landmarker.task', 'Gesichts-Erkennung');
    Ge.letzte = []; Ge.gesehen = -1e9;
    var NAMEN = ['augeL', 'augeR', 'mund', 'nase', 'stirn', 'kinn', 'links', 'rechts', 'mundL', 'mundR'];
    // 478 points of one face -> the handful the effects use. Point numbers: MediaPipe face mesh.
    Ge.ausPunkten = function (p, seite) {
        var augeA = mit(p[33], p[133]), augeB = mit(p[362], p[263]);
        var offenA = ab(p[159], p[145], seite) / Math.max(1e-6, ab(p[33], p[133], seite));
        var offenB = ab(p[386], p[374], seite) / Math.max(1e-6, ab(p[362], p[263], seite));
        var mundBreit = Math.max(1e-6, ab(p[61], p[291], seite));
        /* "stirn" must mean the top of the head, as in the drawn test face (eyes a little above the middle).
           The mesh ends at the hairline (point 10), far lower - so the top is extended from the chin through
           the eyes: eyes-to-top = 0.82 x eyes-to-chin. Measured on a real portrait 2026-12-22. */
        var am = mit(augeA, augeB), kinn = p[152];
        var oben = { x: kinn.x + (am.x - kinn.x) * 1.82, y: kinn.y + (am.y - kinn.y) * 1.82 };
        return {
            augeL: augeA, augeR: augeB, mund: mit(p[13], p[14]), nase: p[1],
            stirn: oben, kinn: kinn, links: p[234], rechts: p[454], mundL: p[61], mundR: p[291],
            mundAuf: klemm(ab(p[13], p[14], seite) / mundBreit / 0.55),
            blinzL: klemm((0.20 - offenA) / 0.10), blinzR: klemm((0.20 - offenB) / 0.10),
            punkte: p
        };
    };
    Ge.finde = function (el, w, h, jetzt) {
        if (Ge.zustand !== 'bereit' || !el) { return Ge.letzte; }
        if (Ge.zuFrueh(jetzt)) { return Ge.letzte; }
        var t0 = performance.now(), luecke = jetzt - Ge.wann > 400; Ge.wann = jetzt;
        try {
            var r = Ge.werk.detectForVideo(el, zeitstempel(Ge, jetzt)), alt = luecke ? [] : Ge.letzte;
            var neu = ordne(alt, (r.faceLandmarks || []).map(function (p) { return Ge.ausPunkten(p, w / h); }), function (g) { return g.nase; });
            neu.forEach(function (g, i) {
                var a = alt[i]; if (!a || ab(a.nase, g.nase, 1) > 0.25) { return; }
                var gr = ab(g.stirn, g.kinn, 1);
                NAMEN.forEach(function (n) { g[n] = ruhig(a[n], g[n], gr); });
            });
            Ge.letzte = neu;
            if (neu.length) { Ge.gesehen = jetzt; }
            Ge.miss(t0);
        } catch (e) { Ge.stoppe(e); }
        return Ge.letzte;
    };

    // ---------------- hands ----------------
    var Ha = KK.hand = dienst('HandLandmarker', { runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.45 }, 'hand_landmarker.task', 'Hand-Erkennung');
    Ha.letzte = []; Ha.gesehen = -1e9;
    Ha.finde = function (el, w, h, jetzt) {
        if (Ha.zustand !== 'bereit' || !el) { return Ha.letzte; }
        if (Ha.zuFrueh(jetzt)) { return Ha.letzte; }
        var t0 = performance.now(), luecke = jetzt - Ha.wann > 400; Ha.wann = jetzt;
        try {
            var r = Ha.werk.detectForVideo(el, zeitstempel(Ha, jetzt)), alt = luecke ? [] : Ha.letzte;
            var neu = ordne(alt, (r.landmarks || []).map(function (p, i) {
                var s = r.handedness && r.handedness[i] && r.handedness[i][0];
                return { rechts: !!s && s.categoryName === 'Right', p: p };
            }), function (g) { return g.p[9]; });
            neu.forEach(function (g, i) {
                var a = alt[i], gr = ab(g.p[0], g.p[9], 1) * 2;
                g.p = g.p.map(function (q, k) { return a && ab(a.p[9], g.p[9], 1) < 0.3 ? ruhig(a.p[k], q, gr) : { x: q.x, y: q.y }; });
            });
            Ha.letzte = neu;
            if (neu.length) { Ha.gesehen = jetzt; }
            Ha.miss(t0);
        } catch (e) { Ha.stoppe(e); }
        return Ha.letzte;
    };

    // ---------------- person ----------------
    var Pe = KK.person = dienst('ImageSegmenter', { runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true }, 'selfie_segmenter.tflite', 'Personen-Erkennung');
    var mk = null, mc = null, daten = null;
    Pe.bild = null; Pe.nr = 0;                                       // nr rises with every new mask
    Pe.finde = function (el, w, h, jetzt) {
        if (Pe.zustand !== 'bereit' || !el) { return Pe.bild; }
        if (Pe.zuFrueh(jetzt)) { return Pe.bild; }
        var t0 = performance.now(); Pe.wann = jetzt;
        try {
            Pe.werk.segmentForVideo(el, zeitstempel(Pe, jetzt), function (erg) {
                var m = erg.confidenceMasks;
                if (!m || !m.length) { return; }
                var maske = m[m.length - 1];                         // last mask = the person
                var mw = maske.width, mh = maske.height, f = maske.getAsFloat32Array(), i, n = mw * mh;
                if (!mk || mk.width !== mw || mk.height !== mh) {
                    mk = document.createElement('canvas'); mk.width = mw; mk.height = mh;
                    mc = mk.getContext('2d'); daten = mc.createImageData(mw, mh);
                    for (i = 3; i < n * 4; i += 4) { daten.data[i] = 255; }
                }
                var d = daten.data;
                for (i = 0; i < n; i++) { d[i * 4] = f[i] * 255; }   // the shader reads red only
                mc.putImageData(daten, 0, 0);
                Pe.bild = mk; Pe.nr++;
            });
            Pe.miss(t0);
        } catch (e) { Pe.stoppe(e); }
        return Pe.bild;
    };

    /* In the background, one after the other with pauses. Until a detector is ready, swiping passes over its
       effects (fx.js), so the child never waits in front of an hourglass.
       Loading one stops the picture for a moment (as does its very first run). So both wait until nobody touches the glass
       (KK.app.ruhig) - but no longer than 20 s, otherwise a busy child would never see these effects. */
    var bereitet = false;
    function inRuhe(fn) {
        var ende = performance.now() + 20000;
        (function r() { if (document.hidden || (KK.app && KK.app.ruhig && !KK.app.ruhig() && performance.now() < ende)) { setTimeout(r, 300); } else { fn(); } })();
    }
    function ersterLauf(d) {
        var b = KK.kamera && KK.kamera.bild(1);
        if (d.zustand === 'bereit' && b && d.wann < 0) { d.finde(b.el, b.w, b.h, performance.now()); d.dauer = 0; }
    }
    KK.erkennungVorbereiten = function () {
        if (bereitet) { return; }
        bereitet = true;
        var reihe = [Ge, Ha, Pe];
        (function naechster() {
            var d = reihe.shift();
            if (!d) { return; }
            inRuhe(function () { d.lade().then(function () { inRuhe(function () { ersterLauf(d); setTimeout(naechster, 2000); }); }); });
        })();
    };
    window.addEventListener('online', function () { bereitet = false; KK.erkennungVorbereiten(); });
})();
