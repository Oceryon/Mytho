// Version 1.6.0 : un seul vote, bilan de la soirée, messages échangés avec les autres applications.
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { lireLesMots, preparer } from "./outils.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});
const noms = ["Alice", "Bruno", "Chloé", "David"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const lire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("dolos.1")));
const changer = async (page, f, arg) => {
  await page.evaluate(`{ const e = JSON.parse(localStorage.getItem("dolos.1") ?? "{}"); (${f})(e, ${JSON.stringify(arg)}); localStorage.setItem("dolos.1", JSON.stringify(e)); }`);
  await page.reload();
};
/** Joue une partie en un seul vote, dont Alice est l'imposteur, et sort `qui`. */
const manche = async (page, qui) => {
  await changer(page, (e) => e.partie.joueurs.forEach((j) => { j.role = j.nom === "Alice" ? "imposteur" : "citoyen"; }));
  await bouton(page, "Reprendre la partie").click();
  await lireLesMots(page, (await lire(page)).joueurs.map((j) => j.nom));
  await bouton(page, "Passer au vote").click();
  await expect(page.getByText("Vous n'avez qu'un vote")).toBeVisible();
  await page.getByRole("radio", { name: qui, exact: true }).click();
  await bouton(page, `Éliminer ${qui}`).click();
  await bouton(page, "Voir le résultat").click();
};

test("un seul vote, puis la soirée : podium, absent qui revient, remise à zéro", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { navigator.share = async ({ text }) => { window.envoye = text; }; });
  await preparer(page, noms);
  await page.locator("#titre-vote").click();
  await page.locator("#regler-courte").check();
  await expect(page.locator("#titre-vote")).toContainText("À main levée, un seul");
  await bouton(page, "Distribuer les mots").click();
  await manche(page, "Bruno");
  await expect(page.getByRole("heading", { name: "L'imposteur gagne" })).toBeVisible();
  await expect(bouton(page, "La soirée")).toHaveCount(0); // une seule partie : le classement suffit
  await bouton(page, "Rejouer").click();
  await manche(page, "Alice");
  await expect(page.getByRole("heading", { name: "Les citoyens gagnent" })).toBeVisible();

  await bouton(page, "La soirée").click();
  await expect(page.getByText(/^2 parties depuis le /)).toBeVisible();
  await expect(page.locator(".podium li")).toHaveText([/Alice10 points1/, /Bruno2 points2/, /Chloé2 points2/]);
  await expect(page.locator(".suivants li")).toHaveText([/2David2 points/]);
  await bouton(page, "Envoyer le bilan").click();
  const texte = await page.evaluate(() => window.envoye);
  expect(texte).toMatch(/^Notre soirée Mytho du .+, 2 parties\n1\. Alice, 10 points\n2\. Bruno, 2 points\n2\. Chloé, 2 points\n2\. David, 2 points\n/);
  expect(texte).toContain("Le plus grand mytho : Alice (1 partie gagnée en mentant)");
  await page.getByRole("button", { name: /^Palmarès/ }).click(); // et l'on revient sur ses pas
  await expect(page.getByRole("button", { name: /^La soirée/ })).toHaveCount(0);
  await bouton(page, "Retour").click();
  await bouton(page, "Retour").click();

  // Alice s'absente, puis revient avec ses points
  await bouton(page, "Table et réglages").click();
  await bouton(page, "Retirer Alice").click();
  await expect(page.locator(".joueurs").first()).not.toContainText("10 points");
  await page.getByLabel("Prénom du joueur à ajouter").fill("alice");
  await page.keyboard.press("Enter");
  await expect(page.locator(".joueurs").first()).toContainText("10 points");

  // Le lendemain, Mytho propose de repartir de zéro sans rien effacer
  await changer(page, (e) => { e.soiree.derniere -= 9 * 3_600_000; });
  await bouton(page, "Nouvelle partie").click();
  await expect(page.locator(".retrait")).toContainText("Les points datent du");
  await bouton(page, "Repartir de zéro").click();
  const e = await lire(page);
  expect(e.joueurs.every((j) => j.points === 0)).toBe(true);
  expect(e.soiree.joueurs).toEqual([]);
  expect(e.palmares.citoyens + e.palmares.imposteurs).toBe(2); // le palmarès, lui, reste
});

test("un prénom corrigé garde ses points du soir", async ({ page }) => {
  await page.goto("/");
  const l = (nom, points) => ({ nom, parties: 1, points, gagnees: 1, mytho: 0, reussites: 0, demasque: 0 });
  await changer(page, (e, l) => Object.assign(e, l), {
    joueurs: [{ nom: "Al", points: 2 }, { nom: "Bob", points: 0 }, { nom: "Cat", points: 0 }],
    soiree: { citoyens: 2, depuis: 1000, derniere: 0, joueurs: [l("Al", 2), l("Alice", 10)] },
  });
  await bouton(page, "Nouvelle partie").click();
  await page.locator("#joueur-0").fill("Alice");
  await page.locator("#joueur-0").press("Enter");
  await expect.poll(async () => (await lire(page)).joueurs[0]).toEqual({ nom: "Alice", points: 12 });
  expect((await lire(page)).soiree).toMatchObject({ depuis: 1000, joueurs: [{ nom: "Alice", points: 12, parties: 2 }] });
});

const ADRESSE = "https://appassets.androidplatform.net/";
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2", svg: "image/svg+xml", png: "image/png", webmanifest: "application/json" };
/** L'application Android, avec un message partagé vers elle avant son ouverture. */
const android = async (page, message = null) => {
  await page.route(ADRESSE + "**", async (route) => {
    const f = new URL(route.request().url()).pathname.slice(1) || "index.html";
    await route.fulfill({ contentType: TYPES[f.split(".").at(-1)], body: await readFile(new URL("../app/" + f, import.meta.url)) });
  });
  await page.addInitScript((message) => {
    window.aRecevoir = sessionStorage.dejaLu ? null : message;
    sessionStorage.dejaLu = "oui";
    window.envoyes = [];
    window.MythoAndroid = {
      fond() {}, chercherMiseAJour() {}, installerMiseAJour() {},
      recu() { const m = window.aRecevoir; window.aRecevoir = null; return m; },
      partager(texte) { window.envoyes.push(texte); },
    };
  }, message);
  await page.goto(ADRESSE);
};
const recevoir = (page, message) => page.evaluate((m) => { window.aRecevoir = m; window.mythoRecu(); }, message);

test("Android : un message partagé apporte ses mots, à l'ouverture comme en pleine partie", async ({ page }) => {
  await android(page, "Chat | Chien\nPomme | Poire");
  await expect(page.getByText(/^Ce message contient 2 paires de mots/)).toBeVisible();
  await bouton(page, "Ajouter à mes mots").click();
  await expect(page.getByText("2 paires ajoutées.")).toBeVisible();
  await bouton(page, "Nouvelle partie").click();
  for (const nom of noms) {
    await page.getByLabel("Prénom du joueur à ajouter").fill(nom);
    await page.keyboard.press("Enter");
  }
  await bouton(page, "Distribuer les mots").click();
  await recevoir(page, "Salut, on joue ce soir ?");
  await expect(page.getByText("Mytho n'a trouvé aucun mot dans ce message.")).toBeVisible();
  await bouton(page, "Retour").click();
  await bouton(page, "Reprendre la partie").click();
  await expect(page.getByRole("heading", { name: "Alice" })).toBeVisible();
  await page.reload(); // le message ne revient pas
  await expect(bouton(page, "Reprendre la partie")).toBeVisible();
});

test("Android : la sauvegarde part, revient par un message, et ne remplace rien sans accord", async ({ page }) => {
  await android(page);
  await changer(page, (e) => { e.mesMots = [["Chat", "Chien"]]; e.guide = true; e.nouveautes = "1.6.0"; });
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Sauvegarde/ }).click();
  await bouton(page, "Envoyer ma sauvegarde").click();
  const [message] = await page.evaluate(() => window.envoyes);
  await changer(page, (e) => { e.mesMots = []; });
  await recevoir(page, message);
  await expect(page.getByText("Voici celle qu'on vient de t'envoyer.")).toBeVisible();
  await expect(page.getByText(/1 paire ajoutée\. Elle remplace tout/)).toBeVisible();
  expect((await lire(page)).mesMots).toEqual([]);
  await bouton(page, "Remplacer par la sauvegarde").click();
  expect((await lire(page)).mesMots).toEqual([["Chat", "Chien"]]);
  await bouton(page, "Partager").click();
  await bouton(page, "Envoyer le lien").click();
  expect(await page.evaluate(() => window.envoyes.at(-1))).toBe("Mytho, le jeu de l'imposteur : https://oceryon.github.io/Mytho/");
});

test("la soirée tient sur un petit téléphone en gros caractères", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const l = (nom, points) => ({ nom, parties: 12, points, gagnees: 3, mytho: 3, reussites: 2, demasque: 1 });
  await page.goto("/");
  await changer(page, (e, s) => Object.assign(e, s), {
    guide: true, joueurs: ["Al", "Emmanuelle", "Bo"].map((nom) => ({ nom, points: 12 })), palmares: { citoyens: 12, joueurs: [l("Al", 2)] },
    soiree: { citoyens: 12, depuis: 1e12, derniere: 1e12, joueurs: [l("Wwwwwwwwwwwwwwww", 1234), l("Maximilien-Hugo", 1200), l("Anne-Charlotte", 999), l("Mmmmmmmmmmmmmmmm", 998)] },
  });
  await bouton(page, "Nouvelle partie").click();
  for (const taille of ["100%", "130%"]) { // le prénom reste lisible à côté des points
    await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
    expect(await page.locator("#joueur-1").evaluate((e) => e.scrollWidth - e.clientWidth), taille).toBeLessThanOrEqual(0);
  }
  await bouton(page, "Retour").click();
  await bouton(page, "Palmarès").click();
  await page.getByRole("button", { name: /^La soirée/ }).click();
  for (const taille of ["100%", "130%"]) {
    await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
    expect(await page.evaluate(() => {
      const defauts = [], r = document.createRange();
      for (const e of document.querySelectorAll("main *:not(.rangee, .rangee *)")) {
        r.selectNodeContents(e);
        const parent = e.parentElement.getBoundingClientRect();
        for (const c of r.getClientRects()) if (c.right > 320.5 || c.left < -0.5 || (e.closest(".podium li, .suivants li") && c.right > parent.right + 0.5)) defauts.push(`${e.tagName}.${e.className} : ${e.textContent}`);
      }
      return defauts;
    }), taille).toEqual([]);
  }
});
