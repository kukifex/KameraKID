/* KameraKID - effects of group "welt" (Wetter und Welten): the child is somewhere else or in some weather.
   The whole camera picture stays visible (nobody is cut out here - that is group "wo").
   Shader = light, weather, glass. Deko = the things that fly: flakes, bubbles, hearts, leaves, bats, bolts. */
(function () {
    'use strict';
    var KK = window.KK, D = KK.deko;

    // true exactly once for every new tap (never for a tap that happened before the effect was shown)
    function neuerTipp(d) {
        var z = d.z, n = d.tipp ? d.tipp.zahl : 0;
        var neu = z.tippZahl_ !== undefined && n !== z.tippZahl_ && n > 0;
        z.tippZahl_ = n;
        return neu;
    }
    function wahl(d, liste) { return liste[Math.floor(d.zufall() * liste.length) % liste.length]; }

    // ---- own shapes ----
    // a leaf around 0,0, tip up, about 1 unit long in each direction. art 0 = beech, 1 = maple, 2 = oak
    function blattPfad(c, art) {
        var i, s, x;
        c.beginPath();
        if (art === 0) {
            c.moveTo(0, -1);
            c.bezierCurveTo(0.78, -0.55, 0.72, 0.5, 0, 0.9);
            c.bezierCurveTo(-0.72, 0.5, -0.78, -0.55, 0, -1);
        } else if (art === 1) {
            var m = [[0, -1], [0.17, -0.55], [0.44, -0.72], [0.4, -0.3], [0.98, -0.38], [0.72, 0], [0.86, 0.3], [0.4, 0.26], [0.42, 0.6], [0.1, 0.45]];
            c.moveTo(0, -1);
            for (i = 1; i < m.length; i++) { c.lineTo(m[i][0], m[i][1]); }
            c.lineTo(0, 0.55);
            for (i = m.length - 1; i > 0; i--) { c.lineTo(-m[i][0], m[i][1]); }
        } else {
            c.moveTo(0, -1);
            for (i = 1; i <= 20; i++) { s = i / 20; x = 0.62 * Math.sin(Math.PI * s) * (0.72 + 0.28 * Math.cos(s * Math.PI * 9)); c.lineTo(x, -1 + 1.9 * s); }
            for (i = 19; i >= 0; i--) { s = i / 20; x = 0.62 * Math.sin(Math.PI * s) * (0.72 + 0.28 * Math.cos(s * Math.PI * 9)); c.lineTo(-x, -1 + 1.9 * s); }
        }
        c.closePath();
    }
    function blatt(c, x, y, gr, winkel, kipp, art, farbe, adern) {
        var k = Math.cos(kipp);
        if (Math.abs(k) < 0.1) { k = 0.1; }
        c.save();
        c.translate(x, y); c.rotate(winkel); c.scale(gr * k, gr);
        blattPfad(c, art);
        c.fillStyle = farbe; c.fill();
        if (adern) {
            c.strokeStyle = 'rgba(70,30,10,0.55)'; c.lineWidth = 0.07; c.lineCap = 'round';
            c.beginPath(); c.moveTo(0, -0.8); c.lineTo(0, 1.3);
            c.moveTo(0, 0.35); c.lineTo(0.38, 0.05); c.moveTo(0, 0.35); c.lineTo(-0.38, 0.05);
            c.moveTo(0, -0.1); c.lineTo(0.34, -0.38); c.moveTo(0, -0.1); c.lineTo(-0.34, -0.38);
            c.stroke();
        }
        c.restore();
    }
    // a little bat, wing span about 2 * gr. schlag -1..1 = wings down..up
    function fledermaus(c, x, y, gr, schlag, farbe) {
        var s, f = schlag;
        c.save();
        c.translate(x, y); c.scale(gr, gr);
        c.fillStyle = farbe;
        for (s = -1; s <= 1; s += 2) {
            c.beginPath();
            c.moveTo(0, -0.12);
            c.quadraticCurveTo(0.45 * s, -0.5 - 0.35 * f, 1.0 * s, -0.2 - 0.6 * f);
            c.quadraticCurveTo(0.82 * s, 0.0 - 0.3 * f, 0.68 * s, 0.2 - 0.36 * f);
            c.quadraticCurveTo(0.52 * s, 0.02 - 0.16 * f, 0.36 * s, 0.26 - 0.16 * f);
            c.quadraticCurveTo(0.22 * s, 0.08, 0, 0.22);
            c.closePath(); c.fill();
        }
        c.beginPath(); c.ellipse(0, 0.06, 0.14, 0.24, 0, 0, 7); c.fill();                 // body
        c.beginPath(); c.arc(0, -0.2, 0.15, 0, 7); c.fill();                              // head
        c.beginPath(); c.moveTo(-0.14, -0.26); c.lineTo(-0.11, -0.46); c.lineTo(-0.02, -0.32);
        c.moveTo(0.14, -0.26); c.lineTo(0.11, -0.46); c.lineTo(0.02, -0.32); c.fill();    // ears
        c.fillStyle = '#ffe98a';
        c.beginPath(); c.arc(-0.06, -0.21, 0.03, 0, 7); c.arc(0.06, -0.21, 0.03, 0, 7); c.fill();
        c.restore();
    }
    // a friendly little ghost, r = half its width
    function gespenst(c, x, y, r, alpha, t) {
        var i, n = 3, b = 2 * r / n;
        c.save();
        c.translate(x, y); c.globalAlpha = alpha;
        c.beginPath();
        c.moveTo(-r, 1.3 * r); c.lineTo(-r, 0); c.arc(0, 0, r, Math.PI, 0); c.lineTo(r, 1.3 * r);
        for (i = 0; i < n; i++) { c.quadraticCurveTo(r - b * (i + 0.5), 1.3 * r - 0.42 * r * (1 + 0.3 * Math.sin(t * 5 + i)), r - b * (i + 1), 1.3 * r); }
        c.closePath();
        c.fillStyle = '#f4f8ff'; c.fill();
        c.fillStyle = '#26243a';
        c.beginPath(); c.ellipse(-0.36 * r, -0.1 * r, 0.14 * r, 0.2 * r, 0, 0, 7); c.ellipse(0.36 * r, -0.1 * r, 0.14 * r, 0.2 * r, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(0, 0.42 * r, 0.16 * r, 0.2 * r, 0, 0, 7); c.fill();
        c.restore();
    }
    // lightning: a jagged main line from (x0, y0) to (x1, y1) with a few side branches
    function blitzBahn(d, x0, y0, x1, y1) {
        var s = d.h / 480, n = 11, i, j, aeste = [], haupt = [];
        for (i = 0; i <= n; i++) {
            var f = i / n, zack = (i === 0 || i === n) ? 0 : (d.zufall() - 0.5) * 50 * s;
            haupt.push([x0 + (x1 - x0) * f + zack, y0 + (y1 - y0) * f]);
        }
        aeste.push({ p: haupt, b: 1 });
        for (i = 0; i < 3; i++) {
            var k = 2 + Math.floor(d.zufall() * (n - 4)), ri = d.zufall() < 0.5 ? -1 : 1;
            var x = haupt[k][0], y = haupt[k][1], ast = [[x, y]], m = 3 + Math.floor(d.zufall() * 3);
            for (j = 0; j < m; j++) { x += ri * (12 + d.zufall() * 28) * s; y += (8 + d.zufall() * 26) * s; ast.push([x, y]); }
            aeste.push({ p: ast, b: 0.5 });
        }
        return aeste;
    }

    var BUNT = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#007aff', '#af52de', '#ff2d92'];
    var ROSA = ['#ff4f81', '#ff2d55', '#e0245e', '#ff7eb6', '#ff9ecb', '#d81b60'];
    var LAUB = ['#c0392b', '#e67e22', '#f1c40f', '#a0522d', '#d35400', '#e8b923', '#8e3b1f', '#b5651d'];

    KK.fx.reg('welt', [
        // ------------------------------------------------------------------ 1
        {
            id: 'schneesturm', n: 'Schneesturm', bild: '🌨️',
            frag: `
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    vec3 c = bild(uv).rgb;
    c = mix(c, vec3(hell(c)) * vec3(0.82, 0.93, 1.12), 0.6);
    // gusts of fine snow blow across
    float dunst = fbm(q * vec2(2.2, 3.4) + vec2(-uZeit * 0.9, uZeit * 0.2));
    float unten = 1.0 - smoothstep(0.0, 0.3, uv.y);
    c = mix(c, vec3(0.92, 0.96, 1.0), 0.10 + 0.36 * smoothstep(0.3, 0.8, dunst) + 0.35 * unten);
    // a snow drift lies along the bottom edge
    float wehe = 0.055 + 0.05 * rauschen(vec2(q.x * 2.3, 3.0)) + 0.012 * sin(q.x * 9.0);
    float schnee = 1.0 - smoothstep(wehe - 0.012, wehe, uv.y);
    c = mix(c, vec3(0.97, 0.985, 1.0) - 0.45 * (wehe - uv.y), schnee);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480;
                c.save();
                c.fillStyle = '#fff';
                D.teilchen(c, d, 'flocken', 120, function (p, d) {
                    p.x = d.zufall() * d.w * 1.25 - d.w * 0.25; p.y = d.neu ? d.zufall() * d.h : -12 * s;
                    p.tiefe = d.zufall();
                    p.r = (1.2 + p.tiefe * p.tiefe * 6.5) * s; p.v = 80 + 190 * p.tiefe; p.w = d.zufall() * 6.3;
                }, function (p, d) {
                    p.y += p.v * d.dt * s;
                    p.x += (Math.sin(d.t * 1.5 + p.w) * 30 + 90 + 170 * p.tiefe) * d.dt * s;
                    if (p.x > d.w + 12 * s) { p.x = -12 * s; }
                    return p.y < d.h + 12 * s;
                }, function (c, p) {
                    c.globalAlpha = 0.5 + 0.45 * p.tiefe;
                    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
                });
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 2
        {
            id: 'unterwasser', n: 'Unterwasser', bild: '🐠',
            frag: `
float kaustik(vec2 p, float t){
    p += 0.35 * vec2(sin(p.y * 1.7 + t * 0.9), cos(p.x * 1.9 - t * 0.7));
    float a = rauschen(p + vec2(t * 0.25, 0.0)), b = rauschen(p * 1.6 + vec2(7.3, -t * 0.3));
    return pow(clamp(1.0 - abs(a - b) * 3.6, 0.0, 1.0), 4.0);
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float t = uZeit;
    vec2 w = vec2(sin(p.y * 13.0 + t * 1.6) + 0.5 * sin(p.y * 29.0 - t * 2.2), cos(p.x * 11.0 + t * 1.3)) * 0.007;
    vec3 c = bild(uv + w / vec2(uSeite, 1.0)).rgb;
    c = mix(c, vec3(hell(c)), 0.2);
    c *= vec3(0.42, 0.9, 1.0);
    c = mix(c, vec3(0.0, 0.30, 0.42), 0.26 + 0.30 * (1.0 - uv.y));          // murky water, deeper below
    float k = kaustik(p * 6.0, t);
    c += vec3(0.5, 0.85, 0.78) * k * (0.12 + 0.26 * uv.y);                     // dancing light net
    float strahl = rauschen(vec2((p.x - p.y * 0.35) * 7.0 + t * 0.15, t * 0.2));
    c += vec3(0.22, 0.42, 0.38) * smoothstep(0.5, 0.9, strahl) * uv.y * uv.y;  // light shafts from the surface
    c *= 1.0 - 0.4 * dot(p, p);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, i, j, z = d.z;
                c.save();
                // sea grass in the two bottom corners
                var halme = [0.03, 0.08, 0.14, 0.2, 0.81, 0.87, 0.93, 0.98];
                c.lineCap = 'round'; c.lineJoin = 'round';
                for (i = 0; i < halme.length; i++) {
                    var lang = d.h * (0.2 + 0.16 * ((i * 37) % 10) / 10), bx = halme[i] * d.w;
                    c.strokeStyle = i % 2 ? 'rgba(18,110,78,0.85)' : 'rgba(10,84,70,0.9)';
                    c.lineWidth = (7 + (i % 3) * 2) * s;
                    c.beginPath(); c.moveTo(bx, d.h + 4 * s);
                    for (j = 1; j <= 8; j++) { c.lineTo(bx + Math.sin(d.t * 1.1 + j * 0.65 + i * 1.7) * 16 * s * j / 8, d.h - lang * j / 8); }
                    c.stroke();
                }
                // bubbles
                function male(c, p) {
                    c.globalAlpha = p.a === undefined ? 1 : p.a;
                    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7);
                    c.fillStyle = 'rgba(210,245,255,0.16)'; c.fill();
                    c.strokeStyle = 'rgba(235,252,255,0.85)'; c.lineWidth = Math.max(1, 1.3 * s); c.stroke();
                    c.beginPath(); c.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, Math.max(0.6, p.r * 0.2), 0, 7);
                    c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
                }
                D.teilchen(c, d, 'blasen', 24, function (p, d) {
                    p.x = d.zufall() * d.w; p.r = (2.5 + Math.pow(d.zufall(), 2) * 13) * s;
                    p.y = d.neu ? d.zufall() * d.h : d.h + p.r + d.zufall() * 60 * s;
                    p.v = 35 + d.zufall() * 60; p.w = d.zufall() * 6.3;
                }, function (p, d) {
                    p.y -= p.v * d.dt * s; p.x += Math.sin(d.t * 2.2 + p.w) * 22 * d.dt * s;
                    return p.y > -p.r;
                }, male);
                // a tap lets a swarm of bubbles go
                z.schwarm = z.schwarm || [];
                if (neuerTipp(d)) {
                    for (i = 0; i < 16; i++) {
                        z.schwarm.push({ x: d.tipp.x + (d.zufall() - 0.5) * 50 * s, y: d.tipp.y + (d.zufall() - 0.5) * 40 * s,
                            r: (3 + d.zufall() * 11) * s, v: 90 + d.zufall() * 170, w: d.zufall() * 6.3 });
                    }
                    if (z.schwarm.length > 64) { z.schwarm.splice(0, z.schwarm.length - 64); }
                }
                for (i = z.schwarm.length - 1; i >= 0; i--) {
                    var p = z.schwarm[i];
                    p.y -= p.v * d.dt * s; p.x += Math.sin(d.t * 3 + p.w) * 40 * d.dt * s;
                    if (p.y < -p.r) { z.schwarm.splice(i, 1); continue; }
                    male(c, p);
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 3
        {
            id: 'regenscheibe', n: 'Regenscheibe', bild: '🌧️',
            frag: `
// one layer of drops that run down the pane. q: square coordinates, gr: cells per picture height.
// returns xy = place inside the drop (unit disc), z = drop, w = the trail it left
vec4 laeufer(vec2 q, float t, float gr){
    vec2 g = q * vec2(gr * 3.0, gr);
    float sp = floor(g.x);
    g.y += t * 0.3 + zufall(vec2(sp, gr)) * 7.0;
    vec2 id = vec2(sp, floor(g.y));
    vec2 st = vec2(fract(g.x) - 0.5, fract(g.y));
    vec2 n = zufall2(id + gr * 3.1);
    float n3 = zufall(id * 1.3 + 5.0);
    float ti = fract(t * 0.35 + n3 * 3.0);
    float y = ti < 0.8 ? mix(0.2, 0.8, ti / 0.8) : mix(0.8, 0.2, (ti - 0.8) / 0.2);     // waits, then slips
    float yy = q.y * 17.0;
    float x = (n.x - 0.5) * 0.3 + 0.04 * sin(yy + sin(yy * 1.7 + n.y * 6.0));
    float r = 0.06 + 0.03 * n.y;
    vec2 dl = (st - vec2(x, y)) * vec2(1.0 / 3.0, 1.0);
    dl.y *= dl.y > 0.0 ? 0.72 : 1.0;
    float da = step(0.22, n3);
    float tr = (1.0 - smoothstep(r * 0.82, r, length(dl))) * da;
    float sb = abs(st.x - x) / 3.0;
    float spur = (1.0 - smoothstep(r * 0.5, r, sb)) * smoothstep(y, y + 0.04, st.y) * (1.0 - (st.y - y) / (1.001 - y)) * da;
    return vec4(dl / r, tr, clamp(spur, 0.0, 1.0));
}
// small drops that sit still, come and go
vec3 perlen(vec2 q, float t){
    vec2 g = q * 15.0, id = floor(g);
    vec2 n = zufall2(id);
    float n3 = zufall(id + 9.1);
    vec2 dl = fract(g) - 0.5 - (n - 0.5) * 0.5;
    float r = 0.08 + 0.13 * n3;
    float leb = fract(t * 0.06 + n3 * 5.0 + n.x);
    float an = smoothstep(0.0, 0.05, leb) * (1.0 - smoothstep(0.6, 1.0, leb)) * step(0.6, n.y);
    return vec3(dl / r, (1.0 - smoothstep(r * 0.8, r, length(dl))) * an);
}
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    vec4 a = laeufer(q, t, 1.7);
    vec4 b = laeufer(q + vec2(0.37, 0.11), t + 5.0, 3.1);
    vec3 s = perlen(q, t);
    vec2 nrm = a.xy; float tr = a.z;
    if (b.z > tr) { nrm = b.xy; tr = b.z; }
    if (s.z > tr) { nrm = s.xy; tr = s.z; }
    float spur = max(a.w, b.w);
    // the fogged pane: 16 reads on a spiral
    vec3 un = vec3(0.0);
    for (int i = 0; i < 16; i++) {
        float w = float(i) * 2.399963;
        float rr = 0.026 * sqrt((float(i) + 0.5) / 16.0);
        un += bild(uv + vec2(cos(w), sin(w)) * rr / vec2(uSeite, 1.0)).rgb;
    }
    un = un / 16.0;
    un = mix(un, vec3(0.68, 0.74, 0.80), 0.36);
    vec3 c = mix(un, bild(uv).rgb * 0.86, spur);
    c *= vec3(0.80, 0.88, 0.97);
    // a drop shows the room small and upside down
    vec2 lu = vec2(0.5) + (uv - 0.5) * 0.6 - nrm * 0.3;
    vec3 tc = bild(lu).rgb * (0.95 - 0.2 * nrm.y);
    float rn = length(nrm);
    tc *= 1.0 - 0.7 * smoothstep(0.45, 1.0, rn);
    tc += 0.8 * (1.0 - smoothstep(0.0, 0.15, length(nrm - vec2(-0.35, 0.42))));
    c = mix(c, tc, tr);
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 4
        {
            id: 'feuerrand', n: 'Feuer-Rand', bild: '🏕️',
            frag: `
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    vec3 c = bild(uv).rgb;
    float seite = abs(uv.x - 0.5) * 2.0;
    float hoch = 0.17 + 0.42 * seite * seite * seite;               // the flames reach higher at the sides
    float n = fbm(vec2(q.x * 4.0, q.y * 2.6 - t * 1.5));
    float m = fbm(vec2(q.x * 7.5 + n * 1.5, q.y * 5.0 - t * 2.7) + 31.0);
    float f = clamp((n * 0.7 + m * 0.5 + 0.25) * 1.2 - uv.y / hoch * 1.05, 0.0, 1.0);
    vec3 feuer = mix(vec3(0.75, 0.06, 0.0), vec3(1.0, 0.5, 0.04), smoothstep(0.12, 0.5, f));
    feuer = mix(feuer, vec3(1.0, 0.88, 0.3), smoothstep(0.5, 1.0, f));
    float glut = 0.8 + 0.12 * sin(t * 5.0) + 0.08 * sin(t * 8.3);
    c *= vec3(1.08, 0.88, 0.70);
    c += vec3(0.55, 0.2, 0.03) * (1.0 - smoothstep(0.0, 1.6, uv.y / hoch * 0.5 + uv.y)) * glut * 0.7;
    c = mix(c, feuer, smoothstep(0.06, 0.38, f));
    c += feuer * f * 0.2;
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480;
                c.save();
                c.globalCompositeOperation = 'lighter';
                D.teilchen(c, d, 'funken', 44, function (p, d) {
                    p.x = d.zufall() * d.w; p.y = d.h * (d.neu ? 0.35 + 0.65 * d.zufall() : 0.85 + 0.15 * d.zufall());
                    p.v = 60 + d.zufall() * 130; p.r = (1 + d.zufall() * 2.2) * s;
                    p.leb = 0; p.dauer = 1.2 + d.zufall() * 1.8; p.w = d.zufall() * 6.3; p.g = 120 + Math.floor(d.zufall() * 110);
                }, function (p, d) {
                    p.y -= p.v * d.dt * s; p.x += Math.sin(d.t * 3 + p.w) * 45 * d.dt * s; p.leb += d.dt;
                    return p.leb < p.dauer && p.y > -5;
                }, function (c, p) {
                    c.fillStyle = 'rgba(255,' + p.g + ',40,' + (1 - p.leb / p.dauer).toFixed(2) + ')';
                    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
                });
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 5
        {
            id: 'glitzer', n: 'Glitzer', bild: '🌟',
            frag: `
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    vec3 c = bild(uv).rgb;
    // soft glow
    vec2 e = vec2(0.007 / uSeite, 0.007);
    vec3 weich = (bild(uv + e).rgb + bild(uv - e).rgb + bild(uv + vec2(e.x, -e.y)).rgb + bild(uv + vec2(-e.x, e.y)).rgb) * 0.25;
    c = c * 0.72 + weich * 0.42;
    // sparkle stars: one per cell, lit where the picture is bright or has an edge
    float gr = 11.0;
    vec2 g = q * gr, id0 = floor(g);
    vec3 fun = vec3(0.0);
    for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
            vec2 id = id0 + vec2(float(i), float(j));
            vec2 n = zufall2(id + 3.0);
            float n3 = zufall(id * 1.7 + 11.0);
            vec2 m = id + 0.15 + 0.7 * n;
            vec2 mu = vec2(m.x / uSeite, m.y) / gr;
            float h0 = hell(bild(mu).rgb);
            float h1 = hell(bild(mu + vec2(0.012 / uSeite, 0.012)).rgb);
            float tor = smoothstep(0.8, 0.95, h0) + smoothstep(0.08, 0.25, abs(h0 - h1)) + 0.45 * step(0.72, n3);
            float fu = 0.5 + 0.5 * sin(uZeit * (2.0 + 2.5 * n3) + n3 * 40.0);
            fu *= fu;
            vec2 dd = (g - m) / (0.6 + 0.55 * n.x);
            float l = length(dd);
            float aus = 1.0 - smoothstep(0.0, 1.0, l);
            float s = clamp(0.006 / (abs(dd.x) * abs(dd.y) + 0.006), 0.0, 1.0) * aus * aus + 0.8 * exp(-l * l * 40.0);
            fun += mix(vec3(1.0), hsv2rgb(vec3(n3 * 3.0, 0.55, 1.0)), 0.45) * s * fu * min(tor, 1.0);
        }
    }
    return vec4(c + fun * 1.5, 1.0);
}`
        },
        // ------------------------------------------------------------------ 6
        {
            id: 'konfetti', n: 'Konfetti-Party', bild: '🎉',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 c = bild(uv).rgb;
    vec3 licht = vec3(0.0);
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 o = vec2((fi - 1.5) * 0.27 * uSeite, 0.62);                       // a lamp above the picture
        float w = 0.75 * sin(uZeit * (0.9 + 0.23 * fi) + fi * 1.9);            // where it points
        vec2 dl = p - o;
        float a = atan(dl.x, -dl.y);
        float kegel = 1.0 - smoothstep(0.06, 0.2, abs(a - w));
        licht += hsv2rgb(vec3(fract(fi * 0.27 + 0.9 + uZeit * 0.03), 0.85, 1.0)) * kegel;
    }
    c = c * 0.62 + c * licht * 0.85 + licht * 0.12;
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, i;
                function male(c, p) {
                    c.save();
                    c.translate(p.x, p.y); c.rotate(p.rot);
                    var k = Math.cos(p.kipp);
                    c.scale(1, Math.abs(k) < 0.12 ? 0.12 : k);
                    c.globalAlpha = p.a === undefined ? 1 : p.a;
                    c.fillStyle = p.f;
                    if (p.art) { c.beginPath(); c.arc(0, 0, p.b * 0.45, 0, 7); c.fill(); } else { c.fillRect(-p.b / 2, -p.hh / 2, p.b, p.hh); }
                    c.restore();
                }
                function neu(p, d) {
                    p.b = (9 + d.zufall() * 11) * s; p.hh = p.b * (0.45 + d.zufall() * 0.4);
                    p.rot = d.zufall() * 6.3; p.vr = (d.zufall() - 0.5) * 6; p.kipp = d.zufall() * 6.3; p.vk = 3 + d.zufall() * 7;
                    p.f = wahl(d, BUNT); p.art = d.zufall() < 0.2 ? 1 : 0; p.w = d.zufall() * 6.3;
                }
                c.save();
                D.teilchen(c, d, 'regen', 72, function (p, d) {
                    neu(p, d);
                    p.x = d.zufall() * d.w; p.y = d.neu ? d.zufall() * d.h : -14 * s; p.v = 60 + d.zufall() * 90;
                }, function (p, d) {
                    p.y += p.v * d.dt * s; p.x += Math.sin(d.t * 1.7 + p.w) * 40 * d.dt * s;
                    p.rot += p.vr * d.dt; p.kipp += p.vk * d.dt;
                    return p.y < d.h + 14 * s;
                }, male);
                // a tap fires the confetti cannon
                z.knall = z.knall || [];
                if (neuerTipp(d)) {
                    for (i = 0; i < 46; i++) {
                        var p = {}, w = d.zufall() * 6.283, v = (160 + d.zufall() * 520) * s;
                        neu(p, d);
                        p.x = d.tipp.x; p.y = d.tipp.y; p.vx = Math.cos(w) * v; p.vy = Math.sin(w) * v - 220 * s; p.leb = 0; p.dauer = 1.8 + d.zufall() * 1.2;
                        z.knall.push(p);
                    }
                    if (z.knall.length > 78) { z.knall.splice(0, z.knall.length - 78); }
                }
                for (i = z.knall.length - 1; i >= 0; i--) {
                    var k = z.knall[i], brems = Math.exp(-d.dt * 1.6);
                    k.vx *= brems; k.vy = k.vy * brems + 520 * s * d.dt;
                    k.x += k.vx * d.dt; k.y += k.vy * d.dt; k.rot += k.vr * 2 * d.dt; k.kipp += k.vk * d.dt; k.leb += d.dt;
                    if (k.leb > k.dauer || k.y > d.h + 20 * s) { z.knall.splice(i, 1); continue; }
                    k.a = Math.min(1, (k.dauer - k.leb) * 2.5);
                    male(c, k);
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 7
        {
            id: 'herzchen', n: 'Herzchen', bild: '💖',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 c = bild(uv).rgb;
    c = mix(c, c * vec3(1.12, 0.9, 0.98) + vec3(0.06, 0.0, 0.03), 0.8);
    // soft pink around a heart-shaped clear middle
    float s = min(0.45, 0.56 * uSeite);
    vec2 hq = vec2(p.x, p.y + 0.04) / s;
    float a = dot(hq, hq) - 1.0;
    float hf = a * a * a - hq.x * hq.x * hq.y * hq.y * hq.y;
    float v = smoothstep(-0.2, 0.6, hf);
    c = mix(c, vec3(1.0, 0.56, 0.76) + 0.1 * sin(uZeit * 1.3), v * 0.88);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, i;
                function male(c, p) {
                    c.save();
                    c.translate(p.x, p.y); c.rotate(p.rot || 0);
                    c.globalAlpha = p.a;
                    D.herz(c, 0, 0, p.r);
                    c.fillStyle = p.f; c.fill();
                    c.fillStyle = 'rgba(255,255,255,0.55)';
                    c.beginPath(); c.ellipse(-p.r * 0.42, -p.r * 0.42, p.r * 0.2, p.r * 0.12, -0.7, 0, 7); c.fill();
                    c.restore();
                }
                c.save();
                D.teilchen(c, d, 'herzen', 26, function (p, d) {
                    p.r = (7 + Math.pow(d.zufall(), 1.6) * 22) * s;
                    p.x = d.zufall() * d.w; p.y = d.neu ? d.zufall() * d.h : d.h + p.r * 1.5 + d.zufall() * 40 * s;
                    p.v = 35 + d.zufall() * 60; p.w = d.zufall() * 6.3; p.f = wahl(d, ROSA); p.a = 0.9;
                }, function (p, d) {
                    p.y -= p.v * d.dt * s; p.x += Math.sin(d.t * 1.4 + p.w) * 34 * d.dt * s;
                    p.rot = Math.sin(d.t * 1.4 + p.w + 1.2) * 0.3;
                    return p.y > -p.r * 2;
                }, male);
                z.wolke = z.wolke || [];
                if (neuerTipp(d)) {
                    for (i = 0; i < 16; i++) {
                        var w = d.zufall() * 6.283, v = (90 + d.zufall() * 260) * s;
                        z.wolke.push({ x: d.tipp.x, y: d.tipp.y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: (8 + d.zufall() * 16) * s,
                            f: wahl(d, ROSA), leb: 0, dauer: 1.3 + d.zufall() * 0.9, w: d.zufall() * 6.3, a: 1 });
                    }
                    if (z.wolke.length > 64) { z.wolke.splice(0, z.wolke.length - 64); }
                }
                for (i = z.wolke.length - 1; i >= 0; i--) {
                    var p = z.wolke[i], brems = Math.exp(-d.dt * 2.2);
                    p.vx *= brems; p.vy = p.vy * brems - 90 * s * d.dt;
                    p.x += p.vx * d.dt; p.y += p.vy * d.dt; p.leb += d.dt; p.rot = Math.sin(d.t * 3 + p.w) * 0.35;
                    if (p.leb > p.dauer) { z.wolke.splice(i, 1); continue; }
                    p.a = Math.min(1, (p.dauer - p.leb) * 2.2);
                    male(c, p);
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 8
        {
            id: 'seifenblasen', n: 'Seifenblasen', bild: '🧼', rueck: true,
            frag: `
// Where bubble i is at time t: xy = middle (centred coordinates), z = radius, w = how far it has come (0..1).
// The alpha of the last picture remembers which bubbles were popped: 8 columns, one per bubble.
vec4 blase(float i, float t){
    float n1 = zufall(vec2(i, 1.0)), n2 = zufall(vec2(i, 2.0)), n3 = zufall(vec2(i, 3.0));
    float r = 0.075 + 0.075 * n1;
    float lauf = t * (0.05 + 0.04 * n2) + n3 * 5.0 + i * 0.37;
    float nk = zufall(vec2(i, floor(lauf) + 7.0));
    float x = (nk - 0.5) * max(uSeite - 0.2, 0.2) + 0.05 * sin(t * (0.5 + n1) + i * 2.0);
    float y = mix(-0.52 - r, 0.52 + r, fract(lauf));
    return vec4(x, y, r, fract(lauf));
}
float winkel(vec2 v){ return atan(v.y, abs(v.x) < 1.0e-5 ? 1.0e-5 : v.x); }
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv), tp = mitte(uTipp);
    float t = uZeit, tt = uZeit - min(uTippZeit, 100.0);
    tp = blase(0.0, tt).xy; if (uv.x > 0.5) { tp = blase(3.0, tt).xy; } // TEST
    vec3 c = bild(uv).rgb;
    c = mix(c, vec3(0.80, 0.90, 1.0), 0.10) * vec3(0.97, 1.0, 1.05);
    float meins = floor(uv.x * 8.0), merk = 0.0;
    for (int j = 0; j < 8; j++) {
        float i = float(j);
        vec4 b = blase(i, t), bt = blase(i, tt);
        float weg = texture2D(uVorher, vec2((i + 0.5) / 8.0, 0.5)).a;
        if (b.w < 0.04) { weg = 0.0; }
        bool treffer = uTippZeit < 0.5 && bt.w > 0.04 && length(bt.xy - tp) < bt.z * 1.15;
        if (treffer) { weg = 1.0; }
        if (abs(i - meins) < 0.5) { merk = weg; }
        vec2 dd = (p - b.xy) / b.z;
        float l = length(dd);
        if (weg < 0.5 && l < 1.0) {
            float l2 = l * l;
            vec3 innen = bildSp(zurueck(-dd * (0.34 + 0.24 * l2) + b.xy * 0.3)).rgb;      // the room, small and upside down
            vec3 regen = hsv2rgb(vec3(fract(winkel(dd) / TAU + l * 0.8 + t * 0.07 + i * 0.13), 0.6, 1.0));
            vec3 bc = mix(mix(c, innen, 0.85), regen, pow(l, 5.0) * 0.8);
            bc += 0.9 * (1.0 - smoothstep(0.0, 0.2, length(dd - vec2(-0.42, 0.45))));
            bc += 0.35 * (1.0 - smoothstep(0.0, 0.11, length(dd - vec2(0.46, -0.44))));
            c = mix(c, bc, 1.0 - smoothstep(0.95, 1.0, l));
        }
        if (treffer) {                                                                     // pop: a ring of droplets
            vec2 dp = p - bt.xy;
            float ring = 1.0 - smoothstep(0.0, 0.014, abs(length(dp) - bt.z * (1.0 + 2.2 * uTippZeit)));
            c += ring * step(0.5, fract(winkel(dp) / TAU * 14.0)) * (1.0 - uTippZeit * 2.0) * 0.9;
        }
    }
    return vec4(c, merk);
}`
        },
        // ------------------------------------------------------------------ 9
        {
            id: 'geisterstunde', n: 'Geisterstunde', bild: '🦇',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv), q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    vec3 c = bild(uv).rgb;
    c = mix(vec3(hell(c)), c, 0.2);
    c = pow(c, vec3(1.25)) * vec3(0.52, 0.58, 0.88);                               // midnight
    c *= 1.0 - 0.78 * smoothstep(0.55, 1.45, length((uv - 0.5) * 2.0));
    // the moon in the upper right corner
    vec2 mo = vec2(uSeite * 0.5 - 0.17, 0.33);
    float dm = length(p - mo);
    c += vec3(0.5, 0.58, 0.8) * 0.55 * exp(-dm * 5.0);
    float fleck = 0.82 + 0.18 * smoothstep(0.35, 0.65, rauschen((p - mo) * 30.0 + 3.0));
    c = mix(c, vec3(0.97, 0.97, 0.86) * fleck, 1.0 - smoothstep(0.072, 0.08, dm));
    // drifting fog banks
    float n1 = fbm(vec2(q.x * 1.6 + t * 0.09, q.y * 3.2 - t * 0.02));
    float n2 = fbm(vec2(q.x * 2.7 - t * 0.13, q.y * 5.0) + 9.0);
    float nebel = smoothstep(0.42, 0.78, n1 * 0.65 + n2 * 0.35 + 0.34 * (1.0 - uv.y));
    c = mix(c, vec3(0.60, 0.66, 0.82), nebel * 0.58);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, i;
                c.save();
                if (!z.tiere) {
                    z.tiere = [];
                    for (i = 0; i < 3; i++) {
                        z.tiere.push({ v: (70 + d.zufall() * 60) * (i % 2 ? -1 : 1), ab: d.zufall(), y: 0.14 + 0.2 * i + d.zufall() * 0.08,
                            gr: 20 + d.zufall() * 14, w: d.zufall() * 6.3 });
                    }
                }
                for (i = 0; i < z.tiere.length; i++) {
                    var b = z.tiere[i], rand = 50 * s, bahn = d.w + 2 * rand;
                    var x = ((b.ab * bahn + d.t * b.v * s) % bahn + bahn) % bahn - rand;
                    var y = d.h * b.y + Math.sin(d.t * 1.3 + b.w) * 26 * s + Math.sin(d.t * 5.1 + b.w) * 5 * s;
                    fledermaus(c, x, y, b.gr * s, Math.sin(d.t * 11 + b.w), 'rgba(20,14,40,0.95)');
                }
                // a tap wakes a little ghost
                z.geister = z.geister || [];
                if (neuerTipp(d)) {
                    z.geister.push({ x: d.tipp.x, y: d.tipp.y, alt: 0 });
                    if (z.geister.length > 5) { z.geister.shift(); }
                }
                for (i = z.geister.length - 1; i >= 0; i--) {
                    var g = z.geister[i];
                    g.alt += d.dt;
                    if (g.alt > 2.8) { z.geister.splice(i, 1); continue; }
                    gespenst(c, g.x + Math.sin(g.alt * 3) * 14 * s, g.y - g.alt * 55 * s, 30 * s * Math.min(1, 0.4 + g.alt * 3),
                        0.92 * Math.min(1, g.alt * 5) * Math.min(1, (2.8 - g.alt) * 1.2), d.t);
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 10
        {
            id: 'gewitter', n: 'Gewitter', bild: '⛈️',
            frag: `
float regen(vec2 q, float t, float s){
    q.x += q.y * 0.2;
    vec2 g = q * vec2(60.0, 3.0) * s;
    float sp = floor(g.x);
    g.y += t * (5.0 + 2.0 * zufall(vec2(sp, 5.0))) + zufall(vec2(sp, 9.0)) * 31.0;
    vec2 f = fract(g);
    float an = step(0.55, zufall(vec2(sp, floor(g.y))));
    float lang = clamp(1.0 - f.y / 0.65, 0.0, 1.0);
    return an * (1.0 - smoothstep(0.1, 0.45, abs(f.x - 0.5))) * lang;
}
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    vec3 c = bild(uv).rgb;
    c = mix(vec3(hell(c)), c, 0.4) * vec3(0.40, 0.50, 0.60);
    // heavy clouds roll along the top
    float w = fbm(vec2(q.x * 2.0 + t * 0.14, q.y * 3.0 + t * 0.03));
    float wolke = smoothstep(0.25, 0.75, w + (uv.y - 0.86) * 2.6);
    c = mix(c, vec3(0.09, 0.10, 0.15) + 0.14 * w, wolke * 0.88);
    float r = regen(q, t, 1.0) * 0.44 + regen(q + 5.3, t * 1.15, 1.7) * 0.26;
    c += vec3(0.62, 0.72, 0.86) * r;
    c *= 1.0 - 0.45 * smoothstep(0.6, 1.45, length((uv - 0.5) * 2.0));
    return vec4(c, 1.0);
}`,
            // The lightning and the brightening are both drawn here, so one rule holds for all of it:
            // the whole picture lights up at most once in 0.7 seconds, however fast the child taps.
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, i, j;
                if (z.naechst === undefined) { z.naechst = 2.3; z.hell = -9; z.blitze = []; }
                var tipp = neuerTipp(d), plan = d.t >= z.naechst;
                if (tipp || plan) {
                    var x1 = tipp ? d.tipp.x : d.w * (0.15 + 0.7 * d.zufall());
                    var y1 = tipp ? d.tipp.y : d.h * (0.55 + 0.25 * d.zufall());
                    var voll = d.t - z.hell > 0.7;
                    z.blitze.push({ t0: d.t, voll: voll, aeste: blitzBahn(d, x1 + (d.zufall() - 0.5) * 0.3 * d.w, -4, x1, y1) });
                    if (z.blitze.length > 3) { z.blitze.shift(); }
                    if (voll) { z.hell = d.t; }
                    z.naechst = d.t + 3.2 + d.zufall() * 3.3;
                }
                c.save();
                var hl = d.t - z.hell;
                if (hl >= 0 && hl < 0.6) {
                    c.fillStyle = 'rgba(205,220,255,' + (0.5 * Math.exp(-hl * 7)).toFixed(3) + ')';
                    c.fillRect(0, 0, d.w, d.h);
                }
                c.lineJoin = 'round'; c.lineCap = 'round';
                for (i = z.blitze.length - 1; i >= 0; i--) {
                    var b = z.blitze[i], alt = d.t - b.t0;
                    if (alt > 0.5) { z.blitze.splice(i, 1); continue; }
                    var a = 1 - alt / 0.5;
                    for (j = 0; j < b.aeste.length; j++) {
                        var ast = b.aeste[j], k;
                        c.beginPath(); c.moveTo(ast.p[0][0], ast.p[0][1]);
                        for (k = 1; k < ast.p.length; k++) { c.lineTo(ast.p[k][0], ast.p[k][1]); }
                        c.strokeStyle = 'rgba(150,175,255,' + (0.4 * a).toFixed(3) + ')'; c.lineWidth = 11 * s * ast.b; c.stroke();
                        c.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; c.lineWidth = Math.max(1, 3 * s * ast.b); c.stroke();
                    }
                }
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 11
        {
            id: 'raketenfenster', n: 'Raketenfenster', bild: '👨‍🚀',
            frag: `
vec2 niete(vec2 v, float r){                       // x = cover, y = light on its dome
    float m = 1.0 - smoothstep(r * 0.8, r, length(v));
    return vec2(m, 0.66 + 0.4 * dot(v / r, vec2(-0.6, 0.75)));
}
vec4 effekt(vec2 uv){
    float t = uZeit;
    float schub = exp(-min(uTippZeit, 50.0) * 1.1);                          // a tap fires the engine
    vec2 p = mitte(uv) + vec2(sin(t * 33.0), cos(t * 27.0)) * (0.0012 + 0.008 * schub);
    float R = min(0.40, 0.43 * uSeite);
    float l = length(p), rr = l / R, px = 1.5 / uGroesse.y;
    // the view through the glass, space with streaking stars over its rim
    vec3 c = bild(zurueck(p * 1.1)).rgb;
    float aussen = smoothstep(0.68, 1.0, rr);
    float flug = t + 2.5 * (1.0 - schub) * step(uTippZeit, 900.0);
    float st = 0.0;
    for (int i = 0; i < 2; i++) {
        float fi = float(i);
        vec2 g = vec2(p.x * (5.0 + 3.0 * fi) + flug * (2.2 + 1.3 * fi), p.y * (30.0 + 16.0 * fi) + fi * 3.3);
        vec2 f = fract(g);
        st += step(0.7, zufall(floor(g) + fi * 17.0)) * (1.0 - smoothstep(0.08, 0.42, abs(f.y - 0.5))) * smoothstep(0.0, 0.06, f.x) * (1.0 - f.x) * (1.0 - f.x);
    }
    c = mix(c, vec3(0.02, 0.03, 0.12), aussen * 0.93);
    c += vec3(0.85, 0.92, 1.0) * st * (0.04 + 0.96 * aussen);
    float sp = (p.y - p.x) / R;                                               // reflection on the glass
    c += 0.13 * ((1.0 - smoothstep(0.0, 0.1, abs(sp - 0.72))) + 0.6 * (1.0 - smoothstep(0.0, 0.035, abs(sp - 0.96))));
    c *= 1.0 - 0.6 * smoothstep(0.88, 1.0, rr);
    // the red ring with its bolts
    float R1 = R * 1.18;
    vec2 nr = p / max(l, 1.0e-4), li = normalize(vec2(-0.6, 0.75));
    float tt = clamp((l - R) / (R1 - R), 0.0, 1.0);
    float wulst = sin(tt * PI), seit = cos(tt * PI);
    vec3 ring = vec3(0.84, 0.13, 0.10) * (0.56 + 0.3 * wulst - 0.36 * seit * dot(nr, li)) + 0.4 * pow(wulst, 8.0) * max(dot(nr, li), 0.0);
    float wk = floor(atan(p.y, abs(p.x) < 1.0e-5 ? 1.0e-5 : p.x) / TAU * 12.0 + 0.5) * TAU / 12.0;
    vec2 nb = niete(p - vec2(cos(wk), sin(wk)) * (R + R1) * 0.5, R * 0.05);
    ring = mix(ring, vec3(0.82, 0.84, 0.88) * nb.y, nb.x);
    // the metal wall: plates, joints, rows of rivets
    vec2 pl = vec2(1.04, 0.94);
    vec2 zl = fract(p / pl + 0.5) - 0.5;
    vec2 fu = (0.5 - abs(zl)) * pl;
    vec3 wand = vec3(0.47, 0.54, 0.63) * (0.84 + 0.16 * rauschen(vec2(p.x * 4.0, p.y * 140.0)) + 0.22 * p.y);
    wand *= 0.5 + 0.5 * smoothstep(0.0, 0.006, min(fu.x, fu.y));
    vec2 a1 = vec2((fract(p.x / 0.08 + 0.5) - 0.5) * 0.08, -(fu.y - 0.04) * sign(zl.y));
    vec2 a2 = vec2(-(fu.x - 0.04) * sign(zl.x), (fract(p.y / 0.0783) - 0.5) * 0.0783);
    vec2 n1 = niete(a1, 0.014), n2 = niete(a2, 0.014);
    wand = mix(wand, vec3(0.62, 0.68, 0.76) * n1.y, n1.x);
    wand = mix(wand, vec3(0.62, 0.68, 0.76) * n2.y, n2.x);
    wand *= 0.55 + 0.45 * smoothstep(R1, R1 + 0.07, l);
    c = mix(c, ring, smoothstep(R - px, R + px, l));
    c = mix(c, wand, smoothstep(R1 - px, R1 + px, l));
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 12
        {
            id: 'fernglas', n: 'Fernglas', bild: '🦅',
            frag: `
float stufe(float n){ float k = mod(n, 3.0); return k < 0.5 ? 0.72 : (k < 1.5 ? 0.46 : 0.28); }
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float t = uZeit;
    float s = min(1.0, uSeite / 1.25);
    float R = 0.37 * s, ab = 0.2 * s;
    float dd = min(length(p - vec2(-ab, 0.0)), length(p - vec2(ab, 0.0))) / R;
    float z = mix(stufe(uTippZahl + 2.0), stufe(uTippZahl), smoothstep(0.0, 0.4, uTippZeit));   // every tap looks closer
    vec2 ps = p * z + vec2(sin(t * 0.7) + 0.4 * sin(t * 1.9), 0.7 * sin(t * 1.1 + 1.0)) * 0.03 * z + vec2(0.0, 0.05 * (1.0 - z));
    float w = smoothstep(0.62, 1.0, dd) * 0.016 * z;
    vec3 c = bild(zurueck(ps)).rgb + bild(zurueck(ps + vec2(w, w))).rgb + bild(zurueck(ps + vec2(-w, w))).rgb
           + bild(zurueck(ps + vec2(w, -w))).rgb + bild(zurueck(ps - vec2(w, w))).rgb;
    c = c * 0.2 * vec3(0.95, 1.03, 0.98);
    c *= 1.0 - 0.8 * smoothstep(0.72, 1.0, dd);
    // the fine scale
    float px = 1.0 / uGroesse.y, lw = max(0.0011, px * 0.7);
    float waag = (1.0 - smoothstep(lw, lw + px, abs(p.y))) * step(abs(p.x), 0.3 * s);
    float senk = (1.0 - smoothstep(lw, lw + px, abs(p.x))) * step(abs(p.y), 0.13 * s);
    float tw = 0.04 * s, nr = floor(p.x / tw + 0.5);
    float lang = (mod(nr, 5.0) < 0.5 ? 0.03 : 0.014) * s;
    float strich = (1.0 - smoothstep(lw, lw + px, abs(p.x - nr * tw))) * step(abs(p.y), lang) * step(abs(p.x), 0.3 * s);
    c = mix(c, vec3(0.03), max(max(waag, senk), strich) * 0.8);
    c *= 1.0 - smoothstep(0.98, 1.0, dd);
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 13
        {
            id: 'schluesselloch', n: 'Schlüsselloch', bild: '🗝️', rueck: true,
            frag: `
// distance to the rim of the keyhole (below 0 = inside); v is measured from the middle of its round part
float loch(vec2 v){
    float kreis = length(v) - 0.175;
    float y = clamp((-0.08 - v.y) / 0.40, 0.0, 1.0);
    float schlitz = max(abs(v.x) - mix(0.065, 0.15, y), max(v.y + 0.08, -0.50 - v.y));
    return min(kreis, schlitz);
}
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    // where the keyhole is: kept in the alpha of the last picture (left half x, right half y) and eased to the tap
    float ax = texture2D(uVorher, vec2(0.25, 0.5)).a, ay = texture2D(uVorher, vec2(0.75, 0.5)).a;
    vec2 ziel = uTippZeit < 900.0 ? uTipp : vec2(0.5 + 0.1 * sin(uZeit * 0.5), 0.58 + 0.04 * sin(uZeit * 0.83));
    ziel = clamp(ziel, vec2(0.06), vec2(0.94));
    vec2 pos = (ax < 0.02 || ay < 0.02) ? ziel : vec2(ax, ay);
    vec2 dz = ziel - pos;
    pos += sign(dz) * min(abs(dz), max(abs(dz) * 0.16, vec2(1.6 / 255.0)));
    vec2 v = (uv - pos) * vec2(uSeite, 1.0);
    float sd = loch(v), px = 1.5 / uGroesse.y;
    vec3 c = bild(uv).rgb;
    c *= 0.4 + 0.6 * smoothstep(0.0, 0.05, -sd);                              // the door is thick: shadow at the rim
    // the wooden door
    float br = q.x * 4.3, nr = floor(br), fuge = abs(fract(br) - 0.5);
    float mas = fbm(vec2(q.x * 46.0 + nr * 13.0, q.y * 2.4 + nr * 5.0));
    vec3 holz = mix(vec3(0.30, 0.17, 0.08), vec3(0.60, 0.37, 0.17), mas);
    holz *= 0.86 + 0.22 * rauschen(vec2(q.x * 160.0, q.y * 7.0 + nr));
    holz *= 0.88 + 0.24 * zufall(vec2(nr, 4.0));
    holz *= 1.0 - 0.65 * smoothstep(0.455, 0.5, fuge);
    holz *= 0.38 + 0.85 * exp(-max(sd, 0.0) * 2.6);                           // light falls out of the hole
    // the brass plate around the hole
    float pb = 0.06, tt = clamp(sd / pb, 0.0, 1.0);
    vec3 messing = vec3(0.88, 0.66, 0.24) * (0.62 + 0.5 * sin(tt * PI) + 0.25 * v.y / 0.5) + 0.35 * pow(sin(tt * PI), 6.0);
    vec3 tuer = mix(messing, holz * (0.6 + 0.4 * smoothstep(pb, pb + 0.03, sd)), smoothstep(pb - px, pb + px, sd));
    c = mix(c, tuer, smoothstep(-px, px, sd));
    return vec4(c, uv.x < 0.5 ? pos.x : pos.y);
}`
        },
        // ------------------------------------------------------------------ 14
        {
            id: 'glaskaputt', n: 'Glas kaputt', bild: '🔨',
            frag: `
vec4 effekt(vec2 uv){
    float saat = uTippZahl * 7.31 + 1.7;                       // every tap: a new pattern
    vec2 dv = (uv - uTipp) * vec2(uSeite, 1.0);
    float r = length(dv) + 1.0e-4;
    float n = 14.0;
    float sa = atan(dv.y, abs(dv.x) < 1.0e-5 ? 1.0e-5 : dv.x) / TAU * n;
    // long cracks run outward: 14 wedges with crooked borders
    float i0 = floor(sa);
    float jm = 0.6 * zufall(vec2(mod(i0 - 1.0, n), saat));
    float j0 = 0.6 * zufall(vec2(mod(i0, n), saat));
    float j1 = 0.6 * zufall(vec2(mod(i0 + 1.0, n), saat));
    float keil = mod(sa - i0 < j0 ? i0 - 1.0 : i0, n);
    float dw = min(abs(sa - i0 - j0), min(abs(sa - i0 - 1.0 - j1), abs(sa - i0 + 1.0 - jm)));
    float riss = dw / n * TAU * r;
    // cross cracks cut every wedge into shards
    float lr = log(r / 0.035) / log(1.75) + zufall(vec2(keil, saat + 3.0));
    float stueck = floor(lr);
    riss = min(riss, min(fract(lr), 1.0 - fract(lr)) * r * log(1.75));
    vec2 h2 = zufall2(vec2(keil * 3.1 + stueck * 17.3, saat));
    float h3 = zufall(vec2(stueck * 5.7 + keil, saat + 9.0));
    // the cracks race outward from the impact
    float weit = min(uTippZeit, 10.0) * 3.5;
    float da = 1.0 - smoothstep(weit, weit + 0.06, r);
    vec2 pv = dreh((h3 - 0.5) * 0.16 * da) * dv;
    vec3 c = bild(uTipp + pv / vec2(uSeite, 1.0) + (h2 - 0.5) * 0.055 * da).rgb;
    c *= 1.0 + (h3 - 0.5) * 0.22 * da;
    c += vec3(0.07, 0.10, 0.13) * step(0.72, h2.x) * da;
    float px = 1.0 / uGroesse.y;
    float linie = 1.0 - smoothstep(0.0, 0.003 + px, riss);
    c *= 1.0 - 0.35 * da * (1.0 - smoothstep(0.0, 0.012, riss));
    c = mix(c, vec3(0.93, 0.97, 1.0), linie * 0.9 * da);
    c = mix(c, vec3(0.95), (1.0 - smoothstep(0.008, 0.045, r)) * 0.85 * da);
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 15
        {
            id: 'eisscheibe', n: 'Eis-Scheibe', bild: '🧊',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv), q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    // ice crystals: every cell is one feather with its own direction
    vec2 g = q * 4.6, gi = floor(g), gf = fract(g);
    float best = 9.0;
    vec2 bid = vec2(0.0), bv = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
            vec2 o = vec2(float(i), float(j));
            vec2 pt = o + zufall2(gi + o) - gf;
            float dq = dot(pt, pt);
            if (dq < best) { best = dq; bid = gi + o; bv = pt; }
        }
    }
    float w = zufall(bid + 4.2) * TAU;
    vec2 ri = vec2(cos(w), sin(w));
    float u = dot(-bv, ri), v = dot(-bv, vec2(-ri.y, ri.x));
    float fahne = 1.0 - smoothstep(0.0, 0.6, abs(sin((u + abs(v) * 1.4) * 24.0 + 4.0 * rauschen(g * 2.5))));
    float kiel = 1.0 - smoothstep(0.0, 0.035, abs(v));
    float kristall = max(fahne * 0.75, kiel) * (1.0 - 0.5 * smoothstep(0.3, 0.8, length(bv)));
    // frost grows in from all four edges; it breathes, and a tap makes it shoot inward
    float rand = max(abs(p.x) / (uSeite * 0.5), abs(p.y) / 0.5);
    float rund = length(p / vec2(uSeite * 0.5, 0.5)) / 1.2;
    float zungen = fbm(q * 3.5 + 2.0);
    float stoss = exp(-min(uTippZeit, 50.0) * 1.2) * smoothstep(0.0, 0.2, uTippZeit);
    float grenze = 0.44 + 0.10 * sin(t * 0.6) - 0.3 * stoss;
    float f = smoothstep(grenze - 0.1, grenze + 0.28, mix(rand, rund, 0.5) + (zungen - 0.5) * 0.55 + (kristall - 0.35) * 0.3);
    vec3 c = bild(uv + ri * (kristall - 0.35) * 0.05 * f / vec2(uSeite, 1.0)).rgb;
    c = mix(c, c * vec3(0.88, 0.97, 1.1), 0.7);
    vec3 eis = vec3(0.86, 0.93, 1.0) * (0.80 + 0.22 * kristall + 0.1 * (zungen - 0.5));
    c = mix(c, eis, f * (0.34 + 0.4 * f + 0.26 * kristall));
    float glanz = step(0.975, zufall(floor(q * 110.0))) * (0.5 + 0.5 * sin(t * 2.0 + zufall(floor(q * 110.0) + 1.0) * 40.0));
    c += glanz * f * 0.5;
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 16
        {
            id: 'lavalampe', n: 'Lava-Lampe', bild: '🔮',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float t = uZeit, feld = 0.0;
    vec3 farbe = vec3(0.0);
    vec2 mit = vec2(0.0);
    for (int j = 0; j < 7; j++) {
        float i = float(j);
        float n1 = zufall(vec2(i, 1.3)), n2 = zufall(vec2(i, 2.7));
        vec2 m = vec2(sin(t * (0.13 + 0.09 * n1) + i * 2.4) * 0.42 * uSeite, sin(t * (0.21 + 0.12 * n2) + i * 1.7) * 0.52);
        float r = 0.12 + 0.07 * n2;
        vec2 dm = p - m;
        float w = r * r / (dot(dm, dm) + 1.0e-4);
        feld += w;
        farbe += w * hsv2rgb(vec3(fract(0.86 + 0.30 * n1), 0.92, 1.0));
        mit += w * m;
    }
    // a tap lets a new blob swell up
    float tz = min(uTippZeit, 50.0);
    float rt = 0.19 * smoothstep(0.0, 0.3, tz) * (1.0 - smoothstep(2.5, 5.0, tz));
    vec2 mt = mitte(uTipp) + vec2(0.0, min(tz, 5.0) * 0.03);
    vec2 dt = p - mt;
    float wt = rt * rt / (dot(dt, dt) + 1.0e-4);
    feld += wt; farbe += wt * vec3(1.0, 0.9, 0.25); mit += wt * mt;
    farbe /= feld; mit /= feld;
    float drin = smoothstep(1.5, 1.72, feld);
    vec3 a = bild(zurueck(mit + (p - mit) * 0.72)).rgb;                // inside a blob: magnified
    float ha = hell(a);
    vec3 innen = mix(farbe * (0.32 + 1.05 * ha) + 0.3 * ha * ha, a, 0.22);
    innen += farbe * 0.55 * (1.0 - smoothstep(1.6, 2.6, feld));         // the skin of the blob glows
    vec3 b = bild(uv).rgb;
    vec3 aussen = mix(vec3(hell(b)), b, 0.5) * vec3(0.44, 0.26, 0.66) + vec3(0.05, 0.0, 0.11);
    aussen += farbe * 0.3 * smoothstep(0.8, 1.5, feld);
    return vec4(mix(aussen, innen, drin), 1.0);
}`
        },
        // ------------------------------------------------------------------ 17
        {
            id: 'wuestenhitze', n: 'Wüstenhitze', bild: '🌵',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv), q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    // the hot air shimmers upward
    float fl = rauschen(vec2(q.x * 7.0, q.y * 26.0 - t * 3.2)) - 0.5 + 0.5 * (rauschen(vec2(q.x * 15.0 + 5.0, q.y * 55.0 - t * 5.0)) - 0.5);
    float stark = 0.012 + 0.02 * (1.0 - uv.y);
    vec3 c = bild(uv + vec2(fl * stark / uSeite, fl * stark * 0.3)).rgb;
    c = pow(c, vec3(0.88));
    c = mix(c, vec3(hell(c)) * vec3(1.25, 0.95, 0.5), 0.45);
    c *= vec3(1.12, 0.96, 0.72);
    c = mix(c, vec3(1.0, 0.78, 0.42), 0.13 + 0.26 * exp(-abs(uv.y - 0.33) * 5.0));      // haze
    // a big pale sun
    float ds = length(p - vec2(-uSeite * 0.5 + 0.21, 0.30) + vec2(fl * 0.006, 0.0));
    c += vec3(1.0, 0.82, 0.45) * 0.6 * exp(-ds * 3.6);
    c = mix(c, vec3(1.0, 0.97, 0.84), (1.0 - smoothstep(0.108, 0.118, ds)) * 0.94);
    // sand blows along the ground
    float unten = 1.0 - smoothstep(0.0, 0.34, uv.y);
    float weh = fbm(vec2(q.x * 3.0 - t * 1.5, q.y * 16.0 + sin(q.x * 3.0 + t) * 0.8));
    c = mix(c, vec3(0.94, 0.72, 0.38), smoothstep(0.42, 0.78, weh) * unten * 0.8);
    vec2 kg = vec2(q.x * 80.0 - t * 55.0, q.y * 80.0 + sin(t * 1.3 + q.x * 5.0) * 2.0);
    float korn = step(0.95, zufall(floor(kg))) * (1.0 - smoothstep(0.1, 0.4, length(fract(kg) - 0.5)));
    c = mix(c, vec3(1.0, 0.88, 0.6), korn * (1.0 - smoothstep(0.0, 0.5, uv.y)) * 0.9);
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 18
        {
            id: 'polarlicht', n: 'Polarlicht', bild: '🌌',
            frag: `
// one curtain of light: x = strength, y = height above its lower edge
vec2 vorhang(vec2 q, float t, float nr){
    float welle = fbm(vec2(q.x * 1.2 + nr * 5.3 + t * 0.07, t * 0.09 + nr * 2.0));
    float y = q.y - (0.63 + 0.12 * nr + 0.30 * (welle - 0.5));
    float strahl = rauschen(vec2(q.x * 20.0 + welle * 16.0, t * 0.4 + nr * 3.0));
    float kraft = smoothstep(0.0, 0.07, y) * exp(-max(y, 0.0) * (5.5 - 3.0 * strahl)) * (0.35 + 0.85 * strahl);
    return vec2(kraft, y);
}
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    vec3 c = bild(uv).rgb;
    float h = hell(c);
    c = mix(vec3(h), c, 0.5) * vec3(0.26, 0.44, 0.56);                             // polar night
    // a few stars
    vec2 g = q * 34.0, id = floor(g);
    float z = zufall(id + 5.5);
    float stern = step(0.9, z) * (1.0 - smoothstep(0.0, 0.16, length(fract(g) - 0.2 - 0.6 * zufall2(id))));
    c += stern * (0.55 + 0.45 * sin(t * (1.0 + 2.0 * z) + z * 50.0)) * smoothstep(0.35, 0.8, uv.y) * 0.8;
    vec2 a = vorhang(q, t, 0.0), b = vorhang(q * vec2(0.8, 1.0) + vec2(3.0, 0.0), t * 1.2, 1.0);
    vec3 gruen = vec3(0.15, 1.0, 0.45), lila = vec3(0.62, 0.25, 1.0);
    c += mix(gruen, lila, smoothstep(0.02, 0.34, a.y)) * a.x * 0.95;
    c += mix(gruen, lila, smoothstep(0.0, 0.28, b.y)) * b.x * 0.8;
    c += vec3(0.03, 0.2, 0.11) * h * (0.4 + 0.6 * uv.y) * (0.75 + 0.25 * sin(t * 0.7));  // its light on the person
    return vec4(c, 1.0);
}`
        },
        // ------------------------------------------------------------------ 19
        {
            id: 'herbstlaub', n: 'Herbstlaub', bild: '🍂',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 c = bild(uv).rgb;
    c = mix(c, vec3(hell(c)) * vec3(1.25, 0.95, 0.55), 0.35);
    c *= vec3(1.12, 0.98, 0.74);
    // the low sun shines in from the upper left, in slanted beams
    vec2 so = p - vec2(-uSeite * 0.5, 0.5);
    float strahl = 0.6 + 0.4 * sin(atan(so.y, abs(so.x) + 1.0e-4) * 14.0 + uZeit * 0.2);
    c += vec3(1.0, 0.68, 0.28) * exp(-length(so) * 1.7) * (0.35 + 0.3 * strahl);
    c *= 1.0 - 0.38 * smoothstep(0.75, 1.5, length((uv - 0.5) * 2.0));
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, i;
                // a tap is a gust: from the left half it blows to the right, from the right half to the left
                if (z.boe === undefined) { z.boe = 0; }
                if (neuerTipp(d)) { z.boe = (d.tipp.x < d.w / 2 ? 1 : -1) * 620; }
                z.boe *= Math.exp(-d.dt * 1.3);
                var boe = z.boe;
                c.save();
                // leaves lie along the ground
                if (!z.boden || z.bodenW !== d.w) {
                    z.boden = []; z.bodenW = d.w;
                    var zahl = Math.max(14, Math.round(d.w / (15 * s)));
                    for (i = 0; i < zahl; i++) {
                        z.boden.push({ x: (i + d.zufall()) / zahl * d.w, y: d.h - d.zufall() * 0.05 * d.h, gr: (13 + d.zufall() * 10) * s,
                            rot: d.zufall() * 6.3, art: Math.floor(d.zufall() * 3) % 3, f: wahl(d, LAUB) });
                    }
                }
                for (i = 0; i < z.boden.length; i++) {
                    var b = z.boden[i];
                    blatt(c, b.x, b.y, b.gr, b.rot + boe * 0.0006 * Math.sin(i), 0.5, b.art, b.f, false);
                }
                D.teilchen(c, d, 'laub', 34, function (p, d) {
                    p.x = d.zufall() * d.w; p.gr = (13 + d.zufall() * 15) * s;
                    p.y = d.neu ? d.zufall() * d.h : -p.gr * 2;
                    p.v = 45 + d.zufall() * 70; p.w = d.zufall() * 6.3; p.rot = d.zufall() * 6.3; p.vr = (d.zufall() - 0.5) * 3;
                    p.kipp = d.zufall() * 6.3; p.vk = 1 + d.zufall() * 3; p.art = Math.floor(d.zufall() * 3) % 3; p.f = wahl(d, LAUB);
                }, function (p, d) {
                    var wild = 1 + Math.abs(boe) / 150;
                    p.y += (p.v - Math.abs(boe) * 0.06) * d.dt * s;
                    p.x += (Math.sin(d.t * 1.3 + p.w) * 55 + boe) * d.dt * s;
                    p.rot += p.vr * wild * d.dt; p.kipp += p.vk * wild * d.dt;
                    if (p.x > d.w + p.gr * 2) { p.x = -p.gr * 2; } else if (p.x < -p.gr * 2) { p.x = d.w + p.gr * 2; }
                    return p.y < d.h + p.gr * 2;
                }, function (c, p) {
                    blatt(c, p.x, p.y, p.gr, p.rot, p.kipp, p.art, p.f, true);
                });
                c.restore();
            }
        },
        // ------------------------------------------------------------------ 20
        {
            id: 'sternschnuppen', n: 'Sternschnuppen', bild: '🌠',
            frag: `
vec4 effekt(vec2 uv){
    vec2 q = vec2(uv.x * uSeite, uv.y);
    float t = uZeit;
    vec3 c = bild(uv).rgb;
    float h = hell(c);
    c = mix(vec3(h), c, 0.45);
    c = c * c * vec3(0.20, 0.26, 0.80) + c * vec3(0.05, 0.07, 0.16) + vec3(0.02, 0.02, 0.11);    // deep blue night
    float dunkel = 1.0 - smoothstep(0.3, 0.8, h);
    // the sky shows through wherever the picture is dark
    float st = 0.0;
    for (int i = 0; i < 2; i++) {
        float fi = float(i);
        vec2 g = q * (24.0 + 20.0 * fi) + fi * 13.7, id = floor(g);
        float z = zufall(id + 5.5);
        float dq = length(fract(g) - 0.2 - 0.6 * zufall2(id));
        st += step(0.68, z) * (1.0 - smoothstep(0.0, 0.1 + 0.1 * z, dq)) * (0.55 + 0.45 * sin(t * (1.5 + 3.0 * z) + z * 50.0));
    }
    c += vec3(0.9, 0.95, 1.0) * st * (0.38 + 0.62 * dunkel);
    float band = fbm(q * 2.4 + vec2(3.0, t * 0.02));
    c += vec3(0.16, 0.08, 0.30) * smoothstep(0.42, 0.8, band) * (0.4 + 0.6 * dunkel);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, i, k;
                if (z.naechst === undefined) { z.naechst = 0.15; z.liste = []; }
                function neu(durchX, durchY) {
                    var ri = d.zufall() < 0.5 ? -1 : 1, w = 0.3 + d.zufall() * 0.45, v = (0.85 + d.zufall() * 0.45) * d.h;
                    var p = { vx: Math.cos(w) * v * ri, vy: Math.sin(w) * v, t0: d.t, dauer: 1.1 + d.zufall() * 0.3 };
                    if (durchX === undefined) {
                        p.x = ri > 0 ? d.w * (-0.05 + 0.5 * d.zufall()) : d.w * (0.55 + 0.5 * d.zufall());
                        p.y = d.h * (-0.05 + 0.3 * d.zufall());
                    } else { p.x = durchX - p.vx * p.dauer * 0.5; p.y = durchY - p.vy * p.dauer * 0.5; }
                    z.liste.push(p);
                    if (z.liste.length > 8) { z.liste.shift(); }
                }
                if (neuerTipp(d)) { neu(d.tipp.x, d.tipp.y); }
                if (d.t >= z.naechst) { neu(); z.naechst = d.t + 0.7 + d.zufall() * 0.8; }
                c.save();
                c.globalCompositeOperation = 'lighter';
                for (i = z.liste.length - 1; i >= 0; i--) {
                    var p = z.liste[i], alt = d.t - p.t0;
                    if (alt > p.dauer) { z.liste.splice(i, 1); continue; }
                    var a = Math.min(1, alt * 8) * Math.min(1, (p.dauer - alt) * 3.5);
                    var x = p.x + p.vx * alt, y = p.y + p.vy * alt;
                    var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy), ex = p.vx / v, ey = p.vy / v;
                    var lang = Math.min(alt, 0.42) * v, hx = x - ex * lang, hy = y - ey * lang, br = 5.5 * s;
                    var gr = c.createLinearGradient(x, y, hx, hy);
                    gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
                    gr.addColorStop(0.3, 'rgba(170,205,255,' + (0.6 * a).toFixed(3) + ')');
                    gr.addColorStop(1, 'rgba(90,130,255,0)');
                    c.fillStyle = gr;
                    c.beginPath(); c.moveTo(x - ey * br, y + ex * br); c.lineTo(x + ey * br, y - ex * br); c.lineTo(hx, hy); c.closePath(); c.fill();
                    for (k = 1; k <= 6; k++) {                                      // glitter falling off the tail
                        var f = k / 7, fx = x - ex * lang * f + Math.sin(k * 12.9 + p.t0 * 7) * 7 * s * f, fy = y - ey * lang * f + Math.cos(k * 4.1 + p.t0 * 3) * 7 * s * f;
                        c.fillStyle = 'rgba(255,245,200,' + (a * (1 - f) * (0.5 + 0.5 * Math.sin(d.t * 9 + k * 2.1))).toFixed(3) + ')';
                        c.beginPath(); c.arc(fx, fy, 1.6 * s, 0, 7); c.fill();
                    }
                    var kopf = c.createRadialGradient(x, y, 0, x, y, 21 * s);
                    kopf.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
                    kopf.addColorStop(0.3, 'rgba(200,225,255,' + (0.55 * a).toFixed(3) + ')');
                    kopf.addColorStop(1, 'rgba(120,160,255,0)');
                    c.fillStyle = kopf;
                    c.beginPath(); c.arc(x, y, 21 * s, 0, 7); c.fill();
                    c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
                    D.stern(c, x, y, 15 * s, 4, 0.2); c.fill();
                }
                c.restore();
            }
        }
    ]);
})();
