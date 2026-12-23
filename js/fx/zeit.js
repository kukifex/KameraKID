/* KameraKID - effects of group "zeit" (Zeit-Zauber): they use earlier pictures.

   HILFE is GLSL that is put in front of the effects that need it (compiler line numbers then count from
   the first line of HILFE):
     takt()        seconds since the previous frame. The corner pixel (0, 0) of the previous output keeps a
                   clock in its alpha - so fading speeds are the same at 15, 30 and 60 pictures per second.
                   Needs rueck, and the effect must return its alpha through uhr().
     uhr(a)        the alpha to return: a, but the clock in the corner pixel
     korn3()       +-half a colour step of noise. Added to a colour that is fed back, it lets slow fades
                   reach their goal (8 bit would stall them otherwise). korn() = the same for one number.
     anders(a, b)  largest difference of two colours
     regung(uv)    0..1: something moved here (two history pictures compared - both are small pictures,
                   so sharp edges of still things do not count as movement)
     damals(uv, s) the picture s seconds ago, but as sharp as the live picture wherever nothing changed
                   (the history pictures are small) */
(function () {
    'use strict';
    var HILFE = `
float takt(){ return clamp(fract(uZeit * 4.0 - texture2D(uVorher, 0.5 * PX).a) * 0.25, 0.008, 0.1); }
float uhr(float a){ return (gl_FragCoord.x < 1.0 && gl_FragCoord.y < 1.0) ? fract(uZeit * 4.0) : a; }
vec3 korn3(){
    vec2 p = gl_FragCoord.xy + fract(uZeit * 7.31) * vec2(311.0, 173.0);
    return (vec3(zufall(p), zufall(p + 19.7), zufall(p + 47.3)) - 0.5) / 255.0;
}
float korn(){ return (zufall(gl_FragCoord.xy + fract(uZeit * 5.13) * vec2(197.0, 419.0)) - 0.5) / 255.0; }
float anders(vec3 a, vec3 b){ vec3 d = abs(a - b); return max(d.r, max(d.g, d.b)); }
float regung(vec2 uv){ return smoothstep(0.07, 0.22, anders(frueher(uv, 0.0).rgb, frueher(uv, 0.067).rgb)); }
vec3 damals(vec2 uv, float sek){
    vec3 a = frueher(uv, sek).rgb, n = frueher(uv, 0.0).rgb;
    float still = 1.0 - smoothstep(0.04, 0.14, anders(a, n));
    return a + still * clamp(bild(uv).rgb - n, -0.2, 0.2);
}
`;
    window.KK.fx.reg('zeit', [
        {
            // what moves leaves a pale print of itself behind, which floats upward, wavers and fades.
            // The live picture stays sharp. alpha = the ghost layer
            id: 'geisterspur', n: 'Geisterspur', bild: '💨', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    vec2 q = uv - vec2(sin(uv.y * 31.0 + uZeit * 2.3) * 0.03 / uSeite, 0.06) * dt;
    float g = texture2D(uVorher, q).a;
    if (q.x < 2.0 * PX.x && q.y < 2.0 * PX.y) { g = 0.0; }
    g = g * exp(-dt / 1.1) - dt * 0.03;
    vec3 war = frueher(uv, 0.067).rgb;
    float m = smoothstep(0.08, 0.24, anders(frueher(uv, 0.0).rgb, war));
    g = max(g, m * (0.6 + 0.4 * hell(war)));
    vec3 c = mix(jetzt, vec3(0.76, 0.97, 1.0), 0.88 * clamp(g, 0.0, 1.0));
    return vec4(c, uhr(g + korn()));
}`
        },
        {
            // three earlier moments come back as coloured outlines, each larger than the one before -
            // like a shout coming back from the mountains
            id: 'echo', n: 'Echo', bild: '📣', verlauf: true,
            frag: `
float umriss(vec2 uv, float gross, float sek){
    vec2 q = vec2(0.5, 0.56) + (uv - vec2(0.5, 0.56)) / gross;
    vec2 e = PX * max(2.0, uGroesse.x / 384.0);                       // one pixel of the (small) history picture
    float a = hell(frueher(q + vec2(e.x, 0.0), sek).rgb) - hell(frueher(q - vec2(e.x, 0.0), sek).rgb);
    float b = hell(frueher(q + vec2(0.0, e.y), sek).rgb) - hell(frueher(q - vec2(0.0, e.y), sek).rgb);
    return smoothstep(0.05, 0.28, length(vec2(a, b)));
}
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    c = mix(c, vec3(0.25, 0.45, 1.0), 0.55 * umriss(uv, 1.42, 1.2));
    c = mix(c, vec3(0.15, 0.85, 0.45), 0.70 * umriss(uv, 1.27, 0.8));
    c = mix(c, vec3(1.0, 0.25, 0.35), 0.85 * umriss(uv, 1.13, 0.4));
    return vec4(c, 1.0);
}`
        },
        {
            // slit scan: a line of light wanders over the picture and freezes what it passes. Then the
            // result stays for a moment. Every second run goes sideways. A tap starts a new scan.
            id: 'zeitscanner', n: 'Zeit-Scanner', bild: '📠', rueck: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    float z = min(uZeit, uTippZeit);
    float runde = floor(z / 4.8), lauf = (z - runde * 4.8) / 3.2;
    float quer = step(0.5, mod(runde, 2.0));
    float ort = mix(1.0 - uv.y, uv.x, quer);
    float vor = ort - lauf;                                   // > 0: the line has not been here yet
    float schritt = dt / 3.2 * 1.7 + 1.5 * mix(PX.y, PX.x, quer);
    vec3 c = bild(uv).rgb;
    if (vor <= -schritt) { c = texture2D(uVorher, uv).rgb; }  // frozen
    if (vor > 0.0) {                                          // the light shines ahead of the line only,
        float g = 0.95 * exp(-vor / 0.011) + 0.35 * exp(-vor / 0.09);   // so it is never frozen into the picture
        c = mix(c, vec3(0.55, 0.95, 1.0), g);
    }
    return vec4(c, uhr(1.0));
}`
        },
        {
            // vertical stripes, each one a little later than its left neighbour
            id: 'zeitstreifen', n: 'Zeit-Streifen', bild: '📶', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float n = uSeite > 1.0 ? 12.0 : 8.0;
    float i = floor(uv.x * n), f = fract(uv.x * n);
    float alter = i / (n - 1.0);
    vec3 c = damals(uv, alter * 1.8);
    c = mix(c, vec3(hell(c)) * vec3(1.10, 0.97, 0.78), 0.5 * alter);      // the older, the more faded
    float b = 1.5 * PX.x * n;
    float naht = 1.0 - smoothstep(b, 2.0 * b, min(f, 1.0 - f));
    return vec4(c * (1.0 - 0.75 * naht), 1.0);
}`
        },
        {
            // light painting: the room is dark; very bright things glow, and bright things that MOVE
            // leave lines of light that fade slowly
            id: 'leuchtspuren', n: 'Leuchtspuren', bild: '🎇', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    float h = hell(jetzt);
    vec3 nacht = jetzt * vec3(0.24, 0.28, 0.46);
    vec3 licht = mix(vec3(h), jetzt, 1.6) * 1.15 * smoothstep(0.78, 0.98, h + 0.45 * regung(uv));
    vec2 e = max(1.0, uGroesse.y / 400.0) * PX;
    vec3 alt = texture2D(uVorher, uv).rgb;
    vec3 rund = 0.25 * (texture2D(uVorher, uv + vec2(e.x, 0.0)).rgb + texture2D(uVorher, uv - vec2(e.x, 0.0)).rgb
                      + texture2D(uVorher, uv + vec2(0.0, e.y)).rgb + texture2D(uVorher, uv - vec2(0.0, e.y)).rgb);
    vec3 spur = mix(alt, rund, 0.45) * exp(-dt / 1.6) - dt * 0.03;
    vec3 c = max(max(nacht, clamp(licht, 0.0, 1.0)), spur);
    return vec4(c + korn3(), uhr(1.0));
}`
        },
        {
            // flip-book: a new page only 3.5 times a second, on paper, each page lying a little differently.
            // alpha = 1 - the shadow of the turning page (so the shadow can be taken off the kept page again);
            // the corner pixel keeps the page clock
            id: 'daumenkino', n: 'Daumenkino', bild: '📒', rueck: true,
            frag: `
vec3 seite(vec2 uv, float nr){
    vec2 z = zufall2(vec2(nr, 7.0)) - 0.5;
    vec2 q = zurueck(dreh(z.x * 0.035) * mitte(uv)) + vec2(z.y, z.x) * 0.014;
    vec3 c = bild(q).rgb;
    c = mix(vec3(hell(c)), c, 0.82) * 0.86 + 0.10;
    vec2 p = uv * vec2(uSeite, 1.0);
    float papier = 0.93 + 0.07 * fbm(p * 90.0) + 0.04 * (rauschen(p * vec2(4.0, 300.0)) - 0.5);
    c *= vec3(1.0, 0.955, 0.84) * papier;
    // white margin of the sheet
    float rand = min(min(uv.x, 1.0 - uv.x) * uSeite, min(uv.y, 1.0 - uv.y));
    c = mix(vec3(0.97, 0.94, 0.85) * papier, c, smoothstep(0.030, 0.034, rand));
    // the spine on the left, the pile of pages on the right
    c *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.07, uv.x * uSeite));
    float stapel = (1.0 - uv.x) * uSeite;
    c *= 1.0 - 0.22 * step(stapel, 0.018) * step(0.5, fract(stapel / 0.006));
    return c;
}
vec4 effekt(vec2 uv){
    float tempo = 3.5;
    float uhrNeu = fract(uZeit * tempo), uhrAlt = texture2D(uVorher, 0.5 * PX).a;
    vec4 alt = texture2D(uVorher, uv);
    bool ecke = gl_FragCoord.x < 1.0 && gl_FragCoord.y < 1.0;
    vec3 c;
    if (uhrNeu < uhrAlt || alt.a < 0.3) { c = seite(uv, floor(uZeit * tempo)); }   // a new page (or the first picture)
    else { c = alt.rgb / (ecke ? 1.0 : alt.a); }
    // the shadow of the page that is being turned runs from right to left
    float lauf = uhrNeu / 0.55;
    float s = 0.20 * (1.0 - smoothstep(0.3, 1.0, lauf)) * exp(-pow((uv.x - (1.1 - 1.3 * lauf)) / 0.13, 2.0));
    return vec4(c * (1.0 - s), ecke ? uhrNeu : 1.0 - s);
}`
        },
        {
            // six earlier moments, each in its own rainbow colour and each shifted a little further:
            // everything has a rainbow shadow, and what moves pulls a rainbow behind it
            id: 'regenbogenschatten', n: 'Regenbogen-Schatten', bild: '🚦', verlauf: true,
            frag: `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb, jetzt = frueher(uv, 0.0).rgb;
    vec2 weg = vec2(0.0055 / uSeite, -0.003);
    for (int i = 1; i < 6; i++) {
        float k = float(i);
        vec3 ton = hsv2rgb(vec3(k / 6.0, 1.0, 1.0));
        c += ton * 0.34 * (frueher(uv - weg * k, k * 0.13).rgb - jetzt);
    }
    return vec4(clamp(c, 0.0, 1.0), 1.0);
}`
        },
        {
            // a blind: the slats carry the picture of one second ago, between them it is now; the slats open and close
            id: 'jalousie', n: 'Jalousie', bild: '🎚️', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float n = uSeite > 1.0 ? 9.0 : 12.0;
    float y = uv.y * n, i = floor(y), f = fract(y);
    float zu = 0.5 + 0.34 * sin(uZeit * 0.8 + i * 0.3);            // how much of its band a slat covers
    float d = (f - 0.5) / (0.5 * zu);                               // -1 lower edge of the slat .. 1 upper edge
    float w = 1.5 * PX.y * n / (0.5 * zu);
    float lamelle = 1.0 - smoothstep(1.0 - w, 1.0, abs(d));
    vec3 jetzt = bild(uv).rgb;
    float unten = (0.5 - 0.5 * zu) - f;                             // > 0: below the slat above it
    jetzt *= 0.55 + 0.45 * smoothstep(0.0, 0.16, f + 0.5 - 0.5 * zu);   // its shadow on what is behind
    vec3 alt = damals(uv, 1.0);
    alt = mix(alt, vec3(0.95, 0.92, 0.84), 0.16) * mix(0.72, 1.14, clamp(d * 0.5 + 0.5, 0.0, 1.0));   // a bent slat
    vec3 c = mix(jetzt, alt, lamelle);
    // the two cords
    float schnur = min(abs(uv.x - 0.22), abs(uv.x - 0.78)) * uSeite;
    c = mix(c, vec3(0.25, 0.22, 0.2), 0.8 * (1.0 - smoothstep(0.003, 0.0045, schnur)));
    return vec4(c, 1.0);
}`
        },
        {
            // long exposure: a running average. Still things stay sharp, what moves blurs away. Tap = new photo
            id: 'langzeitfoto', n: 'Langzeit-Foto', bild: '⏱️', rueck: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    vec2 p = mitte(uv);
    jetzt = (jetzt - 0.5) * 1.12 + 0.5;
    jetzt *= vec3(1.04, 1.0, 0.93) * (1.0 - 0.55 * smoothstep(0.35, 0.95, length(p)));
    float k = max(1.0 - exp(-dt / 1.1), 1.0 - smoothstep(0.0, 0.14, uTippZeit));
    vec3 c = mix(texture2D(uVorher, uv).rgb, clamp(jetzt, 0.0, 1.0), k);
    return vec4(c + korn3(), uhr(1.0));
}`
        },
        {
            // the live picture sits small in a window; around it the previous output, enlarged and turned:
            // an endless tunnel of picture frames. A tap moves the far end of the tunnel
            id: 'zeittunnel', n: 'Zeit-Tunnel', bild: '🚇', rueck: true,
            frag: `
vec4 effekt(vec2 uv){
    vec2 m = clamp(uTipp, 0.27, 0.73);
    float halb = 0.215 + 0.012 * sin(uZeit * 0.9);
    vec2 d = (uv - m) / halb;
    float aussen = max(abs(d.x), abs(d.y));
    vec3 c;
    if (aussen < 1.0) {
        c = bild(0.5 + 0.5 * d).rgb;
        vec3 rahmen = hsv2rgb(vec3(fract(uZeit * 0.22), 0.75, 1.0));
        c = mix(c, rahmen, smoothstep(0.90, 0.93, aussen));
    } else {
        vec2 p = (uv - m) * vec2(uSeite, 1.0);
        p = dreh(0.13 * sin(uZeit * 0.5)) * p * 0.84;
        c = texture2D(uVorher, m + p / vec2(uSeite, 1.0)).rgb * 0.95;
    }
    return vec4(c, 1.0);
}`
        },
        {
            // rings around the middle (or around the tap): the further out, the older
            id: 'zeitringe', n: 'Zeit-Ringe', bild: '⭕', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    vec2 m = uTipp;
    float weit = length(vec2(max(m.x, 1.0 - m.x) * uSeite, max(m.y, 1.0 - m.y)));
    float r = length((uv - m) * vec2(uSeite, 1.0)) / weit;
    float n = 9.0, i = floor(r * n), f = fract(r * n);
    float alter = min(i / (n - 1.0), 1.0);
    vec3 c = damals(uv, alter * 1.8);
    c *= mix(vec3(1.0), vec3(0.62, 0.74, 0.95), alter);                    // the older, the cooler
    float b = 1.2 * n / (uGroesse.y * weit);
    float naht = (1.0 - smoothstep(b, 2.5 * b, min(f, 1.0 - f))) * step(0.5, r * n);
    return vec4(mix(c, vec3(1.0), 0.55 * naht), 1.0);
}`
        },
        {
            // ONE picture cut into 5 x 4 tiles; every tile is a little later than the one before it
            // (reading order), so movement runs through the grid like a wave
            id: 'zeitkacheln', n: 'Zeit-Kacheln', bild: '🔲', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    vec2 n = uSeite > 1.0 ? vec2(5.0, 4.0) : vec2(4.0, 5.0);
    vec2 g = uv * n, i = floor(g), f = fract(g);
    float nr = (n.y - 1.0 - i.y) * n.x + i.x;
    vec3 c = damals(uv, nr / (n.x * n.y - 1.0) * 1.8);
    vec2 halb = 0.5 * vec2(uSeite, 1.0) / n;                               // half a tile, in picture heights
    vec2 q = abs(f - 0.5) * 2.0 * halb - halb + 0.022;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.016;       // rounded tile, 0.006 gap
    c *= 1.0 + 0.10 * smoothstep(-0.012, 0.0, d);                          // a light rim
    return vec4(mix(c, vec3(0.05, 0.05, 0.09), smoothstep(-0.0015, 0.0015, d)), 1.0);
}`
        },
        {
            // multiple exposure: whatever moved is stamped in again at four earlier moments.
            // The background is the median of five moments, so only the moving thing is stamped
            id: 'stroboskop', n: 'Stroboskop', bild: '👋', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    vec3 c = bild(uv).rgb;
    vec3 f0 = frueher(uv, 0.0).rgb, f1 = frueher(uv, 0.3).rgb, f2 = frueher(uv, 0.6).rgb;
    vec3 f3 = frueher(uv, 0.9).rgb, f4 = frueher(uv, 1.2).rgb;
    vec3 lo = max(min(f1, f2), min(f3, f4)), hi = min(max(f1, f2), max(f3, f4));
    vec3 grund = max(min(lo, hi), min(max(lo, hi), f0));                   // median of the five
    float jetzt = smoothstep(0.08, 0.2, anders(f0, grund));               // the moving thing as it is now stays on top
    // every earlier moment gets its own colour: the arm becomes a fan
    f1 = mix(f1, hell(f1) * vec3(1.5, 0.95, 0.25), 0.45); f2 = mix(f2, hell(f2) * vec3(1.6, 0.5, 0.6), 0.55); f3 = mix(f3, hell(f3) * vec3(0.8, 0.6, 1.7), 0.62); f4 = mix(f4, hell(f4) * vec3(0.3, 1.0, 1.7), 0.70);
    c = mix(c, vec3(hell(c)) * vec3(0.72, 0.78, 0.9), 0.55 * (1.0 - jetzt));
    c = mix(c, f4, 0.62 * smoothstep(0.05, 0.14, anders(frueher(uv, 1.2).rgb, grund)) * (1.0 - jetzt));
    c = mix(c, f3, 0.62 * smoothstep(0.05, 0.14, anders(frueher(uv, 0.9).rgb, grund)) * (1.0 - jetzt));
    c = mix(c, f2, 0.74 * smoothstep(0.05, 0.14, anders(frueher(uv, 0.6).rgb, grund)) * (1.0 - jetzt));
    c = mix(c, f1, 0.86 * smoothstep(0.05, 0.14, anders(frueher(uv, 0.3).rgb, grund)) * (1.0 - jetzt));
    return vec4(c, 1.0);
}`
        },
        {
            // the delay is a wave that runs through the picture: parts are early, parts are late.
            // Late parts are tinted blue so the wave can be seen
            id: 'zeitwelle', n: 'Zeit-Welle', bild: '🌊', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float welle = 0.62 * sin(uv.x * uSeite * 6.5 + uZeit * 1.2) + 0.38 * sin(uv.y * 5.0 - uZeit * 0.8 + uv.x * 2.0);
    float spaet = smoothstep(-0.8, 0.8, welle);
    float s = spaet * 1.75 * 15.0, a = floor(s);
    vec3 n = frueher(uv, 0.0).rgb;
    vec3 c = mix(frueher(uv, a / 15.0).rgb, frueher(uv, (a + 1.0) / 15.0).rgb, s - a);
    float still = 1.0 - smoothstep(0.04, 0.14, anders(c, n));
    c += still * clamp(bild(uv).rgb - n, -0.2, 0.2);
    c = mix(c, c * vec3(0.55, 0.80, 1.25) + vec3(0.0, 0.02, 0.07), 0.55 * spaet);
    c += 0.10 * (1.0 - smoothstep(0.0, 0.08, abs(spaet - 0.5)));           // a line of foam where early meets late
    return vec4(c, 1.0);
}`
        },
        {
            // left: now. Right: the mirror image of the left half 1.5 seconds ago - you face your past self
            id: 'zeitzwilling', n: 'Zeit-Zwilling', bild: '👬', verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    vec3 c;
    if (uv.x < 0.5) { c = bild(uv).rgb; }
    else {
        c = damals(vec2(1.0 - uv.x, uv.y), 1.5);
        c = mix(c, vec3(hell(c)) * vec3(0.80, 0.95, 1.20), 0.42);
    }
    float d = abs(uv.x - 0.5) * uSeite;
    float puls = 0.75 + 0.25 * sin(uZeit * 2.0 + uv.y * 9.0);
    c += vec3(0.55, 0.85, 1.0) * puls * (0.9 * exp(-d / 0.004) + 0.22 * exp(-d / 0.035));
    return vec4(c, 1.0);
}`
        },
        {
            // the previous output is turned, pushed outward and moved on through the rainbow; the live picture
            // comes through where something moves or is bright - coloured veils swirl around it
            id: 'spiralschleier', n: 'Spiral-Schleier', bild: '🍥', rueck: true, verlauf: true,
            frag: HILFE + `
vec3 farbdreh(vec3 c, float w){
    vec3 k = vec3(0.57735);
    return c * cos(w) + cross(k, c) * sin(w) + k * dot(k, c) * (1.0 - cos(w));
}
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    vec2 p = dreh(0.6 * dt) * mitte(uv) * (1.0 - 0.24 * dt);
    vec3 s = texture2D(uVorher, zurueck(p)).rgb;
    s = farbdreh(s, 1.7 * dt);
    s = mix(vec3(hell(s)), s, 1.0 + 1.2 * dt);                             // keep the colours strong
    s = clamp(s, 0.0, 1.0) * exp(-dt / 3.5);
    float w = max(regung(uv), 0.8 * smoothstep(0.62, 0.9, hell(jetzt)));
    w = max(w, 1.0 - exp(-dt / 1.3));
    return vec4(mix(s, jetzt, w) + korn3(), uhr(1.0));
}`
        }
    ]);
})();
