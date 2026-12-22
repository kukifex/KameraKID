/* KameraKID - gl.js: the picture machine. WebGL 1, one context.
   An effect is a piece of GLSL that defines  vec4 effekt(vec2 uv).  This file puts the shared head in
   front of it (camera access, history, noise, colour helpers), compiles it on first use and draws it
   on a "Buehne" (stage). The app has one stage as large as the screen; the menu tiles and the contact
   sheet use small ones. All of them draw into the same canvas. */
(function () {
    'use strict';
    var KK = window.KK, G = KK.gl = {};
    var gl = null, canvas = null;
    var progs = {}, extras = {}, buehnen = [];
    var texKam = null, texMaske = null, texLeer = null, puffer = null;
    var Q = { w: 4, h: 3, spiegel: false, da: false }, maskeDa = false;

    var VERLAUF_SP = 6, VERLAUF_ZE = 5, VERLAUF_N = 30, VERLAUF_TAKT = 1 / 15;
    G.VERLAUF_SEK = (VERLAUF_N - 1) * VERLAUF_TAKT;

    var VS = 'attribute vec2 aP; varying vec2 vUv; void main(){ vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }';

    // ---- the head every effect gets (documented for effect authors in the project README) ----
    var KOPF = [
        'precision highp float;',
        'varying vec2 vUv;',
        'uniform sampler2D uKam_, uVorher, uVerlauf_, uHalt, uMaske_, uExtra;',
        'uniform vec4 uKamT_, uVerlaufT_;',
        'uniform vec2 uVerlaufR_;',
        'uniform float uMaskeDa_;',
        'uniform vec2 uGroesse;',
        'uniform float uSeite, uZeit, uZufall;',
        'uniform vec2 uTipp;',
        'uniform float uTippZeit, uTippZahl;',
        'uniform float uGesichter;',
        'uniform vec2 uAugeL[2], uAugeR[2], uMund[2], uNase[2], uKopf[2], uStirn[2], uKinn[2];',
        'uniform float uKopfR[2], uKopfB[2], uMundAuf[2], uBlinz[2], uWinkel[2];',
        '#define PI 3.14159265359',
        '#define TAU 6.28318530718',
        '#define PX (1.0 / uGroesse)',
        'vec4 bild(vec2 uv){ return texture2D(uKam_, clamp(uv, 0.0, 1.0) * uKamT_.xy + uKamT_.zw); }',
        'vec4 bildSp(vec2 uv){ vec2 m = mod(uv, 2.0); m = mix(m, 2.0 - m, step(1.0, m)); return bild(m); }',
        'vec4 bildKachel(vec2 uv){ return bild(fract(uv)); }',
        'vec4 frueher(vec2 uv, float sek){',
        '    if (uVerlaufT_.w < 0.5) { return bild(uv); }',
        '    float n = clamp(floor(sek * 15.0 + 0.5), 0.0, uVerlaufT_.w - 1.0);',
        '    float zellen = uVerlaufT_.x * uVerlaufT_.y;',
        '    float i = mod(uVerlaufT_.z - n + zellen, zellen);',
        '    float ze = floor((i + 0.5) / uVerlaufT_.x);',
        '    float sp = i - ze * uVerlaufT_.x;',
        '    vec2 p = clamp(uv, uVerlaufR_, 1.0 - uVerlaufR_);',
        '    return texture2D(uVerlauf_, (vec2(sp, ze) + p) / uVerlaufT_.xy);',
        '}',
        'float person(vec2 uv){',
        '    if (uMaskeDa_ < 0.5) { return 0.0; }',
        '    return smoothstep(0.35, 0.65, texture2D(uMaske_, clamp(uv, 0.0, 1.0) * uKamT_.xy + uKamT_.zw).r);',
        '}',
        'float hell(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
        'float zufall(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
        'vec2 zufall2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }',
        'float rauschen(vec2 p){',
        '    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '    return mix(mix(zufall(i), zufall(i + vec2(1.0, 0.0)), f.x), mix(zufall(i + vec2(0.0, 1.0)), zufall(i + vec2(1.0, 1.0)), f.x), f.y);',
        '}',
        'float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * rauschen(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }',
        'vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }',
        'vec3 rgb2hsv(vec3 c){',
        '    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);',
        '    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));',
        '    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));',
        '    float d = q.x - min(q.w, q.y);',
        '    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1.0e-10)), d / (q.x + 1.0e-10), q.x);',
        '}',
        'vec2 mitte(vec2 uv){ return (uv - 0.5) * vec2(uSeite, 1.0); }',
        'vec2 zurueck(vec2 p){ return p / vec2(uSeite, 1.0) + 0.5; }',
        'mat2 dreh(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }',
        'float kante(vec2 uv){',
        '    vec2 e = 1.5 * PX;',
        '    float a = hell(bild(uv + vec2(-e.x, e.y)).rgb), b = hell(bild(uv + vec2(0.0, e.y)).rgb), c = hell(bild(uv + vec2(e.x, e.y)).rgb);',
        '    float d = hell(bild(uv + vec2(-e.x, 0.0)).rgb), f = hell(bild(uv + vec2(e.x, 0.0)).rgb);',
        '    float g = hell(bild(uv + vec2(-e.x, -e.y)).rgb), h = hell(bild(uv + vec2(0.0, -e.y)).rgb), i = hell(bild(uv + vec2(e.x, -e.y)).rgb);',
        '    float gx = (c + 2.0 * f + i) - (a + 2.0 * d + g), gy = (a + 2.0 * b + c) - (g + 2.0 * h + i);',
        '    return length(vec2(gx, gy));',
        '}',
        '#line 1',
        ''
    ].join('\n');
    var FUSS = '\nvoid main(){ gl_FragColor = effekt(vUv); }\n';
    var KOPIE = { id: '_kopie', frag: 'vec4 effekt(vec2 uv){ return vec4(bild(uv).rgb, 0.0); }' };
    var BLIT = { id: '_blit', frag: 'vec4 effekt(vec2 uv){ return texture2D(uVorher, uv); }' };

    // ---- start ----
    G.init = function (cv) {
        canvas = cv;
        var opt = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
        gl = cv.getContext('webgl', opt) || cv.getContext('experimental-webgl', opt);
        if (!gl) { return false; }
        G.gl = gl;
        cv.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); G.verloren = true; }, false);
        cv.addEventListener('webglcontextrestored', function () { G.verloren = false; aufbau(); KK.melde('gl-neu'); }, false);
        aufbau();
        return true;
    };
    function aufbau() {
        progs = {}; extras = {};
        buehnen.forEach(function (b) { b.leer(); });
        puffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        texKam = textur(); texMaske = textur(); texLeer = textur();
        gl.bindTexture(gl.TEXTURE_2D, texLeer);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
        Q.da = false; maskeDa = false;
        G.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    }
    function textur(scharf) {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, scharf ? gl.NEAREST : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, scharf ? gl.NEAREST : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
    }
    function fbo(w, h) {
        var t = textur();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        var f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { f: f, t: t, w: w, h: h };
    }
    function weg(o) { if (o) { gl.deleteFramebuffer(o.f); gl.deleteTexture(o.t); } }

    // ---- camera picture and person mask (uploaded once per frame by the app) ----
    // el: video, canvas or image. w, h: its size. spiegel: show it mirrored (front camera).
    G.quelle = function (el, w, h, spiegel) {
        if (!gl || !el || !w || !h) { return false; }
        try {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texKam);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, el);
            Q.w = w; Q.h = h; Q.spiegel = !!spiegel; Q.da = true;
            return true;
        } catch (e) { return false; }
    };
    G.maske = function (el) {
        if (!gl) { return; }
        if (!el) { maskeDa = false; return; }
        try {
            gl.activeTexture(gl.TEXTURE4);
            gl.bindTexture(gl.TEXTURE_2D, texMaske);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
            maskeDa = true;
        } catch (e) { maskeDa = false; }
    };
    G.quelleDa = function () { return Q.da; };

    // how the camera picture is cut to fill a stage: camera uv = uv * (sx, sy) + (ox, oy)
    function schnitt(b) {
        var sa = Q.w / Q.h, ba = b.w / b.h, sx = 1, sy = 1;
        if (sa > ba) { sx = ba / sa; } else { sy = sa / ba; }
        var ox = (1 - sx) / 2, oy = (1 - sy) / 2;
        return Q.spiegel ? [-sx, sy, sx + ox, oy] : [sx, sy, ox, oy];
    }
    // a point of the camera picture (0..1, y down) -> stage pixels (y down)
    G.zuBuehne = function (nx, ny, b) {
        var s = schnitt(b);
        var u = (nx - s[2]) / s[0], v = ((1 - ny) - s[3]) / s[1];
        return { x: u * b.w, y: (1 - v) * b.h };
    };
    // faces as reported for the camera picture -> faces in stage pixels with the derived numbers
    G.gesichterZuBuehne = function (roh, b) {
        return (roh || []).slice(0, 2).map(function (r) {
            var g = {}, namen = ['augeL', 'augeR', 'mund', 'nase', 'stirn', 'kinn', 'links', 'rechts', 'mundL', 'mundR'];
            namen.forEach(function (n) { g[n] = G.zuBuehne(r[n].x, r[n].y, b); });
            g.blinzL = r.blinzL || 0; g.blinzR = r.blinzR || 0;
            if (g.augeL.x > g.augeR.x) {      // "L" always means: left in the picture
                var t = g.augeL; g.augeL = g.augeR; g.augeR = t;
                t = g.links; g.links = g.rechts; g.rechts = t;
                t = g.mundL; g.mundL = g.mundR; g.mundR = t;
                t = g.blinzL; g.blinzL = g.blinzR; g.blinzR = t;
            }
            g.kopf = { x: (g.stirn.x + g.kinn.x) / 2, y: (g.stirn.y + g.kinn.y) / 2 };
            g.r = Math.sqrt(Math.pow(g.stirn.x - g.kinn.x, 2) + Math.pow(g.stirn.y - g.kinn.y, 2)) / 2;
            g.b = Math.sqrt(Math.pow(g.links.x - g.rechts.x, 2) + Math.pow(g.links.y - g.rechts.y, 2)) / 2;
            g.winkel = Math.atan2(g.augeR.y - g.augeL.y, g.augeR.x - g.augeL.x);
            g.mundAuf = r.mundAuf || 0;
            g.punkte = r.punkte ? r.punkte.map(function (p) { return G.zuBuehne(p.x, p.y, b); }) : null;
            return g;
        });
    };

    // ---- programs ----
    function programm(fx) {
        var p = progs[fx.id];
        if (p) { return p.ok ? p : null; }
        p = progs[fx.id] = { ok: false, u: {} };
        var vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vs, VS); gl.compileShader(vs);
        var fs = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fs, KOPF + fx.frag + FUSS); gl.compileShader(fs);
        if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
            fx.kaputt = (gl.getShaderInfoLog(fs) || 'unbekannter Fehler').replace(/\u0000/g, '').trim();
            KK.fehl(fx.kaputt, 'Effekt ' + fx.id);
            return null;
        }
        var pr = gl.createProgram();
        gl.attachShader(pr, vs); gl.attachShader(pr, fs);
        gl.bindAttribLocation(pr, 0, 'aP');
        gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
            fx.kaputt = (gl.getProgramInfoLog(pr) || 'Link-Fehler').trim();
            KK.fehl(fx.kaputt, 'Effekt ' + fx.id);
            return null;
        }
        p.pr = pr; p.ok = true;
        gl.useProgram(pr);
        ['uKam_', 'uVorher', 'uVerlauf_', 'uHalt', 'uMaske_', 'uExtra'].forEach(function (n, i) {
            var l = gl.getUniformLocation(pr, n);
            if (l) { gl.uniform1i(l, i); }
        });
        return p;
    }
    function u(p, name) {
        if (!(name in p.u)) { p.u[name] = gl.getUniformLocation(p.pr, name); }
        return p.u[name];
    }
    G.pruef = function (fx) { return !!programm(fx); };      // compile now; false + fx.kaputt on error

    function extraTex(fx) {
        if (!fx.extra) { return texLeer; }
        if (extras[fx.id]) { return extras[fx.id]; }
        var gr = fx.extraGroesse || [512, 512];
        var cv = document.createElement('canvas'); cv.width = gr[0]; cv.height = gr[1];
        try { fx.extra(cv.getContext('2d'), gr[0], gr[1]); } catch (e) { KK.fehl(e, 'extra ' + fx.id); }
        var t = textur(!!fx.extraScharf);
        var zwei = function (n) { return (n & (n - 1)) === 0; };
        if (zwei(gr[0]) && zwei(gr[1])) {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        extras[fx.id] = t;
        return t;
    }

    // ---- stage ----
    function Buehne(w, h) { this.w = w; this.h = h; this.r = [null, null]; this.ri = 0; this.haltF = null; this.atlas = null; this.neu = true; buehnen.push(this); }
    G.buehne = function (w, h) { return new Buehne(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))); };
    Buehne.prototype.leer = function () { this.r = [null, null]; this.haltF = null; this.atlas = null; this.neu = true; };
    Buehne.prototype.frei = function () {
        weg(this.r[0]); weg(this.r[1]); weg(this.haltF); weg(this.atlas);
        this.leer();
        var i = buehnen.indexOf(this); if (i >= 0) { buehnen.splice(i, 1); }
    };
    Buehne.prototype.groesse = function (w, h) {
        w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
        if (w === this.w && h === this.h) { return; }
        weg(this.r[0]); weg(this.r[1]); weg(this.haltF); weg(this.atlas);
        this.leer(); this.w = w; this.h = h;
    };
    // a new effect begins: forget feedback, history and the frozen picture
    Buehne.prototype.start = function () { this.neu = true; };

    function einfach(b, def, ziel, vx, vy, w, h, vorherTex) {
        var p = programm(def);
        gl.bindFramebuffer(gl.FRAMEBUFFER, ziel ? ziel.f : null);
        gl.viewport(vx, vy, w, h);
        gl.useProgram(p.pr);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texKam);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vorherTex || texLeer);
        var s = schnitt(b);
        gl.uniform4f(u(p, 'uKamT_'), s[0], s[1], s[2], s[3]);
        gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function vek(g, name) { var a = new Float32Array(4); g.forEach(function (f, i) { a[i * 2] = f[name].x; a[i * 2 + 1] = f[name].y; }); return a; }

    /* Draws one frame of effect fx onto this stage, into the canvas at (vx, vy) from the bottom left.
       st = { zeit, tipp: { x, y, zeit, zahl }, gesichter: [stage faces], zufall }
       tipp.x / .y in uv (0..1, y up); tipp.zeit = seconds since the last tap (999 = never). */
    Buehne.prototype.zeichne = function (fx, st, vx, vy) {
        var b = this, p = programm(fx);
        vx = vx || 0; vy = vy || 0;
        if (!p || !Q.da) { if (Q.da) { einfach(b, KOPIE, null, vx, vy, b.w, b.h); } return false; }
        var fein = fx.fein || 1, zw = fx.rueck || fein < 1;
        var rw = Math.max(2, Math.round(b.w * fein)), rh = Math.max(2, Math.round(b.h * fein));
        var tipp = st.tipp || { x: 0.5, y: 0.5, zeit: 999, zahl: 0 };

        if (zw && (!b.r[0] || b.r[0].w !== rw || b.r[0].h !== rh)) {
            weg(b.r[0]); weg(b.r[1]);
            b.r = [fbo(rw, rh), fbo(rw, rh)]; b.neu = true;
        }
        if (fx.halt && !b.haltF) { b.haltF = fbo(b.w, b.h); b.neu = true; }
        if (fx.verlauf && !b.atlas) {
            var cw = Math.min(384, Math.max(16, Math.floor(b.w / 2))), ch = Math.max(8, Math.round(cw * b.h / b.w));
            b.atlas = fbo(cw * VERLAUF_SP, ch * VERLAUF_ZE); b.atlas.cw = cw; b.atlas.ch = ch; b.neu = true;
        }
        var i;
        if (b.neu) {
            if (zw) { einfach(b, KOPIE, b.r[0], 0, 0, rw, rh); einfach(b, KOPIE, b.r[1], 0, 0, rw, rh); b.ri = 0; }
            if (fx.halt) { einfach(b, KOPIE, b.haltF, 0, 0, b.w, b.h); }
            if (fx.verlauf) {
                for (i = 0; i < VERLAUF_N; i++) { einfach(b, KOPIE, b.atlas, (i % VERLAUF_SP) * b.atlas.cw, Math.floor(i / VERLAUF_SP) * b.atlas.ch, b.atlas.cw, b.atlas.ch); }
                b.vKopf = 0; b.vZeit = st.zeit;
            }
            b.neu = false;
        } else {
            if (fx.halt && tipp.zahl !== b.haltZahl) { einfach(b, KOPIE, b.haltF, 0, 0, b.w, b.h); }
            if (fx.verlauf && (st.zeit - b.vZeit >= VERLAUF_TAKT - 0.002 || st.zeit < b.vZeit)) {
                b.vKopf = (b.vKopf + 1) % VERLAUF_N; b.vZeit = st.zeit;
                einfach(b, KOPIE, b.atlas, (b.vKopf % VERLAUF_SP) * b.atlas.cw, Math.floor(b.vKopf / VERLAUF_SP) * b.atlas.ch, b.atlas.cw, b.atlas.ch);
            }
        }
        b.haltZahl = tipp.zahl;

        var ziel = zw ? b.r[b.ri] : null;
        gl.bindFramebuffer(gl.FRAMEBUFFER, ziel ? ziel.f : null);
        if (ziel) { gl.viewport(0, 0, rw, rh); } else { gl.viewport(vx, vy, b.w, b.h); }
        gl.useProgram(p.pr);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texKam);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, zw ? b.r[1 - b.ri].t : texLeer);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fx.verlauf ? b.atlas.t : texLeer);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, fx.halt ? b.haltF.t : texLeer);
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, maskeDa ? texMaske : texLeer);
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, extraTex(fx));

        var s = schnitt(b);
        gl.uniform4f(u(p, 'uKamT_'), s[0], s[1], s[2], s[3]);
        gl.uniform2f(u(p, 'uGroesse'), rw, rh);
        gl.uniform1f(u(p, 'uSeite'), b.w / b.h);
        gl.uniform1f(u(p, 'uZeit'), st.zeit);
        gl.uniform1f(u(p, 'uZufall'), st.zufall || 0);
        gl.uniform2f(u(p, 'uTipp'), tipp.x, tipp.y);
        gl.uniform1f(u(p, 'uTippZeit'), tipp.zeit);
        gl.uniform1f(u(p, 'uTippZahl'), tipp.zahl);
        gl.uniform1f(u(p, 'uMaskeDa_'), maskeDa ? 1 : 0);
        if (fx.verlauf) {
            gl.uniform4f(u(p, 'uVerlaufT_'), VERLAUF_SP, VERLAUF_ZE, b.vKopf, VERLAUF_N);
            gl.uniform2f(u(p, 'uVerlaufR_'), 0.5 / b.atlas.cw, 0.5 / b.atlas.ch);
        } else {
            gl.uniform4f(u(p, 'uVerlaufT_'), VERLAUF_SP, VERLAUF_ZE, 0, 0);
        }
        var g = st.gesichter || [];
        gl.uniform1f(u(p, 'uGesichter'), g.length);
        if (u(p, 'uKopf') || u(p, 'uAugeL') || u(p, 'uMund') || u(p, 'uNase') || u(p, 'uStirn') || u(p, 'uKinn') || u(p, 'uKopfR') || u(p, 'uMundAuf')) {
            var uv = g.map(function (f) {
                var o = {};
                ['augeL', 'augeR', 'mund', 'nase', 'kopf', 'stirn', 'kinn'].forEach(function (n) { o[n] = { x: f[n].x / b.w, y: 1 - f[n].y / b.h }; });
                return o;
            });
            if (!uv.length) { uv = [{ augeL: { x: 0.42, y: 0.58 }, augeR: { x: 0.58, y: 0.58 }, mund: { x: 0.5, y: 0.4 }, nase: { x: 0.5, y: 0.5 }, kopf: { x: 0.5, y: 0.5 }, stirn: { x: 0.5, y: 0.7 }, kinn: { x: 0.5, y: 0.3 } }]; }
            [['uAugeL', 'augeL'], ['uAugeR', 'augeR'], ['uMund', 'mund'], ['uNase', 'nase'], ['uKopf', 'kopf'], ['uStirn', 'stirn'], ['uKinn', 'kinn']].forEach(function (n) {
                var l = u(p, n[0]); if (l) { gl.uniform2fv(l, vek(uv, n[1])); }
            });
            var zahl = function (name, fn, leer) {
                var l = u(p, name); if (!l) { return; }
                var a = new Float32Array(2); a[0] = leer; a[1] = leer;
                g.forEach(function (f, k) { a[k] = fn(f); });
                gl.uniform1fv(l, a);
            };
            zahl('uKopfR', function (f) { return f.r / b.h; }, 0.2);
            zahl('uKopfB', function (f) { return f.b / b.h; }, 0.15);
            zahl('uMundAuf', function (f) { return f.mundAuf; }, 0);
            zahl('uBlinz', function (f) { return (f.blinzL + f.blinzR) / 2; }, 0);
            zahl('uWinkel', function (f) { return -f.winkel; }, 0);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        if (ziel) {
            einfach(b, BLIT, null, vx, vy, b.w, b.h, ziel.t);
            b.ri = 1 - b.ri;
        }
        return true;
    };
})();
