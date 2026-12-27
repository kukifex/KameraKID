/* KameraKID - menue.js: the overview of all effects - one ready-made example picture per effect (nothing is computed here), a
   jump bar with the groups, a surprise tile, the favourites, the photos and films, and the large view with "save" and "delete".

   Until 2.1.4 the tiles were live. Every tile had to compile and compute its own effect: long waits and stutter on the iPad
   (2026-12-27). The pictures come from tools\Build-Beispiele.ps1: one sheet per group (img/beispiele/<gruppe>.webp) and
   js/beispiele.js, which says where each effect sits. The sheet is built once, kept, and only moved in and out. */
(function () {
    'use strict';
    var KK = window.KK, F = KK.fx, BSP = KK.BEISPIELE || { sp: 4, gruppen: {} };
    var M = KK.menue = { offen: false };
    var blatt = KK.q('#menue'), inhalt = KK.q('#m-inhalt'), leiste = KK.q('#m-leiste'), gross = KK.q('#gross');
    var gebaut = false, liebStand = '', fotoStand = null, aktKacheln = [], ort = {};

    var SVG_X = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

    // effect id -> where its picture is
    Object.keys(BSP.gruppen).forEach(function (g) {
        var ids = BSP.gruppen[g], ze = Math.ceil(ids.length / BSP.sp);
        ids.forEach(function (id, i) { ort[id] = { g: g, x: (i % BSP.sp) / (BSP.sp - 1) * 100, y: ze > 1 ? Math.floor(i / BSP.sp) / (ze - 1) * 100 : 0, ze: ze }; });
    });
    function blattUrl(g) { return 'img/beispiele/' + g + '.webp?' + BSP.stand; }
    M.hatBild = function (id) { return !!ort[id]; };                // tests

    function kachel(fx) {
        var k = KK.el('button', 'kachel'), o = ort[fx.id], g = F.gruppe(fx.gruppe);
        k.type = 'button'; k.setAttribute('data-id', fx.id); k.setAttribute('aria-label', fx.n);
        k.style.backgroundColor = g ? g.farbe : '#555';              // until the picture is there
        k.innerHTML = '<i' + (o ? ' style="background-image:url(' + blattUrl(o.g) + ');background-size:' + BSP.sp * 100 + '% ' + o.ze * 100 + '%;background-position:' + o.x.toFixed(3) + '% ' + o.y.toFixed(3) + '%"' : '') +
            '></i><span class="em">' + KK.esc(fx.bild) + '</span><span class="nm">' + KK.esc(fx.n) + '</span>';
        return k;
    }

    function baue() {
        if (gebaut) { return; }
        gebaut = true;
        var alles = document.createDocumentFragment();
        var fotos = KK.el('section', 'abschnitt', '<h2 style="--f:#fff"><span>🖼️</span></h2><div class="leiste" id="m-fotos"></div>');
        fotos.id = 'm-foto-abschnitt'; alles.appendChild(fotos); springer('🖼️', '#ffffff', fotos, 'Meine Fotos').id = 'm-s-fotos';
        var lieb = KK.el('section', 'abschnitt', '<h2 style="--f:#ffd43b"><span>⭐</span></h2><div class="gitter" id="m-lieblinge"></div>');
        lieb.id = 'm-lieb-abschnitt'; alles.appendChild(lieb); springer('⭐', '#ffd43b', lieb, 'Lieblinge');
        F.GRUPPEN.forEach(function (g) {
            var liste = F.liste.filter(function (d) { return d.gruppe === g.id && F.geht(d); });
            if (!liste.length) { return; }
            var s = KK.el('section', 'abschnitt', '<h2 style="--f:' + g.farbe + '"><span>' + g.bild + '</span>' + KK.esc(g.n) + '</h2>');
            var gi = KK.el('div', 'gitter');
            liste.forEach(function (d) { gi.appendChild(kachel(d)); });
            s.appendChild(gi);
            alles.appendChild(s); springer(g.bild, g.farbe, s, g.n);
        });
        inhalt.appendChild(alles);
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
    var aktSpringer = null, markiert = false;
    function markiere() {                         // the bar shows where we are
        markiert = false;
        var y = inhalt.scrollTop + 90, akt = null;
        KK.qa('.springer', leiste).forEach(function (b) { if (b.kkZiel.offsetHeight && b.kkZiel.offsetTop <= y) { akt = b; } });
        if (akt === aktSpringer) { return; }
        if (aktSpringer) { aktSpringer.classList.remove('akt'); }
        if (akt) { akt.classList.add('akt'); }
        aktSpringer = akt;
    }
    inhalt.addEventListener('scroll', function () { if (M.offen && !markiert) { markiert = true; requestAnimationFrame(markiere); } }, { passive: true });

    function lieblinge() {
        var z = KK.app.zaehler(), box = KK.q('#m-lieblinge');
        var top = F.liste.filter(function (d) { return d.id !== 'normal' && z[d.id] && F.geht(d); })
            .sort(function (a, b) { return z[b.id] - z[a.id]; }).slice(0, 10);
        F.reihe().forEach(function (d) { if (top.length < 10 && d.id !== 'normal' && top.indexOf(d) < 0 && F.sofort(d)) { top.push(d); } });      // new here: the shop window
        var neu = top.map(function (d) { return d.id; }).join();
        if (neu === liebStand) { return; }
        liebStand = neu;
        box.innerHTML = '';
        var w = KK.el('button', 'kachel wundertuete', '<span class="gross-em">🎁</span><span class="nm">Überraschung</span>');
        w.type = 'button'; w.setAttribute('data-tun', 'zufall');
        box.appendChild(w);
        [F.nach.normal].concat(top).forEach(function (d) { box.appendChild(kachel(d)); });
    }
    function fotos() {
        var box = KK.q('#m-fotos'), liste = KK.album.liste(), neu = liste.map(function (e) { return e.id; }).join();
        if (!box || neu === fotoStand) { return; }
        fotoStand = neu;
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
    KK.an('erkennung', function () {                                 // a detector does not work on this device: its effects go
        KK.qa('.kachel[data-id]', inhalt).forEach(function (k) { if (!F.geht(F.nach[k.getAttribute('data-id')])) { k.parentNode.removeChild(k); } });
    });

    /* While nobody waits (app.js calls it after the start): build the sheet and fetch the pictures one after the other. */
    var vorbereitet = false, halte = [];
    M.vorbereiten = function () {
        if (vorbereitet) { return; }
        vorbereitet = true;
        (function warte() { if (!KK.app.ruhig() && !M.offen) { setTimeout(warte, 400); return; } baue(); fuelle(); })();
        var rest = Object.keys(BSP.gruppen);
        (function naechstes() {
            var g = rest.shift(); if (!g) { return; }
            var b = new Image(); halte.push(b); b.decoding = 'async';
            b.onerror = function () { setTimeout(naechstes, 120); };
            b.onload = function () { (b.decode ? b.decode() : Promise.resolve()).catch(function () { /* the browser does it later */ }).then(function () { setTimeout(naechstes, 120); }); };
            b.src = blattUrl(g);
        })();
    };

    function fuelle() {
        lieblinge(); fotos();
        aktKacheln.forEach(function (k) { k.classList.remove('akt'); });
        aktKacheln = KK.qa('.kachel[data-id="' + KK.app.fx().id + '"]', inhalt);
        aktKacheln.forEach(function (k) { k.classList.add('akt'); });
    }
    M.auf = function () {
        if (M.offen) { return; }
        baue(); fuelle();
        M.offen = true;
        blatt.classList.add('an');
        document.body.classList.add('menue-offen');
        KK.ton.spiel('auf');
        requestAnimationFrame(markiere);
    };
    M.zu = function () {
        if (!M.offen) { return; }
        M.offen = false;
        blatt.classList.remove('an');
        document.body.classList.remove('menue-offen');
        KK.ton.spiel('zu');
    };

    // ---------------- clicks ----------------
    inhalt.addEventListener('click', function (e) {
        var k = e.target.closest('.kachel');
        if (k) {
            KK.ton.spiel('wahl');
            var id = k.getAttribute('data-id');
            if (id) { KK.app.waehle(id); } else { KK.app.zufall(); }
            M.zu();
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
