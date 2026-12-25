// Petit serveur local pour essayer l'application : node outils/servir.js [port]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dossier = fileURLToPath(new URL("../app", import.meta.url));
const port = Number(process.argv[2] ?? 8123);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2",
};

createServer(async (req, res) => {
  try {
    const chemin = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const fichier = normalize(join(dossier, chemin.endsWith("/") ? chemin + "index.html" : chemin));
    if (!fichier.startsWith(dossier + sep)) throw new Error("hors du dossier");
    const corps = await readFile(fichier);
    res.writeHead(200, { "content-type": types[extname(fichier)] ?? "text/plain; charset=utf-8", "cache-control": "no-store" });
    res.end(corps);
  } catch {
    res.writeHead(404).end("Introuvable");
  }
}).listen(port, "127.0.0.1", () => console.log(`Mytho : http://localhost:${port}/`));
