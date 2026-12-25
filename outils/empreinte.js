// Met à jour, dans app/sw.js, la liste des fichiers gardés hors connexion et leur empreinte.
// À lancer après tout changement dans app/ : npm run empreinte (l'essai « hors-ligne » le vérifie).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const app = new URL("../app/", import.meta.url);
const IGNORES = ["sw.js", "icones/partage.png"];

export function calculer() {
  const fichiers = readdirSync(fileURLToPath(app), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => relative(fileURLToPath(app), join(f.parentPath, f.name)).replaceAll("\\", "/"))
    .filter((f) => !IGNORES.includes(f) && !f.endsWith(".txt"))
    .sort();
  const h = createHash("sha256");
  for (const f of fichiers) {
    const octets = readFileSync(new URL(f, app));
    // Les fins de ligne ne comptent pas : même empreinte sous Windows et chez GitHub.
    h.update(f).update(/\.(png|woff2)$/.test(f) ? octets : octets.toString("utf8").replaceAll("\r\n", "\n"));
  }
  return { fichiers: ["./", ...fichiers], empreinte: h.digest("hex").slice(0, 12) };
}

export function bloc() {
  const { fichiers, empreinte } = calculer();
  return `const EMPREINTE = "${empreinte}";\nconst FICHIERS = ${JSON.stringify(fichiers, null, 2)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sw = new URL("sw.js", app);
  const texte = readFileSync(sw, "utf8");
  const neuf = texte.replace(/const EMPREINTE = [\s\S]*?\];\n/, () => bloc());
  writeFileSync(sw, neuf);
  console.log(neuf === texte ? "Empreinte déjà à jour." : "Empreinte mise à jour.");
}
