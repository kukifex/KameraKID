/* KameraKID - kern.js: namespace, helpers, error list, small store. Loaded first. */
(function () {
    'use strict';
    var KK = window.KK = {
        VERSION: '2.1.3',
        fehler: []
    };

    // ---- URL switches (?quelle=bild&fx=strudel ...) ----
    var suche = {};
    (location.search || '').replace(/^\?/, '').split('&').forEach(function (teil) {
        if (!teil) { return; }
        var p = teil.split('=');
        suche[decodeURIComponent(p[0])] = p.length > 1 ? decodeURIComponent(p.slice(1).join('=')) : '1';
    });
    KK.param = function (name, sonst) { return Object.prototype.hasOwnProperty.call(suche, name) ? suche[name] : sonst; };

    // ---- DOM helpers ----
    KK.q = function (sel, wurzel) { return (wurzel || document).querySelector(sel); };
    KK.qa = function (sel, wurzel) { return Array.prototype.slice.call((wurzel || document).querySelectorAll(sel)); };
    KK.el = function (tag, klasse, html) {
        var e = document.createElement(tag);
        if (klasse) { e.className = klasse; }
        if (html != null) { e.innerHTML = html; }
        return e;
    };
    KK.esc = function (s) { return String(s).replace(/[&<>"]/g, function (z) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[z]; }); };

    // ---- maths ----
    KK.klemm = function (x, a, b) { return x < a ? a : (x > b ? b : x); };
    KK.misch = function (a, b, t) { return a + (b - a) * t; };
    // seeded random numbers (mulberry32): KK.zufall(7)() -> 0..1
    KK.zufall = function (saat) {
        var a = (saat >>> 0) || 1;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    };

    // ---- small store (last effect, usage counters). The album lives in IndexedDB (album.js). ----
    KK.lies = function (name, sonst) {
        try { var t = localStorage.getItem('kk-' + name); return t == null ? sonst : JSON.parse(t); } catch (e) { return sonst; }
    };
    KK.merk = function (name, wert) {
        try { localStorage.setItem('kk-' + name, JSON.stringify(wert)); } catch (e) { /* private mode: ignore */ }
    };

    // ---- events ----
    var horcher = {};
    KK.an = function (name, fn) { (horcher[name] = horcher[name] || []).push(fn); };
    KK.melde = function (name, daten) { (horcher[name] || []).forEach(function (fn) { try { fn(daten); } catch (e) { KK.fehl(e); } }); };

    // ---- errors: collected, shown on screen only for developers (opened as a file, or ?zeig=1) ----
    KK.fehl = function (e, wo) {
        var text = (wo ? wo + ': ' : '') + (e && e.message ? e.message : String(e));
        KK.fehler.push(text);
        if (window.console) { console.error(text); }
        if (location.protocol === 'file:' || KK.param('zeig')) {
            var k = KK.q('#kk-fehler');
            if (!k) {
                k = KK.el('pre');
                k.id = 'kk-fehler';
                k.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:40%;overflow:auto;margin:0;padding:8px 12px;' +
                    'background:#b00020;color:#fff;font:13px/1.35 Consolas,monospace;z-index:9999;white-space:pre-wrap';
                (document.body || document.documentElement).appendChild(k);
            }
            k.textContent = KK.fehler.slice(-12).join('\n');
        }
    };
    window.addEventListener('error', function (ev) {
        KK.fehl(ev.error || ev.message, (ev.filename || '').split('/').pop() + ':' + ev.lineno);
    });
    window.addEventListener('unhandledrejection', function (ev) { KK.fehl(ev.reason, 'Promise'); });
})();

/* Test runs (tools\Test-Seite.ps1 serves the app on localhost and collects the result):
   ?bericht=1 -> KK.bericht(obj) posts the result; the hidden picture keeps the page "loading" until then. */
(function () {
    'use strict';
    var KK = window.KK, an = KK.param('bericht') && location.protocol !== 'file:', halten = an && !KK.param('sw');      // ?sw=1: a page held open gets no service-worker update
    if (halten) { document.write('<img src="/_warte" alt="" style="position:absolute;width:1px;height:1px;opacity:0">'); }
    KK.bericht = function (obj) {
        if (!an) { return; }
        try { var x = new XMLHttpRequest(); x.open('POST', '/_bericht', true); x.send(JSON.stringify(obj)); } catch (e) { /* no server */ }
    };
})();
