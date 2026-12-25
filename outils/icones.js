// Redessine les icônes et l'image de partage : node outils/icones.js
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const lire = (f, code = "utf8") => readFileSync(new URL("../app/" + f, import.meta.url), code);
const svg = lire("icones/icone.svg");
const plein = svg.replace(' rx="112"', "");
// Icône découpée par le système : le dessin tient dans le cercle central
const masque = plein.replace('<g id="d">', '<g id="d" transform="translate(38 60) scale(.85)">');
// L'image de partage reprend l'accueil du jeu
const { rangee } = await import("data:text/javascript," + encodeURIComponent(
  "const document = { createElement: () => ({ setAttribute() {} }) };" + lire("dessins.js")));
const partage = `<style>${lire("style.css").replace(/@font-face[^}]*}/, "")}
  html { background: #1d43dc } .b { position: relative; width: 1200px; height: 630px; overflow: hidden; color: #fff; text-align: center }
  .b b { display: block; padding-top: 60px; font: 800 210px/1 N; letter-spacing: -.06em } .b i { color: var(--rose-vif); font-style: normal }
  .b p { font: 600 42px N } .b .sol { position: absolute; inset: 560px 0 0; background: #f3f6fe }
  .b .r { position: absolute; left: 330px; top: 371px; width: 540px }</style>
  <div class="b"><b>MYTH<i>O</i></b><p>Un téléphone, un mot, un menteur.</p><div class="sol"></div>
  <div class="r">${rangee(["citoyen", "citoyen", "citoyen", "citoyen", "citoyen", "imposteur", "citoyen"]).innerHTML}</div></div>`;
const police = lire("polices/bricolage.woff2", null).toString("base64");

const navigateur = await chromium.launch(process.env.CI ? {} : { channel: "msedge" });
for (const [nom, dessin, l, haut = l] of [
  ["icone-180", plein, 180], ["icone-192", svg, 192], ["icone-512", svg, 512], ["icone-masque-512", masque, 512], ["partage", partage, 1200, 630],
]) {
  const page = await navigateur.newPage({ viewport: { width: l, height: haut } });
  await page.setContent(`<style>@font-face{font-family:N;font-weight:200 800;src:url(data:font/woff2;base64,${police})}body{margin:0}svg{display:block;width:100%}</style>${dessin}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `app/icones/${nom}.png`, omitBackground: true });
  await page.close();
}
await navigateur.close();
