/* KameraKID - album.js: the photos and films the child takes. They stay on the device (IndexedDB), newest first,
   at most MAX pictures and MAX_FILME films; the oldest drops out. If the database does not answer (private mode,
   test runs) the album lives in memory for this session. Films carry typ = their mime type, photos have none.

   KK.album.neu(bild, klein, fxId, typ?) -> Promise<eintrag>      bild / klein: Blob (JPEG; bild may be a film)
   KK.album.liste()                -> [{ id, zeit, fx, url, typ }]  (url = small picture, newest first)
   KK.album.hol(id)                -> Promise<Blob>            the full picture
   KK.album.weg(id)                -> Promise */
(function () {
    'use strict';
    var KK = window.KK, A = KK.album = { MAX: 200, MAX_FILME: 30 };
    var db = null, liste = [], speicher = {}, bereit = null, laufNr = 0;

    function oeffne() {
        return new Promise(function (ja) {
            var fertig = false, uhr = setTimeout(function () { if (!fertig) { fertig = true; ja(null); } }, 2500);
            function ende(d) { if (!fertig) { fertig = true; clearTimeout(uhr); ja(d); } }
            try {
                var a = indexedDB.open('kamerakid', 1);
                a.onupgradeneeded = function () { a.result.createObjectStore('fotos', { keyPath: 'id' }); };
                a.onsuccess = function () { ende(a.result); };
                a.onerror = function () { ende(null); };
                a.onblocked = function () { ende(null); };
            } catch (e) { ende(null); }
        });
    }
    function lager(art) { return db.transaction('fotos', art).objectStore('fotos'); }
    function puffer(blob) {
        if (blob.arrayBuffer) { return blob.arrayBuffer(); }
        return new Promise(function (ja, nein) { var l = new FileReader(); l.onload = function () { ja(l.result); }; l.onerror = nein; l.readAsArrayBuffer(blob); });
    }
    function eintrag(s) {
        return { id: s.id, zeit: s.zeit, fx: s.fx, typ: s.typ || '', url: URL.createObjectURL(new Blob([s.klein], { type: 'image/jpeg' })) };
    }

    A.start = function () {
        if (bereit) { return bereit; }
        bereit = oeffne().then(function (d) {
            db = d;
            if (!db) { return; }
            if (navigator.storage && navigator.storage.persist) { navigator.storage.persist().catch(function () { /* fine */ }); }
            return new Promise(function (ja) {
                var alle = [], z = lager('readonly').openCursor();
                z.onsuccess = function () {
                    var c = z.result;
                    if (c) { alle.push({ id: c.value.id, zeit: c.value.zeit, fx: c.value.fx, typ: c.value.typ, klein: c.value.klein }); c.continue(); return; }
                    alle.sort(function (a, b) { return b.id - a.id; });
                    liste = alle.map(eintrag);
                    laufNr = alle.length ? alle[0].id : 0;
                    ja();
                };
                z.onerror = function () { ja(); };
            });
        }).then(function () { KK.melde('album'); });
        return bereit;
    };

    A.liste = function () { return liste; };

    A.neu = function (bild, klein, fx, typ) {
        return A.start().then(function () { return Promise.all([puffer(bild), puffer(klein)]); }).then(function (p) {
            var s = { id: Math.max(laufNr + 1, Date.now()), zeit: Date.now(), fx: fx, typ: typ || '', bild: p[0], klein: p[1] };
            laufNr = s.id;
            var e = eintrag(s);
            liste.unshift(e);
            var raus = liste.length > A.MAX ? liste.splice(A.MAX) : [];
            var filme = liste.filter(function (x) { return x.typ; });
            filme.slice(A.MAX_FILME).forEach(function (x) { liste.splice(liste.indexOf(x), 1); raus.push(x); });
            raus.forEach(function (r) { URL.revokeObjectURL(r.url); delete speicher[r.id]; });
            KK.melde('album');
            if (!db) { speicher[s.id] = bild; return e; }
            return new Promise(function (ja) {
                var l = lager('readwrite');
                l.put(s);
                raus.forEach(function (r) { l.delete(r.id); });
                l.transaction.oncomplete = function () { ja(e); };
                l.transaction.onerror = l.transaction.onabort = function () { speicher[s.id] = bild; ja(e); };
            });
        });
    };

    A.hol = function (id) {
        if (speicher[id]) { return Promise.resolve(speicher[id]); }
        if (!db) { return Promise.reject(new Error('Foto nicht da')); }
        return new Promise(function (ja, nein) {
            var a = lager('readonly').get(id);
            a.onsuccess = function () { if (a.result) { ja(new Blob([a.result.bild], { type: a.result.typ || 'image/jpeg' })); } else { nein(new Error('Foto nicht da')); } };
            a.onerror = function () { nein(a.error); };
        });
    };

    A.weg = function (id) {
        var i;
        for (i = 0; i < liste.length; i++) { if (liste[i].id === id) { URL.revokeObjectURL(liste[i].url); liste.splice(i, 1); break; } }
        delete speicher[id];
        KK.melde('album');
        if (!db) { return Promise.resolve(); }
        return new Promise(function (ja) {
            var l = lager('readwrite'); l.delete(id);
            l.transaction.oncomplete = l.transaction.onerror = function () { ja(); };
        });
    };
})();
