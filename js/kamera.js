/* KameraKID - kamera.js: the camera stream (or the drawn test scene when there is no camera).
   KK.kamera.zustand: 'aus' | 'fragt' | 'laeuft' | 'verweigert' | 'test'
   KK.kamera.bild(sek) -> { el, w, h, spiegel } for this frame, or null while nothing can be shown. */
(function () {
    'use strict';
    var KK = window.KK, K = KK.kamera = { zustand: 'aus', vorne: KK.lies('vorne', true) !== false, zweiKameras: true };
    var video = null, strom = null, laeuftNr = 0;
    var nurTest = KK.param('quelle') === 'bild';

    function element() {
        if (video) { return video; }
        video = document.createElement('video');
        video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', '');
        video.setAttribute('muted', ''); video.setAttribute('autoplay', '');
        video.muted = true; video.playsInline = true; video.autoplay = true;
        // iOS decodes a video reliably only when it is part of the page: keep it tiny and invisible
        video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none;z-index:-1';
        document.body.appendChild(video);
        return video;
    }
    function aus() {
        if (strom) { strom.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* ignore */ } }); }
        strom = null;
        if (video) { try { video.srcObject = null; } catch (e) { /* ignore */ } }
    }

    // ?quelle=<picture file>: a still photo instead of the camera (tests of the detection with a real face)
    var fotoPfad = KK.param('quelle', ''), foto = null;
    if (/\.(jpe?g|png|webp)$/i.test(fotoPfad)) {
        foto = new Image();
        foto.onload = function () { K.zustand = 'foto'; KK.melde('kamera'); };
        foto.onerror = function () { foto = null; nurTest = true; K.start(); };
        foto.src = fotoPfad;
    }

    K.start = function () {
        if (foto) { return Promise.resolve(); }
        if (nurTest) { K.zustand = 'test'; KK.melde('kamera'); return Promise.resolve(); }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { K.zustand = 'test'; K.ersatz = true; KK.melde('kamera'); return Promise.resolve(); }
        var nr = ++laeuftNr;
        K.zustand = 'fragt'; KK.melde('kamera');
        aus();
        var wunsch = { audio: false, video: { facingMode: K.vorne ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } };
        return navigator.mediaDevices.getUserMedia(wunsch).then(function (s) {
            if (nr !== laeuftNr) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
            strom = s;
            var v = element();
            v.srcObject = s;
            s.getVideoTracks().forEach(function (t) { t.addEventListener('ended', function () { if (strom === s && !document.hidden) { K.start(); } }); });
            var p = v.play();
            if (p && p.catch) { p.catch(function () { /* starts with the next touch */ }); }
            K.zustand = 'laeuft'; KK.melde('kamera');
        }).catch(function (e) {
            if (nr !== laeuftNr) { return; }
            var name = e && e.name;
            if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
                if (!K.vorne && name !== 'NotFoundError') { K.vorne = true; K.zweiKameras = false; return K.start(); }
                K.zustand = 'test'; K.ersatz = true;                 // a computer without a camera: show the drawn scene
            } else {
                K.zustand = 'verweigert';                            // the child (or the device) said no: the app shows a big "tap here"
            }
            KK.melde('kamera');
        });
    };

    // front <-> back
    K.dreh = function () {
        if (K.zustand === 'foto') { return Promise.resolve(); }
        if (K.zustand === 'test') { K.vorne = !K.vorne; KK.melde('kamera'); return Promise.resolve(); }
        K.vorne = !K.vorne; KK.merk('vorne', K.vorne);
        return K.start();
    };

    K.bild = function (sek) {
        if (K.zustand === 'foto') { return { el: foto, w: foto.naturalWidth, h: foto.naturalHeight, spiegel: false }; }
        if (K.zustand === 'test') {
            return { el: KK.testbild.male(sek), w: KK.testbild.B, h: KK.testbild.H, spiegel: K.vorne, test: true };
        }
        if (K.zustand !== 'laeuft' || !video || video.readyState < 2 || !video.videoWidth) { return null; }
        if (video.paused) { var p = video.play(); if (p && p.catch) { p.catch(function () { /* later */ }); } }
        return { el: video, w: video.videoWidth, h: video.videoHeight, spiegel: K.vorne };
    };

    // coming back from another app: the stream may have been ended by the system
    document.addEventListener('visibilitychange', function () {
        if (document.hidden || K.zustand === 'test' || K.zustand === 'aus') { return; }
        var tot = !strom || strom.getVideoTracks().some(function (t) { return t.readyState === 'ended'; });
        if (tot || K.zustand === 'verweigert') { K.start(); }
        else if (video && video.paused) { var p = video.play(); if (p && p.catch) { p.catch(function () { K.start(); }); } }
    });
})();
