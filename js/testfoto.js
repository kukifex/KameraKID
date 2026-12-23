/* KameraKID - testfoto.js: a real photo that behaves like a camera picture. Development only (not in the offline list).
   Loaded by kontakt.html and by the app when ?quelle=<picture file> is given. It takes over the interface of testbild.js
   (male, maske, gesichter, haende, B, H), so contact sheet and app need no second path.
     ?quelle=/_privat/test/portrait.jpg   the photo
     &schnitt=x,y,w,h                     part of it that is "in view" (0..1), default all
     &licht=dunkel                        dim room: dark, warm, much sensor noise
     &starr=1                             no movement
   The person is cut out once with the real segmentation and swayed in front of the filled-up background; face and
   hand points come from the real detection and move along. KK.testfoto.bereit is a promise. */
(function () {
    'use strict';
    var KK = window.KK, T = KK.testbild, pfad = KK.param('quelle', '');
    if (!/\.(jpe?g|png|webp)$/i.test(pfad)) { return; }
    var B = 1280, H = 960, dunkel = KK.param('licht') === 'dunkel', starr = !!KK.param('starr');
    var s = KK.param('schnitt', '0,0,1,1').split(',').map(parseFloat);
    function lw(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    var basis = lw(B, H), grund = lw(B, H), mensch = lw(B, H), mk = lw(320, 240), aus = lw(B, H), rausch = lw(256, 256), maskeB = null;
    var gesicht = [], haende = [];

    (function () {                                   // sensor noise, one tile
        var c = rausch.getContext('2d'), d = c.createImageData(256, 256), z = KK.zufall(5), i;
        for (i = 0; i < d.data.length; i += 4) { d.data[i] = 128 + (z() - 0.5) * 255; d.data[i + 1] = 128 + (z() - 0.5) * 255; d.data[i + 2] = 128 + (z() - 0.5) * 255; d.data[i + 3] = 255; }
        c.putImageData(d, 0, 0);
    })();

    function lade() {
        return new Promise(function (ja, nein) { var i = new Image(); i.onload = function () { ja(i); }; i.onerror = nein; i.src = pfad; }).then(function (bild) {
            // cover the 4:3 frame with the chosen part
            var bw = bild.naturalWidth * s[2], bh = bild.naturalHeight * s[3], f = Math.max(B / bw, H / bh), w = B / f, h = H / f;
            var c = basis.getContext('2d'); c.imageSmoothingQuality = 'high';
            c.drawImage(bild, bild.naturalWidth * s[0] + (bw - w) / 2, bild.naturalHeight * s[1] + (bh - h) / 2, w, h, 0, 0, B, H);
            return warteAuf(KK.person).then(function () { KK.person.wann = -1e9; maskeB = KK.person.finde(basis, B, H, 1000); return warteAuf(KK.gesicht); })
                .then(function () { KK.gesicht.wann = -1e9; gesicht = KK.gesicht.finde(basis, B, H, 1000) || []; return KK.hand ? warteAuf(KK.hand) : null; })
                .then(function () { if (KK.hand) { KK.hand.wann = -1e9; haende = KK.hand.finde(basis, B, H, 1000) || []; } });
        }).then(function () {
            var c = mensch.getContext('2d'), m = lw(B, H), mc = m.getContext('2d');
            if (maskeB) {                            // alpha from the mask, then keep the photo only there
                var kl = lw(maskeB.width, maskeB.height), kc = kl.getContext('2d'); kc.drawImage(maskeB, 0, 0);
                var d = kc.getImageData(0, 0, kl.width, kl.height), i;
                for (i = 0; i < d.data.length; i += 4) { d.data[i + 3] = Math.max(0, Math.min(255, (d.data[i] - 90) * 3)); }
                kc.putImageData(d, 0, 0); mc.imageSmoothingQuality = 'high'; mc.drawImage(kl, 0, 0, B, H);
                c.drawImage(basis, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(m, 0, 0);
                // background without the person: their place is filled from left and right of it
                var g = grund.getContext('2d'); g.drawImage(basis, 0, 0);
                var klein = lw(16, 12), k2 = klein.getContext('2d'); k2.drawImage(basis, 0, 0, 16, 12);
                var fl = lw(B, H), fc = fl.getContext('2d'); fc.imageSmoothingQuality = 'high';
                fc.drawImage(klein, 0, 0, 3, 12, 0, 0, B / 2 + 40, H); fc.drawImage(klein, 13, 0, 3, 12, B / 2 - 40, 0, B / 2 + 40, H);
                fc.globalCompositeOperation = 'destination-in'; fc.drawImage(m, -24, -24, B + 48, H + 48);
                g.drawImage(fl, 0, 0);
            } else { grund.getContext('2d').drawImage(basis, 0, 0); }
        });
    }
    function warteAuf(o) {
        o.lade();
        return new Promise(function (ja) { (function r() { if (o.zustand === 'bereit' || o.zustand === 'geht-nicht') { ja(); } else { setTimeout(r, 60); } })(); });
    }
    // the movement of the person at time t: shift, tilt around the lower middle, slight breathing zoom
    function lage(t) {
        if (starr) { return { x: 0, y: 0, w: 0, z: 1 }; }
        return { x: 46 * Math.sin(t * 1.9), y: 10 * Math.sin(t * 2.7), w: 0.045 * Math.sin(t * 1.3 + 0.5), z: 1.03 + 0.03 * Math.sin(t * 0.7) };
    }
    function stelle(c, L, f) { c.setTransform(f, 0, 0, f, 0, 0); c.translate(B / 2 + L.x, H + L.y); c.rotate(L.w); c.scale(L.z, L.z); c.translate(-B / 2, -H); }
    function punkt(p, L) {
        var x = (p.x * B - B / 2) * L.z, y = (p.y * H - H) * L.z, sn = Math.sin(L.w), cs = Math.cos(L.w);
        return { x: (x * cs - y * sn + B / 2 + L.x) / B, y: (x * sn + y * cs + H + L.y) / H };
    }

    T.B = B; T.H = H;
    T.male = function (t) {
        var c = aus.getContext('2d'), L = lage(t);
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.drawImage(grund, 0, 0);
        if (maskeB) { stelle(c, L, 1); c.drawImage(mensch, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); }
        if (dunkel) { c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgb(92,74,58)'; c.fillRect(0, 0, B, H); }
        // noise of the sensor, a new pattern in every picture
        c.globalCompositeOperation = 'overlay'; c.globalAlpha = dunkel ? 0.30 : 0.07;
        var z = KK.zufall(Math.floor(t * 30) + 1), ox = -Math.floor(z() * 256), oy = -Math.floor(z() * 256), x, y;
        for (y = oy; y < H; y += 256) { for (x = ox; x < B; x += 256) { c.drawImage(rausch, x, y); } }
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        return aus;
    };
    T.maske = function (t) {
        var c = mk.getContext('2d');
        c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, 320, 240);
        if (maskeB) { stelle(c, lage(t), 0.25); c.drawImage(maskeB, 0, 0, B, H); }
        return mk;
    };
    T.gesichter = function (t) {
        var L = lage(t);
        return gesicht.map(function (g) {
            var o = {};
            Object.keys(g).forEach(function (k) { o[k] = g[k] && typeof g[k] === 'object' && 'x' in g[k] ? punkt(g[k], L) : g[k]; });
            if (g.punkte) { o.punkte = g.punkte.map(function (p) { return punkt(p, L); }); }
            return o;
        });
    };
    T.haende = function (t) { var L = lage(t); return haende.map(function (h) { return { rechts: h.rechts, p: h.p.map(function (p) { return punkt(p, L); }) }; }); };
    KK.testfoto = { bereit: lade().catch(function (e) { KK.fehl(e, 'Testfoto'); }), info: function () { return { gesichter: gesicht.length, haende: haende.length, maske: !!maskeB }; } };
})();
