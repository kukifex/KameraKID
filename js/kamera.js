/* KameraKID - kamera.js: the camera stream.
   Works on iPad / iPhone (Safari, home-screen web app), Mac (Safari, Chrome, Edge) and Windows (Chrome, Edge).

   KK.kamera.zustand:
     'aus'        not started yet
     'fragt'      getUserMedia is running - the browser may be showing its permission prompt
     'laeuft'     picture is coming
     'verweigert' the browser or the system blocks the camera (K.grund says why)
     'keine'      no camera found, or the browser has no camera interface at all
     'test'       the drawn test scene (only on purpose: ?quelle=bild or the button "ohne Kamera ausprobieren")

   K.grund: { art: 'gesperrt' | 'besetzt' | 'keine' | 'unsicher' | 'alt' | 'unbekannt', name, text } after a failure.
   KK.kamera.bild(sek) -> { el, w, h, spiegel } for this frame, or null while nothing can be shown. */
(function () {
    'use strict';
    var KK = window.KK;
    var K = KK.kamera = { zustand: 'aus', vorne: KK.lies('vorne', true) !== false, zweiKameras: false, grund: null, seit: 0 };
    var video = null, strom = null, laeuftNr = 0, geraete = [], geraetNr = 0, mobil = null;
    var nurTest = KK.param('quelle') === 'bild';

    function element() {
        if (video) { return video; }
        video = document.createElement('video');
        video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', '');
        video.setAttribute('muted', ''); video.setAttribute('autoplay', '');
        video.muted = true; video.playsInline = true; video.autoplay = true;
        // iOS decodes a video reliably only when it is part of the page: keep it tiny, nearly invisible, but not hidden
        video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
        document.body.appendChild(video);
        return video;
    }
    function aus() {
        if (strom) { strom.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* ignore */ } }); }
        strom = null;
        if (video) { try { video.srcObject = null; } catch (e) { /* ignore */ } }
    }
    function setze(z, grund) {
        K.zustand = z; K.grund = grund || null; K.seit = Date.now();
        if (grund) { KK.fehl((grund.name || '') + ' ' + (grund.text || ''), 'Kamera'); }
        KK.melde('kamera');
    }
    function deute(e) {
        var name = (e && e.name) || 'Fehler', text = (e && e.message) || String(e);
        var art = 'unbekannt';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') { art = 'gesperrt'; }
        else if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') { art = 'besetzt'; }
        else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') { art = 'keine'; }
        // who said no? Chrome tells it only in the text: "Permission denied by system" (macOS / Windows blocks the browser),
        // "Permission dismissed" (question closed without an answer), "Permission denied" (this site is blocked)
        var wer = art !== 'gesperrt' ? '' : /by system/i.test(text) ? 'system' : /dismiss/i.test(text) ? 'weggeklickt' : 'seite';
        return { art: art, name: name, text: text, wer: wer };
    }
    // The permission was changed while the help is on the screen: start by itself, nobody has to reload.
    var beobachtet = false;
    function beobachte() {
        if (beobachtet || !navigator.permissions || !navigator.permissions.query) { return; }
        beobachtet = true;
        try {
            navigator.permissions.query({ name: 'camera' }).then(function (p) {
                p.onchange = function () { if (K.zustand === 'verweigert' && p.state !== 'denied') { K.start(); } };
            }).catch(function () { /* this browser does not know the camera permission */ });
        } catch (e) { /* the same */ }
    }

    // ?quelle=<picture file>: js/testfoto.js turns a real photo into a moving camera picture and takes over KK.testbild
    var foto = null;
    if (/\.(jpe?g|png|webp)$/i.test(KK.param('quelle', ''))) {
        foto = true; nurTest = true;
        var ts = document.createElement('script'); ts.src = 'js/testfoto.js';
        ts.onload = function () { KK.testfoto.bereit.then(function () { foto = null; K.start(); }); };
        setTimeout(function () { document.body.appendChild(ts); }, 0);
    }

    // Which cameras are there? Labels and ids are only complete after a permission was given.
    function zaehle() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) { return Promise.resolve(); }
        return navigator.mediaDevices.enumerateDevices().then(function (l) {
            geraete = l.filter(function (d) { return d.kind === 'videoinput'; });
            K.zweiKameras = geraete.length >= 2;
        }).catch(function () { /* keep what we know */ });
    }

    // the wishes, from best to most modest; the first one the browser accepts wins
    function wuensche() {
        var l = [];
        if (mobil === false && geraete.length >= 2 && geraete[geraetNr % geraete.length].deviceId) {
            // computer with several cameras: they have no "front / back", so we pick them by id
            l.push({ audio: false, video: { deviceId: { exact: geraete[geraetNr % geraete.length].deviceId }, width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } });
        }
        // 4:3 is wished for: the iPad screen is 4:3 too, so more of the room (and of the hats) is in view than with 16:9.
        // "ideal" never fails - a camera without it gives its nearest size
        l.push({ audio: false, video: { facingMode: K.vorne ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } });
        l.push({ audio: false, video: { facingMode: K.vorne ? 'user' : 'environment' } });
        l.push({ audio: false, video: true });
        return l;
    }

    K.start = function () {
        if (foto) { return Promise.resolve(); }
        if (nurTest) { K.zweiKameras = true; setze('test'); return Promise.resolve(); }
        if (!window.isSecureContext && location.protocol !== 'file:') {
            setze('keine', { art: 'unsicher', name: 'kein https', text: location.protocol + '//' + location.host });
            return Promise.resolve();
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setze('keine', { art: 'alt', name: 'keine Kamera-Schnittstelle', text: navigator.userAgent });
            return Promise.resolve();
        }
        var nr = ++laeuftNr, liste = wuensche(), i = 0;
        setze('fragt');
        aus();
        function versuch() {
            // tests: ?fehler=NotAllowedError:Permission denied by system
            var vor = KK.param('fehler') ? Promise.reject({ name: KK.param('fehler').split(':')[0], message: KK.param('fehler').split(':')[1] || '' }) : navigator.mediaDevices.getUserMedia(liste[i]);
            return vor.catch(function (e) {
                // a wish the camera cannot fulfil: try the next, more modest one. A "no" from the user is final.
                var n = e && e.name;
                if ((n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError' || n === 'TypeError' || n === 'NotReadableError') && i < liste.length - 1) {
                    i++; return versuch();
                }
                throw e;
            });
        }
        return versuch().then(function (s) {
            if (nr !== laeuftNr) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
            strom = s;
            var spur = s.getVideoTracks()[0], an = spur && spur.getSettings ? spur.getSettings() : {};
            // a device that reports "user" / "environment" is a phone or tablet; a computer reports nothing
            if (mobil === null) { mobil = !!an.facingMode || /iPad|iPhone|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)); }
            if (!mobil) { K.vorne = true; }                         // a computer camera faces the user: show it like a mirror
            else if (an.facingMode) { K.vorne = an.facingMode !== 'environment'; }
            var v = element();
            v.srcObject = s;
            if (spur) { spur.addEventListener('ended', function () { if (strom === s && !document.hidden) { K.start(); } }); }
            var p = v.play();
            if (p && p.catch) { p.catch(function () { /* starts with the next touch (see app.js) */ }); }
            setze('laeuft');
            zaehle();
        }).catch(function (e) {
            if (nr !== laeuftNr) { return; }
            var g = deute(e);
            beobachte();
            setze(g.art === 'keine' ? 'keine' : 'verweigert', g);
        });
    };

    // the child tapped while the camera does not run: ask again (some browsers only ask after a tap)
    K.nochmal = function () {
        if (K.zustand === 'verweigert' || K.zustand === 'keine' || (K.zustand === 'fragt' && Date.now() - K.seit > 4000)) { return K.start(); }
        if (video && video.paused && K.zustand === 'laeuft') { var p = video.play(); if (p && p.catch) { p.catch(function () { /* ignore */ }); } }
        return Promise.resolve();
    };
    // on purpose without a camera: the drawn scene
    K.ohneKamera = function () { laeuftNr++; aus(); nurTest = true; K.zweiKameras = true; setze('test'); };

    // front <-> back (phone / tablet) or the next camera (computer with several cameras)
    K.dreh = function () {
        if (K.zustand === 'test') { K.vorne = !K.vorne; KK.melde('kamera'); return Promise.resolve(); }
        if (!K.zweiKameras) { return Promise.resolve(); }
        if (mobil) { K.vorne = !K.vorne; KK.merk('vorne', K.vorne); } else { geraetNr++; }
        return K.start();
    };

    K.bild = function (sek) {
        if (K.zustand === 'test') {
            return { el: KK.testbild.male(sek), w: KK.testbild.B, h: KK.testbild.H, spiegel: K.vorne, test: true };
        }
        if (K.zustand !== 'laeuft' || !video || video.readyState < 2 || !video.videoWidth) { return null; }
        if (video.paused) { var p = video.play(); if (p && p.catch) { p.catch(function () { /* later */ }); } }
        return { el: video, w: video.videoWidth, h: video.videoHeight, spiegel: K.vorne };
    };
    // which camera is on (tests and the flip on computers)
    K.kennung = function () { var t = strom && strom.getVideoTracks()[0]; return t ? (t.getSettings ? (t.getSettings().deviceId || '') : '') + '|' + t.label : ''; };
    K.wartetAufPlay = function () { return K.zustand === 'laeuft' && video && video.paused; };

    // coming back from another app or tab: the stream may have been ended by the system
    document.addEventListener('visibilitychange', function () {
        if (document.hidden || K.zustand === 'test' || K.zustand === 'aus') { return; }
        var tot = !strom || strom.getVideoTracks().some(function (t) { return t.readyState === 'ended'; });
        if (K.zustand === 'laeuft' && tot) { K.start(); }
        else if (video && video.paused) { var p = video.play(); if (p && p.catch) { p.catch(function () { K.start(); }); } }
    });
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
        navigator.mediaDevices.addEventListener('devicechange', function () {
            zaehle().then(function () { if (K.zustand === 'keine' && geraete.length) { K.start(); } });
        });
    }
})();
