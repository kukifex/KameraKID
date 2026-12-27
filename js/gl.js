/* KameraKID - gl.js: the picture machine. WebGL 1, one context.
   An effect is a piece of GLSL that defines  vec4 effekt(vec2 uv).  This file puts the shared head in
   front of it (camera access, history, noise, colour helpers), compiles it on first use and draws it
   on a "Buehne" (stage). The app has two stages as large as the screen (one is used while swiping); the contact
   sheet uses small ones. All of them draw into the same canvas. */
(function () {
    'use strict';
    var KK = window.KK, G = KK.gl = {};
    var gl = null, canvas = null;
    var progs = {}, extras = {}, buehnen = [];
    var texKam = null, texMaske = null, texLeer = null, puffer = null, fein = null, feinI = 0, feinNeu = true;
    var texRoh = null, kam = null, kamI = 0, kamNeu = true;
    var pegel = { s: 0, g: 1, m: 1, da: false }, pegelC = null, pegelWann = -1e9;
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
        'uniform vec3 uPegel_;',
        'uniform float uMaskeDa_;',
        'uniform vec2 uGroesse;',
        'uniform float uSeite, uZeit, uZufall;',
        'uniform vec2 uTipp;',
        'uniform float uTippZeit, uTippZahl;',
        'uniform float uGesichter;',
        'uniform vec2 uAugeL[2], uAugeR[2], uMund[2], uNase[2], uKopf[2], uStirn[2], uKinn[2];',
        'uniform float uKopfR[2], uKopfB[2], uMundAuf[2], uBlinz[2], uWinkel[2];',
        'uniform float uHaende;',
        'uniform vec2 uHand[2], uFinger[2];',
        'uniform float uHandR[2], uHandOffen[2];',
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
    /* The darkroom: every camera picture goes through this pass once, all effects read its result.
       uPegel_ = black point, gain, gamma (automatic levels, measured in messe()). Then the noise: a point that hardly
       changed since the last picture keeps most of its old value; in dim light its four neighbours with a similar
       colour help, too. Line, dot and stone effects need this - they turn every grain of noise into a stroke. */
    var DUNKELKAMMER = { id: '_dunkelkammer', frag: [
        'vec3 roh(vec2 p){ return pow(clamp((texture2D(uKam_, p).rgb - uPegel_.x) * uPegel_.y, 0.0, 1.0), vec3(uPegel_.z)); }',
        'vec4 effekt(vec2 uv){',
        '    vec3 c = roh(uv), s = c; float g = 1.0, stark = clamp((uPegel_.y - 1.0) * 0.9 + (1.0 - uPegel_.z) * 1.6, 0.12, 1.0);',
        '    for (int i = 0; i < 4; i++) {',
        '        vec2 o = i == 0 ? vec2(1.3, 0.4) : i == 1 ? vec2(-0.4, 1.3) : i == 2 ? vec2(-1.3, -0.4) : vec2(0.4, -1.3);',
        '        vec3 n = roh(uv + o * PX); vec3 d = n - c; float w = stark * exp(-dot(d, d) * mix(160.0, 26.0, stark)); s += n * w; g += w;',
        '    }',
        '    c = s / g;',
        '    vec3 alt = texture2D(uVorher, uv).rgb; float d = length(c - alt);',
        '    float halten = uTippZeit * mix(0.55, 0.82, stark) * (1.0 - smoothstep(mix(0.05, 0.10, stark), mix(0.14, 0.26, stark), d));',
        '    return vec4(mix(c, alt, halten), 1.0);',
        '}'].join('\n') };
    /* The person mask comes as 256 x 256 cells. This pass redraws it finer: every point asks its neighbours, and
       neighbours with a similar camera colour count more - so the edge snaps to the real edge of hair, ear, sleeve.
       A part of the previous mask is kept (calms the flicker); it gives way where the mask changed a lot. */
    var MASKE = { id: '_maske', frag: [
        'vec4 effekt(vec2 uv){',
        '    vec3 c0 = texture2D(uKam_, uv).rgb; vec2 e = vec2(1.0 / 200.0, 1.0 / 150.0);',
        '    float s = 0.0, g = 0.0;',
        '    for (int y = -2; y <= 2; y++) { for (int x = -2; x <= 2; x++) {',
        '        vec2 o = vec2(float(x), float(y)); vec2 p = uv + o * e;',
        '        vec3 d = texture2D(uKam_, p).rgb - c0;',
        '        float w = exp(-dot(o, o) * 0.18 - dot(d, d) * 55.0);',
        '        s += w * texture2D(uMaske_, p).r; g += w;',
        '    } }',
        '    float neu = s / g, alt = texture2D(uVorher, uv).r;',
        '    float halten = 0.45 * uTippZeit * (1.0 - smoothstep(0.15, 0.5, abs(neu - alt)));',
        '    return vec4(vec3(mix(neu, alt, halten)), 1.0);',
        '}'].join('\n') };

    // ---- start ----
    /* G.sanft (set by app.js before init): effects are compiled without waiting. Until a shader is ready the plain camera
       picture is drawn instead - the app never stands still. The contact sheet leaves it off and waits. */
    G.sanft = false;
    var gleichzeitig = null;                                         // KHR_parallel_shader_compile: "ready?" without waiting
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
        texRoh = textur(); texKam = texRoh; kam = null; kamNeu = true; texMaske = textur(); texLeer = textur();
        gl.bindTexture(gl.TEXTURE_2D, texLeer);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
        Q.da = false; maskeDa = false; fein = null; feinNeu = true;
        G.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        gleichzeitig = gl.getExtension('KHR_parallel_shader_compile'); stand = null; probe = null;
        if (G.sanft) { [DUNKELKAMMER, KOPIE, BLIT, MASKE].forEach(beginne); }      // the inner passes: started together, needed soon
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
            gl.bindTexture(gl.TEXTURE_2D, texRoh);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, el);
            Q.w = w; Q.h = h; Q.spiegel = !!spiegel; Q.da = true;
            messe(el);
            entwickle();
            return true;
        } catch (e) { return false; }
    };
    function entwickle() {
        var p = programm(DUNKELKAMMER), f = Math.min(1, 1280 / Math.max(Q.w, Q.h)), kw = Math.round(Q.w * f), kh = Math.round(Q.h * f);
        if (!p) { texKam = texRoh; return; }
        if (!kam || kam[0].w !== kw || kam[0].h !== kh) { if (kam) { weg(kam[0]); weg(kam[1]); } kam = [fbo(kw, kh), fbo(kw, kh)]; kamNeu = true; }
        kamI = 1 - kamI;
        gl.bindFramebuffer(gl.FRAMEBUFFER, kam[kamI].f); gl.viewport(0, 0, kw, kh);
        gl.useProgram(p.pr);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texRoh);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, kam[1 - kamI].t);
        gl.uniform3f(u(p, 'uPegel_'), pegel.s, pegel.g, pegel.m);
        gl.uniform2f(u(p, 'uGroesse'), kw, kh);
        gl.uniform1f(u(p, 'uTippZeit'), kamNeu ? 0 : 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, puffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        texKam = kam[kamI].t; kamNeu = false;
    }
    /* Automatic levels: twice a second the picture is shrunk to 32 x 24 and its dark and bright end are read.
       A dim or flat picture is stretched (at most 2.1 x), a good one is left alone. Changes glide in. */
    var gemessen = 0;                                                // reading back costs time: often at the start, later every 1.5 s
    function messe(el) {
        var jetzt = performance.now(), selten = G.sanft && gemessen > 8;
        if (G.ohnePegel || (pegel.da && jetzt - pegelWann < (selten ? 1500 : 450))) { return; }
        pegelWann = jetzt; gemessen = pegel.da ? gemessen + 1 : 0;
        if (!pegelC) { var k = document.createElement('canvas'); k.width = 32; k.height = 24; pegelC = k.getContext('2d', { willReadFrequently: true }); }
        try {
            pegelC.drawImage(el, 0, 0, 32, 24);
            var d = pegelC.getImageData(0, 0, 32, 24).data, l = [], i;
            for (i = 0; i < d.length; i += 4) { l.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); }
            l.sort(function (a, b) { return a - b; });
            var tief = l[Math.floor(l.length * 0.03)] / 255, hoch = l[Math.floor(l.length * 0.96)] / 255;
            var s = Math.min(0.08, tief * 0.6), g = Math.max(1, Math.min(2.1, 0.9 / Math.max(0.05, hoch - s)));
            // the middle tones: a picture whose middle is dark is lifted (gamma), so that a face never drowns
            var mi = Math.max(0.03, Math.min(1, (l[Math.floor(l.length * 0.5)] / 255 - s) * g)), m = Math.max(0.55, Math.min(1, Math.log(0.40) / Math.log(Math.min(0.97, mi))));
            if (hoch < 0.02) { s = 0; g = 1; m = 1; }                // lens covered: leave it black
            var f = pegel.da ? (selten ? 0.5 : 0.25) : 1;
            pegel.s += (s - pegel.s) * f; pegel.g += (g - pegel.g) * f; pegel.m += (m - pegel.m) * f; pegel.da = true;
        } catch (e) { G.ohnePegel = true; }
    }
    G.pegel = function () { return pegel; };
    G.pegelNeu = function () { pegel.da = false; kamNeu = true; };   // tests, camera change
    G.maske = function (el) {
        if (!gl) { return; }
        if (!el) { maskeDa = false; return; }
        try {
            gl.activeTexture(gl.TEXTURE4);
            gl.bindTexture(gl.TEXTURE_2D, texMaske);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
            verfeinere();
            maskeDa = true;
        } catch (e) { maskeDa = false; }
    };
    function verfeinere() {
        var p = programm(MASKE), fw = Q.w >= Q.h ? 512 : 384, fh = Q.w >= Q.h ? 384 : 512;
        if (!p || !Q.da) { return; }
        if (!fein || fein[0].w !== fw) { if (fein) { weg(fein[0]); weg(fein[1]); } fein = [fbo(fw, fh), fbo(fw, fh)]; feinNeu = true; }
        feinI = 1 - feinI;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fein[feinI].f); gl.viewport(0, 0, fw, fh);
        gl.useProgram(p.pr);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texKam);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fein[1 - feinI].t);
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texMaske);
        gl.uniform1f(u(p, 'uTippZeit'), feinNeu ? 0 : 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, puffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        feinNeu = false;
    }
    G.maskeNeu = function () { feinNeu = true; };                    // tests: the next mask has no past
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

    /* hands: 21 points each (MediaPipe numbering: 0 wrist, 4 / 8 / 12 / 16 / 20 finger tips) -> stage pixels
       with the derived numbers the effects use */
    var FINGER = [[4, 2], [8, 6], [12, 10], [16, 14], [20, 18]];
    G.haendeZuBuehne = function (roh, b) {
        return (roh || []).slice(0, 2).map(function (r) {
            var p = r.p.map(function (q) { return G.zuBuehne(q.x, q.y, b); });
            function ab(i, j) { return Math.sqrt(Math.pow(p[i].x - p[j].x, 2) + Math.pow(p[i].y - p[j].y, 2)); }
            var h = { p: p, rechts: r.rechts, mitte: { x: 0, y: 0 } };
            [0, 5, 9, 13, 17].forEach(function (i) { h.mitte.x += p[i].x / 5; h.mitte.y += p[i].y / 5; });
            h.r = Math.max(4, (ab(0, 9) + ab(5, 17) * 1.2) / 2);                 // size of the palm, about wrist to knuckles
            h.spitzen = [4, 8, 12, 16, 20].map(function (i) { return p[i]; });
            h.gestreckt = FINGER.map(function (f, k) { return k === 0 ? ab(4, 17) > ab(2, 17) * 1.12 : ab(f[0], 0) > ab(f[1], 0) * 1.12; });
            h.offen = h.gestreckt.filter(Boolean).length / 5;
            h.zeigt = h.gestreckt[1] && !h.gestreckt[2] && !h.gestreckt[3] && !h.gestreckt[4];
            h.kniff = Math.max(0, Math.min(1, 1 - (ab(4, 8) / h.r - 0.25) / 0.5));  // thumb and index finger together = 1
            h.winkel = Math.atan2(p[9].y - p[0].y, p[9].x - p[0].x) + Math.PI / 2;  // 0 = fingers point up
            return h;
        });
    };

    // ---- programs ----
    /* Two steps. beginne() hands the shader to the graphics driver and returns at once. schliesse() asks for the result -
       asking too early stops the whole page until the compiler is done (this was the stutter of the menu until 2.1.4). */
    function beginne(fx) {
        if (progs[fx.id]) { return progs[fx.id]; }
        var p = progs[fx.id] = { ok: false, u: {}, offen: true, wann: performance.now(), warm: 0 };
        var vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vs, VS); gl.compileShader(vs);
        p.fs = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(p.fs, KOPF + fx.frag + FUSS); gl.compileShader(p.fs);
        p.pr = gl.createProgram();
        gl.attachShader(p.pr, vs); gl.attachShader(p.pr, p.fs);
        gl.bindAttribLocation(p.pr, 0, 'aP');
        gl.linkProgram(p.pr);
        return p;
    }
    function schliesse(fx, p) {
        p.offen = false;
        if (!gl.getProgramParameter(p.pr, gl.LINK_STATUS)) {
            if (gl.isContextLost()) { return; }                      // not the fault of the effect
            fx.kaputt = (gl.getShaderParameter(p.fs, gl.COMPILE_STATUS) ? gl.getProgramInfoLog(p.pr) : gl.getShaderInfoLog(p.fs)) || 'unbekannter Fehler';
            fx.kaputt = fx.kaputt.replace(/\u0000/g, '').trim();
            KK.fehl(fx.kaputt, 'Effekt ' + fx.id);
            return;
        }
        p.ok = true;
        gl.useProgram(p.pr);
        ['uKam_', 'uVorher', 'uVerlauf_', 'uHalt', 'uMaske_', 'uExtra'].forEach(function (n, i) {
            var l = gl.getUniformLocation(p.pr, n);
            if (l) { gl.uniform1i(l, i); }
        });
    }
    function programm(fx) {                                          // needed now: waits if it must
        var p = beginne(fx);
        if (p.offen) { schliesse(fx, p); }
        return p.ok ? p : null;
    }
    // is the effect ready to be drawn (or known to be broken)? Starts the compiler if nobody has yet; never waits.
    G.fertig = function (fx) {
        var p = progs[fx.id];
        if (!p) { if (gl && !G.verloren) { beginne(fx); } return false; }
        if (!p.offen) { return true; }
        var alter = performance.now() - p.wann;
        if (gleichzeitig ? (!gl.getProgramParameter(p.pr, gleichzeitig.COMPLETION_STATUS_KHR) && alter < 5000) : alter < 80) { return false; }
        schliesse(fx, p);
        return true;
    };
    /* Everything an effect needs besides its shader, one small piece per call: its drawn texture, then one drawing in
       stamp size (drivers finish a shader only at its first drawing). true = nothing left to do. The stamp lands in the corner of
       the canvas: call it before the frame is drawn. */
    var probe = null;
    G.waerme = function (fx) {
        if (!G.fertig(fx)) { return false; }
        var p = progs[fx.id];
        if (!p.ok || p.warm > 1) { return true; }
        if (!Q.da) { return false; }
        if (p.warm === 0) { p.warm = 1; if (fx.extra && !extras[fx.id]) { extraTex(fx); return false; } }
        if (!probe) { probe = G.buehne(16, 12); }
        probe.start();
        probe.zeichne(fx, { zeit: 0.01, zufall: 0.5, gesichter: [], haende: [] }, 0, 0);
        p.warm = 2;
        return true;
    };
    // the picture on the canvas as a still: while a swipe runs, the old effect is only pushed, not computed
    var stand = null;
    G.standNeu = function (w, h) {
        if (!stand) { stand = textur(); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stand);
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, w, h, 0);
    };
    G.standMale = function (b, vx) { einfach(b, BLIT, null, vx, 0, b.w, b.h, stand); };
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
        var b = this, p = G.sanft && !G.fertig(fx) ? null : programm(fx);
        vx = vx || 0; vy = vy || 0;
        if (!p || !Q.da) {
            if (Q.da) { einfach(b, KOPIE, null, vx, vy, b.w, b.h); }
            return false;
        }
        // fx.spar: this device is too slow for this effect at full size (set by app.js, per effect)
        var feinF = (fx.fein || 1) * (fx.spar || 1), zw = fx.rueck || feinF < 1;
        var rw = Math.max(2, Math.round(b.w * feinF)), rh = Math.max(2, Math.round(b.h * feinF));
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
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, maskeDa ? (fein ? fein[feinI].t : texMaske) : texLeer);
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
        var hd = st.haende || [];
        gl.uniform1f(u(p, 'uHaende'), hd.length);
        if (u(p, 'uHand') || u(p, 'uFinger') || u(p, 'uHandR') || u(p, 'uHandOffen')) {
            var hm = new Float32Array(4), hf = new Float32Array(4), hr = new Float32Array(2), ho = new Float32Array(2);
            hd.forEach(function (h, k) {
                hm[k * 2] = h.mitte.x / b.w; hm[k * 2 + 1] = 1 - h.mitte.y / b.h; hf[k * 2] = h.p[8].x / b.w; hf[k * 2 + 1] = 1 - h.p[8].y / b.h;
                hr[k] = h.r / b.h; ho[k] = h.offen;
            });
            if (u(p, 'uHand')) { gl.uniform2fv(u(p, 'uHand'), hm); }
            if (u(p, 'uFinger')) { gl.uniform2fv(u(p, 'uFinger'), hf); }
            if (u(p, 'uHandR')) { gl.uniform1fv(u(p, 'uHandR'), hr); }
            if (u(p, 'uHandOffen')) { gl.uniform1fv(u(p, 'uHandOffen'), ho); }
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
