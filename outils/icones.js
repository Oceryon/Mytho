// Redessine les icônes et l'image de partage depuis app/icones/icone.svg : node outils/icones.js
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const svg = readFileSync(new URL("../app/icones/icone.svg", import.meta.url), "utf8");
const plein = svg.replace(' rx="112"', "");
// Icône découpée par le système : le dessin tient dans le cercle central
const masque = plein.replace("translate(35 78) scale(2.2)", "translate(86 111) scale(1.7)");
const police = readFileSync(new URL("../app/polices/neohellenic.woff2", import.meta.url)).toString("base64");
const oeil = svg.match(/<g transform[\s\S]*<\/g>/)[0].replace(/transform="[^"]*"/, "");
const partage = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#cf6033"/>
  <g transform="translate(290 36) scale(1.55)">${oeil.replace(' clip-path="url(#a)"', "")}<g transform="translate(400) scale(-1 1)">${oeil}</g></g>
  <text x="600" y="452" text-anchor="middle" font-family="N" font-size="200" fill="#17110f">DOLOS</text>
  <text x="600" y="545" text-anchor="middle" font-family="N" font-size="46" word-spacing="-9" fill="#17110f">Un téléphone, un mot, un menteur.</text></svg>`;

const navigateur = await chromium.launch(process.env.CI ? {} : { channel: "msedge" });
for (const [nom, dessin, l, haut = l] of [
  ["icone-180", plein, 180], ["icone-192", svg, 192], ["icone-512", svg, 512], ["icone-masque-512", masque, 512], ["partage", partage, 1200, 630],
]) {
  const page = await navigateur.newPage({ viewport: { width: l, height: haut } });
  await page.setContent(`<style>@font-face{font-family:N;src:url(data:font/woff2;base64,${police})}body{margin:0}svg{display:block;width:100vw}</style>${dessin}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `app/icones/${nom}.png`, omitBackground: true });
  await page.close();
}
await navigateur.close();
