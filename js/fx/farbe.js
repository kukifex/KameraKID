/* KameraKID - effects of group "farbe" (Farben-Zauber): the shapes stay, the colours change.
   Hue work is done so that camera noise in grey areas (where the hue is random) never shows as confetti:
   either by rotating in RGB space or by weighting the hue with the saturation. */
(function () {
    'use strict';
    window.KK.fx.reg('farbe', [
        {
            id: 'negativ', n: 'Negativ', bild: '🔄',
            frag: `
vec4 effekt(vec2 uv){ return vec4(1.0 - bild(uv).rgb, 1.0); }`
        },
        {
            id: 'schwarzweiss', n: 'Schwarz-Weiß', bild: '🐼',
            frag: `
vec4 effekt(vec2 uv){
    float g = hell(bild(uv).rgb);
    g = smoothstep(0.1, 0.9, g);
    g = mix(g, g * g * (3.0 - 2.0 * g), 0.6);
    vec2 p = mitte(uv);
    float ecke = length(p) / length(vec2(uSeite, 1.0) * 0.5);
    float v = 1.0 - 0.8 * smoothstep(0.5, 1.05, ecke);
    float sc = max(1.0, floor(uGroesse.y / 400.0));
    float korn = zufall(floor(uv * uGroesse / sc) + mod(floor(uZeit * 12.0), 97.0) * 3.7) - 0.5;
    return vec4(vec3(g * v + korn * 0.05), 1.0);
}`
        },
        {
            id: 'alterfilm', n: 'Alter Film', bild: '🎞️',
            frag: `
vec4 effekt(vec2 uv){
    // the frame hops a little, now and then a bigger hop
    float takt = floor(uZeit * 8.0);
    float hop = (zufall(vec2(takt, 3.0)) - 0.5) * 0.008;
    hop += step(0.92, zufall(vec2(takt, 7.0))) * 0.025;
    vec2 q = uv + vec2((zufall(vec2(takt, 11.0)) - 0.5) * 0.004, hop);
    float g = hell(bild(q).rgb);
    g = smoothstep(0.04, 0.96, g);
    vec3 col = mix(vec3(0.17, 0.09, 0.03), vec3(1.0, 0.89, 0.66), g);
    // slow flicker of the lamp
    col *= 0.84 + 0.22 * rauschen(vec2(uZeit * 2.5, 4.0));
    // vertical scratches that stay a moment and wander slightly
    float breit = max(1.0, uGroesse.y / 360.0) / uGroesse.x;
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        float t2 = floor(uZeit * (1.1 + fi * 0.6) + fi * 3.3);
        float x = zufall(vec2(t2, fi * 5.0 + 1.0));
        x += 0.003 * sin(uv.y * 11.0 + fi * 2.0 + uZeit * 3.0);
        float da = step(0.3, zufall(vec2(t2, fi + 20.0)));
        float linie = da * (1.0 - smoothstep(breit * 0.4, breit * 1.2, abs(uv.x - x)));
        float hellL = step(1.5, fi);
        col = mix(col, mix(vec3(0.08, 0.04, 0.01), vec3(1.0, 0.95, 0.8), hellL), linie * 0.75);
    }
    // dust specks
    vec2 p = mitte(uv);
    float st = mod(floor(uZeit * 6.0), 251.0);
    vec2 z = p * 6.0, zi = floor(z), zf = fract(z);
    float r1 = zufall(zi + st * 13.7);
    vec2 pos = zufall2(zi + st * 3.1 + 5.0) * 0.6 + 0.2;
    float rad = 0.05 + 0.12 * zufall(zi + st + 9.0);
    float staub = step(0.91, r1) * (1.0 - smoothstep(rad * 0.5, rad, length((zf - pos) * vec2(1.0, 0.7))));
    col = mix(col, vec3(0.06, 0.03, 0.01), staub * 0.85);
    // film grain
    float sc = max(1.0, floor(uGroesse.y / 300.0));
    col += (zufall(floor(uv * uGroesse / sc) + st * 5.3) - 0.5) * 0.09;
    // rounded dark corners
    vec2 hb = vec2(uSeite, 1.0) * 0.5;
    float rr = 0.16 * min(uSeite, 1.0);
    float d = length(max(abs(p) - (hb - rr), 0.0)) - rr;
    col *= 1.0 - smoothstep(-0.11 * min(uSeite, 1.0), 0.005, d);
    return vec4(col, 1.0);
}`
        },
        {
            id: 'waermebild', n: 'Wärmebild', bild: '🌡️',
            frag: `
vec3 waerme(float t){
    t = clamp(t, 0.0, 1.0);
    vec3 c = mix(vec3(0.0, 0.0, 0.06), vec3(0.05, 0.12, 0.8), smoothstep(0.0, 0.17, t));
    c = mix(c, vec3(0.55, 0.05, 0.78), smoothstep(0.17, 0.34, t));
    c = mix(c, vec3(0.95, 0.08, 0.18), smoothstep(0.34, 0.52, t));
    c = mix(c, vec3(1.0, 0.55, 0.0), smoothstep(0.52, 0.68, t));
    c = mix(c, vec3(1.0, 0.95, 0.2), smoothstep(0.68, 0.85, t));
    c = mix(c, vec3(1.0), smoothstep(0.85, 1.0, t));
    return c;
}
vec4 effekt(vec2 uv){
    // a thermal camera is blurry: 13 reads spread evenly over a disc
    vec2 e = vec2(1.0 / uSeite, 1.0) * 0.017;
    vec3 c = bild(uv).rgb;
    for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float a = fi * 2.39996;
        c += bild(uv + vec2(cos(a), sin(a)) * e * sqrt((fi + 0.5) / 12.0)).rgb;
    }
    c /= 13.0;
    // warm colours (skin) count as hotter than cold ones
    float t = hell(c) * 0.72 + (c.r - c.b) * 0.6 + 0.04;
    vec3 col = waerme(t);
    vec2 p = mitte(uv);
    float m = min(uSeite, 1.0);
    // colour scale at the right edge
    float xr = uSeite * 0.5;
    vec2 b = vec2(p.x - (xr - 0.065 * m), p.y);
    vec2 hb = vec2(0.02 * m, 0.3);
    vec2 db = abs(b) - hb;
    float aussen = max(db.x, db.y);
    float rand = 0.006 * m;
    if (aussen < rand) {
        col = aussen < 0.0 ? waerme((b.y + hb.y) / (2.0 * hb.y)) : vec3(1.0);
    }
    // small cross in the middle, like the measuring point
    vec2 k = abs(p);
    float dick = 0.004 * m;
    float kreuz = step(k.x, dick) * step(0.02 * m, k.y) * step(k.y, 0.055 * m)
                + step(k.y, dick) * step(0.02 * m, k.x) * step(k.x, 0.055 * m);
    col = mix(col, vec3(1.0), clamp(kreuz, 0.0, 1.0));
    return vec4(col, 1.0);
}`
        },
        {
            id: 'nachtsicht', n: 'Nachtsicht', bild: '🦉',
            frag: `
vec4 effekt(vec2 uv){
    float g = hell(bild(uv).rgb);
    g = pow(g, 0.75);
    g = mix(g, g * g * (3.0 - 2.0 * g), 0.7) * 1.2 + 0.04;
    float sc = max(1.0, floor(uGroesse.y / 240.0));
    float korn = zufall(floor(uv * uGroesse / sc) + mod(floor(uZeit * 15.0), 97.0) * 7.3) - 0.5;
    g += korn * 0.2;
    g *= 0.86 + 0.14 * sin(uv.y * uGroesse.y * TAU / (3.0 * sc));
    // a slow bright band wandering down, like an old amplifier tube
    g *= 1.0 + 0.12 * (1.0 - smoothstep(0.0, 0.08, abs(fract(uv.y + uZeit * 0.12) - 0.5)));
    g = max(g, 0.0);
    vec3 col = vec3(0.08, 1.0, 0.22) * g;
    col = mix(col, vec3(0.8, 1.0, 0.8), smoothstep(0.85, 1.4, g));
    // round scope
    vec2 p = mitte(uv);
    float R = max(uSeite, 1.0) * 0.52;
    col *= 1.0 - smoothstep(R * 0.74, R * 1.0, length(p));
    return vec4(col, 1.0);
}`
        },
        {
            id: 'roentgen', n: 'Röntgen', bild: '💀',
            frag: `
vec4 effekt(vec2 uv){
    vec2 e = PX * max(1.0, uGroesse.y / 300.0);
    float m = hell(bild(uv).rgb);
    float r = hell(bild(uv + vec2(e.x * 1.5, 0.0)).rgb), l = hell(bild(uv - vec2(e.x * 1.5, 0.0)).rgb);
    float o = hell(bild(uv + vec2(0.0, e.y * 1.5)).rgb), u = hell(bild(uv - vec2(0.0, e.y * 1.5)).rgb);
    float r2 = hell(bild(uv + vec2(e.x * 5.0, 0.0)).rgb), l2 = hell(bild(uv - vec2(e.x * 5.0, 0.0)).rgb);
    float o2 = hell(bild(uv + vec2(0.0, e.y * 5.0)).rgb), u2 = hell(bild(uv - vec2(0.0, e.y * 5.0)).rgb);
    float g = (m * 2.0 + r + l + o + u) / 6.0;
    float k1 = length(vec2(r - l, o - u));
    float k2 = length(vec2(r2 - l2, o2 - u2));
    // the film: inverted, blue-white, so that a bright room turns dark and the person shows as a pale shape
    float v = pow(max(1.0 - g, 0.0), 1.15);
    vec3 col = mix(vec3(0.0, 0.015, 0.07), vec3(0.6, 0.83, 1.0), v * 0.92 + 0.05);
    col += vec3(0.75, 0.92, 1.0) * smoothstep(0.05, 0.45, k1) * 0.6;
    col += vec3(0.25, 0.55, 1.0) * smoothstep(0.04, 0.6, k2) * 0.3;
    vec2 p = mitte(uv);
    col *= 1.0 - 0.55 * smoothstep(0.5, 1.05, length(p) / length(vec2(uSeite, 1.0) * 0.5));
    return vec4(col, 1.0);
}`
        },
        {
            id: 'regenbogenwandern', n: 'Regenbogen', bild: '🌈',
            frag: `
vec3 farbDreh(vec3 c, float a){
    vec3 k = vec3(0.57735);
    float co = cos(a), si = sin(a);
    return c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co);
}
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    vec2 p = mitte(uv);
    float band = (p.x + p.y) * 1.1 - uZeit * 0.13;
    vec3 col = farbDreh(c, TAU * band);
    float g = hell(c);
    col = mix(vec3(hell(col)), col, 2.0);
    // grey things get the rainbow as a tint, so the bands show everywhere
    vec3 regen = hsv2rgb(vec3(fract(band), 0.85, 1.0));
    col = mix(col, regen * (0.25 + 0.95 * g), 0.45);
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}`
        },
        {
            id: 'popart', n: 'Pop-Art', bild: '🍌',
            frag: `
vec4 effekt(vec2 uv){
    vec2 z = uv * 2.0, zi = floor(z), zf = fract(z);
    // each tap passes the colours on to the next field
    float n = mod(zi.x + (1.0 - zi.y) * 2.0 + uTippZahl, 4.0);
    vec2 e = PX * 2.0 * max(1.0, uGroesse.y / 400.0);
    vec3 c = bild(zf).rgb * 2.0
           + bild(zf + vec2(e.x, 0.0)).rgb + bild(zf - vec2(e.x, 0.0)).rgb
           + bild(zf + vec2(0.0, e.y)).rgb + bild(zf - vec2(0.0, e.y)).rgb;
    c /= 6.0;
    float g = hell(c);
    // light warm colours (skin) count a little darker, so a face stands out against a light wall
    g -= 0.6 * (c.r - c.b) * smoothstep(0.4, 0.8, g);
    vec3 dunkel = vec3(0.10, 0.04, 0.42), mittel = vec3(1.0, 0.12, 0.55), licht = vec3(1.0, 0.93, 0.2);
    if (n > 0.5) { dunkel = vec3(0.0, 0.12, 0.3); mittel = vec3(0.25, 0.82, 0.1); licht = vec3(1.0, 0.78, 0.92); }
    if (n > 1.5) { dunkel = vec3(0.28, 0.0, 0.02); mittel = vec3(0.96, 0.1, 0.1); licht = vec3(0.35, 0.9, 1.0); }
    if (n > 2.5) { dunkel = vec3(0.3, 0.0, 0.42); mittel = vec3(1.0, 0.5, 0.0); licht = vec3(0.7, 1.0, 0.93); }
    float w = 0.012;
    vec3 col = mix(dunkel, mittel, smoothstep(0.28 - w, 0.28 + w, g));
    col = mix(col, licht, smoothstep(0.7 - w, 0.7 + w, g));
    // black bars between the fields
    vec2 p = mitte(uv);
    float steg = 0.007 * min(uSeite, 1.0);
    col *= smoothstep(steg * 0.6, steg, abs(p.x)) * smoothstep(steg * 0.6, steg, abs(p.y));
    return vec4(col, 1.0);
}`
        },
        {
            id: 'nurrot', n: 'Nur Rot bleibt', bild: '🍎',
            frag: `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    vec3 h = rgb2hsv(c);
    // tap: red -> yellow -> green -> blue -> pink
    float n = mod(uTippZahl, 5.0);
    float ziel = 0.0, breit = 0.035;
    if (n > 0.5) { ziel = 0.155; breit = 0.028; }      // narrow, so that skin and wood do not count as yellow
    if (n > 1.5) { ziel = 0.33; breit = 0.10; }
    if (n > 2.5) { ziel = 0.61; breit = 0.09; }
    if (n > 3.5) { ziel = 0.88; breit = 0.07; }
    float d = abs(fract(h.x - ziel + 0.5) - 0.5);
    float m = (1.0 - smoothstep(breit, breit + 0.03, d)) * smoothstep(0.22, 0.45, h.y) * smoothstep(0.1, 0.3, h.z);
    float g = hell(c);
    vec3 grau = vec3(smoothstep(0.03, 0.97, g));
    vec3 bunt = hsv2rgb(vec3(h.x, min(1.0, h.y * 1.4 + 0.25), min(1.0, h.z * 1.08)));
    vec3 col = mix(grau, bunt, m);
    vec3 wahl = hsv2rgb(vec3(ziel, 0.9, 1.0));
    vec2 p = mitte(uv);
    float kl = min(uSeite, 1.0);
    // a frame in the colour that stays
    vec2 hb = vec2(uSeite, 1.0) * 0.5;
    float rr = 0.05 * kl;
    float dr = length(max(abs(p) - (hb - rr - 0.022 * kl), 0.0)) - rr;
    col = mix(col, wahl, smoothstep(0.0, 0.004 * kl, dr));
    // tap: a ring in the new colour runs out from the finger
    float tz = uTippZeit;
    if (tz < 0.7) {
        float rad = tz * 1.6;
        float ring = 1.0 - smoothstep(0.0, 0.05, abs(length(p - mitte(uTipp)) - rad));
        col = mix(col, wahl, ring * (1.0 - tz / 0.7) * 0.8);
    }
    return vec4(col, 1.0);
}`
        },
        {
            id: 'farbentausch', n: 'Farben-Tausch', bild: '🔀',
            frag: `
vec3 farbDreh(vec3 c, float a){
    vec3 k = vec3(0.57735);
    float co = cos(a), si = sin(a);
    return c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co);
}
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    vec3 h = rgb2hsv(c);
    float n = mod(uTippZahl, 3.0);
    vec3 col;
    if (n < 0.5) {
        // skin turns blue-green, the sky orange
        float gew = smoothstep(0.08, 0.3, h.y);
        col = farbDreh(c, TAU * (0.45 - 0.05 * cos(TAU * (h.x - 0.07)) * gew));
    } else if (n < 1.5) {
        col = c.rbg;        // skin pink, plants blue, sky green
    } else {
        col = c.gbr;        // red things blue, skin violet, sky yellow-green
    }
    float g = hell(col);
    col = mix(vec3(g), col, 1.7);
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}`
        },
        {
            id: 'bonbon', n: 'Bonbon', bild: '🍬',
            frag: `
vec4 effekt(vec2 uv){
    vec2 e = PX * max(1.0, uGroesse.y / 220.0);
    vec3 c = bild(uv).rgb * 2.0 + bild(uv + vec2(e.x, e.y)).rgb + bild(uv + vec2(-e.x, e.y)).rgb
           + bild(uv + vec2(e.x, -e.y)).rgb + bild(uv + vec2(-e.x, -e.y)).rgb;
    c /= 6.0;
    vec3 h = rgb2hsv(c);
    float g = hell(c);
    float stufe = floor(g * 4.0 + 0.5) / 4.0;
    // six candy colours; the steps lie so that skin sits in the middle of one
    float ton = floor((h.x - 0.06) * 6.0 + 0.5) / 6.0 + 0.06;
    // darker steps lean towards pink, lighter ones towards yellow: more sorts in the bag
    ton += (stufe - 0.5) * 0.3;
    // grey things take a candy colour from their brightness step
    float tonGrau = fract(0.86 - stufe * 0.62);
    float sat = mix(0.8, 0.16, stufe);
    float wert = 0.74 + 0.26 * stufe;
    vec3 a = hsv2rgb(vec3(fract(ton), sat, wert));
    vec3 b = hsv2rgb(vec3(tonGrau, sat * 0.8, wert));
    vec3 col = mix(b, a, smoothstep(0.1, 0.28, h.y));
    col = mix(col, vec3(1.0), 0.12);
    return vec4(col, 1.0);
}`
        },
        {
            id: 'neonlicht', n: 'Neonlicht', bild: '💡',
            frag: `
// edge strength from the colour difference: also finds a face in front of a wall of the same brightness
float kr(vec2 uv, vec2 e){
    vec3 a = bild(uv + vec2(e.x, 0.0)).rgb - bild(uv - vec2(e.x, 0.0)).rgb;
    vec3 b = bild(uv + vec2(0.0, e.y)).rgb - bild(uv - vec2(0.0, e.y)).rgb;
    return sqrt(dot(a, a) + dot(b, b)) * 0.75;
}
vec4 effekt(vec2 uv){
    vec2 e = PX * max(1.0, uGroesse.y / 400.0);
    float k1 = kr(uv, e * 1.2), k2 = kr(uv, e * 3.5), k3 = kr(uv, e * 8.0);
    vec3 h = rgb2hsv(bild(uv).rgb);
    vec2 p = mitte(uv);
    float ton = h.x * smoothstep(0.1, 0.3, h.y) + p.x * 0.45 + p.y * 0.3 + uZeit * 0.07;
    vec3 f = hsv2rgb(vec3(fract(ton), 0.92, 1.0));
    float linie = smoothstep(0.06, 0.28, k1);
    float glut = smoothstep(0.05, 0.5, k2) * 0.55 + smoothstep(0.05, 0.6, k3) * 0.4;
    vec3 col = f * (linie + glut) + vec3(1.0) * smoothstep(0.4, 0.9, k1) * 0.55;
    col += f * 0.035;
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}`
        },
        {
            id: 'goldstatue', n: 'Gold-Statue', bild: '🏆',
            frag: `
vec4 effekt(vec2 uv){
    vec2 e = PX * max(1.0, uGroesse.y / 300.0) * 1.5;
    float m = hell(bild(uv).rgb);
    float r = hell(bild(uv + vec2(e.x, 0.0)).rgb), l = hell(bild(uv - vec2(e.x, 0.0)).rgb);
    float o = hell(bild(uv + vec2(0.0, e.y)).rgb), u = hell(bild(uv - vec2(0.0, e.y)).rgb);
    float g = (m * 2.0 + r + l + o + u) / 6.0;
    // brightness as a relief, lit from the upper left
    vec3 nrm = normalize(vec3(-vec2(r - l, o - u) * 5.0, 1.0));
    vec3 licht = normalize(vec3(-0.5, 0.6, 0.62));
    float diff = dot(nrm, licht);
    float t = smoothstep(0.02, 0.98, g);
    t = clamp(t + 0.05 * sin(t * 20.0), 0.0, 1.0);      // polished metal mirrors in bands
    vec3 col = mix(vec3(0.12, 0.05, 0.01), vec3(0.6, 0.36, 0.04), smoothstep(0.0, 0.4, t));
    col = mix(col, vec3(1.0, 0.77, 0.18), smoothstep(0.32, 0.7, t));
    col = mix(col, vec3(1.0, 0.97, 0.78), smoothstep(0.72, 1.0, t));
    col *= 0.55 + 0.75 * diff;
    float spiegel = pow(max(dot(reflect(-licht, nrm), vec3(0.0, 0.0, 1.0)), 0.0), 18.0);
    col += vec3(1.0, 0.93, 0.65) * spiegel * 0.35 * (0.3 + t);
    // a sheen wanders across
    vec2 p = mitte(uv);
    float weg = (p.x * 0.8 + p.y * 0.45);
    float lage = (fract(uZeit / 3.6) * 2.0 - 1.0) * (uSeite * 0.5 + 0.6);
    float gl = (weg - lage) / 0.07;
    float glanz = exp(-gl * gl);
    col += vec3(1.0, 0.95, 0.7) * glanz * (0.15 + 0.6 * t);
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}`
        },
        {
            id: 'aliengruen', n: 'Alien-Grün', bild: '👽',
            frag: `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    vec3 h = rgb2hsv(c);
    // skin: hue around orange-red with some colour in it
    float d = abs(fract(h.x - 0.055 + 0.5) - 0.5);
    float haut = (1.0 - smoothstep(0.06, 0.1, d)) * smoothstep(0.1, 0.24, h.y) * smoothstep(0.15, 0.35, h.z);
    float gew = smoothstep(0.1, 0.3, h.y);
    vec3 gruen = hsv2rgb(vec3(0.31 + (h.x - 0.055) * 0.4 * gew, clamp(h.y * 1.2 + 0.4, 0.0, 1.0), min(1.0, h.z * 1.1 + 0.04)));
    vec3 lila = hsv2rgb(vec3(0.76 + 0.07 * sin(h.x * TAU) * gew, clamp(h.y * 0.8 + 0.42, 0.0, 1.0), h.z));
    vec3 col = mix(lila, gruen, haut);
    // glow: bright surroundings bleed in
    vec2 e = vec2(1.0 / uSeite, 1.0) * 0.018;
    float um = hell(bild(uv + e).rgb) + hell(bild(uv - e).rgb) + hell(bild(uv + vec2(e.x, -e.y)).rgb) + hell(bild(uv + vec2(-e.x, e.y)).rgb);
    um *= 0.25;
    float puls = 0.85 + 0.15 * sin(uZeit * 2.0);
    col += mix(vec3(0.5, 0.2, 0.9), vec3(0.3, 1.0, 0.3), haut) * smoothstep(0.45, 1.0, um) * 0.3 * puls;
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}`
        },
        {
            id: 'sonnenuntergang', n: 'Sonnenuntergang', bild: '🌅',
            frag: `
vec4 effekt(vec2 uv){
    float g = hell(bild(uv).rgb);
    g = smoothstep(0.03, 0.97, g);
    vec3 col = mix(vec3(0.13, 0.02, 0.3), vec3(0.72, 0.1, 0.42), smoothstep(0.0, 0.45, g));
    col = mix(col, vec3(1.0, 0.48, 0.1), smoothstep(0.35, 0.75, g));
    col = mix(col, vec3(1.0, 0.9, 0.4), smoothstep(0.7, 1.0, g));
    // evening sky from top to bottom
    vec3 himmel = mix(vec3(1.0, 0.72, 0.2), vec3(1.0, 0.33, 0.45), smoothstep(0.25, 0.58, uv.y));
    himmel = mix(himmel, vec3(0.3, 0.2, 0.9), smoothstep(0.55, 0.98, uv.y));
    himmel = mix(vec3(0.38, 0.05, 0.25), himmel, smoothstep(0.0, 0.27, uv.y));
    col = mix(col, himmel * (0.3 + 0.85 * g), 0.5 + 0.3 * smoothstep(0.5, 1.0, uv.y));
    // the low sun glows in from the side and sinks and rises very slowly
    vec2 p = mitte(uv);
    vec2 s = vec2(uSeite * 0.3, -0.16 + 0.03 * sin(uZeit * 0.4));
    float ab = length(p - s);
    col += vec3(1.0, 0.62, 0.15) * exp(-ab * ab / 0.06) * (0.25 + 0.4 * g);
    col += vec3(1.0, 0.9, 0.55) * exp(-ab * ab / 0.006) * (0.15 + 0.35 * g);
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}`
        },
        {
            id: 'hoehenlinien', n: 'Höhenlinien', bild: '🗺️',
            frag: `
// the height of the land: brightness, widely smoothed, so that every edge becomes a slope with rings of lines
float hoehe(vec2 uv){
    vec2 e = vec2(1.0 / uSeite, 1.0) * 0.02;
    float s = 0.0;
    for (int i = 0; i < 8; i++) {
        float a = float(i) * TAU / 8.0 + 0.3;
        s += hell(bild(uv + vec2(cos(a), sin(a)) * e * (1.0 - 0.5 * mod(float(i), 2.0))).rgb);
    }
    return hell(bild(uv).rgb) * 0.4 + s * 0.075;
}
vec4 effekt(vec2 uv){
    float N = 10.0;
    vec2 d = PX * max(1.0, uGroesse.y / 300.0) * 1.3;
    float x = hoehe(uv) * N * 0.999;
    float s = floor(x), f = fract(x);
    float s1 = floor(hoehe(uv + vec2(d.x, 0.0)) * N * 0.999);
    float s2 = floor(hoehe(uv + vec2(0.0, d.y)) * N * 0.999);
    float linie = min(1.0, abs(s - s1) + abs(s - s2));
    float ton = fract(0.72 - s / N * 0.8 + uZeit * 0.035);
    vec3 col = hsv2rgb(vec3(ton, 0.72, 0.62 + 0.38 * (s + 0.4 * f) / N));
    col = mix(col, vec3(0.08, 0.05, 0.12), linie * 0.85);
    return vec4(col, 1.0);
}`
        }
    ]);
})();
