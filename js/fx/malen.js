/* KameraKID - effects of group "malen" (Malen und Zeichnen): the picture looks hand-made. */
(function () {
    'use strict';

    /* Helpers shared by the effects of this group; put in front of each frag (so shader error line numbers
       are shifted by the length of this block).
       quad(uv)      uv -> square coordinates: y 0..1, x 0..uSeite
       schritt(r)    a step of r picture heights as uv offset, at least one pixel
       raster(a, b)  pattern count per picture height: a on a menu tile, b on a large screen
       weich(uv, r)  5-tap soft colour
       kanteF(uv, r) Sobel over colour with radius r (picture heights), 9 reads; a black-white step gives about 4,
                     also finds borders between two colours of the same brightness (face in front of a bright wall)
       korn(q)       paper grain 0..1 */
    var H = `
vec2 quad(vec2 uv){ return uv * vec2(uSeite, 1.0); }
vec2 vonQuad(vec2 q){ return q / vec2(uSeite, 1.0); }
vec2 schritt(float r){ return max(vec2(r / uSeite, r), PX); }
float raster(float klein, float gross){ return mix(klein, gross, smoothstep(140.0, 900.0, uGroesse.y)); }
vec3 weich(vec2 uv, float r){
    vec2 e = schritt(r);
    return (bild(uv).rgb * 2.0 + bild(uv + vec2(e.x, 0.0)).rgb + bild(uv - vec2(e.x, 0.0)).rgb
        + bild(uv + vec2(0.0, e.y)).rgb + bild(uv - vec2(0.0, e.y)).rgb) / 6.0;
}
float kanteF(vec2 uv, float r){
    vec2 e = schritt(r);
    vec3 a = bild(uv + vec2(-e.x, e.y)).rgb, b = bild(uv + vec2(0.0, e.y)).rgb, c = bild(uv + vec2(e.x, e.y)).rgb;
    vec3 d = bild(uv + vec2(-e.x, 0.0)).rgb, f = bild(uv + vec2(e.x, 0.0)).rgb;
    vec3 g = bild(uv + vec2(-e.x, -e.y)).rgb, h = bild(uv + vec2(0.0, -e.y)).rgb, i = bild(uv + vec2(e.x, -e.y)).rgb;
    vec3 gx = (c + 2.0 * f + i) - (a + 2.0 * d + g), gy = (a + 2.0 * b + c) - (g + 2.0 * h + i);
    float m = hell(a + b + c + d + f + g + h + i) / 8.0;
    return sqrt(dot(gx, gx) + dot(gy, gy)) * 0.577 / (0.4 + m);     // relative to the brightness: dim rooms get lines, too
}
float korn(vec2 q){ float n = raster(150.0, 420.0); return rauschen(q * n) * 0.6 + rauschen(q * n * 0.43 + 7.0) * 0.4; }
`;

    window.KK.fx.reg('malen', [
        {
            // thick black outlines, few flat colours, dots in the darker parts
            id: 'comic', n: 'Comic', bild: '💥',
            frag: H + `
vec4 effekt(vec2 uv){
    vec3 c = weich(uv, 0.004);
    vec3 h = rgb2hsv(c);
    h.z = floor(h.z * 4.0 + 0.5) / 4.0;
    h.y = min(1.0, h.y * 1.5);
    c = hsv2rgb(h);
    float n = raster(52.0, 96.0);
    vec2 g = dreh(0.5) * quad(uv) * n;
    float aa = n / uGroesse.y;
    float r = 0.36 * (1.0 - h.z) + 0.02;
    c *= 1.0 - 0.28 * (1.0 - smoothstep(r - aa, r + aa, length(fract(g) - 0.5)));
    float k = smoothstep(0.25, 0.6, kanteF(uv, 0.0036));
    return vec4(mix(c, vec3(0.05), k), 1.0);
}`
        },
        {
            // grey pencil: grainy edge lines, shading strokes in one direction, a second one in the dark parts
            id: 'bleistift', n: 'Bleistift', bild: '✏️',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float l = hell(weich(uv, 0.004));
    float k = kanteF(uv, 0.0022);
    float ko = korn(q);
    vec3 papier = vec3(0.965, 0.955, 0.925) * (0.94 + 0.06 * ko);
    float nS = raster(95.0, 230.0);
    vec2 s1 = dreh(0.7) * q, s2 = dreh(-0.35) * q;
    float st1 = rauschen(s1 * vec2(8.0, nS)) * 0.7 + rauschen(s1 * vec2(17.0, nS * 0.5) + 5.0) * 0.3;
    float st2 = rauschen(s2 * vec2(8.0, nS) + 31.0);
    float du = clamp((0.88 - l) / 0.88, 0.0, 1.0);
    float g1 = smoothstep(st1 - 0.18, st1 + 0.18, du * 1.25);
    float g2 = smoothstep(st2 - 0.18, st2 + 0.18, du * 1.5 - 0.55);
    float g = 1.0 - (1.0 - 0.5 * g1) * (1.0 - 0.45 * g2);
    float lin = smoothstep(0.18, 0.6, k) * (0.75 + 0.25 * rauschen(q * nS));
    float t = clamp(max(lin * 0.9, g) * (0.65 + 0.6 * ko), 0.0, 1.0);
    return vec4(mix(papier, vec3(0.2, 0.2, 0.23), t), 1.0);
}`
        },
        {
            // chalk on a green board: broken white lines, pastel chalk filling in the bright parts, wiped smear
            id: 'kreidetafel', n: 'Kreide-Tafel', bild: '🏫',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec3 c = weich(uv, 0.004);
    float l = hell(c);
    float k = kanteF(uv, 0.003);
    vec3 tafel = vec3(0.06, 0.25, 0.18) * (0.75 + 0.5 * fbm(q * 3.0));
    float schmier = fbm(dreh(0.3) * q * vec2(2.0, 9.0) + 7.0);
    tafel += vec3(0.09, 0.10, 0.09) * smoothstep(0.45, 0.8, schmier);
    float ko = korn(q);
    float staub = rauschen(q * raster(60.0, 110.0));
    float griff = smoothstep(0.3, 0.62, ko * 0.85 + staub * 0.2);           // chalk only sticks to the grain of the board
    float lin = smoothstep(0.2, 0.6, k) * (0.45 + 0.55 * griff);
    // filling: the bright parts are rubbed in lightly with the side of the chalk
    vec2 s = dreh(-0.6) * q;
    float str = rauschen(s * vec2(5.0, raster(34.0, 70.0)));
    vec3 h = rgb2hsv(c);
    float wieviel = max(smoothstep(0.35, 0.95, l), 0.75 * smoothstep(0.3, 0.7, h.y) * smoothstep(0.2, 0.5, l));
    float fuell = wieviel * (0.05 + 0.36 * griff * smoothstep(0.3, 0.7, str));
    vec3 kreide = hsv2rgb(vec3(h.x, 0.6, 1.0));
    kreide = mix(vec3(0.96, 0.96, 0.92), kreide, smoothstep(0.15, 0.45, h.y));
    vec3 f = mix(tafel, kreide, fuell);
    f = mix(f, mix(kreide, vec3(0.97, 0.97, 0.94), 0.7), lin);
    return vec4(f, 1.0);
}`
        },
        {
            // oil paint: Kuwahara patches (4 x 5 reads), brush relief, canvas weave
            id: 'oelgemaelde', n: 'Ölgemälde', bild: '🖼️',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec2 e = schritt(0.0058);
    vec3 best = vec3(0.0);
    float bv = 1.0e9;
    for (int k = 0; k < 4; k++) {
        vec2 s = vec2((k == 1 || k == 3) ? -1.0 : 1.0, (k >= 2) ? -1.0 : 1.0) * e;
        vec3 c0 = bild(uv + s * vec2(0.35, 0.35)).rgb, c1 = bild(uv + s * vec2(1.65, 0.35)).rgb;
        vec3 c2 = bild(uv + s * vec2(0.35, 1.65)).rgb, c3 = bild(uv + s * vec2(1.65, 1.65)).rgb;
        vec3 c4 = bild(uv + s).rgb;
        vec3 m = (c0 + c1 + c2 + c3 + c4) / 5.0;
        float v = (dot(c0, c0) + dot(c1, c1) + dot(c2, c2) + dot(c3, c3) + dot(c4, c4)) / 5.0 - dot(m, m);
        if (v < bv) { bv = v; best = m; }
    }
    vec3 h = rgb2hsv(best);
    h.y = min(1.0, h.y * 1.3);
    h.z = smoothstep(-0.05, 1.05, h.z);
    vec3 c = hsv2rgb(h);
    // brush relief: strokes in two directions that take turns over the picture, fine bristles in them, lit from the top left
    float n = raster(30.0, 64.0);
    vec2 lo = vec2(-0.3, 0.3) / n;
    mat2 da = dreh(0.5), db = dreh(2.0);
    vec2 fa = vec2(n * 0.16, n), fb = vec2(n * 0.2, n * 0.9);
    float ra = rauschen(da * q * fa) - rauschen(da * (q + lo) * fa);
    float rb = rauschen(db * q * fb + 9.0) - rauschen(db * (q + lo) * fb + 9.0);
    float wahl = smoothstep(0.4, 0.6, rauschen(q * 2.3 + 4.0));
    float ba = rauschen(da * q * fa * vec2(0.6, 3.2) + 5.0) - 0.5, bb = rauschen(db * q * fb * vec2(0.6, 3.2) + 2.0) - 0.5;
    float relief = clamp(mix(ra, rb, wahl) * 4.0, -1.0, 1.0);
    c *= 1.0 + 0.14 * relief + 0.12 * mix(ba, bb, wahl);
    c += 0.04 * smoothstep(0.4, 0.9, relief);
    // canvas weave, only where a thread is wide enough to be seen
    float T = 150.0;
    float amp = smoothstep(2.5, 4.5, uGroesse.y / T);
    float w = sin(q.x * T * PI) * sin(q.y * T * PI);
    c *= 1.0 - 0.13 * amp * (0.5 - 0.5 * w);
    return vec4(c, 1.0);
}`
        },
        {
            // watercolour: wandering soft washes, pigment gathers at the borders, pale, unpainted paper rim
            id: 'wasserfarbe', n: 'Wasserfarbe', bild: '🎨',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec2 w = (vec2(fbm(q * 5.0), fbm(q * 5.0 + 31.0)) - 0.5) * 0.035;
    vec2 u2 = uv + vonQuad(w);
    vec2 e = schritt(0.011);
    vec3 c = bild(u2).rgb * 2.0;
    for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        float r = (mod(float(i), 2.0) < 0.5) ? 1.0 : 0.55;
        c += bild(u2 + vec2(cos(a), sin(a)) * e * r).rgb;
    }
    c /= 10.0;
    vec3 h = rgb2hsv(c);
    h.y = min(1.0, h.y * 1.25);
    h.z = mix(h.z, 1.0, 0.22);
    c = hsv2rgb(h);
    float k = smoothstep(0.08, 0.6, kanteF(u2, 0.005));
    float wolke = fbm(q * 9.0 + 3.0);
    c = mix(c, vec3(1.0), 0.20 + 0.22 * wolke);                  // thin, uneven wash
    c *= mix(vec3(1.0), c * 0.75 + 0.1, 0.75 * k);               // pigment at the borders of the areas
    float ko = korn(q);
    vec3 papier = vec3(0.985, 0.975, 0.945) * (0.94 + 0.06 * ko);
    c *= papier * (0.96 + 0.08 * ko);
    float rand = min(min(uv.x, 1.0 - uv.x) * uSeite, min(uv.y, 1.0 - uv.y)) + (fbm(q * 6.0 + 50.0) - 0.5) * 0.07;
    float m = smoothstep(0.022, 0.04, rand);
    c *= 1.0 - 0.18 * m * (1.0 - smoothstep(0.04, 0.07, rand));  // darker edge where the wash ends
    return vec4(mix(papier, c, m), 1.0);
}`
        },
        {
            // print seen very close: big cyan, magenta and yellow dots on white, three turned grids
            id: 'punktedruck', n: 'Punkte-Druck', bild: '🔵',
            frag: H + `
float tupfen(vec2 q, float n, float a, float tinte){
    vec2 p = dreh(a) * q * n + a * 3.7;
    float r = 0.74 * sqrt(clamp(tinte, 0.0, 1.0));
    float aa = n / uGroesse.y;
    return 1.0 - smoothstep(r - aa, r + aa, length(fract(p) - 0.5));
}
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float n = raster(27.0, 46.0);
    // the size of a dot follows the picture under every point of it, so fine things bite pieces out of the dots
    vec3 b = weich(uv, 0.0025);
    b = pow(clamp(mix(vec3(hell(b)), b, 1.25), 0.0, 1.0), vec3(0.7));      // brighter and louder, so that a dim room is not all black
    float cy = tupfen(q, n, 0.26, 1.0 - b.r);
    float ma = tupfen(q, n, 1.31, 1.0 - b.g);
    float ge = tupfen(q, n, 0.0, 1.0 - b.b);
    vec3 c = vec3(0.99, 0.985, 0.97) * (0.96 + 0.04 * korn(q));
    c *= mix(vec3(1.0), vec3(0.0, 0.66, 0.93), cy * 0.95);
    c *= mix(vec3(1.0), vec3(0.93, 0.05, 0.55), ma * 0.95);
    c *= mix(vec3(1.0), vec3(1.0, 0.92, 0.0), ge * 0.95);
    return vec4(c, 1.0);
}`
        },
        {
            // crossed hatching in ink: one more layer of lines for every step of darkness, thin outlines, cream paper
            id: 'schraffur', n: 'Schraffur', bild: '✒️',
            frag: H + `
float strichlage(vec2 p, float a, float breite, float aa){
    vec2 r = dreh(a) * p;
    float d = abs(fract(r.y) - 0.5);
    float luecke = smoothstep(0.10, 0.22, rauschen(vec2(r.x * 0.22, floor(r.y) * 7.3 + a * 5.0)));
    return (1.0 - smoothstep(breite - aa, breite + aa, d)) * luecke * step(0.001, breite);
}
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float l = hell(weich(uv, 0.004));
    float n = raster(40.0, 84.0);
    float aa = 0.75 * n / uGroesse.y;
    vec2 p = (q + (vec2(rauschen(q * 6.0), rauschen(q * 6.0 + 9.0)) - 0.5) * 0.02) * n;
    float t = 0.0;
    t = max(t, strichlage(p, 0.78, 0.17 * smoothstep(0.0, 0.14, 0.72 - l), aa));
    t = max(t, strichlage(p + 0.3, -0.78, 0.17 * smoothstep(0.0, 0.14, 0.52 - l), aa));
    t = max(t, strichlage(p + 0.6, 0.12, 0.17 * smoothstep(0.0, 0.14, 0.34 - l), aa));
    t = max(t, strichlage(p + 0.8, 1.45, 0.19 * smoothstep(0.0, 0.12, 0.18 - l), aa));
    t = max(t, smoothstep(0.22, 0.55, kanteF(uv, 0.0028)));
    float ko = korn(q);
    vec3 papier = vec3(0.97, 0.93, 0.82) * (0.95 + 0.05 * ko);
    return vec4(mix(papier, vec3(0.09, 0.09, 0.2), t * 0.95), 1.0);
}`
        },
        {
            // paper cut: everything darker than the middle brightness is one dark shape, lying on coloured paper
            // with a soft shadow. A tap changes the paper colour.
            // The middle brightness is measured at nine points and smoothed over time in the alpha of the output
            // (rueck), otherwise the whole shape would jump when something moves across one of the points.
            id: 'scherenschnitt', n: 'Scherenschnitt', bild: '✂️', rueck: true,
            frag: H + `
float form(vec2 uv, float r, float sw, float b){
    return 1.0 - smoothstep(sw - b, sw + b, hell(weich(uv, r)));
}
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float m = 0.0;
    for (int j = 0; j < 3; j++) {
        for (int i = 0; i < 3; i++) { m += hell(bild((vec2(float(i), float(j)) + 0.5) / 3.0).rgb); }
    }
    m /= 9.0;
    vec4 vor = texture2D(uVorher, uv);
    if (vor.a > 0.02) { m = mix(vor.a, m, 0.12); }
    float sw = clamp(m * 1.05, 0.25, 0.62);
    sw += 0.02 - 0.04 * smoothstep(0.2, 0.4, hell(vor.rgb));      // what was dark stays dark a little longer: no flicker from camera noise
    float f = form(uv, 0.005, sw, 0.012);
    float schatten = form(uv + vonQuad(vec2(-0.012, 0.016)), 0.012, sw, 0.05);
    float kantenlicht = clamp(f - form(uv + vonQuad(vec2(-0.004, 0.005)), 0.005, sw, 0.012), 0.0, 1.0);
    float ko = korn(q);
    float ton = fract(0.08 + uZufall + uTippZahl * 0.19);
    vec3 papier = hsv2rgb(vec3(ton, 0.62, 0.98));
    papier *= 0.9 + 0.1 * ko + 0.06 * (fbm(q * 4.0) - 0.5);
    papier *= 1.0 - 0.25 * length(uv - 0.5);
    papier *= 1.0 - 0.45 * schatten;
    vec3 schwarz = vec3(0.07, 0.06, 0.11) * (0.8 + 0.4 * ko) + 0.2 * kantenlicht;
    return vec4(mix(papier, schwarz, f), m);
}`
        },
        {
            // colouring page: nothing but clean black lines on pure white. Edges of colour, looked at in two widths
            // that have to agree - camera noise does not, so it leaves no specks.
            id: 'malbuch', n: 'Malbuch', bild: '📖',
            frag: H + `
vec4 effekt(vec2 uv){
    float k = sqrt(kanteF(uv, 0.002) * kanteF(uv, 0.0044));
    float lin = smoothstep(0.20, 0.31, k);
    return vec4(vec3(1.0 - 0.95 * lin), 1.0);
}`
        },
        {
            // mosaic: small stones in slightly wavy rows, every stone a bit different in size and shade, light grout
            id: 'mosaik', n: 'Mosaik', bild: '🔷',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float n = raster(30.0, 54.0);
    vec2 p = q * n + (vec2(fbm(q * 2.5), fbm(q * 2.5 + 5.0)) - 0.5) * 2.6;
    vec2 z = floor(p), f = fract(p);
    vec4 r = vec4(zufall(z), zufall(z + 7.3), zufall(z + 13.1), zufall(z + 29.7));
    vec2 lo = 0.05 + 0.10 * r.xy, hi = 0.95 - 0.10 * r.zw;
    vec2 mi = (lo + hi) * 0.5, hs = (hi - lo) * 0.5;
    vec2 d2 = abs(f - mi) - hs + 0.1;
    float d = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) - 0.1;
    float aa = n / uGroesse.y;
    float stein = 1.0 - smoothstep(-aa, aa, d);
    vec3 c = bild(uv + vonQuad((z + mi - p) / n)).rgb;
    vec3 h = rgb2hsv(c);
    h.y = min(1.0, h.y * 1.15);
    h.z *= 0.82 + 0.3 * zufall(z + 3.7);
    c = hsv2rgb(h);
    float rand = smoothstep(-0.25, 0.0, d);
    vec2 ri = normalize(f - mi + 0.0001);
    c *= 1.0 + 0.3 * rand * dot(ri, vec2(-0.7, 0.7));
    c += 0.12 * (1.0 - smoothstep(0.0, 0.2, length(f - mi - vec2(-0.15, 0.15) * (0.5 + r.x))));
    vec3 fuge = vec3(0.80, 0.77, 0.70) * (0.8 + 0.3 * korn(q));
    return vec4(mix(fuge, c, stein), 1.0);
}`
        },
        {
            // stained glass: irregular cells in the luminous colour of their middle, dark lead between them,
            // the light behind the window drifts slowly
            id: 'buntglas', n: 'Buntglas', bild: '💎',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float n = raster(21.0, 31.0);
    vec2 p = q * n, z = floor(p), f = fract(p);
    vec2 mg = vec2(0.0), mr = vec2(0.0);
    float md = 8.0;
    for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 r = g + 0.12 + 0.76 * zufall2(z + g) - f;
            float d = dot(r, r);
            if (d < md) { md = d; mr = r; mg = g; }
        }
    }
    float rand = 8.0;
    for (int j = -2; j <= 2; j++) {
        for (int i = -2; i <= 2; i++) {
            vec2 g = mg + vec2(float(i), float(j));
            vec2 r = g + 0.12 + 0.76 * zufall2(z + g) - f;
            vec2 dr = r - mr;
            if (dot(dr, dr) > 0.0001) { rand = min(rand, dot(0.5 * (mr + r), normalize(dr))); }
        }
    }
    vec3 c = bild(vonQuad((p + mr) / n)).rgb;
    vec3 h = rgb2hsv(c);
    h.y = min(1.0, h.y * 1.6 + 0.25 * smoothstep(0.08, 0.2, h.y));
    h.z = 0.3 + 0.8 * h.z;
    c = hsv2rgb(h);
    float zz = zufall(z + mg + 0.5);
    c *= 0.86 + 0.22 * zz + 0.3 * dot(mr, vec2(0.6, -0.8));              // every pane catches the light differently
    c *= 0.92 + 0.16 * rauschen(dreh(zz * 3.0) * q * vec2(14.0, 70.0));    // streaks in the glass
    c *= 1.0 + 0.14 * sin(uZeit * 0.9 + zz * TAU + q.x * 2.0);
    float br = 0.075, aa = n / uGroesse.y;
    c *= 0.72 + 0.28 * smoothstep(br, br + 0.3, rand);
    float blei = 1.0 - smoothstep(br - aa, br + aa, rand);
    vec3 bl = vec3(0.05, 0.05, 0.07) + 0.10 * (1.0 - smoothstep(0.0, br * 0.6, rand));
    return vec4(mix(c, bl, blei), 1.0);
}`
        },
        {
            // cross-stitch: one X of two threads per square, thread colours from the picture, fabric with holes
            id: 'stickbild', n: 'Stickbild', bild: '🧵',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float n = raster(33.0, 60.0);
    vec2 p = q * n, z = floor(p), f = fract(p) - 0.5;
    vec3 c = bild(vonQuad((z + 0.5) / n)).rgb;
    vec3 h = rgb2hsv(c);
    h.x = floor(h.x * 24.0 + 0.5) / 24.0;
    h.y = min(1.0, h.y * 1.35);
    h.z = floor(h.z * 6.0 + 0.5) / 6.0;
    c = hsv2rgb(h);
    float aa = n / uGroesse.y;
    vec3 stoff = vec3(0.93, 0.89, 0.80) * (0.93 + 0.07 * sin(p.x * TAU * 2.0) * sin(p.y * TAU * 2.0));
    float loch = 1.0 - smoothstep(0.07 - aa, 0.07 + aa, length(abs(f) - 0.5));
    stoff = mix(stoff, vec3(0.50, 0.45, 0.38), loch);
    float d1 = abs(f.x - f.y) * 0.7071, d2 = abs(f.x + f.y) * 0.7071;
    float b = 0.18;
    float ende = 1.0 - smoothstep(0.45 - aa, 0.45 + aa, max(abs(f.x), abs(f.y)));
    float t1 = (1.0 - smoothstep(b - aa, b + aa, d1)) * ende;
    float t2 = (1.0 - smoothstep(b - aa, b + aa, d2)) * ende;
    float s1 = sqrt(max(0.0, 1.0 - d1 * d1 / (b * b))), s2 = sqrt(max(0.0, 1.0 - d2 * d2 / (b * b)));
    float fas1 = 0.92 + 0.08 * sin((f.x + f.y) * 40.0), fas2 = 0.92 + 0.08 * sin((f.x - f.y) * 40.0);
    vec3 f1 = c * (0.5 + 0.5 * s1) * fas1 + 0.03;
    vec3 f2 = c * (0.62 + 0.5 * s2) * fas2 + 0.06 * s2;
    vec3 col = mix(stoff, f1, t1);
    col *= 1.0 - 0.3 * (1.0 - smoothstep(b, b + 0.1, d2)) * t1 * (1.0 - t2);    // the upper thread shades the lower one
    col = mix(col, f2, t2);
    return vec4(col, 1.0);
}`
        },
        {
            // blueprint: white lines on blue, grid of small and large squares, ruler ticks, empty title block
            id: 'bauplan', n: 'Bauplan', bild: '📐',
            frag: H + `
float gitter(vec2 g, float px){
    vec2 d = abs(fract(g + 0.5) - 0.5);
    return 1.0 - smoothstep(px * 0.5, px * 1.5, min(d.x, d.y));
}
float rahmen(vec2 p, vec2 hs, float px){
    vec2 d = abs(p) - hs;
    float a = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    return 1.0 - smoothstep(px * 0.6, px * 1.8, abs(a));
}
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec3 c = bild(uv).rgb;
    float lin = smoothstep(0.22, 0.45, kanteF(uv, 0.0022));
    vec3 blau = vec3(0.04, 0.20, 0.56) * (0.85 + 0.3 * fbm(q * 3.0)) * (1.0 - 0.35 * length(uv - 0.5));
    blau += vec3(0.02, 0.06, 0.10) * hell(c);
    float n = 8.0, px = n / uGroesse.y;
    vec2 g = (q - vec2(uSeite * 0.5, 0.5)) * n;
    float klein = gitter(g * 5.0, px * 5.0) * smoothstep(3.0, 9.0, uGroesse.y / (n * 5.0));
    float gross = gitter(g, px * 1.4);
    vec3 col = blau + vec3(0.045, 0.07, 0.10) * klein + vec3(0.13, 0.18, 0.22) * gross;
    // ruler ticks along the bottom and the left edge
    vec2 t = fract(g * 5.0 + 0.5) - 0.5;
    vec2 t5 = fract(g + 0.5) - 0.5;
    float lang = 0.018 + 0.016 * (1.0 - step(px * 2.0, abs(t5.x)));
    float langY = 0.018 + 0.016 * (1.0 - step(px * 2.0, abs(t5.y)));
    float mass = (1.0 - smoothstep(px * 2.5, px * 5.0, abs(t.x))) * (1.0 - step(lang, uv.y));
    mass = max(mass, (1.0 - smoothstep(px * 2.5, px * 5.0, abs(t.y))) * (1.0 - step(langY, q.x)));
    mass *= smoothstep(3.0, 9.0, uGroesse.y / (n * 5.0));
    // title block bottom right
    vec2 e = q - vec2(uSeite - 0.21, 0.105);
    float feld = rahmen(e, vec2(0.15, 0.055), px / n);
    feld = max(feld, rahmen(e - vec2(0.09, 0.0), vec2(0.06, 0.055), px / n));
    feld = max(feld, (1.0 - smoothstep(px / n * 0.6, px / n * 1.8, abs(e.y))) * step(abs(e.x + 0.06), 0.09));
    float weiss = max(lin, max(mass, feld) * 0.8);
    return vec4(mix(col, vec3(0.90, 0.95, 1.0), weiss), 1.0);
}`
        },
        {
            // linocut print: carved lines that get thicker with darkness and bend where the brightness changes,
            // one ink on rough paper. A tap takes another ink.
            id: 'stempel', n: 'Stempel', bild: '💮',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float l = hell(weich(uv, 0.005));
    l = smoothstep(0.06, 0.94, l);
    float n = raster(24.0, 42.0);
    float ph = (q.y + 0.3 * q.x + (fbm(q * 2.2) - 0.5) * 0.09) * n + l * 1.6;
    float s = abs(fract(ph) - 0.5) * 2.0;
    float aa = 1.5 * n / uGroesse.y;
    float sw = l * 1.25 - 0.12;
    float t = smoothstep(sw - aa, sw + aa, s);
    t = max(t, smoothstep(0.3, 0.7, kanteF(uv, 0.003)));
    float ko = korn(q);
    t *= 1.0 - 0.75 * smoothstep(0.55, 0.8, ko * 0.6 + fbm(q * 14.0) * 0.5);      // places where the ink did not take
    float nr = mod(uTippZahl + floor(uZufall * 4.0), 4.0);
    vec3 tinte = vec3(0.70, 0.09, 0.10);
    if (nr > 0.5) { tinte = vec3(0.06, 0.17, 0.48); }
    if (nr > 1.5) { tinte = vec3(0.05, 0.34, 0.19); }
    if (nr > 2.5) { tinte = vec3(0.10, 0.09, 0.09); }
    vec3 papier = vec3(0.95, 0.91, 0.81) * (0.92 + 0.08 * ko) - 0.04 * smoothstep(0.55, 0.7, fbm(q * 30.0));
    return vec4(mix(papier, tinte * (0.85 + 0.3 * ko), t), 1.0);
}`
        },
        {
            // finger paint: big round glossy dabs lying over each other, loud colours. A tap dabs anew.
            id: 'fingerfarbe', n: 'Fingerfarbe', bild: '🖐️',
            frag: H + `
// the dab that lies on top at p: xy = its middle, z = distance from the middle (0..1), w = its random number
vec4 tupfer(vec2 p, float saat){
    vec2 z = floor(p);
    float best = -1.0, nah = 99.0;
    vec4 b = vec4(z + 0.5, 0.0, 0.0), nb = b;
    for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
            vec2 g = z + vec2(float(i), float(j));
            vec2 m = g + 0.5 + (zufall2(g + saat) - 0.5) * 0.45;
            float pr = zufall(g + saat + 5.0);
            vec2 dv = p - m;
            float r = (0.80 + 0.2 * zufall(g + saat + 11.0)) * (1.0 + 0.14 * sin(atan(dv.y, dv.x + 0.0001) * 3.0 + pr * 40.0));
            float d = length(dv) / r;
            if (d < 1.0 && pr > best) { best = pr; b = vec4(m, d, pr); }
            if (d < nah) { nah = d; nb = vec4(m, min(d, 1.0), pr); }
        }
    }
    return (best < 0.0) ? nb : b;
}
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float n = raster(19.0, 27.0), nk = n * 2.4;
    float saat = uTippZahl * 17.0;
    vec4 t = tupfer(q * n, saat);
    vec3 c = bild(vonQuad(t.xy / n)).rgb;
    float gr = n;
    // fingertip dabs for the small things: only where the picture is not the colour of the big dab underneath
    vec4 tk = tupfer(q * nk, saat + 50.0);
    vec3 ck = bild(vonQuad(tk.xy / nk)).rgb;
    vec4 tu = tupfer(tk.xy / nk * n, saat);
    vec3 du = ck - bild(vonQuad(tu.xy / n)).rgb;
    if (dot(du, du) > 0.05) { t = tk; c = ck; gr = nk; }
    vec3 h = rgb2hsv(c);
    h.x = floor(h.x * 12.0 + 0.5) / 12.0;
    float bunt = smoothstep(0.06, 0.2, h.y);
    h.y = mix(h.y, 1.0, 0.8 * bunt);
    h.z = floor(h.z * 3.0 + 0.6) / 3.0;
    h.z = mix(h.z, max(h.z, 0.75), bunt);
    c = hsv2rgb(h);
    vec2 o = (q * gr - t.xy) / 0.9;
    float hoehe = 1.0 - smoothstep(0.5, 1.0, t.z);                           // thick paint: flat on top, round at the rim
    c *= 0.70 + 0.30 * hoehe;
    float wi = t.w * 30.0;
    float rillen = sin(dot(o, vec2(cos(wi), sin(wi))) * 13.0 + t.w * 50.0);  // the finger leaves ridges
    c *= 1.0 + 0.07 * rillen;
    c += 0.26 * smoothstep(0.3, 1.0, rillen) * smoothstep(0.0, 0.7, dot(o, vec2(-0.6, 0.75))) * hoehe;   // wet shine
    return vec4(c, 1.0);
}`
        },
        {
            // scribble: two wobbly felt-pen outlines in changing colours that jump 2.5 times a second,
            // pale flat colouring that does not quite stay inside the lines
            id: 'kritzel', n: 'Kritzel', bild: '〰️',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float t = floor(uZeit * 2.5);
    vec2 w1 = (vec2(rauschen(q * 7.0 + t * 13.7), rauschen(q * 7.0 + 40.0 + t * 9.1)) - 0.5) * 0.022;
    vec2 w2 = (vec2(rauschen(q * 9.0 + 80.0 - t * 11.3), rauschen(q * 9.0 + 120.0 + t * 5.7)) - 0.5) * 0.034;
    float l1 = smoothstep(0.27, 0.45, kanteF(uv + vonQuad(w1), 0.0024));
    float l2 = smoothstep(0.27, 0.45, kanteF(uv + vonQuad(w2), 0.002));
    vec3 c = bild(uv + vonQuad(w2 * 0.6)).rgb;
    vec3 h = rgb2hsv(c);
    h.y = min(1.0, h.y * 1.4);
    h.z = floor(h.z * 4.0 + 0.5) / 4.0;
    c = mix(vec3(1.0), hsv2rgb(h), 0.42);
    float ton = rauschen(q * 1.6 + 3.0) * 1.6 + q.x * 0.25;
    vec3 stift1 = hsv2rgb(vec3(fract(ton), 0.9, 0.75));
    vec3 stift2 = hsv2rgb(vec3(fract(ton + 0.45), 0.85, 0.9));
    c = mix(c, stift2, l2 * 0.85);
    c = mix(c, stift1, l1);
    return vec4(c, 1.0);
}`
        },
        {
            // wax crayon: strong colour laid in rough strokes whose direction changes from patch to patch,
            // white paper shows through, outline in the darker crayon
            id: 'wachsmaler', n: 'Wachsmaler', bild: '🖍️',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec3 c = weich(uv, 0.004);
    float l = hell(c);
    vec3 h = rgb2hsv(c);
    h.y = min(1.0, h.y * 1.7 + 0.1 * smoothstep(0.1, 0.25, h.y));
    h.z = 0.3 + 0.7 * h.z;
    c = hsv2rgb(h);
    vec2 fl = floor(q * 2.6 + (vec2(rauschen(q * 5.0), rauschen(q * 5.0 + 17.0)) - 0.5) * 1.2);
    float a = 0.4 + 1.0 * zufall(fl);
    vec2 s = dreh(a) * q;
    float n = raster(48.0, 110.0);
    float strich = rauschen(s * vec2(4.0, n)) * 0.6 + rauschen(s * vec2(9.0, n * 2.3) + 3.0) * 0.4;
    float ko = korn(q);
    float druck = 0.12 * (1.0 - l) + 0.06 * h.y;
    float wachs = smoothstep(0.37, 0.52, strich + (ko - 0.5) * 0.35 + druck);
    wachs *= smoothstep(0.02, 0.2, (1.0 - l) + h.y);                    // white stays paper
    vec3 papier = vec3(0.99, 0.985, 0.97) * (0.95 + 0.05 * ko);
    vec3 col = mix(papier, c * (0.7 + 0.5 * strich), wachs * 0.95);
    float k = smoothstep(0.25, 0.6, kanteF(uv, 0.003)) * (0.55 + 0.45 * ko);
    col = mix(col, c * 0.3, k * 0.9);
    return vec4(col, 1.0);
}`
        },
        {
            // ink wash: four dilutions of black ink with dark wet edges, rice paper with fibres, red seal in the corner
            id: 'tusche', n: 'Tusche', bild: '🖋️',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec2 w = (vec2(fbm(q * 6.0), fbm(q * 6.0 + 21.0)) - 0.5) * 0.02;
    vec2 u2 = uv + vonQuad(w);
    float l = hell(weich(u2, 0.006));
    l = clamp((l - 0.05) / 0.93, 0.0, 1.0);
    float st = min(l * 4.0, 3.999);
    float stufe = floor(st), f = fract(st);
    float d0 = pow(clamp(1.0 - stufe / 3.0, 0.0, 1.0), 1.15) * 0.94;
    float d1 = pow(clamp(1.0 - (stufe + 1.0) / 3.0, 0.0, 1.0), 1.15) * 0.94;
    float nass = 0.17 * smoothstep(0.6, 0.96, f) * step(stufe, 2.5);       // ink gathers at the edge of a wash
    float dichte = mix(d0 + nass, d1, smoothstep(0.96, 1.0, f));
    dichte *= 0.86 + 0.28 * fbm(q * 26.0);
    float pinsel = smoothstep(0.3, 0.8, kanteF(u2, 0.0026));               // thin brush lines, drier in places
    dichte = max(dichte, pinsel * (0.45 + 0.5 * smoothstep(0.3, 0.6, fbm(q * 9.0 + 5.0))));
    float ko = korn(q);
    vec3 papier = vec3(0.95, 0.92, 0.83) * (0.95 + 0.05 * ko);
    float faser = rauschen(dreh(0.4) * q * vec2(7.0, raster(90.0, 240.0)));
    float faser2 = rauschen(dreh(-1.1) * q * vec2(9.0, raster(90.0, 240.0)) + 13.0);
    papier -= 0.05 * smoothstep(0.72, 0.9, faser) + 0.04 * smoothstep(0.75, 0.9, faser2);
    vec3 col = mix(papier, vec3(0.07, 0.06, 0.09), clamp(dichte, 0.0, 1.0));
    // seal: red rounded square with carved waves, bottom right
    vec2 e = q - vec2(uSeite - 0.115, 0.115);
    vec2 dd = abs(e) - 0.058 + 0.014;
    float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.014 + (ko - 0.5) * 0.006;
    float px = 1.0 / uGroesse.y;
    float siegel = 1.0 - smoothstep(-px, px, sd);
    float kerbe = 1.0 - smoothstep(0.004, 0.004 + 2.0 * px, abs(abs(sd + 0.016) - 0.0));          // carved frame
    float wy = e.y + 0.008 * sin(e.x * 90.0);
    float welle = (1.0 - smoothstep(0.0035, 0.0035 + 2.0 * px, abs(fract(wy * 40.0 + 0.5) - 0.5) / 40.0)) * step(sd, -0.026);
    siegel *= 1.0 - max(kerbe, welle) * 0.9;
    siegel *= 0.75 + 0.25 * smoothstep(0.25, 0.5, ko + 0.2);
    col = mix(col, vec3(0.80, 0.10, 0.08), siegel * 0.92);
    return vec4(col, 1.0);
}`
        },
        {
            // spray stencil on a brick wall: black for the dark parts, a few loud colours, white, bare wall
            // in between; black paint runs down in drips (they start again at a tap)
            id: 'graffiti', n: 'Graffiti', bild: '🚧',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    float R = raster(11.0, 15.0);
    vec2 b = q * vec2(R / 2.3, R);
    b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 bz = floor(b), bf = fract(b);
    float aa = R / uGroesse.y;
    float fd = min(min(bf.x, 1.0 - bf.x) * 2.3, min(bf.y, 1.0 - bf.y));
    float fuge = 1.0 - smoothstep(0.05, 0.08 + 2.0 * aa, fd);
    float ko = korn(q);
    float zb = zufall(bz);
    vec3 wand = vec3(0.60, 0.27, 0.19) * (0.72 + 0.5 * zb) * (0.85 + 0.3 * ko);
    wand = mix(wand, vec3(0.70, 0.67, 0.62) * (0.85 + 0.2 * ko), fuge);

    vec3 c = weich(uv, 0.005);
    float sp = ko - 0.5;
    float l = hell(c) + sp * 0.14;
    vec3 h = rgb2hsv(c);
    float dunkel = 1.0 - smoothstep(0.27, 0.36, l);
    float bunt = smoothstep(0.16, 0.30, h.y + sp * 0.1);
    float weiss = smoothstep(0.66, 0.78, l) * (1.0 - bunt);
    vec3 lack = hsv2rgb(vec3(floor(h.x * 10.0 + 0.5) / 10.0,
        mix(0.45, 0.92, smoothstep(0.5, 0.62, h.y + sp * 0.1)), mix(0.6, 1.0, smoothstep(0.42, 0.52, l))));
    lack = mix(vec3(0.96), lack, bunt);
    lack = mix(lack, vec3(0.05, 0.05, 0.07), dunkel);
    float deck = max(max(bunt, weiss), dunkel);
    float rand = min(min(uv.x, 1.0 - uv.x) * uSeite, min(uv.y, 1.0 - uv.y));
    deck *= smoothstep(0.0, 0.11, rand + (fbm(q * 5.0) - 0.5) * 0.09 + sp * 0.07);     // the spray thins out at the rim

    // drips: in some columns black paint runs down from the dark parts
    float ns = raster(40.0, 62.0);
    float xs = q.x * ns, xi = floor(xs), xf = fract(xs) - 0.5;
    float tt = min(uZeit, uTippZeit);
    float lang = step(0.5, zufall(vec2(xi, 3.0 + uTippZahl))) * (0.03 + 0.16 * zufall(vec2(xi, 9.0 + uTippZahl))) * (1.0 - exp(-tt * 0.45));
    float xm = (xi + 0.5) / ns / uSeite;
    float px = ns / uGroesse.y;
    float tropf = 0.0;
    float dy = 0.02;                                    // looked at on fixed heights, so that a drip is one piece
    float ver = zufall(vec2(xi, 21.0)) * dy;
    float y0 = (floor((uv.y - ver) / dy) + 1.0) * dy + ver;
    for (int i = 0; i < 10; i++) {
        float yy = y0 + float(i) * dy;
        float d = (yy - uv.y) / max(lang, 0.001);
        float da = (1.0 - smoothstep(0.24, 0.32, hell(bild(vec2(xm, yy)).rgb))) * step(d, 1.0);
        float br = 0.30 * sqrt(max(0.0, 1.0 - 0.75 * d));
        tropf = max(tropf, da * (1.0 - smoothstep(br - px, br + px, abs(xf))));
    }
    tropf *= step(0.002, lang);

    vec3 col = mix(wand, lack * (0.82 + 0.25 * zb) * (1.0 - 0.3 * fuge), deck * 0.95);
    col = mix(col, vec3(0.05, 0.05, 0.07) * (1.0 - 0.3 * fuge), tropf * 0.95);
    return vec4(col, 1.0);
}`
        },
        {
            // modelling clay: flat soft colours, every area a raised piece with rounded lit borders,
            // fingerprints pressed in here and there
            id: 'knete', n: 'Knete', bild: '🐌',
            frag: H + `
vec4 effekt(vec2 uv){
    vec2 q = quad(uv);
    vec3 c = weich(uv, 0.006);
    vec3 h = rgb2hsv(c);
    h.x = floor(h.x * 18.0 + 0.5) / 18.0;
    h.y = min(1.0, h.y * 1.25);
    h.z = floor(h.z * 5.0 + 0.5) / 5.0;
    c = hsv2rgb(h) * 0.86 + 0.09;
    vec2 o = vonQuad(vec2(-0.004, 0.004));
    float k1 = kanteF(uv + o, 0.006), k2 = kanteF(uv - o, 0.006);
    float rille = smoothstep(0.18, 1.0, (k1 + k2) * 0.5);
    float licht = clamp(k1 - k2, -1.0, 1.0) * smoothstep(0.15, 0.4, max(k1, k2));
    c *= 1.0 - 0.38 * rille;
    c += 0.30 * licht * (1.0 - 0.5 * rille);
    float abdruck = sin(fbm(q * 4.0 + 3.0) * raster(110.0, 270.0));
    float wo = smoothstep(0.45, 0.6, rauschen(q * 5.0 + 9.0));
    c *= 1.0 + 0.05 * abdruck * wo * smoothstep(120.0, 420.0, uGroesse.y);   // too fine to be drawn on a menu tile
    c *= 0.96 + 0.08 * fbm(q * 7.0);
    return vec4(c, 1.0);
}`
        }
    ]);
})();
