/* nutzung.js - usage statistics on this device only (no server, nothing leaves the device). Kept for one year.
   The SAME file is used in every web app (LeseBOT, KameraKID, BuddelKING, AutoFUN); the master copy is
   SMD\WebApp-BuddelKING\app\js\nutzung.js - copy changes to the other apps unchanged.

   App side (three calls):
     NUTZUNG.start('BuddelKING', { farbe: '#7048e8', name: function (art, was) { return 'Name'; } });
     NUTZUNG.aktiv('level', 'garten-3', 'Gemüsegarten 3')   // what is on screen now - active time is booked to it
     NUTZUNG.ereignis('level', 'garten-3', 'geschafft')      // something happened (counted per result)
   Report for the next development session: button in the parents' view, or NUTZUNG.bericht() -> Promise of one object:
   app, version, device, all usage data, sums for 7 / 30 / 365 days and the game progress. The person saves or shares the
   file by hand; nothing is sent. Progress comes from start(…, { bericht: function () { return object or Promise; } }) or,
   without it, from the app's own localStorage entries (table STAND below). Fields called "name" and texts over 20 KB stay out.
   Parents' view: NUTZUNG.knopf(element) (hold 3 s) - NUTZUNG.ecke('oben-rechts') (hold 4 s in that corner, no element)
   - NUTZUNG.ansicht() - or ?nutzung=1 in the address (with &test=1 without the question).
   It asks a times-table question first so that a 6-year-old does not land there by chance.
   NUTZUNG.mal(element) draws the view into an element (LeseBOT's parents' area).

   Counting: every 5 s while the page is visible AND someone touched / clicked / typed in the last 3 minutes
   (an iPad left lying around does not count). A new session starts after 2 minutes without active time.

   Storage (localStorage 'nutzung-<app>', format v2): one compact record per day, kept 366 days, so a year stays far
   below the browser limit - all apps on kukifex.github.io share ONE origin and its ~5 MB of localStorage.
     tage['YYYY-MM-DD'] = { s: seconds, n: sessions, h: [seconds per hour], d: { 'art:was': [opened, seconds] },
                            e: { 'art:was': { result: count } } }
     dinge['art:was']  = { art, was, name, zuletzt }      sitzungen = [[start ms, seconds]]      log = last 500 events */
(function () {
    var TAKT = 5, LEERLAUF = 180, PAUSE = 120, LOG_MAX = 500, TAGE_HALTEN = 366;
    var app = '', opt = {}, d = null, schluessel = '', aktuell = null, letzteEingabe = Date.now(), letzterAktivTakt = 0;
    var sitzung = null, ungespeichert = 0, uhr = null, letzterPutz = '';

    function heute(t) { var x = new Date(t || Date.now()); return x.getFullYear() + '-' + zw(x.getMonth() + 1) + '-' + zw(x.getDate()); }
    function zw(n) { return n < 10 ? '0' + n : '' + n; }
    function leer() { return { v: 2, app: app, geraet: Math.random().toString(36).slice(2, 10), seit: Date.now(), tage: {}, dinge: {}, log: [], sitzungen: [] }; }
    function laden() {
        try { var t = localStorage.getItem(schluessel); d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
        if (d && d.v === 1) { d = ausV1(d); }
        if (!d || d.v !== 2) { d = leer(); }
        putzen();
    }
    // format of the first hours (2026-12-23): totals per thing without days -> booked to the day it was last used
    function ausV1(a) {
        var b = leer(), k;
        b.geraet = a.geraet; b.seit = a.seit; b.log = (a.log || []).slice(-LOG_MAX); b.sitzungen = a.sitzungen || [];
        for (k in a.tage) { var t = a.tage[k]; b.tage[k] = { s: t.sek || 0, n: t.starts || 0, h: t.std || [], d: {}, e: {} }; }
        for (k in a.dinge) {
            var x = a.dinge[k], tk = heute(x.zuletzt || a.seit), tg = b.tage[tk] || (b.tage[tk] = { s: 0, n: 0, h: [], d: {}, e: {} });
            b.dinge[k] = { art: x.art, was: x.was, name: x.name, zuletzt: x.zuletzt };
            if (x.n || x.sek) { tg.d[k] = [x.n || 0, x.sek || 0]; }
            if (x.erg && Object.keys(x.erg).length) { tg.e[k] = x.erg; }
        }
        return b;
    }
    // keep one year: older days, sessions and things not used for a year go
    function putzen() {
        var h = heute(); if (h === letzterPutz) { return; }
        letzterPutz = h;
        var grenzeMs = Date.now() - TAGE_HALTEN * 864e5, grenze = heute(grenzeMs), k;
        for (k in d.tage) { if (k < grenze) { delete d.tage[k]; } }
        d.sitzungen = d.sitzungen.filter(function (s) { return s[0] >= grenzeMs; });
        for (k in d.dinge) { if ((d.dinge[k].zuletzt || 0) < grenzeMs) { delete d.dinge[k]; } }
        d.log = d.log.filter(function (e) { return e[0] >= grenzeMs; }).slice(-LOG_MAX);
    }
    function speichern() { ungespeichert = 0; try { localStorage.setItem(schluessel, JSON.stringify(d)); } catch (e) { } }
    function tag(k) { var t = d.tage[k]; if (!t) { t = d.tage[k] = { s: 0, n: 0, h: [], d: {}, e: {} }; } return t; }
    function ding(art, was, name) {
        var k = art + ':' + was, x = d.dinge[k];
        if (!x) { x = d.dinge[k] = { art: art, was: was, name: name || '', zuletzt: 0 }; }
        if (name) { x.name = name; }
        return k;
    }
    function log(e) { d.log.push(e); if (d.log.length > LOG_MAX) { d.log.splice(0, d.log.length - LOG_MAX); } }
    function sichtbar() { return document.visibilityState !== 'hidden'; }

    function takt() {
        var jetzt = Date.now();
        if (!sichtbar() || jetzt - letzteEingabe > LEERLAUF * 1000) { return; }
        putzen();
        var t = tag(heute(jetzt));
        if (!sitzung || jetzt - letzterAktivTakt > PAUSE * 1000) {
            sitzung = [jetzt, 0]; d.sitzungen.push(sitzung);
            t.n++;
            log([jetzt, 's', '', '', '']);
        }
        letzterAktivTakt = jetzt;
        sitzung[1] += TAKT;
        var h = new Date(jetzt).getHours();
        t.s += TAKT; t.h[h] = (t.h[h] || 0) + TAKT;
        if (aktuell) { var z = t.d[aktuell] || (t.d[aktuell] = [0, 0]); z[1] += TAKT; }
        if (++ungespeichert >= 3) { speichern(); }
    }
    function eingabe() { letzteEingabe = Date.now(); }

    var N = window.NUTZUNG = {
        start: function (name, o) {
            app = name; opt = o || {}; schluessel = 'nutzung-' + name.toLowerCase();
            laden(); d.app = name; speichern();
            ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (ev) { window.addEventListener(ev, eingabe, { passive: true, capture: true }); });
            document.addEventListener('visibilitychange', function () { if (!sichtbar()) { speichern(); } else { eingabe(); } });
            window.addEventListener('pagehide', speichern);
            if (uhr) { clearInterval(uhr); }
            uhr = setInterval(takt, TAKT * 1000);
            if (/[?&]nutzung=1/.test(location.search)) { setTimeout(function () { N.ansicht(/[?&]test=1/.test(location.search)); }, 2500); }
        },
        aktiv: function (art, was, name) {
            if (!d) { return; }
            if (!art) { aktuell = null; return; }
            var k = ding(art, was, name || (opt.name ? opt.name(art, was) : ''));
            if (aktuell === k) { return; }
            aktuell = k; d.dinge[k].zuletzt = Date.now();
            var t = tag(heute()), z = t.d[k] || (t.d[k] = [0, 0]); z[0]++;
            log([Date.now(), 'a', art, was, '']);
            ungespeichert++;
        },
        ereignis: function (art, was, ergebnis, name) {
            if (!d) { return; }
            var k = ding(art, was, name || (opt.name ? opt.name(art, was) : ''));
            ergebnis = ergebnis || 'mal';
            d.dinge[k].zuletzt = Date.now();
            var t = tag(heute()), e = t.e[k] || (t.e[k] = {}); e[ergebnis] = (e[ergebnis] || 0) + 1;
            log([Date.now(), 'e', art, was, ergebnis]);
            speichern();
        },
        daten: function () { return d; },
        bericht: function () { return sammle(); },
        kurz: function () { return kurztext(); },
        knopf: function (el, ms) {
            var t = null;
            function los() { clearTimeout(t); t = setTimeout(function () { N.ansicht(); }, ms || 3000); }
            function halt() { clearTimeout(t); }
            el.addEventListener('pointerdown', los); el.addEventListener('touchstart', los, { passive: true });
            ['pointerup', 'pointerleave', 'pointercancel', 'touchend', 'touchcancel'].forEach(function (ev) { el.addEventListener(ev, halt); });
        },
        // invisible corner (no element, blocks nothing): hold a finger there for ms to open the parents' view
        ecke: function (wo, ms) {
            var t = null, GR = 70;
            function drin(e) {
                var p = e.touches ? e.touches[0] : e, x = p.clientX, y = p.clientY, w = window.innerWidth, h = window.innerHeight;
                var rechts = (wo || 'oben-rechts').indexOf('rechts') >= 0, unten = (wo || '').indexOf('unten') >= 0;
                return (rechts ? x > w - GR : x < GR) && (unten ? y > h - GR : y < GR);
            }
            function los(e) { clearTimeout(t); if (drin(e)) { t = setTimeout(function () { N.ansicht(); }, ms || 4000); } }
            function halt() { clearTimeout(t); }
            window.addEventListener('pointerdown', los, true);
            ['pointerup', 'pointercancel'].forEach(function (ev) { window.addEventListener(ev, halt, true); });
        },
        ansicht: function (ohneFrage) {
            stil();
            var h = document.createElement('div'); h.className = 'nz-schicht';
            document.body.appendChild(h);
            function zu() { h.remove(); }
            if (ohneFrage) { zeigeAnsicht(); return; }
            var a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
            h.innerHTML = '<div class="nz-fenster nz-frage"><h2>Für Eltern</h2><p>Wie viel ist ' + a + ' × ' + b + '?</p>' +
                '<input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Ergebnis">' +
                '<div class="nz-reihe"><button type="button" class="nz-knopf nz-grau" data-zu>Abbrechen</button><button type="button" class="nz-knopf" data-ok>Weiter</button></div></div>';
            var inp = h.querySelector('input');
            setTimeout(function () { inp.focus(); }, 50);
            function pruef() { if (+inp.value === a * b) { zeigeAnsicht(); } else { inp.value = ''; inp.classList.add('nz-falsch'); setTimeout(function () { inp.classList.remove('nz-falsch'); }, 500); } }
            h.querySelector('[data-ok]').addEventListener('click', pruef);
            inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { pruef(); } });
            h.querySelector('[data-zu]').addEventListener('click', zu);
            function zeigeAnsicht() {
                h.innerHTML = '<div class="nz-fenster nz-gross"><button type="button" class="nz-x" aria-label="Schließen">✕</button><div class="nz-inhalt"></div></div>';
                h.querySelector('.nz-x').addEventListener('click', zu);
                N.mal(h.querySelector('.nz-inhalt'));
            }
        },
        mal: function (el) { stil(); el.classList.add('nz-inhalt'); if (!el.closest('.nz-fenster')) { el.classList.add('nz-karte'); } malen(el, '30'); }
    };

    // ------------------------------------------------------------------ report (a file the parents save or share)
    var STAND = { BuddelKING: 'buddelking-', KameraKID: 'kk-', AutoFUN: 'af-' };         // where these apps keep their progress in localStorage
    function fassung() { var g = { LeseBOT: 'LB', BuddelKING: 'BK', KameraKID: 'KK', AutoFUN: 'AF' }[app], a = g && window[g]; return (a && a.VERSION) || ''; }
    function ohneNamen(k, v) { return k === 'name' && typeof v === 'string' ? undefined : (typeof v === 'string' && v.length > 20000 ? '(zu lang)' : v); }
    function standAus() {
        var pre = STAND[app], r = {}, i, k;
        if (!pre) { return r; }
        try {
            for (i = 0; i < localStorage.length; i++) {
                k = localStorage.key(i);
                if (k.indexOf(pre) !== 0) { continue; }
                try { r[k] = JSON.parse(localStorage.getItem(k), ohneNamen); } catch (e) { /* not ours */ }
            }
        } catch (e) { /* storage closed */ }
        return r;
    }
    function uebersicht(tage) {
        var s = summe(0, tage), alle = Object.keys(s.dinge), k;
        for (k in s.erg) { if (!s.dinge[k]) { alle.push(k); } }
        return {
            minuten: Math.round(s.s / 6) / 10, spieltage: s.spieltage, sitzungen: s.n,
            dinge: alle.map(function (q) { var z = s.dinge[q] || [0, 0]; return { art: q.split(':')[0], was: q.split(':').slice(1).join(':'), name: nameVon(q), geoeffnet: z[0], minuten: Math.round(z[1] / 6) / 10, ergebnisse: s.erg[q] || {} }; })
                .sort(function (a, b) { return b.minuten - a.minuten || b.geoeffnet - a.geoeffnet; })
        };
    }
    function sammle() {
        speichern();
        var b = {
            art: app.toLowerCase() + '-bericht', app: app, version: fassung(), zeit: Date.now(), datum: heute(),
            geraet: { breite: window.innerWidth, hoehe: window.innerHeight, dichte: window.devicePixelRatio || 1, vomHomeBildschirm: !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)), browser: navigator.userAgent },
            uebersicht: { '7': uebersicht(7), '30': uebersicht(30), '365': uebersicht(365) }, nutzung: d
        };
        return Promise.resolve().then(function () { return opt.bericht ? opt.bericht() : { stand: standAus() }; }).then(function (mehr) {
            for (var k in mehr) { if (b[k] === undefined || k === 'art') { b[k] = mehr[k]; } }
            return b;
        }, function (e) { b.fehler = String((e && e.message) || e); return b; });
    }
    function kurztext() {
        var z = [app + ' ' + fassung() + ' · Nutzung bis ' + heute()];
        [7, 30].forEach(function (n) {
            var u = uebersicht(n);
            z.push('', 'Letzte ' + n + ' Tage: ' + min(u.minuten * 60) + ' an ' + u.spieltage + ' Tagen, ' + u.sitzungen + ' Sitzungen');
            u.dinge.slice(0, 12).forEach(function (x) {
                var e = Object.keys(x.ergebnisse).map(function (w) { return w + ' ' + x.ergebnisse[w] + '×'; }).join(', ');
                z.push('- ' + x.name + ': ' + (x.minuten ? min(x.minuten * 60) : '') + (x.minuten && e ? ', ' : '') + e + (!x.minuten && !e ? x.geoeffnet + '× geöffnet' : ''));
            });
        });
        return z.join('\n');
    }

    // ------------------------------------------------------------------ evaluation
    function min(sek) { var m = Math.round(sek / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + zw(m % 60) + ' min'; }
    function datum(t) { var x = new Date(t); return zw(x.getDate()) + '.' + zw(x.getMonth() + 1) + '.'; }
    function zeit(t) { var x = new Date(t); return datum(t) + ' ' + zw(x.getHours()) + ':' + zw(x.getMinutes()); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    var WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    var ART = { level: 'Level', schirm: 'Bildschirm', teil: 'Figurenteil', spiel: 'Spiel', effekt: 'Effekt', szene: 'Spiel' };
    var ZEITRAUM = { '7': { n: 7, titel: '7 Tage', dat: '7 Tagen' }, '30': { n: 30, titel: '30 Tage', dat: '30 Tagen' }, '365': { n: 365, titel: '12 Monate', dat: '12 Monaten' } };
    function nameVon(k) { var x = d.dinge[k]; return x ? (x.name || x.was) : k.split(':').slice(1).join(':'); }
    function artVon(k) { var a = d.dinge[k] ? d.dinge[k].art : k.split(':')[0]; return (opt.arten && opt.arten[a]) || ART[a] || a; }

    // sums over the days [ab, bis) counted back from today: ab = 0 is today
    function summe(ab, bis) {
        var r = { s: 0, n: 0, spieltage: 0, laengster: null, h: [], wt: [0, 0, 0, 0, 0, 0, 0], wtZahl: [0, 0, 0, 0, 0, 0, 0], dinge: {}, erg: {}, tage: [] }, i, k;
        for (i = 0; i < 24; i++) { r.h[i] = 0; }
        for (i = ab; i < bis; i++) {
            var ms = Date.now() - i * 864e5, key = heute(ms), t = d.tage[key], wd = new Date(ms).getDay();
            r.wtZahl[wd]++;
            r.tage.push({ k: key, ms: ms, t: t });
            if (!t) { continue; }
            r.s += t.s; r.n += t.n; r.wt[wd] += t.s;
            if (t.s > 0) { r.spieltage++; if (!r.laengster || t.s > r.laengster.s) { r.laengster = { s: t.s, ms: ms }; } }
            for (var h = 0; h < 24; h++) { r.h[h] += t.h[h] || 0; }
            for (k in t.d) { var z = r.dinge[k] || (r.dinge[k] = [0, 0]); z[0] += t.d[k][0]; z[1] += t.d[k][1]; }
            for (k in t.e) { var e = r.erg[k] || (r.erg[k] = {}); for (var q in t.e[k]) { e[q] = (e[q] || 0) + t.e[k][q]; } }
        }
        return r;
    }
    function liebling(dinge) { var best = null, k; for (k in dinge) { if (!best || dinge[k][1] > dinge[best][1]) { best = k; } } return best; }

    function malen(el, zr) {
        if (!d) { el.innerHTML = '<p>Keine Daten.</p>'; return; }
        speichern();
        var Z = ZEITRAUM[zr] || ZEITRAUM['30'], jetzt = Date.now(), i, k;
        var jetztS = summe(0, Z.n), vorher = summe(Z.n, Z.n * 2), heuteS = summe(0, 1);
        var sitz = d.sitzungen.filter(function (s) { return s[0] > jetzt - Z.n * 864e5 && s[1] >= 30; });
        var sitzLaenge = sitz.length ? sitz.reduce(function (a, s) { return a + s[1]; }, 0) / sitz.length : 0;
        var trend = '';
        var vollDa = Z.n * 2 <= TAGE_HALTEN && d.seit <= jetzt - Z.n * 2 * 864e5;      // compare only with a period that is fully stored
        if (vollDa && vorher.s > 60 && jetztS.s > 0) { var p = Math.round((jetztS.s / vorher.s - 1) * 100); trend = (p >= 0 ? '▲ ' + p + ' % mehr' : '▼ ' + (-p) + ' % weniger') + ' als die ' + Z.titel + ' davor'; }
        var tageImSpeicher = Object.keys(d.tage).length, groesse = Math.round(JSON.stringify(d).length / 1024);
        var farbe = opt.farbe || '#3b6fd8';

        var html = '<h2>📊 Nutzung: ' + esc(app) + '</h2><p class="nz-unter">Nur auf diesem Gerät gezählt · seit ' + datum(d.seit) + new Date(d.seit).getFullYear() +
            ' · Daten werden 1 Jahr aufbewahrt (' + tageImSpeicher + ' Tage, ' + groesse + ' KB)</p>';
        html += '<div class="nz-reiter">';
        for (k in ZEITRAUM) { html += '<button type="button" class="nz-zr' + (k === zr ? ' an' : '') + '" data-zr="' + k + '">' + ZEITRAUM[k].titel + '</button>'; }
        html += '</div>';
        html += '<div class="nz-kacheln">' +
            kachel('Zeit in ' + Z.dat, min(jetztS.s), trend || ('heute ' + min(heuteS.s))) +
            kachel('Spieltage', jetztS.spieltage + ' von ' + Z.n, jetztS.n + ' Sitzungen') +
            kachel('Ø pro Spieltag', min(jetztS.spieltage ? jetztS.s / jetztS.spieltage : 0), 'Ø Sitzung ' + min(sitzLaenge)) +
            kachel('Längster Tag', jetztS.laengster ? min(jetztS.laengster.s) : '–', jetztS.laengster ? WT[new Date(jetztS.laengster.ms).getDay()] + ' ' + datum(jetztS.laengster.ms) : '') + '</div>';

        // chart 1: per day (7 / 30) or per month (12 months)
        if (Z.n <= 30) {
            html += '<h3>Minuten pro Tag</h3>' + balken(jetztS.tage.slice().reverse().map(function (x) {
                var s = x.t ? x.t.s : 0, dt = new Date(x.ms), lb = x.t ? liebling(x.t.d) : null;
                return { wert: s / 60, unten: Z.n <= 7 || dt.getDate() % 3 === 1 ? WT[dt.getDay()] + '<br>' + zw(dt.getDate()) : '', tipp: WT[dt.getDay()] + ' ' + datum(x.ms) + ': ' + min(s) + (lb ? ' · meist ' + nameVon(lb) : '') };
            }), farbe, 'min');
        } else {
            var monate = [];
            for (i = 11; i >= 0; i--) {
                var md = new Date(); md.setDate(1); md.setMonth(md.getMonth() - i);
                var pre = md.getFullYear() + '-' + zw(md.getMonth() + 1), m = { titel: MON[md.getMonth()] + ' ' + String(md.getFullYear()).slice(2), s: 0, tage: 0, dinge: {} };
                for (k in d.tage) {
                    if (k.indexOf(pre) !== 0) { continue; }
                    var t = d.tage[k]; m.s += t.s; if (t.s) { m.tage++; }
                    for (var q in t.d) { var z = m.dinge[q] || (m.dinge[q] = [0, 0]); z[0] += t.d[q][0]; z[1] += t.d[q][1]; }
                }
                monate.push(m);
            }
            html += '<h3>Stunden pro Monat</h3>' + balken(monate.map(function (m) {
                var lb = liebling(m.dinge);
                return { wert: m.s / 3600, unten: m.titel.replace(' ', '<br>'), tipp: m.titel + ': ' + min(m.s) + ' an ' + m.tage + ' Tagen' + (lb ? ' · meist ' + nameVon(lb) : '') };
            }), farbe, 'h');
            html += '<h3>Monate im Überblick</h3><div class="nz-tabelle"><table><thead><tr><th>Monat</th><th class="nz-z">Zeit</th><th class="nz-z">Spieltage</th><th class="nz-z">Ø pro Spieltag</th><th>Liebling</th></tr></thead><tbody>';
            monate.slice().reverse().forEach(function (m) {
                if (!m.s) { return; }
                var lb = liebling(m.dinge);
                html += '<tr><td>' + m.titel + '</td><td class="nz-z">' + min(m.s) + '</td><td class="nz-z">' + m.tage + '</td><td class="nz-z">' + min(m.s / m.tage) + '</td><td>' + (lb ? esc(nameVon(lb)) : '') + '</td></tr>';
            });
            html += '</tbody></table></div>';
        }
        // chart 2: weekdays (average minutes per weekday), chart 3: time of day
        var reihe = [1, 2, 3, 4, 5, 6, 0];
        html += '<div class="nz-zwei"><div><h3>Wochentage (Ø Minuten)</h3>' + balken(reihe.map(function (w) {
            var s = jetztS.wtZahl[w] ? jetztS.wt[w] / jetztS.wtZahl[w] : 0;
            return { wert: s / 60, unten: WT[w], tipp: WT[w] + ': im Schnitt ' + min(s) };
        }), farbe, 'min') + '</div><div><h3>Tageszeit (Minuten)</h3>' + balken(jetztS.h.map(function (s, h) {
            return { wert: s / 60, unten: h % 6 === 0 ? h : '', tipp: zw(h) + ':00–' + zw(h) + ':59 Uhr: ' + min(s) };
        }), farbe, 'min') + '</div></div>';

        // most used in the period
        var liste = Object.keys(jetztS.dinge).concat(Object.keys(jetztS.erg).filter(function (q) { return !jetztS.dinge[q]; }));
        liste.sort(function (a, b) { return ((jetztS.dinge[b] || [0, 0])[1] - (jetztS.dinge[a] || [0, 0])[1]) || ((jetztS.dinge[b] || [0])[0] - (jetztS.dinge[a] || [0])[0]); });
        html += '<h3>Am meisten genutzt in ' + Z.dat + '</h3>';
        if (!liste.length) { html += '<p class="nz-unter">Noch nichts.</p>'; }
        else {
            html += '<div class="nz-tabelle"><table><thead><tr><th>Was</th><th>Art</th><th class="nz-z">geöffnet</th><th class="nz-z">Zeit</th><th class="nz-z">Anteil</th><th>Ergebnisse</th><th>zuletzt</th></tr></thead><tbody>';
            liste.slice(0, 25).forEach(function (q) {
                var z = jetztS.dinge[q] || [0, 0], e = jetztS.erg[q] || {}, x = d.dinge[q] || {};
                var erg = Object.keys(e).map(function (w) { return esc(w) + ' ' + e[w] + '×'; }).join(', ');
                html += '<tr><td>' + esc(nameVon(q)) + '</td><td>' + esc(artVon(q)) + '</td><td class="nz-z">' + (z[0] || '') + '</td><td class="nz-z">' + (z[1] ? min(z[1]) : '') +
                    '</td><td class="nz-z">' + (jetztS.s && z[1] ? Math.round(z[1] / jetztS.s * 100) + ' %' : '') + '</td><td>' + erg + '</td><td>' + (x.zuletzt ? zeit(x.zuletzt) : '') + '</td></tr>';
            });
            html += '</tbody></table></div>';
        }
        html += '<h3>Zuletzt</h3><ul class="nz-liste">';
        d.log.slice(-30).reverse().forEach(function (e) {
            var nm = nameVon(e[2] + ':' + e[3]);
            var text = e[1] === 's' ? 'App geöffnet' : (e[1] === 'a' ? esc(nm) : esc(nm) + ': ' + esc(e[4]));
            html += '<li><span>' + zeit(e[0]) + '</span>' + text + '</li>';
        });
        html += '</ul><h3>Sichern und weitergeben</h3><p class="nz-unter">Der Bericht enthält die Nutzung und den Spielfortschritt, ohne Namen und ohne Fotos. Er wird nur dort gespeichert, wo Sie ihn hinlegen.</p>' +
            '<div class="nz-reihe"><button type="button" class="nz-knopf" data-bericht>Bericht für die Weiterentwicklung (Datei)</button><button type="button" class="nz-knopf nz-grau" data-kurz>Kurzbericht kopieren</button>' +
            '<button type="button" class="nz-knopf nz-grau" data-csv>Tabelle für Excel</button></div><div class="nz-meldung" role="status"></div><div class="nz-reihe"><button type="button" class="nz-knopf nz-rot" data-weg>Zähler löschen</button></div>';
        el.innerHTML = html;

        Array.prototype.forEach.call(el.querySelectorAll('.nz-zr'), function (b) { b.addEventListener('click', function () { malen(el, b.getAttribute('data-zr')); }); });
        Array.prototype.forEach.call(el.querySelectorAll('.nz-balken'), function (b) {   // tap shows the value (touch has no hover)
            var info = b.closest('.nz-diagramm').nextElementSibling;
            function zeig() { info.textContent = b.getAttribute('data-tipp'); }
            b.addEventListener('pointerenter', zeig); b.addEventListener('click', zeig);
        });
        function meldung(t, lang) { var m = el.querySelector('.nz-meldung'); if (m) { m.textContent = t; m.classList.toggle('lang', !!lang); } }
        el.querySelector('[data-bericht]').addEventListener('click', function () {
            var name = app.toLowerCase() + '-bericht-' + heute() + '.json';
            sammle().then(function (b) { teilen(name, JSON.stringify(b), 'application/json'); meldung('Bericht erstellt: ' + name); });
        });
        el.querySelector('[data-kurz]').addEventListener('click', function () {
            var t = kurztext();
            if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { meldung('Kopiert.'); }, function () { meldung(t, true); }); } else { meldung(t, true); }
        });
        el.querySelector('[data-csv]').addEventListener('click', function () { teilen(app.toLowerCase() + '-nutzung-' + heute() + '.csv', csv(), 'text/csv'); });
        var weg = el.querySelector('[data-weg]'), scharf = 0;
        weg.addEventListener('click', function () {
            if (Date.now() - scharf < 4000) { d = leer(); speichern(); malen(el, zr); return; }
            scharf = Date.now(); weg.textContent = 'Wirklich? Nochmal tippen';
            setTimeout(function () { weg.textContent = 'Zähler löschen'; }, 4000);
        });
    }
    function kachel(titel, wert, unter) { return '<div class="nz-kachel"><div class="nz-kt">' + esc(titel) + '</div><div class="nz-kw">' + esc(wert) + '</div><div class="nz-ku">' + esc(unter) + '</div></div>'; }
    // one-series bar chart: one hue, thin rounded bars, light grid, value on hover / tap
    function balken(werte, farbe, einheit) {
        var max = 0; werte.forEach(function (w) { if (w.wert > max) { max = w.wert; } });
        if (einheit === 'min' && max > 600) { werte.forEach(function (w) { w.wert /= 60; }); max /= 60; einheit = 'h'; }      // big values in hours
        var schritt = einheit === 'h' ? 2 : 5, oben = max <= 0 ? schritt * 2 : Math.ceil(max / schritt) * schritt, h = 140;
        var s = '<div class="nz-diagramm" role="img" aria-label="Balkendiagramm in ' + einheit + '"><div class="nz-achse"><span>' + oben + ' ' + einheit + '</span><span>' + Math.round(oben / 2 * 10) / 10 + '</span><span>0</span></div><div class="nz-flaeche" style="height:' + h + 'px">';
        werte.forEach(function (w) {
            var p = Math.max(w.wert > 0 ? 2 : 0, w.wert / oben * 100);
            s += '<div class="nz-spalte"><div class="nz-balken" data-tipp="' + esc(w.tipp) + '" title="' + esc(w.tipp) + '" style="height:' + p + '%;background:' + farbe + '"></div><div class="nz-unten">' + w.unten + '</div></div>';
        });
        return s + '</div></div><div class="nz-info">Balken antippen für Werte</div>';
    }
    // one row per day of the year, for Excel / Numbers (semicolon, German decimal comma)
    function csv() {
        var z = ['Datum;Wochentag;Minuten;Sitzungen;Liebling;Minuten Liebling'], keys = Object.keys(d.tage).sort();
        keys.forEach(function (k) {
            var t = d.tage[k], lb = liebling(t.d), dt = new Date(k + 'T12:00:00');
            z.push([k, WT[dt.getDay()], String(Math.round(t.s / 6) / 10).replace('.', ','), t.n, lb ? '"' + nameVon(lb).replace(/"/g, "'") + '"' : '', lb ? String(Math.round(t.d[lb][1] / 6) / 10).replace('.', ',') : ''].join(';'));
        });
        return '\ufeff' + z.join('\r\n');
    }
    function teilen(name, text, typ) {
        try {
            var datei = new File([text], name, { type: typ });
            if (navigator.canShare && navigator.canShare({ files: [datei] })) { navigator.share({ files: [datei], title: name }).catch(function () { }); return; }
        } catch (e) { }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: typ })); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }

    var stilDa = false;
    function stil() {
        if (stilDa) { return; }
        stilDa = true;
        var c = document.createElement('style');
        c.textContent = [
            '.nz-schicht{font-weight:400;position:fixed;inset:0;z-index:2147483000;background:rgba(20,10,40,.55);display:flex;align-items:center;justify-content:center;font-family:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-user-select:text;user-select:text;touch-action:auto}',
            '.nz-fenster{background:#fff;color:#2a2238;border-radius:22px;box-shadow:0 20px 60px rgba(0,0,0,.4);padding:22px 26px;max-width:94vw;max-height:92vh;overflow:auto;-webkit-overflow-scrolling:touch;position:relative;text-align:left}',
            '.nz-frage{width:340px;text-align:center}.nz-frage p{font-size:24px;margin:8px 0 14px}',
            '.nz-frage input{font:inherit;font-size:30px;width:140px;text-align:center;border:3px solid #c9c2d8;border-radius:14px;padding:6px}.nz-frage input.nz-falsch{border-color:#e03131}',
            '.nz-gross{width:940px}',
            '.nz-inhalt{font-weight:400;color:#2a2238;text-align:left;font-family:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif}.nz-karte{background:#fff;border-radius:18px;padding:16px 18px}',
            '.nz-x{position:absolute;top:10px;right:12px;width:44px;height:44px;border-radius:50%;border:0;background:#eeeaf5;font-size:20px;cursor:pointer;color:#2a2238}',
            '.nz-inhalt h2,.nz-fenster h2{margin:0 0 4px;font-size:24px}.nz-inhalt h3{margin:22px 0 8px;font-size:16px;color:#4a4060}',
            '.nz-unter{margin:0;color:#6b6380;font-size:14px}',
            '.nz-reiter{display:flex;gap:6px;margin-top:14px}.nz-zr{font:inherit;font-size:15px;font-weight:600;border:0;border-radius:999px;padding:8px 16px;background:#eeeaf5;color:#4a4060;cursor:pointer}.nz-zr.an{background:#5f3dc4;color:#fff}',
            '.nz-kacheln{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:14px}',
            '.nz-kachel{background:#f6f3fb;border-radius:14px;padding:10px 14px}.nz-kt{font-size:13px;color:#6b6380}.nz-kw{font-size:24px;font-weight:700;margin:2px 0}.nz-ku{font-size:12px;color:#6b6380;min-height:14px}',
            '.nz-zwei{display:grid;grid-template-columns:1fr 1.6fr;gap:22px}',
            '.nz-diagramm{display:flex;gap:8px;align-items:flex-start}',
            '.nz-achse{display:flex;flex-direction:column;justify-content:space-between;height:140px;font-size:11px;color:#8a83a0;text-align:right;min-width:40px}',
            '.nz-flaeche{flex:1;display:flex;align-items:flex-end;gap:2px;border-bottom:1px solid #d9d4e4;background:linear-gradient(#ece8f3 1px,transparent 1px) 0 0/100% 50%}',
            '.nz-spalte{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative}',
            '.nz-balken{width:62%;max-width:26px;min-width:3px;border-radius:4px 4px 0 0;cursor:pointer}.nz-balken:hover{filter:brightness(1.15)}',
            '.nz-unten{position:absolute;top:100%;margin-top:3px;font-size:11px;color:#6b6380;text-align:center;line-height:1.15;white-space:nowrap}',
            '.nz-info{margin:30px 0 0 48px;font-size:13px;color:#4a4060;min-height:16px}',
            '.nz-tabelle{overflow-x:auto}.nz-tabelle table{border-collapse:collapse;width:100%;font-size:14px}',
            '.nz-tabelle th{text-align:left;color:#6b6380;font-weight:600;border-bottom:2px solid #e4dff0;padding:6px 8px}.nz-tabelle td{border-bottom:1px solid #f0edf6;padding:6px 8px;vertical-align:top}',
            '.nz-z,.nz-tabelle th.nz-z{text-align:right;white-space:nowrap}',
            '.nz-liste{list-style:none;margin:0;padding:0;font-size:14px;columns:2;column-gap:24px}.nz-liste li{padding:3px 0;break-inside:avoid}.nz-liste span{color:#8a83a0;margin-right:8px;font-variant-numeric:tabular-nums}',
            '.nz-reihe{display:flex;gap:12px;justify-content:center;margin-top:20px;flex-wrap:wrap}',
            '.nz-meldung{min-height:20px;margin-top:10px;text-align:center;font-size:14px;color:#2b8a3e}.nz-meldung.lang{white-space:pre-wrap;text-align:left;color:#2a2238;-webkit-user-select:text;user-select:text}',
            '.nz-knopf{font:inherit;font-size:17px;font-weight:700;border:0;border-radius:999px;padding:12px 22px;background:#5f3dc4;color:#fff;cursor:pointer}.nz-grau{background:#e4dff0;color:#2a2238}.nz-rot{background:#fff0f0;color:#c92a2a}',
            '@media (max-width:700px){.nz-liste{columns:1}.nz-fenster{padding:18px 14px}.nz-zwei{grid-template-columns:1fr}}'
        ].join('\n');
        document.head.appendChild(c);
    }
})();
