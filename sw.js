/* Service worker di Seniores PDO.
   La pagina si prende sempre dalla rete, così gli aggiornamenti arrivano subito.
   La copia salvata serve solo se la rete manca o non risponde entro 6 secondi.
   Le richieste a Supabase non passano da qui: i dati non vengono mai salvati. */
'use strict';
var CACHE = 'seniores-pdo-v1';
var PAGE = new URL('./', self.registration.scope).href;
var WAIT_MS = 6000;

function fetchPage() {
  return fetch(PAGE, { cache: 'no-cache' }).then(function (res) {
    if (!res.ok) return res;
    var copy = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(PAGE, copy); })
      .then(function () { return res; }, function () { return res; });
  });
}

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(fetchPage().catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      return k.indexOf('seniores-pdo-') === 0 && k !== CACHE ? caches.delete(k) : null;
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  var page = u.origin + u.pathname;
  if (page !== PAGE && page !== PAGE + 'index.html') return;

  var net = fetchPage();
  e.waitUntil(net.catch(function () {}));
  e.respondWith(caches.match(PAGE).then(function (saved) {
    if (!saved) return net;
    var late = new Promise(function (ok) { setTimeout(function () { ok(saved); }, WAIT_MS); });
    return Promise.race([net.catch(function () { return saved; }), late]);
  }));
});
