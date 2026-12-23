/* KameraKID - app.js: the camera screen. Frame loop, swiping, tapping, photo, hints. Loaded last. */
(function () {
    'use strict';
    // usage statistics on this device (js/nutzung.js); parents' view: hold the top right corner 4 s, or ?nutzung=1
    if (window.NUTZUNG) { NUTZUNG.start('KameraKID', { farbe: '#f72585' }); NUTZUNG.ecke('oben-rechts'); }
    var KK = window.KK, G = KK.gl, F = KK.fx, K = KK.kamera, T = KK.testbild;
    var A = KK.app = { maskeDa: false, roh: [] };

    var buehneEl = KK.q('#buehne'), live = KK.q('#live'), glc = KK.q('#bild'), dkc = KK.q('#deko'), alt = KK.q('#alt');
    var nameEl = KK.q('#name'), hinweis = KK.q('#hinweis'), blitz = KK.q('#blitz');
    var dc = dkc.getContext('2d'), altc = alt.getContext('2d');
    var echt = KK.param('erkennung') === 'echt';       // run the real detection on the test scene, too

    if (!G.init(glc)) {
        hinweis.className = 'an gross'; hinweis.textContent = '😢';
        return;
    }
    var W = 0, H = 0, skala = 1, buehne = G.buehne(4, 4);
    A.klein = G.buehne(4, 4);
    A.glc = glc;

    // ---------------- size ----------------
    function passeAn() {
        var bw = window.innerWidth, bh = window.innerHeight;
        if (!bw || !bh) { return; }
        var max = parseInt(KK.param('max', '1280'), 10) * skala;
        var f = Math.min(window.devicePixelRatio || 1, max / Math.max(bw, bh));
        var w = Math.max(2, Math.round(bw * f)), h = Math.max(2, Math.round(bh * f));
        if (w === W && h === H) { return; }
        W = w; H = h;
        glc.width = W; glc.height = H; dkc.width = W; dkc.height = H;
        buehne.groesse(W, H);
        A.W = W; A.H = H;
        KK.melde('groesse');
    }
    window.addEventListener('resize', passeAn);
    window.addEventListener('orientationchange', function () { setTimeout(passeAn, 250); });
    passeAn();

    // ---------------- the current effect ----------------
    var fx = F.nach.normal, st = null, dekoZ = {}, dekoNeu = true, dekoZuf = KK.zufall(1), fxSeit = 0, letzteRichtung = 1;
    var zaehler = KK.lies('zaehler', {});
    A.zaehler = function () { return zaehler; };
    A.fx = function () { return fx; };
    A.st = function () { return st; };
    A.direkt = function (id) { if (F.nach[id]) { setze(F.nach[id]); } };      // tests: switch without the slide
    A.nachBild = null;                                                         // tests: called right after a frame was drawn

    function zaehl(id, n) { zaehler[id] = (zaehler[id] || 0) + n; KK.merk('zaehler', zaehler); }
    function setze(neu) {
        if (fx && fxSeit && performance.now() - fxSeit > 4000 && fx.id !== 'normal') { zaehl(fx.id, 1); }
        fx = neu;
        st = { zeit: 0, zufall: Math.random(), gesichter: [], tipp: { x: 0.5, y: 0.5, zeit: 999, zahl: 0 } };
        buehne.start();
        dekoZ = {}; dekoNeu = true; dekoZuf = KK.zufall((Date.now() & 0xfffff) + 1);
        fxSeit = performance.now(); ohneGesichtSeit = fxSeit;
        KK.merk('letzter', fx.id);
        if (window.NUTZUNG) { NUTZUNG.aktiv('effekt', fx.id, fx.bild + ' ' + fx.n); }
        if (fx.braucht === 'gesicht') { KK.gesicht.lade(); }
        if (fx.braucht === 'person') { KK.person.lade(); }
        nameEl.innerHTML = '<span class="em">' + KK.esc(fx.bild) + '</span><span class="nm">' + KK.esc(fx.n) + '</span>';
        nameEl.classList.remove('an'); void nameEl.offsetWidth; nameEl.classList.add('an');
    }
    function nachbar(richtung) {
        var r = F.reihe(), i = r.indexOf(fx), n;
        if (i < 0) { i = 0; }
        for (n = 0; n < r.length; n++) {
            i = (i + richtung + r.length) % r.length;
            if (F.geht(r[i])) { return r[i]; }
        }
        return F.nach.normal;
    }

    // ---------------- switching with a slide ----------------
    var wunsch = null, zieh = 0, rutscht = false;
    function schiebe(el, x, weich) {
        el.style.transition = weich ? 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
        el.style.transform = 'translate3d(' + x + 'px,0,0)';
    }
    // richtung +1 = the next effect comes in from the right
    A.wechsel = function (ziel, richtung) {
        if (rutscht || !ziel || ziel === fx) { schiebe(live, 0, true); zieh = 0; return; }
        wunsch = { fx: ziel, richtung: richtung }; letzteRichtung = richtung;
    };
    function fuehreWechselAus() {
        var w = wunsch, breit = window.innerWidth; wunsch = null; rutscht = true;
        alt.width = W; alt.height = H;
        altc.drawImage(glc, 0, 0);
        if (fx.deko) { altc.drawImage(dkc, 0, 0); }
        alt.style.display = 'block';
        schiebe(alt, zieh, false);
        setze(w.fx);
        male(0);                                          // first frame of the new effect, before it slides in
        schiebe(live, zieh + w.richtung * breit, false);
        void live.offsetWidth;
        schiebe(alt, -w.richtung * breit, true);
        schiebe(live, 0, true);
        zieh = 0;
        KK.ton.spiel('wisch');
        setTimeout(function () { alt.style.display = 'none'; rutscht = false; }, 320);
    }
    A.waehle = function (id) {
        var z = F.nach[id];
        if (z && F.geht(z)) { A.wechsel(z, 1); }
    };

    // ---------------- finger ----------------
    var finger = null;
    function runter(x, y) {
        if (rutscht) { return; }
        finger = { x0: x, y0: y, x: x, y: y, t0: performance.now(), art: null };
        K.nochmal();
    }
    function bewegt(x, y) {
        if (!finger) { return; }
        finger.x = x; finger.y = y;
        var dx = x - finger.x0, dy = y - finger.y0;
        if (!finger.art) {
            if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2) { finger.art = 'quer'; }
            else if (Math.abs(dy) > 22 && Math.abs(dy) > Math.abs(dx) * 1.5) { finger.art = 'hoch'; }
        }
        if (finger.art === 'quer') { zieh = dx; schiebe(live, dx, false); }
    }
    function hoch(x, y, abbruch) {
        if (!finger) { return; }
        var f = finger; finger = null;
        var dx = f.x - f.x0, dy = f.y - f.y0, dauer = performance.now() - f.t0;
        if (f.art === 'quer') {
            var weit = Math.abs(dx) > window.innerWidth * 0.22 || (Math.abs(dx) > 40 && dauer < 300);
            if (weit && !abbruch) { A.wechsel(nachbar(dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }
            else { schiebe(live, 0, true); zieh = 0; }
            return;
        }
        if (f.art === 'hoch') {
            if (Math.abs(dy) > 70 && !abbruch) { dreheKamera(); }
            return;
        }
        if (!abbruch && dauer < 600 && st) {              // a tap: the effect may answer
            st.tipp = { x: f.x / window.innerWidth, y: 1 - f.y / window.innerHeight, zeit: 0, zahl: st.tipp.zahl + 1 };
        }
    }
    if (window.PointerEvent) {
        buehneEl.addEventListener('pointerdown', function (e) { if (e.isPrimary) { runter(e.clientX, e.clientY); try { buehneEl.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } } });
        buehneEl.addEventListener('pointermove', function (e) { if (e.isPrimary) { bewegt(e.clientX, e.clientY); } });
        buehneEl.addEventListener('pointerup', function (e) { if (e.isPrimary) { hoch(e.clientX, e.clientY, false); } });
        buehneEl.addEventListener('pointercancel', function (e) { if (e.isPrimary) { hoch(e.clientX, e.clientY, true); } });
    } else {                                              // iPads before iPadOS 13
        buehneEl.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; runter(t.clientX, t.clientY); e.preventDefault(); }, { passive: false });
        buehneEl.addEventListener('touchmove', function (e) { var t = e.changedTouches[0]; bewegt(t.clientX, t.clientY); e.preventDefault(); }, { passive: false });
        buehneEl.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; hoch(t.clientX, t.clientY, false); e.preventDefault(); }, { passive: false });
        buehneEl.addEventListener('touchcancel', function () { hoch(0, 0, true); });
    }
    window.addEventListener('keydown', function (e) {    // for trying it out on a computer
        if (KK.menue && KK.menue.offen) { if (e.key === 'Escape') { KK.menue.zu(); } return; }
        if (e.key === 'ArrowRight') { A.wechsel(nachbar(1), 1); }
        else if (e.key === 'ArrowLeft') { A.wechsel(nachbar(-1), -1); }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { dreheKamera(); }
        else if (e.key === ' ' || e.key === 'Enter') { A.foto(); }
        else if (e.key === 'm') { KK.menue.auf(); }
    });

    function dreheKamera() {
        if (!K.zweiKameras) { return; }
        live.classList.remove('dreht'); void live.offsetWidth; live.classList.add('dreht');
        KK.ton.spiel('dreh');
        setTimeout(function () { K.dreh(); if (st) { buehne.start(); } }, 160);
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
        if (fx.deko) { g.drawImage(dkc, 0, 0); }
        var kw = 320, kh = Math.round(320 * H / W), k = document.createElement('canvas'); k.width = kw; k.height = kh;
        k.getContext('2d').drawImage(c, 0, 0, kw, kh);
        var id = fx.id;
        c.toBlob(function (gross) {
            k.toBlob(function (klein) {
                if (gross && klein) { KK.album.neu(gross, klein, id).catch(function (e) { KK.fehl(e, 'Foto sichern'); }); }
            }, 'image/jpeg', 0.8);
        }, 'image/jpeg', 0.92);
        zaehl(id, 3);
        KK.ton.spiel('foto');
        if (window.NUTZUNG && fx) { NUTZUNG.ereignis('effekt', fx.id, 'Foto', fx.bild + ' ' + fx.n); }
        blitz.classList.remove('an'); void blitz.offsetWidth; blitz.classList.add('an');
        // the picture flies into the menu button
        var knopf = KK.q('#k-menue').getBoundingClientRect();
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

    // ---------------- hints: pictures for the child; when the camera does not run, a short help for the parents ----------------
    var ohneGesichtSeit = 0, hinweisArt = '';
    var ua = navigator.userAgent, istMac = /Macintosh/.test(ua) && !(navigator.maxTouchPoints > 1), istIos = /iPad|iPhone/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var istWin = /Windows/.test(ua), istEdge = /Edg\//.test(ua), istChrome = /Chrome\//.test(ua) && !istEdge, istSafari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua);
    var browser = istEdge ? 'Edge' : istChrome ? 'Chrome' : istSafari ? 'Safari' : 'dem Browser';
    function hilfe(g) {
        var z = [];
        if (!g) { return ''; }
        if (g.art === 'gesperrt') {
            z.push('<b>Die Kamera ist gesperrt.</b>');
            if (istIos) {
                z.push('iPad: Einstellungen → Apps → Safari → Kamera → „Fragen“ oder „Erlauben“. Danach die App ganz schließen und neu öffnen.');
            } else if (istSafari) {
                z.push('Safari: Menü Safari → Einstellungen → Websites → Kamera → bei <i>' + KK.esc(location.host) + '</i> „Erlauben“ wählen, dann die Seite neu laden.');
            } else {
                z.push(browser + ': auf das Kamera- oder Schloss-Symbol in der Adresszeile klicken → Kamera „Zulassen“, dann die Seite neu laden.');
            }
            if (istMac && !istSafari) { z.push('Mac: Systemeinstellungen → Datenschutz &amp; Sicherheit → Kamera → ' + KK.esc(browser) + ' einschalten.'); }
            if (istWin) { z.push('Windows: Einstellungen → Datenschutz und Sicherheit → Kamera → „Kamerazugriff“ und „Desktop-Apps den Zugriff auf die Kamera erlauben“ einschalten.'); }
        } else if (g.art === 'besetzt') {
            z.push('<b>Die Kamera wird gerade von einem anderen Programm benutzt</b> (z. B. Teams, Zoom, FaceTime). Dort beenden, dann hier tippen.');
        } else if (g.art === 'keine') {
            z.push('<b>Keine Kamera gefunden.</b> Kamera anstecken, dann hier tippen.');
        } else if (g.art === 'unsicher') {
            z.push('<b>Die Kamera geht nur über https.</b> Bitte so öffnen: <i>https://kukifex.github.io/KameraKID/</i>');
        } else if (g.art === 'alt') {
            z.push('<b>Dieser Browser kann keine Kamera benutzen.</b> Bitte Safari, Chrome oder Edge nehmen (nicht die Vorschau in einer anderen App).');
        } else {
            z.push('<b>Die Kamera startet nicht.</b> Hier tippen, um es noch einmal zu versuchen.');
        }
        return '<div class="hilfe">' + z.map(function (s) { return '<p>' + s + '</p>'; }).join('') +
            '<p class="knoepfe"><button type="button" data-tun="nochmal">Nochmal versuchen</button>' +
            '<button type="button" data-tun="ohne">Ohne Kamera ausprobieren</button></p>' +
            '<p class="klein">' + KK.esc(g.name || '') + '</p></div>';
    }
    function zeigeHinweis(art) {
        var g = K.grund, schluessel = art + (g && (art === 'kamera' || art === 'keine') ? ':' + g.art + ':' + g.name : '');
        if (schluessel === hinweisArt) { return; }
        hinweisArt = schluessel;
        hinweis.className = art ? 'an ' + art : '';
        hinweis.innerHTML = art === 'kamera' ? '<span class="gross">📷</span>' + hilfe(g)
            : art === 'keine' ? '<span class="gross">📷❓</span>' + hilfe(g)
            : art === 'erlauben' ? '<span class="gross puls">📷</span><div class="hilfe oben"><p><b>Bitte die Kamera erlauben.</b></p><p>' +
                (istIos ? 'Im Fenster auf „Erlauben“ tippen.' : 'Oben in ' + KK.esc(browser) + ' bei der Frage nach der Kamera „Erlauben“ bzw. „Zulassen“ klicken.') + '</p></div>'
            : art === 'laedt' ? '<span class="uhr">⏳</span>'
            : art === 'gesicht' ? '<span class="oval"></span><span class="gross">🙂</span>'
            : art === 'wartet' ? '<span class="gross puls">📷</span>' : '';
    }
    hinweis.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-tun]') : null;
        if (!b) { return; }
        e.stopPropagation();
        if (b.getAttribute('data-tun') === 'ohne') { K.ohneKamera(); } else { K.start(); }
    });
    ['pointerdown', 'touchstart'].forEach(function (n) { hinweis.addEventListener(n, function (e) { if (e.target.closest && e.target.closest('.hilfe')) { e.stopPropagation(); } }); });

    // ---------------- one frame ----------------
    var letzte = 0, langsam = 0, bilder = 0;
    function male(dt) {
        var jetzt = performance.now(), sek = jetzt / 1000;
        var q = K.bild(sek);
        if (!q) {
            zeigeHinweis(K.zustand === 'verweigert' ? 'kamera' : K.zustand === 'keine' ? 'keine'
                : (K.zustand === 'fragt' && Date.now() - K.seit > 2500) ? 'erlauben' : 'wartet');
            return false;
        }
        if (!G.quelle(q.el, q.w, q.h, q.spiegel)) { return false; }
        var test = q.test && !echt, art = '';
        A.roh = [];
        if (fx.braucht === 'gesicht' || (test && KK.menue.offen)) {
            A.roh = test ? T.gesichter(sek) : KK.gesicht.finde(q.el, q.w, q.h, jetzt);
            if (!test && KK.gesicht.zustand === 'laedt') { art = 'laedt'; }
            if (A.roh.length) { ohneGesichtSeit = jetzt; } else if (fx.braucht === 'gesicht' && !art && jetzt - ohneGesichtSeit > 1200) { art = 'gesicht'; }
        }
        if (fx.braucht === 'person' || (test && KK.menue.offen)) {
            var m = test ? T.maske(sek) : KK.person.finde(q.el, q.w, q.h, jetzt);
            G.maske(m); A.maskeDa = !!m;
            if (!test && KK.person.zustand === 'laedt') { art = 'laedt'; }
        } else { A.maskeDa = false; }
        zeigeHinweis(art);
        if (!F.geht(fx)) { setze(nachbar(letzteRichtung)); }       // detection turned out not to work here: move on

        KK.menue.schritt();                                        // menu tiles borrow the canvas first
        st.zeit += dt;
        if (st.tipp.zeit < 900) { st.tipp.zeit += dt; }
        st.gesichter = G.gesichterZuBuehne(A.roh, buehne);
        buehne.zeichne(fx, st, 0, 0);

        dc.setTransform(1, 0, 0, 1, 0, 0);
        if (fx.deko || dekoVoll) { dc.clearRect(0, 0, W, H); dekoVoll = false; }
        if (fx.deko) {
            dekoVoll = true;
            dc.save();
            try {
                fx.deko(dc, { t: st.zeit, dt: dt, w: W, h: H, neu: dekoNeu, z: dekoZ, zufall: dekoZuf, g: st.gesichter,
                    tipp: { x: st.tipp.x * W, y: (1 - st.tipp.y) * H, zeit: st.tipp.zeit, zahl: st.tipp.zahl } });
            } catch (e) { KK.fehl(e, 'deko ' + fx.id); fx.deko = null; }
            dc.restore();
            dekoNeu = false;
        }
        return true;
    }
    var dekoVoll = false;
    function runde(jetzt) {
        requestAnimationFrame(runde);
        var dt = Math.min(0.1, Math.max(0, (jetzt - letzte) / 1000)); letzte = jetzt;
        if (G.verloren || document.hidden) { return; }
        if (!male(dt)) { return; }
        if (A.nachBild) { A.nachBild(); }
        if (wunsch) { fuehreWechselAus(); }
        if (fotoWunsch) { knipse(); }
        // too slow on this device? make the picture smaller (never larger again in this session)
        if (!KK.menue.offen && jetzt - fxSeit > 2500) {
            bilder++; if (dt > 1 / 21) { langsam++; }
            if (bilder >= 90) {
                if (langsam > 60 && skala > 0.45 && !KK.param('max')) { skala *= 0.8; passeAn(); }
                bilder = 0; langsam = 0;
            }
        }
    }

    // ---------------- buttons ----------------
    KK.q('#k-foto').addEventListener('click', function () { A.foto(); });
    KK.q('#k-menue').addEventListener('click', function () { KK.menue.auf(); });

    // ---------------- start ----------------
    var erster = F.nach[KK.param('fx', KK.lies('letzter', 'normal'))];
    setze(erster && F.geht(erster) ? erster : F.nach.normal);
    KK.album.start();
    K.start();
    requestAnimationFrame(function (t) { letzte = t; runde(t); });
    if (!KK.lies('pfeile', false)) {
        buehneEl.classList.add('pfeile');
        setTimeout(function () { buehneEl.classList.remove('pfeile'); KK.merk('pfeile', true); }, 6000);
    }
    if (KK.param('menue')) { setTimeout(function () { KK.menue.auf(); }, 300); }
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
        navigator.serviceWorker.register('sw.js').catch(function () { /* works without */ });
        setTimeout(KK.erkennungVorladen, 20000);
    }
    if (KK.param('bericht') && !KK.param('test')) {       // test tools: report what the detection found after a while
        setTimeout(function () {
            var g = st.gesichter[0];
            KK.bericht({ art: 'bild', fertig: true, fx: fx.id, kamera: K.zustand, gesicht: KK.gesicht.zustand, person: KK.person.zustand,
                gesichter: st.gesichter.length, maske: A.maskeDa, groesse: W + 'x' + H,
                erstes: g ? { augeL: [Math.round(g.augeL.x), Math.round(g.augeL.y)], augeR: [Math.round(g.augeR.x), Math.round(g.augeR.y)], mund: [Math.round(g.mund.x), Math.round(g.mund.y)],
                    nase: [Math.round(g.nase.x), Math.round(g.nase.y)], kopf: [Math.round(g.kopf.x), Math.round(g.kopf.y)], r: Math.round(g.r), b: Math.round(g.b),
                    winkel: +g.winkel.toFixed(2), mundAuf: +g.mundAuf.toFixed(2), blinzL: +g.blinzL.toFixed(2), blinzR: +g.blinzR.toFixed(2) } : null,
                fehler: KK.fehler });
        }, parseInt(KK.param('warte', '6000'), 10));
    }
    if (KK.param('test')) { var ts = document.createElement('script'); ts.src = 'tests/t-app.js'; document.body.appendChild(ts); }
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });      // no pinch zoom of the page
})();
