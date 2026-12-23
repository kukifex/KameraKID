/* KameraKID - fx.js: the register of all effects, the groups and the swipe order.
   The effects themselves live in js/fx/<gruppe>.js and call KK.fx.reg('<gruppe>', [ {...}, ... ]). */
(function () {
    'use strict';
    var KK = window.KK, F = KK.fx = { liste: [], nach: {} };

    F.GRUPPEN = [
        { id: 'zerr',     n: 'Zerrspiegel',   bild: '🪞', farbe: '#ff6b6b' },
        { id: 'spiegel',  n: 'Spiegel',       bild: '👯', farbe: '#f59f00' },
        { id: 'farbe',    n: 'Farben',        bild: '🎨', farbe: '#e64980' },
        { id: 'malen',    n: 'Malen',         bild: '✏️', farbe: '#7950f2' },
        { id: 'computer', n: 'Computer',      bild: '🕹️', farbe: '#20c997' },
        { id: 'zeit',     n: 'Zeit-Zauber',   bild: '⏳', farbe: '#4c6ef5' },
        { id: 'welt',     n: 'Welten',        bild: '🌦️', farbe: '#15aabf' },
        { id: 'mix',      n: 'Verrückt',      bild: '🤪', farbe: '#fd7e14' },
        { id: 'mitmach',  n: 'Mitmachen',     bild: '🖐️', farbe: '#82c91e' },
        { id: 'hand',     n: 'Zauber-Hände',  bild: '🪄', farbe: '#12b886' },
        { id: 'gesicht',  n: 'Gesichter',     bild: '😜', farbe: '#fab005' },
        { id: 'wo',       n: 'Wo bin ich?',   bild: '🚀', farbe: '#be4bdb' }
    ];
    F.gruppe = function (id) { for (var i = 0; i < F.GRUPPEN.length; i++) { if (F.GRUPPEN[i].id === id) { return F.GRUPPEN[i]; } } return null; };

    F.reg = function (gruppe, defs) {
        (defs || []).forEach(function (d) {
            if (!d || !d.id || !d.frag) { KK.fehl('Effekt ohne id oder frag in Gruppe ' + gruppe); return; }
            if (F.nach[d.id]) { KK.fehl('Effekt-id doppelt: ' + d.id); return; }
            d.gruppe = gruppe;
            d.n = d.n || d.id; d.bild = d.bild || '✨';
            F.nach[d.id] = d; F.liste.push(d);
        });
    };

    // the plain camera picture: first tile in the menu, first in the swipe order
    F.reg('ohne', [{ id: 'normal', n: 'Ohne', bild: '📷', frag: 'vec4 effekt(vec2 uv){ return vec4(bild(uv).rgb, 1.0); }' }]);

    // the detector an effect needs (gesicht, person, hand), or null
    F.dienst = function (fx) { return fx.braucht ? KK[fx.braucht] || null : null; };
    // can this effect run on this device at all?
    F.geht = function (fx) { var d = F.dienst(fx); return !fx.kaputt && (!d || d.zustand !== 'geht-nicht'); };
    // can it run without waiting? (swiping only goes to these; the menu offers all that "geht")
    F.sofort = function (fx) { var d = F.dienst(fx); return F.geht(fx) && (!d || d.zustand === 'bereit' || F.immerBereit); };

    /* Swipe order: fixed, mixed, never two of the same group in a row as long as that is possible.
       Each group is shuffled with a fixed seed; then the group that is furthest behind goes next. */
    var reihe = null;
    F.reihe = function () {
        if (reihe) { return reihe; }
        var z = KK.zufall(20261222), topf = {}, namen = [], i;
        F.liste.forEach(function (d) {
            if (d.id === 'normal') { return; }
            if (!topf[d.gruppe]) { topf[d.gruppe] = []; namen.push(d.gruppe); }
            topf[d.gruppe].push(d);
        });
        namen.forEach(function (g) {
            var a = topf[g];
            for (i = a.length - 1; i > 0; i--) { var j = Math.floor(z() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
            a.voll = a.length;
        });
        // the shop window: what the very first swipes show, chosen by hand - the funniest and most different ones
        var vorn = ['strudel', 'comic', 'riesenaugen', 'feuerhaende', 'schneekugel', 'kaleidoskop', 'funkenfinger', 'weltraum', 'fischauge', 'noppensteine',
            'regenbogenspucken', 'glaskaputt', 'farbpinsel', 'geldschein', 'wackelkopf', 'handpuppe', 'seifenblasen', 'waermebild', 'langgesicht', 'doppelgaenger',
            'puzzle', 'zeittunnel', 'loewe', 'laserscan', 'feuerball'].filter(function (id) { return F.nach[id]; });
        reihe = [F.nach.normal].concat(vorn.map(function (id) { return F.nach[id]; }));
        namen.forEach(function (g) { var v = topf[g].voll; topf[g] = topf[g].filter(function (d) { return vorn.indexOf(d.id) < 0; }); topf[g].voll = v; });
        var letzte = reihe[reihe.length - 1].gruppe;
        for (;;) {
            var best = null, wert = -1;
            namen.forEach(function (g) {
                var a = topf[g];
                if (!a.length || g === letzte) { return; }
                var w = a.length / a.voll + z() * 0.02;
                if (w > wert) { wert = w; best = g; }
            });
            if (!best) {
                var rest = namen.filter(function (g) { return topf[g].length; });
                if (!rest.length) { break; }
                best = rest[0];
            }
            reihe.push(topf[best].shift());
            letzte = best;
        }
        return reihe;
    };
    F.neuMischen = function () { reihe = null; };
})();
