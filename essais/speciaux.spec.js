// Version 1.5.0, dans un vrai navigateur.
import { expect, test } from "@playwright/test";
import { lireLesMots, preparer } from "./outils.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});
const noms = ["Alice", "Bruno", "Chloé", "David", "Emma"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const lire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("dolos.1")));
/** Repart d'un téléphone déjà utilisé. */
const avec = async (page, etat) => {
  await page.goto("/");
  await page.evaluate((e) => localStorage.setItem("dolos.1", JSON.stringify(e)), etat);
  await page.reload();
};
const ligne = (nom, parties, points = parties * 2) => ({ nom, parties, points, gagnees: parties, mytho: 0, reussites: 0, demasque: 0 });
/** Distribue des rôles choisis d'avance : { Alice: ["citoyen", "juge"], … }, les autres sont citoyens. */
const truquer = async (page, roles) => {
  await page.evaluate((r) => {
    const e = JSON.parse(localStorage.getItem("dolos.1"));
    for (const j of e.partie.joueurs) { delete j.pouvoir; [j.role, j.pouvoir] = r[j.nom] ?? ["citoyen"]; }
    e.partie.premier = 0;
    localStorage.setItem("dolos.1", JSON.stringify(e));
  }, roles);
  await page.reload();
  await bouton(page, "Reprendre la partie").click();
};
const activer = async (page) => {
  await page.locator("#titre-roles").click();
  await page.locator("#regler-juge").check();
  await page.locator("#regler-vengeur").check();
};

test("Juge et Vengeur : le mot, l'égalité tranchée, la vengeance, puis le récit", async ({ page }) => {
  await preparer(page, noms);
  await activer(page);
  await expect(page.locator("#titre-roles")).toContainText("Juge, Vengeur");
  await bouton(page, "Distribuer les mots").click();
  await truquer(page, { Alice: ["citoyen", "juge"], Bruno: ["citoyen", "vengeur"], Emma: ["imposteur"] });
  const pave = page.getByRole("button", { name: "Maintiens pour voir" });
  await pave.hover();
  await page.mouse.down();
  await expect(page.locator(".carte")).toContainText("tu es Juge");
  await page.mouse.up();
  await expect(page.locator(".carte")).toBeEmpty();
  await lireLesMots(page, noms);
  await page.locator("#indice-dit").fill("Froid");
  await page.keyboard.press("Enter");
  // Manche 1 : égalité, le Juge ne sort personne
  await bouton(page, "Passer au vote").click();
  await bouton(page, "Égalité, au Juge de trancher").click();
  await expect(page.getByRole("heading", { name: "Alice" })).toBeVisible();
  await expect(page.locator(".candidats label", { hasText: "Alice" })).toHaveCount(0);
  await bouton(page, "Personne ne sort").click();
  // Manche 2 : égalité, il choisit le Vengeur, qui emporte l'imposteur
  await bouton(page, "Passer au vote").click();
  await bouton(page, "Égalité, au Juge de trancher").click();
  await page.locator(".candidats label", { hasText: "Bruno" }).click();
  await bouton(page, "Éliminer Bruno").click();
  await expect(page.getByText("Bruno avait aussi le rôle de Vengeur")).toBeVisible();
  expect((await lire(page)).partie.gagnants).toBeNull();
  await page.reload(); // le choix survit à la fermeture
  await bouton(page, "Reprendre la partie").click();
  await page.locator(".candidats label", { hasText: "Emma" }).click();
  await bouton(page, "Emporter Emma").click();
  await expect(page.getByText("Bruno emporte")).toBeVisible();
  await bouton(page, "Voir le résultat").click();
  await expect(page.getByRole("heading", { name: "Les citoyens gagnent" })).toBeVisible();
  await expect(page.locator("tbody")).toContainText("Citoyen, Vengeur");
  await page.locator("#titre-recit").click();
  const recit = page.locator(".recit > li");
  await expect(recit).toHaveCount(2);
  await expect(recit.nth(0)).toContainText("Alice Froid");
  await expect(recit.nth(0)).toContainText("Égalité, personne ne sort.");
  await expect(recit.nth(1)).toContainText("Bruno sort : Citoyen.");
  await expect(recit.nth(1)).toContainText("Bruno emporte Emma : Imposteur.");
});

test("vote secret : à égalité, le Juge ne choisit que parmi les ex aequo", async ({ page }) => {
  await preparer(page, noms);
  await page.locator("#titre-vote").click();
  await page.getByRole("radio", { name: /^Secret/ }).click();
  await bouton(page, "Distribuer les mots").click();
  await truquer(page, { Alice: ["citoyen", "juge"], Emma: ["imposteur"] });
  await lireLesMots(page, noms);
  await bouton(page, "Passer au vote").click();
  for (const contre of ["Bruno", "Emma", "Bruno", "Emma", "David"]) {
    await page.locator(".candidats label", { hasText: contre }).click();
    await bouton(page, `Voter contre ${contre}`).click();
  }
  await bouton(page, "Au Juge de trancher").click();
  await expect(page.locator(".candidats label")).toHaveText([/Bruno/, /Emma/]);
});

test("temps de parole : il repart au joueur suivant, sonne, et marche sans noter", async ({ page }) => {
  await page.clock.install();
  await preparer(page, noms);
  await page.locator("#titre-tours").click();
  await page.locator("#regler-noter").uncheck();
  await page.locator("#titre-minuteur").click();
  await page.getByRole("radio", { name: "15 s" }).click();
  await expect(page.locator("#titre-minuteur")).toContainText("15 s chacun");
  await bouton(page, "Distribuer les mots").click();
  await lireLesMots(page, noms);
  const temps = page.getByRole("timer", { name: "Temps de parole" });
  await expect(temps).toHaveText("15 s");
  await bouton(page, "C'est parti").click();
  await page.clock.runFor(6_000);
  await expect(temps).toHaveText("9 s");
  const premier = await page.locator("h1 .nom").textContent();
  await bouton(page, "Au suivant").click();
  await expect(temps).toHaveText("15 s");
  expect(await page.locator("h1 .nom").textContent()).not.toBe(premier);
  await page.clock.runFor(16_000);
  await expect(temps).toHaveText("0 s");
  await expect(bouton(page, "Relancer")).toBeVisible();
  for (let k = 0; k < 4; k++) await bouton(page, "Au suivant").click();
  await expect(page.getByRole("heading", { name: "Tout le monde a parlé" })).toBeVisible();
  await expect(temps).toBeHidden();
  await bouton(page, "Passer au vote").click();
});

test("fiche : corriger un prénom, puis réunir deux fiches", async ({ page }) => {
  await avec(page, {
    joueurs: [{ nom: "Leo", points: 4 }], tables: [{ nom: "Famille", joueurs: ["Leo", "Léo", "Ana"] }],
    palmares: { citoyens: 5, joueurs: [ligne("Léo", 3), ligne("Leo", 2), ligne("Ana", 1)] },
  });
  await bouton(page, "Palmarès").click();
  await bouton(page, "Ana").click();
  await page.locator("#prenom").fill("Anna");
  await bouton(page, "Corriger").click();
  await expect(page.getByRole("heading", { name: "Anna" })).toBeVisible();
  await bouton(page, "Retour").click();
  await bouton(page, "Leo").click();
  await page.locator("#prenom").fill("Léo");
  await bouton(page, "Corriger").click();
  await expect(page.getByText("Léo a déjà une fiche (3 parties, 6 points)")).toBeVisible();
  expect((await lire(page)).palmares.joueurs).toHaveLength(3);
  await bouton(page, "Réunir").click();
  await expect(page.locator(".chiffres")).toContainText("5");
  const e = await lire(page);
  expect(e.palmares.joueurs.map((j) => [j.nom, j.parties, j.points])).toEqual([["Léo", 5, 10], ["Anna", 1, 2]]);
  expect(e.tables[0].joueurs).toEqual(["Léo", "Anna"]);
  expect(e.joueurs[0]).toEqual({ nom: "Léo", points: 4 });
  await page.locator("#oublier").click();
  await page.locator("#oublier").click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("deux joueurs assis ensemble ne se réunissent pas", async ({ page }) => {
  await avec(page, { joueurs: [{ nom: "Leo" }, { nom: "Léo" }], palmares: { citoyens: 1, joueurs: [ligne("Léo", 1), ligne("Leo", 1)] } });
  await bouton(page, "Palmarès").click();
  await bouton(page, "Leo").click();
  await page.locator("#prenom").fill("Léo");
  await bouton(page, "Corriger").click();
  await expect(page.getByText("Leo et Léo sont tous les deux à table.")).toBeVisible();
});

test("sauvegarde : tout se retrouve sur un téléphone neuf, un message coupé est refusé", async ({ page, context }) => {
  await page.addInitScript(() => { delete Navigator.prototype.share; });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await avec(page, { joueurs: [{ nom: "Ana", points: 2 }], parole: 45, mesMots: [["Œuf", "Île"]], palmares: { citoyens: 4, joueurs: [ligne("Ana", 4)] } });
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Sauvegarde/ }).click();
  await page.evaluate(() => { navigator.clipboard.writeText = (t) => { window.copie = t; return Promise.resolve(); }; });
  await bouton(page, "Copier ma sauvegarde").click();
  await expect(page.getByText("Copiée, colle-la dans un message")).toBeVisible();
  const message = await page.evaluate(() => window.copie);
  await avec(page, {});
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Sauvegarde/ }).click();
  await page.locator("#sauvegarde").fill(message.slice(0, -40));
  await bouton(page, "Lire la sauvegarde").click();
  await expect(page.getByText("Pas de sauvegarde entière")).toBeVisible();
  await page.locator("#sauvegarde").fill(message);
  await bouton(page, "Lire la sauvegarde").click();
  await expect(page.getByText("Elle contient 1 joueur, 4 parties et 1 paire ajoutée.")).toBeVisible();
  await bouton(page, "Remplacer par la sauvegarde").click();
  await expect(bouton(page, "Palmarès")).toBeVisible();
  const e = await lire(page);
  expect([e.parole, e.mesMots, e.palmares.joueurs[0].parties]).toEqual([45, [["Œuf", "Île"]], 4]);
});

test("les nouveautés s'annoncent une fois à qui jouait déjà, jamais à un nouveau venu", async ({ page }) => {
  await page.goto("/");
  await expect(bouton(page, "Nouvelle partie")).toBeVisible();
  await expect(bouton(page, "Quoi de neuf ?")).toHaveCount(0);
  await avec(page, { guide: true });
  await bouton(page, "Quoi de neuf ?").click();
  await expect(page.getByRole("heading", { name: "Une partie en un seul vote" })).toBeVisible();
  await bouton(page, "Retour").click();
  await expect(bouton(page, "Quoi de neuf ?")).toHaveCount(0);
});

test("rien ne déborde sur les nouveaux écrans d'un petit téléphone en gros caractères", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const verifier = async (ou) => {
    for (const taille of ["", "130%"]) {
      await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
      expect(await page.evaluate(() => {
        // Le texte lui-même, morceau par morceau : un titre trop long sort d'un bloc qui, lui, reste à sa place
        const defauts = [], r = document.createRange(), w = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          r.selectNodeContents(w.currentNode);
          for (const c of r.getClientRects()) if (c.width && (c.right > 320.5 || c.left < -0.5)) defauts.push(`texte : ${w.currentNode.data}`);
        }
        for (const e of document.querySelectorAll("main *:not(.rangee *)")) {
          const c = e.getBoundingClientRect();
          if (c.width && (c.right > 320.5 || c.left < -0.5)) defauts.push(`${e.tagName}.${e.className} : ${e.textContent.slice(0, 40)}`);
        }
        // Un nom qui passe sous le bouton d'à côté
        for (const li of document.querySelectorAll(".joueurs li")) {
          r.selectNodeContents(li.firstElementChild);
          const voisin = li.children[1]?.getBoundingClientRect().left ?? 1e4;
          if ([...r.getClientRects()].some((c) => c.right > voisin + 0.5)) defauts.push(`chevauche : ${li.textContent}`);
        }
        return defauts;
      }), `${ou} ${taille}`).toEqual([]);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  };
  const longs = ["Maximilien-Hugo", "Anne-Charlotte", "Wwwwwwwwwwwwwwww"];
  await avec(page, {
    guide: true, juge: true, vengeur: true, parole: 60, minuteur: 5, joueurs: longs.map((nom) => ({ nom, points: 0 })),
    ecartees: ["Le Petit Chaperon rouge|La Belle au bois dormant"],
    palmares: { citoyens: 1200, joueurs: [{ ...ligne(longs[2], 1200, 12345), mytho: 300, reussites: 100, demasque: 200 }] },
  });
  await verifier("accueil");
  await page.getByRole("button", { name: "Quoi de neuf ?" }).click();
  await verifier("nouveautés");
  await bouton(page, "Retour").click();
  await bouton(page, "Palmarès").click();
  await bouton(page, longs[2]).click();
  await verifier("fiche");
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.locator("#titre-roles").click();
  await page.locator("#titre-minuteur").click();
  await verifier("réglages");
  await page.getByRole("button", { name: /^Mots écartés/ }).click();
  await verifier("écartés");
  await page.getByRole("button", { name: /^Reprendre / }).click();
  expect((await lire(page)).ecartees).toEqual([]);
  await bouton(page, "Retour").click();
  await page.getByRole("button", { name: /^Sauvegarde/ }).click();
  await verifier("sauvegarde");
  await page.goto("/");
  await bouton(page, "Nouvelle partie").click();
  await bouton(page, "Distribuer les mots").click();
  await truquer(page, { [longs[0]]: ["citoyen", "vengeur"], [longs[1]]: ["citoyen", "juge"], [longs[2]]: ["imposteur"] });
  await lireLesMots(page, longs);
  await verifier("discussion");
  await bouton(page, "Passer au vote").click();
  await bouton(page, "Égalité, au Juge de trancher").click();
  await verifier("juge");
  await page.locator(".candidats label").first().click();
  await bouton(page, `Éliminer ${longs[0]}`).click();
  await expect(page.getByText("emporte quelqu'un")).toBeVisible();
  await verifier("vengeance");
  await page.locator(".candidats label").last().click();
  await bouton(page, `Emporter ${longs[2]}`).click();
  await bouton(page, "Voir le résultat").click();
  await page.locator("#titre-recit").click();
  await verifier("fin");
});
