/* KameraKID - effects of group "mix" (Verrueckt-Mix): frames, posters, wild combinations.
   Frames are built in the shader, words and ornaments are drawn in deko. Both use the same proportions:
   shader  p = mitte(uv)  (x = -uSeite/2 .. uSeite/2, y = -0.5 .. 0.5, y up),  e = min(uSeite, 1.0)
   deko    X(d, x) / Y(d, y) turn such a point into pixels,                    E(d) = the same e */
(function () {
    'use strict';
    var KK = window.KK, D = KK.deko;

    // ---- GLSL shared by the frame effects ----
    var HILF = `
float kasten(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
vec2 ausschnitt(vec2 q, float fa){
    vec2 s = fa < uSeite ? vec2(fa / uSeite, 1.0) : vec2(1.0, uSeite / fa);
    return 0.5 + (q - 0.5) * s;
}
float innen(float d){ return 1.0 - smoothstep(-1.2 / uGroesse.y, 1.2 / uGroesse.y, d); }
`;

    // ---- helpers for the drawing layer ----
    var FETT = '"Arial Black", Impact, "Avenir Next", "Helvetica Neue", sans-serif';
    var SERIF = 'Georgia, "Times New Roman", serif';
    var ZWEI_PI = 6.2832;
    function E(d) { return Math.min(d.w / d.h, 1); }
    function X(d, x) { return d.w / 2 + x * d.h; }
    function Y(d, y) { return d.h / 2 - y * d.h; }
    function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    function stufe(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    function kreis(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, ZWEI_PI); }
    function oval(c, x, y, rx, ry) { c.save(); c.translate(x, y); c.scale(Math.max(0.1, rx), Math.max(0.1, ry)); c.beginPath(); c.arc(0, 0, 1, 0, ZWEI_PI); c.restore(); }
    // one word, shrunk until it fits into maxB; returns its final size and width
    function wort(c, s, x, y, gr, maxB, fam, farbe, aus, gew) {
        gew = gew || 'bold';
        c.font = gew + ' ' + Math.max(3, gr) + 'px ' + fam;
        var b = c.measureText(s).width;
        if (b > maxB) { gr = gr * maxB / b; c.font = gew + ' ' + Math.max(3, gr) + 'px ' + fam; b = c.measureText(s).width; }
        c.textAlign = aus || 'center'; c.textBaseline = 'middle';
        c.fillStyle = farbe; c.fillText(s, x, y);
        return { gr: gr, b: b };
    }
    function heute() {
        var j = new Date();
        return { tag: ('0' + j.getDate()).slice(-2), monat: ('0' + (j.getMonth() + 1)).slice(-2), jahr: String(j.getFullYear()) };
    }
    function muenze(c, x, y, r) {
        c.fillStyle = '#9a6a0c'; kreis(c, x, y + r * 0.1, r); c.fill();
        var g = c.createLinearGradient(x - r, y - r, x + r, y + r);
        g.addColorStop(0, '#ffe98f'); g.addColorStop(0.5, '#f0b522'); g.addColorStop(1, '#c4850d');
        c.fillStyle = g; kreis(c, x, y, r); c.fill();
        c.strokeStyle = '#a06c08'; c.lineWidth = Math.max(0.6, r * 0.1); kreis(c, x, y, r * 0.74); c.stroke();
        c.fillStyle = '#a06c08'; D.stern(c, x, y, r * 0.48); c.fill();
    }
    function krone(c, x, y, r) {
        c.beginPath();
        c.moveTo(x - r, y + r * 0.62); c.lineTo(x - r, y - r * 0.4); c.lineTo(x - r * 0.5, y + r * 0.08);
        c.lineTo(x, y - r * 0.72); c.lineTo(x + r * 0.5, y + r * 0.08); c.lineTo(x + r, y - r * 0.4);
        c.lineTo(x + r, y + r * 0.62); c.closePath();
        c.fillStyle = '#f4b90a'; c.fill();
        c.strokeStyle = '#8a5a00'; c.lineWidth = Math.max(0.6, r * 0.1); c.lineJoin = 'round'; c.stroke();
        c.fillStyle = '#d0181f';
        kreis(c, x - r, y - r * 0.47, r * 0.17); c.fill();
        kreis(c, x, y - r * 0.8, r * 0.19); c.fill();
        kreis(c, x + r, y - r * 0.47, r * 0.17); c.fill();
        c.fillStyle = '#8a5a00'; c.fillRect(x - r, y + r * 0.3, r * 2, Math.max(0.6, r * 0.12));
    }
    // grey "text": paragraphs of bars from y down to bis
    function spalte(c, x, y, b, bis, zh, saat, titel) {
        var i = 0, n, k;
        if (titel) {
            c.fillStyle = '#1c1b1a';
            c.fillRect(x, y, b * 0.94, zh * 0.85); c.fillRect(x, y + zh * 1.45, b * 0.62, zh * 0.85);
            y += zh * 3.3;
        }
        c.fillStyle = 'rgba(45,42,40,0.62)';
        while (y + zh < bis) {
            n = 3 + Math.floor(rnd(saat + i) * 5);
            for (k = 0; k < n && y + zh * 0.5 < bis; k++) {
                c.fillRect(x, y, b * (k === n - 1 ? 0.3 + 0.5 * rnd(saat + i * 7 + k) : 0.93 + 0.07 * rnd(saat + i * 7 + k)), zh * 0.45);
                y += zh;
            }
            y += zh * 0.7; i++;
        }
    }
    // where the newspaper photo sits: x0, y0, x1, y1 as parts of width / height, y from the top (same numbers in the shader)
    function zeitungFoto(w, h) { return w >= h ? [0.03, 0.165, 0.75, 0.925] : [0.04, 0.118, 0.96, 0.72]; }
    // tilt of the instant photo after n taps (same formula in the shader)
    function sofortWinkel(n, zeit) {
        function ziel(k) { return ((((k % 2) + 2) % 2) < 0.5 ? 1 : -1) * (0.045 + 0.03 * Math.abs(Math.sin(k * 1.7 + 1.0))); }
        var z = Math.min(zeit, 50), k = Math.exp(-z * 4.0) * Math.cos(z * 9.0);
        return ziel(n) + (ziel(n - 1) - ziel(n)) * k;
    }
    var TICKER = ['🦖', '🍦', '🚀', '⚽', '🎈', '🐶', '🍕', '🌈', '🦄', '🎂', '🐸', '🍌'];

    KK.fx.reg('mix', [
        // ------------------------------------------------------------------ 1
        {
            id: 'superzoom', n: 'Super-Zoom', bild: '🔭',
            frag: `
vec4 effekt(vec2 uv){
    float w = uZeit * 2.2;
    float z = 1.1 + 1.2 * (0.5 - 0.5 * cos(w));
    vec2 m = mix(vec2(0.5), uTipp, step(0.5, uTippZahl) * smoothstep(0.0, 0.5, uTippZeit) * 0.85);
    float zug = 0.10 * sin(w) * sin(w);                    // streaks while it moves fast
    float r = zufall(uv * uGroesse);
    vec3 c = vec3(0.0);
    for (int i = 0; i < 8; i++) {
        float k = z * (1.0 + zug * ((float(i) + r) / 8.0 - 0.5));
        c += bild((uv - m) / k + m).rgb;
    }
    return vec4(c / 8.0, 1.0);
}`
        },
        // ------------------------------------------------------------------ 2
        {
            id: 'disko', n: 'Disko', bild: '💃',
            frag: `
vec3 strahl(vec2 p, float x, float w, vec3 f){
    vec2 d = p - vec2(x, 0.62);
    float a = atan(d.x, -d.y) - w;
    return f * exp(-a * a * 70.0) * (1.0 - smoothstep(0.6, 1.6, length(d)));
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float t = uZeit;
    vec3 c = bild(uv).rgb;
    float h = hell(c);
    c = mix(vec3(h), c, 1.25) * 0.5;
    float hv = uTippZahl * 0.13;                                            // a tap changes the colours of the lights
    vec3 l = strahl(p, -0.42 * uSeite, 0.55 + 0.5 * sin(t * 0.9), hsv2rgb(vec3(fract(0.87 + hv), 0.9, 1.0)))
           + strahl(p, -0.14 * uSeite, 0.1 + 0.6 * sin(t * 0.7 + 2.0), hsv2rgb(vec3(fract(0.5 + hv), 0.9, 1.0)))
           + strahl(p, 0.14 * uSeite, -0.1 + 0.6 * sin(t * 0.8 + 4.0), hsv2rgb(vec3(fract(0.15 + hv), 0.9, 1.0)))
           + strahl(p, 0.42 * uSeite, -0.55 + 0.5 * sin(t * 1.0 + 1.0), hsv2rgb(vec3(fract(0.33 + hv), 0.8, 1.0)));
    c += l * (0.20 + 0.62 * h);
    // light dots of the mirror ball wander over the picture
    vec2 q = dreh(0.35) * p * 6.5 + vec2(t * 0.45, 0.25 * sin(t * 0.5));
    vec2 z = floor(q);
    vec2 f = fract(q) - 0.5 - (zufall2(z) - 0.5) * 0.5;
    float pk = 1.0 - smoothstep(0.03, 0.15, length(f));
    pk *= step(0.3, zufall(z + 7.3)) * (0.55 + 0.45 * sin(t * 2.5 + zufall(z + 2.1) * TAU));
    c += vec3(1.0, 0.96, 0.85) * pk * 0.75;
    // colour pulse, one soft beat per second
    vec3 ton = hsv2rgb(vec3(fract(t * 0.07), 0.55, 1.0));
    c *= mix(vec3(1.0), ton * 1.25, 0.35 + 0.2 * sin(t * TAU));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var h = d.h, r = 0.075 * h, x = d.w / 2, y = 0.105 * h, n = 7, k = 2 * r / n, i, j;
                c.save();
                c.strokeStyle = '#1a1a1a'; c.lineWidth = Math.max(1, 0.006 * h);
                c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y - r); c.stroke();
                c.save();
                kreis(c, x, y, r); c.clip();
                var lauf = (d.t * 0.25) % 1;
                for (i = -1; i < n; i++) {
                    for (j = 0; j < n; j++) {
                        var f = 0.5 + 0.5 * Math.sin(d.t * 2.2 + rnd(i * 13 + j) * 6.28 + j * 0.9);
                        var g = Math.round(105 + 150 * f);
                        c.fillStyle = 'rgb(' + g + ',' + g + ',' + Math.min(255, g + 18) + ')';
                        c.fillRect(x - r + (i + lauf) * k + 0.4, y - r + j * k + 0.4, k - 0.8, k - 0.8);
                    }
                }
                var gr = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
                gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(0,0,40,0.6)');
                c.fillStyle = gr; c.fillRect(x - r, y - r, 2 * r, 2 * r);
                c.restore();
                c.fillStyle = '#fff';
                for (i = 0; i < 3; i++) {
                    c.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(d.t * 3 + i * 2.1));
                    D.stern(c, x + Math.cos(i * 2.3 + 3.6) * r * 0.75, y + Math.sin(i * 2.3 + 3.6) * r * 0.75, r * 0.42, 4, 0.2); c.fill();
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 3
        {
            id: 'traumland', n: 'Traumland', bild: '💭', fein: 0.5,
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 c = bild(uv).rgb;
    vec3 w = vec3(0.0), gl = vec3(0.0);
    for (int i = 0; i < 20; i++) {
        float fi = float(i);
        float r = sqrt((fi + 0.5) / 20.0) * 0.05;
        float a = fi * 2.39996;
        vec3 s = bild(uv + vec2(cos(a) / uSeite, sin(a)) * r).rgb;
        w += s;
        gl += s * smoothstep(0.65, 1.0, hell(s));
    }
    w /= 20.0; gl /= 20.0;
    vec3 f = mix(c, w, 0.5) + gl * 0.24;
    f = mix(vec3(hell(f)), f, 0.88);
    f = f * 0.82 + 0.10;                                               // pastel: no deep shadows
    f *= mix(vec3(1.08, 0.90, 1.0), vec3(0.92, 0.97, 1.10), uv.y);
    // light rays from above
    vec2 q = p - vec2(0.25 * sin(uZeit * 0.2), 0.78);
    float an = atan(q.x, -q.y);
    float st = smoothstep(0.55, 0.9, rauschen(vec2(an * 11.0, uZeit * 0.25))) * (0.65 + 0.35 * rauschen(vec2(an * 34.0 + 5.0, uZeit * 0.4)));
    st *= 1.0 - smoothstep(0.3, 1.35, length(q));
    f += vec3(1.0, 0.94, 0.72) * st * 0.4;
    // the edges melt into rosy white
    f = mix(f, vec3(1.0, 0.88, 0.96), 0.55 * smoothstep(0.45, 0.95, length(p * vec2(0.85 / min(uSeite, 1.0), 1.1))));
    return vec4(f, 1.0);
}`,
            deko: function (c, d) {
                var u = d.h / 480;
                c.save();
                D.teilchen(c, d, 'funken', 16, function (p, d) {
                    p.x = d.zufall() * d.w; p.y = d.neu ? d.zufall() * d.h : d.h + 12 * u;
                    p.r = (5 + d.zufall() * 9) * u; p.ph = d.zufall() * 6.28; p.v = 8 + d.zufall() * 12;
                }, function (p, d) {
                    p.y -= p.v * u * d.dt; p.x += Math.sin(d.t * 0.5 + p.ph) * 8 * u * d.dt;
                    return p.y > -20 * u;
                }, function (c, p, d) {
                    var a = 0.5 + 0.5 * Math.sin(d.t * 1.6 + p.ph);
                    c.globalAlpha = 0.18 + 0.2 * a; c.fillStyle = '#fff7c9';
                    kreis(c, p.x, p.y, p.r * 0.75); c.fill();
                    c.globalAlpha = 0.45 + 0.55 * a; c.fillStyle = '#fff';
                    D.stern(c, p.x, p.y, p.r * (0.8 + 0.4 * a), 4, 0.2); c.fill();
                });
                // a tap scatters a handful of sparkles from the finger
                var z = d.z, i, b;
                z.b = z.b || [];
                if (z.zahl == null) { z.zahl = d.tipp.zahl; }
                if (d.tipp.zahl !== z.zahl) {
                    z.zahl = d.tipp.zahl;
                    for (i = 0; i < 12; i++) {
                        var w = i / 12 * ZWEI_PI + d.zufall(), v = (60 + 110 * d.zufall()) * u;
                        z.b.push({ x: d.tipp.x, y: d.tipp.y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: (6 + 8 * d.zufall()) * u, l: 1 });
                    }
                }
                for (i = z.b.length - 1; i >= 0; i--) {
                    b = z.b[i];
                    b.l -= d.dt / 1.6;
                    if (b.l <= 0) { z.b.splice(i, 1); continue; }
                    b.x += b.vx * d.dt; b.y += b.vy * d.dt; b.vx *= Math.exp(-d.dt * 1.5); b.vy = b.vy * Math.exp(-d.dt * 1.5) - 14 * u * d.dt;
                    c.globalAlpha = Math.min(1, b.l * 1.6); c.fillStyle = '#fffbe0';
                    D.stern(c, b.x, b.y, b.r * (0.5 + 0.5 * b.l), 4, 0.2); c.fill();
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 4
        {
            id: 'erdbeben', n: 'Erdbeben', bild: '📳',
            frag: `
float staerke(){
    float ph = mod(uZeit + 1.2, 3.2);
    return smoothstep(0.2, 0.6, ph) * (1.0 - smoothstep(1.7, 2.4, ph)) + 2.2 * exp(-min(uTippZeit, 50.0) * 1.5);
}
vec4 effekt(vec2 uv){
    float s = staerke();
    float k = floor(uZeit * 12.0), fk = fract(uZeit * 12.0);
    vec2 v = mix(zufall2(vec2(k, 3.7)), zufall2(vec2(k + 1.0, 3.7)), fk * fk * (3.0 - 2.0 * fk)) - 0.5;
    v *= s * 0.06;
    float w = (mix(zufall(vec2(k, 9.1)), zufall(vec2(k + 1.0, 9.1)), fk) - 0.5) * s * 0.035;
    vec2 p = dreh(w) * mitte(uv);
    // a crack: the two halves slide apart
    float riss = min(s, 1.7);
    float xr = (fbm(vec2(p.y * 4.0, 2.0)) - 0.5) * 0.4 + 0.1 * uSeite + (rauschen(vec2(p.y * 45.0, 7.0)) - 0.5) * 0.025;
    float sx = p.x - xr;
    float spalt = riss * 0.013 * (0.5 + rauschen(vec2(p.y * 9.0, 1.0)));
    float se = sx < 0.0 ? -1.0 : 1.0;
    p.x -= se * spalt;
    p.y += se * riss * 0.02;
    vec2 u = zurueck(p) + v;
    u.x += sin(uv.y * 30.0 + uZeit * 40.0) * s * 0.0025;
    float sp = s * 0.012 / uSeite;
    vec3 c = vec3(bildSp(u + vec2(sp, 0.0)).r, bildSp(u).g, bildSp(u - vec2(sp, 0.0)).b);
    float aa = 1.5 / uGroesse.y;
    float kante_ = abs(sx) - spalt;
    c = mix(c, c * 0.45, (1.0 - smoothstep(0.0, 0.012, kante_)) * min(riss, 1.0));
    c = mix(vec3(0.07, 0.04, 0.03), c, smoothstep(-aa, aa, kante_));
    // dust haze under the ceiling
    c = mix(c, vec3(0.62, 0.52, 0.42), 0.4 * min(s, 1.0) * smoothstep(0.45, 1.0, uv.y) * fbm(uv * vec2(4.0 * uSeite, 3.0) + vec2(0.0, uZeit * 0.6)));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var z = d.z, h = d.h, u = h / 480, i, p;
                var ph = (d.t + 1.2) % 3.2;
                var s = stufe(0.2, 0.6, ph) * (1 - stufe(1.7, 2.4, ph)) + 2.2 * Math.exp(-Math.min(d.tipp.zeit, 50) * 1.5);
                z.l = z.l || [];
                z.rest = Math.min(40, (z.rest || 0) + s * 75 * Math.min(d.dt, 0.1));
                while (z.rest >= 1) {
                    z.rest -= 1;
                    if (z.l.length < 170) {
                        z.l.push({ x: d.zufall() * d.w, y: -6 * u, vy: (70 + 230 * d.zufall()) * u, vx: (d.zufall() - 0.5) * 50 * u,
                            r: (1.5 + 5 * d.zufall()) * u, a: 0.35 + 0.45 * d.zufall(), stein: d.zufall() < 0.2, w: d.zufall() * 6.28 });
                    }
                }
                c.save();
                for (i = z.l.length - 1; i >= 0; i--) {
                    p = z.l[i];
                    p.y += p.vy * d.dt; p.x += p.vx * d.dt;
                    if (p.stein) { p.vy += 500 * u * d.dt; p.w += 5 * d.dt; }
                    var a = p.stein ? 1 : p.a * (1 - p.y / (0.8 * h));
                    if (p.y > h + 12 * u || a <= 0.01) { z.l.splice(i, 1); continue; }
                    c.globalAlpha = a;
                    if (p.stein) {
                        c.fillStyle = '#4e4034';
                        c.save(); c.translate(p.x, p.y); c.rotate(p.w);
                        c.beginPath(); c.moveTo(-p.r, -p.r * 0.6); c.lineTo(p.r * 0.7, -p.r); c.lineTo(p.r, p.r * 0.5); c.lineTo(-p.r * 0.4, p.r); c.closePath(); c.fill();
                        c.restore();
                    } else {
                        c.fillStyle = '#a58b6c';
                        kreis(c, p.x, p.y, p.r * 1.6); c.fill();
                    }
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 5
        {
            id: 'dreidbrille', n: '3D-Brille', bild: '🎦',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    float o = (0.012 + 0.008 * sin(uZeit * 0.9)) * mix(0.55, 1.5, 1.0 - uv.y) / uSeite;
    vec3 l = bild(uv + vec2(o, 0.0)).rgb, r = bild(uv - vec2(o, 0.0)).rgb;
    vec3 c = vec3(mix(hell(l), l.r, 0.3), mix(vec2(hell(r)), r.gb, 0.3));
    c = (c - 0.5) * 1.12 + 0.52;
    c *= vec3(1.0, 0.98, 0.92);
    c *= 1.0 - 0.4 * smoothstep(0.4, 0.95, length(p * vec2(0.85 / e, 1.1)));
    // card border with a rounded window, like an old 3D picture card
    float d = kasten(p, vec2(uSeite * 0.5, 0.5) - 0.07 * e) - 0.035 * e;
    c = mix(vec3(0.95, 0.92, 0.84) * (0.96 + 0.06 * rauschen(p * 90.0)), c, innen(d));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var h = d.h, e = E(d), b = 0.30 * e * h, hh = b * 0.36, r = hh * 0.28;
                c.save();
                c.translate(d.w - 0.05 * e * h - b / 2, h - 0.04 * e * h - hh / 2 - b * 0.06); c.rotate(-0.12);
                function form(dx, dy) {
                    c.beginPath();
                    c.moveTo(-b / 2 + r + dx, -hh / 2 + dy); c.lineTo(b / 2 - r + dx, -hh / 2 + dy); c.quadraticCurveTo(b / 2 + dx, -hh / 2 + dy, b / 2 + dx, -hh / 2 + r + dy);
                    c.lineTo(b / 2 + dx, hh / 2 - r + dy); c.quadraticCurveTo(b / 2 + dx, hh / 2 + dy, b / 2 - r + dx, hh / 2 + dy);
                    c.lineTo(b * 0.10 + dx, hh / 2 + dy); c.quadraticCurveTo(dx, -hh * 0.1 + dy, -b * 0.10 + dx, hh / 2 + dy);
                    c.lineTo(-b / 2 + r + dx, hh / 2 + dy); c.quadraticCurveTo(-b / 2 + dx, hh / 2 + dy, -b / 2 + dx, hh / 2 - r + dy);
                    c.lineTo(-b / 2 + dx, -hh / 2 + r + dy); c.quadraticCurveTo(-b / 2 + dx, -hh / 2 + dy, -b / 2 + r + dx, -hh / 2 + dy);
                    c.closePath();
                }
                c.fillStyle = 'rgba(0,0,0,0.35)'; form(b * 0.02, b * 0.03); c.fill();
                c.fillStyle = '#fdfdf8'; form(0, 0); c.fill();
                c.strokeStyle = '#2b2b2b'; c.lineWidth = Math.max(1, b * 0.012); c.stroke();
                c.fillStyle = 'rgba(232,28,40,0.9)'; D.rund(c, -b * 0.45, -hh * 0.3, b * 0.34, hh * 0.56, hh * 0.14); c.fill(); c.stroke();
                c.fillStyle = 'rgba(0,190,225,0.9)'; D.rund(c, b * 0.11, -hh * 0.3, b * 0.34, hh * 0.56, hh * 0.14); c.fill(); c.stroke();
                c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = Math.max(1, b * 0.018); c.lineCap = 'round';
                c.beginPath(); c.moveTo(-b * 0.40, -hh * 0.02); c.lineTo(-b * 0.33, -hh * 0.2); c.moveTo(b * 0.16, -hh * 0.02); c.lineTo(b * 0.23, -hh * 0.2); c.stroke();
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 6
        {
            id: 'kino', n: 'Kino', bild: '🎬',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    float st = 0.075 * e;                                                   // width of a perforation strip
    vec2 u = uv + vec2(0.0, (rauschen(vec2(uZeit * 4.0, 1.0)) - 0.5) * 0.008);
    float g = hell(bild(u).rgb);
    g = clamp((g - 0.5) * 1.35 + 0.5, 0.0, 1.0);
    float kg = max(1.0, floor(uGroesse.y / 320.0));
    g += (zufall(floor(uv * uGroesse / kg) + mod(floor(uZeit * 12.0), 64.0) * vec2(17.0, 31.0)) - 0.5) * 0.2;
    float fl = 0.80 + 0.10 * sin(uZeit * 5.0) + 0.06 * sin(uZeit * 8.3 + 1.0);
    float vig = 1.0 - fl * smoothstep(0.3, 0.9, length(p * vec2(0.9 / e, 1.25)));
    vec3 c = vec3(g) * vec3(1.0, 0.97, 0.90) * vig;
    c *= 1.0 - smoothstep(0.398, 0.402, abs(p.y));                          // black bars
    float rx = uSeite * 0.5 - abs(p.x);
    if (rx < st) {
        vec2 q = vec2(rx - st * 0.5, mod(p.y + uZeit * 0.04, 0.09) - 0.045);
        float dl = kasten(q, vec2(st * 0.25, 0.023) - 0.007) - 0.007;
        c = mix(vec3(0.035), vec3(0.93, 0.91, 0.84), innen(dl));
    }
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var h = d.h, e = E(d), r = 0.105 * e * h, x = (0.075 * e + 0.035 * e) * h + r, y = (0.10 + 0.035 * e) * h + r;
                var a = (d.t % 1) * ZWEI_PI - Math.PI / 2, zahl = String(3 - Math.floor(d.t % 3));
                c.save();
                c.fillStyle = 'rgba(0,0,0,0.3)';
                c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -Math.PI / 2, a); c.closePath(); c.fill();
                c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = Math.max(1, 0.006 * h);
                kreis(c, x, y, r); c.stroke();
                kreis(c, x, y, r * 0.8); c.stroke();
                c.beginPath(); c.moveTo(x - r * 1.18, y); c.lineTo(x + r * 1.18, y); c.moveTo(x, y - r * 1.18); c.lineTo(x, y + r * 1.18); c.stroke();
                c.lineWidth = Math.max(1, 0.009 * h);
                c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke();
                c.font = 'bold ' + Math.max(3, r * 1.15) + 'px ' + SERIF; c.textAlign = 'center'; c.textBaseline = 'middle';
                c.lineWidth = Math.max(1, r * 0.09); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.strokeText(zahl, x, y + r * 0.05);
                c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillText(zahl, x, y + r * 0.05);
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 7
        {
            id: 'zeitung', n: 'Zeitung', bild: '📰',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    // photo: x0, y0, x1, y1 in uv - the same numbers as zeitungFoto() in the drawing layer
    vec4 r = uSeite >= 1.0 ? vec4(0.03, 0.075, 0.75, 0.835) : vec4(0.04, 0.28, 0.96, 0.882);
    vec3 pap = vec3(0.93, 0.90, 0.82) * (0.95 + 0.07 * fbm(p * 5.0)) - 0.035 * rauschen(p * 300.0);
    pap *= 1.0 - 0.22 * smoothstep(0.5, 1.1, length((uv - 0.5) * 2.0));
    vec2 gr = r.zw - r.xy;
    vec2 q = (uv - r.xy) / gr;
    vec3 c = pap;
    if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
        float fa = gr.x * uSeite / gr.y;
        float n = min(135.0, uGroesse.y / 3.8);                             // dots per picture height
        vec2 g = dreh(0.7854) * p * n;
        vec2 z = floor(g) + 0.5;
        float du = 1.0 - hell(bild(ausschnitt(q, fa)).rgb);                 // read per pixel: the dots keep the fine lines
        du = clamp(du * 1.3 - 0.07, 0.0, 1.0);
        float rad = sqrt(du) * 0.74;
        float aa = 0.9 * n / uGroesse.y;
        float ti = (1.0 - smoothstep(rad - aa, rad + aa, length(g - z))) * step(0.015, du);
        c = mix(pap, vec3(0.09, 0.09, 0.10), ti);
        vec2 rd = min(q, 1.0 - q) * gr * vec2(uSeite, 1.0);
        c = mix(vec3(0.09), c, smoothstep(0.003, 0.0045, min(rd.x, rd.y)));
    }
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var w = d.w, h = d.h, quer = w >= h, f = zeitungFoto(w, h), tinte = '#1c1b1a';
                var x0 = f[0] * w, x1 = (quer ? 0.97 : f[2]) * w, k = f[1] * h, b = x1 - x0, i, t = heute();
                c.save();
                // date line
                wort(c, 'NR. 1', x0, 0.17 * k, 0.16 * k, b * 0.3, SERIF, tinte, 'left');
                wort(c, t.tag + '.' + t.monat + '.' + t.jahr, x0 + b / 2, 0.17 * k, 0.16 * k, b * 0.34, SERIF, tinte);
                c.fillStyle = tinte;
                for (i = 0; i < 3; i++) { D.stern(c, x1 - (0.08 + i * 0.2) * k, 0.16 * k, 0.07 * k); c.fill(); }
                c.fillRect(x0, 0.275 * k, b, Math.max(1, 0.02 * k));
                // headline
                wort(c, 'EXTRABLATT', x0 + b / 2, 0.60 * k, 0.52 * k, b * 0.98, SERIF, tinte);
                c.fillStyle = tinte;
                c.fillRect(x0, 0.865 * k, b, Math.max(1, 0.04 * k));
                c.fillRect(x0, 0.935 * k, b, Math.max(1, 0.012 * k));
                // "text"
                if (quer) {
                    spalte(c, 0.775 * w, k + 0.004 * h, 0.195 * w, 0.965 * h, 0.024 * h, 3, true);
                    c.fillStyle = 'rgba(45,42,40,0.62)';
                    c.fillRect(x0, 0.944 * h, 0.46 * w, 0.011 * h); c.fillRect(x0 + 0.48 * w, 0.944 * h, 0.16 * w, 0.011 * h);
                } else {
                    spalte(c, x0, 0.745 * h, b * 0.475, 0.98 * h, 0.0175 * h, 3, true);
                    spalte(c, x0 + b * 0.525, 0.745 * h, b * 0.475, 0.98 * h, 0.0175 * h, 40, false);
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 8
        {
            id: 'gesucht', n: 'Gesucht!', bild: '🤠',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    // torn parchment on dark boards
    float d = kasten(p, vec2(uSeite * 0.5, 0.5) - 0.034 * e);
    if (d > -0.12) { d += (fbm(p * 8.0 + 3.0) - 0.5) * 0.05 * e + (rauschen(p * 70.0) - 0.5) * 0.008; }   // the noise only matters near the edge
    vec3 holz = vec3(0.20, 0.12, 0.07) * (0.65 + 0.7 * rauschen(vec2(p.x * 2.5, p.y * 70.0)));
    holz *= 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.035, d));
    vec3 pap = mix(vec3(0.80, 0.66, 0.44), vec3(0.94, 0.85, 0.64), 0.6 * rauschen(p * 2.5 + 4.0) + 0.4 * rauschen(p * 7.0 + 9.0));
    pap -= 0.07 * smoothstep(0.55, 0.75, rauschen(p * 11.0 + 20.0));
    pap *= 1.0 - 0.5 * smoothstep(-0.08, 0.0, d);
    // photo
    vec4 r = vec4(0.09, 0.145, 0.91, 0.815);
    vec2 gr = r.zw - r.xy;
    vec2 q = (uv - r.xy) / gr;
    vec2 ph = gr * vec2(uSeite, 1.0) * 0.5;
    float dF = kasten(p - mitte((r.xy + r.zw) * 0.5), ph);
    float g = hell(bild(ausschnitt(clamp(q, 0.0, 1.0), ph.x / ph.y)).rgb);
    g = clamp((g - 0.5) * 1.25 + 0.5, 0.0, 1.0) + (zufall(uv * uGroesse) - 0.5) * 0.06;
    vec3 se = mix(vec3(0.17, 0.10, 0.05), vec3(0.96, 0.86, 0.66), g);
    se *= 1.0 - 0.45 * smoothstep(0.55, 1.2, length((q - 0.5) * 2.0));
    vec3 braun = vec3(0.22, 0.13, 0.07);
    vec3 c = pap;
    c = mix(c, braun, innen(dF - 0.021 * e) * (1.0 - innen(dF - 0.016 * e)));
    c = mix(c, braun, innen(dF - 0.009 * e));
    c = mix(c, se, innen(dF));
    c = mix(holz, c, innen(d));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var w = d.w, h = d.h, e = E(d), braun = '#3a2212', i;
                c.save();
                var m = wort(c, 'GESUCHT', w / 2, 0.104 * h, 0.125 * h, 0.6 * w, SERIF, braun);
                c.strokeStyle = braun; c.lineWidth = Math.max(0.5, m.gr * 0.035); c.lineJoin = 'round'; c.strokeText('GESUCHT', w / 2, 0.104 * h);
                c.fillStyle = braun;
                for (i = -1; i <= 1; i += 2) { D.stern(c, w / 2 + i * (m.b / 2 + 0.058 * e * h), 0.1 * h, 0.034 * e * h); c.fill(); }
                // reward: stars and coins instead of numbers; every tap changes the reward (3, 4, 5, 1, 2 coins)
                var sp = Math.min(0.075 * h, 0.8 * w / 9), y = 0.925 * h, r = Math.min(0.03 * h, sp * 0.42), n = 1 + (d.tipp.zahl + 2) % 5;
                for (i = 0; i < n; i++) { muenze(c, w / 2 + (i - (n - 1) / 2) * sp, y, r); }
                c.fillStyle = braun;
                for (i = 0; i < 4; i++) {
                    D.stern(c, w / 2 + (i % 2 ? 1 : -1) * ((n - 1) / 2 + 1 + Math.floor(i / 2)) * sp, y, r * 0.8); c.fill();
                }
                // nails
                for (i = -1; i <= 1; i += 2) {
                    var nx = w / 2 + i * (w / 2 - 0.085 * e * h), ny = 0.085 * e * h, nr = Math.max(1.2, 0.011 * h);
                    c.fillStyle = 'rgba(0,0,0,0.35)'; kreis(c, nx + nr * 0.4, ny + nr * 0.5, nr); c.fill();
                    c.fillStyle = '#4a4a4f'; kreis(c, nx, ny, nr); c.fill();
                    c.fillStyle = '#b9b9c2'; kreis(c, nx - nr * 0.3, ny - nr * 0.3, nr * 0.35); c.fill();
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 9
        {
            id: 'briefmarke', n: 'Briefmarke', bild: '💌',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    // envelope with a striped edge; every tap takes an envelope of another colour
    vec3 c = hsv2rgb(vec3(fract(0.58 + uTippZahl * 0.21), 0.28, 0.97)) * (0.95 + 0.08 * fbm(p * 20.0));
    float rd = min(uSeite * 0.5 - abs(p.x), 0.5 - abs(p.y));
    float sf = fract((p.x + p.y) / (0.11 * e));
    vec3 str = sf < 0.33 ? vec3(0.85, 0.12, 0.15) : (sf < 0.66 ? vec3(0.97) : vec3(0.12, 0.22, 0.62));
    c = mix(str, c, smoothstep(0.026 * e, 0.030 * e, rd));
    // the stamp, a little tilted
    vec2 q = dreh(0.035) * p;
    vec2 halb = vec2(uSeite * 0.5, 0.5) - 0.075 * e;
    c *= 1.0 - 0.4 * (1.0 - smoothstep(-0.005, 0.022, kasten(q - vec2(0.008, -0.011), halb)));
    vec2 n = floor(2.0 * halb / (0.038 * e) + 0.5);
    vec2 s = 2.0 * halb / n;
    vec2 m = mod(q + halb + 0.5 * s, s) - 0.5 * s;
    float loch = min(length(vec2(m.x, abs(q.y) - halb.y)), length(vec2(abs(q.x) - halb.x, m.y))) - 0.012 * e;
    float marke = max(kasten(q, halb), -loch);
    c = mix(c, vec3(0.985, 0.975, 0.94), innen(marke));
    // picture
    vec2 bh = halb - 0.042 * e;
    float dB = kasten(q, bh);
    vec3 f = bild(ausschnitt(q / (2.0 * bh) + 0.5, bh.x / bh.y)).rgb;
    f = mix(f, floor(f * 5.0 + 0.5) / 5.0, 0.55);
    f = mix(vec3(hell(f)), f, 1.25);
    c = mix(c, vec3(0.11, 0.16, 0.42), innen(dB));
    c = mix(c, f, innen(dB + 0.006 * e));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var w = d.w, h = d.h, e = E(d), hx = (w / h * 0.5 - 0.075 * e) * h, hy = (0.5 - 0.075 * e) * h, i, k, t = heute();
                var tinte = 'rgba(22,28,70,0.74)';
                c.save();
                c.translate(w / 2, h / 2); c.rotate(-0.035);
                // value mark: a star
                var sr = 0.052 * e * h, sx = -hx + 0.048 * e * h + sr * 1.35, sy = hy - 0.048 * e * h - sr * 1.35;
                c.lineJoin = 'round';
                c.fillStyle = '#fff'; c.strokeStyle = '#1b2460'; c.lineWidth = Math.max(1, sr * 0.16);
                D.stern(c, sx, sy, sr); c.fill(); c.stroke();
                // postmark over the top right corner
                var pr = 0.135 * e * h;
                c.translate(hx - pr * 0.95, -hy + pr * 1.0); c.rotate(-0.2);
                c.strokeStyle = tinte; c.fillStyle = tinte;
                c.lineWidth = Math.max(1, pr * 0.07); kreis(c, 0, 0, pr); c.stroke();
                c.lineWidth = Math.max(0.7, pr * 0.04); kreis(c, 0, 0, pr * 0.68); c.stroke();
                wort(c, t.tag + '.' + t.monat + '.', 0, 0, pr * 0.42, pr * 1.15, FETT, tinte);
                D.stern(c, 0, -pr * 0.42, pr * 0.13); c.fill();
                D.stern(c, 0, pr * 0.42, pr * 0.13); c.fill();
                c.lineWidth = Math.max(0.8, pr * 0.06); c.lineCap = 'round';
                for (i = -2; i <= 2; i++) {
                    c.beginPath();
                    for (k = 0; k <= 40; k++) { c.lineTo(-pr * 1.12 - k / 40 * pr * 2.5, i * pr * 0.3 + Math.sin(k / 40 * ZWEI_PI * 3.5) * pr * 0.07); }
                    c.stroke();
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 10
        {
            id: 'sofortbild', n: 'Sofortbild', bild: '📸',
            frag: HILF + `
float ziel(float n){ return (mod(n, 2.0) < 0.5 ? 1.0 : -1.0) * (0.045 + 0.03 * abs(sin(n * 1.7 + 1.0))); }
float winkel(){
    float z = min(uTippZeit, 50.0);
    return ziel(uTippZahl) + (ziel(uTippZahl - 1.0) - ziel(uTippZahl)) * exp(-z * 4.0) * cos(z * 9.0);
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    // cork board
    vec3 c = mix(vec3(0.58, 0.39, 0.22), vec3(0.80, 0.60, 0.38), fbm(p * 26.0));
    c *= 0.82 + 0.3 * rauschen(p * 140.0);
    c *= 1.0 - 0.4 * smoothstep(0.66, 0.78, rauschen(p * 55.0 + 9.0));
    // the photo hangs on its pin and swings around it
    vec2 halb = vec2(uSeite * 0.5 - 0.085 * e, 0.5 - 0.06 * e);
    vec2 nadel = vec2(0.0, halb.y - 0.035 * e);
    mat2 dm = dreh(winkel());
    vec2 q = dm * (p - nadel) + nadel;
    c *= 1.0 - 0.5 * (1.0 - smoothstep(-0.012, 0.035, kasten(dm * (p - nadel - vec2(0.012, -0.016)) + nadel, halb)));
    float dR = kasten(q, halb - 0.004) - 0.004;
    float ra = 0.038 * e, unten = 0.135 * e;
    vec2 bm = vec2(0.0, (unten - ra) * 0.5);
    vec2 bh = vec2(halb.x - ra, halb.y - (unten + ra) * 0.5);
    float dB = kasten(q - bm, bh);
    vec3 f = bild(ausschnitt((q - bm) / (2.0 * bh) + 0.5, bh.x / bh.y)).rgb;
    f = mix(vec3(hell(f)), f, 0.78);                                       // faded, warm
    f = f * 0.80 + 0.13;
    f *= vec3(1.08, 0.98, 0.82);
    f *= 1.0 - 0.3 * smoothstep(0.6, 1.3, length((q - bm) / bh));
    f *= 0.75 + 0.25 * smoothstep(0.0, 0.012, -dB);
    vec3 weiss = vec3(0.97, 0.96, 0.92) * (0.95 + 0.05 * rauschen(q * 60.0)) * (0.93 + 0.07 * smoothstep(-0.5, 0.5, q.y));
    c = mix(c, weiss, innen(dR));
    c = mix(c, f, innen(dB));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var h = d.h, e = E(d), hx = (d.w / h * 0.5 - 0.085 * e) * h, hy = (0.5 - 0.06 * e) * h;
                var nx = d.w / 2, ny = Y(d, 0) - hy + 0.035 * e * h, i;
                c.save();
                c.translate(nx, ny); c.rotate(-sofortWinkel(d.tipp.zahl, d.tipp.zeit));
                // a scribble and a heart in the wide bottom margin
                var my = 2 * hy - (0.035 + 0.0675) * e * h, a = 0.022 * e * h;
                c.strokeStyle = '#27439a'; c.lineWidth = Math.max(1, 0.009 * e * h); c.lineCap = 'round'; c.lineJoin = 'round';
                c.beginPath();
                for (i = 0; i <= 60; i++) {
                    var x = -hx * 0.82 + i / 60 * hx * 1.15;
                    c.lineTo(x + Math.sin(i * 1.05) * a * 0.5, my + Math.sin(i * 0.9 + 1) * a * (0.45 + 0.75 * rnd(Math.floor(i / 4))));
                }
                c.stroke();
                c.fillStyle = '#e0283c'; D.herz(c, hx * 0.66, my, 0.036 * e * h); c.fill();
                c.restore();
                // the pin
                var r = 0.024 * e * h;
                c.save();
                c.fillStyle = 'rgba(0,0,0,0.3)'; oval(c, nx + r * 0.7, ny + r * 0.9, r * 1.1, r * 0.8); c.fill();
                var g = c.createRadialGradient(nx - r * 0.35, ny - r * 0.4, r * 0.1, nx, ny, r);
                g.addColorStop(0, '#ff9a9a'); g.addColorStop(0.45, '#e01f2d'); g.addColorStop(1, '#8f0d17');
                c.fillStyle = g; kreis(c, nx, ny, r); c.fill();
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 11
        {
            id: 'drehwurm', n: 'Drehwurm', bild: '🌪️',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p0 = mitte(uv);
    float r = length(p0);
    float a = uZeit * 0.8 + 1.5 * sin(uZeit * 0.6) * (1.0 - smoothstep(0.0, 0.8, r));
    vec2 p = dreh(a) * p0 * (1.12 + 0.12 * sin(uZeit * 1.3));
    vec3 c = bildSp(zurueck(p)).rgb;
    vec3 h = rgb2hsv(c);
    h.x = fract(h.x + uZeit * 0.13 + r * 0.3);
    h.y = min(1.0, h.y * 1.2 + 0.08);
    c = hsv2rgb(h);
    // a rainbow spiral turns over it
    float sp = atan(p0.y, p0.x + 1.0e-5) * 2.0 + log(r + 0.03) * 7.0 - uZeit * 2.6;
    vec3 regen = hsv2rgb(vec3(fract(sp / TAU + uZeit * 0.05), 0.8, 1.0));
    c = mix(c, c * (0.6 + 0.8 * regen), (0.32 + 0.2 * sin(sp)) * smoothstep(0.05, 0.3, r));
    c *= 0.9 + 0.18 * sin(sp) * smoothstep(0.05, 0.3, r);
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 12
        {
            id: 'schneekugel', n: 'Schneekugel', bild: '⛄',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float R = min(0.43, uSeite * 0.46);
    vec2 m = vec2(0.0, 0.055);
    float aa = 1.5 / uGroesse.y;
    // a dark room with soft lights, a table below
    vec3 c = mix(vec3(0.17, 0.10, 0.30), vec3(0.04, 0.06, 0.20), uv.y);
    vec2 g = p * 4.0 + vec2(0.3, 0.1);
    vec2 z = floor(g);
    vec2 f = fract(g) - 0.5 - (zufall2(z) - 0.5) * 0.6;
    c += hsv2rgb(vec3(zufall(z + 3.0), 0.6, 1.0)) * 0.24 * (1.0 - smoothstep(0.05, 0.3, length(f)));
    float tisch = m.y - 1.02 * R;
    vec3 holzT = vec3(0.30, 0.17, 0.09) * (0.75 + 0.45 * rauschen(vec2(p.x * 3.0, p.y * 90.0)));
    holzT *= 1.0 - 0.6 * exp(-dot((p - vec2(0.0, m.y - 1.27 * R)) / vec2(R, 0.12 * R), (p - vec2(0.0, m.y - 1.27 * R)) / vec2(R, 0.12 * R)));
    c = mix(holzT, c, smoothstep(tisch - 0.003, tisch + 0.003, p.y));
    // the glass ball
    vec2 q = (p - m) / R;
    float r = length(q);
    if (r < 1.0) {
        float k = 0.58 + 0.42 * r * r;                                     // bulged like a lens
        vec3 b = bild(zurueck(q * 0.5 * k * min(uSeite, 1.0))).rgb;
        b *= 0.45 + 0.55 * smoothstep(0.0, 0.6, sqrt(1.0 - r * r));        // dark rim
        b = mix(b, vec3(0.7, 0.85, 1.0), 0.08);
        float bo = -0.70 + 0.045 * sin(q.x * 6.0 + 1.0) + 0.02 * sin(q.x * 15.0);
        b = mix(b, vec3(0.93, 0.96, 1.0) * (0.70 + 0.30 * smoothstep(-1.0, -0.62, q.y)), 1.0 - smoothstep(bo - 0.02, bo + 0.02, q.y));
        vec2 hq = dreh(-0.75) * (q - vec2(-0.52, 0.57));
        b += 0.6 * exp(-(hq.x * hq.x * 12.0 + hq.y * hq.y * 110.0));       // highlight
        b += vec3(0.6, 0.8, 1.0) * 0.4 * smoothstep(0.8, 1.0, r) * max(0.0, dot(q / max(r, 0.001), vec2(0.55, -0.83)));
        c = mix(c, b, 1.0 - smoothstep(1.0 - 2.0 * aa / R, 1.0, r));
    }
    c += vec3(0.5, 0.62, 0.75) * 0.5 * (1.0 - smoothstep(0.0, 0.014, abs(r - 0.993)));
    // wooden base
    float y1 = m.y - 0.80 * R, y0 = m.y - 1.28 * R;
    float ty = clamp((p.y - y0) / (y1 - y0), 0.0, 1.0);
    float bw = mix(0.82, 0.66, ty) * R;
    float so = (1.0 - smoothstep(-aa, aa, abs(p.x) - bw)) * smoothstep(y0 - aa, y0 + aa, p.y) * (1.0 - smoothstep(y1 - aa, y1 + aa, p.y));
    float deckel = 1.0 - smoothstep(0.94, 1.0, length((p - vec2(0.0, y1)) / vec2(0.66 * R, 0.075 * R)));
    float rund = sqrt(max(0.0, 1.0 - (p.x / bw) * (p.x / bw)));
    vec3 hz = vec3(0.50, 0.26, 0.11) * (0.45 + 0.65 * rund) * (0.85 + 0.25 * rauschen(vec2(p.x * 50.0 / R, p.y * 5.0)));
    hz = mix(hz, vec3(0.95, 0.72, 0.25) * (0.5 + 0.7 * rund), smoothstep(0.14, 0.17, ty) * (1.0 - smoothstep(0.27, 0.30, ty)));
    c = mix(c, hz, so);
    c = mix(c, vec3(0.62, 0.35, 0.16) * (0.7 + 0.5 * rund), deckel * step(y1, p.y));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var z = d.z, h = d.h, R = Math.min(0.43, d.w / h * 0.46) * h, mx = d.w / 2, my = Y(d, 0.055), i, p, l;
                if (!z.f) {
                    z.f = []; z.zahl = d.tipp.zahl; z.wirbel = 0;
                    for (i = 0; i < 80; i++) {
                        var a = d.zufall() * ZWEI_PI, q = Math.sqrt(d.zufall()) * 0.9;
                        z.f.push({ x: Math.cos(a) * q, y: Math.sin(a) * q * 0.8 - 0.12, vx: 0, vy: 0.1, r: 0.011 + d.zufall() * 0.02, ph: d.zufall() * 6.28, s: 0.6 + d.zufall() * 0.8 });
                    }
                }
                if (d.tipp.zahl !== z.zahl) {                                   // shaken
                    z.zahl = d.tipp.zahl; z.wirbel = 1;
                    for (i = 0; i < z.f.length; i++) { z.f[i].vx = (d.zufall() - 0.5) * 4; z.f[i].vy = -(0.8 + d.zufall() * 2.6); }
                }
                var dt = Math.min(d.dt, 0.1), k = Math.min(1, dt * 2.5);
                z.wirbel *= Math.exp(-dt * 0.9);
                c.save();
                c.fillStyle = '#fff';
                for (i = 0; i < z.f.length; i++) {
                    p = z.f[i];
                    var zx = 0.22 * Math.sin(d.t * 0.7 + p.y * 2.5 + p.ph) - p.y * 1.7 * z.wirbel;
                    var zy = 0.16 * p.s + p.x * 1.7 * z.wirbel;
                    p.vx += (zx - p.vx) * k; p.vy += (zy - p.vy) * k;
                    p.x += p.vx * dt; p.y += p.vy * dt;
                    l = Math.sqrt(p.x * p.x + p.y * p.y);
                    if (l > 0.93) {
                        var nx = p.x / l, ny = p.y / l, vn = p.vx * nx + p.vy * ny;
                        p.x = nx * 0.93; p.y = ny * 0.93;
                        if (vn > 0) { p.vx -= 1.5 * vn * nx; p.vy -= 1.5 * vn * ny; }
                    }
                    if (p.y > 0.67) {
                        if (z.wirbel < 0.3) {                                   // landed: falls in again from the top
                            p.x = (d.zufall() - 0.5) * 1.5; p.y = -Math.sqrt(1 - p.x * p.x) * 0.9; p.vx = 0; p.vy = 0.1;
                        } else { p.y = 0.67; }
                    }
                    c.globalAlpha = 0.92;
                    kreis(c, mx + p.x * R, my + p.y * R, p.r * R); c.fill();
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 13
        {
            id: 'geldschein', n: 'Geldschein', bild: '🏦',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    float px = 1.0 / uGroesse.y;
    vec3 pap = vec3(0.87, 0.92, 0.79) * (0.96 + 0.06 * fbm(p * 6.0));
    vec3 tin = vec3(0.03, 0.27, 0.16);
    vec2 ov = vec2(uSeite * 0.385, 0.39);
    float ro = length(p / ov);
    float n = min(84.0, uGroesse.y / 4.5);                                 // engraving lines per picture height
    float sw = 1.6 * n * px;
    vec3 c;
    if (ro < 1.0) {
        // portrait: wavy lines, thick where the picture is dark, cross lines in the darkest parts, outlines on top
        vec2 kam = ausschnitt(p / (2.0 * ov) + 0.5, ov.x / ov.y);
        float du = clamp((1.0 - hell(bild(kam).rgb)) * 1.3 - 0.1, 0.0, 1.0);
        float l1 = abs(fract(p.y * n + 0.4 * sin(p.x * n * 0.5)) - 0.5) * 2.0;
        float d1 = 0.13 + du * 1.05;
        float t1 = 1.0 - smoothstep(d1 - sw, d1 + sw, l1);
        float l2 = abs(fract((p.x * 0.8 + p.y * 0.6) * n) - 0.5) * 2.0;
        float d2 = max(0.0, du - 0.5) * 1.6;
        float t2 = (1.0 - smoothstep(d2 - sw, d2 + sw, l2)) * step(0.03, d2);
        float t3 = smoothstep(0.18, 0.5, kante(kam));
        c = mix(pap * 1.05, tin, max(max(t1, t2), t3) * 0.95);
    } else {
        float an = atan(p.y, p.x);
        float g1 = sin(ro * 100.0 + 2.5 * sin(an * 16.0));
        c = mix(pap, tin, 0.30 * smoothstep(0.55, 0.9, g1));
        if (ro < 1.10) {                                                   // oval frame with pearls
            float t = (ro - 1.0) / 0.10;
            float pe = length(vec2(fract(an * 56.0 / TAU) - 0.5, t - 0.5));
            float hl = max(1.0 - smoothstep(0.24, 0.32, pe), (1.0 - smoothstep(0.03, 0.06, abs(t - 0.10))));
            hl = max(hl, 1.0 - smoothstep(0.03, 0.06, abs(t - 0.90)));
            c = mix(tin, pap * 1.05, hl);
        }
    }
    // guilloche border
    float rd = min(uSeite * 0.5 - abs(p.x), 0.5 - abs(p.y));
    float t = (rd - 0.015 * e) / (0.05 * e);
    if (t < 1.0) {
        float s = (0.5 - abs(p.y) < uSeite * 0.5 - abs(p.x)) ? p.x : p.y;
        float li = 0.0;
        float dick = 0.06;
        for (int i = 0; i < 4; i++) {
            float y = 0.5 + 0.40 * sin(s * 80.0 / e + float(i) * 1.5708);
            li = max(li, 1.0 - smoothstep(dick, dick + 3.0 * px / (0.05 * e), abs(t - y)));
        }
        li = max(li, 1.0 - smoothstep(0.05, 0.10, min(abs(t), abs(1.0 - t))));
        c = mix(pap * 1.04, tin, li * 0.92 * step(0.0, t + 0.08));
    }
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var h = d.h, e = E(d), r = 0.062 * e * h, i, k;
                c.save();
                for (i = 0; i < 4; i++) {
                    var x = d.w / 2 + (i % 2 ? 1 : -1) * (d.w / 2 - 0.082 * e * h), y = h / 2 + (i < 2 ? -1 : 1) * (h / 2 - 0.082 * e * h);
                    c.fillStyle = '#0c4729';
                    c.beginPath();
                    for (k = 0; k <= 48; k++) { var a = k / 48 * ZWEI_PI, q = r * (1 + 0.07 * Math.cos(a * 12)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
                    c.closePath(); c.fill();
                    c.strokeStyle = '#dbe8c8'; c.lineWidth = Math.max(0.7, r * 0.06);
                    kreis(c, x, y, r * 0.8); c.stroke();
                    c.fillStyle = '#e8f1d6'; D.stern(c, x, y, r * 0.6); c.fill();
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 14
        {
            id: 'eilmeldung', n: 'Eilmeldung', bild: '📢',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 c = bild(uv).rgb;
    c = (c - 0.5) * 1.12 + 0.5;
    c = mix(vec3(hell(c)), c, 1.15);
    c *= 1.0 - 0.35 * smoothstep(0.45, 0.95, length(p * vec2(0.8 / min(uSeite, 1.0), 1.0)));
    c = mix(c, vec3(0.02, 0.08, 0.28), 0.6 * (1.0 - smoothstep(0.0, 0.34, uv.y)));   // studio blue behind the banner
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var w = d.w, h = d.h, x0 = 0.03 * w, x1 = 0.97 * w, i;
                var yT = 0.735 * h, hT = 0.105 * h, yL = yT + hT, hL = 0.095 * h;
                c.save();
                // red title bar with moving white stripes
                var g = c.createLinearGradient(0, yT, 0, yT + hT);
                g.addColorStop(0, '#f02a35'); g.addColorStop(1, '#b3000f');
                c.fillStyle = g; c.fillRect(x0, yT, x1 - x0, hT);
                var m = wort(c, 'EILMELDUNG', x0 + 0.025 * h, yT + hT * 0.54, hT * 0.7, (x1 - x0) - 0.05 * h, FETT, '#fff', 'left', '900');
                var sx = x0 + 0.025 * h + m.b + 0.04 * h;
                if (x1 - sx > 0.06 * h) {
                    c.save();
                    c.beginPath(); c.rect(sx, yT, x1 - sx, hT); c.clip();
                    c.fillStyle = '#fff';
                    var sb = 0.06 * h, off = (d.t * 0.05 * h) % (sb * 2);
                    for (i = -2; i < (x1 - sx) / (sb * 2) + 2; i++) {
                        var px = sx + i * sb * 2 + off;
                        c.beginPath(); c.moveTo(px + hT * 0.5, yT); c.lineTo(px + hT * 0.5 + sb, yT); c.lineTo(px + sb, yT + hT); c.lineTo(px, yT + hT); c.closePath(); c.fill();
                    }
                    c.restore();
                }
                // ticker of pictures instead of text
                c.fillStyle = '#fff'; c.fillRect(x0, yL, x1 - x0, hL);
                c.fillStyle = '#12224f'; c.fillRect(x0, yL + hL, x1 - x0, 0.014 * h);
                c.save();
                c.beginPath(); c.rect(x0, yL, x1 - x0, hL); c.clip();
                var ab = 0.135 * h, n = TICKER.length, lauf = (d.t * 0.2 * h) % (n * ab), bis = n + Math.ceil((x1 - x0) / ab) + 2;
                for (i = 0; i < bis; i++) {
                    var ex = x0 + (i + 0.5) * ab - lauf;
                    if (ex < x0 - ab || ex > x1 + ab) { continue; }
                    D.emoji(c, TICKER[i % n], ex, yL + hL * 0.5, hL * 0.72);
                    c.fillStyle = '#d0101c'; kreis(c, ex + ab * 0.5, yL + hL * 0.5, hL * 0.07); c.fill();
                }
                c.restore();
                // LIVE with a slowly blinking dot
                var bh = 0.075 * h, by = 0.04 * h;
                c.font = '900 ' + Math.max(3, bh * 0.6) + 'px ' + FETT;
                var bb = c.measureText('LIVE').width + bh * 1.2;
                c.fillStyle = '#d0101c'; D.rund(c, x0, by, bb, bh, bh * 0.22); c.fill();
                c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle';
                c.fillText('LIVE', x0 + bh * 0.88, by + bh * 0.54);
                c.globalAlpha = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(d.t * ZWEI_PI));
                kreis(c, x0 + bh * 0.48, by + bh * 0.5, bh * 0.2); c.fill();
                c.globalAlpha = 1;
                // channel globe
                var gr = 0.062 * h, gx = x1 - gr, gy = by + gr;
                var gg = c.createRadialGradient(gx - gr * 0.3, gy - gr * 0.3, gr * 0.1, gx, gy, gr);
                gg.addColorStop(0, '#5cb8ff'); gg.addColorStop(1, '#0b3a9c');
                c.fillStyle = gg; kreis(c, gx, gy, gr); c.fill();
                c.save();
                kreis(c, gx, gy, gr); c.clip();
                c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = Math.max(0.7, gr * 0.06);
                var dr = (d.t * 0.25) % 1;
                for (i = 0; i < 3; i++) { oval(c, gx, gy, gr * Math.abs(Math.cos(Math.PI * (i + dr) / 3)), gr); c.stroke(); }
                c.beginPath(); c.moveTo(gx - gr, gy); c.lineTo(gx + gr, gy); c.stroke();
                oval(c, gx, gy - gr * 1.05, gr * 1.1, gr * 0.62); c.stroke();
                oval(c, gx, gy + gr * 1.05, gr * 1.1, gr * 0.62); c.stroke();
                c.restore();
                c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, gr * 0.1); kreis(c, gx, gy, gr); c.stroke();
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 15
        {
            id: 'spielkarte', n: 'Spielkarte', bild: '🃏',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    // green felt
    vec3 c = vec3(0.04, 0.38, 0.18) * (0.8 + 0.35 * rauschen(p * 260.0)) * (1.15 - 0.6 * length(p));
    vec2 halb = vec2(uSeite * 0.5 - 0.055 * e, 0.5 - 0.045 * e);
    float rr = 0.05 * e;
    float dK = kasten(p, halb - rr) - rr;
    c *= 1.0 - 0.55 * (1.0 - smoothstep(-0.005, 0.03, kasten(p - vec2(0.008, -0.012), halb - rr) - rr));
    // picture field: top half upright, bottom half turned by 180 degrees
    vec2 bh = vec2(halb.x - 0.105 * e, halb.y - 0.04 * e);
    float rb = 0.015 * e;
    float dB = kasten(p, bh - rb) - rb;
    vec2 q = p.y < 0.0 ? -p : p;
    vec2 qq = vec2(q.x / (2.0 * bh.x) + 0.5, q.y / bh.y);
    float fa = 2.0 * bh.x / bh.y;
    vec2 s = fa < uSeite ? vec2(fa / uSeite, 1.0) : vec2(1.0, uSeite / fa);
    float lo = clamp(0.62 - 0.5 * s.y, 0.0, 1.0 - s.y);
    vec3 f = bild(vec2(0.5 + (qq.x - 0.5) * s.x, lo + qq.y * s.y)).rgb;
    f = mix(f, floor(f * 5.0 + 0.5) / 5.0, 0.45);
    f = mix(vec3(hell(f)), f, 1.2);
    vec3 gold = vec3(0.86, 0.63, 0.12);
    f = mix(gold, f, smoothstep(0.004, 0.006, abs(p.y)));
    vec3 k = vec3(0.985, 0.98, 0.95);
    k = mix(k, vec3(0.10, 0.12, 0.35), innen(dB - 0.008 * e));
    k = mix(k, gold, innen(dB));
    k = mix(k, f, innen(dB + 0.006 * e));
    c = mix(c, k, innen(dK));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var h = d.h, e = E(d), hx = (d.w / h * 0.5 - 0.055 * e) * h, hy = (0.5 - 0.045 * e) * h, r = 0.034 * e * h, k;
                var art = d.tipp.zahl % 3;                                      // a tap deals another suit: heart, diamond, clover
                for (k = 0; k < 2; k++) {
                    c.save();
                    c.translate(d.w / 2, h / 2);
                    if (k) { c.rotate(Math.PI); }
                    var x = -hx + 0.053 * e * h, y = -hy + 0.085 * e * h, sy = y + 0.085 * e * h, q = r * 0.9;
                    krone(c, x, y, r);
                    if (art === 0) {
                        c.fillStyle = '#d0181f'; D.herz(c, x, sy, q); c.fill();
                    } else if (art === 1) {
                        c.fillStyle = '#d0181f';
                        c.beginPath(); c.moveTo(x, sy - q * 1.15); c.lineTo(x + q * 0.85, sy); c.lineTo(x, sy + q * 1.15); c.lineTo(x - q * 0.85, sy); c.closePath(); c.fill();
                    } else {
                        c.fillStyle = '#1d1d28';
                        kreis(c, x, sy - q * 0.5, q * 0.5); c.fill();
                        kreis(c, x - q * 0.52, sy + q * 0.2, q * 0.5); c.fill();
                        kreis(c, x + q * 0.52, sy + q * 0.2, q * 0.5); c.fill();
                        c.beginPath(); c.moveTo(x, sy); c.lineTo(x + q * 0.35, sy + q * 1.1); c.lineTo(x - q * 0.35, sy + q * 1.1); c.closePath(); c.fill();
                    }
                    c.restore();
                }
            }
        },
        // ------------------------------------------------------------------ 16
        {
            id: 'museum', n: 'Museum', bild: '🏛️',
            frag: HILF + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float e = min(uSeite, 1.0);
    // spotlight from above
    float sig = 0.22 + 0.42 * (0.5 - p.y);
    float kegel = exp(-p.x * p.x / (sig * sig)) * (0.5 + 0.5 * smoothstep(-0.5, 0.5, p.y));
    // dark red wall with a faint pattern, floor below
    float mu = smoothstep(0.35, 0.6, abs(sin(p.x * 26.0) * sin(p.y * 26.0 + 1.0)));
    vec3 c = vec3(0.52, 0.07, 0.10) * (0.92 + 0.14 * mu) * (0.28 + 1.05 * kegel);
    float bo = -0.455;
    c = mix(c, vec3(0.20, 0.05, 0.06), 1.0 - smoothstep(bo + 0.022, bo + 0.026, p.y));
    c = mix(vec3(0.25, 0.15, 0.08) * (0.7 + 0.5 * rauschen(vec2(p.x * 8.0, p.y * 80.0))), c, smoothstep(bo - 0.002, bo + 0.002, p.y));
    // golden frame
    vec2 fm = vec2(0.0, 0.08);
    vec2 fh = vec2(uSeite * 0.5 - 0.085 * e, 0.39);
    float br = 0.05 * e;
    vec2 a = abs(p - fm) - fh;
    float dA = kasten(p - fm, fh);
    float dI = kasten(p - fm, fh - br);
    c *= 1.0 - 0.6 * (1.0 - smoothstep(-0.01, 0.05, kasten(p - fm - vec2(0.0, -0.03), fh)));
    if (dA < 0.0 && dI > 0.0) {
        float t = clamp(-dA / br, 0.0, 1.0);
        bool quer = a.y > a.x;
        float s = quer ? p.x : p.y - fm.y;
        float ri = quer ? sign(p.y - fm.y) : 0.3;
        float li = 0.60 + 0.36 * cos(t * PI) * ri;
        li += 0.20 * cos(s * TAU / (br * 0.55)) * sin(t * PI);              // carved ribs
        vec2 pe = vec2(fract(s / (br * 0.3)) - 0.5, (t - 0.84) / 0.3);      // pearls on the inner lip
        li = mix(li, 0.7 + 0.9 * (0.15 - pe.y), 1.0 - smoothstep(0.26, 0.4, length(pe)));
        vec3 gold = mix(vec3(0.40, 0.22, 0.04), vec3(1.0, 0.83, 0.36), clamp(li, 0.0, 1.0));
        gold += vec3(1.0, 0.95, 0.7) * 0.3 * pow(max(0.0, 1.0 - abs(t - 0.38) * 5.0), 2.0);
        gold *= 0.5 + 0.5 * smoothstep(0.0, 0.07, t) * smoothstep(0.0, 0.05, 1.0 - t);
        c = gold * (0.55 + 0.75 * kegel);
    }
    if (dI <= 0.0) {
        vec2 bh = fh - br;
        vec2 qq = (p - fm) / (2.0 * bh) + 0.5;
        vec3 f = bild(ausschnitt(qq, bh.x / bh.y)).rgb;
        f = mix(vec3(hell(f)), f, 1.15) * vec3(1.04, 0.97, 0.84);          // old varnish
        float wf = min(900.0, uGroesse.y * 1.2);
        f *= 0.97 + 0.03 * sin(p.x * wf) * sin(p.y * wf);                   // canvas
        f *= 1.0 - 0.4 * smoothstep(0.6, 1.25, length((qq - 0.5) * 2.0));
        f *= 0.66 + 0.55 * kegel;
        f *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.025, -dI));
        c = f;
    }
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var w = d.w, h = d.h, e = E(d), i, g;
                c.save();
                // brass plate under the painting
                var pb = 0.25 * e * h, ph = 0.052 * h, px = w / 2 - pb / 2, py = Y(d, -0.35);
                c.fillStyle = 'rgba(0,0,0,0.4)'; D.rund(c, px + ph * 0.06, py + ph * 0.1, pb, ph, ph * 0.12); c.fill();
                g = c.createLinearGradient(0, py, 0, py + ph);
                g.addColorStop(0, '#f6de8b'); g.addColorStop(0.5, '#c99a2c'); g.addColorStop(1, '#8c6412');
                c.fillStyle = g; D.rund(c, px, py, pb, ph, ph * 0.12); c.fill();
                c.fillStyle = 'rgba(60,38,5,0.75)';
                c.fillRect(px + pb * 0.2, py + ph * 0.26, pb * 0.6, ph * 0.16);
                c.fillRect(px + pb * 0.3, py + ph * 0.58, pb * 0.4, ph * 0.13);
                kreis(c, px + pb * 0.07, py + ph * 0.5, ph * 0.08); c.fill();
                kreis(c, px + pb * 0.93, py + ph * 0.5, ph * 0.08); c.fill();
                // rope barrier
                var xl = w / 2 - (w / 2 - 0.06 * e * h), xr = w - xl, yo = Y(d, -0.215), yu = Y(d, -0.478), sb = 0.011 * e * h;
                c.lineCap = 'round';
                c.strokeStyle = '#5e0812'; c.lineWidth = Math.max(1.5, 0.026 * e * h);
                c.beginPath(); c.moveTo(xl, yo + 0.035 * h); c.quadraticCurveTo(w / 2, Y(d, -0.66), xr, yo + 0.035 * h); c.stroke();
                c.strokeStyle = '#c21c30'; c.lineWidth = Math.max(1, 0.013 * e * h);
                c.beginPath(); c.moveTo(xl, yo + 0.032 * h); c.quadraticCurveTo(w / 2, Y(d, -0.655), xr, yo + 0.032 * h); c.stroke();
                for (i = 0; i < 2; i++) {
                    var x = i ? xr : xl;
                    c.fillStyle = 'rgba(0,0,0,0.35)'; oval(c, x, yu + 0.004 * h, 0.05 * e * h, 0.014 * h); c.fill();
                    g = c.createLinearGradient(x - sb * 2.4, 0, x + sb * 2.4, 0);
                    g.addColorStop(0, '#8c6412'); g.addColorStop(0.4, '#ffe9a0'); g.addColorStop(1, '#a87a18');
                    c.fillStyle = g;
                    oval(c, x, yu, 0.042 * e * h, 0.012 * h); c.fill();
                    c.fillRect(x - sb, yo, sb * 2, yu - yo);
                    D.rund(c, x - sb * 1.7, yo + 0.022 * h, sb * 3.4, 0.022 * h, sb * 0.6); c.fill();
                    kreis(c, x, yo - sb * 0.6, sb * 2.1); c.fill();
                }
                c.restore();
            }
        }
    ]);
})();
