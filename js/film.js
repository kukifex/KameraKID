/* KameraKID - film.js: a short silent film of what is on the screen (hold the photo button).
   No microphone: that would need a second permission and record the room. The film stays in the album on the device.
   KK.film.geht()  KK.film.start(w, h)  KK.film.bild(glCanvas, dekoCanvas)  KK.film.stopp() -> Promise<{ blob, klein, sek } | null>
   KK.film.laeuft  KK.film.anteil() -> 0..1 of the longest length */
(function () {
    'use strict';
    var KK = window.KK, M = KK.film = { laeuft: false, MAX_SEK: 15 };
    var cv = null, c = null, rek = null, teile = [], t0 = 0, klein = null, art = '';

    M.art = function () {
        if (art) { return art; }
        if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { return ''; }
        ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].some(function (m) {
            try { if (MediaRecorder.isTypeSupported(m)) { art = m; return true; } } catch (e) { /* next */ }
            return false;
        });
        return art;
    };
    M.geht = function () { return !!M.art(); };

    M.start = function (w, h) {
        if (M.laeuft || !M.geht()) { return false; }
        var f = Math.min(1, 960 / Math.max(w, h));
        cv = document.createElement('canvas');
        cv.width = Math.round(w * f / 2) * 2; cv.height = Math.round(h * f / 2) * 2;      // encoders want even numbers
        c = cv.getContext('2d', { alpha: false });
        teile = []; klein = null; t0 = performance.now();
        try {
            rek = new MediaRecorder(cv.captureStream(30), { mimeType: M.art(), videoBitsPerSecond: 5000000 });
            rek.ondataavailable = function (e) { if (e.data && e.data.size) { teile.push(e.data); } };
            rek.start(1000);
        } catch (e) { KK.fehl(e, 'Film'); art = ''; rek = null; return false; }
        M.laeuft = true;
        return true;
    };
    M.bild = function (glc, dkc) {
        if (!M.laeuft) { return; }
        c.drawImage(glc, 0, 0, cv.width, cv.height);
        if (dkc) { c.drawImage(dkc, 0, 0, cv.width, cv.height); }
        if (!klein && performance.now() - t0 > 350) {
            klein = document.createElement('canvas'); klein.width = 320; klein.height = Math.round(320 * cv.height / cv.width);
            klein.getContext('2d').drawImage(cv, 0, 0, klein.width, klein.height);
        }
    };
    M.anteil = function () { return M.laeuft ? Math.min(1, (performance.now() - t0) / 1000 / M.MAX_SEK) : 0; };
    M.stopp = function () {
        if (!M.laeuft) { return Promise.resolve(null); }
        M.laeuft = false;
        var sek = (performance.now() - t0) / 1000, r = rek, bildchen = klein || cv;
        return new Promise(function (ja) {
            var fertig = false;
            function ende() {
                if (fertig) { return; }
                fertig = true;
                r.stream.getTracks().forEach(function (t) { t.stop(); });
                var typ = (r.mimeType || M.art()).split(';')[0], b = new Blob(teile, { type: typ });
                teile = []; cv = null; c = null; rek = null;
                if (b.size < 500) { ja(null); return; }
                bildchen.toBlob(function (k) { ja(k ? { blob: b, klein: k, sek: sek } : null); }, 'image/jpeg', 0.8);
            }
            r.onstop = ende; r.onerror = ende;
            try { r.stop(); } catch (e) { ende(); }
            setTimeout(ende, 4000);
        });
    };
})();
