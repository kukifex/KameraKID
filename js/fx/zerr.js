/* KameraKID - effects of group "zerr" (Zerrspiegel): the picture is bent, nothing is recoloured.
   Where an effect needs a surface around the picture (flag, hourglass, accordion) or a prop (magnifying
   glass, black hole) that is drawn in the shader; the camera colours themselves stay as they are. */
(function () {
    'use strict';
    window.KK.fx.reg('zerr', [
        {
            id: 'fischauge', n: 'Fischauge', bild: '🐟',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float r = length(p) / (0.39 * length(vec2(uSeite, 1.0)));       // 1 = a little inside the corners
    float f = mix(0.34, 1.0, smoothstep(0.0, 1.0, r * r));
    vec3 c = bild(zurueck(p * f)).rgb;
    c *= 1.0 - 0.75 * smoothstep(0.98, 1.3, r);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'strudel', n: 'Strudel', bild: '🌀',
            frag: `
vec4 effekt(vec2 uv){
    vec2 z = uTippZeit < 900.0 ? uTipp : vec2(0.5);
    vec2 p = (uv - z) * vec2(uSeite, 1.0);
    float w = 1.0 - smoothstep(0.0, 0.6, length(p));
    p = dreh(w * w * (5.0 + 2.0 * sin(uZeit * 1.2))) * p;
    return vec4(bild(p / vec2(uSeite, 1.0) + z).rgb, 1.0);
}`
        },
        {
            id: 'kugelbauch', n: 'Kugelbauch', bild: '🎈',
            frag: `
vec4 effekt(vec2 uv){
    vec2 z = uTippZeit < 900.0 ? uTipp : vec2(0.5, 0.56);
    vec2 q = (uv - z) * vec2(uSeite, 1.0);
    float wab = sin(uZeit * 2.6);
    vec2 form = vec2(1.0 + 0.17 * wab, 1.0 - 0.17 * wab);           // wide, tall, wide, ...
    float R = 0.30 + 0.02 * sin(uZeit * 1.1);
    if (uTippZeit < 900.0) { R *= 1.0 + 0.45 * exp(-uTippZeit * 3.0) * cos(uTippZeit * 13.0); }   // plop
    vec2 e = q / form;
    float r = length(e) / R;
    vec3 c;
    if (r < 1.0) {
        float f = mix(0.26, 1.0, r * r * r);
        c = bild(z + e * f * form / vec2(uSeite, 1.0)).rgb;
        c *= 1.0 - 0.38 * pow(r, 5.0);                              // round towards the rim
        vec2 g = e / R - vec2(-0.38, 0.42);
        c += 0.30 * (1.0 - smoothstep(0.0, 0.34, length(g)));       // shine
    } else {
        c = bild(uv).rgb * (0.80 + 0.20 * smoothstep(1.0, 1.25, r));    // shadow around the ball
    }
    return vec4(c, 1.0);
}`
        },
        {
            id: 'quetsche', n: 'Quetsche', bild: '🗜️',
            frag: `
vec4 effekt(vec2 uv){
    vec2 z = vec2(0.5, 0.56);
    vec2 q = (uv - z) * vec2(uSeite, 1.0);
    float s = clamp(length(q) / 0.50, 0.0, 1.0);
    float a = 1.6 + 0.6 * sin(uZeit * 1.7);                         // stays below 3: no folds
    float f = 1.0 + a * (1.0 - s) * (1.0 - s);
    return vec4(bild(z + q * f / vec2(uSeite, 1.0)).rgb, 1.0);
}`
        },
        {
            id: 'wackelpudding', n: 'Wackelpudding', bild: '🍮',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv) * 0.86;
    float t = uZeit;
    float h = uv.y;                                                 // the top swings more than the bottom
    vec2 d = vec2(0.0);
    d.x += 0.105 * h * sin(t * 3.4 - h * 2.0);
    d.y += 0.030 * h * sin(t * 6.8);
    d.x += 0.046 * sin(p.y * 13.0 + t * 5.0) * cos(p.x * 9.0 - t * 2.0);
    d.y += 0.046 * sin(p.x * 13.0 - t * 4.3) * cos(p.y * 9.0 + t * 2.6);
    return vec4(bild(zurueck(p + d)).rgb, 1.0);
}`
        },
        {
            id: 'wasserwellen', n: 'Wasserwellen', bild: '💧',
            frag: `
vec4 effekt(vec2 uv){
    bool tipp = uTippZeit < 900.0;
    vec2 z = tipp ? uTipp : vec2(0.5);
    float t = mod(tipp ? uTippZeit : uZeit, 4.0);                   // a new drop every four seconds
    vec2 q = (uv - z) * vec2(uSeite, 1.0);
    float d = length(q);
    float vorn = 0.05 + t * 0.30;                                   // how far the first ring has come
    float h = (1.0 - smoothstep(vorn - 0.03, vorn + 0.02, d)) * exp(-max(vorn - d, 0.0) * 1.4);
    h *= 1.0 - smoothstep(2.8, 4.0, t);
    float ph = (d - vorn) * 34.0;
    float ruhe = 0.30 / (1.0 + 3.0 * d);                            // the water never lies quite still
    float ph2 = d * 25.0 - uZeit * 5.0;
    float w = sin(ph) * h + sin(ph2) * ruhe;
    float l = cos(ph) * h + cos(ph2) * ruhe;
    vec2 dir = q / max(d, 1.0e-4);
    vec3 c = bild(uv + dir / vec2(uSeite, 1.0) * w * 0.027).rgb;
    c += 0.20 * l;                                                 // light on the slopes
    return vec4(c, 1.0);
}`
        },
        {
            id: 'langgesicht', n: 'Lang-Gesicht', bild: '🐴',
            frag: `
vec4 effekt(vec2 uv){
    float c = 0.58 + 0.05 * sin(uZeit * 0.9);                       // height that is pulled long
    float k = 0.24 + 0.08 * sin(uZeit * 1.7);                       // small = long
    float d = uv.y - c;
    float h = d > 0.0 ? 1.0 - c : c;
    float n = abs(d) / h;
    float y = c + sign(d) * h * n * (k + (1.0 - k) * n * n);
    float x = 0.5 + (uv.x - 0.5) * (1.0 + 0.22 * (1.0 - n) * (1.0 - n));    // and a little thinner
    return vec4(bildSp(vec2(x, y)).rgb, 1.0);
}`
        },
        {
            id: 'breitgesicht', n: 'Breit-Gesicht', bild: '🐸',
            frag: `
vec4 effekt(vec2 uv){
    float c = 0.5 + 0.07 * sin(uZeit * 0.8);
    float k = 0.24 + 0.08 * sin(uZeit * 1.9);
    float d = uv.x - c;
    float h = d > 0.0 ? 1.0 - c : c;
    float n = abs(d) / h;
    float x = c + sign(d) * h * n * (k + (1.0 - k) * n * n);
    float y = 0.56 + (uv.y - 0.56) * (1.0 + 0.20 * (1.0 - n) * (1.0 - n));  // and a little flatter
    return vec4(bildSp(vec2(x, y)).rgb, 1.0);
}`
        },
        {
            id: 'riesenkopf', n: 'Riesenkopf', bild: '🍭',
            frag: `
vec4 effekt(vec2 uv){
    // s = how much picture one screen step covers: 2 at the bottom (tiny), about 0.55 above (huge).
    // y is the integral of s, so the picture stays in one piece.
    float sb = 2.0, st = 0.55 + 0.05 * sin(uZeit * 1.8);
    float v0 = 0.07, v1 = 0.30, w = v1 - v0;
    float t = clamp((uv.y - v0) / w, 0.0, 1.0);
    float s = mix(sb, st, t * t * (3.0 - 2.0 * t));
    float y = sb * uv.y + (st - sb) * (w * (t * t * t - 0.5 * t * t * t * t) + max(uv.y - v1, 0.0));
    float nick = 0.025 * sin(uZeit * 2.3) * t * (uv.y - v1);        // the big head sways a little
    float x = 0.5 + (uv.x - 0.5) * min(s, 1.45) + nick;
    return vec4(bildSp(vec2(x, y)).rgb, 1.0);
}`
        },
        {
            id: 'schlangenspiegel', n: 'Schlangen-Spiegel', bild: '🐍',
            frag: `
vec4 effekt(vec2 uv){
    float ph = uv.y * TAU + uZeit * 1.1;
    float x = 0.5 + (uv.x - 0.5) * (0.78 + 0.10 * cos(ph * 2.0 + 0.6)) + 0.12 * sin(ph);
    return vec4(bildSp(vec2(x, uv.y)).rgb, 1.0);
}`
        },
        {
            id: 'schwarzesloch', n: 'Schwarzes Loch', bild: '🕳️',
            frag: `
vec4 effekt(vec2 uv){
    bool tipp = uTippZeit < 900.0;
    vec2 z = tipp ? uTipp : vec2(0.5);
    vec2 q = (uv - z) * vec2(uSeite, 1.0);
    float r = max(length(q), 1.0e-4);
    float rs = 0.095 * (1.0 + 0.07 * sin(uZeit * 2.2));             // the black disc
    if (tipp) { rs *= 0.25 + 0.75 * smoothstep(0.0, 0.5, uTippZeit); }
    float k = 3.4 * rs * rs;
    float rq = r - k / r;                                           // light is bent around the hole
    float wirbel = 1.5 * rs / max(r, rs) * (1.0 + 0.3 * sin(uZeit * 1.3));
    vec2 s = dreh(wirbel) * (q / r) * rq;
    vec3 c = bild(z + s / vec2(uSeite, 1.0)).rgb;
    c *= 0.30 + 0.70 * smoothstep(rs, rs * 2.4, r);
    float rd = (r - 1.20 * rs) / (0.17 * rs);
    float ring = exp(-rd * rd);
    float glimmen = 0.75 + 0.25 * sin(atan(q.y, q.x) * 3.0 - uZeit * 5.0);
    c += vec3(1.0, 0.86, 0.60) * ring * glimmen;
    c *= smoothstep(rs * 0.96, rs * 1.06, r);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'lupe', n: 'Lupe', bild: '🔍',
            frag: `
vec4 effekt(vec2 uv){
    vec2 sv = vec2(uSeite, 1.0);
    vec2 weg = vec2(0.47, 0.56) + vec2(0.26 * sin(uZeit * 0.7), 0.20 * sin(uZeit * 1.1 + 0.8));
    vec2 z = uTippZeit < 900.0 ? mix(uTipp, weg, smoothstep(2.5, 5.0, uTippZeit)) : weg;
    vec2 q = (uv - z) * sv;
    float r = length(q), R = 0.235 * min(1.0, uSeite * 1.12), e = 1.5 / uGroesse.y;
    vec3 c = bild(uv).rgb;
    c *= 1.0 - 0.28 * (1.0 - smoothstep(R - 0.02, R + 0.05, length(q - vec2(0.014, -0.020))));    // shadow
    // handle
    vec2 h = normalize(vec2(0.62, -0.78));
    float la = dot(q, h), qu = dot(q, vec2(-h.y, h.x));
    float griff = smoothstep(R - 0.01, R - 0.01 + e, la) * (1.0 - smoothstep(R + 0.27, R + 0.27 + e, la))
                * (1.0 - smoothstep(0.032, 0.032 + e, abs(qu)));
    vec3 holz = vec3(0.56, 0.31, 0.13) * (1.15 - 0.6 * abs(qu + 0.01) / 0.032);
    c = mix(c, holz, griff);
    // glass
    if (r < R) {
        float n = r / R;
        c = bild(z + q * mix(0.40, 0.60, n * n) / sv).rgb;
        vec2 ri = q / max(r, 1.0e-4);
        float glanz = smoothstep(0.52, 0.72, n) * (1.0 - smoothstep(0.74, 0.90, n)) * pow(max(dot(ri, normalize(vec2(-0.7, 0.7))), 0.0), 6.0);
        c += 0.42 * glanz;
    }
    // rim
    float rand = smoothstep(R - 0.028 - e, R - 0.028, r) * (1.0 - smoothstep(R, R + e, r));
    float li = pow(max(dot(q / max(r, 1.0e-4), normalize(vec2(-0.6, 0.8))), 0.0), 3.0);
    c = mix(c, mix(vec3(0.13, 0.14, 0.18), vec3(0.80, 0.83, 0.90), li), rand);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'schmelzen', n: 'Schmelzen', bild: '🍦',
            frag: `
vec4 effekt(vec2 uv){
    float x = uv.x * 24.0 * uSeite, i = floor(x);
    float a = zufall(vec2(i, 3.7)), b = zufall(vec2(i, 9.1));
    float ph = fract(uZeit * (0.10 + 0.10 * a) + b);
    float tropf = ph < 0.88 ? pow(ph / 0.88, 1.5) : 1.0 - smoothstep(0.88, 1.0, ph);   // grows, then starts again
    float nachbar = rauschen(vec2(uv.x * 4.0 * uSeite + 3.0, uZeit * 0.2));           // neighbours melt together
    float s = tropf * (0.15 + 1.1 * a * nachbar);
    s *= 0.82 + 0.18 * sin(fract(x) * PI);                          // round drops
    float y = 1.0 - (1.0 - uv.y) / (1.0 + s);                       // held at the top, runs down
    return vec4(bild(vec2(uv.x, y)).rgb, 1.0);
}`
        },
        {
            id: 'zwiebelringe', n: 'Zwiebel-Ringe', bild: '🎯',
            frag: `
vec4 effekt(vec2 uv){
    vec2 z = vec2(0.5, 0.54);
    vec2 q = (uv - z) * vec2(uSeite, 1.0);
    float b = 0.085, r = length(q) / b;
    float i = floor(r), f = fract(r);
    float ri = mod(i, 2.0) < 0.5 ? 1.0 : -1.0;
    float w = ri * (0.20 + 0.40 * (0.5 + 0.5 * sin(uZeit * 0.9 + i * 0.8)));
    vec3 c = bild(z + (dreh(w) * q) / vec2(uSeite, 1.0)).rgb;
    float e = 1.5 / (uGroesse.y * b);
    c *= 0.72 + 0.28 * smoothstep(0.0, 2.0 * e + 0.04, min(f, 1.0 - f) + (i < 0.5 && f < 0.5 ? 1.0 : 0.0));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'fahne', n: 'Fahne im Wind', bild: '🚩',
            frag: `
vec4 effekt(vec2 uv){
    float x = (uv.x - 0.10) / 0.85;                                 // 0 at the pole, 1 at the free end
    float fest = smoothstep(0.0, 0.45, x);                          // the pole holds the cloth still
    float ph = x * 8.5 - uZeit * 4.5;
    float ph2 = ph * 2.3 + 1.3 + uZeit;
    float welle = sin(ph) + 0.35 * sin(ph2);
    float y = (uv.y - 0.5) / 0.78 + 0.5 + fest * (0.050 * welle + 0.03 * sin(uZeit * 1.3));
    float falte = cos(ph) + 0.6 * cos(ph2);
    vec3 c = mix(vec3(0.82, 0.92, 1.0), vec3(0.33, 0.60, 0.95), uv.y);         // sky
    float e = 1.5 / uGroesse.y;
    float sx = abs(uv.x - 0.06) * uSeite;
    float stange = (1.0 - smoothstep(0.013, 0.013 + e, sx)) * (1.0 - smoothstep(0.955, 0.955 + e, uv.y));
    float kugel = 1.0 - smoothstep(0.030, 0.030 + e, length(vec2(sx, uv.y - 0.955)));
    c = mix(c, vec3(0.50, 0.52, 0.56) * (1.25 - 30.0 * sx), max(stange, 0.0));
    c = mix(c, vec3(1.0, 0.80, 0.20) * (1.0 - 8.0 * length(vec2(sx - 0.008, uv.y - 0.963))), kugel);
    float rand = min(min(x, 1.0 - x) * 0.85 * uSeite, min(y, 1.0 - y) * 0.78);
    vec3 tuch = bild(vec2(x, y)).rgb * clamp(1.0 + 0.30 * fest * falte, 0.45, 1.5);
    c = mix(c, tuch, smoothstep(0.0, e, rand));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'streifensalat', n: 'Streifen-Salat', bild: '🥗',
            frag: `
vec4 effekt(vec2 uv){
    float n = 9.0, i = floor(uv.y * n), f = fract(uv.y * n);
    float ri = mod(i, 2.0) < 0.5 ? 1.0 : -1.0;
    float x = uv.x + ri * (0.06 + 0.16 * (0.5 + 0.5 * sin(uZeit * 1.5 + i * 1.3)));
    vec3 c = bildSp(vec2(x, uv.y)).rgb;
    float e = 1.5 * n / uGroesse.y;
    c *= 0.70 + 0.30 * smoothstep(0.0, e + 0.05, min(f, 1.0 - f));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'gummifinger', n: 'Gummi-Finger', bild: '☝️',
            frag: `
vec4 effekt(vec2 uv){
    vec2 sv = vec2(uSeite, 1.0);
    // by itself: an unseen finger wanders around and pulls now and then
    vec2 z = vec2(0.5, 0.56) + vec2(0.37 * cos(uZeit * 0.7 + 0.9), 0.33 * sin(uZeit * 0.7 + 0.9));
    float k = 0.62 + 0.40 * (0.5 - 0.5 * cos(uZeit * 2.6));
    if (uTippZeit < 900.0) {
        float T = uTippZeit;
        float kt = smoothstep(0.0, 0.14, T) * (T < 1.0 ? 1.0 : exp(-(T - 1.0) * 1.2) * cos((T - 1.0) * 6.5));
        float m = smoothstep(4.5, 6.0, T);
        z = mix(uTipp, z, m);
        k = mix(kt, k, m);
    }
    vec2 v = (vec2(0.5, 0.56) - z) * sv * 0.95;                    // from the finger towards the middle
    float sig = max(0.20, length(v) * 1.05);                        // wide enough that nothing folds over
    vec2 q = (uv - z) * sv;
    float w = exp(-dot(q, q) / (sig * sig));
    return vec4(bild(uv + v / sv * w * k).rgb, 1.0);
}`
        },
        {
            id: 'sanduhr', n: 'Sanduhr', bild: '⏳',
            frag: `
vec4 effekt(vec2 uv){
    float a = abs(uv.y - 0.5) * 2.0;
    float taille = 0.33 + 0.07 * sin(uZeit * 1.5);
    float b = mix(taille, 1.0, pow(a, 1.7));                        // width of the picture at this height
    float x = (uv.x - 0.5) / b + 0.5;
    float d = abs(uv.x - 0.5) - 0.5 * b;                            // > 0: beside the glass
    float e = 1.5 / uGroesse.x;
    vec3 c = bild(vec2(x, uv.y)).rgb;
    float n = abs(x - 0.5) * 2.0;
    c *= 1.0 - 0.40 * pow(min(n, 1.0), 5.0) * (1.0 - a);            // round like glass where it is narrow
    vec3 hinten = mix(vec3(0.20, 0.13, 0.26), vec3(0.06, 0.05, 0.11), clamp(d * 3.0, 0.0, 1.0));
    c = mix(c, hinten, smoothstep(-e, e, d));
    float kd = d / (2.0 * e);
    c += vec3(0.50, 0.55, 0.65) * exp(-kd * kd) * (1.0 - pow(a, 6.0));     // edge of the glass
    return vec4(c, 1.0);
}`
        },
        {
            id: 'kugelwelt', n: 'Kugel-Welt', bild: '🌍',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float r = max(length(p), 1.0e-4);
    float a = atan(p.x, p.y + 1.0e-6) + uZeit * 0.22;               // 0 = straight up
    float u = fract(0.5 + a / TAU);                                 // once around = the whole width
    // the lower part of the picture (the body) becomes the ball, what is above it stands on the ball
    float rb = 0.17 * min(1.0, uSeite * 1.1), vb = 0.40, K = 3.0;
    float v = r > rb ? vb + log(r / rb) / K : vb * pow(r / rb, 1.0 / (K * vb));
    vec3 c = bild(vec2(u, v)).rgb;
    float naht = smoothstep(0.40, 0.50, abs(u - 0.5));              // where left meets right
    c = mix(c, bild(vec2(1.0 - u, v)).rgb, 0.5 * naht);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'ziehharmonika', n: 'Ziehharmonika', bild: '🎶',
            frag: `
vec4 effekt(vec2 uv){
    float zu = 0.5 - 0.5 * cos(uZeit * 1.5);                        // 0 = pulled open, 1 = pushed together
    float b = mix(0.95, 0.60, zu);                                // width of the bellows
    float tief = sqrt(1.0 - b * b);                                 // how deep the folds are
    float x = (uv.x - 0.5) / b + 0.5;
    float n = floor(3.0 * uSeite + 2.8);                           // folds over the width
    float f = fract(x * n);
    float grat = 1.0 - abs(f * 2.0 - 1.0);                          // 0 in the valley, 1 on the ridge
    float hs = 0.88 * (1.0 + 0.10 * tief * (grat * 2.0 - 1.0));     // ridges are nearer: taller
    float y = (uv.y - 0.5) / hs + 0.5;
    vec3 c = bild(vec2(x, y)).rgb;
    c *= f < 0.5 ? 1.0 + 0.28 * tief : 1.0 - 0.50 * tief;           // one side in the light, one in the shade
    c *= 1.0 - 0.35 * tief * (1.0 - grat) * (1.0 - grat);
    float e = 1.5 / uGroesse.y;
    float rand = min(min(x, 1.0 - x) * b * uSeite, min(y, 1.0 - y) * hs);
    vec3 hinten = vec3(0.10, 0.08, 0.12) * (1.4 - abs(uv.x - 0.5) * 1.6);
    c = mix(hinten, c, smoothstep(0.0, e, rand));
    return vec4(c, 1.0);
}`
        }
    ]);
})();
