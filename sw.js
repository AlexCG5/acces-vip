"use strict";
// Desa l'app sencera al telèfon perquè s'obri sense connexió. Cada versió porta un nom de caixa nou: es baixa tota de cop i s'estrena en tornar-la a obrir.
const CAIXA = "fll-8eb3a3abb4e0", FITXERS = ["./","app.js","arrenca.js","compartir.js","dades.bin","escuts/J10.webp","escuts/J12.webp","escuts/J13.webp","escuts/J16.webp","escuts/J18.webp","escuts/J19.webp","escuts/J2.webp","escuts/J22.webp","escuts/J25.webp","escuts/J28.webp","escuts/J29.webp","escuts/J31.webp","escuts/J32.webp","escuts/J34.webp","escuts/J5.webp","escuts/J7.webp","escuts/J8.webp","estil.css","icona.png","logo.webp","magatzem.js","partits.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CAIXA).then(c => c.addAll(FITXERS.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("fll-") && k !== CAIXA).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
 if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return; // la base de dades no passa per aquí
 e.respondWith(caches.open(CAIXA).then(c => c.match(e.request, {ignoreSearch: true})).then(r => r || fetch(e.request)));
});
