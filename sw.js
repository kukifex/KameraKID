/* KameraKID - sw.js: offline. The app files are stored at installation; the detection library (18 MB)
   is stored when it is first loaded and survives app updates.
   VERSION, STAND and the list are written by tools\Update-Dateilisten.ps1 - do not edit by hand. */
var VERSION = '2.2.0';
var STAND = 'b281922254';
var LIB = 'kamerakid-lib-1';
var KERN = 'kamerakid-' + VERSION + '-' + STAND;
var LISTE = [
    /* LISTE-ANFANG */
    './',
    'css/app.css',
    'img/app-120.png',
    'img/app-152.png',
    'img/app-167.png',
    'img/app-180.png',
    'img/app-192.png',
    'img/app-512.png',
    'img/app-maske-512.png',
    'img/beispiele/computer.webp',
    'img/beispiele/farbe.webp',
    'img/beispiele/gesicht.webp',
    'img/beispiele/hand.webp',
    'img/beispiele/malen.webp',
    'img/beispiele/mitmach.webp',
    'img/beispiele/mix.webp',
    'img/beispiele/spiegel.webp',
    'img/beispiele/welt.webp',
    'img/beispiele/wo.webp',
    'img/beispiele/zeit.webp',
    'img/beispiele/zerr.webp',
    'js/album.js',
    'js/app.js',
    'js/beispiele.js',
    'js/deko.js',
    'js/erkennung.js',
    'js/film.js',
    'js/frisch.js',
    'js/fx.js',
    'js/fx/computer.js',
    'js/fx/farbe.js',
    'js/fx/gesicht.js',
    'js/fx/hand.js',
    'js/fx/malen.js',
    'js/fx/mitmach.js',
    'js/fx/mix.js',
    'js/fx/spiegel.js',
    'js/fx/welt.js',
    'js/fx/wo.js',
    'js/fx/zeit.js',
    'js/fx/zerr.js',
    'js/gl.js',
    'js/kamera.js',
    'js/kern.js',
    'js/menue.js',
    'js/nutzung.js',
    'js/testbild.js',
    'js/ton.js',
    'kukifex.json',
    'manifest.webmanifest'
    /* LISTE-ENDE */
];

self.addEventListener('install', function (ev) {
    ev.waitUntil(caches.open(KERN).then(function (c) { return c.addAll(LISTE.map(function (d) { return new Request(d, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (ev) {
    var gabAlte = false;
    ev.waitUntil(caches.keys().then(function (namen) {
        return Promise.all(namen.map(function (n) {
            if (n !== KERN && n !== LIB && n.indexOf('kamerakid-') === 0) { gabAlte = true; return caches.delete(n); }
        }));
    }).then(function () { return self.clients.claim(); }).then(function () { return gabAlte ? alteSeiten() : null; }));
});
// Pages of versions before frisch.js do not know how to renew themselves: whoever does not answer is loaded again, once.
function alteSeiten() {
    return self.clients.matchAll({ type: 'window' }).then(function (l) {
        return Promise.all(l.map(function (s) {
            return new Promise(function (ok) {
                var k = new MessageChannel(), uhr = setTimeout(function () { try { if (s.navigate) { s.navigate(s.url).catch(function () { /* next start */ }); } } catch (e) { /* next start */ } ok(); }, 1500);
                k.port1.onmessage = function () { clearTimeout(uhr); ok(); };
                s.postMessage({ frisch: 'neu' }, [k.port2]);
            });
        }));
    });
}
self.addEventListener('fetch', function (ev) {
    var anfrage = ev.request;
    if (anfrage.method !== 'GET') { return; }
    var url = new URL(anfrage.url);
    if (url.origin !== self.location.origin || url.pathname.indexOf('/_') === 0 || /\/sw\.js$/.test(url.pathname)) { return; }      // /_... = the test server's own addresses
    var lib = url.pathname.indexOf('/lib/') >= 0;
    ev.respondWith(caches.match(anfrage, { ignoreSearch: true }).then(function (treffer) {
        if (treffer) { return treffer; }
        return fetch(anfrage).then(function (antwort) {
            if (antwort && antwort.status === 200 && antwort.type === 'basic') {
                var kopie = antwort.clone();
                caches.open(lib ? LIB : KERN).then(function (c) { c.put(anfrage, kopie); });
            }
            return antwort;
        });
    }));
});
