/* KameraKID - t-app.js: plays the app like a child would and reports. Loaded only with index.html?test=1
   (tools\Test-Seite.ps1). Not part of the offline list. */
(function () {
    'use strict';
    var KK = window.KK, A = KK.app, F = KK.fx;
    var log = [], schlecht = 0;
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    function bis(fn, ms) {
        var t0 = Date.now();
        return new Promise(function (ja) { (function r() { if (fn()) { ja(true); } else if (Date.now() - t0 > ms) { ja(false); } else { setTimeout(r, 50); } })(); });
    }
    var buehne = KK.q('#buehne');
    function zeiger(art, x, y) {
        buehne.dispatchEvent(new PointerEvent(art, { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y }));
    }
    function wisch(x0, y0, x1, y1) {
        zeiger('pointerdown', x0, y0);
        var i; for (i = 1; i <= 6; i++) { zeiger('pointermove', x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6); }
        zeiger('pointerup', x1, y1);
    }
    function klick(el) { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    // brightness and variation of the picture that is on the canvas right now
    function bildprobe() {
        return new Promise(function (ja) {
            A.nachBild = function () {
                A.nachBild = null;
                var c = document.createElement('canvas'); c.width = 32; c.height = 24;
                var g = c.getContext('2d'); g.drawImage(A.glc, 0, 0, 32, 24);
                var d = g.getImageData(0, 0, 32, 24).data, s = 0, q = 0, i;
                for (i = 0; i < d.length; i += 4) { var v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; q += v * v; }
                var n = d.length / 4, m = s / n;
                ja({ hell: m, streu: Math.sqrt(Math.max(0, q / n - m * m)) });
            };
        });
    }

    var w = window.innerWidth, h = window.innerHeight;
    bis(function () { return A && A.st() && KK.gl.quelleDa(); }, 15000).then(function (da) {
        pruef('Kamerabild kommt an (Quelle: ' + KK.kamera.zustand + ')', da);
        return warte(400).then(bildprobe);
    }).then(function (p) {
        pruef('Bild ist nicht schwarz und nicht einfarbig', p.hell > 8 && p.streu > 4, 'hell ' + p.hell.toFixed(0) + ', Streuung ' + p.streu.toFixed(0));
        A.direkt('normal');
        return warte(200);
    }).then(function () {
        var vor = A.fx().id;
        wisch(w * 0.8, h * 0.5, w * 0.2, h * 0.5);
        return warte(700).then(function () {
            var nach = A.fx().id;
            pruef('Wischen nach links wechselt den Effekt', nach !== vor, vor + ' -> ' + nach);
            wisch(w * 0.2, h * 0.5, w * 0.8, h * 0.5);
            return warte(700).then(function () { pruef('Wischen nach rechts geht zurück', A.fx().id === vor, A.fx().id); });
        });
    }).then(function () {
        wisch(w * 0.5, h * 0.5, w * 0.53, h * 0.5);          // too short: nothing must happen
        return warte(500).then(function () { pruef('Kurzes Ziehen wechselt nicht', A.fx().id === 'normal'); });
    }).then(function () {
        var z = A.st().tipp.zahl;
        zeiger('pointerdown', w * 0.3, h * 0.4); zeiger('pointerup', w * 0.3, h * 0.4);
        return warte(150).then(function () {
            var t = A.st().tipp;
            pruef('Tippen kommt beim Effekt an', t.zahl === z + 1 && Math.abs(t.x - 0.3) < 0.01 && Math.abs(t.y - 0.6) < 0.01, 'x ' + t.x.toFixed(2) + ' y ' + t.y.toFixed(2));
        });
    }).then(function () {
        var vorne = KK.kamera.vorne, kennung = KK.kamera.kennung(), zwei = KK.kamera.zweiKameras, test = KK.kamera.zustand === 'test';
        wisch(w * 0.5, h * 0.3, w * 0.5, h * 0.7);
        return warte(1500).then(function () {
            if (test) { pruef('Wischen nach unten dreht die Kamera (Testszene)', KK.kamera.vorne !== vorne); }
            else if (zwei) { pruef('Wischen nach unten wechselt zur anderen Kamera', KK.kamera.kennung() !== kennung && KK.kamera.zustand === 'laeuft', kennung + ' -> ' + KK.kamera.kennung()); }
            else { pruef('Nur eine Kamera: Wischen nach unten lässt sie an', KK.kamera.zustand === 'laeuft'); }
            wisch(w * 0.5, h * 0.7, w * 0.5, h * 0.3);
            return warte(900);
        }).then(function () { return bis(function () { return !!KK.kamera.bild(1); }, 6000); }).then(function (ok) { pruef('Nach dem Zurückdrehen kommt wieder ein Bild', ok); });
    }).then(function () {
        var vor = KK.album.liste().length;
        klick(KK.q('#k-foto'));
        return bis(function () { return KK.album.liste().length === vor + 1; }, 4000).then(function (ok) {
            pruef('Foto-Knopf legt ein Foto ins Album', ok, ok ? '' : 'Kamera ' + KK.kamera.zustand + ', Album ' + KK.album.liste().length + ', bild ' + !!KK.kamera.bild(0) + ', Fehler ' + KK.fehler.join(' / '));
            if (!ok) { return; }
            return KK.album.hol(KK.album.liste()[0].id).then(function (b) { pruef('Foto ist ein JPEG mit Inhalt', b.size > 4000 && b.type === 'image/jpeg', Math.round(b.size / 1024) + ' KB'); });
        });
    }).then(function () {
        klick(KK.q('#k-menue'));
        return warte(2500).then(function () {
            var k = KK.qa('#m-inhalt .kachel');
            pruef('Menü zeigt eine Kachel je Effekt', KK.menue.offen && k.length >= F.liste.length, k.length + ' Kacheln, ' + F.liste.length + ' Effekte');
            var ohneBild = F.liste.filter(function (d) { return !KK.menue.hatBild(d.id); }).map(function (d) { return d.id; });
            pruef('Jeder Effekt hat sein Beispielbild', ohneBild.length === 0, ohneBild.join(', '));
            pruef('Menü zeigt das Foto', KK.qa('#m-fotos .foto').length >= 1);
            var ziel = KK.q('#m-inhalt .kachel[data-id="strudel"]');
            klick(ziel);
            return warte(800).then(function () { pruef('Kachel antippen wählt den Effekt und schließt das Menü', A.fx().id === 'strudel' && !KK.menue.offen, A.fx().id); });
        });
    }).then(function () {
        klick(KK.q('#k-menue'));
        return warte(500).then(function () {
            klick(KK.q('#m-fotos .foto'));
            return bis(function () { return !KK.q('#gross').hidden && KK.q('#g-bild').naturalWidth > 0; }, 4000);
        }).then(function (ok) {
            pruef('Foto antippen zeigt es groß', ok);
            var weg = KK.q('#g-weg');
            weg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
            return warte(400).then(function () {
                weg.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
                return warte(900);
            }).then(function () {
                pruef('Kurz auf Löschen: Foto bleibt', KK.album.liste().length === 1);
                weg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
                return warte(1300);
            }).then(function () {
                pruef('Eine Sekunde halten: Foto ist weg', KK.album.liste().length === 0);
                if (!KK.q('#gross').hidden) { klick(KK.q('#g-zu')); }
                KK.menue.zu();
                return warte(400);
            });
        });
    }).then(function () {
        // a slow swipe: both effects are on the screen and both are alive
        A.direkt('normal');
        return warte(200).then(function () {
            zeiger('pointerdown', w * 0.8, h * 0.5);
            var i; for (i = 1; i <= 5; i++) { zeiger('pointermove', w * (0.8 - 0.1 * i), h * 0.5); }
            return warte(250);
        }).then(function () { return bildprobe(); }).then(function (p) {
            pruef('Halb gewischt: Bild steht, noch kein Wechsel', p.hell > 8 && A.fx().id === 'normal');
            zeiger('pointerup', w * 0.3, h * 0.5);
            return bis(function () { return A.fx().id !== 'normal'; }, 3000);
        }).then(function () {
            pruef('Loslassen vollendet den Wechsel', A.fx().id !== 'normal', A.fx().id);
            // three quick swipes in a row must count as three
            var r = F.reihe(), von = r.indexOf(A.fx());
            wisch(w * 0.8, h * 0.5, w * 0.3, h * 0.5);
            return warte(90).then(function () { wisch(w * 0.8, h * 0.5, w * 0.3, h * 0.5); return warte(90); }).then(function () { wisch(w * 0.8, h * 0.5, w * 0.3, h * 0.5); return warte(800); })
                .then(function () { pruef('Drei schnelle Wischer = drei Effekte weiter', r.filter(F.sofort).indexOf(A.fx()) - r.filter(F.sofort).indexOf(r[von]) === 3, r[von].id + ' -> ' + A.fx().id); });
        });
    }).then(function () {
        // film: hold the photo button
        if (!KK.film.geht()) { pruef('Film: dieser Browser kann es nicht, Foto-Knopf bleibt Foto', true); return; }
        var fk = KK.q('#k-foto'), vor = KK.album.liste().length;
        fk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5 }));
        return warte(2300).then(function () {
            pruef('Foto-Knopf halten startet den Film', KK.film.laeuft);
            fk.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 5 })); klick(fk);
            return bis(function () { return KK.album.liste().length > vor; }, 12000);
        }).then(function (ok) {
            var e = KK.album.liste()[0];
            pruef('Film liegt im Album, kein zusätzliches Foto', ok && KK.album.liste().length === vor + 1 && /^video/.test(e.typ), (e && e.typ) + ' ' + KK.fehler.join(' / '));
            if (!ok) { return; }
            return KK.album.hol(e.id).then(function (b) {
                pruef('Film hat Inhalt', b.size > 20000, Math.round(b.size / 1024) + ' KB');
                klick(KK.q('#k-menue')); return warte(300);
            }).then(function () { klick(KK.q('#m-fotos .foto')); return bis(function () { return KK.q('#g-film').videoWidth > 0; }, 5000); }).then(function (da) {
                pruef('Film spielt in der großen Ansicht', da, KK.q('#g-film').videoWidth + ' x ' + KK.q('#g-film').videoHeight);
                klick(KK.q('#g-zu')); KK.menue.zu(); return KK.album.weg(e.id);
            });
        });
    }).then(function () {
        klick(KK.q('#k-menue'));
        return warte(400).then(function () { var vor = A.fx().id; klick(KK.q('.wundertuete')); return warte(800).then(function () { pruef('Überraschung wählt einen anderen Effekt', A.fx().id !== vor && !KK.menue.offen, A.fx().id); }); });
    }).then(function () {
        // every effect once in the real app: no script error, picture not black. ?teil=1/3 = only the first third
        var tl = KK.param('teil', '1/1').split('/').map(Number), liste = F.liste.filter(function (d, n) { return n % tl[1] === tl[0] - 1; }), i = 0, dunkel = [], nie = [], fehlerVor = KK.fehler.length;
        function naechster() {
            if (i >= liste.length) { return null; }
            var d = liste[i++];
            A.direkt(d.id);
            return bis(A.bereit, 8000).then(function (da) { if (!da) { nie.push(d.id); } return warte(40); }).then(bildprobe).then(function (p) { if (p.hell < 4) { dunkel.push(d.id); } return naechster(); });
        }
        return naechster().then(function () {
            pruef('Alle ' + liste.length + ' Effekte laufen in der App ohne Skriptfehler', KK.fehler.length === fehlerVor, KK.fehler.slice(fehlerVor, fehlerVor + 5).join(' | '));
            pruef('Jeder Effekt wird fertig übersetzt', nie.length === 0, nie.join(', '));
            pruef('Kein Effekt bleibt schwarz', dunkel.length === 0, dunkel.join(', '));
            pruef('Kein Effekt ist als kaputt markiert', F.liste.filter(function (d) { return d.kaputt; }).length === 0, F.liste.filter(function (d) { return d.kaputt; }).map(function (d) { return d.id; }).join(', '));
        });
    }).then(function () {
        var r = F.reihe(), nebeneinander = 0, i;
        for (i = 1; i < r.length; i++) { if (r[i].gruppe === r[i - 1].gruppe) { nebeneinander++; } }
        pruef('Wisch-Reihenfolge enthält jeden Effekt einmal', r.length === F.liste.length);
        pruef('Wisch-Reihenfolge: höchstens wenige Nachbarn aus derselben Gruppe', nebeneinander <= 3, nebeneinander + ' Paare');
        A.direkt(KK.param('fx', 'normal'));
        // last resort: a photo from the camera app instead of the live camera
        return new Promise(function (ja) { KK.testbild.male(1).toBlob(ja, 'image/jpeg'); }).then(function (b) { return KK.kamera.vomFoto(b); }).then(function () { return warte(500); }).then(bildprobe).then(function (p) {
            pruef('Foto statt Kamera: Effekte laufen darauf', KK.kamera.zustand === 'bild' && p.hell > 8 && p.streu > 4, KK.kamera.zustand + ', hell ' + p.hell.toFixed(0));
        });
    }).catch(function (e) { pruef('Testlauf abgebrochen: ' + (e && e.message ? e.message : e), false); }).then(function () {
        var k = KK.el('pre');
        k.style.cssText = 'position:fixed;left:8px;top:8px;margin:0;padding:8px 12px;z-index:9999;font:13px/1.35 Consolas,monospace;white-space:pre-wrap;max-width:70%;' +
            'color:#fff;background:' + (schlecht ? 'rgba(160,0,20,0.92)' : 'rgba(10,110,40,0.92)');
        k.textContent = (schlecht ? schlecht + ' FEHLGESCHLAGEN' : 'ALLES GRÜN') + '\n' + log.join('\n');
        document.body.appendChild(k);
        KK.bericht({ art: 'app', fertig: true, fehlgeschlagen: schlecht, schritte: log, fehler: KK.fehler });
    });
})();
