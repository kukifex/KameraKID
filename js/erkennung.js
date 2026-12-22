/* KameraKID - erkennung.js: face points and person outline, computed on the device with MediaPipe
   (lib/mediapipe, Apache-2.0). Loaded only when an effect of the groups "gesicht" or "wo" is shown first.
   Nothing is sent anywhere.

   KK.gesicht.zustand / KK.person.zustand: 'aus' | 'laedt' | 'bereit' | 'geht-nicht'
   KK.gesicht.finde(el, w, h, jetztMs) -> faces in camera coordinates (0..1, y down), see gl.js gesichterZuBuehne
   KK.person.finde(el, w, h, jetztMs)  -> canvas with the person white on black, or null */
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

    // ---------------- faces ----------------
    var Ge = KK.gesicht = { zustand: 'aus', letzte: [], letzteZeit: 0, wann: -1e9, gesehen: -1e9 };
    var finder = null;
    Ge.lade = function () {
        if (Ge.zustand !== 'aus') { return; }
        Ge.zustand = 'laedt';
        baue('FaceLandmarker', { runningMode: 'VIDEO', numFaces: 2 }, 'face_landmarker.task').then(function (f) {
            finder = f; Ge.zustand = 'bereit'; KK.melde('erkennung');
        }).catch(function (e) { Ge.zustand = 'geht-nicht'; KK.fehl(e, 'Gesichts-Erkennung'); KK.melde('erkennung'); });
    };
    function ab(a, b, seite) { return Math.sqrt(Math.pow((a.x - b.x) * seite, 2) + Math.pow(a.y - b.y, 2)); }
    function mit(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    function klemm(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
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
        if (jetzt - Ge.wann < 33) { return Ge.letzte; }            // at most 30 times a second
        Ge.wann = jetzt;
        try {
            var r = finder.detectForVideo(el, zeitstempel(Ge, jetzt));
            Ge.letzte = (r.faceLandmarks || []).map(function (p) { return Ge.ausPunkten(p, w / h); });
            if (Ge.letzte.length) { Ge.gesehen = jetzt; }
        } catch (e) { KK.fehl(e, 'Gesicht suchen'); Ge.zustand = 'geht-nicht'; KK.melde('erkennung'); }
        return Ge.letzte;
    };

    // ---------------- person ----------------
    var Pe = KK.person = { zustand: 'aus', letzteZeit: 0, wann: -1e9, bild: null };
    var trenner = null, mk = null, mc = null, daten = null;
    Pe.lade = function () {
        if (Pe.zustand !== 'aus') { return; }
        Pe.zustand = 'laedt';
        baue('ImageSegmenter', { runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true }, 'selfie_segmenter.tflite').then(function (s) {
            trenner = s; Pe.zustand = 'bereit'; KK.melde('erkennung');
        }).catch(function (e) { Pe.zustand = 'geht-nicht'; KK.fehl(e, 'Personen-Erkennung'); KK.melde('erkennung'); });
    };
    Pe.finde = function (el, w, h, jetzt) {
        if (Pe.zustand !== 'bereit' || !el) { return Pe.bild; }
        if (jetzt - Pe.wann < 33) { return Pe.bild; }
        Pe.wann = jetzt;
        try {
            trenner.segmentForVideo(el, zeitstempel(Pe, jetzt), function (erg) {
                var m = erg.confidenceMasks;
                if (!m || !m.length) { return; }
                var maske = m[m.length - 1];                         // last mask = the person
                var mw = maske.width, mh = maske.height, f = maske.getAsFloat32Array(), i, n = mw * mh;
                if (!mk || mk.width !== mw || mk.height !== mh) {
                    mk = document.createElement('canvas'); mk.width = mw; mk.height = mh;
                    mc = mk.getContext('2d'); daten = mc.createImageData(mw, mh);
                }
                var d = daten.data;
                for (i = 0; i < n; i++) { var v = f[i] * 255; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
                mc.putImageData(daten, 0, 0);
                Pe.bild = mk;
            });
        } catch (e) { KK.fehl(e, 'Person suchen'); Pe.zustand = 'geht-nicht'; KK.melde('erkennung'); }
        return Pe.bild;
    };

    // fill the offline store with the big files once, when the app is idle (the service worker keeps them)
    KK.erkennungVorladen = function () {
        if (!navigator.serviceWorker || !navigator.serviceWorker.controller || !window.fetch) { return; }
        ['vision_bundle.js', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'face_landmarker.task', 'selfie_segmenter.tflite'].forEach(function (d) {
            fetch(ORDNER + d).catch(function () { /* offline: next time */ });
        });
    };
})();
