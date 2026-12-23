/* KameraKID - deko.js: the drawing layer above the picture (hats, frames, confetti) and helpers for it.
   An effect with  deko: function (c, d) { ... }  is called once per frame with a cleared 2D context.
   d = { t, dt, w, h, neu, z, zufall, tipp: { x, y, zeit, zahl }, g: [faces] }   - all in pixels, y down.
   d.z is an empty object that lives as long as the effect is shown: keep particles and counters there. */
(function () {
    'use strict';
    var KK = window.KK, D = KK.deko = {};

    // one emoji (or any short text), centred at x, y; gr = height in pixels; winkel in radians
    D.emoji = function (c, zeichen, x, y, gr, winkel, alpha) {
        c.save();
        c.translate(x, y);
        if (winkel) { c.rotate(winkel); }
        if (alpha != null) { c.globalAlpha = alpha; }
        c.font = Math.round(gr) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';      // emoji take over the opacity of the last fill colour
        c.fillText(zeichen, 0, gr * 0.06);
        c.restore();
    };

    // five-pointed star path around 0,0 (call c.fill() / c.stroke() afterwards)
    D.stern = function (c, x, y, r, zacken, innen) {
        zacken = zacken || 5; innen = innen || 0.45;
        c.beginPath();
        for (var i = 0; i < zacken * 2; i++) {
            var a = -Math.PI / 2 + i * Math.PI / zacken, q = i % 2 ? r * innen : r;
            c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        }
        c.closePath();
    };

    D.herz = function (c, x, y, r) {
        c.beginPath();
        c.moveTo(x, y + r * 0.9);
        c.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
        c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.2, x, y + r * 0.9);
        c.closePath();
    };

    // rounded rectangle path
    D.rund = function (c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
        c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
        c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
        c.closePath();
    };

    /* Particles: keeps a list in d.z[name]. neu(p, d) fills a fresh particle, schritt(p, d) moves it and
       returns false when it is gone, male(c, p, d) draws it. zahl = how many should be alive. */
    D.teilchen = function (c, d, name, zahl, neu, schritt, male) {
        var l = d.z[name] = d.z[name] || [], i;
        while (l.length < zahl) { var p = {}; neu(p, d, l.length); l.push(p); }
        for (i = l.length - 1; i >= 0; i--) {
            if (schritt(l[i], d) === false) { if (l.length > zahl) { l.splice(i, 1); continue; } neu(l[i], d, i); }
            male(c, l[i], d);
        }
    };

    // turns the context so that 0,0 is the middle of face g, x runs along the eye line, 1 unit = half face height
    D.insGesicht = function (c, g) {
        c.translate(g.kopf.x, g.kopf.y);
        c.rotate(g.winkel);
        c.scale(g.r, g.r);
    };
})();
