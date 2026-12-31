/* TalkPics service worker: guarda la app en el dispositivo para que abra sin internet.
   Para publicar una actualización, cambia el número de VERSION y, igual, APP_VER en TalkPics.html. */
const VERSION = "talkpics-v68";
// Herramienta de "quitar el fondo" (carpeta bg/, unos 8 MB de descarga): caché aparte que NO se borra al cambiar VERSION,
// para no volver a descargarla en cada actualización. Si cambian esos archivos, sube este número.
const BG_CACHE = "tp-bgtool-1";
// Pictogramas de ARASAAC de las tarjetas de inicio (carpeta pictos/, algo más de 1 MB, con las del paquete de palabras básicas): caché aparte que NO se borra al
// cambiar VERSION. Se guardan al instalar (si alguno falla, la instalación sigue) para poder pasar a ellos sin internet.
// Si cambian los archivos de pictos/, sube este número.
const PICTO_CACHE = "tp-pictos-1";
const PICTOS = [2248,2259,2272,2276,2326,2334,2335,2367,2369,2383,2430,2439,2458,2467,2474,2494,2503,2733,2777,2803,2806,2826,2859,3002,3082,3116,3142,3428,3429,4550,4570,4610,4658,4716,4746,4967,5355,5382,5388,5439,5441,5470,5475,5526,5584,5590,5596,5601,5896,6009,6156,6952,6989,7095,7195,7272,7273,7764,8109,8128,8163,8331,8653,10170,10276,11696,11751,12264,12293,16827,17054,22620,24825,24976,26913,26915,28099,28429,28431,28753,28757,28765,28769,28773,28777,31146,31744,31758,31795,31801,31807,31884,31896,31923,31925,31937,31939,32170,32298,32669,32747,32749,35583,35809,36145,37163,38207,38890,38891,38907,38930,38932,39267,39641].map(id => "pictos/" + id + ".webp");
// Imprescindibles: si falla uno, la instalación falla (mejor que una app a medias).
const CORE = [
  "./", "index.html", "TalkPics.html", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "icon-maskable-512.png",
  "apple-touch-icon.png", "favicon.png"
];
// Opcionales: si fallan, la instalación sigue.
// guia, privacy y terms: para que abran sin internet aunque no se hayan visitado (antes salía la app en su lugar).
const OPTIONAL = ["qr-talkpics.png", "og.png", "guia.html", "privacy.html", "terms.html"];

self.addEventListener("install", e => {
  // cache: "reload": la versión nueva se descarga de la web, nunca de la caché HTTP del navegador,
  // que podría devolver los archivos viejos y dejar una versión nueva con contenido antiguo.
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))
      .then(() => Promise.allSettled(OPTIONAL.map(u => c.add(new Request(u, { cache: "reload" }))))))
    .then(() => caches.open(PICTO_CACHE).then(async c => {
      const have = new Set((await c.keys()).map(r => new URL(r.url).pathname.split("/").pop()));
      await Promise.allSettled(PICTOS.filter(u => !have.has(u.split("/").pop())).map(u => c.add(u)));
    }))
    .then(() => self.skipWaiting()));
});

// La app pregunta qué versión tiene el service worker ("Buscar actualizaciones" en Ajustes).
self.addEventListener("message", e => {
  if (e.data === "tp-version" && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => (k.startsWith("talkpics-") && k !== VERSION) || (k.startsWith("tp-bgtool-") && k !== BG_CACHE) || (k.startsWith("tp-pictos-") && k !== PICTO_CACHE)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  // Solo archivos propios (GET). ARASAAC y demás van directo a internet.
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Vídeos y peticiones por rangos: directos a la red. La caché no admite respuestas parciales (206)
  // y con ellas el vídeo de la web dejaría de cargar.
  if (req.headers.has("range") || url.pathname.includes("/video/")) return;

  // Pictogramas del buscador (carpeta buscar/, unos 14 MB): los pide y los guarda la app, en su caché "tp-buscar-1", solo si la
  // familia toca el botón de Ajustes. Aquí no se guardan, para no tenerlos dos veces.
  if (url.pathname.includes("/buscar/")) return;

  if (url.pathname.includes("/bg/") || url.pathname.includes("/pictos/")) {
    e.respondWith((async () => {
      const cache = await caches.open(url.pathname.includes("/pictos/") ? PICTO_CACHE : BG_CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    // Clave sin query: ?source=pwa, ?source=twa o ?lang=xx comparten una sola entrada.
    const key = new Request(url.origin + url.pathname);
    const cached = await cache.match(key);
    // Actualiza en segundo plano; la próxima apertura ya trae la versión nueva.
    const refresh = fetch(req).then(res => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(refresh); return cached; }
    const res = await refresh;
    if (res) return res;
    if (req.mode === "navigate") {
      return (await cache.match("TalkPics.html")) || (await cache.match("index.html")) || Response.error();
    }
    return Response.error();
  })());
});
