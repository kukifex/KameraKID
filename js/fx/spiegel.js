/* KameraKID - effects of group "spiegel" (Spiegel und Vervielfacher). */
(function () {
    'use strict';

    // The four simple mirrors share one shader text. achse: 'x' or 'y'; seite: -1 keeps the left / lower part,
    // +1 the right / upper part; farbe: colour of the shiny seam. The seam follows the last tap.
    function spiegel(achse, seite, farbe) {
        var quer = achse === 'x' ? 'y' : 'x';
        return `
vec4 effekt(vec2 uv){
    float a = clamp(uTipp.${achse}, 0.2, 0.8);
    float d = uv.${achse} - a;
    vec2 q = uv;
    q.${achse} = a + (${seite.toFixed(1)}) * abs(d);
    vec3 c = bildSp(q).rgb;
    float weit = abs(d) * ${achse === 'x' ? 'uSeite' : '1.0'};
    float w = max(0.0035, 1.2 * PX.y);
    float naht = 1.0 - smoothstep(w * 0.5, w, weit);
    float schein = 1.0 - smoothstep(0.0, 0.03, weit);
    float glanz = 0.65 + 0.35 * sin(uv.${quer} * 11.0 - uZeit * 2.5);
    vec3 f = vec3(${farbe});
    c += f * schein * 0.12;
    c = mix(c, f * glanz + 0.2, naht * 0.9);
    return vec4(c, 1.0);
}`;
    }

    window.KK.fx.reg('spiegel', [
        {
            id: 'kaleidoskop', n: 'Kaleidoskop', bild: '❄️',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float r = length(p);
    float keil = TAU / 6.0;
    // angle measured from "up"; a mirror line runs straight up, so the face in the middle of the
    // picture comes out whole (symmetric) in every second wedge
    float a = abs(mod(atan(p.x, p.y) + keil * 0.5, keil) - keil * 0.5);
    float gross = 1.45 + 0.08 * sin(uZeit * 0.6);
    vec2 q = r * gross * vec2(sin(a), cos(a)) + vec2(0.0, -0.3);
    vec3 c = bildSp(zurueck(q)).rgb;
    c *= 0.92 + 0.08 * smoothstep(0.0, 0.05, r * sin(a));
    return vec4(c, 1.0);
}`
        },
        { id: 'spiegellinks', n: 'Spiegel links', bild: '👈', frag: spiegel('x', -1, '1.0, 0.85, 0.35') },
        { id: 'spiegelrechts', n: 'Spiegel rechts', bild: '👉', frag: spiegel('x', 1, '0.4, 0.9, 1.0') },
        { id: 'spiegeloben', n: 'Spiegel oben', bild: '👆', frag: spiegel('y', 1, '1.0, 0.5, 0.8') },
        { id: 'spiegelunten', n: 'Spiegel unten', bild: '👇', frag: spiegel('y', -1, '0.55, 1.0, 0.5') },
        {
            id: 'vierfach', n: 'Vierfach-Spiegel', bild: '🍀',
            frag: `
vec4 effekt(vec2 uv){
    vec2 m = clamp(uTipp, 0.25, 0.75);
    vec2 d = uv - m;
    // the upper right quarter, four times
    vec3 c = bildSp(vec2(m.x + abs(d.x), m.y + abs(d.y))).rgb;
    float w = max(0.0035, 1.2 * PX.y);
    float weit = min(abs(d.x) * uSeite, abs(d.y));
    float naht = 1.0 - smoothstep(w * 0.5, w, weit);
    float glanz = 0.7 + 0.3 * sin((uv.x + uv.y) * 14.0 - uZeit * 2.5);
    c = mix(c, vec3(1.0, 1.0, 0.9) * glanz + 0.1, naht * 0.9);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'drehkaleidoskop', n: 'Dreh-Kaleidoskop', bild: '🌸',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float r = length(p);
    float keil = TAU / 12.0;
    float a = abs(mod(atan(p.y, p.x) + uZeit * 0.22, keil) - keil * 0.5);
    float w = a + uZeit * 0.13;                                   // the piece that is looked at turns as well
    vec2 wander = vec2(0.14 * sin(uZeit * 0.31), 0.05 + 0.10 * cos(uZeit * 0.23));
    vec2 q = r * 1.25 * vec2(cos(w), sin(w)) + wander;
    vec3 c = bildSp(zurueck(q)).rgb;
    c *= 0.86 + 0.14 * smoothstep(0.0, keil * 0.5, a);            // every wedge a little darker on one side
    c *= 1.0 - 0.25 * smoothstep(0.45, 0.95, r);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'vierkameras', n: 'Vier Kameras', bild: '4️⃣',
            frag: `
vec4 effekt(vec2 uv){
    vec2 f = fract(uv * 2.0);
    vec3 c = bild(f).rgb;
    // four screens with round corners on a dark wall
    vec2 h = vec2(uSeite, 1.0) * 0.25;
    vec2 l = (f - 0.5) * 2.0 * h;
    float ecke = 0.035;
    vec2 e = abs(l) - (h - 0.012 - ecke);
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - ecke;
    float aa = max(0.003, 1.5 * PX.y);
    c *= 0.75 + 0.25 * smoothstep(0.0, 0.02, -d);
    c = mix(c, vec3(0.07, 0.07, 0.1), smoothstep(-aa, 0.0, d));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'neunkameras', n: 'Neun Kameras', bild: '9️⃣',
            frag: `
vec4 effekt(vec2 uv){
    vec2 g = uv * 3.0;
    vec2 z = floor(g), f = fract(g);
    vec3 c = bild(f).rgb;
    float nr = z.x + (2.0 - z.y) * 3.0;                 // 0..8, reading order
    float ton = (nr - 4.0) / 9.0;                       // the middle one keeps its colours
    vec3 hsv = rgb2hsv(c);
    hsv.x = fract(hsv.x + ton + 1.0);
    hsv.y = min(1.0, hsv.y * 1.25 + 0.06 * abs(sign(ton)));
    c = hsv2rgb(hsv);
    c = mix(c, c * hsv2rgb(vec3(fract(ton + 1.08), 0.55, 1.0)) * 1.25, 0.35 * abs(sign(ton)));
    float rand = min(min(f.x, 1.0 - f.x) * uSeite, min(f.y, 1.0 - f.y)) / 3.0;
    float w = max(0.004, 1.2 * PX.y);
    c = mix(vec3(1.0), c, smoothstep(w * 0.5, w, rand));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'hundertkameras', n: 'Hundert Kameras', bild: '💯',
            frag: `
vec4 effekt(vec2 uv){
    // 10 x 10: with the same number of rows and columns every tile has the shape of the picture
    vec2 g = uv * 10.0;
    vec2 z = floor(g), f = fract(g);
    // a tap makes the tiles turn over once, one after the other, starting at the finger
    float weit = length((z + 0.5 - uTipp * 10.0) * vec2(uSeite, 1.0)) / 10.0;
    float ph = clamp((uTippZeit - weit * 1.1) / 0.6, 0.0, 1.0);
    float k = cos(TAU * ph);
    k = abs(k) < 0.03 ? 0.03 : k;
    f.x = 0.5 + (f.x - 0.5) / k;
    vec3 c = bild(f).rgb * (0.55 + 0.45 * abs(k));
    // a light wanders over the wall of pictures
    c *= 0.9 + 0.2 * smoothstep(0.6, 1.0, sin((z.x + z.y) * 0.45 - uZeit * 1.6));
    float rand = min(min(f.x, 1.0 - f.x) * uSeite * abs(k), min(f.y, 1.0 - f.y)) / 10.0;
    float w = max(0.0018, 0.8 * PX.y);
    c = mix(vec3(0.10, 0.11, 0.18), c, smoothstep(w * 0.4, w, rand));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'kopfueber', n: 'Kopfüber', bild: '🙃',
            frag: `
vec4 effekt(vec2 uv){
    // half a turn; a tap sends the picture once round and it lands on its head again
    float s = clamp(uTippZeit / 0.9, 0.0, 1.0);
    s = s * s * (3.0 - 2.0 * s);
    vec2 q = dreh(PI + TAU * s) * mitte(uv);
    q *= 1.0 + 0.35 * sin(PI * s);
    return vec4(bildSp(zurueck(q)).rgb, 1.0);
}`
        },
        {
            id: 'drehscheibe', n: 'Drehscheibe', bild: '💿',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float r = length(p);
    // turns like a record; a tap gives it one fast extra round
    float s = clamp(uTippZeit / 1.4, 0.0, 1.0);
    float schub = 1.0 - (1.0 - s) * (1.0 - s) * (1.0 - s);
    vec2 q = dreh(uZeit * 0.45 + TAU * schub) * p;
    vec3 c = bildSp(zurueck(q)).rgb;
    c *= 1.0 - 0.3 * smoothstep(0.5, 0.95, r);          // the corners (mirrored filling) a little darker
    return vec4(c, 1.0);
}`
        },
        {
            id: 'bienenauge', n: 'Bienenauge', bild: '🐝',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float n = 6.5;                                      // facets over the height of the picture
    vec2 g = p * n;
    vec2 s = vec2(1.0, 1.7320508);
    vec2 a = mod(g, s) - s * 0.5;
    vec2 b = mod(g - s * 0.5, s) - s * 0.5;
    vec2 l = dot(a, a) < dot(b, b) ? a : b;             // place inside the facet, 0 = its middle
    vec2 z = (g - l) / n;                               // middle of the facet in the picture
    float rand = 0.5 - max(abs(l.x), dot(abs(l), vec2(0.5, 0.8660254)));
    // every facet is a small lens: it sees a wider piece of the picture around its own middle
    vec2 q = z + l / n * 3.4 * (1.0 + 0.6 * dot(l, l));
    vec3 c = bild(zurueck(q)).rgb;
    c *= 0.5 + 0.5 * smoothstep(0.0, 0.2, rand);
    c = mix(vec3(0.07, 0.05, 0.02), c, smoothstep(0.015, 0.05, rand));
    c += vec3(0.22) * (1.0 - smoothstep(0.02, 0.13, length(l - vec2(-0.15, 0.19))));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'puzzle', n: 'Puzzle', bild: '🧩',
            frag: `
vec2 N;         // pieces per row, per column
vec2 S;         // size of one piece (picture height = 1)
float R;        // radius of a knob

// Outline of a piece, negative inside. l = place relative to the lower left corner, in pieces.
// Every piece has a knob on the right and on top and a hole on the left and below, so each fits everywhere.
// loch = how much of the left / lower hole is there (none at the edge of the picture).
float form(vec2 l, vec2 loch){
    vec2 b = abs((l - 0.5) * S) - 0.5 * S;
    float kasten = max(b.x, b.y);
    float kr = length((l - vec2(1.0, 0.5)) * S - vec2(R * 0.5, 0.0)) - R;
    float ko = length((l - vec2(0.5, 1.0)) * S - vec2(0.0, R * 0.5)) - R;
    float ll = length((l - vec2(0.0, 0.5)) * S - vec2(R * 0.5, 0.0)) - R * loch.x + (1.0 - step(0.001, loch.x));
    float lu = length((l - vec2(0.5, 0.0)) * S - vec2(0.0, R * 0.5)) - R * loch.y + (1.0 - step(0.001, loch.y));
    return min(min(max(max(kasten, -ll), -lu), kr), ko);
}
vec2 zelle(float i){ float y = floor((i + 0.5) / N.x); return vec2(i - y * N.x, y); }
// swap number j of this round: two different places a and b
void paar(float j, float saat, out float a, out float b){
    float n = N.x * N.y;
    a = min(n - 1.0, floor(zufall(vec2(j * 7.0 + 1.3, saat)) * n));
    b = mod(a + 1.0 + min(n - 2.0, floor(zufall(vec2(j * 5.0 + 4.1, saat + 9.7)) * (n - 1.0))), n);
}
vec4 effekt(vec2 uv){
    N = uSeite > 1.0 ? vec2(4.0, 3.0) : vec2(3.0, 4.0);
    S = vec2(uSeite, 1.0) / N;
    R = 0.17 * min(S.x, S.y);
    // A round has 18 steps: 8 swaps, a rest, the same 8 swaps backwards, a rest with the whole picture.
    // It starts shuffled; a tap shuffles anew.
    float dauer = 1.5;
    float t = mix(uZeit, uTippZeit, step(0.5, uTippZahl));
    float schritt = floor(t / dauer) + 9.0;
    float f = fract(t / dauer);
    float runde = floor(schritt / 18.0);
    float n = schritt - runde * 18.0;
    float saat = uZufall * 50.0 + uTippZahl * 3.7 + runde * 1.3;
    float q = n < 8.5 ? n : 17.0 - n;                    // swaps in force before this step
    float j = n < 8.5 ? n : 16.0 - n;                    // the swap of this step
    float ruhe = (abs(n - 8.0) < 0.5 || n > 16.5) ? 1.0 : 0.0;
    float a, b;
    paar(j, saat, a, b);
    float e = smoothstep(0.12, 0.8, f);
    vec2 za = zelle(a), zb = zelle(b);
    vec2 weg = zb - za;
    vec2 bogen = normalize(vec2(-weg.y, weg.x)) * 0.32 * sin(PI * e);
    vec2 pa = mix(za, zb, e) + bogen, pb = mix(zb, za, e) - bogen;
    float hub = 1.0 + 0.12 * sin(PI * e);
    float pop = max(0.03, smoothstep(0.0, 0.35, uTippZeit));

    vec2 g = uv * N;
    float platz = -1.0, d = 1.0, oben = 0.0, schatten = 0.0;
    vec2 l = vec2(0.0);
    vec2 la = (g - pa - 0.5) / (hub * pop) + 0.5, lb = (g - pb - 0.5) / (hub * pop) + 0.5;
    vec2 ha = step(0.5, za), hb = step(0.5, zb);
    vec2 lochA = mix(ha, hb, e), lochB = mix(hb, ha, e);
    float da = form(la, lochA), db = form(lb, lochB);
    if (ruhe < 0.5 && da < 0.0) { platz = a; l = la; d = da; oben = 1.0; }
    else if (ruhe < 0.5 && db < 0.0) { platz = b; l = lb; d = db; oben = 1.0; }
    else {
        vec2 c0 = floor(g);
        for (int i = 0; i < 3; i++) {
            vec2 c = c0 - (i == 1 ? vec2(1.0, 0.0) : (i == 2 ? vec2(0.0, 1.0) : vec2(0.0)));
            float nr = c.x + c.y * N.x;
            vec2 lc = (g - c - 0.5) / pop + 0.5;
            float dc = form(lc, step(0.5, c));
            bool frei = ruhe < 0.5 && (abs(nr - a) < 0.5 || abs(nr - b) < 0.5);
            if (dc < 0.0 && c.x > -0.5 && c.y > -0.5 && !frei) { platz = nr; l = lc; d = dc; }
        }
        if (ruhe < 0.5) {
            vec2 v = vec2(0.05, -0.07) * sin(PI * e);
            schatten = (form(la - v, lochA) < 0.0 || form(lb - v, lochB) < 0.0) ? 1.0 : 0.0;
        }
    }
    // which piece lies on that place: undo the swaps, the last one first
    float s = platz;
    for (int i = 0; i < 8; i++) {
        float k = 7.0 - float(i);
        if (k < q - 0.5) {
            float x, y;
            paar(k, saat, x, y);
            if (abs(s - x) < 0.5) { s = y; } else if (abs(s - y) < 0.5) { s = x; }
        }
    }
    vec3 brett = vec3(0.10, 0.08, 0.13) + 0.03 * sin(uv.x * 40.0 * uSeite) * sin(uv.y * 40.0);
    vec3 c = bild((zelle(s) + l) / N).rgb;
    float saum = max(0.010, 2.0 * PX.y);                 // (not "kante": that is a function of the head)
    c *= 0.5 + 0.5 * smoothstep(0.0, saum, -d);
    c += 0.10 * oben;
    float aa = max(0.002, 1.0 * PX.y);
    c = mix(brett, c, smoothstep(0.0, aa, -d) * step(-0.5, platz));
    c *= 1.0 - 0.45 * schatten * (1.0 - oben);
    return vec4(c, 1.0);
}`
        },
        {
            id: 'spiegelflur', n: 'Spiegel-Flur', bild: '🚪',
            frag: `
vec4 effekt(vec2 uv){
    float k = 0.42;                                      // every picture is this much smaller than the one around it
    // the far end of the hall swings along the lower edge, so the face in the middle stays free; a tap puts it there
    float w = uZeit * 0.3 + 1.2;
    vec2 F = vec2(0.5 + 0.42 * sin(w), 0.09 + 0.03 * sin(w * 2.3));
    if (uTippZahl > 0.5) { F = clamp(uTipp, 0.06, 0.94); }
    vec2 q = uv - F;
    vec2 raum = mix(F, 1.0 - F, step(0.0, q));
    float m = max(max(abs(q.x) / raum.x, abs(q.y) / raum.y), 1.0e-4);   // 0 at the far end, 1 at the edge
    float phase = fract(uZeit * 0.11);
    float n = clamp(floor(log(m) / log(k) + phase), 0.0, 9.0);
    float tief = n - phase;
    float s = pow(k, tief);
    vec2 src = F + q / s;
    vec3 c = bild(src).rgb;
    c = mix(c, c * vec3(0.62, 0.88, 0.84), clamp(tief * 0.16, 0.0, 0.7));          // further in: greener, darker
    // a golden frame round every picture
    float rand = min(min(src.x, 1.0 - src.x) * uSeite, min(src.y, 1.0 - src.y));
    float breit = 0.028;
    float aa = max(0.004, 1.5 * PX.y / s);
    float gold = 1.0 - smoothstep(breit - aa, breit, rand);
    vec3 rahmen = vec3(0.95, 0.72, 0.25) * (0.55 + 0.75 * sin(PI * clamp(rand / breit, 0.0, 1.0)));
    c = mix(c, rahmen, gold);
    c *= 0.6 + 0.4 * smoothstep(breit, breit + 0.035, rand) + 0.4 * gold;
    c = mix(c, vec3(1.0, 0.95, 0.75), 1.0 - smoothstep(0.0, 0.012, m));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'dreieckspiegel', n: 'Dreieck-Spiegel', bild: '🔻',
            frag: `
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float a = 0.47;                                      // side of a triangle (picture height = 1)
    float h = a * 0.8660254;
    vec2 mi = vec2(a * 0.5, h / 3.0);                    // middle of the first triangle
    vec2 q = mod(p + mi, vec2(3.0 * a, 2.0 * h));        // the pattern repeats in this box
    vec2 n1 = vec2(0.8660254, -0.5), n2 = vec2(-0.8660254, -0.5);
    float mal = 0.0;
    // fold into the first triangle: three mirrors
    for (int i = 0; i < 7; i++) {
        if (q.y < 0.0) { q.y = -q.y; mal += 1.0; }
        float d1 = dot(q, n1);
        if (d1 < 0.0) { q -= 2.0 * d1 * n1; mal += 1.0; }
        float d2 = dot(q - vec2(a, 0.0), n2);
        if (d2 < 0.0) { q -= 2.0 * d2 * n2; mal += 1.0; }
    }
    float rand = min(q.y, min(dot(q, n1), dot(q - vec2(a, 0.0), n2)));
    vec2 ziel = vec2(0.03 * sin(uZeit * 0.5), 0.06 + 0.03 * cos(uZeit * 0.37));
    vec3 c = bildSp(zurueck(ziel + (q - mi) * 1.75)).rgb;
    c *= 1.0 - 0.14 * mod(mal, 2.0);
    float w = max(0.004, 1.2 * PX.y);
    c = mix(c, vec3(0.92, 0.97, 1.0), 0.8 * (1.0 - smoothstep(w * 0.4, w, rand)));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'windrad', n: 'Windrad', bild: '🎡',
            frag: `
vec4 effekt(vec2 uv){
    float m = min(1.0, uSeite);
    vec2 p = dreh(uZeit * 0.3) * mitte(uv);
    float r = length(p);
    float k = floor(atan(p.y, p.x) / (PI * 0.5));        // which of the four wings
    vec2 q = dreh(k * PI * 0.5) * p;                     // every wing shows the same, turned a quarter further
    vec3 c = bildSp(zurueck((q - 0.25 * m) * 2.0)).rgb;
    float w = max(0.005, 1.5 * PX.y);
    float rand = min(abs(q.x), abs(q.y));
    c *= 0.8 + 0.2 * smoothstep(0.0, 0.05, abs(q.y));
    c = mix(c, vec3(1.0), 1.0 - smoothstep(w * 0.5, w, rand));
    // the hub
    c = mix(c, vec3(0.95, 0.25, 0.2), 1.0 - smoothstep(0.035 - w, 0.035, r));
    c = mix(c, vec3(1.0, 0.85, 0.3), 1.0 - smoothstep(0.016 - w * 0.6, 0.016, r));
    return vec4(c, 1.0);
}`
        },
        {
            id: 'wuerfel', n: 'Würfel', bild: '🎲',
            frag: `
vec3 rx(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 ry(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
vec4 effekt(vec2 uv){
    vec2 p = mitte(uv);
    float m = min(1.0, uSeite / 0.85);
    float h = 0.25 * m;                                  // half an edge of the cube
    float wipp = 0.022 * m * sin(uZeit * 1.7);
    // dark room with a soft light and the shadow of the cube
    vec3 c = mix(vec3(0.05, 0.04, 0.12), vec3(0.20, 0.13, 0.34), 1.0 - smoothstep(0.0, 0.9, length(p * vec2(0.8, 1.0))));
    vec2 sch = (p - vec2(0.0, -0.455 * m)) / (m * vec2(0.36 - wipp, 0.05));
    c *= 0.35 + 0.65 * smoothstep(0.3, 1.0, length(sch));
    p.y -= wipp + 0.02 * m;

    // the cube turns a little to and fro; a tap turns it one side further
    float s = clamp(uTippZeit / 0.7, 0.0, 1.0);
    s = s * s * (3.0 - 2.0 * s);
    float gier = PI * 0.25 + 0.3 * sin(uZeit * 0.6) + (uTippZahl - 1.0 + s) * PI * 0.5;
    float neig = -0.6;
    vec3 o = ry(rx(vec3(p, -3.0), -neig), -gier);
    vec3 d = ry(rx(vec3(0.0, 0.0, 1.0), -neig), -gier);
    d = mix(d, vec3(1.0e-4), step(abs(d), vec3(1.0e-4)));
    vec3 t1 = (-h - o) / d, t2 = (h - o) / d;
    vec3 tk = min(t1, t2), tg = max(t1, t2);
    float tn = max(max(tk.x, tk.y), tk.z), tf = min(min(tg.x, tg.y), tg.z);
    if (tn < tf) {
        vec3 x = (o + tn * d) / h;                       // -1..1 on the face that was hit
        vec2 f;
        vec3 nor;
        if (tk.x >= tn) { f = vec2(-sign(d.x) * x.z, x.y); nor = vec3(-sign(d.x), 0.0, 0.0); }
        else if (tk.y >= tn) { f = vec2(x.x + x.z, x.z - x.x) * 0.5; nor = vec3(0.0, -sign(d.y), 0.0); }
        else { f = vec2(sign(d.z) * x.x, x.y); nor = vec3(0.0, 0.0, -sign(d.z)); }
        vec3 b = bild(zurueck(f * 0.5 * min(1.0, uSeite))).rgb;
        vec3 nv = rx(ry(nor, gier), neig);
        float licht = 0.42 + 0.7 * max(0.0, dot(nv, normalize(vec3(-0.45, 0.75, -0.5))));
        float rand = 1.0 - max(abs(f.x), abs(f.y));
        b *= licht;
        b = mix(vec3(0.97, 0.95, 0.88) * licht, b, smoothstep(0.035, 0.05, rand));
        c = b;
    }
    return vec4(c, 1.0);
}`
        }
    ]);
})();
