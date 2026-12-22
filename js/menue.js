/* KameraKID - menue.js: the overview of all effects (tiles that show the live picture with the effect),
   the child's photos on top, the favourites, and the large photo view with "save" and "delete". */
(function () {
    'use strict';
    var KK = window.KK, G = KK.gl, F = KK.fx;
    var M = KK.menue = { offen: false };
    var blatt = KK.q('#menue'), inhalt = KK.q('#m-inhalt'), gross = KK.q('#gross');
    var gebaut = false, kacheln = [], schlange = [], tw = 240, th = 180;

    var SVG_X = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

    function kachel(fx) {
        var k = KK.el('button', 'kachel');
        k.type = 'button'; k.setAttribute('data-id', fx.id); k.setAttribute('aria-label', fx.n);
        var c = document.createElement('canvas'); c.width = tw; c.height = th;
        k.appendChild(c);
        k.appendChild(KK.el('span', 'em', KK.esc(fx.bild)));
        k.appendChild(KK.el('span', 'nm', KK.esc(fx.n)));
        var o = { fx: fx, el: k, cv: c, c: c.getContext('2d'), fertig: false };
        kacheln.push(o);
        return o;
    }
    function platzhalter(o) {                    // until the real picture is there: colour and emoji
        var g = F.gruppe(o.fx.gruppe), c = o.c, v = c.createLinearGradient(0, 0, tw, th);
        v.addColorStop(0, g ? g.farbe : '#555'); v.addColorStop(1, '#22252b');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = v; c.fillRect(0, 0, tw, th);
        KK.deko.emoji(c, o.fx.bild, tw / 2, th / 2, th * 0.5);
    }

    var gebautQuer = true;
    function baue() {
        gebaut = true;
        var quer = window.innerWidth >= window.innerHeight;
        gebautQuer = quer;
        tw = 240; th = quer ? 180 : 320;
        inhalt.innerHTML = '';
        kacheln = [];
        // photos
        var fotos = KK.el('section', 'abschnitt', '<h2 style="--f:#fff"><span>🖼️</span></h2><div class="leiste" id="m-fotos"></div>');
        fotos.id = 'm-foto-abschnitt';
        inhalt.appendChild(fotos);
        // favourites
        var lieb = KK.el('section', 'abschnitt', '<h2 style="--f:#ffd43b"><span>⭐</span></h2><div class="gitter" id="m-lieblinge"></div>');
        lieb.id = 'm-lieb-abschnitt';
        inhalt.appendChild(lieb);
        // groups
        F.GRUPPEN.forEach(function (g) {
            var liste = F.liste.filter(function (d) { return d.gruppe === g.id && F.geht(d); });
            if (!liste.length) { return; }
            var s = KK.el('section', 'abschnitt', '<h2 style="--f:' + g.farbe + '"><span>' + g.bild + '</span>' + KK.esc(g.n) + '</h2>');
            var gi = KK.el('div', 'gitter');
            liste.forEach(function (d) { gi.appendChild(kachel(d).el); });
            s.appendChild(gi);
            inhalt.appendChild(s);
        });
        inhalt.className = quer ? 'quer' : 'hoch';
    }
    function lieblinge() {
        var z = KK.app.zaehler(), box = KK.q('#m-lieblinge');
        kacheln = kacheln.filter(function (o) { return !o.lieb; });
        box.innerHTML = '';
        var top = F.liste.filter(function (d) { return d.id !== 'normal' && z[d.id] && F.geht(d); })
            .sort(function (a, b) { return z[b.id] - z[a.id]; }).slice(0, 7);
        [F.nach.normal].concat(top).forEach(function (d) { var o = kachel(d); o.lieb = true; box.appendChild(o.el); });
    }
    function fotos() {
        var box = KK.q('#m-fotos'), liste = KK.album.liste();
        if (!box) { return; }
        KK.q('#m-foto-abschnitt').style.display = liste.length ? '' : 'none';
        box.innerHTML = '';
        liste.slice(0, 60).forEach(function (e) {
            var b = KK.el('button', 'foto'); b.type = 'button'; b.setAttribute('data-foto', e.id);
            var i = document.createElement('img'); i.src = e.url; i.alt = ''; i.draggable = false;
            b.appendChild(i); box.appendChild(b);
        });
    }
    KK.an('album', function () { if (gebaut) { fotos(); } });
    // turning the device: the tiles change their shape, so the sheet is built again (it stays open)
    KK.an('groesse', function () {
        var quer = window.innerWidth >= window.innerHeight;
        if (!gebaut || quer === gebautQuer) { return; }
        gebaut = false;
        if (M.offen) { baue(); fuelle(); }
    });

    function fuelle() {
        lieblinge(); fotos();
        var akt = KK.app.fx().id;
        kacheln.forEach(function (o) {
            o.fertig = false; platzhalter(o);
            o.el.classList.toggle('akt', o.fx.id === akt);
        });
        schlange = kacheln.filter(function (o) { return o.lieb; }).concat(kacheln.filter(function (o) { return !o.lieb; }));
    }
    M.auf = function () {
        if (M.offen) { return; }
        if (!gebaut) { baue(); }
        fuelle();
        M.offen = true;
        blatt.hidden = false; void blatt.offsetWidth; blatt.classList.add('an');
        document.body.classList.add('menue-offen');
        KK.ton.spiel('auf');
    };
    M.zu = function () {
        if (!M.offen) { return; }
        M.offen = false; schlange = [];
        blatt.classList.remove('an');
        document.body.classList.remove('menue-offen');
        setTimeout(function () { if (!M.offen) { blatt.hidden = true; } }, 260);
        KK.ton.spiel('zu');
    };

    /* Called by the frame loop before the live picture is drawn: renders a few tiles into the corner of the
       picture canvas and copies them out. The live picture is drawn over it in the same frame. */
    M.schritt = function () {
        if (!M.offen || !schlange.length) { return; }
        var klein = KK.app.klein, glc = KK.app.glc, hoehe = window.innerHeight, n = 0, i, j;
        if (glc.width < tw || glc.height < th) { return; }
        klein.groesse(tw, th);
        var g = G.gesichterZuBuehne(KK.app.roh, klein);
        // tiles on screen first
        var jetzt = [];
        for (i = 0; i < schlange.length && jetzt.length < 3; i++) {
            var r = schlange[i].el.getBoundingClientRect();
            if (r.bottom > 0 && r.top < hoehe && r.width) { jetzt.push(schlange[i]); }
        }
        for (i = 0; i < schlange.length && jetzt.length < 2; i++) { if (jetzt.indexOf(schlange[i]) < 0) { jetzt.push(schlange[i]); } }
        for (j = 0; j < jetzt.length; j++) {
            var o = jetzt[j], fx = o.fx;
            schlange.splice(schlange.indexOf(o), 1);
            if ((fx.braucht === 'gesicht' && !g.length) || (fx.braucht === 'person' && !KK.app.maskeDa)) { continue; }   // keeps the emoji tile
            klein.start();
            if (!klein.zeichne(fx, { zeit: 2.0, zufall: 0.5, gesichter: g, tipp: { x: 0.5, y: 0.5, zeit: 999, zahl: 0 } }, 0, 0)) { continue; }
            o.c.setTransform(1, 0, 0, 1, 0, 0);
            o.c.drawImage(glc, 0, glc.height - th, tw, th, 0, 0, tw, th);
            if (fx.deko) {
                o.c.save();
                try { fx.deko(o.c, { t: 2.0, dt: 1 / 30, w: tw, h: th, neu: true, z: {}, zufall: KK.zufall(7), g: g, tipp: { x: tw / 2, y: th / 2, zeit: 999, zahl: 0 } }); } catch (e) { /* tile stays plain */ }
                o.c.restore();
            }
            o.fertig = true; n++;
        }
    };

    // ---------------- clicks ----------------
    inhalt.addEventListener('click', function (e) {
        var k = e.target.closest ? e.target.closest('.kachel') : null;
        if (k) {
            var id = k.getAttribute('data-id');
            KK.ton.spiel('wahl');
            M.zu();
            KK.app.waehle(id);
            return;
        }
        var f = e.target.closest ? e.target.closest('.foto') : null;
        if (f) { zeigeFoto(parseFloat(f.getAttribute('data-foto'))); }
    });
    KK.q('#m-zu').innerHTML = SVG_X;
    KK.q('#m-zu').addEventListener('click', function () { M.zu(); });
    blatt.addEventListener('click', function (e) { if (e.target === blatt) { M.zu(); } });

    // ---------------- large photo ----------------
    var aktFoto = null, aktBlob = null, aktUrl = null, bildEl = KK.q('#g-bild');
    function zeigeFoto(id) {
        KK.album.hol(id).then(function (blob) {
            if (aktUrl) { URL.revokeObjectURL(aktUrl); }
            aktFoto = id; aktBlob = blob; aktUrl = URL.createObjectURL(blob);
            bildEl.src = aktUrl;
            gross.hidden = false; void gross.offsetWidth; gross.classList.add('an');
        }).catch(function (e) { KK.fehl(e, 'Foto zeigen'); });
    }
    function fotoZu() {
        gross.classList.remove('an');
        setTimeout(function () { gross.hidden = true; bildEl.removeAttribute('src'); if (aktUrl) { URL.revokeObjectURL(aktUrl); aktUrl = null; } }, 220);
        aktFoto = null; aktBlob = null;
    }
    function blaettere(richtung) {
        var l = KK.album.liste(), i;
        for (i = 0; i < l.length; i++) { if (l[i].id === aktFoto) { break; } }
        var z = l[i + richtung];
        if (z) { zeigeFoto(z.id); }
    }
    KK.q('#g-zu').addEventListener('click', fotoZu);
    KK.q('#g-vor').addEventListener('click', function () { blaettere(-1); });
    KK.q('#g-nach').addEventListener('click', function () { blaettere(1); });
    gross.addEventListener('click', function (e) { if (e.target === gross) { fotoZu(); } });

    // save: the system's share sheet ("Bild sichern" puts it into the Photos app). Needs this very tap.
    KK.q('#g-sichern').addEventListener('click', function () {
        if (!aktBlob) { return; }
        var d = new Date(), zwei = function (n) { return (n < 10 ? '0' : '') + n; };
        var name = 'KameraKID-' + d.getFullYear() + zwei(d.getMonth() + 1) + zwei(d.getDate()) + '-' + zwei(d.getHours()) + zwei(d.getMinutes()) + zwei(d.getSeconds()) + '.jpg';
        var datei = null;
        try { datei = new File([aktBlob], name, { type: 'image/jpeg' }); } catch (e) { datei = null; }
        if (datei && navigator.canShare && navigator.canShare({ files: [datei] })) {
            navigator.share({ files: [datei] }).catch(function () { /* closed without saving */ });
            return;
        }
        var a = document.createElement('a');           // computers and old devices: a download; on the iPad a long press on the picture saves it too
        a.href = aktUrl; a.download = name;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });

    // delete: hold for one second
    var wegKnopf = KK.q('#g-weg'), wegUhr = null;
    function wegStart(e) {
        e.preventDefault();
        if (wegUhr || !aktFoto) { return; }
        wegKnopf.classList.add('haelt');
        wegUhr = setTimeout(function () {
            wegUhr = null; wegKnopf.classList.remove('haelt');
            var id = aktFoto, l = KK.album.liste(), i, nachbar = null;
            for (i = 0; i < l.length; i++) { if (l[i].id === id) { nachbar = l[i + 1] || l[i - 1] || null; break; } }
            KK.ton.spiel('weg');
            KK.album.weg(id).then(function () { if (nachbar) { zeigeFoto(nachbar.id); } else { fotoZu(); } });
        }, 1000);
    }
    function wegStopp() { if (wegUhr) { clearTimeout(wegUhr); wegUhr = null; } wegKnopf.classList.remove('haelt'); }
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (n) { wegKnopf.addEventListener(n, wegStart, { passive: false }); });
    ['pointerup', 'pointerleave', 'pointercancel', 'touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach(function (n) { wegKnopf.addEventListener(n, wegStopp); });
    wegKnopf.addEventListener('contextmenu', function (e) { e.preventDefault(); });
})();
