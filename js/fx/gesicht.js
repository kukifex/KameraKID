/* KameraKID - effects of group "gesicht" (Gesichter): they need the face detection (braucht: 'gesicht').
   Two kinds: warps (the shader bends the picture around face points) and decoration (own vector drawings in
   face units, see KK.deko.insGesicht). Every effect loops over all faces and shows the plain picture without one. */
(function () {
    'use strict';
    var KK = window.KK, D = KK.deko, PI = Math.PI;
    var LINIE = '#2a1b14';                                   // the dark outline of all drawings

    // ---------------------------------------------------------------- shader helpers
    /* Face units in the shader: x along the eye line, y DOWN the face, 1 = half the face height -
       the same numbers as in the drawings. insG: uv -> face units around m; ausG: back. */
    var GL_G = `
vec2 insG(vec2 uv, vec2 m, float w, float r){
    vec2 d = (uv - m) * vec2(uSeite, 1.0) / r;
    float c = cos(w), s = sin(w);
    return vec2(d.x * c + d.y * s, d.x * s - d.y * c);
}
vec2 ausG(vec2 l, vec2 m, float w, float r){
    float c = cos(w), s = sin(w);
    return m + vec2(l.x * c + l.y * s, l.x * s - l.y * c) * r / vec2(uSeite, 1.0);
}
// magnifying glass: the shift for point l. Shows what is around zq, "st" times bigger, around za; radius rad
vec2 lupe(vec2 l, vec2 za, vec2 zq, float rad, float st, float kern){
    float r = length(l - za) / rad;
    if (r >= 1.0) { return vec2(0.0); }
    float t = smoothstep(kern, 1.0, r);
    return (1.0 - t) * (zq + (l - za) / st - l);
}
`;

    // ---------------------------------------------------------------- drawing helpers
    function klemm(x, a, b) { return x < a ? a : (x > b ? b : x); }

    // a stage point -> face units of face g
    function lok(g, p) {
        var dx = (p.x - g.kopf.x) / g.r, dy = (p.y - g.kopf.y) / g.r, cs = Math.cos(g.winkel), sn = Math.sin(g.winkel);
        return { x: dx * cs + dy * sn, y: -dx * sn + dy * cs };
    }
    // the measured points of a face in face units
    function masse(g) {
        var m = { aL: lok(g, g.augeL), aR: lok(g, g.augeR), n: lok(g, g.nase), m: lok(g, g.mund),
            mL: lok(g, g.mundL), mR: lok(g, g.mundR), b: g.b / g.r, auf: klemm(g.mundAuf || 0, 0, 1) };
        m.ay = (m.aL.y + m.aR.y) / 2;                        // height of the eye line
        m.ax = (m.aL.x + m.aR.x) / 2;
        m.ab = Math.max(0.2, m.aR.x - m.aL.x);               // distance of the eyes
        return m;
    }
    // calls fn(g, m, i) for every face with the context turned into face units
    function jedes(c, d, fn) {
        (d.g || []).forEach(function (g, i) {
            if (!(g.r > 1)) { return; }
            c.save(); D.insGesicht(c, g);
            c.lineJoin = 'round'; c.lineCap = 'round';
            fn(g, masse(g), i);
            c.restore();
        });
    }
    function mal(c, fuell, rand, breite) {
        if (fuell) { c.fillStyle = fuell; c.fill(); }
        if (rand) { c.strokeStyle = rand; c.lineWidth = breite || 0.045; c.stroke(); }
    }
    function kreis(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); }
    function oval(c, x, y, rx, ry, w) { c.beginPath(); c.ellipse(x, y, rx, ry, w || 0, 0, 2 * PI); }
    function verlauf(c, x0, y0, x1, y1, farben) {
        var v = c.createLinearGradient(x0, y0, x1, y1), i;
        for (i = 0; i < farben.length; i++) { v.addColorStop(i / (farben.length - 1), farben[i]); }
        return v;
    }
    // four-pointed sparkle
    function funkel(c, x, y, r, farbe, rand) {
        if (!(r > 0.002)) { return; }
        D.stern(c, x, y, r, 4, 0.26);
        c.fillStyle = farbe; c.fill();
        if (rand) { c.strokeStyle = rand; c.lineWidth = r * 0.14; c.stroke(); }
    }
    // closed outline of a band along a spine: pts = [[x, y, halfWidth], ...]
    function band(c, pts) {
        var n = pts.length, i, L = [], R = [];
        for (i = 0; i < n; i++) {
            var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
            var dx = b[0] - a[0], dy = b[1] - a[1], q = Math.sqrt(dx * dx + dy * dy) || 1;
            var nx = -dy / q, ny = dx / q, w = pts[i][2];
            L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
        }
        c.beginPath(); c.moveTo(L[0][0], L[0][1]);
        for (i = 1; i < n; i++) { c.lineTo(L[i][0], L[i][1]); }
        for (i = n - 1; i >= 0; i--) { c.lineTo(R[i][0], R[i][1]); }
        c.closePath();
    }
    // point on a cubic curve
    function kubik(p0, p1, p2, p3, s) {
        var u = 1 - s, a = u * u * u, b = 3 * u * u * s, cc = 3 * u * s * s, e = s * s * s;
        return [a * p0[0] + b * p1[0] + cc * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + cc * p2[1] + e * p3[1]];
    }
    // a small animal nose (rounded triangle, tip down)
    function schnauze(c, x, y, b, h, farbe) {
        c.beginPath();
        c.moveTo(x - b * 0.5, y - h * 0.45);
        c.quadraticCurveTo(x, y - h * 0.75, x + b * 0.5, y - h * 0.45);
        c.quadraticCurveTo(x + b * 0.52, y + h * 0.1, x, y + h * 0.55);
        c.quadraticCurveTo(x - b * 0.52, y + h * 0.1, x - b * 0.5, y - h * 0.45);
        c.closePath();
        mal(c, farbe, LINIE, 0.035);
        c.fillStyle = 'rgba(255,255,255,0.55)';
        oval(c, x - b * 0.16, y - h * 0.28, b * 0.16, h * 0.1, -0.3); c.fill();
    }
    // a ring of fur tufts between the radii ri and ra (ellipse sx, sy around cx, cy)
    function zotteln(c, cx, cy, sx, sy, ri, ra, n, phase, t) {
        var i, st = 2 * PI / n;
        function pt(a, r) { return [cx + Math.cos(a) * r * sx, cy + Math.sin(a) * r * sy]; }
        c.beginPath();
        for (i = 0; i < n; i++) {
            var a0 = phase + i * st, wip = 0.05 * Math.sin(t * 2.3 + i * 1.7);
            var p0 = pt(a0, ri), k1 = pt(a0 + st * 0.12, ri + (ra - ri) * 0.8), sp = pt(a0 + st * 0.5 + wip, ra);
            var k2 = pt(a0 + st * 0.8, ri + (ra - ri) * 0.4), p2 = pt(a0 + st, ri);
            if (!i) { c.moveTo(p0[0], p0[1]); }
            c.quadraticCurveTo(k1[0], k1[1], sp[0], sp[1]);
            c.quadraticCurveTo(k2[0], k2[1], p2[0], p2[1]);
        }
        c.closePath();
    }
    // soft round dots (cached little pictures) for fire, smoke and light
    var flecken = {};
    function fleck(farbe) {
        var f = flecken[farbe];
        if (!f) {
            f = flecken[farbe] = document.createElement('canvas'); f.width = f.height = 64;
            var x = f.getContext('2d'), v = x.createRadialGradient(32, 32, 0, 32, 32, 32);
            v.addColorStop(0, 'rgba(' + farbe + ',1)'); v.addColorStop(0.45, 'rgba(' + farbe + ',0.5)'); v.addColorStop(1, 'rgba(' + farbe + ',0)');
            x.fillStyle = v; x.fillRect(0, 0, 64, 64);
        }
        return f;
    }
    function rausSpringen(u) {                               // 0..1 with a little overshoot
        u = klemm(u, 0, 1);
        var a = 1.70158, v = u - 1;
        return 1 + (a + 1) * v * v * v + a * v * v;
    }

    var PLAIN = 'vec4 effekt(vec2 uv){ return vec4(bild(uv).rgb, 1.0); }';
    var REGENBOGEN = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#0a84ff', '#bf5af2'];
    var SPRUCH = ['😀', '🍕', '🦖', '🚀', '💩', '🎵', '❤️', '🐶', '🍦', '⚽', '🌈', '🦄', '🍌', '👻', '⭐', '🎈', '🐸', '🍭', '🚗', '🎂'];

    KK.fx.reg('gesicht', [
        // ============================================================ warps
        {
            id: 'riesenaugen', n: 'Riesen-Augen', bild: '👀', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec2 q = uv;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            vec2 l = insG(uv, uKopf[i], uWinkel[i], R);
            vec2 a = insG(uAugeL[i], uKopf[i], uWinkel[i], R), b = insG(uAugeR[i], uKopf[i], uWinkel[i], R);
            float halb = max(0.5 * distance(a, b), 0.05);
            vec2 aus = (b - a) / (2.0 * halb) * halb * 0.42;          // the big eyes move apart a little
            float rad = halb * 2.1;
            vec2 s = l + lupe(l, a - aus, a, rad, 3.0, 0.5) + lupe(l, b + aus, b, rad, 3.0, 0.5);
            if (length(l) < 3.0) { q = ausG(s, uKopf[i], uWinkel[i], R); }
        }
    }
    return vec4(bild(q).rgb, 1.0);
}`
        },
        {
            id: 'riesenmund', n: 'Riesen-Mund', bild: '👄', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec2 q = uv;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            float auf = clamp(uMundAuf[i], 0.0, 1.0);
            vec2 l = insG(uv, uMund[i], uWinkel[i], R);
            vec2 rad = vec2(0.74, 0.54) * (1.0 + 0.22 * auf);
            float r = length(l / rad);
            if (r < 1.0) {
                float st = 2.0 + 0.9 * auf;
                float f = mix(1.0 / st, 1.0, smoothstep(0.45, 1.0, r));
                q = ausG(l * f, uMund[i], uWinkel[i], R);
            }
        }
    }
    return vec4(bild(q).rgb, 1.0);
}`
        },
        {
            id: 'dickebacken', n: 'Dicke Backen', bild: '🐹', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec2 q = uv;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            vec2 l = insG(uv, uMund[i], uWinkel[i], R);               // around the mouth
            float st = 2.2 + 0.35 * sin(uZeit * 2.4 + float(i) * 2.0); // puffing
            vec2 s = l;
            s += lupe(l, vec2(-0.72, -0.08), vec2(-0.55, -0.12), 0.57, st, 0.4);
            s += lupe(l, vec2(0.72, -0.08), vec2(0.55, -0.12), 0.57, st, 0.4);
            if (length(l) < 2.0) { q = ausG(s, uMund[i], uWinkel[i], R); }
        }
    }
    return vec4(bild(q).rgb, 1.0);
}`
        },
        {
            id: 'minigesicht', n: 'Mini-Gesicht', bild: '👶', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec2 q = uv;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            float fb = uKopfB[i] / R;                                 // half the face width in face units
            vec2 l = insG(uv, uNase[i], uWinkel[i], R);               // everything shrinks towards the nose
            float r = length(l / vec2(fb * 0.94, 0.84));
            if (r < 1.0) {
                float f = 1.0 + 2.1 * (1.0 - r) * (1.0 - r);
                q = ausG(l * f, uNase[i], uWinkel[i], R);
            }
        }
    }
    return vec4(bild(q).rgb, 1.0);
}`
        },
        {
            id: 'alien', n: 'Alien', bild: '🛸', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec2 q = uv;
    float haut = 0.0;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            vec2 l = insG(uv, uKopf[i], uWinkel[i], R);
            float oben = 1.0 - smoothstep(-0.9, -0.15, l.y);
            float unten = smoothstep(0.1, 1.0, l.y) * (1.0 - smoothstep(0.98, 1.45, l.y));
            float seit = 1.0 - smoothstep(0.2, 1.6, abs(l.x));
            float schmal = 1.0 - smoothstep(0.95, 1.7, abs(l.x));     // only the head grows tall, not the room
            vec2 s = l;
            s.x *= 1.0 + (0.75 * unten - 0.24 * oben) * seit;         // wide skull, narrow chin
            if (l.y < -0.3) { s.y = l.y - (l.y + 0.3) * 0.4 * schmal; }   // tall skull
            float fern = smoothstep(1.4, 2.1, length(l * vec2(0.85, 0.75)));
            s = mix(s, l, fern);
            if (fern < 1.0) { q = ausG(s, uKopf[i], uWinkel[i], R); }
            haut = max(haut, 1.0 - smoothstep(0.84, 1.0, length((s - vec2(0.0, -0.1)) / vec2(0.97, 1.16))));
        }
    }
    vec3 c = bild(q).rgb;
    vec3 gruen = (0.22 + 0.9 * hell(c)) * vec3(0.58, 0.86, 0.66);
    c = mix(c, gruen, 0.85 * haut);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                jedes(c, d, function (g, m) {
                    var zu = 1 - 0.85 * klemm(Math.max(g.blinzL, g.blinzR), 0, 1), la = m.ab * 0.47;
                    [[m.aL, -1], [m.aR, 1]].forEach(function (e) {
                        var s = e[1];
                        c.save(); c.translate(e[0].x + s * la * 0.16, e[0].y + 0.01); c.rotate(-s * 0.38);
                        c.beginPath();
                        c.moveTo(-s * la, 0.03);
                        c.bezierCurveTo(-s * la * 0.5, -0.24 * zu, s * la * 0.55, -0.27 * zu, s * la * 1.05, -0.05);
                        c.bezierCurveTo(s * la * 0.6, 0.2 * zu, -s * la * 0.4, 0.2 * zu, -s * la, 0.03);
                        c.closePath();
                        mal(c, verlauf(c, 0, -0.25, 0, 0.2, ['#000', '#10241c']), '#0b3a26', 0.035);
                        if (zu > 0.5) {
                            c.fillStyle = 'rgba(255,255,255,0.85)';
                            oval(c, -s * la * 0.25, -0.08, la * 0.2, 0.045, -0.3 * s); c.fill();
                            c.fillStyle = 'rgba(190,255,220,0.55)';
                            kreis(c, s * la * 0.4, 0.04, 0.03); c.fill();
                        }
                        c.restore();
                    });
                });
            }
        },
        {
            id: 'wackelkopf', n: 'Wackelkopf', bild: '😵', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            vec2 l = insG(uv, uKopf[i], uWinkel[i], R);
            vec2 kinn = vec2(0.0, 1.0);
            vec2 p = l - kinn;                                        // the head grows from the chin
            float nick = 0.13 * sin(uZeit * 3.4 + float(i) * 1.9);
            vec2 pn = dreh(nick) * p;
            pn.y *= 1.0 + 0.05 * sin(uZeit * 6.8 + float(i));
            vec2 gross = kinn + pn / 1.6;                             // where the big head reads the picture
            float e = length((gross - vec2(0.0, -0.1)) / vec2(1.3, 1.26));
            if (e < 1.0) {                                            // the big head lies on top of the untouched picture
                c = mix(bild(ausG(gross, uKopf[i], uWinkel[i], R)).rgb, c, smoothstep(0.86, 1.0, e));
            }
        }
    }
    return vec4(c, 1.0);
}`
        },
        {
            id: 'drittesauge', n: 'Drittes Auge', bild: '👁️', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            vec2 augen = (uAugeL[i] + uAugeR[i]) * 0.5;
            vec2 ziel = mix(augen, uStirn[i], 0.50);                  // the forehead
            vec2 l = insG(uv, ziel, uWinkel[i], R);
            float gr = 2.0 + 0.12 * sin(uZeit * 2.0);
            float e = length(l / vec2(0.46, 0.29));
            c += vec3(0.30, 0.75, 1.0) * 0.30 * smoothstep(0.75, 1.0, e) * (1.0 - smoothstep(1.0, 1.35, e)) * (0.7 + 0.3 * sin(uZeit * 4.0));      // it glows
            if (e < 1.0) {
                vec3 auge = bild(ausG(l / gr, uAugeL[i], uWinkel[i], R)).rgb;
                c = mix(c, auge, 1.0 - smoothstep(0.6, 1.0, e));
            }
        }
    }
    return vec4(c, 1.0);
}`
        },
        {
            id: 'gesichtertausch', n: 'Gesichter-Tausch', bild: '🔁', braucht: 'gesicht',
            frag: GL_G + `
// the face ellipse of face A shows face B (kopfueber: A itself, upside down)
// mA, mB: the middle between eyes and mouth (uv) - the faces are laid on each other there
vec3 tausch(vec3 c, vec2 uv, vec2 kA, vec2 mA, float wA, float rA, float bA, vec2 kB, vec2 mB, float wB, float rB, float bB, float kopfueber){
    rA = max(rA, 0.001); rB = max(rB, 0.001);
    vec2 n = (insG(uv, kA, wA, rA) - insG(mA, kA, wA, rA)) / vec2(bA / rA * 0.86, 0.76);
    float e = length(n);
    if (e >= 1.0) { return c; }
    vec2 s = n * vec2(bB / rB * 0.86, 0.76);
    if (kopfueber > 0.5) { s = -s; }
    vec3 neu = bild(ausG(insG(mB, kB, wB, rB) + s, kB, wB, rB)).rgb;
    return mix(c, neu, 1.0 - smoothstep(0.68, 1.0, e));
}
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    vec2 m0 = 0.25 * (uAugeL[0] + uAugeR[0]) + 0.5 * uMund[0];
    vec2 m1 = 0.25 * (uAugeL[1] + uAugeR[1]) + 0.5 * uMund[1];
    if (uGesichter > 1.5) {
        c = tausch(c, uv, uKopf[0], m0, uWinkel[0], uKopfR[0], uKopfB[0], uKopf[1], m1, uWinkel[1], uKopfR[1], uKopfB[1], 0.0);
        c = tausch(c, uv, uKopf[1], m1, uWinkel[1], uKopfR[1], uKopfB[1], uKopf[0], m0, uWinkel[0], uKopfR[0], uKopfB[0], 0.0);
    } else if (uGesichter > 0.5) {
        c = tausch(c, uv, uKopf[0], m0, uWinkel[0], uKopfR[0], uKopfB[0], uKopf[0], m0, uWinkel[0], uKopfR[0], uKopfB[0], 1.0);
    }
    return vec4(c, 1.0);
}`
        },
        {
            id: 'gesichtueberall', n: 'Gesicht überall', bild: '👥', braucht: 'gesicht',
            frag: GL_G + `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    if (uGesichter < 0.5) { return vec4(c, 1.0); }
    float zh = 0.27;                                                  // height of one wallpaper cell
    vec2 zelle = vec2(zh * 0.84, zh);
    vec2 lauf = vec2(uZeit * 0.02, uZeit * 0.012);                    // the wallpaper drifts slowly
    vec2 g = (mitte(uv) + lauf) / zelle;
    g.x += 0.5 * mod(floor(g.y), 2.0);                                // every second row is shifted
    vec2 id = floor(g);
    vec2 f = (fract(g) - 0.5) * zelle;
    vec2 ort = zurueck((id + 0.5 - vec2(0.5 * mod(id.y, 2.0), 0.0)) * zelle - lauf);   // middle of this cell (uv)
    float platz = 1.0;                                                // cells near a real head shrink away
    for (int j = 0; j < 2; j++) {
        if (float(j) < uGesichter) {
            float Rj = max(uKopfR[j], 0.001);
            vec2 h = insG(ort, uKopf[j], uWinkel[j], Rj) - vec2(0.0, -0.1);
            float nah = 0.47 * zh / Rj;                               // size of a wallpaper face in units of this head
            platz = min(platz, smoothstep(0.92, 1.12, length(h / vec2(1.15 + nah, 1.3 + nah))));
        }
    }
    float zwei = (uGesichter > 1.5 && mod(id.x + id.y, 2.0) > 0.5) ? 1.0 : 0.0;
    vec2 k = mix(uKopf[0], uKopf[1], zwei);
    float w = mix(uWinkel[0], uWinkel[1], zwei);
    float R = max(mix(uKopfR[0], uKopfR[1], zwei), 0.001);
    float fb = mix(uKopfB[0], uKopfB[1], zwei) / R;
    float wink = 0.3 * sin(uZeit * 2.2 + zufall(id) * TAU) + TAU * (1.0 - smoothstep(0.0, 0.7, uTippZeit));
    if (platz < 0.02) { return vec4(c, 1.0); }
    vec2 l = dreh(wink) * f / (zh * 0.4 * platz);
    l.y = -l.y;
    float e = length((l - vec2(0.0, -0.06)) / vec2(fb * 1.1, 1.12));
    vec3 kopf = bild(ausG(l, k, w, R)).rgb;
    vec3 bunt = hsv2rgb(vec3(zufall(id + 7.0), 0.45, 1.0));
    vec3 marke = mix(bunt, kopf, 1.0 - smoothstep(0.84, 0.9, e));     // the face with a coloured sticker rim
    return vec4(mix(c, marke, 1.0 - smoothstep(0.97, 1.03, e)), 1.0);
}`
        },

        // ============================================================ decoration
        {
            id: 'clownsnase', n: 'Clownsnase', bild: '🤡', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m) {
                    // two curly tufts at the sides of the head
                    [-1, 1].forEach(function (s) {
                        var x0 = s * (m.b + 0.02), i;
                        var bl = [[0.08, -0.74, 0.2], [0.3, -0.62, 0.24], [0.14, -0.44, 0.24], [0.42, -0.36, 0.23], [0.2, -0.18, 0.23], [0.44, -0.1, 0.2], [0.14, 0.04, 0.18], [0.34, 0.1, 0.15]];
                        c.strokeStyle = '#8a2a00'; c.lineWidth = 0.09;
                        for (i = 0; i < bl.length; i++) { kreis(c, x0 + s * bl[i][0], bl[i][1], bl[i][2]); c.stroke(); }
                        for (i = 0; i < bl.length; i++) {
                            kreis(c, x0 + s * bl[i][0], bl[i][1], bl[i][2]);
                            c.fillStyle = i % 2 ? '#ff7a1a' : '#ff5a12'; c.fill();
                        }
                        c.strokeStyle = '#ffc24a'; c.lineWidth = 0.035;
                        for (i = 0; i < bl.length; i++) {                 // curls
                            c.beginPath(); c.arc(x0 + s * bl[i][0], bl[i][1], bl[i][2] * 0.55, i * 1.3, i * 1.3 + 4.0); c.stroke();
                            c.beginPath(); c.arc(x0 + s * bl[i][0] + 0.02, bl[i][1] + 0.01, bl[i][2] * 0.22, i * 1.3 + 2.0, i * 1.3 + 5.5); c.stroke();
                        }
                    });
                    // small hat, a bit askew
                    c.save(); c.translate(0.16, -0.86); c.rotate(0.2);
                    c.beginPath(); c.moveTo(-0.27, 0.0); c.lineTo(-0.31, -0.5); c.lineTo(0.31, -0.5); c.lineTo(0.27, 0.0); c.closePath();
                    mal(c, verlauf(c, -0.3, 0, 0.3, 0, ['#3a49c9', '#5d6cf0', '#2f3aa8']), LINIE, 0.045);
                    oval(c, 0, -0.5, 0.31, 0.07); mal(c, '#7482ff', LINIE, 0.04);
                    c.beginPath(); c.moveTo(-0.28, -0.17); c.lineTo(0.28, -0.17); c.lineTo(0.275, -0.04); c.lineTo(-0.275, -0.04); c.closePath();
                    mal(c, '#ffd23f', LINIE, 0.03);
                    oval(c, 0, 0.0, 0.47, 0.085); mal(c, '#3a49c9', LINIE, 0.045);
                    var i;                                                 // a flower in the hat band
                    for (i = 0; i < 5; i++) { kreis(c, 0.2 + 0.075 * Math.cos(i * 1.257), -0.2 + 0.075 * Math.sin(i * 1.257), 0.055); mal(c, '#fff', LINIE, 0.02); }
                    kreis(c, 0.2, -0.2, 0.045); mal(c, '#ff3b30', LINIE, 0.02);
                    c.restore();
                    // the nose
                    kreis(c, m.n.x, m.n.y, 0.2);
                    var v = c.createRadialGradient(m.n.x - 0.06, m.n.y - 0.07, 0.02, m.n.x, m.n.y, 0.2);
                    v.addColorStop(0, '#ff6b6b'); v.addColorStop(1, '#d90f25');
                    mal(c, v, '#7a0714', 0.04);
                    c.fillStyle = 'rgba(255,255,255,0.8)'; oval(c, m.n.x - 0.07, m.n.y - 0.08, 0.06, 0.04, -0.6); c.fill();
                });
            }
        },
        {
            id: 'schnurrbart', n: 'Schnurrbart und Brille', bild: '👓', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m) {
                    var r = Math.min(0.27, m.ab * 0.42), i;
                    // glasses
                    c.strokeStyle = '#1c1512'; c.lineWidth = 0.055;
                    c.beginPath(); c.moveTo(m.aL.x + r, m.aL.y - 0.03); c.quadraticCurveTo(m.ax, m.ay - 0.13, m.aR.x - r, m.aR.y - 0.03); c.stroke();
                    c.beginPath(); c.moveTo(m.aL.x - r, m.aL.y - 0.02); c.lineTo(-m.b - 0.04, m.aL.y - 0.08); c.stroke();
                    c.beginPath(); c.moveTo(m.aR.x + r, m.aR.y - 0.02); c.lineTo(m.b + 0.04, m.aR.y - 0.08); c.stroke();
                    [m.aL, m.aR].forEach(function (a) {
                        kreis(c, a.x, a.y, r); mal(c, 'rgba(170,220,255,0.22)', '#1c1512', 0.06);
                        c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 0.04;
                        c.beginPath(); c.arc(a.x, a.y, r * 0.68, PI * 1.08, PI * 1.42); c.stroke();
                        c.beginPath(); c.arc(a.x, a.y, r * 0.68, PI * 1.5, PI * 1.56); c.stroke();
                    });
                    // moustache with curled tips
                    var y = m.n.y + (m.m.y - m.n.y) * 0.36, x = (m.n.x + m.m.x) / 2;
                    c.save(); c.translate(x, y);
                    [-1, 1].forEach(function (s) {
                        c.beginPath();
                        c.moveTo(0, -0.045);
                        c.bezierCurveTo(s * 0.07, -0.15, s * 0.27, -0.14, s * 0.36, -0.03);
                        c.bezierCurveTo(s * 0.43, 0.05, s * 0.55, 0.03, s * 0.55, -0.1);
                        c.bezierCurveTo(s * 0.55, -0.16, s * 0.49, -0.17, s * 0.475, -0.12);
                        c.bezierCurveTo(s * 0.62, -0.22, s * 0.7, -0.02, s * 0.57, 0.09);
                        c.bezierCurveTo(s * 0.46, 0.17, s * 0.33, 0.13, s * 0.26, 0.09);
                        c.bezierCurveTo(s * 0.17, 0.15, s * 0.06, 0.13, 0, 0.05);
                        c.closePath();
                        mal(c, verlauf(c, 0, -0.15, 0, 0.15, ['#6a3d1c', '#3b2010']), '#1c0e06', 0.035);
                        c.strokeStyle = 'rgba(190,130,80,0.7)'; c.lineWidth = 0.02;
                        for (i = 0; i < 3; i++) {
                            c.beginPath(); c.moveTo(s * (0.06 + i * 0.09), -0.03 + i * 0.01);
                            c.quadraticCurveTo(s * (0.14 + i * 0.09), -0.07 + i * 0.015, s * (0.2 + i * 0.09), 0.0 + i * 0.012); c.stroke();
                        }
                    });
                    c.restore();
                });
            }
        },
        {
            id: 'krone', n: 'Krone', bild: '👑', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m, nr) {
                    var sp = [[-0.8, -1.42], [-0.4, -1.6], [0, -1.72], [0.4, -1.6], [0.8, -1.42]], i;
                    c.beginPath();
                    c.moveTo(-0.68, -0.84);
                    c.quadraticCurveTo(0, -0.66, 0.68, -0.84);
                    c.lineTo(sp[4][0], sp[4][1]); c.lineTo(0.58, -1.12);
                    c.lineTo(sp[3][0], sp[3][1]); c.lineTo(0.2, -1.16);
                    c.lineTo(sp[2][0], sp[2][1]); c.lineTo(-0.2, -1.16);
                    c.lineTo(sp[1][0], sp[1][1]); c.lineTo(-0.58, -1.12);
                    c.lineTo(sp[0][0], sp[0][1]);
                    c.closePath();
                    mal(c, verlauf(c, 0, -1.7, 0, -0.7, ['#fff3a0', '#ffd23f', '#f5a800', '#c98200']), '#6b3f00', 0.05);
                    // the band
                    c.beginPath(); c.moveTo(-0.7, -1.02); c.quadraticCurveTo(0, -0.85, 0.7, -1.02);
                    c.strokeStyle = '#a86a00'; c.lineWidth = 0.03; c.stroke();
                    c.beginPath(); c.moveTo(-0.6, -0.9); c.quadraticCurveTo(0, -0.74, 0.6, -0.9);
                    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 0.025; c.stroke();
                    // jewels
                    c.beginPath(); c.moveTo(0, -0.97); c.lineTo(0.085, -0.855); c.lineTo(0, -0.74); c.lineTo(-0.085, -0.855); c.closePath();
                    mal(c, '#e8243c', '#6b0a17', 0.025);
                    c.fillStyle = 'rgba(255,255,255,0.7)'; kreis(c, -0.025, -0.89, 0.02); c.fill();
                    [[-0.32, -0.9, '#2f7dff'], [0.32, -0.9, '#2f7dff'], [-0.56, -0.96, '#22c55e'], [0.56, -0.96, '#22c55e']].forEach(function (j) {
                        kreis(c, j[0], j[1], 0.055); mal(c, j[2], '#12233f', 0.025);
                        c.fillStyle = 'rgba(255,255,255,0.75)'; kreis(c, j[0] - 0.018, j[1] - 0.02, 0.016); c.fill();
                    });
                    for (i = 0; i < 5; i++) {                              // balls on the points
                        kreis(c, sp[i][0], sp[i][1], i === 2 ? 0.085 : 0.07);
                        mal(c, i === 2 ? '#e8243c' : '#ffe680', '#6b3f00', 0.035);
                        c.fillStyle = 'rgba(255,255,255,0.8)'; kreis(c, sp[i][0] - 0.025, sp[i][1] - 0.025, 0.02); c.fill();
                    }
                    // sparkles that come and go
                    var orte = [[-0.8, -1.42], [0.4, -1.6], [0, -0.86], [-0.3, -1.25], [0.62, -1.05], [0, -1.72]];
                    for (i = 0; i < orte.length; i++) {
                        var w = Math.sin(d.t * 2.6 + i * 2.3 + nr), gr = w > 0 ? w * w * 0.2 : 0;
                        c.save(); c.translate(orte[i][0], orte[i][1]); c.rotate(d.t * 0.8 + i);
                        funkel(c, 0, 0, gr, '#ffffff', 'rgba(255,200,60,0.9)');
                        c.restore();
                    }
                });
            }
        },
        {
            id: 'pirat', n: 'Pirat', bild: '⚓', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m) {
                    // strap of the eye patch (runs under the hat)
                    var a = m.aR, px = a.x + 0.02, py = a.y + 0.02;
                    c.strokeStyle = '#17120f'; c.lineWidth = 0.05;
                    c.beginPath(); c.moveTo(-m.b * 0.72, -0.74); c.lineTo(px, py - 0.1); c.lineTo(m.b + 0.02, py + 0.1); c.stroke();
                    // red headscarf under the hat
                    c.beginPath();
                    c.moveTo(-m.b - 0.03, -0.5); c.quadraticCurveTo(0, -0.72, m.b + 0.03, -0.5);
                    c.lineTo(m.b + 0.02, -0.86); c.lineTo(-m.b - 0.02, -0.86); c.closePath();
                    mal(c, '#d62839', '#5e0b16', 0.04);
                    c.fillStyle = '#fff';
                    [-0.6, -0.3, 0, 0.3, 0.6].forEach(function (x) { kreis(c, x, -0.69 + 0.1 * (1 - x * x * 2.2) * 0.4, 0.035); c.fill(); });
                    // tricorn hat
                    c.beginPath();
                    c.moveTo(-1.3, -0.98);
                    c.quadraticCurveTo(-0.62, -0.66, 0, -0.72);
                    c.quadraticCurveTo(0.62, -0.66, 1.3, -0.98);
                    c.bezierCurveTo(0.98, -1.3, 0.52, -1.7, 0, -1.72);
                    c.bezierCurveTo(-0.52, -1.7, -0.98, -1.3, -1.3, -0.98);
                    c.closePath();
                    mal(c, verlauf(c, 0, -1.72, 0, -0.7, ['#3d4658', '#232936', '#161a23']), '#0b0d12', 0.05);
                    c.beginPath();                                         // golden border
                    c.moveTo(-1.1, -1.02); c.bezierCurveTo(-0.86, -1.24, -0.46, -1.57, 0, -1.59);
                    c.bezierCurveTo(0.46, -1.57, 0.86, -1.24, 1.1, -1.02);
                    c.strokeStyle = '#f5b301'; c.lineWidth = 0.05; c.stroke();
                    D.stern(c, 0, -1.12, 0.2); mal(c, '#ffd23f', '#6b3f00', 0.035);
                    // eye patch
                    c.beginPath();
                    c.moveTo(px - 0.25, py - 0.14); c.quadraticCurveTo(px, py - 0.2, px + 0.25, py - 0.14);
                    c.bezierCurveTo(px + 0.26, py + 0.12, px + 0.12, py + 0.24, px, py + 0.24);
                    c.bezierCurveTo(px - 0.12, py + 0.24, px - 0.26, py + 0.12, px - 0.25, py - 0.14);
                    c.closePath();
                    mal(c, '#1d1917', '#000', 0.035);
                    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 0.03;
                    c.beginPath(); c.moveTo(px - 0.16, py - 0.07); c.quadraticCurveTo(px - 0.17, py + 0.06, px - 0.08, py + 0.14); c.stroke();
                    // earring
                    var ex = -m.b - 0.07, ey = 0.34;
                    c.beginPath(); c.arc(ex, ey, 0.1, 0, 2 * PI); c.strokeStyle = '#6b3f00'; c.lineWidth = 0.08; c.stroke();
                    c.beginPath(); c.arc(ex, ey, 0.1, 0, 2 * PI); c.strokeStyle = '#ffd23f'; c.lineWidth = 0.045; c.stroke();
                    c.beginPath(); c.arc(ex, ey, 0.1, PI * 1.1, PI * 1.5); c.strokeStyle = '#fff6c0'; c.lineWidth = 0.02; c.stroke();
                });
            }
        },
        {
            id: 'katze', n: 'Katze', bild: '🐱', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m) {
                    var zuck = 0.05 * Math.max(0, Math.sin(d.t * 1.7)) * Math.sin(d.t * 17);   // an ear twitches now and then
                    [-1, 1].forEach(function (s) {
                        c.save(); c.translate(s * 0.56, -0.8); c.rotate(s < 0 ? zuck : 0);
                        c.beginPath();
                        c.moveTo(-s * 0.36, -0.14);
                        c.quadraticCurveTo(-s * 0.02, -0.5, s * 0.3, -0.76);
                        c.quadraticCurveTo(s * 0.46, -0.3, s * 0.36, 0.2);
                        c.closePath();
                        mal(c, '#3a3a44', '#15151a', 0.05);
                        c.beginPath();
                        c.moveTo(-s * 0.12, -0.16);
                        c.quadraticCurveTo(s * 0.08, -0.4, s * 0.24, -0.56);
                        c.quadraticCurveTo(s * 0.33, -0.25, s * 0.27, 0.02);
                        c.closePath();
                        mal(c, '#ff9db8');
                        c.restore();
                    });
                    // whiskers
                    var nx = m.n.x, ny = m.n.y + 0.02;
                    [-1, 1].forEach(function (s) {
                        [-0.1, 0.03, 0.16].forEach(function (dy, k) {
                            c.beginPath(); c.moveTo(nx + s * 0.24, ny + 0.08 + dy * 0.4);
                            c.quadraticCurveTo(nx + s * 0.6, ny + 0.04 + dy * 1.1, nx + s * (m.b + 0.42 - (k === 1 ? 0 : 0.08)), ny + dy * 2.2 + 0.02);
                            c.strokeStyle = '#2a2a30'; c.lineWidth = 0.055; c.stroke();
                            c.strokeStyle = '#fff'; c.lineWidth = 0.028; c.stroke();
                        });
                    });
                    // nose and mouth line
                    c.strokeStyle = '#2a1b14'; c.lineWidth = 0.035;
                    c.beginPath(); c.moveTo(nx, ny + 0.05); c.lineTo(nx, ny + 0.15);
                    c.moveTo(nx - 0.15, ny + 0.17); c.quadraticCurveTo(nx - 0.07, ny + 0.26, nx, ny + 0.15);
                    c.quadraticCurveTo(nx + 0.07, ny + 0.26, nx + 0.15, ny + 0.17); c.stroke();
                    schnauze(c, nx, ny, 0.24, 0.17, '#ff7fa3');
                });
            }
        },
        {
            id: 'hase', n: 'Hase', bild: '🐰', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                var z = d.z; z.ohr = z.ohr || [];
                var dt = Math.min(d.dt || 0.016, 0.07);
                jedes(c, d, function (g, m, nr) {
                    // the ears hang towards the ground when the head tilts, and swing a little
                    var o = z.ohr[nr] = z.ohr[nr] || { a: g.winkel * 2.8, v: 0 };
                    var ziel = klemm(g.winkel * 2.8, -1.7, 1.7), n = 2, k;
                    for (k = 0; k < n; k++) { o.v += ((ziel - o.a) * 70 - o.v * 6) * dt / n; o.a += o.v * dt / n; }
                    [-1, 1].forEach(function (s) {
                        var bieg = o.a * (s * o.a > 0 ? 1.25 : 0.8) + 0.05 * Math.sin(d.t * 2 + s);
                        var pts = [], x = s * 0.36, y = -0.8, a = s * 0.2, i, N = 14;
                        for (i = 0; i <= N; i++) {
                            var u = i / N;
                            pts.push([x, y, Math.pow(Math.max(0, Math.sin(PI * (0.16 + 0.84 * u))), 0.6)]);
                            a += bieg * 2 * u / N;
                            x += Math.sin(a) * 1.45 / N; y -= Math.cos(a) * 1.45 / N;
                        }
                        band(c, pts.map(function (p) { return [p[0], p[1], p[2] * 0.25]; }));
                        mal(c, '#f6f1ea', '#5a4a44', 0.05);
                        band(c, pts.slice(2, N - 1).map(function (p) { return [p[0], p[1], p[2] * 0.12]; }));
                        mal(c, '#ffb3c8');
                    });
                    // teeth and nose
                    var w = 0.11, h = 0.2, x0 = m.m.x, y0 = m.m.y - 0.03;
                    [-1, 0].forEach(function (s) {
                        D.rund(c, x0 + s * w + (s ? -0.005 : 0.005), y0, w, h, 0.035);
                        mal(c, '#fffdf4', '#5a4a44', 0.03);
                    });
                    schnauze(c, m.n.x, m.n.y + 0.02, 0.22, 0.15, '#ff8fb0');
                    c.fillStyle = 'rgba(90,74,68,0.7)';
                    [-1, 1].forEach(function (s) {
                        [[0.2, 0.1], [0.3, 0.16], [0.21, 0.22]].forEach(function (q) { kreis(c, m.n.x + s * q[0], m.n.y + q[1], 0.02); c.fill(); });
                    });
                });
            }
        },
        {
            id: 'roboterhelm', n: 'Roboter-Helm', bild: '🤖', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m, nr) {
                    var ye = m.ay, puls = 0.5 + 0.5 * Math.sin(d.t * 3.2 + nr), i;
                    var vo = ye - 0.25, vu = ye + 0.17, nu = Math.max(m.n.y + 0.14, vu + 0.12);
                    // ear pieces and antenna
                    [-1, 1].forEach(function (s) { D.rund(c, s * 1.27 - 0.11, -0.32, 0.22, 0.62, 0.06); mal(c, '#8d99a6', '#0e1216', 0.045); });
                    c.strokeStyle = '#0e1216'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(0, -1.45); c.lineTo(0, -1.85); c.stroke();
                    c.strokeStyle = '#9aa5b1'; c.lineWidth = 0.04; c.stroke();
                    kreis(c, 0, -1.9, 0.09); mal(c, Math.sin(d.t * 5) > 0 ? '#ff4d4d' : '#8a1f1f', '#0e1216', 0.035);
                    // the helmet with an opening for eyes and nose
                    c.beginPath();
                    c.moveTo(-0.72, -1.48); c.lineTo(0.72, -1.48); c.lineTo(1.16, -1.04); c.lineTo(1.2, 0.36);
                    c.lineTo(0.84, 1.2); c.lineTo(-0.84, 1.2); c.lineTo(-1.2, 0.36); c.lineTo(-1.16, -1.04); c.closePath();
                    c.moveTo(-0.76, vo); c.lineTo(-0.8, vu); c.lineTo(-0.3, nu); c.lineTo(0.3, nu); c.lineTo(0.8, vu); c.lineTo(0.76, vo); c.closePath();
                    c.fillStyle = verlauf(c, -1.2, -1.4, 1.0, 1.2, ['#66727f', '#3d4753', '#252c35']); c.fill('evenodd');
                    c.strokeStyle = '#0e1216'; c.lineWidth = 0.05; c.stroke();
                    // seams
                    c.strokeStyle = 'rgba(10,14,18,0.75)'; c.lineWidth = 0.025;
                    c.beginPath(); c.moveTo(-1.16, -0.72); c.lineTo(1.16, -0.72);
                    c.moveTo(-1.2, 0.36); c.lineTo(-0.8, vu); c.moveTo(1.2, 0.36); c.lineTo(0.8, vu); c.stroke();
                    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 0.03;
                    c.beginPath(); c.moveTo(-0.66, -1.4); c.lineTo(0.66, -1.4); c.lineTo(1.06, -1.0); c.stroke();
                    // bolts
                    [[-0.98, -0.9], [0.98, -0.9], [-1.02, 0.3], [1.02, 0.3], [-0.74, 1.04], [0.74, 1.04], [-0.6, -1.3], [0.6, -1.3]].forEach(function (b) {
                        kreis(c, b[0], b[1], 0.055); mal(c, '#b8c2cc', '#0e1216', 0.025);
                        c.beginPath(); c.moveTo(b[0] - 0.03, b[1] - 0.03); c.lineTo(b[0] + 0.03, b[1] + 0.03); c.strokeStyle = '#3d4753'; c.lineWidth = 0.02; c.stroke();
                    });
                    // little lamps on the forehead
                    ['#34c759', '#ffd60a', '#ff3b30'].forEach(function (f, k) {
                        var an = Math.floor(d.t * 2 + nr) % 3 === k;
                        kreis(c, -0.18 + k * 0.18, -1.02, 0.055); c.globalAlpha = an ? 1 : 0.35; mal(c, f); c.globalAlpha = 1; mal(c, null, '#0e1216', 0.025);
                    });
                    // glowing visor band over the eyes
                    c.beginPath(); c.moveTo(-0.76, vo); c.lineTo(-0.8, vu); c.lineTo(0.8, vu); c.lineTo(0.76, vo); c.closePath();
                    c.fillStyle = 'rgba(0,225,255,' + (0.22 + 0.2 * puls) + ')'; c.fill();
                    var sx = 0.62 * Math.sin(d.t * 2.1 + nr), v = c.createLinearGradient(sx - 0.3, 0, sx + 0.3, 0);
                    v.addColorStop(0, 'rgba(200,255,255,0)'); v.addColorStop(0.5, 'rgba(220,255,255,' + (0.35 + 0.3 * puls) + ')'); v.addColorStop(1, 'rgba(200,255,255,0)');
                    c.fillStyle = v; c.fill();
                    c.strokeStyle = 'rgba(120,250,255,' + (0.6 + 0.4 * puls) + ')'; c.lineWidth = 0.035;
                    c.beginPath(); c.moveTo(-0.76, vo); c.lineTo(0.76, vo); c.moveTo(-0.8, vu); c.lineTo(0.8, vu); c.stroke();
                    // mouth grille: bars that light up when the mouth opens
                    var my = Math.max(m.m.y, nu + 0.24), bh = 0.19;
                    D.rund(c, -0.46, my - bh, 0.92, bh * 2, 0.06); mal(c, '#10151a', '#0e1216', 0.04);
                    for (i = 0; i < 7; i++) {
                        var hh = bh * 0.86 * klemm(0.12 + m.auf * (0.75 + 0.6 * Math.sin(d.t * 13 + i * 2.4 + nr)), 0.12, 1);
                        var x = -0.39 + i * 0.13;
                        c.fillStyle = m.auf > 0.12 ? verlauf(c, 0, my - hh, 0, my + hh, ['#fff27a', '#ff9a1f', '#fff27a']) : '#3a4654';
                        c.fillRect(x - 0.042, my - hh, 0.084, hh * 2);
                    }
                });
            }
        },
        {
            id: 'heldenmaske', n: 'Helden-Maske', bild: '🦸', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m, nr) {
                    var i, t = d.t;
                    // the cape hangs at the neck, not at the tilted head: own frame below the chin, nearly upright
                    c.save(); c.translate(0, 1.0); c.rotate(-g.winkel * 0.75);
                    var N = 18, ob = [], un = [], u, wel;
                    for (i = 0; i <= N; i++) {                             // it flies out to one side
                        u = i / N; wel = Math.sin(u * 7.5 - t * 5 + nr) * 0.16 * u;
                        ob.push([0.5 + u * 2.7, 0.3 - 0.62 * u + 0.2 * u * u + wel]);
                        un.push([0.5 + u * 2.55, 0.62 + 0.5 * u + 0.25 * u * u + Math.sin(u * 7.5 - t * 5 + 1.1 + nr) * 0.18 * u]);
                    }
                    c.beginPath();
                    ob.forEach(function (q) { c.lineTo(q[0], q[1]); });
                    for (i = 1; i < 6; i++) {                              // jagged end
                        u = i / 6;
                        c.lineTo(ob[N][0] + (un[N][0] - ob[N][0]) * u - (i % 2 ? 0.22 : 0), ob[N][1] + (un[N][1] - ob[N][1]) * u);
                    }
                    for (i = N; i >= 0; i--) { c.lineTo(un[i][0], un[i][1]); }
                    c.closePath();
                    mal(c, verlauf(c, 0.5, 0, 3.2, 0, ['#0b6f6c', '#17b8b0', '#0f8f8b']), '#06393b', 0.05);
                    c.strokeStyle = 'rgba(6,57,59,0.55)'; c.lineWidth = 0.03;       // folds
                    [0.3, 0.62].forEach(function (f) {
                        c.beginPath();
                        for (i = 2; i <= N - 1; i++) { c.lineTo(ob[i][0] + (un[i][0] - ob[i][0]) * f, ob[i][1] + (un[i][1] - ob[i][1]) * f); }
                        c.stroke();
                    });
                    c.beginPath();                                         // yellow hem
                    for (i = 1; i <= N; i++) { c.lineTo(un[i][0] + (ob[i][0] - un[i][0]) * 0.1, un[i][1] + (ob[i][1] - un[i][1]) * 0.1); }
                    c.strokeStyle = '#ffd60a'; c.lineWidth = 0.06; c.stroke();
                    // neck band with a clasp
                    c.beginPath();
                    c.moveTo(-0.78, 0.1); c.quadraticCurveTo(0, 0.52, 0.78, 0.1);
                    c.lineTo(0.84, 0.42); c.quadraticCurveTo(0, 0.92, -0.84, 0.42); c.closePath();
                    mal(c, verlauf(c, 0, 0.1, 0, 0.9, ['#22cfc6', '#0f9a95']), '#06393b', 0.05);
                    c.beginPath(); c.moveTo(-0.82, 0.36); c.quadraticCurveTo(0, 0.85, 0.82, 0.36);
                    c.strokeStyle = '#ffd60a'; c.lineWidth = 0.05; c.stroke();
                    kreis(c, 0, 0.52, 0.15); mal(c, '#ffd60a', '#6b4b00', 0.04);
                    D.stern(c, 0, 0.52, 0.095, 4, 0.4); mal(c, '#0f9a95');
                    c.restore();
                    // the mask
                    var y = m.ay, x = m.ax, ab = m.ab / 0.66;
                    c.save(); c.translate(x, y); c.scale(ab, 1);
                    c.beginPath();
                    c.moveTo(0, -0.2);
                    c.bezierCurveTo(0.2, -0.36, 0.56, -0.38, 1.0, -0.46);
                    c.bezierCurveTo(0.93, -0.12, 0.76, 0.2, 0.44, 0.24);
                    c.bezierCurveTo(0.24, 0.26, 0.12, 0.13, 0, 0.07);
                    c.bezierCurveTo(-0.12, 0.13, -0.24, 0.26, -0.44, 0.24);
                    c.bezierCurveTo(-0.76, 0.2, -0.93, -0.12, -1.0, -0.46);
                    c.bezierCurveTo(-0.56, -0.38, -0.2, -0.36, 0, -0.2);
                    c.closePath();
                    [-1, 1].forEach(function (s) {                          // eye holes
                        c.moveTo(s * 0.33 + 0.2, 0.0);
                        c.bezierCurveTo(s * 0.33 + 0.12, 0.14, s * 0.33 - 0.12, 0.14, s * 0.33 - 0.2, 0.0);
                        c.bezierCurveTo(s * 0.33 - 0.12, -0.15, s * 0.33 + 0.12, -0.15, s * 0.33 + 0.2, 0.0);
                        c.closePath();
                    });
                    c.fillStyle = verlauf(c, 0, -0.45, 0, 0.25, ['#22cfc6', '#0f9a95', '#0b6f6c']); c.fill('evenodd');
                    c.strokeStyle = '#06393b'; c.lineWidth = 0.05; c.stroke();
                    c.strokeStyle = '#ffd60a'; c.lineWidth = 0.03;
                    [-1, 1].forEach(function (s) {
                        c.beginPath();
                        c.moveTo(s * 0.33 + 0.235, 0.0);
                        c.bezierCurveTo(s * 0.33 + 0.14, 0.175, s * 0.33 - 0.14, 0.175, s * 0.33 - 0.235, 0.0);
                        c.bezierCurveTo(s * 0.33 - 0.14, -0.185, s * 0.33 + 0.14, -0.185, s * 0.33 + 0.235, 0.0);
                        c.stroke();
                        c.beginPath(); c.moveTo(s * 0.62, -0.3); c.lineTo(s * 0.9, -0.38); c.stroke();
                    });
                    c.beginPath(); c.moveTo(0, -0.14); c.lineTo(0.05, -0.06); c.lineTo(0, 0.02); c.lineTo(-0.05, -0.06); c.closePath();
                    mal(c, '#ffd60a', '#6b4b00', 0.02);
                    c.restore();
                });
            }
        },
        {
            id: 'einhorn', n: 'Einhorn', bild: '🦄', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m, nr) {
                    var i, k, t = d.t, F = ['#ff9ecf', '#c9a2ff', '#8fd3ff', '#9ff0c9'];
                    // mane down one side
                    for (k = 3; k >= 0; k--) {
                        var pts = [], N = 18;
                        var p0 = [0.16 - 0.03 * k, -0.98], p1 = [0.72 + 0.14 * k, -1.34 + 0.05 * k], p2 = [1.08 + 0.12 * k, -0.42], p3 = [0.94 + 0.16 * k, 0.32 + 0.24 * k];
                        for (i = 0; i <= N; i++) {
                            var u = i / N, q = kubik(p0, p1, p2, p3, u);
                            q[0] += Math.sin(u * 6.5 + t * 2.2 + k * 1.3 + nr) * 0.07 * u;
                            pts.push([q[0], q[1], 0.115 * (0.45 + 0.9 * Math.sin(PI * Math.min(1, 0.1 + u * 0.9))) * (1 - 0.5 * u * u)]);
                        }
                        band(c, pts); mal(c, F[k], 'rgba(90,50,110,0.9)', 0.035);
                    }
                    // forelock on the other side
                    [[-0.12, -0.96, -0.5, -1.05, -0.62, -0.62, F[1]], [-0.05, -0.92, -0.34, -0.98, -0.4, -0.6, F[0]]].forEach(function (f) {
                        var pts = [], N = 10;
                        for (i = 0; i <= N; i++) {
                            var u = i / N, v = 1 - u;
                            pts.push([v * v * f[0] + 2 * v * u * f[2] + u * u * f[4], v * v * f[1] + 2 * v * u * f[3] + u * u * f[5], 0.09 * (1 - 0.8 * u)]);
                        }
                        band(c, pts); mal(c, f[6], 'rgba(90,50,110,0.9)', 0.035);
                    });
                    // ears
                    [-1, 1].forEach(function (s) {
                        c.save(); c.translate(s * 0.58, -0.92); c.rotate(s * 0.45);
                        c.beginPath(); c.moveTo(-0.15, 0.1); c.quadraticCurveTo(-0.2, -0.3, 0, -0.5); c.quadraticCurveTo(0.2, -0.3, 0.15, 0.1); c.closePath();
                        mal(c, '#fffaf5', '#6b4a6e', 0.045);
                        c.beginPath(); c.moveTo(-0.07, 0.04); c.quadraticCurveTo(-0.1, -0.24, 0, -0.38); c.quadraticCurveTo(0.1, -0.24, 0.07, 0.04); c.closePath();
                        mal(c, '#ffc2dc');
                        c.restore();
                    });
                    // the horn
                    var hx = 0.03, hy = -1.95;
                    c.beginPath(); c.moveTo(-0.17, -0.76); c.lineTo(hx, hy); c.lineTo(0.17, -0.76); c.quadraticCurveTo(0, -0.7, -0.17, -0.76); c.closePath();
                    mal(c, verlauf(c, -0.17, 0, 0.17, 0, ['#fff4c2', '#ffd75a', '#f0a41a']), '#7a4b00', 0.045);
                    c.save(); c.clip();
                    c.strokeStyle = '#d98a0a'; c.lineWidth = 0.035;
                    for (i = 0; i < 7; i++) {
                        var yy = -0.86 - i * 0.165;
                        c.beginPath(); c.moveTo(-0.2, yy + 0.07); c.quadraticCurveTo(0, yy + 0.03, 0.2, yy - 0.09); c.stroke();
                    }
                    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 0.03;
                    c.beginPath(); c.moveTo(-0.07, -0.82); c.lineTo(hx - 0.01, hy + 0.25); c.stroke();
                    c.restore();
                    // sparkles
                    [[-0.95, -1.2], [0.5, -1.7], [-0.45, -1.62], [1.5, -0.7], [-1.2, -0.3], [1.45, 0.5], [0.03, -1.98]].forEach(function (o, n) {
                        var w = Math.sin(t * 2.4 + n * 1.9 + nr), gr = w > 0 ? w * w * (n === 6 ? 0.24 : 0.17) : 0;
                        funkel(c, o[0], o[1], gr, n % 2 ? '#fff6b8' : '#ffffff', n % 2 ? 'rgba(200,120,0,0.8)' : 'rgba(190,90,200,0.8)');
                    });
                });
            }
        },
        {
            id: 'astronaut', n: 'Astronaut', bild: '🛰️', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m, nr) {
                    var cx = 0, cy = -0.14, r = 1.55, i;
                    // glass bubble
                    var v = c.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
                    v.addColorStop(0, 'rgba(190,225,255,0)'); v.addColorStop(0.8, 'rgba(190,225,255,0.16)'); v.addColorStop(1, 'rgba(215,238,255,0.55)');
                    kreis(c, cx, cy, r); c.fillStyle = v; c.fill();
                    c.strokeStyle = '#2f3945'; c.lineWidth = 0.12; c.stroke();
                    c.strokeStyle = '#eef2f7'; c.lineWidth = 0.07; c.stroke();
                    // reflections
                    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 0.13;
                    c.beginPath(); c.arc(cx, cy, r * 0.82, PI * 1.1, PI * 1.38); c.stroke();
                    c.beginPath(); c.arc(cx, cy, r * 0.82, PI * 1.43, PI * 1.47); c.stroke();
                    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.07;
                    c.beginPath(); c.arc(cx, cy, r * 0.86, PI * 0.12, PI * 0.3); c.stroke();
                    // collar ring (front half)
                    c.beginPath();
                    c.moveTo(-1.3, 0.92); c.quadraticCurveTo(0, 1.52, 1.3, 0.92);
                    c.lineTo(1.4, 1.32); c.quadraticCurveTo(0, 2.02, -1.4, 1.32); c.closePath();
                    mal(c, verlauf(c, 0, 1.0, 0, 1.9, ['#ffffff', '#e6eaf0', '#b9c2ce']), '#2f3945', 0.055);
                    c.beginPath(); c.moveTo(-1.36, 1.2); c.quadraticCurveTo(0, 1.88, 1.36, 1.2);
                    c.strokeStyle = '#e8343f'; c.lineWidth = 0.07; c.stroke();
                    c.beginPath(); c.moveTo(-1.3, 0.98); c.quadraticCurveTo(0, 1.58, 1.3, 0.98);
                    c.strokeStyle = 'rgba(47,57,69,0.45)'; c.lineWidth = 0.025; c.stroke();
                    // coloured details
                    [[-0.5, 1.4, '#2f7dff'], [-0.25, 1.47, '#ffd60a'], [0.0, 1.5, '#34c759']].forEach(function (b, k) {
                        var an = Math.floor(d.t * 1.5 + nr) % 3 === k;
                        kreis(c, b[0], b[1], 0.075); mal(c, b[2], '#2f3945', 0.03);
                        if (an) { c.fillStyle = 'rgba(255,255,255,0.75)'; kreis(c, b[0], b[1], 0.04); c.fill(); }
                    });
                    D.rund(c, 0.3, 1.32, 0.42, 0.2, 0.05); mal(c, '#27303b', '#2f3945', 0.03);
                    c.fillStyle = '#5ef2ff';
                    for (i = 0; i < 4; i++) { var hh = 0.04 + 0.1 * Math.abs(Math.sin(d.t * 3 + i * 1.3)); c.fillRect(0.35 + i * 0.085, 1.49 - hh, 0.055, hh); }
                });
            }
        },
        {
            id: 'loewe', n: 'Löwe', bild: '🦁', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                jedes(c, d, function (g, m) {
                    var cx = 0, cy = 0.0, rx = m.b + 0.07, ry = 1.1, t = d.t;
                    function ring(ri, ra, n, phase, farbe, rand) {
                        zotteln(c, cx, cy - 0.05, 1.0, 1.04, ri, ra, n, phase, t);
                        c.moveTo(cx + rx, cy + 0.02); c.ellipse(cx, cy + 0.02, rx, ry, 0, 0, 2 * PI);
                        c.fillStyle = farbe; c.fill('evenodd');
                        zotteln(c, cx, cy - 0.05, 1.0, 1.04, ri, ra, n, phase, t);
                        c.strokeStyle = rand; c.lineWidth = 0.045; c.stroke();
                    }
                    ring(1.38, 1.95, 17, 0.1, '#9a4a14', '#4a2208');
                    // ears between the layers
                    [-1, 1].forEach(function (s) {
                        kreis(c, s * 0.98, -1.2, 0.3); mal(c, '#e39a2e', '#4a2208', 0.05);
                        kreis(c, s * 0.98, -1.18, 0.16); mal(c, '#7a3b12');
                    });
                    ring(1.16, 1.62, 15, 0.32, '#d97a1c', '#6b3410');
                    ring(0.98, 1.36, 13, 0.0, '#f5b243', '#8a4a12');
                    oval(c, cx, cy + 0.02, rx, ry); mal(c, null, '#6b3410', 0.045);
                    // nose, muzzle line and whisker dots
                    var nx = m.n.x, ny = m.n.y + 0.02;
                    c.strokeStyle = '#3a1c0c'; c.lineWidth = 0.035;
                    c.beginPath(); c.moveTo(nx, ny + 0.06); c.lineTo(nx, ny + 0.17);
                    c.moveTo(nx - 0.14, ny + 0.19); c.quadraticCurveTo(nx - 0.07, ny + 0.27, nx, ny + 0.17);
                    c.quadraticCurveTo(nx + 0.07, ny + 0.27, nx + 0.14, ny + 0.19); c.stroke();
                    schnauze(c, nx, ny, 0.3, 0.2, '#5a2d16');
                    c.fillStyle = '#3a1c0c';
                    [-1, 1].forEach(function (s) {
                        [[0.22, 0.1], [0.33, 0.14], [0.24, 0.2], [0.35, 0.23]].forEach(function (q) { kreis(c, nx + s * q[0], ny + q[1], 0.022); c.fill(); });
                    });
                });
            }
        },
        {
            id: 'herzaugen', n: 'Herz-Augen', bild: '😍', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                var z = d.z, k = d.h / 480, dt = Math.min(d.dt || 0.016, 0.1), i;
                if (!d.g || !d.g.length) { z.h = []; return; }
                z.h = z.h || []; z.naechst = z.naechst || 0;
                // small hearts float up from the head
                z.naechst -= dt;
                while (z.naechst <= 0 && z.h.length < 40) {
                    z.naechst += 0.16;
                    var g = d.g[Math.floor(d.zufall() * d.g.length) % d.g.length];
                    z.h.push({ x: g.kopf.x + (d.zufall() * 2 - 1) * g.r * 1.0, y: g.kopf.y - g.r * (0.5 + d.zufall() * 0.7), v: g.r * (0.9 + d.zufall() * 1.1),
                        r: g.r * (0.07 + d.zufall() * 0.1), a: 0, l: 1.3 + d.zufall() * 0.8, w: d.zufall() * 6.3, f: d.zufall() < 0.5 ? '#ff2d55' : '#ff7aa8' });
                }
                if (z.naechst < 0) { z.naechst = 0; }
                for (i = z.h.length - 1; i >= 0; i--) {
                    var p = z.h[i];
                    p.a += dt; p.y -= p.v * dt; p.x += Math.sin(p.a * 3 + p.w) * p.r * 2.2 * dt;
                    if (p.a >= p.l) { z.h.splice(i, 1); continue; }
                    c.globalAlpha = Math.min(1, p.a * 6) * Math.min(1, (p.l - p.a) * 2.5);
                    c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(p.a * 3 + p.w) * 0.3);
                    D.herz(c, 0, 0, p.r); c.fillStyle = p.f; c.fill();
                    c.strokeStyle = '#8a0f2c'; c.lineWidth = Math.max(1, p.r * 0.14); c.lineJoin = 'round'; c.stroke();
                    c.restore();
                }
                c.globalAlpha = 1;
                // big pulsing hearts over the eyes
                jedes(c, d, function (g, m, nr) {
                    var schlag = (d.t * 1.5 + nr * 0.3) % 1, puls = 1 + 0.2 * Math.exp(-schlag * 7) + 0.12 * Math.exp(-Math.abs(schlag - 0.28) * 14);
                    [m.aL, m.aR].forEach(function (a) {
                        var r = Math.min(0.215, m.ab * 0.33) * puls;
                        D.herz(c, a.x, a.y + 0.03, r);
                        var v = c.createRadialGradient(a.x - r * 0.4, a.y - r * 0.4, r * 0.1, a.x, a.y, r * 1.4);
                        v.addColorStop(0, '#ff6b8a'); v.addColorStop(1, '#e60f3c');
                        mal(c, v, '#7a0a22', 0.04);
                        c.fillStyle = 'rgba(255,255,255,0.8)'; oval(c, a.x - r * 0.48, a.y - r * 0.36, r * 0.22, r * 0.13, -0.7); c.fill();
                    });
                });
            }
        },
        {
            id: 'feuerspucken', n: 'Feuer spucken', bild: '🐲', braucht: 'gesicht',
            frag: `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {                                  // the fire lights the face from below
            vec2 e = (uv - uMund[i]) * vec2(uSeite, 1.0) / max(uKopfR[i], 0.001);
            float n = clamp(uMundAuf[i] * 1.4 - 0.15, 0.0, 1.0) * (0.85 + 0.15 * sin(uZeit * 19.0));
            c += vec3(0.3, 0.12, 0.01) * n * exp(-dot(e, e) * 0.5);
        }
    }
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var z = d.z, dt = Math.min(d.dt || 0.016, 0.1), i;
                if (!d.g || !d.g.length) { z.p = []; return; }
                z.p = z.p || []; z.rest = z.rest || []; z.rauch = z.rauch || [];
                d.g.forEach(function (g, nr) {
                    if (!(g.r > 1)) { return; }
                    var auf = klemm(g.mundAuf || 0, 0, 1), rx = -Math.sin(g.winkel), ry = Math.cos(g.winkel);
                    if (auf > 0.16) {
                        var st = Math.sqrt(auf);
                        z.rest[nr] = (z.rest[nr] || 0) + dt * 260 * st;
                        while (z.rest[nr] >= 1 && z.p.length < 220) {
                            z.rest[nr] -= 1;
                            var w = (d.zufall() - 0.5) * 0.42, cs = Math.cos(w), sn = Math.sin(w), v = g.r * (8 + d.zufall() * 6) * st;
                            z.p.push({ x: g.mund.x + (d.zufall() - 0.5) * g.r * 0.22, y: g.mund.y + (d.zufall() - 0.3) * g.r * 0.1,
                                vx: (rx * cs - ry * sn) * v, vy: (rx * sn + ry * cs) * v, a: d.zufall() * 0.05, l: 0.4 + d.zufall() * 0.3,
                                r: g.r * (0.1 + 0.07 * d.zufall()) * (0.6 + 0.6 * st), g: g.r, k: 0 });
                        }
                        if (z.rest[nr] > 1) { z.rest[nr] = 1; }
                    } else {                                               // closed mouth: little smoke puffs
                        z.rauch[nr] = (z.rauch[nr] || 0) - dt;
                        if (z.rauch[nr] <= 0) {
                            z.rauch[nr] = 0.38;
                            z.seite = -(z.seite || 1);
                            var s = z.seite;
                            z.p.push({ x: g.mund.x + s * g.r * 0.26 * Math.cos(g.winkel), y: g.mund.y + s * g.r * 0.26 * Math.sin(g.winkel),
                                vx: s * g.r * (1.5 + 0.5 * d.zufall()), vy: -g.r * (0.5 + 0.4 * d.zufall()), a: 0, l: 1.25, r: g.r * 0.1, g: g.r, k: 1, w: d.zufall() * 6 });
                        }
                    }
                });
                var F = ['255,252,215', '255,214,80', '255,138,22', '226,58,12', '120,30,10'];
                c.save();
                for (i = z.p.length - 1; i >= 0; i--) {                    // smoke first (below the flames)
                    var p = z.p[i];
                    if (!p.k) { continue; }
                    p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 1.6 * dt; p.vy -= p.g * 0.8 * dt;
                    if (p.a >= p.l) { z.p.splice(i, 1); continue; }
                    var u = p.a / p.l, gr = p.r * (1 + 2.2 * u), j;
                    c.globalAlpha = Math.min(1, u * 8) * Math.min(1, (1 - u) * 2.2);
                    c.strokeStyle = '#6b6f7a'; c.lineWidth = Math.max(1.5, p.g * 0.05);
                    for (j = 0; j < 3; j++) { c.beginPath(); c.arc(p.x + Math.cos(p.w + j * 2.1) * gr * 0.55, p.y + Math.sin(p.w + j * 2.1) * gr * 0.45, gr * (0.7 - j * 0.08), 0, 2 * PI); c.stroke(); }
                    c.fillStyle = '#eef0f4';
                    for (j = 0; j < 3; j++) { c.beginPath(); c.arc(p.x + Math.cos(p.w + j * 2.1) * gr * 0.55, p.y + Math.sin(p.w + j * 2.1) * gr * 0.45, gr * (0.7 - j * 0.08), 0, 2 * PI); c.fill(); }
                }
                c.globalAlpha = 1;
                c.globalCompositeOperation = 'lighter';
                for (i = z.p.length - 1; i >= 0; i--) {
                    p = z.p[i];
                    if (p.k) { continue; }
                    p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt;
                    p.vx *= 1 - 2.0 * dt; p.vy *= 1 - 2.0 * dt; p.vy -= p.g * 5 * dt * (p.a / p.l);      // flames curl upwards
                    if (p.a >= p.l) { z.p.splice(i, 1); continue; }
                    u = p.a / p.l; gr = p.r * (0.8 + 4.2 * u);
                    c.globalAlpha = 0.6 * (1 - u * u);
                    c.drawImage(fleck(F[Math.min(4, Math.floor(u * 5))]), p.x - gr, p.y - gr, gr * 2, gr * 2);
                }
                c.restore();
            }
        },
        {
            id: 'regenbogenspucken', n: 'Regenbogen spucken', bild: '😮', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                var z = d.z, k = d.h / 480, dt = Math.min(d.dt || 0.016, 0.1), tempo = d.h * 1.7, i;
                if (!d.g || !d.g.length) { z.s = []; z.st = []; return; }
                z.s = z.s || []; z.st = z.st || [];
                d.g.forEach(function (g, nr) {
                    if (!(g.r > 1)) { return; }
                    var s = z.s[nr] = z.s[nr] || { vorn: 0, hinten: 0, an: false, b: 0 };
                    var auf = klemm(g.mundAuf || 0, 0, 1), offen = auf > (s.an ? 0.12 : 0.22);
                    if (offen && !s.an) { s.vorn = 0; s.hinten = 0; s.b = 0; }
                    s.an = offen;
                    if (s.an) {
                        var mb = Math.sqrt(Math.pow(g.mundR.x - g.mundL.x, 2) + Math.pow(g.mundR.y - g.mundL.y, 2));
                        var soll = Math.max(mb * 0.8, g.r * 0.42) * (0.75 + 0.45 * auf);
                        s.b = s.b ? s.b + (soll - s.b) * Math.min(1, dt * 10) : soll;
                    } else if (s.vorn > 0) { s.hinten += tempo * dt; }
                    if (s.an || s.vorn > 0) { s.vorn += tempo * dt; }
                    if (!s.an && s.vorn <= 0) { return; }
                    // the path: out of the mouth along the face, then bending straight down
                    var pts = [], x = g.mund.x, y = g.mund.y, u = 0, schritt = Math.max(3, 9 * k), a, n = 0;
                    while (y < d.h + schritt * 2 && n < 240) {
                        a = g.winkel * Math.exp(-u / (g.r * 1.4));
                        var wb = Math.sin(u * 0.02 / k - d.t * 8 + nr) * g.r * 0.06 * Math.min(1, u / (g.r * 1.2));
                        var br = s.b * (1 + 0.5 * Math.min(1, u / (g.r * 3)));
                        if (s.hinten <= 0) { br *= Math.sqrt(klemm((u + s.b * 0.12) / (s.b * 0.5), 0, 1)); }
                        else { br *= Math.sqrt(klemm((u - s.hinten) / (s.b * 0.7), 0, 1)); }
                        pts.push({ x: x + wb * Math.cos(a), y: y + wb * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), u: u, b: br });
                        x -= Math.sin(a) * schritt; y += Math.cos(a) * schritt; u += schritt; n++;
                    }
                    var ende = u, unten = s.vorn >= ende;
                    if (s.hinten >= ende) { s.vorn = 0; s.hinten = 0; return; }
                    if (!unten) { pts.forEach(function (p) { p.b *= Math.sqrt(klemm((s.vorn - p.u) / (s.b * 0.8), 0, 1)); }); }
                    var teil = pts.filter(function (p) { return p.u >= s.hinten - schritt && p.u <= s.vorn; });
                    if (teil.length < 2) { return; }
                    function streifen(o1, o2) {
                        var j;
                        c.beginPath();
                        for (j = 0; j < teil.length; j++) { c.lineTo(teil[j].x + teil[j].nx * teil[j].b * o1, teil[j].y + teil[j].ny * teil[j].b * o1); }
                        for (j = teil.length - 1; j >= 0; j--) { c.lineTo(teil[j].x + teil[j].nx * teil[j].b * o2, teil[j].y + teil[j].ny * teil[j].b * o2); }
                        c.closePath();
                    }
                    c.lineJoin = 'round';
                    streifen(-0.5, 0.5); c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, 5 * k); c.stroke();
                    for (i = 0; i < 6; i++) { streifen(-0.5 + i / 6, -0.5 + (i + 1) / 6 + (i < 5 ? 0.01 : 0)); c.fillStyle = REGENBOGEN[i]; c.fill(); }
                    streifen(-0.4, -0.31); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill();
                    // splash at the bottom: little stars
                    if (unten) {
                        var letzter = pts[pts.length - 1], m;
                        s.rest = (s.rest || 0) + dt * 55;
                        while (s.rest >= 1 && z.st.length < 90) {
                            s.rest -= 1; m = d.zufall() * 2 - 1;
                            z.st.push({ x: letzter.x + m * letzter.b * 0.6, y: d.h - 4 * k, vx: m * d.h * 0.5 + (d.zufall() - 0.5) * d.h * 0.2, vy: -d.h * (0.45 + d.zufall() * 0.55),
                                r: d.h * (0.014 + 0.02 * d.zufall()), a: 0, l: 0.6 + 0.4 * d.zufall(), w: d.zufall() * 6, f: REGENBOGEN[Math.floor(d.zufall() * 6) % 6] });
                        }
                        if (s.rest > 1) { s.rest = 1; }
                    }
                });
                for (i = z.st.length - 1; i >= 0; i--) {
                    var p = z.st[i];
                    p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += d.h * 2.4 * dt;
                    if (p.a >= p.l) { z.st.splice(i, 1); continue; }
                    c.save(); c.translate(p.x, p.y); c.rotate(p.w + p.a * 6);
                    c.globalAlpha = Math.min(1, (p.l - p.a) * 4);
                    D.stern(c, 0, 0, p.r); c.fillStyle = p.f; c.fill();
                    c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, p.r * 0.18); c.lineJoin = 'round'; c.stroke();
                    c.restore();
                }
            }
        },
        {
            id: 'scheinwerferaugen', n: 'Scheinwerfer-Augen', bild: '🚘', braucht: 'gesicht',
            frag: `
float kegel(vec2 uv, vec2 auge, vec2 ri, float R){
    vec2 e = (uv - auge) * vec2(uSeite, 1.0) / R;
    float la = dot(e, ri), qu = abs(dot(e, vec2(ri.y, -ri.x)));
    float br = max(0.14 + la * 0.36, 0.05);
    return (1.0 - smoothstep(br * 0.5, br, qu)) * smoothstep(-0.05, 0.3, la) * (1.0 - 0.45 * smoothstep(2.0, 8.0, la));
}
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    if (uGesichter < 0.5) { return vec4(c, 1.0); }
    float licht = 0.0;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uGesichter) {
            float R = max(uKopfR[i], 0.001);
            float a = clamp(uWinkel[i] * 2.5, -1.8, 1.8);             // the beams swing further than the head
            vec2 ri = vec2(sin(a), -cos(a));
            licht = max(licht, max(kegel(uv, uAugeL[i], ri, R), kegel(uv, uAugeR[i], ri, R)));
            vec2 k = (uv - uKopf[i]) * vec2(uSeite, 1.0) / R;
            licht = max(licht, 0.3 * (1.0 - smoothstep(0.7, 1.5, length(k))));      // the face glows faintly
        }
    }
    vec3 nacht = c * vec3(0.16, 0.2, 0.36);
    vec3 tag = c * vec3(1.22, 1.16, 0.95) + 0.04;
    return vec4(mix(nacht, tag, licht), 1.0);
}`,
            deko: function (c, d) {
                (d.g || []).forEach(function (g, nr) {
                    if (!(g.r > 1)) { return; }
                    var a = klemm(g.winkel * 2.5, -1.8, 1.8), flimmer = 0.9 + 0.1 * Math.sin(d.t * 9 + nr);
                    [g.augeL, g.augeR].forEach(function (e) {
                        c.save(); c.translate(e.x, e.y); c.rotate(a); c.scale(g.r, g.r);
                        c.globalCompositeOperation = 'lighter';
                        var L = 9, k, v = c.createLinearGradient(0, 0, 0, L);
                        v.addColorStop(0, 'rgba(255,246,190,' + 0.3 * flimmer + ')'); v.addColorStop(0.35, 'rgba(255,240,170,' + 0.13 * flimmer + ')'); v.addColorStop(1, 'rgba(255,240,170,0)');
                        c.fillStyle = v;
                        for (k = 0; k < 3; k++) {                          // three nested cones = a soft edge
                            var f = 1 - k * 0.3;
                            c.beginPath(); c.moveTo(-0.14 * f, 0); c.lineTo(-(0.14 + L * 0.36) * f, L); c.lineTo((0.14 + L * 0.36) * f, L); c.lineTo(0.14 * f, 0); c.closePath(); c.fill();
                        }
                        c.globalAlpha = flimmer;
                        c.drawImage(fleck('255,244,180'), -0.42, -0.42, 0.84, 0.84);
                        c.drawImage(fleck('255,255,255'), -0.2, -0.2, 0.4, 0.4);
                        c.restore();
                    });
                });
            }
        },
        {
            id: 'sprechblase', n: 'Sprechblase', bild: '💬', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                var z = d.z, k = d.h / 480;
                if (!d.g || !d.g.length) { z.b = []; return; }
                z.b = z.b || [];
                d.g.forEach(function (g, nr) {
                    if (!(g.r > 1)) { return; }
                    var b = z.b[nr] = z.b[nr] || { offen: false, n: -1, tAuf: -9, tZu: -9, seite: 1 };
                    var offen = (g.mundAuf || 0) > (b.offen ? 0.14 : 0.26);
                    if (offen && !b.offen) {                               // the mouth opens: next picture
                        b.n++; b.tAuf = d.t;
                        b.seite = (d.w - g.kopf.x) >= g.kopf.x ? 1 : -1;
                        if (d.g.length > 1) { b.seite = g.kopf.x > d.g[1 - nr].kopf.x ? 1 : -1; }
                    }
                    if (!offen && b.offen) { b.tZu = d.t; }
                    b.offen = offen;
                    if (b.n < 0) { return; }
                    var gr = offen ? rausSpringen((d.t - b.tAuf) / 0.3) : 1 - klemm((d.t - b.tZu - 0.5) / 0.22, 0, 1);
                    if (gr < 0.03) { return; }
                    var rand = 6 * k, platz = (b.seite > 0 ? d.w - g.kopf.x : g.kopf.x) - g.r * 0.95 - rand * 2;
                    var bw = klemm(platz / 2, g.r * 0.5, g.r * 1.05), bh = bw * 0.8;
                    var bx = klemm(g.kopf.x + b.seite * (g.r * 1.0 + bw + rand), bw + rand, d.w - bw - rand);
                    var by = klemm(g.kopf.y - g.r * 0.85, bh + rand, d.h - bh * 1.6 - rand);
                    var lw = Math.max(1.5, g.r * 0.05);
                    // tail towards the mouth
                    var fx = bx - b.seite * bw * 0.45, fy = by + bh * 0.8;
                    var sx = fx + (g.mund.x - fx) * 0.5, sy = fy + (g.mund.y - fy) * 0.5;
                    c.save(); c.translate(bx, by); c.scale(gr, gr); c.rotate((1 - gr) * -0.5 * b.seite); c.translate(-bx, -by);
                    c.lineJoin = 'round';
                    function schwanz() { c.beginPath(); c.moveTo(fx - bw * 0.22, fy - bh * 0.25); c.lineTo(sx, sy); c.lineTo(fx + bw * 0.22, fy - bh * 0.25); c.closePath(); }
                    schwanz(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = LINIE; c.lineWidth = lw * 2; c.stroke();
                    c.beginPath(); c.ellipse(bx, by, bw, bh, 0, 0, 2 * PI);
                    c.fillStyle = '#fff'; c.fill(); c.strokeStyle = LINIE; c.lineWidth = lw; c.stroke();
                    schwanz(); c.fillStyle = '#fff'; c.fill();
                    D.emoji(c, SPRUCH[(b.n * 7 + nr * 3) % SPRUCH.length], bx, by, bh * 1.2, Math.sin(d.t * 5) * 0.08);
                    c.restore();
                });
            }
        },
        {
            id: 'zwinkerzauber', n: 'Zwinker-Zauber', bild: '😉', braucht: 'gesicht',
            frag: PLAIN,
            deko: function (c, d) {
                var z = d.z, dt = Math.min(d.dt || 0.016, 0.1), i;
                var F = [[255, 70, 170], [40, 190, 255], [255, 205, 30], [60, 215, 110], [165, 100, 255], [255, 130, 40]];
                if (!d.g || !d.g.length) { z.vor = []; z.st = []; return; }
                if (z.n == null) { z.n = 0; z.tW = -9; }
                z.vor = z.vor || []; z.st = z.st || [];
                var blinz = false, orte = [];
                d.g.forEach(function (g, nr) {
                    var l = g.blinzL > 0.5, r = g.blinzR > 0.5, v = z.vor[nr] || { l: l, r: r };
                    if (l && !v.l) { blinz = true; orte.push([g.augeL, g.r]); }
                    if (r && !v.r) { blinz = true; orte.push([g.augeR, g.r]); }
                    z.vor[nr] = { l: l, r: r };
                });
                if (blinz) { z.n++; z.tW = d.t; }
                var f = F[z.n % F.length], alt = F[(z.n + F.length - 1) % F.length];
                orte.forEach(function (o) {                                // a burst of stars out of the eye
                    for (i = 0; i < 16 && z.st.length < 120; i++) {
                        var w = d.zufall() * 2 * PI, v = o[1] * (2.5 + d.zufall() * 5.5);
                        z.st.push({ x: o[0].x, y: o[0].y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - o[1] * 2, g: o[1], r: o[1] * (0.07 + 0.13 * d.zufall()),
                            a: 0, l: 0.7 + 0.5 * d.zufall(), w: d.zufall() * 6, f: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe14d' : 'rgb(' + f.join(',') + ')') });
                    }
                    z.st.push({ ring: true, x: o[0].x, y: o[0].y, g: o[1], a: 0, l: 0.45 });
                });
                // the colour wash
                var u = klemm((d.t - z.tW) / 0.35, 0, 1), staerke = 0.3 + 0.2 * (1 - u);
                if (u < 1) { c.fillStyle = 'rgba(' + alt.join(',') + ',' + (0.3 * (1 - u)) + ')'; c.fillRect(0, 0, d.w, d.h); }
                c.fillStyle = 'rgba(' + f.join(',') + ',' + (staerke * u) + ')'; c.fillRect(0, 0, d.w, d.h);
                // stars and rings
                for (i = z.st.length - 1; i >= 0; i--) {
                    var p = z.st[i];
                    p.a += dt;
                    if (p.a >= p.l) { z.st.splice(i, 1); continue; }
                    if (p.ring) {
                        c.globalAlpha = 1 - p.a / p.l;
                        c.beginPath(); c.arc(p.x, p.y, p.g * (0.2 + 2.2 * p.a / p.l), 0, 2 * PI);
                        c.strokeStyle = '#fff'; c.lineWidth = p.g * 0.09 * (1 - p.a / p.l) + 1; c.stroke();
                        c.globalAlpha = 1;
                        continue;
                    }
                    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * 9 * dt; p.vx *= 1 - 1.5 * dt;
                    c.save(); c.translate(p.x, p.y); c.rotate(p.w + p.a * 7);
                    c.globalAlpha = Math.min(1, (p.l - p.a) * 3.5);
                    D.stern(c, 0, 0, p.r * (1 - 0.4 * p.a / p.l)); c.fillStyle = p.f; c.fill();
                    c.strokeStyle = 'rgba(90,50,0,0.85)'; c.lineWidth = Math.max(1, p.r * 0.14); c.lineJoin = 'round'; c.stroke();
                    c.restore();
                }
            }
        }
    ]);
})();
