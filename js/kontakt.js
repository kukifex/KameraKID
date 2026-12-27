/* KameraKID - kontakt.js: the contact sheet. Renders effects on the drawn test scene so they can be looked
   at without a camera (tools\Shot.ps1 takes the picture). Not part of the app the child uses.

   kontakt.html?gruppe=zerr          all effects of one group, large tiles
   kontakt.html?fx=strudel           one effect: three moments, after a tap, portrait, small
   kontakt.html?alle=1               every effect, small tiles, plus the list of look-alikes
   kontakt.html?voll=a,b,c           these effects computed at iPad size (1280 x 960), shown smaller: many effects are finer
                                     on the big screen than on a tile - judge "is the person recognisable" here
   kontakt.html?beispiele=zerr,wo    the example pictures of the menu, one sheet per group (tools\Build-Beispiele.ps1 stores them)
   further: &t=2.4 (moment in seconds)  &sp=5 (columns)  &hoch=1 (portrait tiles)  &tipp=1 (with a tap) */
(KK.testfoto ? KK.testfoto.bereit : { then: function (f) { f(); } }).then(function () {
    'use strict';
    var KK = window.KK, G = KK.gl, T = KK.testbild, F = KK.fx;
    var glc = document.createElement('canvas');
    glc.width = 1280; glc.height = 960;
    if (!G.init(glc)) { KK.q('#kopf').textContent = 'WebGL geht hier nicht.'; return; }
    var dk = document.createElement('canvas'), dc = dk.getContext('2d');
    var buehne = G.buehne(4, 4);
    var SZENE0 = 1.0;                               // the scene clock starts here so that things are in motion

    /* Renders fx as it looks after "bis" seconds. opt.tipp = { x, y, bei } taps once at second "bei" (uv, y up). */
    function rechne(fx, w, h, bis, opt) {
        opt = opt || {};
        var zeitlich = fx.rueck || fx.verlauf || fx.halt || fx.deko || opt.tipp;
        var takt = 1 / 15, n = zeitlich ? Math.max(1, Math.round(bis / takt)) : 1, i;
        buehne.groesse(w, h); buehne.start(); G.pegelNeu(); G.maskeNeu();
        dk.width = w; dk.height = h;
        var z = {}, zuf = KK.zufall(4711), tipp = { x: 0.5, y: 0.5, zeit: 999, zahl: 0 }, ok = true;
        if (KK.testfoto) { for (i = 6; i > 0; i--) { G.quelle(T.male(SZENE0 + (zeitlich ? 0 : bis) - i / 30), T.B, T.H, false); } }
        for (i = 0; i < n; i++) {
            var t = zeitlich ? (i + 1) * takt : bis;
            if (n === 1) { t = bis; }
            G.quelle(T.male(SZENE0 + t), T.B, T.H, false);
            G.maske(T.maske(SZENE0 + t));
            var g = G.gesichterZuBuehne(T.gesichter(SZENE0 + t), buehne), hd = G.haendeZuBuehne(T.haende(SZENE0 + t), buehne);
            if (opt.tipp) {
                if (t >= opt.tipp.bei && tipp.zahl === 0) { tipp = { x: opt.tipp.x, y: opt.tipp.y, zeit: 0, zahl: 1, t0: t }; }
                if (tipp.zahl) { tipp.zeit = t - tipp.t0; }
            }
            ok = buehne.zeichne(fx, { zeit: t, tipp: tipp, gesichter: g, haende: hd, zufall: 0.37 }, 0, 0) && ok;
            if (fx.deko) {
                dc.setTransform(1, 0, 0, 1, 0, 0); dc.clearRect(0, 0, w, h);
                try {
                    fx.deko(dc, { t: t, dt: takt, w: w, h: h, neu: i === 0, z: z, zufall: zuf, g: g, haende: hd,
                        tipp: { x: tipp.x * w, y: (1 - tipp.y) * h, zeit: tipp.zeit, zahl: tipp.zahl } });
                } catch (e) { fx.kaputt = 'deko: ' + e.message; ok = false; }
            }
        }
        var aus = document.createElement('canvas'); aus.width = w; aus.height = h;
        var c = aus.getContext('2d');
        c.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
        if (fx.deko) { c.drawImage(dk, 0, 0); }
        aus.ok = ok;
        return aus;
    }
    // 32 x 24 fingerprint of a picture
    var fc = document.createElement('canvas'); fc.width = 32; fc.height = 24;
    var fcc = fc.getContext('2d', { willReadFrequently: true });
    // face effects change little of the whole picture: their fingerprint is taken from the head region only
    function abdruck(cv, kopf) {
        if (kopf) { fcc.drawImage(cv, cv.width * 0.22, 0, cv.width * 0.56, cv.height * 0.82, 0, 0, 32, 24); } else { fcc.drawImage(cv, 0, 0, 32, 24); }
        return new Uint8ClampedArray(fcc.getImageData(0, 0, 32, 24).data);
    }
    function abstand(a, b) { var s = 0, i; for (i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); } return s / (a.length / 4 * 3); }
    function helligkeit(a) { var s = 0, i; for (i = 0; i < a.length; i += 4) { s += a[i] + a[i + 1] + a[i + 2]; } return s / (a.length / 4 * 3); }

    function marken(fx) {
        return (fx.rueck ? 'R' : '') + (fx.verlauf ? 'V' : '') + (fx.halt ? 'H' : '') + (fx.deko ? 'D' : '') + (fx.extra ? 'X' : '') +
            (fx.braucht === 'gesicht' ? 'G' : '') + (fx.braucht === 'hand' ? 'M' : '') + (fx.braucht === 'person' ? 'P' : '') + (fx.fein ? '½' : '');
    }
    function kachel(cv, titel, klasse, zusatz) {
        var k = KK.el('div', 'kachel' + (klasse ? ' ' + klasse : ''));
        k.appendChild(cv);
        k.appendChild(KK.el('div', 'u', titel + (zusatz ? '<br>' + KK.esc(zusatz) : '')));
        k.style.width = cv.width + 'px';
        KK.q('#bogen').appendChild(k);
        return k;
    }

    var bis = parseFloat(KK.param('t', '2.4')), hoch = !!KK.param('hoch');
    var einzel = KK.param('fx'), gruppe = KK.param('gruppe'), alle = !!KK.param('alle');
    var kopf = KK.q('#kopf'), liste = KK.q('#liste');
    var normal = F.nach.normal;

    if (KK.param('liste')) {                        // the register as text, for the catalogue in the concept
        kopf.innerHTML = '<b>' + (F.liste.length - 1) + '</b> Effekte im Register';
        KK.bericht({ art: 'liste', fertig: true, zeilen: F.liste.map(function (d) { return [d.gruppe, d.id, d.n, d.bild, marken(d)].join('|'); }) });
        return;
    }
    if (einzel) {
        var fx = F.nach[einzel];
        if (!fx) { kopf.innerHTML = 'Effekt <b>' + KK.esc(einzel) + '</b> gibt es nicht.'; return; }
        kopf.innerHTML = '<b>' + KK.esc(fx.bild + ' ' + fx.n) + '</b> (' + fx.id + ', Gruppe ' + fx.gruppe + ') ' + marken(fx);
        var tp = { x: 0.3, y: 0.62, bei: 1.6 };
        [[0.6, null, 'nach 0,6 s'], [2.4, null, 'nach 2,4 s'], [4.6, null, 'nach 4,6 s'], [2.4, tp, 'Tipp links oben bei 1,6 s, Bild bei 2,4 s']].forEach(function (v) {
            var cv = rechne(fx, 600, 450, v[0], { tipp: v[1] });
            kachel(cv, v[2], fx.kaputt ? 'rot' : '', fx.kaputt);
        });
        kachel(rechne(fx, 338, 450, 2.4), 'Hochformat');
        kachel(rechne(fx, 600, 338, 2.4), 'Breitbild 16:9');
        kachel(rechne(fx, 200, 150, 2.4), 'Menü-Kachel');
        kachel(rechne(normal, 200, 150, 2.4), 'Original');
        return;
    }

    /* The pictures of the menu. Close-up of the drawn child, computed twice as large as shown. Most effects look best after
       2.4 s, faces and hands after 3.6 s; others may have their own moment (t), a tap (x, y, bei) - whatever shows best what the effect does. */
    if (KK.param('beispiele')) {
        T = nah(T, 1.25, 320, 250);
        var BL = 320, HL = 240, SP = 4, gruppen = KK.param('beispiele').split(','), bericht = {}, kaputt = [];
        var MOMENT = KK.BEISPIEL_MOMENTE || {};
        kopf.innerHTML = 'Beispielbilder';
        (function weiter() {
            var g = gruppen.shift();
            if (!g) { KK.bericht({ art: 'beispiele', fertig: true, gruppen: bericht, rot: kaputt, fehler: KK.fehler }); return; }
            var l = F.liste.filter(function (d) { return d.gruppe === g || (g === 'zerr' && d.id === 'normal'); });
            l.sort(function (a, b) { return (a.id === 'normal') - (b.id === 'normal'); });
            var bl = document.createElement('canvas'); bl.width = BL * SP; bl.height = HL * Math.ceil(l.length / SP);
            var bc = bl.getContext('2d'); bc.imageSmoothingQuality = 'high';
            l.forEach(function (fx, i) {
                var m = MOMENT[fx.id] || {}, cv = rechne(fx, 640, 480, m.t || (fx.braucht === 'gesicht' || fx.braucht === 'hand' ? 3.6 : 2.4), { tipp: m.bei ? { x: m.x || 0.5, y: m.y || 0.5, bei: m.bei } : null });
                if (fx.kaputt) { kaputt.push(fx.id + ': ' + fx.kaputt); }
                bc.drawImage(cv, i % SP * BL, Math.floor(i / SP) * HL, BL, HL);
            });
            KK.q('#bogen').appendChild(bl);
            bericht[g] = l.map(function (d) { return d.id; });
            bl.toBlob(function (b) {
                fetch('/_ablage/' + g + '.webp', { method: 'POST', body: b }).then(weiter, weiter);
            }, 'image/webp', 0.8);
        })();
        return;
    }
    // the same scene, seen through a longer lens: f times nearer, (mx, my) becomes the middle
    function nah(alt, f, mx, my) {
        var N = {}, k; for (k in alt) { N[k] = alt[k]; }
        var b = alt.B, h = alt.H, w = b / f, hh = h / f, x0 = mx - w / 2, y0 = my - hh / 2;
        function blick() { var c = document.createElement('canvas'); c.width = b; c.height = h; var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return function (q) { var s = q.width / b; g.drawImage(q, x0 * s, y0 * s, w * s, hh * s, 0, 0, b, h); return c; }; }
        function p(q) { return { x: (q.x * b - x0) / w, y: (q.y * h - y0) / hh }; }
        var bild = blick(), maske = blick();
        N.male = function (t) { return bild(alt.male(t)); };
        N.maske = function (t) { return maske(alt.maske(t)); };
        N.gesichter = function (t) { return alt.gesichter(t).map(function (g) { var o = {}, n; for (n in g) { o[n] = g[n] && typeof g[n] === 'object' ? p(g[n]) : g[n]; } return o; }); };
        N.haende = function (t) { return alt.haende(t).map(function (g) { return { rechts: g.rechts, p: g.p.map(p) }; }); };
        return N;
    }

    if (KK.param('voll')) {
        var ids = KK.param('voll').split(',').map(function (i) { return F.nach[i]; }).filter(Boolean), vsp = parseInt(KK.param('sp', '4'), 10), vb = Math.floor((window.innerWidth - 16 - (vsp - 1) * 6) / vsp);
        kopf.innerHTML = '<b>' + ids.length + '</b> Effekte in 1280 x 960';
        ids.forEach(function (fx) {
            var g = rechne(fx, 1280, 960, bis, { tipp: KK.param('tipp') ? { x: 0.62, y: 0.55, bei: bis - 0.8 } : null }), k = document.createElement('canvas'); k.width = vb; k.height = Math.round(vb * 0.75);
            var kc = k.getContext('2d'); kc.imageSmoothingQuality = 'high'; kc.drawImage(g, 0, 0, k.width, k.height);
            kachel(k, KK.esc(fx.bild + ' ' + fx.n) + ' <small>' + fx.id + '</small>', fx.kaputt ? 'rot' : '', fx.kaputt);
        });
        KK.bericht({ art: 'voll', fertig: true, rot: ids.filter(function (f) { return f.kaputt; }).map(function (f) { return f.id + ': ' + f.kaputt; }), fehler: KK.fehler });
        return;
    }
    var wahl = F.liste.filter(function (d) { return alle || d.gruppe === gruppe; });
    if (!wahl.length) {
        kopf.innerHTML = 'kontakt.html?gruppe=<b>' + F.GRUPPEN.map(function (g) { return g.id; }).join('</b> | <b>') + '</b> &nbsp; oder ?fx=&lt;id&gt; &nbsp; oder ?alle=1';
        return;
    }
    var sp = parseInt(KK.param('sp', alle ? '10' : '5'), 10);
    var breite = Math.floor((window.innerWidth - 16 - (sp - 1) * 6) / sp);
    var w = Math.min(breite, 480), h = hoch ? Math.round(w * 4 / 3) : Math.round(w * 3 / 4);
    var tipp = KK.param('tipp') ? { x: 0.3, y: 0.62, bei: Math.max(0.2, bis - 0.8) } : null;
    var bisG = KK.param('t') ? bis : 3.6;          // faces are judged at a moment when the test face has its mouth open
    var grund = abdruck(rechne(normal, w, h, bis)), grundG = abdruck(rechne(normal, w, h, bisG), true), drucke = [], rot = 0, gelb = 0;
    wahl.forEach(function (fx) {
        var ges = fx.braucht === 'gesicht';
        var cv = rechne(fx, w, h, ges ? bisG : bis, { tipp: tipp });
        var a = abdruck(cv, ges), klasse = '', zusatz = '';
        var nr = F.liste.indexOf(fx);
        if (fx.kaputt) { klasse = 'rot'; zusatz = fx.kaputt; rot++; }
        else if (fx.id !== 'normal') {
            if (helligkeit(a) < 6) { klasse = 'gelb'; zusatz = 'fast schwarz'; gelb++; }
            else if (abstand(a, ges ? grundG : grund) < 4) { klasse = 'gelb'; zusatz = 'kaum Unterschied zum Original'; gelb++; }
        }
        drucke.push({ fx: fx, a: a, ges: ges });
        kachel(cv, nr + ' ' + KK.esc(fx.bild + ' ' + fx.n) + ' <small>' + fx.id + ' ' + marken(fx) + '</small>', klasse, zusatz);
    });
    var titel = alle ? 'alle Effekte' : 'Gruppe ' + gruppe;
    kopf.innerHTML = '<b>' + titel + '</b>: ' + wahl.length + ' Effekte, Bild nach ' + bis + ' s' + (tipp ? ', mit Tipp' : '') +
        ' &nbsp; rot (Fehler): ' + rot + ' &nbsp; gelb (schwach): ' + gelb + ' &nbsp; gesamt im Register: ' + (F.liste.length - 1);

    // look-alikes: pairs whose pictures are almost the same
    var paare = [], i, j, grenze = parseFloat(KK.param('gleich', '7'));
    for (i = 0; i < drucke.length; i++) {
        for (j = i + 1; j < drucke.length; j++) {
            if (drucke[i].ges !== drucke[j].ges) { continue; }
            var d = abstand(drucke[i].a, drucke[j].a);
            if (d < grenze && drucke[i].fx.id !== 'normal' && drucke[j].fx.id !== 'normal') { paare.push([d, drucke[i].fx, drucke[j].fx]); }
        }
    }
    paare.sort(function (a, b) { return a[0] - b[0]; });
    liste.textContent = paare.length ? 'Sehen sich zu ähnlich (Abstand < ' + grenze + '):\n' + paare.slice(0, 60).map(function (p) {
        return '  ' + p[0].toFixed(1) + '  ' + p[1].id + ' (' + p[1].gruppe + ')  ~  ' + p[2].id + ' (' + p[2].gruppe + ')';
    }).join('\n') : '';
    document.title = 'fertig';
    KK.bericht({
        art: 'effekte', fertig: true, gezeigt: wahl.length, register: F.liste.length - 1,
        gruppen: F.GRUPPEN.map(function (g) { return g.id + '=' + F.liste.filter(function (d) { return d.gruppe === g.id; }).length; }).join(' '),
        rot: wahl.filter(function (d) { return d.kaputt; }).map(function (d) { return d.id + ': ' + d.kaputt; }),
        gelb: KK.qa('.kachel.gelb .u').map(function (e) { return e.textContent; }),
        aehnlich: paare.slice(0, 80).map(function (p) { return p[0].toFixed(1) + ' ' + p[1].id + ' ~ ' + p[2].id; }),
        fehler: KK.fehler
    });
});
