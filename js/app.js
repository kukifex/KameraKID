/* KameraKID - app.js: the camera screen. Frame loop, swiping, tapping, photo, film, hints. Loaded last. */
(function () {
    'use strict';
    // usage statistics on this device (js/nutzung.js); parents' view: hold the top right corner 4 s, or ?nutzung=1
    if (window.NUTZUNG) { NUTZUNG.start('KameraKID', { farbe: '#f72585' }); NUTZUNG.ecke('oben-rechts'); }
    var KK = window.KK, G = KK.gl, F = KK.fx, K = KK.kamera, T = KK.testbild;
    var A = KK.app = { maskeDa: false, roh: [], rohH: [] };

    var buehneEl = KK.q('#buehne'), live = KK.q('#live'), glc = KK.q('#bild'), dkc = KK.q('#deko');
    var nameEl = KK.q('#name'), hinweis = KK.q('#hinweis'), blitz = KK.q('#blitz'), fotoEl = KK.q('#k-foto');
    var dc = dkc.getContext('2d');
    var echt = KK.param('erkennung') === 'echt';       // run the real detection on the test scene, too
    if (KK.param('quelle') && !echt) { F.immerBereit = true; }      // the test scene reports faces, hands and person itself

    G.sanft = true;                                    // never wait for the shader compiler (gl.js)
    if (!G.init(glc)) {
        hinweis.className = 'an'; hinweis.innerHTML = '<span class="gross">😢</span>';
        return;
    }
    var W = 0, H = 0;
    A.glc = glc;

    // ---------------- scenes ----------------
    /* A scene is one running effect: its own clock, taps, decoration memory and its own stage (feedback, history).
       Only ONE effect is computed at any time: normally cur; while the finger swipes the neighbour (neb), and cur is pushed
       out as a still picture (G.standNeu). In the menu none. */
    function szene(fx, b) {
        b.start();
        return { fx: fx, b: b, z: {}, neu: true, zuf: KK.zufall((Date.now() & 0xfffff) + 1), seit: performance.now(),
            st: { zeit: 0, zufall: Math.random(), gesichter: [], haende: [], tipp: { x: 0.5, y: 0.5, zeit: 999, zahl: 0 } } };
    }
    var stageA = G.buehne(4, 4), stageB = G.buehne(4, 4);
    var cur = szene(F.nach.normal, stageA), neb = null;

    // ---------------- size ----------------
    function passeAn() {
        var bw = window.innerWidth, bh = window.innerHeight;
        if (!bw || !bh) { return; }
        var f = Math.min(window.devicePixelRatio || 1, parseInt(KK.param('max', '1280'), 10) / Math.max(bw, bh));
        var w = Math.max(2, Math.round(bw * f)), h = Math.max(2, Math.round(bh * f));
        if (w === W && h === H) { return; }
        W = w; H = h;
        glc.width = W; glc.height = H; dkc.width = W; dkc.height = H;
        stageA.groesse(W, H); stageB.groesse(W, H);
        cur.neu = true; cur.z = {};
        A.W = W; A.H = H;
        KK.melde('groesse');
    }
    window.addEventListener('resize', passeAn);
    window.addEventListener('orientationchange', function () { setTimeout(passeAn, 250); });
    passeAn();

    // ---------------- the current effect ----------------
    var letzteRichtung = 1, zaehler = KK.lies('zaehler', {}), wechselZahl = 0;
    A.zaehler = function () { return zaehler; };
    A.fx = function () { return cur.fx; };
    A.st = function () { return cur.st; };
    A.direkt = function (id) { if (F.nach[id]) { neb = null; zug = null; setze(szene(F.nach[id], cur.b)); } };      // tests: switch without the slide
    A.nachBild = null;                                                         // tests: called right after a frame was drawn

    function zaehl(id, n) { zaehler[id] = (zaehler[id] || 0) + n; KK.merk('zaehler', zaehler); }
    function setze(s) {                                  // s becomes the effect on the screen
        if (cur && cur !== s && performance.now() - cur.seit > 4000 && cur.fx.id !== 'normal') { zaehl(cur.fx.id, 1); }
        cur = s; cur.seit = performance.now(); ohneSeit = cur.seit; bilder = 0; langsam = 0; fluessig = 0;
        var fx = cur.fx, d = F.dienst(fx);
        KK.merk('letzter', fx.id);
        if (window.NUTZUNG) { NUTZUNG.aktiv('effekt', fx.id, fx.bild + ' ' + fx.n); }
        if (d) { d.lade(); }
        nameEl.innerHTML = '<span class="em">' + KK.esc(fx.bild) + '</span><span class="nm">' + KK.esc(fx.n) + '</span>';
        nameEl.classList.remove('an'); void nameEl.offsetWidth; nameEl.classList.add('an');
        vorratNeu = true;
    }
    function nachbar(richtung, von) {
        var r = F.reihe(), i = r.indexOf(von || cur.fx), n;
        if (i < 0) { i = 0; }
        for (n = 0; n < r.length; n++) {
            i = (i + richtung + r.length) % r.length;
            if (F.sofort(r[i])) { return r[i]; }
        }
        return F.nach.normal;
    }
    /* The next effects are prepared (not computed) while nobody waits: three in the direction of the last swipe, one the other
       way. One small piece every 60 ms, none while a finger is on the glass - so the next swipe starts without a hitch. */
    var vorrat = [], vorratNeu = true, vorratWann = 0;
    function bereite(jetzt) {
        if (zug || finger || KK.film.laeuft || !cur.an || jetzt - cur.an < 150 || jetzt - vorratWann < 60) { return; }
        vorratWann = jetzt;
        if (vorratNeu) {
            var r = letzteRichtung, a = nachbar(r), b = nachbar(r, a);
            vorrat = [a, nachbar(-r), b, nachbar(r, b)]; vorratNeu = false;
        }
        if (vorrat.length && G.waerme(vorrat[0])) { vorrat.shift(); }
    }
    // nobody touches the glass and nothing is being prepared: a good moment for heavy things (erkennung.js)
    var beruehrt = 0;
    ['pointerdown', 'pointermove', 'pointerup', 'touchmove', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { beruehrt = performance.now(); }, { passive: true, capture: true }); });
    document.addEventListener('scroll', function () { beruehrt = performance.now(); }, { passive: true, capture: true });
    A.ruhig = function () { return !zug && !finger && !KK.film.laeuft && performance.now() - beruehrt > 1500 && (KK.menue.offen || (!vorratNeu && !vorrat.length)); };
    A.bereit = function () { return !!cur.an; };              // tests: the effect on the screen is really being drawn

    // ---------------- swiping ----------------
    /* zug = { x: how far the picture is pushed (-1..1 screen widths), r: +1 next / -1 previous, ziel: where it glides
       to when the finger is off (0 back, -r through), v } */
    var zug = null;
    function holeNachbar(r, fx) {
        if (neb && zug && zug.r === r && (!fx || neb.fx === fx)) { return; }
        neb = szene(fx || nachbar(r), cur.b === stageA ? stageB : stageA);
        zug = { x: zug ? zug.x : 0, r: r, ziel: null };
    }
    function fertig() {                                  // the glide has arrived
        if (!zug) { return; }
        if (zug.ziel !== 0 && zug.ziel !== null && neb) { letzteRichtung = zug.r; var s = neb; neb = null; zug = null; setze(s); wechselZahl++; tippeDrehen(); }
        else { neb = null; zug = null; }
    }
    // richtung +1 = the next effect comes in from the right
    A.wechsel = function (ziel, richtung) {
        if (zug) { fertig(); }
        if (!ziel || ziel === cur.fx || KK.film.laeuft) { return; }
        holeNachbar(richtung, ziel); zug.ziel = -richtung;
        KK.ton.spiel('wisch');
    };
    // from the menu: no slide (the closing menu is movement enough), so nothing but the chosen effect is computed
    A.waehle = function (id) {
        var z = F.nach[id];
        if (!z || !F.geht(z) || KK.film.laeuft) { return; }
        if (zug) { fertig(); }
        if (z !== cur.fx) { setze(szene(z, cur.b)); wechselZahl++; }
    };
    A.zufall = function () {                             // the surprise tile: preferably something rarely seen
        var l = F.liste.filter(function (d) { return d.id !== 'normal' && d !== cur.fx && F.sofort(d); });
        l.sort(function (a, b) { return (zaehler[a.id] || 0) - (zaehler[b.id] || 0) + (Math.random() - 0.5) * 1.5; });
        A.waehle(l[Math.floor(Math.random() * Math.max(1, l.length * 0.5))].id);
    };
    function gleite(dt) {
        if (!zug || zug.ziel === null) { return; }
        var jetzt = performance.now(); if (!zug.t0) { zug.t0 = jetzt; }
        zug.x += (zug.ziel - zug.x) * (1 - Math.exp(-dt * 13));
        if (Math.abs(zug.ziel - zug.x) < 0.004 || jetzt - zug.t0 > 450) { zug.x = zug.ziel; fertig(); }      // never longer, also at 5 pictures a second
    }

    // ---------------- finger ----------------
    var finger = null;
    function runter(x, y) {
        if (zug) { if (zug.ziel) { fertig(); } else { neb = null; zug = null; } }      // a quick child does not wait for the glide
        finger = { x0: x, y0: y, x: x, y: y, t0: performance.now(), art: null };
        K.nochmal();
    }
    function bewegt(x, y) {
        if (!finger) { return; }
        finger.x = x; finger.y = y;
        var dx = x - finger.x0, dy = y - finger.y0;
        if (!finger.art) {
            if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) { finger.art = 'quer'; }
            else if (Math.abs(dy) > 22 && Math.abs(dy) > Math.abs(dx) * 1.5) { finger.art = 'hoch'; }
        }
        if (finger.art === 'quer' && !KK.film.laeuft) {
            if (dx) { holeNachbar(dx < 0 ? 1 : -1); }
            if (zug) { zug.x = KK.klemm(dx / window.innerWidth, -1, 1); }
        }
    }
    function hoch(abbruch) {
        if (!finger) { return; }
        var f = finger; finger = null;
        var dx = f.x - f.x0, dy = f.y - f.y0, dauer = performance.now() - f.t0;
        if (f.art === 'quer') {
            if (!zug) { return; }
            var weit = Math.abs(dx) > window.innerWidth * 0.2 || (Math.abs(dx) > 35 && dauer < 350);
            zug.ziel = weit && !abbruch ? -zug.r : 0;
            if (zug.ziel) { KK.ton.spiel('wisch'); }
            return;
        }
        if (f.art === 'hoch') {
            if (Math.abs(dy) > 70 && !abbruch) { dreheKamera(); }
            return;
        }
        if (!abbruch && dauer < 600) {                    // a tap: the effect may answer, the ring always does
            cur.st.tipp = { x: f.x / window.innerWidth, y: 1 - f.y / window.innerHeight, zeit: 0, zahl: cur.st.tipp.zahl + 1 };
            var r = KK.el('div', 'ring'); r.style.left = f.x + 'px'; r.style.top = f.y + 'px';
            buehneEl.appendChild(r); setTimeout(function () { r.parentNode && r.parentNode.removeChild(r); }, 500);
            KK.ton.spiel('tipp');
        }
    }
    buehneEl.addEventListener('pointerdown', function (e) { if (e.isPrimary) { runter(e.clientX, e.clientY); try { buehneEl.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } } });
    buehneEl.addEventListener('pointermove', function (e) { if (e.isPrimary) { bewegt(e.clientX, e.clientY); } });
    buehneEl.addEventListener('pointerup', function (e) { if (e.isPrimary) { hoch(false); } });
    buehneEl.addEventListener('pointercancel', function (e) { if (e.isPrimary) { hoch(true); } });
    window.addEventListener('keydown', function (e) {    // on a computer
        if (KK.menue.offen) { if (e.key === 'Escape') { KK.menue.zu(); } return; }
        if (e.key === 'ArrowRight') { A.wechsel(nachbar(1), 1); }
        else if (e.key === 'ArrowLeft') { A.wechsel(nachbar(-1), -1); }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { dreheKamera(); }
        else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); A.foto(); }
        else if (e.key === 'm') { KK.menue.auf(); }
    });

    function dreheKamera() {
        if ((!K.zweiKameras && K.zustand !== 'bild') || KK.film.laeuft) { return; }
        KK.merk('gedreht', true); buehneEl.classList.remove('drehtipp');
        live.classList.remove('dreht'); void live.offsetWidth; live.classList.add('dreht');
        KK.ton.spiel('dreh');
        setTimeout(function () { K.dreh(); cur.b.start(); G.pegelNeu(); G.maskeNeu(); }, 160);
    }
    // nobody finds the second camera by chance: after a few swipes two arrows show it once
    function tippeDrehen() {
        if (wechselZahl !== 6 || !K.zweiKameras || KK.lies('gedreht', false)) { return; }
        buehneEl.classList.add('drehtipp');
        setTimeout(function () { buehneEl.classList.remove('drehtipp'); }, 4500);
    }

    // ---------------- photo ----------------
    var fotoWunsch = false;
    // a tap during a camera switch is kept and carried out as soon as the picture is back
    A.foto = function () { if (K.zustand !== 'verweigert' && K.zustand !== 'keine' && K.zustand !== 'aus') { fotoWunsch = true; } };
    function knipse() {
        fotoWunsch = false;
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var g = c.getContext('2d');
        g.drawImage(glc, 0, 0);
        if (cur.fx.deko) { g.drawImage(dkc, 0, 0); }
        var kw = 320, kh = Math.round(320 * H / W), k = document.createElement('canvas'); k.width = kw; k.height = kh;
        k.getContext('2d').drawImage(c, 0, 0, kw, kh);
        var fx = cur.fx;
        c.toBlob(function (gross) {
            k.toBlob(function (klein) {
                if (gross && klein) { KK.album.neu(gross, klein, fx.id).catch(function (e) { KK.fehl(e, 'Foto sichern'); }); }
            }, 'image/jpeg', 0.8);
        }, 'image/jpeg', 0.92);
        zaehl(fx.id, 3);
        KK.ton.spiel('foto');
        if (window.NUTZUNG) { NUTZUNG.ereignis('effekt', fx.id, 'Foto', fx.bild + ' ' + fx.n); }
        blitz.classList.remove('an'); void blitz.offsetWidth; blitz.classList.add('an');
        fliege(k);
    }
    // the small picture flies into the menu button
    function fliege(k) {
        var knopf = KK.q('#k-menue').getBoundingClientRect(), kw = k.width, kh = k.height;
        k.className = 'flug';
        document.body.appendChild(k);
        var bw = window.innerWidth, bh = window.innerHeight, zb = Math.min(bw, bh) * 0.5, zh = zb * kh / kw;
        k.style.width = zb + 'px'; k.style.height = zh + 'px';
        k.style.left = (bw - zb) / 2 + 'px'; k.style.top = (bh - zh) / 2 + 'px';
        void k.offsetWidth;
        var dx = knopf.left + knopf.width / 2 - bw / 2, dy = knopf.top + knopf.height / 2 - bh / 2;
        k.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(0.12) rotate(-12deg)';
        k.style.opacity = '0.3';
        setTimeout(function () {
            if (k.parentNode) { k.parentNode.removeChild(k); }
            var m = KK.q('#k-menue'); m.classList.remove('hupf'); void m.offsetWidth; m.classList.add('hupf');
        }, 520);
    }

    // ---------------- film: hold the photo button ----------------
    var halteUhr = null, geradeFilm = false;
    function filmAn() {
        halteUhr = null;
        if (!KK.film.geht() || !(K.zustand === 'laeuft' || K.zustand === 'test' || K.zustand === 'bild') || zug) { return; }
        if (KK.film.start(W, H)) { geradeFilm = true; fotoEl.classList.add('film'); KK.ton.spiel('film-an'); }
    }
    function filmAus() {
        if (halteUhr) { clearTimeout(halteUhr); halteUhr = null; }
        if (!KK.film.laeuft) { return; }
        var fx = cur.fx;
        fotoEl.classList.remove('film'); KK.ton.spiel('film-aus');
        KK.film.stopp().then(function (f) {
            if (!f) { return; }
            zaehl(fx.id, 3);
            if (window.NUTZUNG) { NUTZUNG.ereignis('effekt', fx.id, 'Film', fx.bild + ' ' + fx.n); }
            var i = new Image(), k = document.createElement('canvas'); k.width = 320; k.height = Math.round(320 * H / W);
            i.onload = function () { k.getContext('2d').drawImage(i, 0, 0, k.width, k.height); URL.revokeObjectURL(i.src); fliege(k); };
            i.src = URL.createObjectURL(f.klein);
            return KK.album.neu(f.blob, f.klein, fx.id, f.blob.type);
        }).catch(function (e) { KK.fehl(e, 'Film sichern'); });
    }
    A.filmAn = filmAn; A.filmAus = filmAus;
    fotoEl.addEventListener('pointerdown', function (e) {
        geradeFilm = false; if (halteUhr) { clearTimeout(halteUhr); }
        try { fotoEl.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
        halteUhr = setTimeout(filmAn, 450);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { fotoEl.addEventListener(n, filmAus); });
    fotoEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    fotoEl.addEventListener('click', function () { if (geradeFilm) { geradeFilm = false; return; } A.foto(); });
    KK.q('#k-menue').addEventListener('click', function () { if (!KK.film.laeuft) { KK.menue.auf(); } });

    // ---------------- hints: pictures for the child; when the camera does not run, a short help for the parents ----------------
    var hinweisArt = '';
    var ua = navigator.userAgent, istMac = /Macintosh/.test(ua) && !(navigator.maxTouchPoints > 1), istIos = /iPad|iPhone/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var istWin = /Windows/.test(ua), istEdge = /Edg\//.test(ua), istChrome = /Chrome\//.test(ua) && !istEdge, istSafari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua);
    var browser = istEdge ? 'Edge' : istChrome ? 'Chrome' : istSafari ? 'Safari' : 'dem Browser';
    function hilfe(g) {
        var z = [];
        if (!g) { return ''; }
        if (g.art === 'rahmen') {                        // one big button for the child; the tap is what the browser wants to see
            return '<div class="hilfe start"><a class="los" target="_top" href="' + KK.esc(K.adresse()) + '" aria-label="KameraKID starten"><svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg></a>' +
                '<p><b>Antippen und los!</b></p><p class="klein">Die Seite steckt in einem Rahmen, dort ist die Kamera verboten. Der Knopf öffnet sie direkt. Geht nichts auf: <a target="_blank" rel="noopener" href="' + KK.esc(K.adresse()) + '">in neuem Fenster öffnen</a>.</p></div>';
        }
        if (g.art === 'gesperrt') {
            if (g.wer === 'weggeklickt') {
                z.push('<b>Die Frage nach der Kamera wurde weggeklickt.</b> „Nochmal versuchen“ drücken und dann „Zulassen“ wählen.');
                return kasten(z, g);
            }
            z.push(g.wer === 'system' ? '<b>' + (istMac ? 'macOS' : 'Windows') + ' lässt ' + KK.esc(browser) + ' nicht an die Kamera.</b>' : '<b>Die Kamera ist für diese Seite gesperrt.</b>');
            if (g.wer === 'system') {
                if (istMac) { z.push('1. Apfel-Menü → Systemeinstellungen → Datenschutz &amp; Sicherheit → Kamera → ' + KK.esc(browser) + ' einschalten.'); z.push('2. ' + KK.esc(browser) + ' ganz beenden (Cmd + Q) und neu öffnen.'); }
            } else if (istIos) {
                z.push('iPad: Einstellungen → Apps → Safari → Kamera → „Fragen“ oder „Erlauben“. Danach die App ganz schließen und neu öffnen.');
            } else if (istSafari) {
                z.push('Safari: Menü Safari → Einstellungen → Websites → Kamera → bei <i>' + KK.esc(location.host) + '</i> „Erlauben“ wählen, dann die Seite neu laden.');
            } else {
                z.push('Links neben der Adresse auf das Symbol für die Website-Einstellungen klicken → Kamera einschalten. Die App startet dann von selbst.');
                if (istMac) { z.push('Steht die Kamera dort schon auf „Zulassen“: Systemeinstellungen → Datenschutz &amp; Sicherheit → Kamera → ' + KK.esc(browser) + ' einschalten, dann ' + KK.esc(browser) + ' beenden und neu öffnen.'); }
            }
            if (istWin) { z.push('Windows: Einstellungen → Datenschutz und Sicherheit → Kamera → „Kamerazugriff“ und „Desktop-Apps den Zugriff auf die Kamera erlauben“ einschalten.'); }
        } else if (g.art === 'besetzt') {
            z.push('<b>Die Kamera wird gerade von einem anderen Programm benutzt</b> (z. B. Teams, Zoom, FaceTime). Dort beenden, dann hier tippen.');
        } else if (g.art === 'keine') {
            z.push('<b>Keine Kamera gefunden.</b> Kamera anstecken, dann hier tippen.');
        } else if (g.art === 'unsicher') {
            z.push('<b>Die Kamera geht nur über https.</b> Bitte so öffnen: <i>' + KK.esc(K.adresse()) + '</i>');
        } else if (g.art === 'alt') {
            z.push('<b>Dieser Browser kann keine Kamera benutzen.</b> Bitte Safari, Chrome oder Edge nehmen (nicht die Vorschau in einer anderen App).');
        } else {
            z.push('<b>Die Kamera startet nicht.</b> Hier tippen, um es noch einmal zu versuchen.');
        }
        return kasten(z, g);
    }
    function kasten(z, g) {
        return '<div class="hilfe">' + z.map(function (s) { return '<p>' + s + '</p>'; }).join('') +
            '<p class="knoepfe"><button type="button" data-tun="nochmal">Nochmal versuchen</button>' +
            '<label class="knopf">Foto aufnehmen<input type="file" accept="image/*" capture="user"></label>' +
            '<button type="button" data-tun="ohne">Ohne Kamera ausprobieren</button></p>' +
            '<p class="klein">' + KK.esc((g.name || '') + (g.text ? ': ' + g.text : '')) + '</p></div>';
    }
    function zeigeHinweis(art) {
        var g = K.grund, schluessel = art + (g && (art === 'kamera' || art === 'keine') ? ':' + g.art + ':' + g.name + ':' + g.text : '');
        if (schluessel === hinweisArt) { return; }
        hinweisArt = schluessel;
        hinweis.className = art ? 'an ' + art : '';
        hinweis.innerHTML = art === 'kamera' ? (g && g.art === 'rahmen' ? '' : '<span class="gross">📷</span>') + hilfe(g)
            : art === 'keine' ? '<span class="gross">📷❓</span>' + hilfe(g)
            : art === 'erlauben' ? '<span class="gross puls">📷</span><div class="hilfe oben"><p><b>Bitte die Kamera erlauben.</b></p><p>' +
                (istIos ? 'Im Fenster auf „Erlauben“ tippen.' : 'Oben in ' + KK.esc(browser) + ' bei der Frage nach der Kamera „Erlauben“ bzw. „Zulassen“ klicken.') + '</p></div>'
            : art === 'laedt' ? '<span class="uhr">⏳</span>'
            : art === 'gesicht' ? '<span class="oval"></span><span class="gross">🙂</span>'
            : art === 'hand' ? '<span class="gross winkt">🖐️</span>'
            : art === 'wartet' ? '<span class="gross puls">📷</span>' : '';
    }
    hinweis.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-tun]') : null;
        if (!b) { return; }
        e.stopPropagation();
        if (b.getAttribute('data-tun') === 'ohne') { K.ohneKamera(); } else { K.start(); }
    });
    hinweis.addEventListener('change', function (e) {
        var d = e.target.files && e.target.files[0];
        if (d) { K.vomFoto(d).catch(function (x) { KK.fehl(x, 'Foto laden'); }); }
    });
    ['pointerdown', 'touchstart'].forEach(function (n) { hinweis.addEventListener(n, function (e) { if (e.target.closest && e.target.closest('.hilfe')) { e.stopPropagation(); } }); });

    // ---------------- one frame ----------------
    var letzte = 0, langsam = 0, bilder = 0, maskeNr = -1, ohneSeit = 0;
    // runs the detector that is needed now: the one of the effect that is computed
    function erkenne(q, sek, jetzt) {
        var test = q.test && !echt, art = '', wer = zug && zug.stand && neb ? neb : cur;
        function braucht(was) { return wer.fx.braucht === was || (wer === cur && neb && neb.fx.braucht === was); }
        if (braucht('gesicht')) { A.roh = test ? T.gesichter(sek) : KK.gesicht.finde(q.el, q.w, q.h, jetzt); } else { A.roh = []; }
        if (braucht('hand')) { A.rohH = test ? T.haende(sek) : KK.hand.finde(q.el, q.w, q.h, jetzt); } else { A.rohH = []; }
        if (braucht('person')) {
            var m = test ? T.maske(sek) : KK.person.finde(q.el, q.w, q.h, jetzt);
            if (test || KK.person.nr !== maskeNr) { G.maske(m); maskeNr = KK.person.nr; }
            A.maskeDa = !!m;
        } else { A.maskeDa = false; }
        var d = F.dienst(cur.fx);
        if (zug) { ohneSeit = jetzt; }
        if (d && !test && !zug) {
            if (d.zustand === 'laedt' || d.zustand === 'aus') { art = 'laedt'; }
            else if ((cur.fx.braucht === 'gesicht' && A.roh.length) || (cur.fx.braucht === 'hand' && A.rohH.length) || cur.fx.braucht === 'person') { ohneSeit = jetzt; }
            else if (jetzt - ohneSeit > 1200) { art = cur.fx.braucht; }
        }
        zeigeHinweis(art);
    }
    function zeichne(s, dt, px) {                        // one scene, pushed px pixels to the right
        var fx = s.fx, st = s.st;
        st.gesichter = fx.braucht === 'gesicht' ? G.gesichterZuBuehne(A.roh, s.b) : [];
        st.haende = fx.braucht === 'hand' ? G.haendeZuBuehne(A.rohH, s.b) : [];
        if (!s.b.zeichne(fx, st, px, 0)) { return; }     // still being compiled: the plain camera picture, the effect has not begun
        if (!s.an) { s.an = performance.now(); }
        st.zeit += dt;
        if (st.tipp.zeit < 900) { st.tipp.zeit += dt; }
        if (!fx.deko) { return; }
        dc.save();
        dc.setTransform(1, 0, 0, 1, px, 0);
        if (px) { dc.beginPath(); dc.rect(0, 0, W, H); dc.clip(); }
        try {
            fx.deko(dc, { t: st.zeit, dt: dt, w: W, h: H, neu: s.neu, z: s.z, zufall: s.zuf, g: st.gesichter, haende: st.haende,
                tipp: { x: st.tipp.x * W, y: (1 - st.tipp.y) * H, zeit: st.tipp.zeit, zahl: st.tipp.zahl } });
        } catch (e) { KK.fehl(e, 'deko ' + fx.id); fx.deko = null; }
        dc.restore();
        s.neu = false; dekoVoll = true;
    }
    var dekoVoll = false, quelleNr = -1, quelleWann = 0, standDeko = null;
    function male(dt) {
        var jetzt = performance.now(), sek = jetzt / 1000;
        var q = K.bild(sek);
        if (!q) {
            zeigeHinweis(K.zustand === 'verweigert' ? 'kamera' : K.zustand === 'keine' ? 'keine'
                : (K.zustand === 'fragt' && Date.now() - K.seit > 2500) ? 'erlauben' : 'wartet');
            return false;
        }
        // the same camera picture is not uploaded and developed twice (120 ms: in case the browser stops telling)
        if (q.nr === undefined || q.nr !== quelleNr || jetzt - quelleWann > 120 || !G.quelleDa()) {
            if (!G.quelle(q.el, q.w, q.h, q.spiegel)) { return false; }
            quelleNr = q.nr; quelleWann = jetzt;
        }
        erkenne(q, sek, jetzt);
        if (!F.geht(cur.fx)) { A.direkt(nachbar(letzteRichtung).id); }       // detection turned out not to work here: move on
        bereite(jetzt);
        wischeDeko();
        if (!zug || !neb) { zeichne(cur, dt, 0); return true; }
        var px = Math.round(zug.x * W);
        if (!zug.stand) {                                                    // the swipe begins: one last frame of the old effect, kept as a still
            zeichne(cur, dt, 0); G.standNeu(W, H); zug.stand = true; zug.deko = dekoVoll;
            if (dekoVoll) {
                if (!standDeko) { standDeko = document.createElement('canvas'); }
                standDeko.width = W; standDeko.height = H; standDeko.getContext('2d').drawImage(dkc, 0, 0); wischeDeko();
            }
        }
        G.standMale(cur.b, px);
        if (zug.deko) { dc.setTransform(1, 0, 0, 1, 0, 0); dc.drawImage(standDeko, px, 0); dekoVoll = true; }
        zeichne(neb, dt, px + zug.r * W);
        return true;
    }
    function wischeDeko() { if (dekoVoll) { dc.setTransform(1, 0, 0, 1, 0, 0); dc.clearRect(0, 0, W, H); dekoVoll = false; } }
    var pause = false;
    function runde(jetzt) {
        requestAnimationFrame(runde);
        // the menu covers the picture: nothing is computed, all power to scrolling (the camera itself keeps running)
        if (G.verloren || document.hidden || pause || KK.menue.offen) { letzte = jetzt; bilder = 0; langsam = 0; return; }
        var abstand = jetzt - letzte;
        if (abstand < (cur.fx.ruhe && !zug && !finger ? 29 : 11)) { return; }        // 60 pictures a second, heavy effects a steady 30
        var dt = Math.min(0.1, Math.max(0, abstand / 1000)); letzte = jetzt;
        gleite(dt);
        if (!male(dt)) { return; }
        if (A.nachBild) { A.nachBild(); }
        if (KK.film.laeuft) {
            KK.film.bild(glc, cur.fx.deko ? dkc : null);
            var a = KK.film.anteil(); fotoEl.style.setProperty('--a', a);
            if (a >= 1) { filmAus(); }
        }
        if (fotoWunsch && !zug && cur.an) { knipse(); }
        messeTempo(dt);
    }
    /* Too slow on this device? First the effect runs with a steady 30 pictures a second instead of a jerky 40 to 50 (fx.ruhe),
       then it is computed smaller (fx.spar). Only this one effect - until 1.0.3 one heavy effect made the whole session
       blurry. The result is remembered, so the next visit starts right away with it. */
    var fluessig = 0;
    function messeTempo(dt) {
        if (zug || finger || !cur.an || performance.now() - cur.an < 400) { return; }
        var fx = cur.fx, d = F.dienst(fx);
        bilder++; if (dt > (fx.ruhe ? 0.043 : 0.022)) { langsam++; } fluessig += dt;
        if (bilder < 24) { return; }
        var schnitt = fluessig / bilder, zuviel = langsam >= 9;
        bilder = 0; langsam = 0; fluessig = 0;
        if (!zuviel) { return; }
        if (!fx.ruhe) { fx.ruhe = true; if (schnitt < 0.045) { merkeTempo(); return; } }
        if ((fx.spar || 1) > 0.45 && !(d && d.dauer > 25)) { fx.spar = Math.max(0.45, (fx.spar || 1) * (schnitt > 0.075 ? 0.6 : 0.78)); }      // a slow detection does not get faster with a smaller picture
        merkeTempo();
    }
    function merkeTempo() {
        var l = {};
        F.liste.forEach(function (f) { if (f.ruhe || f.spar) { l[f.id] = f.spar ? Math.round(f.spar * 100) / 100 : 1; } });
        KK.merk('tempo', { v: KK.VERSION, l: l });
    }
    (function () {
        var m = KK.lies('tempo', null);
        if (!m || m.v !== KK.VERSION || !m.l) { return; }                    // a new version may be faster: measure again
        F.liste.forEach(function (f) { var s = m.l[f.id]; if (s) { f.ruhe = true; if (s < 1) { f.spar = s; } } });
    })();

    // ---------------- stay awake: posing without touching the glass must not switch the screen off ----------------
    var wach = null;
    function wachBleiben() {
        if (!navigator.wakeLock || document.hidden || wach) { return; }
        navigator.wakeLock.request('screen').then(function (w) { wach = w; w.addEventListener('release', function () { wach = null; }); }).catch(function () { /* low battery: fine */ });
    }
    KK.an('kamera', function () { if (K.zustand === 'laeuft' || K.zustand === 'bild') { wachBleiben(); setTimeout(KK.erkennungVorbereiten, 3500); setTimeout(KK.menue.vorbereiten, 1500); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { filmAus(); } else if (K.zustand === 'laeuft') { wachBleiben(); } });

    // ---------------- start ----------------
    var erster = F.nach[KK.param('fx', KK.lies('letzter', 'normal'))];
    setze(szene(erster && F.geht(erster) ? erster : F.nach.normal, stageA));
    KK.an('gl-neu', function () { cur.b.start(); vorratNeu = true; });
    KK.an('erkennung', function () { vorratNeu = true; });               // a detector is ready: other neighbours than before
    KK.album.start();
    /* Offline store and always the newest version (js/frisch.js, same file in all apps). The camera waits for the check (2.5 s at
       most), because on the iPad every load asks for the camera again. Later a new version comes only while no camera runs. */
    if (window.FRISCH && !KK.param('test')) {
        FRISCH.start({ version: KK.VERSION, aktiv: location.protocol === 'https:' || !!KK.param('sw'),
            ruhig: function () { return K.zustand === 'verweigert' || K.zustand === 'keine'; },
            zeigen: function () { return document.getElementById('gross').hidden; },          // only on the screen, never in a photo
            fertig: function () { K.start(); } });
    } else { K.start(); }
    requestAnimationFrame(function (t) { letzte = t; runde(t); });
    if (!KK.lies('pfeile', false)) {
        buehneEl.classList.add('pfeile');
        setTimeout(function () { buehneEl.classList.remove('pfeile'); KK.merk('pfeile', true); }, 6000);
    }
    if (KK.param('menue')) { setTimeout(function () { KK.menue.auf(); }, 300); }
    // tests: freeze the swipe half way (?halb=0.4)
    if (KK.param('halb')) { setTimeout(function () { holeNachbar(1, F.nach[KK.param('neben')]); zug.x = -parseFloat(KK.param('halb')); }, 600); }
    if (KK.param('bericht') && !KK.param('test')) {       // test tools: report what the detection found after a while
        (function wenn(fn) { if (K.zustand === 'aus') { setTimeout(function () { wenn(fn); }, 100); } else { setTimeout(fn, parseInt(KK.param('warte', '6000'), 10)); } })(function () {
            var g = cur.st.gesichter[0];
            KK.bericht({ art: 'bild', fertig: true, fassung: KK.VERSION, fx: cur.fx.id, kamera: K.zustand, gesicht: KK.gesicht.zustand, hand: KK.hand.zustand, haende: cur.st.haende.length, pegel: G.pegel(), person: KK.person.zustand,
                gesichter: cur.st.gesichter.length, maske: A.maskeDa, groesse: W + 'x' + H,
                erstes: g ? { augeL: [Math.round(g.augeL.x), Math.round(g.augeL.y)], augeR: [Math.round(g.augeR.x), Math.round(g.augeR.y)], mund: [Math.round(g.mund.x), Math.round(g.mund.y)],
                    nase: [Math.round(g.nase.x), Math.round(g.nase.y)], kopf: [Math.round(g.kopf.x), Math.round(g.kopf.y)], r: Math.round(g.r), b: Math.round(g.b),
                    winkel: +g.winkel.toFixed(2), mundAuf: +g.mundAuf.toFixed(2), blinzL: +g.blinzL.toFixed(2), blinzR: +g.blinzR.toFixed(2) } : null,
                fehler: KK.fehler });
        });
    }
    if (KK.param('test')) { var ts = document.createElement('script'); ts.src = KK.param('test') === 'tempo' ? 'tests/t-tempo.js' : 'tests/t-app.js'; document.body.appendChild(ts); }
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });      // no pinch zoom of the page
})();
