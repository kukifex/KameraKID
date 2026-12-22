/* KameraKID - effects of group "mitmach" (Mitmach-Zauber): they answer to movement and to taps.

   Most of them keep ONE number per pixel in the alpha of their previous output (how much paint, how clear
   the glass, how hot ...) and work out the picture from it anew every frame, so nothing can run away.

   HILFE is GLSL that is put in front of the effects (compiler line numbers then count from its first line):
     takt()         seconds since the previous frame. The corner pixel (0, 0) of the previous output keeps a
                    clock in its alpha - so speeds are the same at 15, 30 and 60 pictures per second.
                    The effect must return its alpha through uhr().
     uhr(a)         the alpha to return: a, but the clock in the corner pixel
     korn()         +-half a step of noise: added to the alpha it lets very slow fades work in 8 bit
     merk(q)        the kept number at q (0 in the clock corner)
     umfeld(uv, w)  the 8 neighbours at distance w (picture heights): x = largest, yz = direction in which
                    the number rises, w = mean. "max(merk, k * umfeld.x)" lets the number spread in a round
                    shape with a soft slope
     anders(a, b)   largest difference of two colours
     regung(uv, ab) 0..1: something moved here (two history pictures compared; "ab" = threshold against
                    camera noise) */
(function () {
    'use strict';
    var HILFE = `
float takt(){ return clamp(fract(uZeit * 4.0 - texture2D(uVorher, 0.5 * PX).a) * 0.25, 0.008, 0.1); }
float uhr(float a){ return (gl_FragCoord.x < 1.0 && gl_FragCoord.y < 1.0) ? fract(uZeit * 4.0) : a; }
float korn(){ return (zufall(gl_FragCoord.xy + fract(uZeit * 5.13) * vec2(197.0, 419.0)) - 0.5) / 255.0; }
float merk(vec2 q){ return (q.x < 2.0 * PX.x && q.y < 2.0 * PX.y) ? 0.0 : texture2D(uVorher, q).a; }
vec4 umfeld(vec2 uv, float weit){
    weit = max(weit, PX.y);
    vec2 a = vec2(weit / uSeite, 0.0), b = vec2(0.0, weit), d = vec2(weit / uSeite, weit) * 0.7071, d2 = vec2(-d.x, d.y);
    float r = merk(uv + a), l = merk(uv - a), o = merk(uv + b), u = merk(uv - b);
    float ro = merk(uv + d), lu = merk(uv - d), lo = merk(uv + d2), ru = merk(uv - d2);
    float gr = max(max(max(r, l), max(o, u)), max(max(ro, lu), max(lo, ru)));
    vec2 st = vec2(r - l + 0.7071 * (ro - lu - lo + ru), o - u + 0.7071 * (ro - lu + lo - ru));
    return vec4(gr, st, (r + l + o + u + ro + lu + lo + ru) / 8.0);
}
float anders(vec3 a, vec3 b){ vec3 d = abs(a - b); return max(d.r, max(d.g, d.b)); }
float regung(vec2 uv, float ab){ return smoothstep(ab, ab + 0.15, anders(frueher(uv, 0.0).rgb, frueher(uv, 0.067).rgb)); }
`;
    window.KK.fx.reg('mitmach', [
        {
            // a tap takes a photo; wherever it differs from now it stays as a pale, see-through ghost
            id: 'geisterfoto', n: 'Geister-Foto', bild: '🎭', halt: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    vec3 jetzt = bild(uv).rgb, fest = texture2D(uHalt, uv).rgb;
    float da = smoothstep(0.06, 0.24, anders(fest, jetzt));
    vec3 geist = mix(fest, vec3(hell(fest)) * vec3(0.80, 1.0, 1.12) + vec3(0.04, 0.09, 0.13), 0.55);
    vec3 c = mix(jetzt, geist, (0.50 + 0.07 * sin(uZeit * 1.6)) * da);
    c = mix(c, vec3(hell(c)) * vec3(0.78, 0.92, 1.10), 0.35);
    vec2 m = mitte(uv);
    c *= 1.0 - 0.55 * smoothstep(0.35, 0.85, length(m * vec2(0.9, 1.1)));
    c += vec3(0.06, 0.09, 0.12) * fbm(uv * vec2(3.0 * uSeite, 3.0) + vec2(uZeit * 0.08, 0.0));
    float blitz = 1.0 - smoothstep(0.0, 0.35, uTippZeit);
    return vec4(c + blitz * 0.6, 1.0);
}`
        },
        {
            // a dark room; only what moves glows - white-hot first, then orange, pink, blue, gone.
            // alpha = the glow
            id: 'bewegungsmelder', n: 'Bewegungs-Melder', bild: '🚨', rueck: true, verlauf: true,
            frag: HILFE + `
vec3 glimm(float a){
    vec3 c = vec3(0.10, 0.25, 1.0) * smoothstep(0.02, 0.28, a);
    c = mix(c, vec3(1.0, 0.12, 0.70), smoothstep(0.28, 0.55, a));
    c = mix(c, vec3(1.0, 0.72, 0.12), smoothstep(0.55, 0.82, a));
    return mix(c, vec3(1.0), smoothstep(0.82, 1.0, a));
}
vec4 effekt(vec2 uv){
    float dt = takt();
    float h = hell(bild(uv).rgb);
    float a = max(merk(uv), 0.72 * umfeld(uv, 0.006).x);
    a = max(a * exp(-dt / 1.3) - dt * 0.05, regung(uv, 0.05));
    vec3 c = vec3(0.02, 0.04, 0.11) + vec3(0.05, 0.08, 0.20) * h + glimm(a) * (0.8 + 0.4 * h);
    return vec4(c, uhr(a + korn()));
}`
        },
        {
            // where you move, thick shiny paint stays, in all colours; it dries away very slowly.
            // A tap wipes it off in a growing circle. alpha = how much paint
            id: 'farbpinsel', n: 'Farb-Pinsel', bild: '🖌️', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    vec4 um = umfeld(uv, 0.007);
    float f = max(merk(uv), 0.80 * um.x);
    f = max(f - dt / 22.0, regung(uv, 0.12));
    float kreis = length((uv - uTipp) * vec2(uSeite, 1.0)) - uTippZeit * 2.4;
    if (uTippZeit < 1.0 && kreis < 0.0) { f = 0.0; }
    vec2 p = uv * vec2(uSeite, 1.0);
    vec3 farbe = hsv2rgb(vec3(fract(uZeit * 0.06 + 0.7 * fbm(p * 1.5) + 0.2 * p.x), 0.85, 1.0));
    float licht = dot(normalize(vec3(-um.yz * 2.4, 1.0)), normalize(vec3(-0.45, 0.6, 0.65)));
    farbe = farbe * (0.50 + 0.62 * licht) + 0.55 * pow(max(licht, 0.0), 14.0);
    farbe *= 0.93 + 0.14 * rauschen(p * vec2(24.0, 120.0));
    vec3 c = mix(jetzt, farbe, smoothstep(0.30, 0.38, f));
    if (uTippZeit < 1.0) { c += 0.5 * (1.0 - smoothstep(0.0, 0.02, abs(kreis))) * (1.0 - uTippZeit); }
    return vec4(c, uhr(f + korn()));
}`
        },
        {
            // a fogged-up window with drops; moving (or a finger = tap) wipes it clear, it fogs up again.
            // alpha = how clear the glass is
            id: 'freiwischen', n: 'Scheibe wischen', bild: '🌫️', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    float klar = max(merk(uv), 0.88 * umfeld(uv, 0.008).x);
    klar = max(klar - dt / 10.0, regung(uv, 0.07));
    if (uTippZeit < 0.5 && length((uv - uTipp) * vec2(uSeite, 1.0)) < 0.10) { klar = 1.0; }
    vec2 p = uv * vec2(uSeite, 1.0);
    // the picture behind fogged glass: blurred and milky
    vec3 w = jetzt;
    for (int i = 0; i < 8; i++) {
        float k = float(i) * 0.7854;
        w += bild(uv + vec2(cos(k) / uSeite, sin(k)) * 0.036).rgb;
    }
    for (int i = 0; i < 4; i++) {
        float k = float(i) * 1.5708 + 0.4;
        w += bild(uv + vec2(cos(k) / uSeite, sin(k)) * 0.017).rgb;
    }
    vec3 nebel = mix(w / 13.0, vec3(0.84, 0.88, 0.92), 0.52 + 0.14 * (fbm(p * 3.0) - 0.5));
    // drops: little lenses that show the room upside down
    vec2 g = p * 20.0, zelle = floor(g), v = fract(g) - (0.3 + 0.4 * zufall2(zelle));
    float gross = step(0.6, zufall(zelle + 3.1)) * (0.10 + 0.20 * zufall(zelle + 7.7));
    float r = length(v) / max(gross, 0.001);
    if (r < 1.0) {
        vec3 linse = bild(uv - v * vec2(0.012 / uSeite, 0.012) * 9.0).rgb * (1.0 - 0.45 * smoothstep(0.55, 1.0, r));
        linse += 0.7 * (1.0 - smoothstep(0.0, 0.3, length(v / gross - vec2(-0.35, 0.4))));
        nebel = mix(nebel, linse, 1.0 - smoothstep(0.85, 1.0, r));
    }
    float frei = smoothstep(0.30, 0.55, klar);
    vec3 c = mix(nebel, jetzt, frei);
    c += 0.10 * frei * (1.0 - frei) * 4.0;                                   // the wet rim of the wiped part
    return vec4(c, uhr(klar + korn()));
}`
        },
        {
            // thick snow lies on the picture, deepest at the edges; moving brushes it away, it grows back.
            // alpha = how much is brushed away
            id: 'schneewischen', n: 'Schnee wischen', bild: '☃️', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    float weg = max(merk(uv), 0.88 * umfeld(uv, 0.008).x);
    weg = max(weg - dt / 8.0, regung(uv, 0.07));
    vec2 p = mitte(uv), q = abs(uv - 0.5) * 2.0;
    float rand = pow(pow(q.x, 3.0) + pow(q.y, 3.0), 1.0 / 3.0);              // 0 in the middle, 1 at the edge
    float hoch = smoothstep(0.34, 0.88, rand + 0.6 * (fbm(p * 4.5 + 3.0) - 0.5));
    float tiefe = hoch - 1.3 * weg;                                          // snow depth
    float decke = smoothstep(0.02, 0.09, tiefe);
    vec3 schnee = mix(vec3(0.76, 0.85, 0.98), vec3(1.0), smoothstep(0.3, 0.7, fbm(p * 12.0 + 7.0)));
    schnee = mix(vec3(0.70, 0.82, 0.97), schnee, smoothstep(0.05, 0.45, tiefe));
    // glitter
    vec2 g = p * 55.0, z = zufall2(floor(g));
    float funkel = step(0.90, z.x) * pow(max(sin(uZeit * (1.5 + 3.0 * z.y) + z.x * 70.0), 0.0), 10.0);
    schnee += funkel * (1.0 - smoothstep(0.0, 0.35, length(fract(g) - 0.5)));
    // frost crystals grow in front of the snow, and the snow throws a little shadow
    float nah = (1.0 - smoothstep(0.0, 0.16, -tiefe)) * (1.0 - decke);
    float kristall = pow(1.0 - abs(2.0 * rauschen(p * 34.0) - 1.0), 3.0);
    vec3 c = jetzt * (1.0 - 0.22 * nah);
    c = mix(c, vec3(0.90, 0.96, 1.0), nah * (0.18 + 0.7 * kristall));
    return vec4(mix(c, schnee, decke), uhr(weg + korn()));
}`
        },
        {
            // whatever moves catches fire: the heat rises, flickers and burns out. alpha = heat
            id: 'feuerhaende', n: 'Feuer-Hände', bild: '🔥', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    vec2 p = uv * vec2(uSeite, 1.0);
    float zappel = rauschen(p * 8.0 + vec2(0.0, -uZeit * 1.8)) - 0.5;
    vec2 q = uv - vec2(zappel * 0.5 / uSeite, 0.40) * dt;
    vec2 e = max(1.0, uGroesse.y / 400.0) * PX;
    float h = 0.4 * merk(q) + 0.15 * (merk(q + vec2(e.x, 0.0)) + merk(q - vec2(e.x, 0.0)) + merk(q + vec2(0.0, e.y)) + merk(q - vec2(0.0, e.y)));
    float kuehl = 0.6 + 2.4 * rauschen(p * 13.0 + vec2(0.0, -uZeit * 2.6));
    h = h * exp(-dt * kuehl) - dt * 0.10;
    h = max(h, regung(uv, 0.07) * (0.75 + 0.25 * rauschen(p * 30.0 + uZeit * 3.0)));
    vec3 feuer = clamp(vec3(h * 2.6, h * 2.4 - 0.7, h * 2.4 - 1.55), 0.0, 1.0);
    vec3 c = mix(jetzt * vec3(0.80, 0.72, 0.70), feuer, 0.94 * smoothstep(0.05, 0.45, h));
    c += feuer * 0.25 * h;
    return vec4(c, uhr(h + korn()));
}`
        },
        {
            // moving sprays stardust: stars light up where something moved, sink slowly and twinkle.
            // alpha = how much dust; the grid of stars sinks at the same speed as the dust
            id: 'sternenstaub', n: 'Sternenstaub', bild: '✨', rueck: true, verlauf: true,
            frag: HILFE + `
vec3 sterne(vec2 uv, float n, float lage, float fall){
    vec2 g = vec2(uv.x * uSeite, uv.y + fall * uZeit) * n + lage;
    vec2 i = floor(g), z = zufall2(i + lage), o = 0.3 + 0.4 * z;
    float d = merk(vec2((i.x + o.x - lage) / n / uSeite, (i.y + o.y - lage) / n - fall * uZeit));
    float blink = 0.6 + 0.4 * sin(uZeit * (2.5 + 4.0 * z.x) + z.y * 40.0);
    float gr = smoothstep(0.06, 0.45, d) * blink * (0.45 + 0.55 * zufall(i + 5.3));
    vec2 v = fract(g) - o;
    float lang = 0.30 * gr + 0.001;
    float kern = exp(-dot(v, v) / (0.006 * gr + 0.0001));
    float strahl = max(0.0, 1.0 - abs(v.x) / lang) * exp(-abs(v.y) * 45.0) + max(0.0, 1.0 - abs(v.y) / lang) * exp(-abs(v.x) * 45.0);
    vec3 ton = mix(vec3(1.0, 0.86, 0.45), vec3(1.0, 0.62, 0.90), step(0.6, z.y));
    ton = mix(ton, vec3(0.70, 0.90, 1.0), step(0.82, z.x));
    return ton * gr * (1.3 * kern + 0.9 * strahl);
}
vec4 effekt(vec2 uv){
    float dt = takt(), fall = 0.11;
    vec3 jetzt = bild(uv).rgb;
    vec2 q = uv + vec2(sin(uv.y * 23.0 + uZeit * 1.3) * 0.02 / uSeite, fall) * dt;
    float s = merk(q) * exp(-dt / 2.4) - dt * 0.02;
    s = max(s, regung(uv, 0.07));
    vec3 c = jetzt * mix(vec3(1.0), vec3(0.72, 0.70, 0.88), smoothstep(0.0, 0.6, s));
    c += vec3(0.06, 0.04, 0.10) * s;
    c += sterne(uv, 12.0, 0.0, fall) + sterne(uv, 21.0, 17.3, fall);
    return vec4(c, uhr(s + korn()));
}`
        },
        {
            // moving makes waves: rings run away from what moved and the picture wobbles like water.
            // alpha = wave energy; it spreads with a soft slope, and the rings are its lines of equal height
            id: 'planschen', n: 'Planschen', bild: '💦', rueck: true, verlauf: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    float s = max(0.5 * dt, 1.5 * PX.y);
    vec4 um = umfeld(uv, s);
    float e0 = merk(uv);
    float e = max(e0, exp(-s / 0.17) * um.x);
    e = max(e * exp(-dt / 1.4) - dt * 0.015, regung(uv, 0.07));
    float glatt = 0.4 * e0 + 0.6 * um.w, st = length(um.yz);
    vec2 richt = st > 0.003 ? um.yz / st : vec2(0.0);
    float phase = log(glatt + 0.03) * 10.0 + uZeit * 14.0;
    float kraft = smoothstep(0.04, 0.3, glatt) * (1.0 - 0.6 * smoothstep(0.8, 1.0, glatt));
    vec3 c = bild(uv + richt * sin(phase) * 0.014 * kraft / vec2(uSeite, 1.0)).rgb;
    c = mix(c, c * vec3(0.70, 0.95, 1.12) + vec3(0.0, 0.03, 0.07), 0.6 * kraft);
    c += 0.35 * kraft * pow(max(sin(phase + 0.9), 0.0), 8.0);
    return vec4(c, uhr(e + korn()));
}`
        },
        {
            // the photo from the start lies on top, faded like an old print; moving rubs it away and the
            // live picture comes through. Tap = new photo, everything covered again. alpha = how much is rubbed away
            id: 'radierer', n: 'Zauber-Radierer', bild: '🧽', rueck: true, verlauf: true, halt: true,
            frag: HILFE + `
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb, fest = texture2D(uHalt, uv).rgb;
    fest = mix(fest, vec3(hell(fest)) * vec3(1.08, 0.97, 0.78), 0.62) * 0.92 + 0.05;
    float weg = max(merk(uv), 0.88 * umfeld(uv, 0.008).x);
    weg = max(weg - dt / 45.0, regung(uv, 0.08));
    if (uTippZeit < 0.2) { weg = 0.0; }
    float frei = smoothstep(0.30, 0.46, weg);
    vec3 c = mix(fest, jetzt, frei);
    c = mix(c, vec3(1.0, 0.98, 0.93), 0.55 * smoothstep(0.20, 0.30, weg) * (1.0 - frei));   // rubbed thin at the rim
    float blitz = 1.0 - smoothstep(0.0, 0.3, uTippZeit);
    return vec4(c + 0.5 * blitz, uhr(weg + korn()));
}`
        },
        {
            // left half: the photo of the last tap. Right half: live. Stand left, tap, walk over - twins.
            // The seam shows for a moment after each photo, then it is invisible
            id: 'zwillingstrick', n: 'Zwillings-Trick', bild: '👫', halt: true,
            frag: `
vec4 effekt(vec2 uv){
    vec3 jetzt = bild(uv).rgb, fest = texture2D(uHalt, uv).rgb;
    float live = smoothstep(0.485, 0.515, uv.x);
    vec3 altes = mix(fest, vec3(hell(fest)) * vec3(0.86, 0.94, 1.08), 0.45);
    vec3 c = mix(altes, jetzt, live);
    c = mix(c, vec3(1.0, 0.82, 0.25), 1.0 - smoothstep(0.0015, 0.0045, abs(uv.x - 0.5) * uSeite));
    float z = min(uZeit, uTippZeit);
    float naht = (1.0 - smoothstep(0.003, 0.006, abs(uv.x - 0.5) * uSeite)) * step(0.5, fract(uv.y * 12.0 - z * 0.7));
    c = mix(c, vec3(1.0), 0.85 * naht * (1.0 - smoothstep(1.3, 2.6, z)));
    float blitz = (1.0 - smoothstep(0.0, 0.3, uTippZeit)) * (1.0 - live);
    return vec4(c + 0.65 * blitz, 1.0);
}`
        },
        {
            // every tap throws a splat of paint (a new colour each time) with drops around it and drips that
            // grow; all paint slides down slowly and leaves at the bottom. Before the first tap one splat lands
            // by itself. alpha = which paint lies here (0 = none, k / 8 = colour k); it is only read at pixel
            // centres and moved by whole pixels, so the numbers never mix
            id: 'farbkleckse', n: 'Farb-Kleckse', bild: '🍅', rueck: true,
            frag: HILFE + `
float kode(vec2 q){
    if (q.y > 1.0 || q.y < 0.0 || q.x < 0.0 || q.x > 1.0 || (q.x < 2.0 * PX.x && q.y < 2.0 * PX.y)) { return 0.0; }
    return floor(texture2D(uVorher, q).a * 8.0 + 0.5);
}
float da(vec2 q){ return step(0.5, kode(q)); }
// distance to the newest splat (< 0 inside). p = place relative to its middle, t = its age
float klecks(vec2 p, float nr, float t){
    float R = 0.15 * (0.85 + 0.3 * zufall(vec2(nr, 1.0))) * (0.5 + 0.5 * smoothstep(0.0, 0.16, t));
    vec2 k = normalize(p + vec2(0.00001, 0.0));
    float rand = 0.60 + 0.36 * rauschen(k * 2.3 + nr * 7.3) + 0.34 * pow(rauschen(k * 6.0 + nr * 3.1), 3.0);
    float d = length(p) - R * rand;
    for (int i = 0; i < 7; i++) {                                           // drops that flew further
        vec2 z = zufall2(vec2(float(i) + 0.5, nr + 2.0));
        float w = z.x * TAU;
        d = min(d, length(p - vec2(cos(w), sin(w)) * R * (1.2 + 0.7 * z.y)) - R * (0.04 + 0.11 * zufall(vec2(nr, float(i)))));
    }
    float wachs = 0.45 + 0.55 * (1.0 - exp(-t / 3.5));
    for (int i = 0; i < 4; i++) {                                           // drips
        vec2 z = zufall2(vec2(nr * 1.7 + 0.3, float(i) + 3.5));
        float x = (float(i) - 1.5 + (z.x - 0.5) * 0.8) * 0.26 * R, breit = R * (0.045 + 0.05 * z.y);
        float lang = R * (0.9 + 1.5 * z.y) * wachs;
        d = min(d, length(p - vec2(x, clamp(p.y, -lang, 0.0))) - breit);
        d = min(d, length(p - vec2(x, -lang)) - breit * 1.45);
    }
    return d;
}
vec4 effekt(vec2 uv){
    float dt = takt();
    vec3 jetzt = bild(uv).rgb;
    float tempo = 0.012 * uGroesse.y;                                       // sliding down, pixels per second
    float k = kode(uv + vec2(0.0, floor(uZeit * tempo) - floor((uZeit - dt) * tempo)) * PX);
    float t = min(uTippZeit, uZeit);
    vec2 ort = uTippZahl < 0.5 ? vec2(0.27, 0.70) : uTipp;
    float tief = (floor(uZeit * tempo) - floor((uZeit - t) * tempo)) / uGroesse.y;
    if (t < 14.0 && klecks((uv - ort) * vec2(uSeite, 1.0) + vec2(0.0, tief), uTippZahl, t) < 0.0) { k = mod(uTippZahl, 7.0) + 1.0; }
    // the look: soft edge, light from the top left, a shadow on the picture
    float r = floor(max(1.0, 0.0035 * uGroesse.y) + 0.5);
    vec2 a = vec2(r, 0.0) * PX, b = vec2(0.0, r) * PX, d = vec2(r, r) * PX, d2 = vec2(-r, r) * PX;
    float k1 = kode(uv + a), k2 = kode(uv - a), k3 = kode(uv + b), k4 = kode(uv - b);
    float k5 = kode(uv + d), k6 = kode(uv - d), k7 = kode(uv + d2), k8 = kode(uv - d2);
    float voll = (2.0 * step(0.5, k) + step(0.5, k1) + step(0.5, k2) + step(0.5, k3) + step(0.5, k4)
                + step(0.5, k5) + step(0.5, k6) + step(0.5, k7) + step(0.5, k8)) / 10.0;
    float kk = max(max(max(k, k1), max(k2, k3)), max(max(k4, k5), max(max(k6, k7), k8)));
    float hell1 = da(uv + 2.0 * d2), hell2 = da(uv + 4.0 * d2), dunkel1 = da(uv - 2.0 * d2), dunkel2 = da(uv - 4.0 * d2);
    float lichtseite = 1.0 - 0.5 * (hell1 + hell2), schattenseite = 1.0 - 0.5 * (dunkel1 + dunkel2);
    vec3 farbe = hsv2rgb(vec3(fract(kk * 0.381966 + 0.55), 0.82, 1.0));
    farbe = farbe * (0.92 + 0.10 * lichtseite - 0.32 * schattenseite) + 0.45 * lichtseite * (1.0 - schattenseite);
    vec3 c = jetzt * (1.0 - 0.30 * hell1);
    c = mix(c, farbe, smoothstep(0.35, 0.65, voll));
    return vec4(c, uhr(k / 8.0));
}`
        },
        {
            // the room is almost black; a torch beam shows the picture. It glides to where you tap; without a
            // tap (and 7 s after one) it wanders by itself. The place of the beam is kept in the alpha of the
            // pixels 1..4 of the bottom row (16 bit each way), pixel 5 says "there is a place", pixel 0 is the clock
            id: 'taschenlampe', n: 'Taschenlampe', bild: '🔦', rueck: true,
            frag: `
float lies(float nr){ return texture2D(uVorher, vec2(nr + 0.5, 0.5) * PX).a; }
vec4 effekt(vec2 uv){
    float dt = clamp(fract(uZeit * 4.0 - lies(0.0)) * 0.25, 0.008, 0.1);
    vec2 ort = vec2(lies(1.0) + lies(2.0) / 255.0, lies(3.0) + lies(4.0) / 255.0);
    vec2 streif = 0.5 + vec2(0.30 * sin(uZeit * 0.63), 0.24 * sin(uZeit * 0.89 + 1.3));
    vec2 ziel = (uTippZahl > 0.5 && uTippZeit < 7.0) ? uTipp : streif;
    ort = lies(5.0) > 0.5 ? ort + (ziel - ort) * (1.0 - exp(-dt / 0.22)) : ziel;
    ort = clamp(ort, 0.0, 1.0);
    vec2 zitter = 0.004 * vec2(sin(uZeit * 5.3), cos(uZeit * 4.1));
    float d = length((uv - ort - zitter) * vec2(uSeite, 1.0)) / (0.28 * min(1.0, uSeite * 1.15));
    float licht = (1.0 - smoothstep(0.68, 1.0, d)) * (0.85 + 0.35 * exp(-d * d * 4.0));
    licht += 0.10 * (1.0 - smoothstep(0.0, 0.05, abs(d - 0.84)));
    vec3 c = bild(uv).rgb * (vec3(0.03, 0.04, 0.075) + vec3(1.10, 1.04, 0.88) * licht);
    c += vec3(0.05, 0.045, 0.03) * exp(-d * 1.6);
    float a = 1.0;
    if (gl_FragCoord.y < 1.0 && gl_FragCoord.x < 6.0) {
        float nr = floor(gl_FragCoord.x);
        if (nr < 0.5) { a = fract(uZeit * 4.0); }
        else if (nr < 1.5) { a = floor(ort.x * 255.0) / 255.0; }
        else if (nr < 2.5) { a = fract(ort.x * 255.0); }
        else if (nr < 3.5) { a = floor(ort.y * 255.0) / 255.0; }
        else if (nr < 4.5) { a = fract(ort.y * 255.0); }
    }
    return vec4(c, a);
}`
        }
    ]);
})();
