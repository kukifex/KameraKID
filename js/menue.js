/* KameraKID - menue.js: the overview of all effects - LIVE tiles that show the child with each effect, a jump bar with
   the groups, a surprise tile, the favourites, the photos and films, and the large view with "save" and "delete". */
(function () {
    'use strict';
    var KK = window.KK, G = KK.gl, F = KK.fx;
    var M = KK.menue = { offen: false };
    var blatt = KK.q('#menue'), inhalt = KK.q('#m-inhalt'), leiste = KK.q('#m-leiste'), gross = KK.q('#gross');
    var gebaut = false, gebautQuer = true, kacheln = [], tw = 200, th = 150, klein = null, zeit = 0, lauf = 0;

    var SVG_X = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

    /* Which tiles are in view? Asked by an observer instead of measuring 212 boxes in every frame. */
    var schau = window.IntersectionObserver ? new IntersectionObserver(function (l) {
        l.forEach(function (e) { var o = e.target.kkKachel; if (o) { o.da = e.isIntersecting; if (!o.da) { ruhe(o); } } });
    }, { root: inhalt, rootMargin: '60px' }) : null;

    function kachel(fx) {
        var k = KK.el('button', 'kachel');
        k.type = 'button'; k.setAttribute('data-id', fx.id); k.setAttribute('aria-label', fx.n);
        var c = document.createElement('canvas'); c.width = tw; c.height = th;
        k.appendChild(c);
        k.appendChild(KK.el('span', 'em', KK.esc(fx.bild)));
        k.appendChild(KK.el('span', 'nm', KK.esc(fx.n)));
        var o = { fx: fx, el: k, c: c.getContext('2d'), da: !schau, dran: 0, b: null, z: {}, neu: true, t: 1 + Math.random(), wann: 0 };
        k.kkKachel = o; kacheln.push(o);
        if (schau) { schau.observe(k); }
        return o;
    }
    function ruhe(o) { if (o.b) { o.b.frei(); o.b = null; } o.z = {}; o.neu = true; }     // out of view: give the memory back
    function platzhalter(o) {                    // until the real picture is there: colour and emoji
        var g = F.gruppe(o.fx.gruppe), c = o.c, v = c.createLinearGradient(0, 0, tw, th);
        v.addColorStop(0, g ? g.farbe : '#555'); v.addColorStop(1, '#22252b');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = v; c.fillRect(0, 0, tw, th);
        KK.deko.emoji(c, o.fx.bild, tw / 2, th / 2, th * 0.5);
    }

    function baue() {
        gebaut = true;
        kacheln.forEach(function (o) { ruhe(o); if (schau) { schau.unobserve(o.el); } });
        var quer = window.innerWidth >= window.innerHeight;
        gebautQuer = quer;
        tw = 200; th = quer ? 150 : 266;
        inhalt.innerHTML = ''; leiste.innerHTML = '';
        kacheln = [];
        var fotos = KK.el('section', 'abschnitt', '<h2 style="--f:#fff"><span>🖼️</span></h2><div class="leiste" id="m-fotos"></div>');
        fotos.id = 'm-foto-abschnitt'; inhalt.appendChild(fotos); springer('🖼️', '#ffffff', fotos, 'Meine Fotos').id = 'm-s-fotos';
        var lieb = KK.el('section', 'abschnitt', '<h2 style="--f:#ffd43b"><span>⭐</span></h2><div class="gitter" id="m-lieblinge"></div>');
        lieb.id = 'm-lieb-abschnitt'; inhalt.appendChild(lieb); springer('⭐', '#ffd43b', lieb, 'Lieblinge');
        F.GRUPPEN.forEach(function (g) {
            var liste = F.liste.filter(function (d) { return d.gruppe === g.id && F.geht(d); });
            if (!liste.length) { return; }
            var s = KK.el('section', 'abschnitt', '<h2 style="--f:' + g.farbe + '"><span>' + g.bild + '</span>' + KK.esc(g.n) + '</h2>');
            var gi = KK.el('div', 'gitter');
            liste.forEach(function (d) { gi.appendChild(kachel(d).el); });
            s.appendChild(gi);
            inhalt.appendChild(s); springer(g.bild, g.farbe, s, g.n);
        });
        inhalt.className = quer ? 'quer' : 'hoch';
    }
    // jump bar: one round button per group
    function springer(bild, farbe, ziel, wort) {
        var b = KK.el('button', 'springer', bild); b.type = 'button'; b.setAttribute('aria-label', wort); b.style.setProperty('--f', farbe);
        b.addEventListener('click', function () {
            KK.ton.spiel('tipp');
            inhalt.scrollTo({ top: ziel.offsetTop - 6, behavior: 'smooth' });
        });
        b.kkZiel = ziel; leiste.appendChild(b);
        return b;
    }
    function markiere() {                         // the bar shows where we are
        var y = inhalt.scrollTop + 90, akt = null, bs = KK.qa('.springer', leiste);
        bs.forEach(function (b) { if (b.kkZiel.offsetHeight && b.kkZiel.offsetTop <= y) { akt = b; } });
        bs.forEach(function (b) { b.classList.toggle('akt', b === akt); });
    }
    inhalt.addEventListener('scroll', function () { if (M.offen) { markiere(); } }, { passive: true });

    function lieblinge() {
        var z = KK.app.zaehler(), box = KK.q('#m-lieblinge');
        kacheln = kacheln.filter(function (o) { if (o.lieb) { ruhe(o); if (schau) { schau.unobserve(o.el); } } return !o.lieb; });
        box.innerHTML = '';
        var w = KK.el('button', 'kachel wundertuete', '<span class="gross-em">🎁</span><span class="nm">Überraschung</span>');
        w.type = 'button'; w.setAttribute('data-tun', 'zufall'); w.style.setProperty('--sv', tw + ' / ' + th);
        box.appendChild(w);
        var top = F.liste.filter(function (d) { return d.id !== 'normal' && z[d.id] && F.geht(d); })
            .sort(function (a, b) { return z[b.id] - z[a.id]; }).slice(0, 10);
        F.reihe().forEach(function (d) { if (top.length < 10 && d.id !== 'normal' && top.indexOf(d) < 0 && F.sofort(d)) { top.push(d); } });      // new here: the shop window
        [F.nach.normal].concat(top).forEach(function (d) { var o = kachel(d); o.lieb = true; box.appendChild(o.el); platzhalter(o); });
    }
    function fotos() {
        var box = KK.q('#m-fotos'), liste = KK.album.liste();
        if (!box) { return; }
        KK.q('#m-foto-abschnitt').style.display = liste.length ? '' : 'none';
        KK.q('#m-s-fotos').style.display = liste.length ? '' : 'none';
        box.innerHTML = '';
        liste.forEach(function (e) {
            var b = KK.el('button', 'foto' + (e.typ ? ' film' : '')); b.type = 'button'; b.setAttribute('data-foto', e.id);
            var i = document.createElement('img'); i.loading = 'lazy'; i.decoding = 'async'; i.src = e.url; i.alt = ''; i.draggable = false;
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

    var erstes = true;
    function fuelle() {
        lieblinge(); fotos();
        var akt = KK.app.fx().id;
        kacheln.forEach(function (o) { if (!o.gemalt) { platzhalter(o); } o.el.classList.toggle('akt', o.fx.id === akt); });
        markiere();
    }
    M.auf = function () {
        if (M.offen) { return; }
        if (!gebaut) { baue(); }
        blatt.hidden = false;
        fuelle();
        if (erstes) { inhalt.scrollTop = 0; erstes = false; }
        M.offen = true; zeit = 0;
        void blatt.offsetWidth; blatt.classList.add('an');
        document.body.classList.add('menue-offen');
        KK.ton.spiel('auf');
    };
    M.zu = function () {
        if (!M.offen) { return; }
        M.offen = false;
        kacheln.forEach(ruhe);
        blatt.classList.remove('an');
        document.body.classList.remove('menue-offen');
        setTimeout(function () { if (!M.offen) { blatt.hidden = true; } }, 260);
        KK.ton.spiel('zu');
    };

    // the detectors take turns while the menu is open: only those a visible tile needs
    M.dran = function (was) {
        var l = ['gesicht', 'hand', 'person'].filter(function (w) { return KK[w].zustand === 'bereit' && kacheln.some(function (o) { return o.da && o.fx.braucht === w; }); });
        return l.length > 0 && l[lauf % l.length] === was;
    };

    /* One frame of the menu: a few of the visible tiles are drawn anew, the one that waited longest first. Effects
       without a memory share one small stage; those with feedback or history get their own while they are in view. */
    M.schritt = function (dt) {
        zeit += dt; lauf++;
        var glc = KK.app.glc, jetzt = performance.now(), sicht = kacheln.filter(function (o) { return o.da; });
        if (!klein) { klein = G.buehne(tw, th); klein.kachel = true; }
        klein.groesse(tw, th);
        sicht.sort(function (a, b) { return a.wann - b.wann; });
        var gemalt = 0, i, ende = performance.now() + 9;
        for (i = 0; i < sicht.length && gemalt < 7 && (gemalt < 2 || performance.now() < ende); i++) {
            var o = sicht[i], fx = o.fx;
            var gs = fx.braucht === 'gesicht' ? G.gesichterZuBuehne(KK.app.roh, klein) : [], hd = fx.braucht === 'hand' ? G.haendeZuBuehne(KK.app.rohH, klein) : [];
            var schritt = o.wann ? Math.min(0.12, (jetzt - o.wann) / 1000) : 1 / 30;
            o.wann = jetzt;
            if ((fx.braucht === 'gesicht' && !gs.length) || (fx.braucht === 'hand' && !hd.length) || (fx.braucht === 'person' && !KK.app.maskeDa)) { continue; }   // keeps the emoji tile
            var b = klein;
            if (fx.rueck || fx.verlauf || fx.halt) { if (!o.b) { o.b = G.buehne(tw, th); o.b.kachel = true; } b = o.b; }
            o.t += schritt;
            if (!b.zeichne(fx, { zeit: o.t, zufall: 0.5, gesichter: gs, haende: hd, tipp: { x: 0.5, y: 0.5, zeit: 999, zahl: 0 } }, 0, 0)) { continue; }
            o.c.setTransform(1, 0, 0, 1, 0, 0);
            o.c.drawImage(glc, 0, glc.height - th, tw, th, 0, 0, tw, th);
            if (fx.deko) {
                o.c.save();
                try { fx.deko(o.c, { t: o.t, dt: schritt, w: tw, h: th, neu: o.neu, z: o.z, zufall: Math.random, g: gs, haende: hd, tipp: { x: tw / 2, y: th / 2, zeit: 999, zahl: 0 } }); } catch (e) { /* tile stays plain */ }
                o.c.restore(); o.neu = false;
            }
            o.gemalt = true; gemalt++;
        }
    };

    // ---------------- clicks ----------------
    inhalt.addEventListener('click', function (e) {
        var k = e.target.closest('.kachel');
        if (k) {
            KK.ton.spiel('wahl');
            var id = k.getAttribute('data-id');
            M.zu();
            if (id) { KK.app.waehle(id); } else { KK.app.zufall(); }
            return;
        }
        var f = e.target.closest('.foto');
        if (f) { zeigeFoto(parseFloat(f.getAttribute('data-foto'))); }
    });
    KK.q('#m-zu').innerHTML = SVG_X;
    KK.q('#m-zu').addEventListener('click', function () { M.zu(); });
    blatt.addEventListener('click', function (e) { if (e.target === blatt) { M.zu(); } });

    // ---------------- large photo or film ----------------
    var aktFoto = null, aktBlob = null, aktUrl = null, bildEl = KK.q('#g-bild'), filmEl = KK.q('#g-film');
    function zeigeFoto(id) {
        KK.album.hol(id).then(function (blob) {
            if (aktUrl) { URL.revokeObjectURL(aktUrl); }
            aktFoto = id; aktBlob = blob; aktUrl = URL.createObjectURL(blob);
            var film = /^video/.test(blob.type);
            bildEl.hidden = film; filmEl.hidden = !film;
            if (film) { bildEl.removeAttribute('src'); filmEl.src = aktUrl; var p = filmEl.play(); if (p && p.catch) { p.catch(function () { /* a tap starts it */ }); } }
            else { filmEl.pause(); filmEl.removeAttribute('src'); bildEl.src = aktUrl; }
            gross.hidden = false; void gross.offsetWidth; gross.classList.add('an');
        }).catch(function (e) { KK.fehl(e, 'Foto zeigen'); });
    }
    function fotoZu() {
        gross.classList.remove('an');
        setTimeout(function () { gross.hidden = true; bildEl.removeAttribute('src'); filmEl.pause(); filmEl.removeAttribute('src'); if (aktUrl) { URL.revokeObjectURL(aktUrl); aktUrl = null; } }, 220);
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
        var name = 'KameraKID-' + d.getFullYear() + zwei(d.getMonth() + 1) + zwei(d.getDate()) + '-' + zwei(d.getHours()) + zwei(d.getMinutes()) + zwei(d.getSeconds()) + (/mp4/.test(aktBlob.type) ? '.mp4' : /webm/.test(aktBlob.type) ? '.webm' : '.jpg');
        var datei = null;
        try { datei = new File([aktBlob], name, { type: aktBlob.type }); } catch (e) { datei = null; }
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
