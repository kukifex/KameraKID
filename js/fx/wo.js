/* KameraKID - effects of group "wo" (Wo bin ich?): the person is cut out (braucht: 'person'),
   everything behind is computed - no picture files.
   The mask is rough on the real device (256 x 256, a frame late), so every effect blends softly and
   most of them put a rim light or an outline on the edge. */
(function () {
    'use strict';

    // ---- shared GLSL pieces (put in front of a frag; error line numbers then count from the piece) ----
    // ring(): mean of the mask on a ring of radius r (in picture heights) -> rim light, glow
    var RING = `
float ring(vec2 uv, float r){
    vec2 e = vec2(r / uSeite, r), d = e * 0.7071;
    return 0.125 * (person(uv + vec2(e.x, 0.0)) + person(uv - vec2(e.x, 0.0)) + person(uv + vec2(0.0, e.y)) + person(uv - vec2(0.0, e.y))
        + person(uv + d) + person(uv - d) + person(uv + vec2(d.x, -d.y)) + person(uv + vec2(-d.x, d.y)));
}
`;
    // dick(): largest mask value within radius r -> the person made fatter (outlines)
    var DICK = `
float dick(vec2 uv, float r){
    vec2 e = vec2(r / uSeite, r), d = e * 0.7071;
    float s = max(max(person(uv + vec2(e.x, 0.0)), person(uv - vec2(e.x, 0.0))), max(person(uv + vec2(0.0, e.y)), person(uv - vec2(0.0, e.y))));
    s = max(s, max(max(person(uv + d), person(uv - d)), max(person(uv + vec2(d.x, -d.y)), person(uv + vec2(-d.x, d.y)))));
    return s;
}
`;
    // sterne(): one layer of twinkling stars; s = cells per picture height, dichte = share of empty cells
    var STERNE = `
float sterne(vec2 p, float s, float dichte){
    vec2 q = p * s;
    vec2 z = floor(q);
    float d = length(fract(q) - 0.5 - (zufall2(z) - 0.5) * 0.7);
    return step(dichte, zufall(z + 3.7)) * (1.0 - smoothstep(0.0, 0.09, d)) * (0.6 + 0.4 * sin(uZeit * 3.0 + zufall(z) * 40.0));
}
`;
    // punkte(): small soft dots that drift (snow, sparks); v = speed upwards (negative = falling)
    var PUNKTE = `
float punkte(vec2 p, float s, float v, float gr){
    vec2 q = p * s;
    float sp = floor(q.x);
    q.y -= uZeit * v * (0.6 + 0.8 * zufall(vec2(sp, 1.7)));
    vec2 z = vec2(sp, floor(q.y));
    vec2 f = fract(q) - 0.5;
    f.x += 0.14 * sin(uZeit * 1.3 + z.y * 2.0 + sp * 1.7);
    float d = length(f - (zufall2(z) - 0.5) * 0.4);
    float r = gr * (0.5 + 0.5 * zufall(z + 5.1));
    return step(0.6, zufall(z + 0.3)) * (1.0 - smoothstep(r * 0.3, r, d));
}
`;
    // weich(): the frozen picture uHalt, blurred within radius r (8 reads; every pixel turns its samples by
    // another angle, which gives fine grain instead of eight copies). If the child stood in the frozen
    // picture, it becomes a soft patch of colour instead of a second face.
    var WEICH = `
vec3 weich(vec2 uv, float r){
    float k = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    vec3 s = vec3(0.0);
    for (int i = 0; i < 8; i++) {
        float w = (float(i) + k) * 0.7854;
        float rr = r * (0.3 + 0.7 * fract(k * 7.0 + float(i) * 0.618));
        s += texture2D(uHalt, uv + vec2(cos(w) / uSeite, sin(w)) * rr).rgb;
    }
    return s * 0.125;
}
`;

    window.KK.fx.reg('wo', [
        {
            id: 'weltraum', n: 'Im Weltraum', bild: '🚀', braucht: 'person',
            frag: RING + STERNE + `
vec3 himmel(vec2 uv){
    vec2 p = mitte(uv);
    float n = fbm(p * 2.0 + uZeit * 0.02);
    vec3 c = mix(vec3(0.02, 0.01, 0.08), vec3(0.10, 0.03, 0.22), n);
    c += vec3(0.0, 0.07, 0.12) * smoothstep(0.5, 0.85, n);
    for (int i = 0; i < 3; i++) {
        float fi = float(i);
        c += sterne(p + vec2(uZeit * (0.006 + 0.004 * fi), fi * 0.31), 22.0 + fi * 26.0, 0.82);
    }
    // striped planet with a ring; moves up in portrait so that it is not hidden behind the head
    vec2 pl = p - vec2(min(0.42, 0.5 * uSeite - 0.2), 0.22 + 0.1 * (1.0 - smoothstep(0.75, 1.3, uSeite)));
    float r = length(pl);
    vec3 planet = vec3(0.0);
    if (r < 0.16) {
        planet = mix(vec3(0.95, 0.55, 0.2), vec3(0.6, 0.25, 0.15), 0.5 + 0.5 * sin(pl.y * 60.0 + fbm(pl * 8.0) * 6.0));
        planet *= 0.45 + 0.75 * (1.0 - smoothstep(-0.1, 0.26, pl.x - pl.y * 0.4 + 0.02));
    }
    vec2 rq = dreh(0.35) * pl;
    rq.y *= 3.6;
    float rr = length(rq);
    float rg = smoothstep(0.205, 0.215, rr) * (1.0 - smoothstep(0.285, 0.295, rr)) * (0.7 + 0.3 * sin(rr * 260.0));
    vec3 rf = vec3(0.95, 0.82, 0.62);
    c = mix(c, rf, rg * 0.8);
    c = mix(c, planet, 1.0 - smoothstep(0.150, 0.157, r));
    c = mix(c, rf, rg * 0.8 * step(rq.y, 0.0));
    return c;
}
vec4 effekt(vec2 uv){
    // the person floats: turns a little around the bottom edge and bobs up
    vec2 q = mitte(uv) + vec2(0.0, 0.5);
    vec2 w = zurueck(dreh(0.05 * sin(uZeit * 0.5)) * q - vec2(0.0, 0.5));
    w.y -= 0.012 * (1.0 + sin(uZeit * 0.8));
    float m = person(w);
    vec3 ich = bild(w).rgb;
    float rand = m * (1.0 - ring(w, 0.014));
    ich = ich * (1.0 - 0.3 * rand) + vec3(0.35, 0.55, 1.0) * rand * 1.1;
    return vec4(mix(himmel(uv), ich, m), 1.0);
}`
        },
        {
            id: 'unterwasser2', n: 'Unter Wasser', bild: '🐙', braucht: 'person',
            frag: `
float tang(vec2 uv, float n, float hoehe, float vers){
    float x = uv.x * uSeite * n + vers;
    float id = floor(x);
    float h = hoehe * (0.4 + 0.6 * zufall(vec2(id, vers)));
    float k = clamp(uv.y / h, 0.0, 1.0);
    float f = fract(x) - 0.5 - 0.2 * k * sin(uZeit * 0.9 + id * 1.7 + uv.y * 13.0);
    float w = 0.2 * (1.0 - k * k);
    return (1.0 - smoothstep(w - 0.07, w, abs(f))) * step(uv.y, h);
}
float blasen(vec2 p, float s, float v){
    vec2 q = p * s;
    float sp = floor(q.x);
    q.y -= uZeit * v * (0.6 + 0.8 * zufall(vec2(sp, 1.7)));
    vec2 z = vec2(sp, floor(q.y));
    vec2 f = fract(q) - 0.5;
    f.x += 0.09 * sin(uZeit * 1.5 + z.y * 2.0 + sp);
    f -= (zufall2(z) - 0.5) * 0.2;
    float r = 0.10 + 0.14 * zufall(z + 5.1);
    float d = length(f);
    float rand = smoothstep(r - 0.07, r, d) * (1.0 - smoothstep(r, r + 0.03, d));
    float glanz = 1.0 - smoothstep(0.0, r * 0.4, length(f - vec2(-r, r) * 0.4));
    return step(0.7, zufall(z + 0.3)) * (rand * 0.8 + glanz * 0.9 + 0.12 * (1.0 - smoothstep(r - 0.02, r, d)));
}
vec4 fisch(vec2 p, float i){
    float h = zufall(vec2(i, 3.1));
    float ri = step(0.5, zufall(vec2(i, 9.2))) * 2.0 - 1.0;
    float gr = 0.05 + 0.035 * zufall(vec2(i, 5.5));
    float x = (fract(uZeit * (0.025 + 0.03 * h) + h * 7.0 + i * 0.37) - 0.5) * (uSeite + 0.5) * ri;
    float y = -0.30 + 0.15 * i + 0.02 * sin(uZeit * 0.9 + i * 2.0);
    vec2 q = (p - vec2(x, y)) / gr;
    q.x *= ri;
    q.y += 0.14 * sin(uZeit * 4.0 + i * 1.3) * clamp(-q.x - 0.3, 0.0, 1.5);
    float koerper = 1.0 - smoothstep(0.9, 1.0, length(q * vec2(1.0, 1.8)));
    float tw = (-0.7 - q.x) * 0.8;
    float flosse = step(-1.7, q.x) * step(q.x, -0.7) * (1.0 - smoothstep(tw - 0.08, tw, abs(q.y)));
    float ton = i > 3.5 ? 0.92 : 0.02 + 0.06 * mod(i, 3.0);
    vec3 f = hsv2rgb(vec3(ton, 0.85, 1.0)) * (0.8 + 0.5 * q.y);
    f = mix(f, vec3(1.0), (1.0 - smoothstep(0.10, 0.17, abs(q.x - 0.05))) * koerper * 0.85);
    f = mix(f, vec3(0.02), 1.0 - smoothstep(0.07, 0.12, length(q - vec2(0.62, 0.12))));
    return vec4(f, max(koerper, flosse));
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 tief = mix(vec3(0.0, 0.07, 0.20), vec3(0.04, 0.48, 0.56), uv.y);
    vec3 c = tief;
    // light rays from the surface
    vec2 r = p - vec2(-0.12, 0.85);
    float a = atan(r.x, -r.y);
    float st = 0.5 + 0.5 * sin(a * 16.0 + uZeit * 0.3 + 3.0 * rauschen(vec2(a * 4.0, uZeit * 0.15)));
    c += vec3(0.30, 0.50, 0.40) * st * st * (0.1 + 0.9 * uv.y) * 0.8;
    c += vec3(0.45, 0.60, 0.50) * (1.0 - smoothstep(0.0, 0.9, length(r))) * 0.5;
    // seaweed far, fish, small bubbles, seaweed near
    c = mix(c, tief * 0.5 + vec3(0.0, 0.06, 0.03), tang(uv, 7.0, 0.44, 3.0) * 0.85);
    for (int i = 0; i < 5; i++) {
        vec4 f = fisch(p, float(i));
        c = mix(c, mix(f.rgb, tief, 0.18), f.a);
    }
    c += vec3(0.6, 0.9, 0.9) * blasen(p, 8.0, 0.35) * 0.4;
    c = mix(c, vec3(0.0, 0.15, 0.10), tang(uv, 4.3, 0.30, 11.0));
    // the person, blue-green with moving light on it
    float m = person(uv);
    vec3 ich = bild(uv).rgb * vec3(0.78, 0.97, 1.0) + vec3(0.0, 0.02, 0.06);
    ich *= 0.90 + 0.25 * rauschen(vec2(p.x * 5.0 + uZeit * 0.4, p.y * 5.0 - uZeit * 0.3));
    c = mix(c, ich, m);
    c += vec3(0.75, 1.0, 1.0) * blasen(p + 3.3, 4.5, 0.45);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'dschungel', n: 'Im Dschungel', bild: '🌴', braucht: 'person',
            frag: `
float blatt(vec2 q, float l, float b){            // leaf from the origin along +x: length l, half width b
    float x = q.x / l;
    float w = b * sin(PI * clamp(x, 0.0, 1.0)) * (1.15 - 0.6 * x);
    float ader = smoothstep(0.0, 0.004, abs(q.y));
    return step(0.0, x) * step(x, 1.0) * (1.0 - smoothstep(w - 0.006, w, abs(q.y))) * (0.75 + 0.25 * ader);
}
// leaves that grow from the left and right edge into the picture
float blaetter(vec2 p, float vers, float lang, float tiefe){
    float s = 0.0;
    for (int i = 0; i < 8; i++) {
        float fi = float(i);
        float seite = mod(fi, 2.0) * 2.0 - 1.0;
        float z = zufall(vec2(fi, vers));
        vec2 a = vec2(seite * (0.5 * uSeite + 0.02), 0.62 - 0.36 * floor(fi * 0.5) + 0.2 * z - tiefe);
        float w = (seite > 0.0 ? PI : 0.0) - seite * ((z - 0.5) * 1.5 - 0.25) + 0.05 * sin(uZeit * 0.7 + fi * 1.9);
        s = max(s, blatt(dreh(w) * (p - a), lang * (0.7 + 0.5 * zufall(vec2(fi, vers + 1.0))), lang * 0.2));
    }
    return s;
}
float lianen(vec2 p){
    float s = 0.0;
    for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float x0 = ((fi + zufall(vec2(fi, 2.2))) / 6.0 - 0.5) * uSeite;
        float len = 0.22 + 0.5 * zufall(vec2(fi, 4.4));
        float y = 0.5 - p.y;
        float x = x0 + 0.03 * sin(y * 7.0 + fi * 2.0) + 0.05 * y * sin(uZeit * 0.8 + fi);
        float dk = 0.004 + 0.012 * pow(max(sin(y * 50.0 + fi * 3.0), 0.0), 6.0);
        s = max(s, (1.0 - smoothstep(dk, dk + 0.004, abs(p.x - x))) * step(y, len));
    }
    return s;
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float n = fbm(p * 2.2 + vec2(uZeit * 0.015, 0.0));
    // bright green haze with the light coming from the top middle
    vec3 c = mix(vec3(0.16, 0.45, 0.14), vec3(0.80, 0.97, 0.50), smoothstep(0.0, 1.0, uv.y * 0.8 + 0.4 * n));
    c += vec3(0.25, 0.2, 0.0) * (1.0 - smoothstep(0.0, 0.7, length(p - vec2(0.0, 0.45))));
    // light spots
    vec2 q = p * 4.0 + vec2(uZeit * 0.04, 0.0);
    vec2 z = floor(q);
    float fl = step(0.45, zufall(z + 1.3)) * (1.0 - smoothstep(0.1, 0.3, length(fract(q) - 0.5 - (zufall2(z) - 0.5) * 0.4)));
    c += vec3(0.30, 0.28, 0.08) * fl * (0.5 + 0.5 * sin(uZeit * 0.7 + zufall(z) * 30.0));
    // far foliage, thicker at the sides and at the top
    float laub = smoothstep(0.42, 0.64, n * 0.8 + 0.42 * abs(p.x) / (0.5 * uSeite) + 0.25 * (uv.y - 0.5));
    c = mix(c, vec3(0.10, 0.36, 0.12), laub * 0.85);
    c = mix(c, vec3(0.05, 0.22, 0.07), lianen(p));
    c = mix(c, vec3(0.03, 0.20, 0.06), blaetter(p, 1.0, 0.30 * min(uSeite, 1.4), 0.0));
    float m = person(uv);
    vec3 ich = bild(uv).rgb * vec3(0.93, 1.02, 0.86);
    c = mix(c, ich, m);
    // leaves in front, short, so that the face stays free
    c = mix(c, vec3(0.01, 0.10, 0.03), blaetter(p + vec2(0.0, 0.07), 7.0, 0.17 * min(uSeite, 1.4), 0.12));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'mond', n: 'Auf dem Mond', bild: '🌙', braucht: 'person',
            frag: STERNE + `
float krater(vec2 g, float vers){                 // light and shadow of the craters of one grid, about -0.5 .. 0.5
    vec2 z = floor(g), f = fract(g) - 0.5;
    float r = 0.12 + 0.14 * zufall(z + vers + 7.7);
    vec2 d = (f - (zufall2(z + vers) - 0.5) * 0.25) / r;
    float k = length(d);
    float innen = 1.0 - smoothstep(0.75, 1.0, k);
    float wall = smoothstep(0.7, 1.0, k) * (1.0 - smoothstep(1.0, 1.3, k));
    return step(0.3, zufall(z + vers)) * (innen * (0.45 * d.x - 0.2) + wall * (0.2 - 0.35 * d.x));
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float hor = 0.35 + 0.012 * sin(p.x * 5.0 + 1.0) + 0.005 * sin(p.x * 17.0);
    vec3 c;
    if (uv.y > hor) {
        c = vec3(0.0, 0.0, 0.015) + sterne(p, 30.0, 0.8) + 0.7 * sterne(p + 5.0, 58.0, 0.85);
        // the Earth: blue with green patches and white clouds, lit from the upper left
        vec2 e = (p - vec2(-min(0.40, 0.5 * uSeite - 0.15), 0.30)) / 0.105;
        float er = length(e);
        if (er < 1.5) {
            vec2 k = e * 1.1 + vec2(uZeit * 0.02, 0.0);
            float land = smoothstep(0.52, 0.60, rauschen(k * 1.7 + 3.0));
            float wolk = smoothstep(0.42, 0.70, fbm(k * 2.6 + vec2(0.0, 7.0)));
            vec3 erde = mix(vec3(0.07, 0.30, 0.85), vec3(0.20, 0.58, 0.25), land);
            erde = mix(erde, vec3(1.0), wolk * 0.9);
            float licht = smoothstep(-0.7, 0.5, dot(e, vec2(-0.77, 0.64)));
            erde *= (0.06 + 1.05 * licht) * (1.0 - 0.3 * er * er);
            c += vec3(0.2, 0.45, 1.0) * (1.0 - smoothstep(1.0, 1.4, er)) * 0.5 * licht;
            c = mix(c, erde, 1.0 - smoothstep(0.96, 1.0, er));
        }
    } else {
        float d = hor - uv.y;
        float z = 0.25 / (d + 0.012);
        vec2 g = vec2(p.x * z, z) * 3.0;
        float nah = smoothstep(0.015, 0.11, d);
        c = mix(vec3(0.74, 0.74, 0.78), vec3(0.50, 0.50, 0.54), smoothstep(0.0, 0.3, d));
        c *= 0.82 + 0.36 * fbm(g * 1.3);
        c += (krater(g, 0.0) + 0.6 * krater(g * 2.7 + 9.0, 4.0) * smoothstep(0.05, 0.2, d)) * 0.5 * nah;
    }
    // a tap: a slow moon jump
    float sprung = 0.14 * sin(PI * clamp(uTippZeit / 1.4, 0.0, 1.0));
    vec2 w = uv - vec2(0.0, sprung);
    float m = person(w);
    vec3 ich = bild(w).rgb;
    ich = (ich - 0.5) * 1.12 + 0.5;
    return vec4(mix(c, ich, m), 1.0);
}`
        },
        {
            id: 'vulkan', n: 'Im Vulkan', bild: '🌋', braucht: 'person',
            frag: RING + PUNKTE + `
vec3 feuer(float t){ return vec3(smoothstep(0.0, 0.45, t), smoothstep(0.25, 0.8, t) * 0.9, smoothstep(0.7, 1.0, t) * 0.8); }
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float n = fbm(p * 3.0 + 4.0);
    vec3 c = vec3(0.20, 0.12, 0.10) * (0.25 + 1.3 * n) * (0.78 + 0.22 * sin(p.y * 46.0 + n * 26.0));   // layered rock
    // glowing cracks along the lines of the rock noise, only in some places, breathing slowly
    float riss = 1.0 - smoothstep(0.0, 0.022, abs(n - 0.48));
    riss *= smoothstep(0.35, 0.65, rauschen(p * 1.4 + 8.0)) * (0.65 + 0.35 * sin(uZeit * 1.1 + p.x * 5.0));
    c += feuer(0.66) * riss;
    // lava lake
    float ob = 0.20 + 0.03 * sin(p.x * 6.0 + uZeit * 0.6) + 0.015 * sin(p.x * 13.0 - uZeit * 0.4);
    float l = fbm(vec2(p.x * 2.5 + uZeit * 0.07, uv.y * 7.0 - uZeit * 0.10) + rauschen(p * 4.0 + uZeit * 0.12));
    vec3 lava = feuer(0.08 + 0.85 * smoothstep(0.3, 0.85, l));         // dark crust, red, orange, a little yellow
    c += vec3(1.0, 0.33, 0.04) * 0.75 * exp(-max(uv.y - ob, 0.0) * 5.0);
    c = mix(c, lava, 1.0 - smoothstep(ob - 0.008, ob + 0.008, uv.y));
    c += vec3(1.0, 0.7, 0.2) * punkte(p, 14.0, 1.2, 0.16);
    // the person, lit orange from below, glowing rim
    float m = person(uv);
    vec3 ich = bild(uv).rgb * mix(vec3(1.30, 0.80, 0.50), vec3(0.80, 0.62, 0.60), smoothstep(0.0, 0.9, uv.y));
    float rand = m * (1.0 - ring(uv, 0.018));
    ich += vec3(1.0, 0.45, 0.05) * rand * (1.6 - uv.y);
    c = mix(c, ich, m);
    c += vec3(1.0, 0.8, 0.3) * punkte(p + 7.7, 8.0, 0.8, 0.14);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'wolken', n: 'In den Wolken', bild: '☁️', braucht: 'person',
            frag: RING + `
float grob(vec2 q){ return 0.65 * rauschen(q) + 0.35 * rauschen(q * 2.03 + 17.1); }
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    vec3 c = mix(vec3(0.58, 0.82, 1.0), vec3(0.08, 0.40, 0.92), smoothstep(0.0, 1.0, uv.y));
    // far clouds, small and slow
    vec2 q1 = vec2(p.x * 2.2 + uZeit * 0.03, p.y * 4.6) + 5.0;
    float w1 = fbm(q1);
    float a1 = smoothstep(0.52, 0.60, w1);
    c = mix(c, mix(vec3(0.78, 0.87, 0.98), vec3(1.0), clamp(0.6 + (w1 - grob(q1 + vec2(0.0, 0.3))) * 5.0, 0.0, 1.0)), a1 * 0.8);
    // sun in the upper left
    float sd = length(p - vec2(-0.5 * uSeite + 0.17, 0.33));
    c += vec3(1.0, 0.92, 0.65) * 0.75 * exp(-sd * 4.5);
    c = mix(c, vec3(1.0, 1.0, 0.85), 1.0 - smoothstep(0.06, 0.075, sd));
    // near clouds, big: white on top, grey-blue underneath
    vec2 q2 = vec2(p.x * 1.25 + uZeit * 0.07, p.y * 2.5) + 31.0;
    float w2 = fbm(q2);
    float a2 = smoothstep(0.53, 0.58, w2);
    c = mix(c, mix(vec3(0.60, 0.72, 0.90), vec3(1.0), clamp(0.5 + (w2 - grob(q2 + vec2(0.0, 0.3))) * 6.0, 0.0, 1.0)), a2);
    // the person with sunlight on the rim
    float m = person(uv);
    vec3 ich = bild(uv).rgb * 1.04 + 0.02;
    ich += vec3(1.0, 0.95, 0.8) * m * (1.0 - ring(uv, 0.014)) * 0.6;
    c = mix(c, ich, m);
    // a thin layer of cloud passes in front, low down
    if (uv.y < 0.36) {
        float w3 = fbm(vec2(p.x * 1.3 + uZeit * 0.13, p.y * 3.0) + 70.0);
        c = mix(c, vec3(1.0), smoothstep(0.30, 0.75, w3) * (1.0 - smoothstep(0.04, 0.36, uv.y)) * 0.9);
    }
    return vec4(c, 1.0);
}`
        },
        {
            id: 'comicwelt', n: 'Im Comic', bild: '🗯️', braucht: 'person',
            frag: DICK + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    // rays in two colours, turning slowly
    vec2 z = p - vec2(0.0, -0.04);
    float l = length(z);
    float w = atan(z.y, z.x) + uZeit * 0.12;
    float f = abs(fract(w / TAU * 12.0) - 0.5);
    float aa = 0.012 / (l + 0.03);
    float st = smoothstep(0.25 - aa, 0.25 + aa, f);
    vec3 c = mix(vec3(1.0, 0.87, 0.10), vec3(0.93, 0.16, 0.30), st);
    vec3 dunkler = mix(vec3(1.0, 0.60, 0.05), vec3(0.62, 0.05, 0.22), st);
    // halftone dots that grow towards the edge
    vec2 q = dreh(0.5) * p * 26.0;
    float gr = 0.10 + 0.36 * smoothstep(0.12, 0.7, l);
    c = mix(c, dunkler, 1.0 - smoothstep(gr - 0.08, gr, length(fract(q) - 0.5)));
    // sticker outline: black line, white band, black line
    float m = person(uv);
    float a1 = max(m, dick(uv, 0.008)), a2 = max(a1, dick(uv, 0.024)), a3 = max(a2, dick(uv, 0.034));
    c = mix(c, vec3(0.0), smoothstep(0.35, 0.65, a3));
    c = mix(c, vec3(1.0), smoothstep(0.35, 0.65, a2));
    c = mix(c, vec3(0.0), smoothstep(0.35, 0.65, a1));
    // the person a little flatter and stronger in colour, like printed
    vec3 ich = bild(uv).rgb;
    vec3 h = rgb2hsv(ich);
    h.y = min(1.0, h.y * 1.4);
    h.z = mix(h.z, floor(h.z * 5.0 + 0.5) / 5.0, 0.7);
    c = mix(c, hsv2rgb(h), smoothstep(0.5, 0.9, m));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'geist', n: 'Geist', bild: '👻', braucht: 'person', halt: true,
            frag: RING + WEICH + `
vec4 effekt(vec2 uv){
    // the ghost wobbles and hovers
    vec2 w = uv + vec2(0.007 * sin(uv.y * 16.0 + uZeit * 2.0), 0.010 * sin(uZeit * 1.1));
    float m = person(w);
    vec3 hinten = weich(w, 0.045);                            // the room as it was at the start / at the last tap
    vec3 raum = bild(uv).rgb * vec3(0.72, 0.78, 0.95);
    vec3 ich = bild(w).rgb;
    vec3 blau = vec3(0.62, 0.84, 1.0) * (0.50 + 0.80 * hell(ich));
    vec3 gei = mix(ich, blau, 0.75);
    float da = 0.22 + 0.38 * smoothstep(0.0, 0.5, uv.y);     // fades out towards the bottom
    vec3 c = mix(raum, mix(hinten * vec3(0.72, 0.78, 0.95), gei, da), m);
    float r1 = ring(w, 0.016), r2 = ring(w, 0.04);
    c += vec3(0.45, 0.75, 1.0) * (m * (1.0 - r1) * 0.9 + (1.0 - m) * (r1 * 0.6 + r2 * 0.5)) * (0.4 + 0.6 * smoothstep(0.0, 0.4, uv.y));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'sternenschatten', n: 'Sternen-Schatten', bild: '🌃', braucht: 'person',
            frag: RING + STERNE + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float m = person(uv);
    vec3 c = bild(uv).rgb * 0.62;
    // the galaxy inside the person
    if (m > 0.004) {
        vec2 q = p + vec2(uZeit * 0.025, uZeit * 0.010);
        float n = fbm(q * 2.6);
        float n2 = fbm(q * 4.2 + 40.0 + n * 1.5);
        vec3 g = mix(vec3(0.02, 0.0, 0.10), vec3(0.50, 0.10, 0.70), smoothstep(0.3, 0.8, n));
        g = mix(g, vec3(0.10, 0.60, 1.0), smoothstep(0.45, 0.85, n2) * 0.75);
        g += vec3(1.0, 0.55, 0.75) * pow(n * n2 * 2.4, 3.0) * 0.6;
        for (int i = 0; i < 3; i++) {
            float fi = float(i);
            g += sterne(p + vec2(uZeit * (0.015 + 0.012 * fi), fi * 0.37), 16.0 + fi * 16.0, 0.72) * (1.2 - 0.25 * fi);
        }
        c = mix(c, g, m);
    }
    // bright outline, inside and outside of the edge
    float r1 = ring(uv, 0.012);
    float rand = m * (1.0 - r1) + (1.0 - m) * r1;
    c += vec3(0.75, 0.90, 1.0) * rand * 1.5;
    return vec4(c, 1.0);
}`
        },
        {
            id: 'leuchtrand', n: 'Leucht-Rand', bild: '🔆', braucht: 'person',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float m = person(uv);
    // the mask blurred widely: three rings of eight samples
    // (every pixel turns its rings by another angle: no copies of the outline, fine grain instead)
    float a = 0.0;
    float k = fract(52.9829189 * fract(dot(floor(uv * uGroesse), vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < 8; i++) {
        float w = (float(i) + k) * 0.7854;
        vec2 d = vec2(cos(w) / uSeite, sin(w));
        vec2 d2 = vec2(cos(w + 0.3927) / uSeite, sin(w + 0.3927));
        a += 0.42 * person(uv + d * (0.020 + 0.016 * k)) + 0.33 * person(uv + d2 * (0.050 + 0.024 * k)) + 0.25 * person(uv + d * (0.085 + 0.03 * k));
    }
    a *= 0.125;
    float aura = smoothstep(0.0, 0.45, a) * (1.0 - m);
    float ton = atan(p.y + 0.1, p.x) / TAU + a * 0.9 - uZeit * 0.18;
    vec3 bunt = hsv2rgb(vec3(fract(ton), 0.85, 1.0));
    vec3 c = bild(uv).rgb * (0.30 + 0.25 * aura);
    c += bunt * aura * (0.85 + 0.5 * a);
    c += vec3(1.0) * smoothstep(0.38, 0.5, a) * (1.0 - m) * 0.6;       // white-hot right at the edge
    vec3 ich = bild(uv).rgb + bunt * (1.0 - smoothstep(0.6, 0.9, a)) * 0.25;
    return vec4(mix(c, ich, m), 1.0);
}`
        },
        {
            id: 'nurichfarbe', n: 'Nur ich in Farbe', bild: '🙋', braucht: 'person',
            frag: RING + `
vec4 effekt(vec2 uv){
    float m = person(uv);
    m = mix(m, ring(uv, 0.006), 0.5);                        // softer edge
    vec3 c = bild(uv).rgb;
    vec3 sw = vec3(smoothstep(0.12, 0.88, hell(c))) * 0.92;
    vec3 h = rgb2hsv(c);
    h.y = min(1.0, h.y * 1.4);
    vec3 bunt = (hsv2rgb(h) - 0.5) * 1.08 + 0.5;
    return vec4(mix(sw, bunt, m), 1.0);
}`
        },
        {
            id: 'doppelgaenger', n: 'Doppelgänger', bild: '👯', braucht: 'person',
            frag: `
// a copy of the person: shifted by dx, k times as large, standing on the bottom edge; hops after a tap
vec4 kopie(vec2 uv, float dx, float k, float spaeter){
    float hupf = 0.09 * sin(PI * clamp((uTippZeit - spaeter) / 0.5, 0.0, 1.0));
    vec2 q = vec2((uv.x - 0.5 - dx) / k + 0.5, (uv.y - hupf) / k);
    float innen = step(0.0, q.x) * step(q.x, 1.0) * step(q.y, 1.0);
    return vec4(bild(q).rgb, person(q) * innen);
}
vec4 effekt(vec2 uv){
    float m = person(uv);
    vec3 c = bild(uv).rgb;
    vec4 l = kopie(uv, -0.29, 0.82, 0.0), r = kopie(uv, 0.29, 0.82, 0.18);
    // a soft shadow of each copy on the wall, then the copies, the real person stays in front
    float schatten = max(kopie(uv + vec2(0.012, 0.01), -0.29, 0.82, 0.0).a, kopie(uv + vec2(0.012, 0.01), 0.29, 0.82, 0.18).a);
    vec3 h = c * (1.0 - 0.3 * schatten);
    h = mix(h, l.rgb * 0.94, l.a);
    h = mix(h, r.rgb * 0.94, r.a);
    return vec4(mix(h, c, m), 1.0);
}`
        },
        {
            id: 'arktis', n: 'In der Arktis', bild: '🐧', braucht: 'person',
            frag: PUNKTE + `
float berg(float x, float cx, float b, float h){   // jagged outline of one iceberg
    return h * max(1.0 - abs(x - cx) / b, 0.0) * (0.7 + 0.6 * rauschen(vec2(x * 16.0, cx * 7.0)));
}
float berge(float x){
    float s = berg(x, -0.36 * uSeite, 0.20, 0.20);
    s = max(s, berg(x, 0.33 * uSeite, 0.26, 0.27));
    s = max(s, berg(x, 0.02, 0.13, 0.11));
    return s;
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float hor = 0.40;
    float b = berge(p.x);
    vec3 eis = mix(vec3(0.92, 0.98, 1.0), vec3(0.28, 0.56, 0.88), zufall(vec2(floor(p.x * 9.0 + abs(uv.y - hor) * 13.0), 2.0)));
    vec3 c;
    if (uv.y > hor) {
        // pale sky, darker at the top, with a green aurora band
        c = mix(vec3(0.84, 0.92, 0.96), vec3(0.14, 0.27, 0.48), smoothstep(hor, 1.0, uv.y));
        float y0 = 0.85 + 0.05 * sin(p.x * 3.0 + uZeit * 0.3) + 0.02 * sin(p.x * 8.0 - uZeit * 0.2);
        float k = (uv.y - y0) / 0.06;
        float nl = exp(-k * k) * (0.45 + 0.55 * rauschen(vec2(p.x * 9.0 + uZeit * 0.15, uZeit * 0.2)));
        nl += 0.4 * exp(-k * k * 0.10) * step(k, 0.0) * rauschen(vec2(p.x * 22.0, uZeit * 0.25));
        c += vec3(0.05, 0.75, 0.30) * nl * 0.8;
        c = mix(c, eis, 1.0 - smoothstep(b - 0.004, b + 0.004, uv.y - hor));
    } else {
        float d = hor - uv.y;
        float z = 0.25 / (d + 0.012);
        vec2 g = vec2(p.x * z + uZeit * 0.04, z) * 2.2;
        c = mix(vec3(0.20, 0.42, 0.56), vec3(0.01, 0.10, 0.24), smoothstep(0.0, 0.25, d));
        // the icebergs mirrored in the water
        c = mix(c, eis * 0.55, (1.0 - smoothstep(b * 0.8 - 0.01, b * 0.8, d + 0.006 * sin(uv.y * 160.0 + uZeit * 1.5))) * 0.55);
        // ice floes: white with a blue edge
        float n = 0.7 * rauschen(g) + 0.3 * rauschen(g * 2.6 + 5.0);
        float sch = smoothstep(0.02, 0.07, d);
        c = mix(c, vec3(0.45, 0.75, 0.92), smoothstep(0.53, 0.55, n) * sch);
        c = mix(c, vec3(0.94, 0.97, 1.0) * (0.9 + 0.1 * rauschen(g * 7.0)), smoothstep(0.57, 0.59, n) * sch);
    }
    float m = person(uv);
    vec3 ich = bild(uv).rgb * vec3(0.84, 0.95, 1.10) + vec3(0.02, 0.03, 0.05);
    c = mix(c, ich, m);
    // snow in front
    c = mix(c, vec3(1.0), clamp(punkte(p, 16.0, -1.6, 0.20) * 0.8 + punkte(p + 3.1, 9.0, -1.1, 0.16), 0.0, 1.0));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'disco', n: 'In der Disco', bild: '🕺', braucht: 'person',
            frag: RING + `
vec3 farbe(float k){ return hsv2rgb(vec3(fract(k), 0.85, 1.0)); }
vec3 kachel(float a){ return mix(vec3(0.05, 0.03, 0.10), farbe(a * 5.0), step(0.42, a)); }
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float hor = 0.36;
    float takt = floor(uZeit), ueb = smoothstep(0.7, 1.0, fract(uZeit));   // a new colour about once a second
    vec3 jetzt = mix(farbe(takt * 0.37), farbe((takt + 1.0) * 0.37), ueb);
    vec3 c;
    if (uv.y < hor) {
        // dance floor: tiles light up
        float d = hor - uv.y;
        float z = 0.22 / (d + 0.012);
        vec2 g = vec2(p.x * z, z) * 3.2;
        vec2 id = floor(g), f = abs(fract(g) - 0.5);
        c = mix(kachel(zufall(id + takt * 7.3)), kachel(zufall(id + (takt + 1.0) * 7.3)), ueb);
        c *= 0.55 + 0.45 * (1.0 - smoothstep(0.1, 0.5, max(f.x, f.y)));     // brighter in the middle of a tile
        c *= 1.0 - smoothstep(0.44, 0.48, max(f.x, f.y));                   // dark joints
        c *= smoothstep(0.0, 0.07, d) * (0.55 + 1.3 * d);
    } else {
        c = mix(vec3(0.10, 0.03, 0.16), vec3(0.02, 0.01, 0.06), smoothstep(hor, 1.0, uv.y));
    }
    // spotlight cones from above, swinging slowly
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 v = p - vec2((fi - 1.5) * 0.3 * uSeite, 0.56);
        float w = atan(v.x, -v.y) - 0.55 * sin(uZeit * 0.45 + fi * 1.7);
        float kegel = (1.0 - smoothstep(0.05, 0.17, abs(w))) * (1.0 - smoothstep(0.15, 1.15, length(v)));
        c += mix(farbe(fi * 0.27 + takt * 0.37), farbe(fi * 0.27 + (takt + 1.0) * 0.37), ueb) * kegel * 0.55;
    }
    // mirror ball
    vec2 k = (p - vec2(0.0, 0.40)) / 0.075;
    float kr = length(k);
    if (kr < 1.0) {
        vec2 fl = vec2(atan(k.x, sqrt(1.0 - kr * kr)) * 4.5 + uZeit * 0.3, asin(clamp(k.y, -1.0, 1.0)) * 4.5);
        float bl = zufall(floor(fl));
        vec2 ff = abs(fract(fl) - 0.5);
        vec3 kugel = vec3(0.35 + 0.65 * bl) * (1.0 - 0.6 * kr * kr) * (1.0 - smoothstep(0.38, 0.48, max(ff.x, ff.y)) * 0.6);
        kugel = mix(kugel, jetzt, 0.35 * step(0.7, bl));
        c = mix(c, kugel, 1.0 - smoothstep(0.93, 1.0, kr));
    }
    c = mix(c, vec3(0.5), (1.0 - smoothstep(0.003, 0.006, abs(p.x))) * step(0.47, p.y));
    // the person: a little darker, the changing colour on the rim
    float m = person(uv);
    vec3 ich = bild(uv).rgb * 0.82;
    ich = mix(ich, ich * (0.6 + jetzt * 0.8), 0.45);
    ich += jetzt * m * (1.0 - ring(uv, 0.02)) * 1.3;
    c = mix(c, ich, m);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'riesenstadt', n: 'Riese in der Stadt', bild: '🏙️', braucht: 'person',
            frag: RING + `
// one row of small houses: xyz colour, w cover
vec4 reihe(vec2 p, float y, float fi){
    float n = 15.0 - 3.5 * fi;                              // houses per picture height: the far row is finer
    float x = p.x * n + fi * 13.7 + 100.0;
    float id = floor(x), f = fract(x);
    float z = zufall(vec2(id, fi));
    float art = zufall(vec2(id, fi + 3.0));
    float h = 0.07 + (0.24 - 0.06 * fi) * (0.25 + 0.75 * z * z);
    float dach = h;
    if (art > 0.62) { dach += max(0.42 - abs(f - 0.5), 0.0) * 0.9 / n; }           // pointed roof
    if (art < 0.16) { dach = max(dach, h + step(abs(f - 0.5), 0.035) * 0.9 / n); }  // mast
    float wand = step(0.08, f) * step(f, 0.92) * step(y, dach);
    vec3 c = mix(vec3(0.50, 0.27, 0.45), vec3(0.09, 0.05, 0.16), fi * 0.5);
    // windows: three in a row, warm light, some dark, a few switch slowly
    vec2 fe = vec2((f - 0.08) / 0.84 * 3.0, y * n * 3.4);
    vec2 fz = floor(fe), ff = abs(fract(fe) - 0.5);
    float zz = zufall(fz + vec2(id * 3.0, fi * 9.0));
    float an = step(0.45, fract(zz + 0.5 * step(0.8, zz) * floor(uZeit * 0.4 + zz * 20.0)));
    float fenster = step(ff.x, 0.28) * step(ff.y, 0.30) * step(y, h - 0.25 / n) * step(0.3 / (n * 3.4), y);
    c = mix(c, mix(vec3(1.0, 0.86, 0.40), vec3(1.0, 0.70, 0.45), fi * 0.3), fenster * an);
    return vec4(c, wand);
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    // sunset
    vec3 c = mix(vec3(1.0, 0.66, 0.24), vec3(0.96, 0.40, 0.44), smoothstep(0.10, 0.50, uv.y));
    c = mix(c, vec3(0.28, 0.20, 0.55), smoothstep(0.45, 1.0, uv.y));
    float sd = length(p - vec2(-0.27 * uSeite, -0.20));
    c += vec3(1.0, 0.75, 0.3) * 0.6 * exp(-sd * 4.0);
    c = mix(c, vec3(1.0, 0.97, 0.75), 1.0 - smoothstep(0.085, 0.095, sd));
    // small clouds at shoulder height
    float w = fbm(vec2(p.x * 3.2 + uZeit * 0.035, uv.y * 11.0));
    float band = smoothstep(0.36, 0.46, uv.y) * (1.0 - smoothstep(0.56, 0.68, uv.y));
    float wa = smoothstep(0.56, 0.66, w) * band;
    c = mix(c, mix(vec3(0.70, 0.42, 0.62), vec3(1.0, 0.88, 0.80), smoothstep(0.58, 0.8, w)), wa * 0.9);
    // three rows of houses, far to near
    for (int i = 0; i < 3; i++) {
        float fi = float(i);
        vec4 r = reihe(p, uv.y - 0.03 + 0.03 * fi, fi);
        c = mix(c, mix(r.rgb, c, 0.22 - 0.1 * fi), r.a);
    }
    c = mix(c, vec3(0.05, 0.03, 0.10), 1.0 - smoothstep(0.03, 0.035, uv.y));
    // the giant, with warm evening light on the rim
    float m = person(uv);
    vec3 ich = bild(uv).rgb * vec3(1.05, 0.95, 0.90);
    ich += vec3(1.0, 0.6, 0.25) * m * (1.0 - ring(uv, 0.014)) * 0.7;
    return vec4(mix(c, ich, m), 1.0);
}`
        },
        {
            id: 'glasmensch', n: 'Glas-Mensch', bild: '🥂', braucht: 'person', halt: true,
            frag: WEICH + `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float m = person(uv);
    vec3 live = bild(uv).rgb;
    // slope of the blurred mask: points into the person, long near the edge
    vec2 g = vec2(0.0);
    for (int i = 0; i < 8; i++) {
        float w = float(i) * 0.7854;
        vec2 d = vec2(cos(w), sin(w));
        vec2 e = vec2(d.x / uSeite, d.y);
        g += d * (person(uv + e * 0.022) + person(uv + e * 0.055));
    }
    g *= 0.125;
    float steil = clamp(length(g), 0.0, 1.0);
    float lum = hell(live);
    // what is behind the person (frozen picture), bent by the glass and a little frosted
    vec2 w2 = uv + vec2(g.x / uSeite, g.y) * 0.09 + 0.006 * vec2(sin(p.y * 26.0 + uZeit * 0.7), cos(p.x * 22.0 - uZeit * 0.5));
    vec3 h = weich(w2, 0.04);
    vec3 glas = mix(h, vec3(0.72, 0.92, 1.0), 0.28) + (lum - 0.5) * 0.22;    // plus a faint relief of the real person
    float oben = dot(g / max(length(g), 0.001), vec2(-0.6, 0.8));          // -1 = this edge looks to the upper left
    glas += vec3(0.9, 1.0, 1.0) * steil * (0.30 + 0.9 * pow(max(-oben, 0.0), 3.0));
    glas *= 1.0 - 0.55 * steil * max(oben, 0.0);
    // a few highlights that wander slowly
    float gl = pow(max(sin((p.x * 0.8 + p.y) * 7.0 - uZeit * 0.6), 0.0), 30.0);
    glas += vec3(1.0) * gl * 0.5;
    return vec4(mix(live, glas, m), 1.0);
}`
        }
    ]);
})();
