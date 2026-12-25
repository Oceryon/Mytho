// Garde tout le jeu dans le téléphone pour qu'il marche sans connexion.
// Les deux constantes sont écrites par outils/empreinte.js, ne pas les modifier à la main.
const EMPREINTE = "b3b38cd153fe";
const FICHIERS = [
  "./",
  "app.js",
  "dessins.js",
  "icones/icone-180.png",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone-masque-512.png",
  "icones/icone.svg",
  "index.html",
  "manifest.webmanifest",
  "memoire.js",
  "moteur.js",
  "mots.js",
  "polices/bricolage.woff2",
  "polices/neohellenic.woff2",
  "style.css"
];

const CACHE = "dolos-" + EMPREINTE;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n.startsWith("dolos-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches.open(CACHE)
      .then((c) => c.match(e.request, { ignoreSearch: true }))
      .then((garde) => garde ?? fetch(e.request)),
  );
});
