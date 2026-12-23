/* nutzung.js - usage statistics on this device only (no server, nothing leaves the device).
   The SAME file is used in every web app (LeseBOT, KameraKID, BuddelKING, AutoFUN); the master copy is
   SMD\WebApp-BuddelKING\app\js\nutzung.js - copy changes to the other apps unchanged.

   App side (three calls):
     NUTZUNG.start('BuddelKING', { farbe: '#7048e8', name: function (art, was) { return 'Name'; } });
     NUTZUNG.aktiv('level', 'garten-3', 'Gemüsegarten 3')   // what is on screen now - active time is booked to it
     NUTZUNG.ereignis('level', 'garten-3', 'geschafft')      // something happened (counted per result)
   Parents' view: NUTZUNG.knopf(element) (hold 3 s) - NUTZUNG.ecke('oben-rechts') (hold 4 s in that corner, no element)
   - NUTZUNG.ansicht() - or ?nutzung=1 in the address.
   It asks a times-table question first so that a 6-year-old does not land there by chance.
   NUTZUNG.mal(element) draws the view into an element (LeseBOT's parents' area).

   Counting: every 5 s while the page is visible AND someone touched / clicked / typed in the last 3 minutes
   (an iPad left lying around does not count). A new session starts after 2 minutes without active time. */
(function () {
    var TAKT = 5, LEERLAUF = 180, PAUSE = 120, LOG_MAX = 2000, SITZ_MAX = 1000;
    var app = '', opt = {}, d = null, schluessel = '', aktuell = null, letzteEingabe = Date.now(), letzterAktivTakt = 0;
    var sitzung = null, ungespeichert = 0, uhr = null;

    function heute(t) { var x = new Date(t || Date.now()); return x.getFullYear() + '-' + zw(x.getMonth() + 1) + '-' + zw(x.getDate()); }
    function zw(n) { return n < 10 ? '0' + n : '' + n; }
    function leer() { return { v: 1, app: app, geraet: Math.random().toString(36).slice(2, 10), seit: Date.now(), tage: {}, dinge: {}, log: [], sitzungen: [] }; }
    function laden() {
        try { var t = localStorage.getItem(schluessel); d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
        if (!d || d.v !== 1) { d = leer(); }
    }
    function speichern() { ungespeichert = 0; try { localStorage.setItem(schluessel, JSON.stringify(d)); } catch (e) { } }
    function tag(k) { var t = d.tage[k]; if (!t) { t = d.tage[k] = { sek: 0, starts: 0, std: [] }; } return t; }
    function ding(art, was, name) {
        var k = art + ':' + was, x = d.dinge[k];
        if (!x) { x = d.dinge[k] = { art: art, was: was, name: name || '', n: 0, sek: 0, zuletzt: 0, erg: {} }; }
        if (name) { x.name = name; }
        return x;
    }
    function log(e) { d.log.push(e); if (d.log.length > LOG_MAX) { d.log.splice(0, d.log.length - LOG_MAX); } }
    function sichtbar() { return document.visibilityState !== 'hidden'; }

    function takt() {
        var jetzt = Date.now();
        if (!sichtbar() || jetzt - letzteEingabe > LEERLAUF * 1000) { return; }
        if (!sitzung || jetzt - letzterAktivTakt > PAUSE * 1000) {
            sitzung = [jetzt, 0]; d.sitzungen.push(sitzung);
            if (d.sitzungen.length > SITZ_MAX) { d.sitzungen.splice(0, d.sitzungen.length - SITZ_MAX); }
            tag(heute(jetzt)).starts++;
            log([jetzt, 's', '', '', '']);
        }
        letzterAktivTakt = jetzt;
        sitzung[1] += TAKT;
        var t = tag(heute(jetzt)), h = new Date(jetzt).getHours();
        t.sek += TAKT; t.std[h] = (t.std[h] || 0) + TAKT;
        if (aktuell && d.dinge[aktuell]) { d.dinge[aktuell].sek += TAKT; }
        if (++ungespeichert >= 3) { speichern(); }
    }
    function eingabe() { letzteEingabe = Date.now(); }

    var N = window.NUTZUNG = {
        start: function (name, o) {
            app = name; opt = o || {}; schluessel = 'nutzung-' + name.toLowerCase();
            laden(); d.app = name;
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
            var x = ding(art, was, name || (opt.name ? opt.name(art, was) : ''));
            if (aktuell === art + ':' + was) { return; }
            aktuell = art + ':' + was; x.n++; x.zuletzt = Date.now();
            log([Date.now(), 'a', art, was, '']);
            ungespeichert++;
        },
        ereignis: function (art, was, ergebnis, name) {
            if (!d) { return; }
            var x = ding(art, was, name || (opt.name ? opt.name(art, was) : ''));
            ergebnis = ergebnis || 'mal';
            x.erg[ergebnis] = (x.erg[ergebnis] || 0) + 1; x.zuletzt = Date.now();
            log([Date.now(), 'e', art, was, ergebnis]);
            speichern();
        },
        daten: function () { return d; },
        knopf: function (el, ms) {
            var t = null;
            function los(e) { clearTimeout(t); t = setTimeout(function () { N.ansicht(); }, ms || 3000); }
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
        mal: function (el) { stil(); el.classList.add('nz-inhalt'); if (!el.closest('.nz-fenster')) { el.classList.add('nz-karte'); } malen(el); }
    };

    // ------------------------------------------------------------------ the view
    function min(sek) { var m = Math.round(sek / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + zw(m % 60) + ' min'; }
    function datum(t) { var x = new Date(t); return zw(x.getDate()) + '.' + zw(x.getMonth() + 1) + '.'; }
    function zeit(t) { var x = new Date(t); return datum(t) + ' ' + zw(x.getHours()) + ':' + zw(x.getMinutes()); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    var WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    var ART = { level: 'Level', schirm: 'Bildschirm', teil: 'Figurenteil', spiel: 'Spiel', effekt: 'Effekt', szene: 'Spiel' };

    function malen(el) {
        if (!d) { el.innerHTML = '<p>Keine Daten.</p>'; return; }
        speichern();
        var jetzt = Date.now(), tage = [], i, k, t;
        for (i = 13; i >= 0; i--) { var dt = new Date(jetzt - i * 864e5); k = heute(dt.getTime()); tage.push({ k: k, t: dt, sek: (d.tage[k] || {}).sek || 0, starts: (d.tage[k] || {}).starts || 0 }); }
        var woche = 0; for (i = 7; i < 14; i++) { woche += tage[i].sek; }
        var heuteT = d.tage[heute()] || { sek: 0, starts: 0 };
        var ber = [], std = []; for (i = 0; i < 24; i++) { std[i] = 0; }
        for (i = 0; i < 30; i++) { t = d.tage[heute(jetzt - i * 864e5)]; if (t) { if (t.sek) { ber.push(t.sek); } for (var h = 0; h < 24; h++) { std[h] += t.std[h] || 0; } } }
        var schnitt = ber.length ? ber.reduce(function (a, b) { return a + b; }, 0) / ber.length : 0;
        var sitz = d.sitzungen.filter(function (s) { return s[0] > jetzt - 30 * 864e5 && s[1] >= 30; });
        var sitzLaenge = sitz.length ? sitz.reduce(function (a, s) { return a + s[1]; }, 0) / sitz.length : 0;
        var gesamt = 0; for (k in d.tage) { gesamt += d.tage[k].sek; }
        var farbe = opt.farbe || '#3b6fd8';

        var html = '<h2>📊 Nutzung: ' + esc(app) + '</h2><p class="nz-unter">Nur auf diesem Gerät gezählt, seit ' + datum(d.seit) + new Date(d.seit).getFullYear() +
            ' · zusammen ' + min(gesamt) + '</p>';
        html += '<div class="nz-kacheln">' +
            kachel('Heute', min(heuteT.sek), heuteT.starts + '× gestartet') +
            kachel('Letzte 7 Tage', min(woche), '') +
            kachel('Ø pro Spieltag', min(schnitt), ber.length + ' Spieltage in 30 Tagen') +
            kachel('Ø Sitzung', min(sitzLaenge), sitz.length + ' Sitzungen in 30 Tagen') + '</div>';
        html += '<h3>Minuten pro Tag – letzte 14 Tage</h3>' + balken(tage.map(function (x) {
            return { wert: x.sek / 60, unten: WT[x.t.getDay()] + '<br>' + zw(x.t.getDate()), tipp: WT[x.t.getDay()] + ' ' + datum(x.t.getTime()) + ': ' + min(x.sek) + ', ' + x.starts + '× gestartet' };
        }), farbe, 'min');
        html += '<h3>Tageszeit – letzte 30 Tage</h3>' + balken(std.map(function (s, h) {
            return { wert: s / 60, unten: h % 3 === 0 ? h : '', tipp: zw(h) + ':00–' + zw(h) + ':59 Uhr: ' + min(s) };
        }), farbe, 'min');
        var dinge = Object.keys(d.dinge).map(function (q) { return d.dinge[q]; }).sort(function (a, b) { return b.sek - a.sek || b.n - a.n; });
        html += '<h3>Am meisten genutzt</h3>';
        if (!dinge.length) { html += '<p class="nz-unter">Noch nichts.</p>'; }
        else {
            html += '<div class="nz-tabelle"><table><thead><tr><th>Was</th><th>Art</th><th class="nz-z">geöffnet</th><th class="nz-z">Zeit</th><th>Ergebnisse</th><th>zuletzt</th></tr></thead><tbody>';
            dinge.slice(0, 40).forEach(function (x) {
                var erg = Object.keys(x.erg).map(function (e) { return esc(e) + ' ' + x.erg[e] + '×'; }).join(', ');
                html += '<tr><td>' + esc(x.name || x.was) + '</td><td>' + esc((opt.arten && opt.arten[x.art]) || ART[x.art] || x.art) + '</td><td class="nz-z">' + (x.n || '') + '</td><td class="nz-z">' + (x.sek ? min(x.sek) : '') +
                    '</td><td>' + erg + '</td><td>' + (x.zuletzt ? zeit(x.zuletzt) : '') + '</td></tr>';
            });
            html += '</tbody></table></div>';
        }
        html += '<h3>Zuletzt</h3><ul class="nz-liste">';
        d.log.slice(-30).reverse().forEach(function (e) {
            var x = d.dinge[e[2] + ':' + e[3]], nm = x ? (x.name || x.was) : e[3];
            var text = e[1] === 's' ? 'App geöffnet' : (e[1] === 'a' ? esc(nm) : esc(nm) + ': ' + esc(e[4]));
            html += '<li><span>' + zeit(e[0]) + '</span>' + text + '</li>';
        });
        html += '</ul><div class="nz-reihe"><button type="button" class="nz-knopf" data-export>Als Datei sichern</button><button type="button" class="nz-knopf nz-rot" data-weg>Zähler löschen</button></div>';
        el.innerHTML = html;
        // tap on a bar shows its value (touch has no hover)
        Array.prototype.forEach.call(el.querySelectorAll('.nz-balken'), function (b) {
            var info = b.parentNode.parentNode.querySelector('.nz-info');
            function zeig() { info.textContent = b.getAttribute('data-tipp'); }
            b.addEventListener('pointerenter', zeig); b.addEventListener('click', zeig);
        });
        el.querySelector('[data-export]').addEventListener('click', exportieren);
        var weg = el.querySelector('[data-weg]'), scharf = 0;
        weg.addEventListener('click', function () {
            if (Date.now() - scharf < 4000) { d = leer(); speichern(); malen(el); return; }
            scharf = Date.now(); weg.textContent = 'Wirklich? Nochmal tippen';
            setTimeout(function () { weg.textContent = 'Zähler löschen'; }, 4000);
        });
    }
    function kachel(titel, wert, unter) { return '<div class="nz-kachel"><div class="nz-kt">' + titel + '</div><div class="nz-kw">' + wert + '</div><div class="nz-ku">' + esc(unter) + '</div></div>'; }
    // one-series bar chart: one hue, thin rounded bars, light grid, value on hover / tap
    function balken(werte, farbe, einheit) {
        var max = 0; werte.forEach(function (w) { if (w.wert > max) { max = w.wert; } });
        var oben = max <= 0 ? 10 : Math.ceil(max / 5) * 5, h = 140;
        var s = '<div class="nz-diagramm" role="img" aria-label="Balkendiagramm in ' + einheit + '"><div class="nz-achse"><span>' + oben + ' ' + einheit + '</span><span>' + Math.round(oben / 2) + '</span><span>0</span></div><div class="nz-flaeche" style="height:' + h + 'px">';
        werte.forEach(function (w) {
            var p = Math.max(w.wert > 0 ? 2 : 0, w.wert / oben * 100);
            s += '<div class="nz-spalte"><div class="nz-balken" data-tipp="' + esc(w.tipp) + '" title="' + esc(w.tipp) + '" style="height:' + p + '%;background:' + farbe + '"></div><div class="nz-unten">' + w.unten + '</div></div>';
        });
        return s + '</div></div><div class="nz-info">Balken antippen für Werte</div>';
    }
    function exportieren() {
        var name = app.toLowerCase() + '-nutzung-' + heute() + '.json', text = JSON.stringify(d, null, 1);
        try {
            var datei = new File([text], name, { type: 'application/json' });
            if (navigator.canShare && navigator.canShare({ files: [datei] })) { navigator.share({ files: [datei], title: name }).catch(function () { }); return; }
        } catch (e) { }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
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
            '.nz-gross{width:900px}',
            '.nz-inhalt{font-weight:400;color:#2a2238;text-align:left;font-family:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif}.nz-karte{background:#fff;border-radius:18px;padding:16px 18px}',
            '.nz-x{position:absolute;top:10px;right:12px;width:44px;height:44px;border-radius:50%;border:0;background:#eeeaf5;font-size:20px;cursor:pointer;color:#2a2238}',
            '.nz-inhalt h2,.nz-fenster h2{margin:0 0 4px;font-size:24px}.nz-inhalt h3{margin:22px 0 8px;font-size:16px;color:#4a4060}',
            '.nz-unter{margin:0;color:#6b6380;font-size:14px}',
            '.nz-kacheln{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:14px}',
            '.nz-kachel{background:#f6f3fb;border-radius:14px;padding:10px 14px}.nz-kt{font-size:13px;color:#6b6380}.nz-kw{font-size:24px;font-weight:700;margin:2px 0}.nz-ku{font-size:12px;color:#6b6380;min-height:14px}',
            '.nz-diagramm{display:flex;gap:8px;align-items:flex-start}',
            '.nz-achse{display:flex;flex-direction:column;justify-content:space-between;height:140px;font-size:11px;color:#8a83a0;text-align:right;min-width:44px}',
            '.nz-flaeche{flex:1;display:flex;align-items:flex-end;gap:2px;border-bottom:1px solid #d9d4e4;background:linear-gradient(#ece8f3 1px,transparent 1px) 0 0/100% 50%}',
            '.nz-spalte{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative}',
            '.nz-balken{width:62%;max-width:26px;min-width:4px;border-radius:4px 4px 0 0;cursor:pointer}.nz-balken:hover{filter:brightness(1.15)}',
            '.nz-unten{position:absolute;top:100%;margin-top:3px;font-size:11px;color:#6b6380;text-align:center;line-height:1.15;white-space:nowrap}',
            '.nz-info{margin:30px 0 0 52px;font-size:13px;color:#4a4060;min-height:16px}',
            '.nz-tabelle{overflow-x:auto}.nz-tabelle table{border-collapse:collapse;width:100%;font-size:14px}',
            '.nz-tabelle th{text-align:left;color:#6b6380;font-weight:600;border-bottom:2px solid #e4dff0;padding:6px 8px}.nz-tabelle td{border-bottom:1px solid #f0edf6;padding:6px 8px;vertical-align:top}',
            '.nz-z{text-align:right;white-space:nowrap}',
            '.nz-liste{list-style:none;margin:0;padding:0;font-size:14px;columns:2;column-gap:24px}.nz-liste li{padding:3px 0;break-inside:avoid}.nz-liste span{color:#8a83a0;margin-right:8px;font-variant-numeric:tabular-nums}',
            '.nz-reihe{display:flex;gap:12px;justify-content:center;margin-top:20px;flex-wrap:wrap}',
            '.nz-knopf{font:inherit;font-size:17px;font-weight:700;border:0;border-radius:999px;padding:12px 22px;background:#5f3dc4;color:#fff;cursor:pointer}.nz-grau{background:#e4dff0;color:#2a2238}.nz-rot{background:#fff0f0;color:#c92a2a}',
            '@media (max-width:640px){.nz-liste{columns:1}.nz-fenster{padding:18px 14px}}'
        ].join('\n');
        document.head.appendChild(c);
    }
})();
