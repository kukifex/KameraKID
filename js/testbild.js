/* KameraKID - testbild.js: a drawn, moving scene that stands in for the camera.
   Used when there is no camera (development PC, contact sheet, tests) and with ?quelle=bild.
   It also knows where its face is and where its person is, so face and background effects can be
   looked at without the detection library. Nothing here is a photo. */
(function () {
    'use strict';
    var KK = window.KK, T = KK.testbild = {};
    var B = 640, H = 480;
    var cv = null, c = null, mk = null, mc = null;

    function fertig() {
        if (cv) { return; }
        cv = document.createElement('canvas'); cv.width = B; cv.height = H; c = cv.getContext('2d');
        mk = document.createElement('canvas'); mk.width = 320; mk.height = 240; mc = mk.getContext('2d');
    }

    // everything that moves, as numbers - the drawing and the "detection" both read this
    function lage(t) {
        var kx = 320 + 26 * Math.sin(t * 0.8), ky = 205 + 8 * Math.sin(t * 1.3 + 1);
        var neig = 0.10 * Math.sin(t * 0.6);
        var auf = Math.max(0, Math.sin(t * 1.7)) * 0.9;                 // mouth 0..0.9
        var blinz = (t % 3.1) > 2.95 ? 1 : 0;                           // blink
        var hx = 500 + 60 * Math.sin(t * 2.4), hy = 250 - 70 * Math.abs(Math.cos(t * 1.2));
        var bx = 60 + ((t * 120) % 560), by = 400 - Math.abs(Math.sin(t * 3.0)) * 150;
        return { kx: kx, ky: ky, neig: neig, auf: auf, blinz: blinz, hx: hx, hy: hy, bx: bx, by: by, r: 84 };
    }
    function dreh(p, L) {      // head-local point (dx, dy) -> scene point
        var s = Math.sin(L.neig), k = Math.cos(L.neig);
        return { x: L.kx + p[0] * k - p[1] * s, y: L.ky + p[0] * s + p[1] * k };
    }

    function person(g, L, maske) {
        var haut = maske ? '#fff' : '#f2c29b', hemd = maske ? '#fff' : '#e8792b', haar = maske ? '#fff' : '#5a3a22';
        // body
        g.fillStyle = hemd;
        g.beginPath(); g.moveTo(L.kx - 150, H); g.quadraticCurveTo(L.kx - 140, 330, L.kx - 50, 318);
        g.lineTo(L.kx + 50, 318); g.quadraticCurveTo(L.kx + 140, 330, L.kx + 150, H); g.closePath(); g.fill();
        if (!maske) { g.fillStyle = '#ffd23f'; g.fillRect(L.kx - 118, 400, 236, 22); }
        // arm and waving hand
        g.strokeStyle = hemd; g.lineWidth = 44; g.lineCap = 'round';
        g.beginPath(); g.moveTo(L.kx + 110, 380); g.lineTo(L.hx, L.hy + 40); g.stroke();
        g.fillStyle = haut; g.beginPath(); g.arc(L.hx, L.hy, 30, 0, 7); g.fill();
        // neck
        g.fillStyle = maske ? '#fff' : '#e3ad85'; g.fillRect(L.kx - 26, L.ky + 60, 52, 70);
        // head
        g.save(); g.translate(L.kx, L.ky); g.rotate(L.neig);
        g.fillStyle = haut;
        g.beginPath(); g.ellipse(-78, 6, 14, 22, 0, 0, 7); g.ellipse(78, 6, 14, 22, 0, 0, 7); g.fill();     // ears
        g.beginPath(); g.ellipse(0, 0, 72, L.r, 0, 0, 7); g.fill();
        g.fillStyle = haar;
        g.beginPath(); g.ellipse(0, -44, 76, 52, 0, Math.PI, 2 * Math.PI); g.fill();
        g.beginPath(); g.moveTo(-76, -44); g.quadraticCurveTo(-40, -20, 0, -46); g.quadraticCurveTo(40, -22, 76, -44); g.closePath(); g.fill();
        if (!maske) {
            // eyes
            [-28, 28].forEach(function (x) {
                if (L.blinz) {
                    g.strokeStyle = '#4a2f1d'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 13, -6); g.lineTo(x + 13, -6); g.stroke();
                } else {
                    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, -8, 15, 11, 0, 0, 7); g.fill();
                    g.fillStyle = '#2f7fc2'; g.beginPath(); g.arc(x + 2, -8, 7.5, 0, 7); g.fill();
                    g.fillStyle = '#111'; g.beginPath(); g.arc(x + 2, -8, 3.5, 0, 7); g.fill();
                    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 4, -10, 1.5, 0, 7); g.fill();
                }
                g.strokeStyle = '#4a2f1d'; g.lineWidth = 5; g.lineCap = 'round';
                g.beginPath(); g.moveTo(x - 15, -27); g.quadraticCurveTo(x, -34, x + 15, -27); g.stroke();
            });
            // nose, cheeks, mouth
            g.strokeStyle = '#c98d63'; g.lineWidth = 4; g.beginPath(); g.moveTo(-2, 2); g.quadraticCurveTo(-10, 22, 4, 24); g.stroke();
            g.fillStyle = 'rgba(240,120,110,0.45)';
            g.beginPath(); g.arc(-44, 24, 13, 0, 7); g.arc(44, 24, 13, 0, 7); g.fill();
            g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(0, 46, 24, 4 + 18 * L.auf, 0, 0, 7); g.fill();
            if (L.auf > 0.25) { g.fillStyle = '#fff'; g.fillRect(-16, 46 - (4 + 18 * L.auf) + 2, 32, 6); }
            g.strokeStyle = '#b3423f'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 46, 24, 4 + 18 * L.auf, 0, 0, 7); g.stroke();
        }
        g.restore();
    }

    // draws the scene at time t (seconds) and returns the canvas
    T.male = function (t) {
        fertig();
        var L = lage(t), g = c, i;
        // wall and floor
        var v = g.createLinearGradient(0, 0, 0, H);
        v.addColorStop(0, '#b9d4e6'); v.addColorStop(0.72, '#dfe9ee'); v.addColorStop(0.72, '#b08458'); v.addColorStop(1, '#8a6240');
        g.fillStyle = v; g.fillRect(0, 0, B, H);
        // window with sky and sun (a bright spot)
        g.fillStyle = '#fff'; g.fillRect(28, 36, 176, 150);
        v = g.createLinearGradient(0, 44, 0, 178); v.addColorStop(0, '#3d8fe0'); v.addColorStop(1, '#bfe3ff');
        g.fillStyle = v; g.fillRect(36, 44, 160, 134);
        g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(150, 84, 24, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(84, 130, 34, 13, 0, 0, 7); g.ellipse(110, 120, 22, 14, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.fillRect(113, 44, 6, 134); g.fillRect(36, 108, 160, 6);
        // shelf with books (pure colours, hard edges)
        g.fillStyle = '#6b4a2f'; g.fillRect(430, 150, 190, 10);
        var farben = ['#d7263d', '#1b998b', '#2e5fd0', '#f4b400', '#8e44ad', '#2ecc71', '#ff6f3c'];
        for (i = 0; i < 7; i++) { g.fillStyle = farben[i]; g.fillRect(440 + i * 24, 150 - 60 - (i % 3) * 12, 20, 60 + (i % 3) * 12); }
        // picture frame with stripes
        g.fillStyle = '#333'; g.fillRect(250, 30, 120, 70);
        for (i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#f5f5f5' : '#e84a5f'; g.fillRect(256 + i * 18, 36, 18, 58); }
        // plant
        g.fillStyle = '#a65a2e'; g.fillRect(52, 300, 60, 56);
        g.fillStyle = '#2f9e44';
        for (i = 0; i < 5; i++) { g.beginPath(); g.ellipse(82 + (i - 2) * 16, 262 - Math.abs(i - 2) * -10, 13, 44, (i - 2) * 0.35, 0, 7); g.fill(); }
        // lamp (second bright spot)
        g.fillStyle = '#444'; g.fillRect(586, 196, 6, 150);
        g.fillStyle = '#fff6c9'; g.beginPath(); g.moveTo(560, 200); g.lineTo(618, 200); g.lineTo(604, 168); g.lineTo(574, 168); g.closePath(); g.fill();
        // person
        person(g, L, false);
        // bouncing ball in front
        g.fillStyle = '#e63946'; g.beginPath(); g.arc(L.bx, L.by, 24, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(L.bx - 8, L.by - 8, 6, 0, 7); g.fill();
        return cv;
    };

    // black / white picture of where the person is (same moment, same camera)
    T.maske = function (t) {
        fertig();
        var L = lage(t);
        mc.setTransform(1, 0, 0, 1, 0, 0);
        mc.fillStyle = '#000'; mc.fillRect(0, 0, 320, 240);
        mc.setTransform(0.5, 0, 0, 0.5, 0, 0);
        person(mc, L, true);
        return mk;
    };

    // the face as the detection would report it: points in the camera picture, 0..1, y down
    T.gesichter = function (t) {
        var L = lage(t);
        function n(p) { var q = dreh(p, L); return { x: q.x / B, y: q.y / H }; }
        return [{
            augeL: n([-28, -8]), augeR: n([28, -8]), mund: n([0, 46]), nase: n([0, 18]),
            stirn: n([0, -L.r]), kinn: n([0, L.r]), links: n([-72, 0]), rechts: n([72, 0]),
            mundL: n([-24, 46]), mundR: n([24, 46]),
            mundAuf: L.auf, blinzL: L.blinz, blinzR: L.blinz
        }];
    };
    // the waving hand as the hand detection would report it (21 points, open hand), plus a second, lower one
    var OFFEN = [[0, 42], [-20, 28], [-34, 12], [-44, -2], [-52, -14], [-16, -6], [-20, -26], [-23, -40], [-25, -52], [-3, -10], [-3, -32], [-3, -48], [-3, -62],
        [10, -6], [14, -26], [17, -40], [19, -52], [21, 2], [29, -12], [35, -22], [40, -32]];
    T.haende = function (t) {
        var L = lage(t), zwei = Math.floor(t / 4) % 2 === 1;
        function hand(x, y, s, rechts) { return { rechts: rechts, p: OFFEN.map(function (q) { return { x: (x + q[0] * s) / B, y: (y + q[1] * Math.abs(s)) / H }; }) }; }
        var a = [hand(L.hx, L.hy, 1, true)];
        if (zwei || KK.param('zwei')) { a.push(hand(130 + 20 * Math.sin(t * 1.6), 300 - 40 * Math.abs(Math.sin(t)), -1, false)); }
        return a;
    };
    T.B = B; T.H = H;
})();
