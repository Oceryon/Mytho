// Photographie chaque écran avec des joueurs inventés : node outils/captures.js <dossier> [largeur] [hauteur] [light|dark]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { eliminer, lireLesMots, preparer } from "../essais/outils.js";

const [dossier = "captures", largeur = "390", hauteur = "844", theme = "light"] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
const navigateur = await chromium.launch(process.env.CI ? {} : { channel: "msedge" });
const page = await navigateur.newPage({
  baseURL: "http://localhost:8123", viewport: { width: +largeur, height: +hauteur }, deviceScaleFactor: 2,
  hasTouch: true, locale: "fr-FR", colorScheme: theme, reducedMotion: "reduce",
});
const NOMS = ["Alice", "Bruno", "Chloé", "David", "Emma"];
let n = 0;
const photo = async (nom, entiere = false) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${dossier}/${String(++n).padStart(2, "0")}-${nom}.png`, fullPage: entiere });
};

// Une paire connue d'avance, pour que les images se ressemblent d'une fois sur l'autre
await page.goto("/");
await photo("accueil");
await page.evaluate(() => localStorage.setItem("dolos.1", JSON.stringify({ mesMots: [["Pingouin", "Manchot"]], categories: ["perso"], minuteur: 2 })));
await page.reload();
await page.getByRole("button", { name: "Règles" }).click();
await photo("regles", true);
await preparer(page, NOMS);
await photo("preparation");
for (const t of ["Rôles", "Mots", "Minuteur"]) await page.locator("summary", { hasText: t }).click();
await photo("reglages", true);
await page.getByRole("button", { name: "Distribuer les mots" }).click();
await photo("distribution");
const pave = page.getByRole("button", { name: "Maintiens pour voir" });
await pave.hover();
await page.mouse.down();
await photo("mot");
await page.mouse.up();
await photo("retenu");
const lus = await lireLesMots(page, NOMS);
const voix = lus.map((l) => l.mot);
const imposteur = lus.find((l) => l.mot && voix.filter((v) => v === l.mot).length === 1).nom;
const blanc = lus.find((l) => !l.mot).nom;
const citoyen = lus.find((l) => l.nom !== imposteur && l.nom !== blanc).nom;
await photo("discussion");
await page.getByRole("button", { name: "Passer au vote" }).click();
await page.getByRole("radio", { name: citoyen }).click();
await photo("vote");
await page.getByRole("button", { name: `Éliminer ${citoyen}` }).click();
await photo("citoyen");
await page.getByRole("button", { name: "Manche suivante" }).click();
await eliminer(page, imposteur);
await photo("imposteur");
await page.getByRole("button", { name: "Manche suivante" }).click();
await eliminer(page, blanc);
await photo("blanc");
await page.getByLabel("Le mot des citoyens").fill("Iceberg");
await page.getByRole("button", { name: "Proposer" }).click();
await photo("rate");
await page.getByRole("button", { name: "Continuer" }).click();
await photo("fin");
await navigateur.close();
