/* KameraKID - effects of group "hand" (Zauber-Haende): they follow the hands (braucht: 'hand').
   d.haende = up to two hands in pixels: p (21 points: 0 wrist, 4 / 8 / 12 / 16 / 20 finger tips), spitzen (the five tips),
   mitte and r (middle and size of the palm), gestreckt [thumb..little finger], offen 0..1, zeigt (only the index finger),
   kniff 0..1 (thumb and index finger together), winkel (0 = fingers up), rechts. No hand: plain picture. */
(function () {
    'use strict';
    var KK = window.KK, D = KK.deko;
    var ZEIG = 'vec4 effekt(vec2 uv){ return vec4(bild(uv).rgb, 1.0); }';
    function dunkler(f) { return 'vec4 effekt(vec2 uv){ vec3 c = bild(uv).rgb; return vec4(mix(c, c * vec3(' + f + '), min(1.0, uHaende)), 1.0); }'; }
    function ab(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
    function farbe(h, s, l, a) { return 'hsla(' + (((h % 360) + 360) % 360).toFixed(0) + ',' + s + '%,' + l + '%,' + (a == null ? 1 : a) + ')'; }
    function ton(d, name) { if (d.h > 340 && KK.ton) { KK.ton.spiel(name); } }        // the small menu tiles stay silent
    function schein(c, x, y, r, f) {                   // soft round light
        var v = c.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, f[0]); v.addColorStop(0.35, f[1]); v.addColorStop(1, f[2]);
        c.fillStyle = v; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    // simple particle list with ages: l = [{x, y, vx, vy, a (age), m (max age), ...}]
    function laufe(l, dt, schwer, max) {
        for (var i = l.length - 1; i >= 0; i--) { var p = l[i]; p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += schwer * dt; if (p.a > p.m) { l.splice(i, 1); } }
        if (l.length > max) { l.splice(0, l.length - max); }
    }
    function inHand(c, h) { c.translate(h.mitte.x, h.mitte.y); c.rotate(h.winkel); c.scale(h.r, h.r); }

    KK.fx.reg('hand', [
        {
            id: 'funkenfinger', n: 'Funken-Finger', bild: '🪄', braucht: 'hand', frag: dunkler('0.62, 0.60, 0.74'),
            deko: function (c, d) {
                var l = d.z.l = d.z.l || [], alt = d.z.alt = d.z.alt || [];
                d.haende.forEach(function (h, k) {
                    h.spitzen.forEach(function (s, i) {
                        var v = alt[k * 5 + i] || s, weg = Math.min(6, ab(v, s) / (h.r * 0.12)), n = (d.zufall() < d.dt * 26 ? 1 : 0) + Math.floor(weg * d.zufall());
                        while (n-- > 0) {
                            var f = d.zufall();
                            l.push({ x: KK.misch(v.x, s.x, f), y: KK.misch(v.y, s.y, f), vx: (d.zufall() - 0.5) * h.r * 1.1, vy: (d.zufall() - 0.7) * h.r * 1.1, a: 0, m: 0.7 + d.zufall() * 0.9, r: h.r * (0.05 + d.zufall() * 0.12), f: i * 55 + d.t * 60, w: d.zufall() * 6 });
                        }
                        alt[k * 5 + i] = { x: s.x, y: s.y };
                    });
                });
                laufe(l, d.dt, d.h * 0.35, 420);
                c.globalCompositeOperation = 'lighter';
                d.haende.forEach(function (h) { h.spitzen.forEach(function (s, i) { schein(c, s.x, s.y, h.r * 0.42, ['rgba(255,255,255,0.95)', farbe(i * 55 + d.t * 60, 100, 65, 0.5), farbe(i * 55 + d.t * 60, 100, 50, 0)]); }); });
                l.forEach(function (p) {
                    var q = 1 - p.a / p.m, r = p.r * (0.4 + q) * (0.75 + 0.25 * Math.sin(d.t * 18 + p.w));
                    c.fillStyle = farbe(p.f, 100, 60 + 30 * q, q); D.stern(c, p.x, p.y, r * 1.5, 4, 0.28); c.fill();
                });
            }
        },
        {
            id: 'luftmalen', n: 'Luft-Malen', bild: '🖊️', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {                    // the index finger draws as long as it is stretched; a fist lifts the pen; a tap wipes the picture clean
                var z = d.z; z.z = z.z || []; z.stift = z.stift || [];
                if (z.tz !== d.tipp.zahl) { z.z = []; z.tz = d.tipp.zahl; }
                d.haende.forEach(function (h, k) {
                    var s = h.p[8], an = h.gestreckt[1] || h.kniff > 0.75, zug = z.stift[k];
                    if (an) {
                        if (!zug) { zug = z.stift[k] = { p: [], f: d.t * 80, b: h.r * 0.24 }; z.z.push(zug); }
                        var l = zug.p[zug.p.length - 1];
                        if (!l || ab(l, s) > h.r * 0.07) { zug.p.push({ x: s.x, y: s.y, t: d.t }); }
                    } else { z.stift[k] = null; }
                    schein(c, s.x, s.y, h.r * (an ? 0.4 : 0.22), ['#fff', farbe(d.t * 80, 100, 60, 0.7), farbe(d.t * 80, 100, 50, 0)]);
                });
                var summe = 0; z.z.forEach(function (q) { summe += q.p.length; });
                while (z.z.length && (!z.z[0].p.length || summe > 900 || d.t - z.z[0].p[0].t > 14)) { if (z.z[0].p.length) { z.z[0].p.shift(); summe--; } else if (z.stift.indexOf(z.z[0]) < 0) { z.z.shift(); } else { break; } }
                c.lineCap = 'round'; c.lineJoin = 'round';
                z.z.forEach(function (q) {
                    var i, p = q.p;
                    c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = q.b * 1.45; c.beginPath();
                    p.forEach(function (a, j) { if (j) { c.lineTo(a.x, a.y); } else { c.moveTo(a.x, a.y); c.lineTo(a.x + 0.1, a.y); } }); c.stroke();
                    c.lineWidth = q.b;
                    for (i = 1; i < p.length; i++) { c.strokeStyle = farbe(q.f + i * 7, 95, 56); c.beginPath(); c.moveTo(p[i - 1].x, p[i - 1].y); c.lineTo(p[i].x, p[i].y); c.stroke(); }
                });
            }
        },
        {
            id: 'blitzhaende', n: 'Blitz-Hände', bild: '🌩️', braucht: 'hand', frag: dunkler('0.40, 0.44, 0.66'),
            deko: function (c, d) {
                var takt = Math.floor(d.t * 14), z = KK.zufall(takt * 31 + 7), H = d.haende;
                function blitz(a, b, dick, zack) {
                    var n = 9, i, pf = [], dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
                    for (i = 0; i <= n; i++) { var f = i / n, o = (i === 0 || i === n) ? 0 : (z() - 0.5) * zack * Math.min(len * 0.35, d.h * 0.2); pf.push([a.x + dx * f - dy / len * o, a.y + dy * f + dx / len * o]); }
                    [[dick * 5, 'rgba(90,140,255,0.22)'], [dick * 2.2, 'rgba(130,190,255,0.75)'], [dick * 0.9, '#fff']].forEach(function (s) {
                        c.lineWidth = s[0]; c.strokeStyle = s[1]; c.beginPath(); pf.forEach(function (p, j) { c[j ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.stroke();
                    });
                    return pf;
                }
                c.lineCap = 'round'; c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter';
                H.forEach(function (h) { h.spitzen.forEach(function (s) { schein(c, s.x, s.y, h.r * 0.5, ['rgba(255,255,255,0.95)', 'rgba(110,160,255,0.55)', 'rgba(60,90,255,0)']); }); });
                if (H.length === 2) { [0, 1, 2, 3, 4].forEach(function (i) { blitz(H[0].spitzen[i], H[1].spitzen[i], d.h * 0.006, 1); }); }
                else if (H.length === 1) {
                    H[0].spitzen.forEach(function (s) {
                        var w = Math.atan2(s.y - H[0].mitte.y, s.x - H[0].mitte.x) + (z() - 0.5) * 0.5, l = H[0].r * (2 + 2.2 * z());
                        var pf = blitz(s, { x: s.x + Math.cos(w) * l, y: s.y + Math.sin(w) * l }, d.h * 0.006, 1.2), m = pf[4];
                        blitz({ x: m[0], y: m[1] }, { x: m[0] + Math.cos(w + 0.8) * l * 0.4, y: m[1] + Math.sin(w + 0.8) * l * 0.4 }, d.h * 0.003, 1);
                    });
                }
            }
        },
        {
            id: 'feuerball', n: 'Feuer-Ball', bild: '☄️', braucht: 'hand', frag: `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb; float glut = 0.0;
    vec3 f = vec3(0.0); float deck = 0.0;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uHaende) {
            float r = uHandR[i] * (0.75 + 0.55 * uHandOffen[i]);
            vec2 p = (uv - uHand[i]) * vec2(uSeite, 1.0) / r;
            p.y -= 0.55;
            vec2 q = p; q.x *= 1.0 + 0.32 * max(0.0, p.y);
            float n = fbm(vec2(q.x * 2.2 + float(i) * 9.0, q.y * 1.6 - uZeit * 2.6));
            float n2 = rauschen(vec2(q.x * 5.0, q.y * 3.5 - uZeit * 5.0));
            float form = 1.05 - length(vec2(q.x, q.y > 0.0 ? q.y * 0.52 : q.y)) + (n - 0.5) * 0.95 + (n2 - 0.5) * 0.25 * max(0.0, p.y);
            float h = clamp(form * 1.5, 0.0, 1.0) * min(1.0, uZeit * 2.0);
            vec3 g = mix(vec3(0.75, 0.05, 0.0), vec3(1.0, 0.45, 0.02), smoothstep(0.10, 0.45, h));
            g = mix(g, vec3(1.0, 0.86, 0.25), smoothstep(0.42, 0.75, h)); g = mix(g, vec3(1.0, 1.0, 0.9), smoothstep(0.78, 1.0, h));
            float a = smoothstep(0.04, 0.34, h);
            f = mix(f, g, a); deck = max(deck, a);
            glut += 0.55 / (1.0 + dot(p, p) * 0.55);
        }
    }
    c = mix(c, c * vec3(0.62, 0.55, 0.60), min(1.0, uHaende));
    c += c * vec3(1.9, 0.85, 0.25) * glut * (0.9 + 0.1 * sin(uZeit * 9.0));
    return vec4(mix(c, f, deck), 1.0);
}`
        },
        {
            id: 'regenbogenband', n: 'Regenbogen-Band', bild: '🎏', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {                    // two hands: a rainbow between them; one hand: a ribbon that follows it
                var F = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#0a84ff', '#7d4cff'], H = d.haende, sp = d.z.sp = d.z.sp || [], b, i;
                c.lineCap = 'round'; c.lineJoin = 'round';
                if (H.length === 2) {
                    var a = H[0].mitte, e = H[1].mitte, L = a.x < e.x ? a : e, R = a.x < e.x ? e : a, w = ab(a, e);
                    b = Math.min((H[0].r + H[1].r) * 0.13, w * 0.09); sp.length = 0;
                    for (i = 0; i < 6; i++) {
                        c.strokeStyle = F[i]; c.lineWidth = b * 1.12; c.globalAlpha = 0.93; c.beginPath();
                        var o = (2.5 - i) * b, ho = w * (0.75 + 0.05 * Math.sin(d.t * 3)) + o * 1.6;
                        c.moveTo(L.x - o, L.y); c.bezierCurveTo(L.x - o, L.y - ho, R.x + o, R.y - ho, R.x + o, R.y); c.stroke();
                    }
                    c.globalAlpha = 1;
                    [L, R].forEach(function (p, k) {   // little clouds on the palms
                        c.fillStyle = '#fff'; c.beginPath();
                        [[-0.9, 0.15, 0.55], [-0.2, -0.25, 0.75], [0.55, 0, 0.62], [0, 0.35, 0.6]].forEach(function (q) { var r = H[k].r * 0.75; c.moveTo(p.x + (q[0] + q[2]) * r, p.y + q[1] * r); c.arc(p.x + q[0] * r, p.y + q[1] * r, q[2] * r, 0, 7); });
                        c.fill();
                    });
                    return;
                }
                if (H.length) { sp.push({ x: H[0].mitte.x, y: H[0].mitte.y, b: H[0].r * 0.17, a: 0 }); }
                sp.forEach(function (p) { p.a += d.dt; p.y += d.h * 0.03 * d.dt; });
                while (sp.length && (sp[0].a > 1.6 || sp.length > 110)) { sp.shift(); }
                if (sp.length < 3) { return; }
                for (i = 0; i < 6; i++) {
                    c.strokeStyle = F[i]; c.lineWidth = (H[0] ? H[0].r : d.h * 0.1) * 0.2; c.beginPath();
                    sp.forEach(function (p, j) { var v = sp[Math.max(0, j - 1)], n = sp[Math.min(sp.length - 1, j + 1)], x = n.x - v.x, y = n.y - v.y, l = Math.sqrt(x * x + y * y) || 1, o = (i - 2.5) * p.b * (1 - 0.35 * p.a / 1.6);
                        c[j ? 'lineTo' : 'moveTo'](p.x - y / l * o, p.y + x / l * o); });
                    c.stroke();
                }
            }
        },
        {
            id: 'handpuppe', n: 'Hand-Puppe', bild: '🧦', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {                    // open hand = mouth open: the hand talks
                d.haende.forEach(function (h, k) {
                    var auf = KK.klemm((h.offen - 0.15) * 1.25, 0, 1), blinz = (d.t + k * 1.3) % 3.4 > 3.25 ? 0.12 : 1, f = k ? ['#7c5cff', '#5a3bdb', '#ffd43b'] : ['#34c77b', '#1f9d5b', '#ff6b6b'];
                    c.save(); inHand(c, h); c.lineWidth = 0.08; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#1b2430';
                    // hair
                    c.fillStyle = f[2]; c.beginPath();
                    for (var i = -3; i <= 3; i++) { var a = i * 0.32 + 0.08 * Math.sin(d.t * 5 + i); c.moveTo(i * 0.22 - 0.16, -1.05); c.quadraticCurveTo(i * 0.3 + a * 0.3, -1.6, i * 0.42 + a * 0.5, -1.95 - 0.1 * Math.cos(i)); c.quadraticCurveTo(i * 0.34 + 0.3, -1.5, i * 0.22 + 0.2, -1.0); }
                    c.fill(); c.stroke();
                    // sock and head
                    c.fillStyle = f[0]; c.beginPath(); c.moveTo(-0.62, 2.1); c.quadraticCurveTo(-0.7, 1.2, -1.05, 0.7); c.bezierCurveTo(-1.55, -0.3, -1.05, -1.35, 0, -1.35); c.bezierCurveTo(1.05, -1.35, 1.55, -0.3, 1.05, 0.7); c.quadraticCurveTo(0.7, 1.2, 0.62, 2.1); c.closePath(); c.fill(); c.stroke();
                    c.strokeStyle = f[1]; c.lineWidth = 0.13; [1.45, 1.75].forEach(function (y) { c.beginPath(); c.moveTo(-0.6, y); c.quadraticCurveTo(0, y + 0.12, 0.6, y); c.stroke(); });
                    // mouth
                    c.strokeStyle = '#1b2430'; c.lineWidth = 0.08; c.fillStyle = '#7a1230'; c.beginPath(); c.ellipse(0, 0.3, 0.82, 0.07 + 0.55 * auf, 0, 0, 7); c.fill(); c.stroke();
                    if (auf > 0.25) { c.save(); c.clip(); c.fillStyle = '#ff7b93'; c.beginPath(); c.ellipse(0, 0.35 + 0.5 * auf, 0.5, 0.32, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(-0.3, 0.3 - 0.07 - 0.55 * auf, 0.27, 0.2); c.fillRect(0.03, 0.3 - 0.07 - 0.55 * auf, 0.27, 0.2); c.restore(); }
                    // eyes
                    [-0.42, 0.42].forEach(function (x) {
                        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, -0.62, 0.36, 0.4 * blinz, 0, 0, 7); c.fill(); c.stroke();
                        if (blinz === 1) { c.fillStyle = '#1b2430'; c.beginPath(); c.arc(x + 0.1 * Math.sin(d.t * 1.7), -0.58, 0.17, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 0.06 + 0.1 * Math.sin(d.t * 1.7), -0.65, 0.06, 0, 7); c.fill(); }
                    });
                    c.fillStyle = '#ff9f43'; c.beginPath(); c.arc(0, -0.2, 0.17, 0, 7); c.fill(); c.stroke();
                    c.restore();
                });
            }
        },
        {
            id: 'monsterpfote', n: 'Monster-Pfote', bild: '🐾', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {
                var K = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
                d.haende.forEach(function (h, k) {
                    var F = k ? ['#8a5cf6', '#5b2fc9', '#c9b3ff'] : ['#3f8efc', '#1f56b8', '#a9d0ff'], b = h.r * 0.5, p = h.p, z = KK.zufall(3 + k);
                    c.lineCap = 'round'; c.lineJoin = 'round';
                    function finger(breit, f) { K.forEach(function (g, i) { c.strokeStyle = f; c.lineWidth = breit * (i ? 1 : 1.1); c.beginPath(); c.moveTo(p[g[0]].x, p[g[0]].y); g.slice(1).forEach(function (j) { c.lineTo(p[j].x, p[j].y); }); c.stroke(); }); }
                    function flaeche(f, rand) { c.beginPath(); [0, 1, 5, 9, 13, 17].forEach(function (i, j) { c[j ? 'lineTo' : 'moveTo'](p[i].x, p[i].y); }); c.closePath(); c.fillStyle = f; c.strokeStyle = f; c.lineWidth = rand; c.stroke(); c.fill(); }
                    // claws first, so that they grow out of the fur
                    K.forEach(function (g) {
                        var s = p[g[3]], v = p[g[2]], w = Math.atan2(s.y - v.y, s.x - v.x);
                        c.save(); c.translate(s.x, s.y); c.rotate(w); c.fillStyle = '#fff8e1'; c.strokeStyle = '#23304a'; c.lineWidth = h.r * 0.05;
                        c.beginPath(); c.moveTo(b * 0.2, -b * 0.36); c.quadraticCurveTo(b * 1.25, -b * 0.25, b * 1.6, b * 0.2); c.quadraticCurveTo(b * 0.95, b * 0.32, b * 0.2, b * 0.36); c.closePath(); c.fill(); c.stroke(); c.restore();
                    });
                    finger(b * 1.28, F[1]); flaeche(F[1], b * 1.55);
                    finger(b * 1.08, F[0]); flaeche(F[0], b * 1.3);
                    // tufts of fur
                    c.strokeStyle = F[1]; c.lineWidth = h.r * 0.045;
                    for (var i = 0; i < 46; i++) {
                        var g = K[i % 5], a = p[g[i % 3]], e = p[g[(i % 3) + 1]], f = z(), x = KK.misch(a.x, e.x, f) + (z() - 0.5) * b * 0.8, y = KK.misch(a.y, e.y, f) + (z() - 0.5) * b * 0.8;
                        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + h.r * 0.05, y + h.r * 0.09, x + h.r * 0.02, y + h.r * 0.17); c.stroke();
                    }
                    c.fillStyle = F[2];                                    // pads
                    c.beginPath(); c.ellipse(h.mitte.x, h.mitte.y + h.r * 0.1, h.r * 0.52, h.r * 0.42, h.winkel, 0, 7); c.fill();
                    K.forEach(function (q) { c.beginPath(); c.arc(p[q[3]].x, p[q[3]].y, b * 0.36, 0, 7); c.fill(); });
                });
            }
        },
        {
            id: 'ballonplatzen', n: 'Ballons platzen', bild: '🎐', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {                    // balloons rise; every finger tip bursts them
                var z = d.z; z.b = z.b || []; z.l = z.l || []; z.naechster = z.naechster || 0;
                var F = ['#ff4d6d', '#ffb703', '#2ec4b6', '#4d96ff', '#b86bff', '#7bd64a'];
                if (d.t > z.naechster && z.b.length < 9) { z.naechster = d.t + 0.35 + d.zufall() * 0.5; var r = d.h * (0.055 + d.zufall() * 0.035); z.b.push({ x: r + d.zufall() * (d.w - 2 * r), y: d.neu ? d.h * d.zufall() : d.h + r * 1.4, r: r, f: F[Math.floor(d.zufall() * 6)], w: d.zufall() * 6, v: d.h * (0.13 + d.zufall() * 0.1) }); }
                for (var i = z.b.length - 1; i >= 0; i--) {
                    var b = z.b[i], weg = b.y < -b.r * 2; b.y -= b.v * d.dt; b.x += Math.sin(d.t * 1.6 + b.w) * b.r * 0.35 * d.dt;
                    var tr = d.haende.some(function (h) { return h.spitzen.some(function (s) { return ab(s, b) < b.r * 1.05; }); });
                    if (tr) {
                        ton(d, 'plopp'); weg = true;
                        for (var n = 0; n < 16; n++) { var a = n / 16 * 6.283; z.l.push({ x: b.x, y: b.y, vx: Math.cos(a) * b.r * (4 + 3 * d.zufall()), vy: Math.sin(a) * b.r * (4 + 3 * d.zufall()), a: 0, m: 0.55, r: b.r * 0.2, f: b.f }); }
                    }
                    if (weg) { z.b.splice(i, 1); continue; }
                    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = Math.max(1, b.r * 0.05); c.beginPath(); c.moveTo(b.x, b.y + b.r * 1.2); c.bezierCurveTo(b.x + b.r * 0.4, b.y + b.r * 1.8, b.x - b.r * 0.4, b.y + b.r * 2.3, b.x, b.y + b.r * 3); c.stroke();
                    c.fillStyle = b.f; c.beginPath(); c.ellipse(b.x, b.y, b.r, b.r * 1.18, 0, 0, 7); c.fill();
                    c.beginPath(); c.moveTo(b.x - b.r * 0.16, b.y + b.r * 1.34); c.lineTo(b.x, b.y + b.r * 1.12); c.lineTo(b.x + b.r * 0.16, b.y + b.r * 1.34); c.closePath(); c.fill();
                    c.fillStyle = 'rgba(0,0,0,0.12)'; c.beginPath(); c.ellipse(b.x + b.r * 0.22, b.y + b.r * 0.25, b.r * 0.66, b.r * 0.82, 0, 0, 7); c.fill();
                    c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(b.x - b.r * 0.38, b.y - b.r * 0.48, b.r * 0.16, b.r * 0.3, 0.6, 0, 7); c.fill();
                }
                laufe(z.l, d.dt, d.h * 0.8, 260);
                z.l.forEach(function (p) { c.globalAlpha = 1 - p.a / p.m; c.fillStyle = p.f; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); });
                c.globalAlpha = 1;
                d.haende.forEach(function (h) { h.spitzen.forEach(function (s) { schein(c, s.x, s.y, h.r * 0.2, ['#fff', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']); }); });
            }
        },
        {
            id: 'handlupe', n: 'Zauber-Kugel', bild: '🧿', braucht: 'hand', frag: `
vec4 effekt(vec2 uv){
    vec2 q = uv; float rand = 0.0, licht = 0.0, innen = 0.0;
    for (int i = 0; i < 2; i++) {
        if (float(i) < uHaende) {
            float r = uHandR[i] * (0.9 + 1.5 * uHandOffen[i]);
            vec2 p = (uv - uHand[i]) * vec2(uSeite, 1.0) / r; float l = length(p);
            if (l < 1.0) {
                float z = sqrt(1.0 - l * l);
                q = uHand[i] + (uv - uHand[i]) * -(0.35 + 1.15 * (1.0 - z));      // a glass ball shows the room upside down
                innen = 1.0; rand = smoothstep(0.80, 1.0, l);
                licht = (1.0 - smoothstep(0.0, 0.22, length(p - vec2(-0.42, 0.48)))) + 0.35 * (1.0 - smoothstep(0.0, 0.5, abs(l - 0.86) * 6.0)) * smoothstep(0.0, 0.8, -p.y + p.x);
            }
        }
    }
    vec3 c = bildSp(q).rgb;
    vec3 bunt = hsv2rgb(vec3(fract(uZeit * 0.12 + uv.x + uv.y), 0.55, 1.0));
    c = mix(c, c * 0.35 + bunt * 0.55, rand * innen); c += licht * innen;
    return vec4(c, 1.0);
}`
        },
        {
            id: 'jonglieren', n: 'Jonglieren', bild: '🤹', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {                    // things fall from above and bounce off the hands
                var z = d.z, E = ['⚽', '🍎', '🍩', '🧸', '🏀', '🍉', '🦆', '🍕'], i;
                if (!z.b) { z.b = []; z.l = []; for (i = 0; i < 4; i++) { z.b.push({ x: d.w * (0.2 + 0.2 * i), y: -d.h * 0.25 * i, vx: 0, vy: 0, w: 0, e: E[(i * 3) % 8] }); } }
                var r = d.h * 0.062, g = d.h * 0.85;
                z.b.forEach(function (b) {
                    b.vy = Math.min(b.vy + g * d.dt, d.h * 1.1); b.x += b.vx * d.dt; b.y += b.vy * d.dt; b.w += b.vx / r * d.dt;
                    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); } if (b.x > d.w - r) { b.x = d.w - r; b.vx = -Math.abs(b.vx); }
                    d.haende.forEach(function (h) {
                        var x = b.x - h.mitte.x, y = b.y - h.mitte.y, l = Math.sqrt(x * x + y * y) || 1, m = h.r * 1.25 + r;
                        if (l < m && b.vy > -d.h * 0.2) {
                            b.vy = -Math.sqrt(2 * g * Math.max(d.h * 0.12, b.y - d.h * (0.1 + 0.15 * d.zufall())));      // just high enough to stay in view b.vx = x / l * d.h * 0.35 + (d.zufall() - 0.5) * d.h * 0.2; b.y = h.mitte.y + y / l * m; ton(d, 'tipp');
                            for (i = 0; i < 7; i++) { z.l.push({ x: b.x, y: b.y + r, vx: (d.zufall() - 0.5) * d.h * 0.6, vy: -d.zufall() * d.h * 0.3, a: 0, m: 0.5 }); }
                        }
                    });
                    if (b.y > d.h + r * 2) { b.y = -r * 2 - d.zufall() * d.h * 0.3; b.x = d.w * (0.12 + 0.76 * d.zufall()); b.vx = 0; b.vy = 0; b.e = E[Math.floor(d.zufall() * 8)]; }
                    D.emoji(c, b.e, b.x, b.y, r * 2.1, b.w);
                });
                laufe(z.l, d.dt, d.h, 80);
                z.l.forEach(function (p) { c.fillStyle = 'rgba(255,230,90,' + (1 - p.a / p.m) + ')'; D.stern(c, p.x, p.y, d.h * 0.017); c.fill(); });
            }
        },
        {
            id: 'roboterhand', n: 'Roboter-Hand', bild: '🦾', braucht: 'hand', frag: dunkler('0.72, 0.80, 0.90'),
            deko: function (c, d) {
                var K = [[0, 1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
                d.haende.forEach(function (h) {
                    var p = h.p, b = h.r * 0.36, puls = 0.6 + 0.4 * Math.sin(d.t * 5); c.lineJoin = 'round'; c.lineCap = 'round';
                    // palm plate
                    c.beginPath(); [0, 1, 5, 9, 13, 17].forEach(function (i, j) { c[j ? 'lineTo' : 'moveTo'](p[i].x, p[i].y); }); c.closePath();
                    var v = c.createLinearGradient(h.mitte.x - h.r, h.mitte.y - h.r, h.mitte.x + h.r, h.mitte.y + h.r); v.addColorStop(0, '#dfe7ef'); v.addColorStop(0.5, '#8d9aa8'); v.addColorStop(1, '#4a5663');
                    c.strokeStyle = '#1d2630'; c.lineWidth = b * 1.35; c.stroke(); c.strokeStyle = '#aab6c2'; c.lineWidth = b; c.stroke(); c.fillStyle = v; c.fill();
                    K.forEach(function (g) {
                        for (var i = 0; i < g.length - 1; i++) {
                            var a = p[g[i]], e = p[g[i + 1]], w = Math.atan2(e.y - a.y, e.x - a.x), l = ab(a, e), s = b * (0.92 - i * 0.1);
                            c.save(); c.translate(a.x, a.y); c.rotate(w);
                            var f = c.createLinearGradient(0, -s / 2, 0, s / 2); f.addColorStop(0, '#f4f8fb'); f.addColorStop(0.45, '#9fadba'); f.addColorStop(1, '#47525e');
                            c.fillStyle = f; c.strokeStyle = '#1d2630'; c.lineWidth = h.r * 0.045; D.rund(c, 0, -s / 2, l, s, s * 0.3); c.fill(); c.stroke();
                            c.strokeStyle = 'rgba(29,38,48,0.6)'; c.beginPath(); c.moveTo(l * 0.35, -s / 2); c.lineTo(l * 0.35, s / 2); c.moveTo(l * 0.6, -s / 2); c.lineTo(l * 0.6, s / 2); c.stroke();
                            c.restore();
                        }
                    });
                    p.forEach(function (q, i) {
                        if (i === 0) { return; }
                        var s = i % 4 === 0; c.fillStyle = '#1d2630'; c.beginPath(); c.arc(q.x, q.y, b * 0.48, 0, 7); c.fill();
                        c.fillStyle = s ? 'rgba(0,229,255,' + (0.6 + 0.4 * puls) + ')' : '#ffb703'; c.beginPath(); c.arc(q.x, q.y, b * 0.27, 0, 7); c.fill();
                    });
                    c.fillStyle = '#0b1a24'; c.beginPath(); c.arc(h.mitte.x, h.mitte.y, h.r * 0.42, 0, 7); c.fill();
                    c.globalCompositeOperation = 'lighter';
                    schein(c, h.mitte.x, h.mitte.y, h.r * (0.6 + 0.9 * h.offen * puls), ['#fff', 'rgba(0,229,255,0.75)', 'rgba(0,120,255,0)']);
                    h.spitzen.forEach(function (s) { schein(c, s.x, s.y, b * 0.9, ['rgba(255,255,255,0.8)', 'rgba(0,229,255,0.5)', 'rgba(0,120,255,0)']); });
                    c.globalCompositeOperation = 'source-over';
                });
            }
        },
        {
            id: 'blumenfinger', n: 'Blumen-Finger', bild: '🌺', braucht: 'hand', frag: ZEIG,
            deko: function (c, d) {                    // flowers open on the stretched fingers, petals fall when the hand moves
                var F = [['#ff5d8f', '#ffd166'], ['#ff9f1c', '#fff3b0'], ['#ffd60a', '#ff7b00'], ['#c77dff', '#ffe066'], ['#4cc9f0', '#ffffff']], z = d.z; z.g = z.g || []; z.l = z.l || []; z.alt = z.alt || [];
                d.haende.forEach(function (h, k) {
                    h.spitzen.forEach(function (s, i) {
                        var n = k * 5 + i, ziel = h.gestreckt[i] ? 1 : 0.15, g = z.g[n] == null ? ziel : z.g[n], v = z.alt[n] || s;
                        g += (ziel - g) * Math.min(1, d.dt * 7); z.g[n] = g;
                        if (ab(v, s) > h.r * 0.13 && d.zufall() < 0.4) { z.l.push({ x: s.x, y: s.y, vx: (d.zufall() - 0.5) * h.r * 1.5, vy: -h.r * d.zufall(), a: 0, m: 1.8, r: h.r * 0.13, f: F[i][0], w: d.zufall() * 6 }); }
                        z.alt[n] = { x: s.x, y: s.y };
                        var a = h.p[[2, 6, 10, 14, 18][i]];
                        c.strokeStyle = '#2f9e44'; c.lineCap = 'round'; c.lineWidth = h.r * 0.11; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(s.x, s.y); c.stroke();
                        c.fillStyle = '#37b24d'; c.save(); c.translate((a.x + s.x) / 2, (a.y + s.y) / 2); c.rotate(Math.atan2(s.y - a.y, s.x - a.x) + 0.8); c.beginPath(); c.ellipse(h.r * 0.17, 0, h.r * 0.2, h.r * 0.085, 0, 0, 7); c.fill(); c.restore();
                        c.save(); c.translate(s.x, s.y); c.rotate(d.t * 0.6 + i); c.scale(g, g);
                        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = h.r * 0.03;
                        for (var b = 0; b < 6; b++) { c.rotate(Math.PI / 3); c.fillStyle = F[i][0]; c.beginPath(); c.ellipse(0, -h.r * 0.34, h.r * 0.19, h.r * 0.3, 0, 0, 7); c.fill(); c.stroke(); }
                        c.fillStyle = F[i][1]; c.beginPath(); c.arc(0, 0, h.r * 0.19, 0, 7); c.fill(); c.stroke(); c.restore();
                    });
                });
                laufe(z.l, d.dt, d.h * 0.22, 90);
                z.l.forEach(function (p) { c.save(); c.translate(p.x + Math.sin(p.a * 4 + p.w) * p.r, p.y); c.rotate(p.w + p.a * 2); c.globalAlpha = 1 - p.a / p.m; c.fillStyle = p.f; c.beginPath(); c.ellipse(0, 0, p.r * 0.6, p.r, 0, 0, 7); c.fill(); c.restore(); });
            }
        }
    ]);
})();
