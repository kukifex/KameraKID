/* KameraKID - t-tempo.js: where does the app stutter? Loaded with index.html?test=tempo (tools\Test-Seite.ps1).
   Counts per phase what the graphics driver has to do (shaders, drawings) and the longest standstill of the page. The
   server has no graphics card, so the times are far longer than on an iPad - compare two versions, not absolute numbers.
   Shaders in the menu must be 0. */
(function () {
    'use strict';
    var KK = window.KK, A = KK.app, F = KK.fx, P = WebGLRenderingContext.prototype, z = {}, erg = [];
    ['compileShader', 'drawArrays', 'texImage2D'].forEach(function (n) { var alt = P[n]; P[n] = function () { z[n] = (z[n] || 0) + 1; return alt.apply(this, arguments); }; });
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    function bis(fn, ms) { var t0 = performance.now(); return new Promise(function (ja) { (function r() { if (fn() || performance.now() - t0 > ms) { ja(performance.now() - t0); } else { setTimeout(r, 15); } })(); }); }
    function klick(el) { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    var takt = null;                                                 // gaps between two turns of the page
    (function bild(t) { if (takt) { if (takt.alt) { var d = t - takt.alt; takt.zahl++; takt.max = Math.max(takt.max, d); if (d > 100) { takt.lang++; } } takt.alt = t; } requestAnimationFrame(bild); })();
    function phase(name, fn) {
        z = {}; takt = { alt: 0, zahl: 0, max: 0, lang: 0 }; var t0 = performance.now();
        return Promise.resolve(fn()).then(function (mehr) {
            var t = takt, s = (performance.now() - t0) / 1000; takt = null;
            erg.push(name + ': ' + s.toFixed(1) + ' s, Bilder/s ' + (t.zahl / s).toFixed(1) + ', längster Stillstand ' + Math.round(t.max) + ' ms, Stillstände > 100 ms ' + t.lang +
                ', Shader ' + (z.compileShader || 0) / 2 + ', Zeichnungen ' + (z.drawArrays || 0) + ', Texturen ' + (z.texImage2D || 0) + (mehr ? ', ' + mehr : ''));
        });
    }
    var b = KK.q('#buehne'), w = innerWidth, h = innerHeight, inhalt = KK.q('#m-inhalt');
    function zeiger(art, x) { b.dispatchEvent(new PointerEvent(art, { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: h / 2 })); }
    function wisch() { zeiger('pointerdown', w * 0.8); for (var i = 1; i <= 5; i++) { zeiger('pointermove', w * (0.8 - 0.1 * i)); } zeiger('pointerup', w * 0.3); }
    function gezeichnet() { return A.bereit ? A.bereit() : true; }

    bis(function () { return KK.gl.quelleDa(); }, 15000).then(function () { A.direkt('normal'); return warte(5000); })
        .then(function () { return phase('Ruhe', function () { return warte(2000); }); })
        .then(function () {
            return phase('6 x wischen', function () {
                var n = 0, vor;
                function eins() { if (n++ >= 6) { return; } vor = A.fx(); wisch(); return bis(function () { return A.fx() !== vor && gezeichnet(); }, 8000).then(function () { return warte(900); }).then(eins); }
                return eins();
            });
        })
        .then(function () { return phase('Menü öffnen', function () { var t0 = performance.now(); klick(KK.q('#k-menue')); var bau = performance.now() - t0; return warte(1500).then(function () { return 'Aufbau ' + Math.round(bau) + ' ms'; }); }); })
        .then(function () {
            return phase('Menü durchblättern', function () {
                var ende = inhalt.scrollHeight - inhalt.clientHeight, i = 0;
                function eins() { if (i++ >= 25) { return; } inhalt.scrollTop = ende * i / 25; return warte(200).then(eins); }
                return eins();
            });
        })
        .then(function () {
            return phase('Kachel antippen', function () {
                var k = KK.qa('#m-inhalt .kachel[data-id="lupe"], #m-inhalt .kachel[data-id="noppensteine"]').pop();
                klick(k);
                return bis(function () { return !KK.menue.offen && A.fx().id === k.getAttribute('data-id') && gezeichnet(); }, 8000).then(function (ms) { return 'Effekt steht nach ' + Math.round(ms) + ' ms'; });
            });
        })
        .catch(function (e) { erg.push('ABBRUCH ' + e.message); })
        .then(function () { KK.bericht({ art: 'tempo', fertig: true, fassung: KK.VERSION, phasen: erg, erkennung: [KK.gesicht, KK.hand, KK.person].map(function (d) { return d.zustand; }).join(), fehler: KK.fehler }); });
})();
