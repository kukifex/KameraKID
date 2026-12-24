/* frisch.js - with internet always the newest version, and its number small in the top left corner (tick = checked, newest). The SAME file in all kukifex web
   apps (master copy: AutoFUN, js/frisch.js); every app only calls FRISCH.start({...}) in its own start code.

   Why: the service worker shows the stored files first (fast, offline). A new version used to appear at the second start only,
   and an app on the home screen of a tablet may stay open for days.
   What: looks for a new version at every start, on coming back, when the internet comes back and every 5 minutes. A new one
   is fetched behind a short "Neue Fassung wird geladen" (the app pauses meanwhile) and the page loads again: at the start, after 10 minutes away, or
   on a quiet screen - never in the middle of a game. After 15 s without success the stored version simply goes on.

   FRISCH.start({
       version: '1.2.3',
       ruhig:   function () { return true; },     // may the page load again now? (start screen)
       zeigen:  function () { return true; },     // show the sign? (default: like ruhig)
       aktiv:   true,                             // default: only over https
       neu:     function () { },                  // optional: a new version is stored and waits
       fertig:  function () { }                   // optional: called once, when the check is through (at once if not active, 2.5 s at the latest
   })                                             //           if the internet is slow) - for apps that should not start twice
   FRISCH.text() = sentence for the parents' page.  FRISCH.pruefe() = look now.  FRISCH.zustand = pruefe aktuell laedt offline aus
   Needs in sw.js: sw.js itself never from the store; answer to 'nachladen' (optional); see the end of any app's sw.js. */
(function () {
    'use strict';
    var F = window.FRISCH = { zustand: 'aus', neueste: null }, c = null, reg = null, hatte = false, neu = false, zuletzt = 0, geprueft = null;
    var beginn = Date.now(), weg = 0, laedtSeit = 0, fertigDa = false, schild = null, decke = null, lauf = 0, beobachtet = null, deckeSeit = 0, muede = false;
    var START = 20000, LANG_WEG = 600000, GEDULD = 15000, TAKT = 300000;

    function tu(fn, sonst) { try { return fn ? fn() : sonst; } catch (e) { return sonst; } }
    function fertig() { if (!fertigDa) { fertigDa = true; if (c.fertig) { c.fertig(); } } }
    function darf() { return !document.hidden && (Date.now() - beginn < START || !!tu(c.ruhig, false)); }

    // ---------- the sign and the cover ----------
    function maleSchild() {
        if (!document.body) { return; }
        if (!schild) {
            // top left, small and faint, in every app at the same place; below the clock of the tablet
            schild = document.createElement('div'); schild.id = 'frisch';
            schild.style.cssText = 'position:fixed;z-index:99990;left:calc(6px + env(safe-area-inset-left));top:calc(1px + env(safe-area-inset-top));font:600 10px/1.2 system-ui,sans-serif;color:#fff;opacity:.7;text-shadow:0 0 2px #000,0 0 2px #000;pointer-events:none;white-space:nowrap';
            document.body.appendChild(schild);
        }
        // the tick: asked on the internet, this IS the newest version. Dots: a new one is being fetched. Neither: not checked (no internet)
        schild.textContent = c.version + ({ aktuell: ' \u2713', laedt: ' …' }[F.zustand] || '');
        schild.style.display = tu(c.zeigen || c.ruhig, true) ? '' : 'none';
    }
    function deckeAuf() {
        if (decke || !document.body) { return; }
        decke = document.createElement('div');
        decke.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;background:#1e1b4b;color:#fff;font:700 26px/1.3 system-ui,sans-serif;text-align:center;touch-action:none';
        decke.innerHTML = '<style>@keyframes frisch-dreh{to{transform:rotate(360deg)}}</style><div style="width:92px;height:92px;box-sizing:border-box;border-radius:50%;border:12px solid rgba(255,255,255,.2);border-top-color:#fbbf24;animation:frisch-dreh 1s linear infinite"></div><div>Neue Fassung wird geladen …</div>';
        document.body.appendChild(decke); deckeSeit = Date.now();
        // The app stands still under the cover: while a game draws without a pause, the browser puts the new worker off (measured
        // in Edge 2026-12-24: never with the game drawing, 2 s without)
        var warte = [], echt = window.requestAnimationFrame;
        window.requestAnimationFrame = function (fn) { warte.push(fn); return 0; };
        decke.weiter = function () { window.requestAnimationFrame = echt; warte.forEach(function (fn) { echt.call(window, fn); }); };
    }
    function deckeZu() { if (decke) { var d = decke; decke = null; d.parentNode.removeChild(d); d.weiter(); } }

    // ---------- loading again: at most twice per new version, so that nothing can go round in circles ----------
    function neuLaden() {
        var ziel = F.neueste || '?', m = null;
        try { m = JSON.parse(sessionStorage.getItem('frisch') || 'null'); } catch (e) { return aufgeben(); }
        if (!m || m.ziel !== ziel) { m = { ziel: ziel, n: 0 }; }
        if (m.n >= 2) { return aufgeben(); }
        m.n++;
        try { sessionStorage.setItem('frisch', JSON.stringify(m)); } catch (e) { return aufgeben(); }
        lauf++; neu = false; deckeAuf(); location.reload();
    }
    function aufgeben() { neu = false; laedtSeit = 0; beginn = 0; deckeZu(); fertig(); maleSchild(); }
    function kommt() {                     // a new version is on its way
        if (F.zustand !== 'laedt') { F.zustand = 'laedt'; laedtSeit = Date.now(); muede = false; }
        if (darf() && !muede) { deckeAuf(); }
        maleSchild();
    }
    function istDa() { kommt(); neu = true; if (c.neu) { tu(c.neu); } if (darf()) { neuLaden(); } }

    // ---------- looking ----------
    function beobachte(w) {
        if (!w || !hatte || w === beobachtet) { return; }
        beobachtet = w;
        kommt();
        w.addEventListener('statechange', function () { if (w.state === 'activated') { istDa(); } else if (w.state === 'redundant' && !neu) { aufgeben(); } });
    }
    function uebernimm(r) {
        if (reg !== r) { reg = r; r.addEventListener('updatefound', function () { beobachte(r.installing); }); }
        beobachte(r.installing || r.waiting);
    }
    F.pruefe = function () {
        if (!c || F.zustand === 'aus' || neu || F.zustand === 'laedt' && Date.now() - laedtSeit < GEDULD) { return; }
        var ich = ++lauf, uhr;
        zuletzt = Date.now(); F.zustand = 'pruefe'; maleSchild();
        var ab = window.AbortController ? new AbortController() : null;
        uhr = setTimeout(function () { if (ab) { ab.abort(); } }, 6000);
        fetch('sw.js?frisch=' + Date.now(), { cache: 'no-store', signal: ab ? ab.signal : undefined }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.text(); }).then(function (t) {
            clearTimeout(uhr); if (ich !== lauf) { return; }
            var m = /VERSION = '([^']+)'/.exec(t); F.neueste = m ? m[1] : null; geprueft = new Date();
            if (F.neueste && F.neueste !== c.version && hatte) {
                kommt();
                // Not reg.update(): in Edge its promise hung for minutes (2026-12-24). An address of its own per version forces a new
                // worker and passes every cache. It may be there already, before this page looked: then nothing is left to wait for.
                navigator.serviceWorker.register('sw.js?v=' + F.neueste, { updateViaCache: 'none' }).then(function (r) { uebernimm(r); if (!r.installing && !r.waiting && !neu) { istDa(); } }).catch(function () { /* see GEDULD */ });
            } else if (F.zustand === 'pruefe') { F.zustand = 'aktuell'; maleSchild(); fertig(); if (reg && hatte) { reg.update().catch(function () { /* no internet */ }); } }
        }).catch(function () { clearTimeout(uhr); if (ich !== lauf) { return; } if (F.zustand === 'pruefe') { F.zustand = 'offline'; maleSchild(); fertig(); } });
    };
    F.text = function () {
        var u = geprueft ? ' (geprüft ' + geprueft.getHours() + ':' + ('0' + geprueft.getMinutes()).slice(-2) + ' Uhr)' : '';
        return c.version + { aktuell: ' – aktuell' + u, pruefe: ' – prüfe …', laedt: ' – neue Fassung ' + (F.neueste || '') + ' wird geladen', offline: ' – ohne Internet, nicht geprüft', aus: '' }[F.zustand];
    };

    F.start = function (cfg) {
        c = cfg;
        var sw = navigator.serviceWorker, an = c.aktiv != null ? c.aktiv : location.protocol === 'https:';
        if (!an || !sw || !window.fetch) { maleSchild(); setInterval(maleSchild, 1000); fertig(); return; }
        hatte = !!sw.controller; F.zustand = 'pruefe';
        sw.addEventListener('message', function (ev) { if (ev.data && ev.data.frisch && ev.ports[0]) { ev.ports[0].postMessage('ich kann das selbst'); } });
        if (sw.startMessages) { sw.startMessages(); }
        sw.addEventListener('controllerchange', function () { if (hatte && !neu) { istDa(); } hatte = true; });
        // a worker that is there already stays (registering it under another address would fetch everything twice)
        sw.getRegistration().then(function (r) {
            return r && r.scope === new URL('./', location.href).href ? r : sw.register('sw.js?v=' + c.version, { updateViaCache: 'none' });
        }).then(function (r) { uebernimm(r); return sw.ready; }).then(function (r) { if (r.active) { r.active.postMessage('nachladen'); } }).catch(function () { /* works without */ });
        F.pruefe();
        setTimeout(function () { if (F.zustand !== 'laedt') { fertig(); } }, 2500);
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) { weg = Date.now(); return; }
            if (weg && Date.now() - weg > LANG_WEG) { beginn = Date.now(); }
            if (Date.now() - zuletzt > 15000) { F.pruefe(); }
        });
        window.addEventListener('online', function () { F.pruefe(); });
        setInterval(function () {
            maleSchild();
            if (neu && darf()) { neuLaden(); }
            else if (decke && !neu && Date.now() - deckeSeit > GEDULD) { muede = true; beginn = 0; deckeZu(); fertig(); }      // go on with the stored version
            else if (F.zustand === 'laedt' && !decke && !neu && darf()) { kommt(); }                                             // back from a game
            else if (!document.hidden && Date.now() - zuletzt > TAKT) { F.pruefe(); }
        }, 1000);
    };
})();
