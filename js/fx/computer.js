/* KameraKID - effects of group "computer" (Kloetzchen und Computer). */
(function () {
    'use strict';

    // ordered dithering (Bayer 4 x 4) without bit operations; result 0 .. 0.94
    var BAYER = `
float bayer2(vec2 a){ a = mod(floor(a), 2.0); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
`;
    // nearest colour of a palette: call nah() once per palette colour
    var NAH = `
void nah(vec3 p, vec3 c, inout float d, inout vec3 b){ vec3 e = c - p; float q = dot(e, e); if (q < d) { d = q; b = p; } }
`;
    function zwei(n) { return (n < 10 ? '0' : '') + n; }

    window.KK.fx.reg('computer', [
        {
            // rows follow the size of the picture: letters of about 16 px full screen, at least 24 rows in a tile
            id: 'buchstaben', n: 'Buchstaben-Bild', bild: '🔤',
            extraGroesse: [512, 64],
            extra: function (c, w, h) {
                var z = ' .:-+*oaeSXKB#MW', i;
                c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
                c.fillStyle = '#fff'; c.font = 'bold 46px Consolas,Menlo,monospace';
                c.textAlign = 'center'; c.textBaseline = 'middle';
                for (i = 0; i < 16; i++) { c.fillText(z.charAt(i), i * 32 + 16, 34); }
            },
            frag: `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 16.0), 24.0, 60.0);
    vec2 raster = vec2(floor(zeilen * uSeite / 0.58 + 0.5), zeilen);
    vec2 zelle = floor(uv * raster), in_ = fract(uv * raster);
    vec3 c = bild((zelle + 0.5) / raster).rgb;
    float l = hell(c);
    float i = floor(clamp(1.0 - l * 0.95, 0.0, 0.999) * 16.0);       // dark areas get dense signs, light areas thin ones
    float z = texture2D(uExtra, vec2((i + in_.x) / 16.0, in_.y)).r;
    c = mix(vec3(l), c, 1.3);
    vec3 grund = c * 0.92 + 0.06;                                    // light paper tinted by the picture: the person stays visible
    return vec4(mix(grund, c * 0.28, z), 1.0);                       // signs in a dark shade of the same colour
}`
        },
        {
            id: 'pixel', n: 'Pixel', bild: '👾',
            frag: `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 12.0), 30.0, 42.0);
    vec2 sc = vec2(uSeite, 1.0) * zeilen;
    vec2 zelle = floor(uv * sc);
    vec3 c = bild((zelle + 0.5) / sc).rgb;
    c = mix(vec3(hell(c)), c, 1.25);
    c = floor(clamp(c, 0.0, 1.0) * 7.0 + 0.5) / 7.0;
    return vec4(c, 1.0);
}`
        },
        {
            id: 'noppensteine', n: 'Noppensteine', bild: '🧱',
            frag: NAH + `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 22.0), 15.0, 32.0);
    vec2 sc = vec2(uSeite, 1.0) * zeilen;
    vec2 g = uv * sc;
    vec2 zelle = floor(g), f = fract(g);
    vec3 c = bild((zelle + 0.5) / sc).rgb;
    c = clamp(mix(vec3(hell(c)), c, 1.3), 0.0, 1.0);
    float d = 9.0; vec3 b = vec3(0.0);
    nah(vec3(0.80, 0.09, 0.10), c, d, b);     // red
    nah(vec3(0.05, 0.34, 0.78), c, d, b);     // blue
    nah(vec3(0.99, 0.80, 0.08), c, d, b);     // yellow
    nah(vec3(0.10, 0.58, 0.24), c, d, b);     // green
    nah(vec3(0.98, 0.50, 0.08), c, d, b);     // orange
    nah(vec3(0.95, 0.95, 0.93), c, d, b);     // white
    nah(vec3(0.08, 0.08, 0.10), c, d, b);     // black
    nah(vec3(0.64, 0.66, 0.67), c, d, b);     // light grey
    nah(vec3(0.36, 0.38, 0.40), c, d, b);     // dark grey
    nah(vec3(0.42, 0.24, 0.12), c, d, b);     // brown
    nah(vec3(0.88, 0.76, 0.56), c, d, b);     // sand
    nah(vec3(0.72, 0.52, 0.34), c, d, b);     // nougat
    nah(vec3(0.50, 0.76, 0.93), c, d, b);     // light blue
    nah(vec3(0.95, 0.56, 0.72), c, d, b);     // pink
    nah(vec3(0.66, 0.80, 0.15), c, d, b);     // lime
    nah(vec3(0.50, 0.22, 0.62), c, d, b);     // purple
    vec2 q = f - 0.5;
    float r = length(q);
    float px = zeilen / uGroesse.y;
    float rand = 0.07;
    float licht = 0.0;
    licht += 0.26 * (1.0 - smoothstep(0.0, rand, 1.0 - f.y));      // light from the top left
    licht += 0.16 * (1.0 - smoothstep(0.0, rand, f.x));
    licht -= 0.30 * (1.0 - smoothstep(0.0, rand, f.y));
    licht -= 0.22 * (1.0 - smoothstep(0.0, rand, 1.0 - f.x));
    float R = 0.30;
    float noppe = 1.0 - smoothstep(R - px, R + px, r);
    float schatten = 1.0 - smoothstep(R - 0.02, R + 0.07, length(q - vec2(0.075, -0.075)));
    licht -= 0.30 * schatten * (1.0 - noppe);
    vec2 n = q / max(r, 0.001);
    float ring = smoothstep(R - 0.11, R, r) * noppe;
    licht += noppe * 0.07 + ring * 0.34 * dot(n, vec2(-0.707, 0.707));
    vec3 col = b * (1.0 + licht) + max(licht, 0.0) * 0.22;
    return vec4(col, 1.0);
}`
        },
        {
            /* Cubes on a field of diamonds (width W, height W/2). All cubes that can cover a pixel stand on the
               diamonds its vertical line runs through; they are tested from the front (bottom) to the back and
               the first hit wins. At most 10 reads. */
            id: 'blockwelt', n: 'Blockwelt', bild: '📦',
            frag: `
vec4 effekt(vec2 uv){
    float zahl = clamp(floor(uGroesse.y / 36.0), 7.0, 16.0);
    float W = 1.0 / zahl;
    float e = 1.4 / uGroesse.y;
    vec2 S = vec2(uSeite, 1.0);
    vec2 p = uv * S;
    float ys = p.y - 1.55 * W;                                  // lowest point a cube that covers p can stand on
    float u0 = p.x / W + 2.0 * ys / W, v0 = 2.0 * ys / W - p.x / W;
    vec2 t0 = floor(vec2(u0, v0));
    float uErst = step(fract(v0), fract(u0));                   // which of the two lattice lines is crossed first
    vec3 col = vec3(0.03, 0.03, 0.05);
    for (int m = 0; m < 10; m++) {
        float a = floor((float(m) + 1.0) * 0.5), b = floor(float(m) * 0.5);
        vec2 t = t0 + mix(vec2(b, a), vec2(a, b), uErst);
        vec2 c = vec2((t.x - t.y) * 0.5 * W, (t.x + t.y + 1.0) * 0.25 * W);     // middle of the diamond
        vec3 f = bild(c / S).rgb;
        float weg = length(c - uTipp * S);
        float wq = (weg - min(uTippZeit, 9.0) * 0.7) / 0.10;
        float welle = exp(-wq * wq) * exp(-uTippZeit * 1.1);
        float h = W * (0.10 + 0.15 * floor(hell(f) * 4.99) + 0.55 * welle);
        vec2 dd = p - c;
        float ax = abs(dd.x);
        float s = dd.y + 0.25 * W - 0.5 * ax;                   // height above the lower edge of the cube
        if (ax > 0.5 * W || s < 0.0 || s > h + 0.5 * W - ax) { continue; }
        if (s <= h) {                                           // left or right face
            float r = min(min(s, h - s), min(ax, 0.5 * W - ax));
            col = f * (dd.x < 0.0 ? 0.80 : 0.52) * (0.66 + 0.34 * smoothstep(0.0, e, r));
        } else {                                                // top face
            float r = 0.7 * min(s - h, h + 0.5 * W - ax - s);
            col = (f * 1.06 + 0.04) * (0.80 + 0.20 * smoothstep(0.0, e, r));
        }
        break;
    }
    return vec4(col, 1.0);
}`
        },
        {
            id: 'zeichenregen', n: 'Zeichenregen', bild: '🔢',
            extraGroesse: [512, 256],
            extra: function (c, w, h) {
                var z = '0123456789+-=*<>:/#%?![]{}^~|$&@', i;
                c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
                c.fillStyle = '#fff'; c.font = 'bold 50px Consolas,Menlo,monospace';
                c.textAlign = 'center'; c.textBaseline = 'middle';
                for (i = 0; i < 32; i++) { c.fillText(z.charAt(i), (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 35); }
            },
            frag: `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 17.0), 22.0, 52.0);
    vec2 raster = vec2(floor(zeilen * uSeite / 0.66 + 0.5), zeilen);
    vec2 g = uv * raster;
    vec2 zelle = floor(g), f = fract(g);
    float sp = zelle.x;
    float tempo = 0.22 + 0.34 * zufall(vec2(sp, 3.0));            // screen heights per second
    float laenge = 0.30 + 0.55 * zufall(vec2(sp, 7.0));           // length of the tail
    float oben = 1.0 - (zelle.y + 0.5) / zeilen;                  // 0 = top row
    float w = fract((uZeit * tempo + zufall(vec2(sp, 11.0)) * 7.0 - oben) / 1.4) * 1.4;
    float schweif = max(0.0, 1.0 - w / laenge);
    float kopf = step(w * zeilen, 1.0);
    float takt = 0.25 + 1.6 * step(0.8, zufall(zelle + 5.0));
    float n = floor(zufall(zelle + floor(uZeit * takt + zufall(zelle) * 9.0) * 17.0) * 31.99);
    vec2 t = vec2(mod(n, 8.0), floor(n / 8.0));
    vec2 ff = clamp((f - 0.5) * 1.08 + 0.5, 0.02, 0.98);
    float z = texture2D(uExtra, vec2((t.x + ff.x) / 8.0, 1.0 - (t.y + 1.0 - ff.y) / 4.0)).r;
    float l = pow(smoothstep(0.08, 0.95, hell(bild((zelle + 0.5) / raster).rgb)), 1.6);
    float lp = pow(smoothstep(0.08, 0.95, hell(bild(uv).rgb)), 1.6);     // the picture itself glows faintly behind the signs
    float h = (0.14 + 1.25 * l) * (0.16 + 1.4 * schweif * (0.4 + 0.6 * schweif));
    vec3 col = vec3(0.0, 0.03, 0.01) + vec3(0.01, 0.24, 0.07) * lp;
    col += vec3(0.15, 1.0, 0.36) * z * h;
    col += vec3(0.80, 1.0, 0.85) * z * kopf * (0.5 + 0.6 * l);
    return vec4(col, 1.0);
}`
        },
        {
            id: 'taschenspiel', n: 'Taschenspiel', bild: '🎮',
            frag: BAYER + `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 5.5), 54.0, 100.0);
    vec2 sc = vec2(uSeite, 1.0) * zeilen;
    vec2 g = uv * sc;
    vec2 zelle = floor(g), f = fract(g);
    float l = hell(bild((zelle + 0.5) / sc).rgb);
    l = pow(smoothstep(0.04, 0.98, l), 1.6);
    float stufe = clamp(floor(l * 3.0 + bayer4(zelle) + 0.03), 0.0, 3.0);
    vec3 col = vec3(0.09, 0.19, 0.08);
    if (stufe > 0.5) { col = vec3(0.22, 0.38, 0.16); }
    if (stufe > 1.5) { col = vec3(0.50, 0.63, 0.20); }
    if (stufe > 2.5) { col = vec3(0.74, 0.83, 0.38); }
    float zp = uGroesse.y / zeilen;                                 // size of one game pixel on the screen
    float stark = clamp((zp - 2.5) / 4.0, 0.0, 1.0) * 0.30;
    float rand = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    col = mix(col, vec3(0.62, 0.72, 0.33), stark * (1.0 - smoothstep(0.0, 0.16, rand)));
    return vec4(col, 1.0);
}`
        },
        {
            id: 'sechzehnfarben', n: '16 Farben', bild: '💾',
            frag: BAYER + NAH + `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 4.0), 60.0, 140.0);
    vec2 sc = vec2(uSeite * 0.5, 1.0) * zeilen;                     // pixels twice as wide as high
    vec2 zelle = floor(uv * sc);
    vec3 c = bild((zelle + 0.5) / sc).rgb;
    c = mix(vec3(hell(c)), c, 1.2) + (bayer4(zelle) - 0.47) * 0.22;
    float d = 9.0; vec3 b = vec3(0.0);
    nah(vec3(0.00, 0.00, 0.00), c, d, b);
    nah(vec3(1.00, 1.00, 1.00), c, d, b);
    nah(vec3(0.62, 0.20, 0.18), c, d, b);
    nah(vec3(0.42, 0.76, 0.78), c, d, b);
    nah(vec3(0.63, 0.27, 0.66), c, d, b);
    nah(vec3(0.34, 0.66, 0.30), c, d, b);
    nah(vec3(0.22, 0.20, 0.62), c, d, b);
    nah(vec3(0.84, 0.86, 0.44), c, d, b);
    nah(vec3(0.66, 0.42, 0.18), c, d, b);
    nah(vec3(0.40, 0.29, 0.04), c, d, b);
    nah(vec3(0.82, 0.50, 0.46), c, d, b);
    nah(vec3(0.31, 0.31, 0.31), c, d, b);
    nah(vec3(0.50, 0.50, 0.50), c, d, b);
    nah(vec3(0.62, 0.90, 0.58), c, d, b);
    nah(vec3(0.48, 0.45, 0.86), c, d, b);
    nah(vec3(0.72, 0.72, 0.72), c, d, b);
    return vec4(b, 1.0);
}`
        },
        {
            id: 'roehrenfernseher', n: 'Röhrenfernseher', bild: '📺',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = uv * 2.0 - 1.0;
    vec2 q0 = p * (1.0 + 0.09 * p.yx * p.yx) * 1.02;               // curved glass
    vec2 ee = abs(q0) - 0.84;
    float schirm = 1.0 - smoothstep(-0.02, 0.0, length(max(ee, 0.0)) - 0.16);
    // a tap switches the set off and on: the picture opens from a line
    float an = uTippZeit < 0.6 ? smoothstep(0.0, 0.5, uTippZeit) : 1.0;
    vec2 q = vec2(q0.x, q0.y / max(an, 0.012));
    float drin = step(abs(q.y), 1.0);
    vec2 u = q * 0.5 + 0.5;
    vec2 o = 2.5 * PX;
    vec3 c = bild(u).rgb;
    vec3 gl = (bild(u + vec2(o.x, 0.0)).rgb + bild(u - vec2(o.x, 0.0)).rgb + bild(u + vec2(0.0, o.y)).rgb + bild(u - vec2(0.0, o.y)).rgb) * 0.25;
    c = mix(c, gl, 0.35) + max(gl - 0.55, 0.0) * 0.5;
    c = mix(vec3(hell(c)), c, 1.3) * vec3(0.96, 1.0, 1.08);
    float zl = clamp(floor(uGroesse.y / 3.0), 50.0, 200.0);
    c *= 0.58 + 0.62 * (0.5 + 0.5 * cos(u.y * zl * TAU));           // scan lines
    float sw = max(1.0, floor(uGroesse.y / 400.0 + 0.5));
    float st = mod(floor(uv.x * uGroesse.x / sw), 3.0);
    vec3 m = vec3(1.0 - min(st, 1.0), 1.0 - abs(st - 1.0), max(st - 1.0, 0.0));
    c *= 0.70 + 0.66 * m;                                            // red, green and blue stripes
    c *= 1.0 + 0.14 * smoothstep(0.82, 1.0, fract(uv.y + uZeit * 0.13));
    c *= 0.97 + 0.03 * sin(uZeit * 8.0);
    c *= 1.0 - 0.22 * dot(q0, q0);
    c = c * drin + (1.0 - an) * drin * 0.8;
    vec3 gehaeuse = vec3(0.085, 0.08, 0.075) * (0.55 + 0.6 * uv.y);
    return vec4(mix(gehaeuse, c, schirm), 1.0);
}`
        },
        {
            // a burst lasts one slot of 0.45 s; every third slot has one for sure, the others sometimes
            id: 'stoerung', n: 'Störung', bild: '⚡',
            frag: `
vec4 effekt(vec2 uv){
    float takt = floor(uZeit / 0.45);
    float sa = floor(uZufall * 64.0);
    float stoss = max(step(0.72, zufall(vec2(takt, 3.7 + sa))), step(1.5, mod(takt, 3.0)));
    float tip = step(uTippZeit, 1.0);
    float st = max(stoss * (0.45 + 0.55 * zufall(vec2(takt, 9.1 + sa))), tip * 1.7);
    float saat = mix(takt * 1.3, 31.0 + floor(uTippZeit / 0.34) * 7.0, tip) + sa;
    float bh = 6.0 + floor(zufall(vec2(saat, 1.0)) * 13.0);
    float zeile = floor(uv.y * bh);
    float schub = step(0.45, zufall(vec2(zeile, saat))) * (zufall(vec2(saat, zeile + 0.5)) - 0.5) * 0.42 * st;
    float fz = floor(uv.y * 90.0);
    schub += step(0.93, zufall(vec2(fz, saat + 2.0))) * (zufall(vec2(saat, fz)) - 0.5) * 0.3 * st;
    float riss = 0.004 + 0.035 * st * (0.3 + zufall(vec2(saat, 4.0)));
    float x = uv.x + schub;
    vec2 u = vec2(x - floor(x), uv.y);
    vec3 c = vec3(bild(u + vec2(riss, 0.0)).r, bild(u).g, bild(u - vec2(riss, 0.0)).b);
    vec2 bl = floor(uv * vec2(uSeite, 1.0) * 7.0);
    if (zufall(bl + saat * 3.1) < 0.17 * st) {                      // broken squares
        float art = zufall(bl + saat);
        if (art < 0.35) { c = c.gbr; }
        else if (art < 0.7) { c = floor(c * 2.0 + 0.5) / 2.0 * vec3(1.0, 0.25, 0.9) + vec3(0.0, 0.2, 0.1); }
        else { c = bild(fract(u + vec2(0.31, 0.17))).brg; }
    }
    c += step(0.975, zufall(vec2(fz, saat + 9.0))) * st * 0.5;
    float zl = clamp(floor(uGroesse.y / 4.0), 36.0, 180.0);
    c *= 0.93 + 0.07 * sin(uv.y * zl * TAU);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'videokassette', n: 'Videokassette', bild: '📼',
            frag: `
vec4 effekt(vec2 uv){
    float t = uZeit;
    float tip = 1.0 - smoothstep(0.0, 0.8, uTippZeit);
    float zh = max(1.0, floor(uGroesse.y / 240.0));
    float zl = floor(uv.y * uGroesse.y / zh);                       // picture line
    float zn = zl * zh * 240.0 / uGroesse.y;                        // the same, counted in 240 lines
    vec2 u = uv;
    u.x += (rauschen(vec2(zn * 0.30, t * 3.0)) - 0.5) * 0.006;
    float unten = 1.0 - smoothstep(0.0, 0.075, uv.y);               // restless lines at the bottom
    u.x += unten * ((rauschen(vec2(zn * 0.8, t * 9.0)) - 0.5) * 0.14 + 0.03);
    float by = fract(t * 0.10 + 0.22);                              // the tracking band crawls up
    float band = 1.0 - smoothstep(0.0, 0.045 + 0.2 * tip, abs(uv.y - by));
    u.x += band * (rauschen(vec2(zn * 0.6, t * 11.0)) - 0.5) * 0.09;
    vec3 c0 = bild(u).rgb;
    float y = 0.6 * hell(c0) + 0.4 * hell(bild(u + vec2(0.004, 0.0)).rgb);
    vec3 ch = (bild(u - vec2(0.008, 0.0)).rgb + bild(u - vec2(0.018, 0.0)).rgb + bild(u - vec2(0.030, 0.0)).rgb) / 3.0;
    vec3 c = vec3(y) + (ch - hell(ch)) * 1.15;                      // colour runs to the side
    c = c * 0.80 + vec3(0.11, 0.10, 0.13);                          // washed out
    c.r += 0.03 * sin(uv.y * 9.0 + t);
    float zs = floor(t * 12.0);
    float streu = rauschen(vec2(uv.x * 70.0 + zs * 13.0, zn * 0.9 + zs * 7.0));
    c += band * smoothstep(0.45, 0.8, streu) * 0.75;
    c += unten * smoothstep(0.6, 0.9, streu) * 0.5;
    c += step(0.996, zufall(vec2(zn, zs))) * smoothstep(0.3, 0.7, streu) * 0.6;       // drop-outs
    c += (zufall(uv * uGroesse + zs) - 0.5) * 0.07;
    c *= 0.94 + 0.06 * sin(zn * PI);
    return vec4(c, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, x = 26 * s, y = 36 * s, i, sek = Math.floor(d.t);
                var txt = '0:' + zwei(Math.floor(sek / 60) % 60) + ':' + zwei(sek % 60);
                c.save();
                c.font = 'bold ' + Math.max(6, Math.round(27 * s)) + 'px Consolas,Menlo,monospace';
                c.textBaseline = 'middle';
                for (i = 0; i < 2; i++) {
                    var v = i ? 0 : 2 * s;
                    c.fillStyle = i ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.55)';
                    c.textAlign = 'left';
                    c.fillText('PLAY', x + v, y + v);
                    var b = c.measureText('PLAY').width + 9 * s;
                    c.beginPath();
                    c.moveTo(x + b + v, y - 10 * s + v); c.lineTo(x + b + 17 * s + v, y + v); c.lineTo(x + b + v, y + 10 * s + v);
                    c.closePath(); c.fill();
                    c.textAlign = 'right';
                    c.fillText(txt, d.w - x + v, d.h - y + v);
                }
                c.restore();
            }
        },
        {
            id: 'hologramm', n: 'Hologramm', bild: '💠',
            frag: `
vec4 effekt(vec2 uv){
    float t = uZeit;
    float tip = 1.0 - smoothstep(0.0, 0.6, uTippZeit);              // a tap disturbs the projection
    vec2 u = uv;
    float zb = floor(uv.y * 46.0);
    float slot = floor(t * 2.2);
    float wack = step(0.92 - 0.55 * tip, zufall(vec2(zb, slot)));
    u.x += wack * (zufall(vec2(slot, zb)) - 0.5) * (0.08 + 0.2 * tip);
    float l = hell(bild(u).rgb);
    float k = smoothstep(0.10, 0.60, kante(u));
    vec3 h = vec3(0.04, 0.42, 1.0) * (0.05 + 0.95 * l * l) + vec3(0.40, 0.95, 1.0) * k * 0.95;
    float zl = clamp(floor(uGroesse.y / 4.0), 36.0, 150.0);
    h *= 0.45 + 0.70 * (0.5 + 0.5 * sin((uv.y - t * 0.05) * zl * TAU));             // lines move up
    h += vec3(0.10, 0.55, 0.75) * smoothstep(0.88, 1.0, fract(uv.y - t * 0.22)) * 0.55;
    h *= 0.86 + 0.14 * sin(t * 5.0) * sin(t * 1.7);
    h *= 1.0 - 0.45 * tip;
    vec2 p = mitte(uv);
    float kegel = 1.0 - smoothstep(0.30, 0.95, length(p));
    return vec4(vec3(0.0, 0.012, 0.05) + h * (0.30 + 0.70 * kegel), 1.0);
}`
        },
        {
            id: 'roboterblick', n: 'Roboter-Blick', bild: '🎛️',
            frag: `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    float l = hell(c);
    float k = smoothstep(0.12, 0.60, kante(uv));
    vec3 col = mix(c, vec3(l), 0.6) * vec3(1.25, 0.40, 0.20);
    col += vec3(1.0, 0.74, 0.25) * k * 0.9;
    float zl = clamp(floor(uGroesse.y / 4.0), 36.0, 160.0);
    col *= 0.85 + 0.15 * sin(uv.y * zl * TAU);
    col += vec3(0.40, 0.10, 0.02) * smoothstep(0.93, 1.0, fract(uv.y + uZeit * 0.2));
    col *= 1.0 - 0.5 * smoothstep(0.30, 0.90, length(mitte(uv)));
    return vec4(col, 1.0);
}`,
            deko: function (c, d) {
                var s = d.h / 480, z = d.z, w = d.w, h = d.h, i, a, lw = Math.max(1, 2 * s);
                var gelb = 'rgba(255,196,70,0.95)', rot = 'rgba(255,60,40,0.95)';
                var ziel = 'rgba(200,255,255,0.97)';         // a locked target is light, so that it shows on the red picture
                var fest = d.tipp.zeit < 3.5, zx, zy;
                if (fest) { zx = d.tipp.x; zy = d.tipp.y; }
                else { zx = w * (0.5 + 0.32 * Math.sin(d.t * 0.7)); zy = h * (0.45 + 0.25 * Math.sin(d.t * 1.1 + 1)); }
                if (d.neu || z.x == null) { z.x = w / 2; z.y = h / 2; z.zt = -9; z.zahlen = []; }
                var f = Math.min(1, d.dt * (fest ? 10 : 3));
                z.x += (zx - z.x) * f; z.y += (zy - z.y) * f;
                var nah = fest ? Math.min(1, d.tipp.zeit / 0.45) : 0;          // 0 .. 1: closing in on the tap
                var r = (48 - 20 * nah) * s, dw = fest ? Math.PI / 4 : d.t * 0.9;
                c.save();
                c.lineWidth = lw; c.lineCap = 'butt';
                c.strokeStyle = fest ? ziel : gelb; c.fillStyle = fest ? ziel : gelb;
                for (i = 0; i < 4; i++) {
                    c.beginPath(); c.arc(z.x, z.y, r, dw + i * Math.PI / 2 + 0.3, dw + (i + 1) * Math.PI / 2 - 0.3); c.stroke();
                }
                c.beginPath();
                for (i = 0; i < 4; i++) {
                    a = i * Math.PI / 2;
                    c.moveTo(z.x + Math.cos(a) * r * 0.35, z.y + Math.sin(a) * r * 0.35);
                    c.lineTo(z.x + Math.cos(a) * r * 1.45, z.y + Math.sin(a) * r * 1.45);
                }
                c.stroke();
                c.fillRect(z.x - 2 * s, z.y - 2 * s, 4 * s, 4 * s);
                if (fest && nah >= 1) {                                         // locked: a frame around the target, blinking slowly
                    var q = 40 * s, e = 12 * s;
                    c.globalAlpha = (d.tipp.zeit * 2) % 1 < 0.65 ? 1 : 0.25;
                    c.lineWidth = lw * 1.5;
                    c.beginPath();
                    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (v) {
                        c.moveTo(z.x + v[0] * q, z.y + v[1] * (q - e)); c.lineTo(z.x + v[0] * q, z.y + v[1] * q); c.lineTo(z.x + v[0] * (q - e), z.y + v[1] * q);
                    });
                    c.stroke();
                    c.globalAlpha = 1; c.lineWidth = lw;
                }
                // thin lines from the target to the edges
                c.globalAlpha = 0.35;
                c.beginPath(); c.moveTo(0, z.y); c.lineTo(z.x - r * 1.7, z.y); c.moveTo(z.x + r * 1.7, z.y); c.lineTo(w, z.y);
                c.moveTo(z.x, 0); c.lineTo(z.x, z.y - r * 1.7); c.moveTo(z.x, z.y + r * 1.7); c.lineTo(z.x, h); c.stroke();
                c.globalAlpha = 1;
                // corner brackets
                var m = 14 * s, L = 46 * s;
                c.strokeStyle = gelb; c.fillStyle = gelb; c.lineWidth = lw * 1.5;
                c.beginPath();
                [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (v) {
                    var x = v[0] ? w - m : m, y = v[1] ? h - m : m, sx = v[0] ? -1 : 1, sy = v[1] ? -1 : 1;
                    c.moveTo(x + sx * L, y); c.lineTo(x, y); c.lineTo(x, y + sy * L);
                });
                c.stroke();
                // running numbers
                if (d.t - z.zt > 0.4 || d.t < z.zt) {
                    z.zt = d.t; z.zahlen = [];
                    for (i = 0; i < 5; i++) { z.zahlen.push(String(Math.floor(100000 + d.zufall() * 899999))); }
                }
                c.font = Math.max(4, Math.round(13 * s)) + 'px Consolas,Menlo,monospace';
                c.textAlign = 'left'; c.textBaseline = 'top';
                for (i = 0; i < z.zahlen.length; i++) { c.fillText(z.zahlen[i], m + 12 * s, m + (14 + i * 16) * s); }
                c.textAlign = 'right';
                c.fillText(zwei(Math.round(z.x / w * 99)) + ' ' + zwei(Math.round(z.y / h * 99)), w - m - 12 * s, m + 14 * s);
                // bar gauge
                var n = 12, voll = Math.round(6.5 + 4.5 * Math.sin(d.t * 1.3) + 1.2 * Math.sin(d.t * 4.1));
                for (i = 0; i < n; i++) {
                    c.globalAlpha = i < voll ? 0.95 : 0.25;
                    c.fillStyle = i >= 9 ? rot : gelb;
                    c.fillRect(m + (12 + i * 11) * s, h - m - 24 * s, 8 * s, 14 * s);
                }
                // scale on the right with a marker that follows the target
                c.globalAlpha = 0.8; c.fillStyle = gelb;
                for (i = 0; i <= 10; i++) { c.fillRect(w - m - (i % 5 ? 14 : 20) * s, h * (0.3 + 0.04 * i), (i % 5 ? 6 : 12) * s, lw); }
                var my = h * (0.3 + 0.4 * z.y / h);
                c.beginPath(); c.moveTo(w - m - 24 * s, my); c.lineTo(w - m - 34 * s, my - 6 * s); c.lineTo(w - m - 34 * s, my + 6 * s); c.closePath(); c.fill();
                c.restore();
            }
        },
        {
            /* Atlas of 8 colour families (columns) x 4 steps of brightness (rows, dark at the top). The brightness of
               each emoji is measured after drawing, because every system draws them differently. */
            id: 'emojibild', n: 'Emoji-Bild', bild: '😀',
            extraGroesse: [512, 256],
            extra: function (c, w, h) {
                var fam = [
                    ['🌑', '🐘', '🐑', '☁️'],        // grey
                    ['🐞', '🍒', '🍎', '❤️'],        // red
                    ['🌰', '🐻', '🍊', '🍑'],        // brown and orange
                    ['🌻', '🍋', '⭐', '🐥'],        // yellow
                    ['🌲', '🐢', '🐸', '🍏'],        // green
                    ['🐳', '💙', '🐟', '💧'],        // blue
                    ['🍆', '🍇', '💜', '🔮'],        // purple
                    ['🌷', '🎀', '🐷', '🌸']         // pink
                ];
                var z = 64, i, j;
                c.font = '44px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
                c.textAlign = 'center'; c.textBaseline = 'middle';
                // draws one emoji into the top left cell and measures it: brightness and the box it really fills
                function mass(e) {
                    var p, s = 0, n = 0, x, y, k, o = { e: e, h: -1, x: z / 2, y: z / 2, f: 1 };
                    var x0 = z, x1 = 0, y0 = z, y1 = 0;
                    c.clearRect(0, 0, z, z); c.fillText(e, z / 2, z / 2);
                    try { p = c.getImageData(0, 0, z, z).data; } catch (f) { return o; }
                    for (y = 0; y < z; y++) {
                        for (x = 0; x < z; x++) {
                            k = (y * z + x) * 4;
                            s += (0.3 * p[k] + 0.59 * p[k + 1] + 0.11 * p[k + 2]) * p[k + 3]; n += p[k + 3];
                            if (p[k + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
                        }
                    }
                    o.h = n ? s / n : 0;
                    if (x1 > x0 && y1 > y0) { o.x = (x0 + x1 + 1) / 2; o.y = (y0 + y1 + 1) / 2; o.f = Math.min(1.6, 58 / Math.max(x1 - x0 + 1, y1 - y0 + 1)); }
                    return o;
                }
                fam = fam.map(function (l) {
                    var m = l.map(mass);
                    if (m[0].h >= 0) { m.sort(function (a, b) { return a.h - b.h; }); }
                    return m;
                });
                c.clearRect(0, 0, w, h);
                for (i = 0; i < 8; i++) {
                    for (j = 0; j < 4; j++) {               // every emoji fills its cell, whatever the system makes of it
                        var o = fam[i][j];
                        c.save();
                        c.translate(i * z + z / 2, j * z + z / 2); c.scale(o.f, o.f);
                        c.fillText(o.e, z / 2 - o.x, z / 2 - o.y);
                        c.restore();
                    }
                }
            },
            frag: `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 20.0), 14.0, 40.0);
    vec2 sc = vec2(uSeite, 1.0) * zeilen;
    vec2 g = uv * sc;
    vec2 zelle = floor(g), f = fract(g);
    vec2 m = (zelle + 0.5) / sc;
    vec3 c = bild(m).rgb;
    vec3 hsv = rgb2hsv(c);
    float h = hsv.x, fam = 0.0;
    if (hsv.y > 0.21 && hsv.z > 0.14) {
        fam = h < 0.03 ? 1.0 : h < 0.115 ? 2.0 : h < 0.19 ? 3.0 : h < 0.46 ? 4.0 : h < 0.72 ? 5.0 : h < 0.84 ? 6.0 : h < 0.94 ? 7.0 : 1.0;
    }
    float stufe = floor(clamp(hell(c) * 4.3 - 0.15, 0.0, 3.99));
    // a tap sends a wave through the emoji: they grow for a moment
    float weg = length((m - uTipp) * vec2(uSeite, 1.0));
    float wq = (weg - min(uTippZeit, 9.0) * 0.8) / 0.10;
    float welle = exp(-wq * wq) * exp(-uTippZeit * 1.2);
    vec2 ff = (f - 0.5) / (1.0 + 0.5 * welle) + 0.5;
    vec4 e = vec4(0.0);
    if (ff.x > 0.0 && ff.x < 1.0 && ff.y > 0.0 && ff.y < 1.0) {
        float o = 0.28 * zeilen / uGroesse.y;
        vec2 t = vec2(fam + ff.x, stufe + 1.0 - ff.y);
        vec2 n = vec2(8.0, 4.0);
        vec2 lo = vec2(fam, stufe) + 0.02, hi = vec2(fam, stufe) + 0.98;
        for (int i = 0; i < 4; i++) {
            vec2 v = vec2(i == 0 || i == 2 ? -o : o, i < 2 ? -o : o);
            vec2 q = clamp(t + v, lo, hi) / n;
            vec4 s = texture2D(uExtra, vec2(q.x, 1.0 - q.y));
            e += vec4(s.rgb * s.a, s.a);
        }
        e *= 0.25;
    }
    vec3 grund = c * 0.80 + 0.08;
    return vec4(grund * (1.0 - e.a) + e.rgb, 1.0);
}`
        },
        {
            // a living net of triangles: the corners of a grid drift a little; 4 cells are tested per pixel
            id: 'dreiecke', n: 'Dreiecke', bild: '🔺',
            frag: `
vec2 dEcke(vec2 n){ return n + 0.24 * sin(uZeit * vec2(0.55, 0.43) + zufall2(n) * TAU); }
float dKr(vec2 a, vec2 b, vec2 p){ return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); }
float dDrin(vec2 p, vec2 a, vec2 b, vec2 c){ return min(dKr(a, b, p), min(dKr(b, c, p), dKr(c, a, p))); }
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 22.0), 14.0, 30.0);
    vec2 sc = vec2(uSeite, 1.0) * zeilen;
    vec2 g = uv * sc;
    vec2 z0 = floor(g);
    vec2 ri = step(0.5, fract(g)) * 2.0 - 1.0;
    vec2 mi = g;
    float ton = 0.5, da = 0.0;
    for (int j = 0; j < 2; j++) {
        for (int i = 0; i < 2; i++) {
            if (da > 0.5) { continue; }
            vec2 n = z0 + vec2(float(i), float(j)) * ri;
            vec2 a = dEcke(n), b = dEcke(n + vec2(1.0, 0.0)), c = dEcke(n + vec2(0.0, 1.0)), d = dEcke(n + vec2(1.0, 1.0));
            float dia = step(0.5, zufall(n + 3.3));
            vec2 p3 = dia > 0.5 ? d : c, q1 = dia > 0.5 ? a : b;
            if (dDrin(g, a, b, p3) >= 0.0) { mi = (a + b + p3) / 3.0; ton = zufall(n + 0.7); da = 1.0; }
            else if (dDrin(g, q1, d, c) >= 0.0) { mi = (q1 + d + c) / 3.0; ton = zufall(n + 5.1); da = 1.0; }
        }
    }
    vec3 col = bild(mi / sc).rgb;
    col = mix(vec3(hell(col)), col, 1.2) * (0.84 + 0.32 * ton);
    return vec4(col, 1.0);
}`
        },
        {
            id: 'ledwand', n: 'LED-Wand', bild: '📟',
            frag: `
vec4 effekt(vec2 uv){
    float zeilen = clamp(floor(uGroesse.y / 11.0), 22.0, 64.0);
    vec2 sc = vec2(uSeite, 1.0) * zeilen;
    vec2 g = uv * sc;
    vec2 zelle = floor(g), f = fract(g) - 0.5;
    vec3 c = bild((zelle + 0.5) / sc).rgb;
    c = clamp(mix(vec3(hell(c)), c, 1.6), 0.0, 1.0);
    c = c * c * 1.3;
    float r = length(f);
    float px = zeilen / uGroesse.y;
    float punkt = 1.0 - smoothstep(0.30 - px, 0.30 + px, r);
    vec3 col = vec3(0.045) * punkt;                                  // the lamp itself, switched off
    col += c * punkt * (1.25 - 1.3 * r);
    col += c * exp(-r * r * 11.0) * 0.55;                            // glow around the lamp
    vec2 o = vec2(1.0, 1.0) / sc;
    vec3 n = (bild(uv + vec2(o.x, 0.0)).rgb + bild(uv - vec2(o.x, 0.0)).rgb + bild(uv + vec2(0.0, o.y)).rgb + bild(uv - vec2(0.0, o.y)).rgb) * 0.25;
    col += n * n * 0.16;
    return vec4(col, 1.0);
}`
        },
        {
            // what the beam has passed stays as it was at that moment (history), and fades
            id: 'radar', n: 'Radar', bild: '📡', verlauf: true,
            frag: `
float rdSignal(vec2 u, float alt){
    vec2 e = vec2(0.006 / uSeite, 0.006);
    float a = hell(frueher(u, alt).rgb);
    float b = hell(frueher(u + vec2(e.x, 0.0), alt).rgb);
    float c = hell(frueher(u + vec2(0.0, e.y), alt).rgb);
    return smoothstep(0.03, 0.22, abs(b - a) + abs(c - a)) + 0.22 * smoothstep(0.55, 0.95, a);
}
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float r = length(p);
    float runde = 3.6;
    float strahl = -uZeit * TAU / runde + 2.0;                       // the beam turns clockwise
    float alter = fract((atan(p.y, p.x) - strahl) / TAU);            // 0 = just passed
    float sek = alter * runde;
    float glut = exp(-sek * 0.85);
    float sig = rdSignal(uv, min(sek, 1.9));
    float px = 1.0 / uGroesse.y;
    float ring = 1.0 - smoothstep(px, 2.5 * px, abs(fract(r / 0.125 + 0.5) - 0.5) * 0.125);
    float kreuz = 1.0 - smoothstep(px, 2.5 * px, min(abs(p.x), abs(p.y)));
    float licht = sig * (0.10 + 1.2 * glut);
    licht += (ring + kreuz) * (0.16 + 0.22 * glut);
    licht += exp(-alter * 90.0) * 0.9 + glut * 0.07;
    // a tap sends out a ring
    float ping = length((uv - uTipp) * vec2(uSeite, 1.0)) - min(uTippZeit, 9.0) * 0.45;
    licht += exp(-ping * ping * 2500.0) * exp(-uTippZeit * 1.5) * 0.9;
    licht *= 0.92 + 0.08 * zufall(floor(uv * uGroesse * 0.5) + floor(uZeit * 8.0));
    vec3 col = vec3(0.0, 0.045, 0.02) + vec3(0.22, 1.0, 0.42) * licht + vec3(0.6, 0.6, 0.5) * max(licht - 0.9, 0.0);
    col *= 1.0 - 0.45 * smoothstep(0.45, 0.95, r);
    return vec4(col, 1.0);
}`
        },
        {
            // ridge lines: up to 6 lines can reach a pixel; the lowest one is in front (18 reads)
            id: 'liniengebirge', n: 'Linien-Gebirge', bild: '🏔️',
            frag: `
vec4 effekt(vec2 uv){
    float n = clamp(floor(uGroesse.y / 8.0), 36.0, 72.0);
    float amp = 3.8 / n;
    float px = 1.0 / uGroesse.y;
    float hb = max(0.8 * px, 0.11 / n);
    float kmin = ceil((uv.y - hb - px - amp) * n - 0.5);
    float deck = 0.0, licht = 0.0;
    for (int i = 0; i < 6; i++) {
        float yk = (kmin + float(i) + 0.5) / n;
        if (yk > uv.y + hb + px) { break; }
        float l = 0.25 * hell(bild(vec2(uv.x - 0.007, yk)).rgb) + 0.5 * hell(bild(vec2(uv.x, yk)).rgb) + 0.25 * hell(bild(vec2(uv.x + 0.007, yk)).rgb);
        l = smoothstep(0.05, 0.95, l);
        float weg = length((vec2(uv.x, yk) - uTipp) * vec2(uSeite, 1.0));
        float wq = (weg - min(uTippZeit, 9.0) * 0.6) / 0.07;
        float welle = exp(-wq * wq) * exp(-uTippZeit * 1.3);
        float y = yk + amp * min(l + 0.6 * welle, 1.0);
        float unter = 1.0 - smoothstep(y + hb - px, y + hb + px, uv.y);
        float linie = unter * smoothstep(y - hb - px, y - hb + px, uv.y);
        licht += (1.0 - deck) * linie * (0.30 + 0.75 * l + welle);     // bright places draw brighter lines
        deck += (1.0 - deck) * unter;
    }
    return vec4(vec3(0.015, 0.015, 0.03) + vec3(0.97, 0.98, 1.0) * licht, 1.0);
}`
        },
        {
            id: 'laserscan', n: 'Laser-Scan', bild: '🔬',
            frag: `
vec4 effekt(vec2 uv){
    float t = mod(min(uZeit, uTippZeit), 4.6);
    float yl = 1.04 - t / 3.7 * 1.08;                                // the line runs down, then a short rest
    vec3 c = bild(uv).rgb;
    float l = hell(c);
    float k = smoothstep(0.08, 0.50, kante(uv));
    vec2 gp = uv * vec2(uSeite, 1.0) * 22.0;
    gp.y += l * 1.6;                                                 // the net bulges where the picture is bright
    float px = 22.0 / uGroesse.y;
    vec2 gd = abs(fract(gp + 0.5) - 0.5);
    float netz = 1.0 - smoothstep(px * 0.6, px * 1.8, min(gd.x, gd.y));
    vec3 draht = vec3(0.0, 0.03, 0.07) + vec3(0.0, 0.32, 0.42) * netz * (0.35 + 0.65 * l) + vec3(0.30, 1.0, 1.0) * k;
    vec3 col = mix(c, draht, smoothstep(yl - 0.003, yl + 0.003, uv.y));
    float d = abs(uv.y - yl);
    col += vec3(1.0, 0.25, 0.20) * exp(-d * 34.0) * 0.55;
    col += vec3(1.0, 0.85, 0.80) * exp(-d * d * 60000.0) * 1.2;
    return vec4(col, 1.0);
}`
        },
        {
            id: 'fensterstapel', n: 'Fenster-Stapel', bild: '🖥️',
            frag: `
vec3 fsKasten(vec2 q, vec2 gr, float d, vec3 f){                    // raised box: light at the top left, dark at the bottom right
    vec3 c = f;
    if (q.x < d || q.y > gr.y - d) { c = f * 1.28; }
    if (q.x > gr.x - d || q.y < d) { c = f * 0.45; }
    return c;
}
bool fsIn(vec2 q, vec2 gr){ return q.x >= 0.0 && q.y >= 0.0 && q.x <= gr.x && q.y <= gr.y; }
vec4 effekt(vec2 uv){
    vec2 S = vec2(uSeite, 1.0);
    vec2 P = uv * S;
    float px = 1.0 / uGroesse.y;
    float kt = max(0.0045, 1.2 * px);
    float leiste = 0.07;
    vec3 grau = vec3(0.76, 0.76, 0.74);
    vec3 col = vec3(0.0, 0.48, 0.47) * (0.9 + 0.2 * uv.y);
    if (P.y < leiste) {                                              // bar at the bottom with a button and a small box
        col = P.y > leiste - kt ? vec3(0.96) : grau;
        vec2 b = P - vec2(0.012, 0.011), bg = vec2(0.15, leiste - 0.026);
        if (fsIn(b, bg)) {
            col = fsKasten(b, bg, kt, grau);
            vec2 w = (b - vec2(0.012, 0.009)) / (bg.y - 0.018) - 0.5;
            if (length(w) < 0.5) { col = vec3(1.0, 0.55, 0.10); }   // a plain orange dot, no emblem
        }
        vec2 u2 = P - vec2(S.x - 0.012 - 0.12, 0.011);
        if (fsIn(u2, vec2(0.12, bg.y))) { col = fsKasten(vec2(0.12, bg.y) - u2, vec2(0.12, bg.y), kt, grau) * 0.97; }
    }
    float t = min(uZeit, uTippZeit);
    float kipp = mod(uTippZahl, 2.0);
    float treffer = -1.0;
    vec2 q = vec2(0.0), gr = vec2(0.0);
    for (int i = 0; i < 6; i++) {
        float k = 5.0 - float(i);                                    // 5 = the window in front
        float a = smoothstep(0.0, 0.25, t - k * 0.14);               // the windows open one after the other
        if (a < 0.04) { continue; }
        vec2 g0 = S * (0.50 + 0.028 * k);
        vec2 frei = S - g0 - vec2(0.03, 0.03 + leiste);
        float fx = k / 5.0;
        vec2 mi = vec2(0.015, 0.015 + leiste) + frei * vec2(mix(fx, 1.0 - fx, kipp), 1.0 - fx) + g0 * 0.5;
        vec2 gk = g0 * a;
        vec2 qk = P - (mi - gk * 0.5);
        if (fsIn(qk, gk)) { treffer = k; q = qk; gr = gk; break; }
    }
    if (treffer >= 0.0) {
        float r = 0.010, th = 0.054;
        col = fsKasten(q, gr, kt, grau);
        vec2 tq = q - vec2(r, gr.y - r - th), tg = vec2(gr.x - 2.0 * r, th);
        if (fsIn(tq, tg)) {                                          // title bar, a colour of its own for each window
            vec3 tf = hsv2rgb(vec3(fract(0.60 + treffer * 0.17), 0.80, 0.62));
            col = tf * (0.70 + 0.60 * tq.x / tg.x);
            vec2 sy = (tq - vec2(th * 0.22, th * 0.22)) / (th * 0.56);
            if (sy.x > 0.0 && sy.x < 1.0 && sy.y > 0.0 && sy.y < 1.0) { col = vec3(0.95); }
            float bs = th * 0.74;
            vec2 bq = tq - vec2(tg.x - bs - th * 0.13, th * 0.13);
            if (fsIn(bq, vec2(bs))) {                                // button with a cross
                col = fsKasten(bq, vec2(bs), kt * 0.8, grau);
                vec2 x = bq / bs - 0.5;
                if (min(abs(x.x - x.y), abs(x.x + x.y)) < 0.10 && max(abs(x.x), abs(x.y)) < 0.27) { col = vec3(0.05); }
            }
        }
        vec2 cq = q - vec2(r, r), cg = vec2(gr.x - 2.0 * r, gr.y - 2.0 * r - th - 0.006);
        if (cg.y > 0.0 && fsIn(cq, cg)) {
            col = bild(cq / cg).rgb;
            if (cq.x < kt || cq.y > cg.y - kt) { col *= 0.3; }
        }
    }
    return vec4(col, 1.0);
}`
        },
        {
            // 24 reads upward on fixed rows, so that a streak does not break
            id: 'pixelrutsch', n: 'Pixel-Rutsch', bild: '⏬',
            frag: `
vec4 effekt(vec2 uv){
    float sb = max(2.0, floor(uGroesse.y / 200.0));
    float spalte = floor(uv.x * uGroesse.x / sb);
    float xs = (spalte + 0.5) * sb / uGroesse.x;
    float zs = zufall(vec2(spalte, 5.0));
    float schw = 0.72 + 0.10 * sin(uZeit * 0.9) - 0.28 * exp(-uTippZeit * 1.5);
    vec3 c = bild(vec2(xs, uv.y)).rgb;
    float lc = hell(c);
    vec3 best = c;
    float bl = lc + 0.08, fd = 1.0;
    float schritt = 0.0125;
    float y0 = floor(uv.y / schritt) * schritt;
    for (int i = 1; i <= 24; i++) {
        float ys = y0 + float(i) * schritt;
        float d = ys - uv.y;
        vec3 s = bild(vec2(xs, ys)).rgb;
        float l = hell(s);
        float lang = (l - schw) * 1.1 * (0.45 + zs);
        if (ys < 1.0 && lang >= d && l > bl) { bl = l; best = s; fd = d / lang; }
    }
    vec3 col = mix(best, c, smoothstep(0.7, 1.0, fd) * 0.6);
    return vec4(col, 1.0);
}`
        }
    ]);
})();
