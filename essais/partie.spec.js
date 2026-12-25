import { expect, test } from "@playwright/test";
import { eliminer, lireLesMots, preparer } from "./outils.js";

const NOMS = ["Alice", "Bruno", "Chloé", "David", "Emma"];

// Aucune erreur ne doit passer inaperçue, quel que soit l'essai.
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});

/** Le mot le plus lu est celui des citoyens. */
function demasquer(lus) {
  const compte = {};
  for (const { mot } of lus) if (mot) compte[mot] = (compte[mot] ?? 0) + 1;
  const motCitoyen = Object.entries(compte).sort((a, b) => b[1] - a[1])[0][0];
  return {
    motCitoyen,
    citoyens: lus.filter((l) => l.mot === motCitoyen).map((l) => l.nom),
    imposteurs: lus.filter((l) => l.mot && l.mot !== motCitoyen).map((l) => l.nom),
    blancs: lus.filter((l) => !l.mot).map((l) => l.nom),
  };
}

test("mots proches : les citoyens gagnent, puis on rejoue avec les points", async ({ page }) => {
  await preparer(page, NOMS);
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  const r = demasquer(await lireLesMots(page, NOMS));
  expect([r.citoyens.length, r.imposteurs.length, r.blancs.length]).toEqual([3, 1, 1]);
  await expect(page.getByRole("heading")).not.toContainText(r.blancs[0]);

  await eliminer(page, r.imposteurs[0]);
  await expect(page.getByRole("heading", { name: "Imposteur" })).toBeVisible();
  await expect(page.getByText("Encore 1 adversaire à démasquer.")).toBeVisible();
  await page.getByRole("button", { name: "Manche suivante" }).click();
  await expect(page.getByText("Manche 2")).toBeVisible();

  await eliminer(page, r.blancs[0]);
  await expect(page.getByRole("heading", { name: "M. Blanc" })).toBeVisible();
  await page.getByLabel("Le mot des citoyens").fill("xyz");
  await page.getByRole("button", { name: "Proposer" }).click();
  await expect(page.getByText("« xyz » n'est pas le mot.")).toBeVisible();
  await page.getByRole("button", { name: "Continuer" }).click();

  await expect(page.getByRole("heading", { name: "Les citoyens gagnent" })).toBeVisible();
  await expect(page.getByText("Mot des citoyens").locator("..")).toContainText(r.motCitoyen);
  await expect(page.getByRole("row", { name: new RegExp(r.citoyens[0]) })).toContainText("+2");
  await page.getByRole("button", { name: "Rejouer" }).click();
  await expect(page.getByText("1 sur 5")).toBeVisible();
});

test("mot secret : l'imposteur éliminé trouve le mot et gagne seul", async ({ page }) => {
  await preparer(page, NOMS, "secret");
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  const r = demasquer(await lireLesMots(page, NOMS));
  expect([r.citoyens.length, r.imposteurs.length, r.blancs.length]).toEqual([4, 0, 1]);
  await eliminer(page, r.blancs[0]);
  await page.getByLabel("Le mot des citoyens").fill(r.motCitoyen.toLowerCase());
  await page.getByRole("button", { name: "Proposer" }).click();
  await expect(page.getByRole("heading", { name: `${r.blancs[0]} a trouvé le mot` })).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(r.blancs[0]) })).toContainText("+6");
});

test("l'imposteur gagne quand il ne reste qu'un citoyen", async ({ page }) => {
  const noms = NOMS.slice(0, 3);
  await preparer(page, noms);
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  // À trois, deux joueurs ont le même mot : le troisième est l'imposteur.
  const r = demasquer(await lireLesMots(page, noms));
  await eliminer(page, r.citoyens[0]);
  await expect(page.getByRole("heading", { name: "Citoyen" })).toBeVisible();
  await page.getByRole("button", { name: "Voir le résultat" }).click();
  await expect(page.getByRole("heading", { name: "L'imposteur gagne" })).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(r.imposteurs[0]) })).toContainText("+10");
});

test("le mot disparaît dès qu'on relâche, et l'on ne passe pas sans l'avoir lu", async ({ page }) => {
  await preparer(page, NOMS);
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  const suite = page.locator(".pied .principal");
  await expect(suite).toBeHidden();
  const pave = page.getByRole("button", { name: "Maintiens pour voir" });
  await pave.hover();
  await page.mouse.down();
  await expect(page.locator(".carte .mot")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".carte")).toBeEmpty();
  await expect(suite).toBeVisible();
  // Au clavier aussi
  await pave.focus();
  await page.keyboard.down("Space");
  await expect(page.locator(".carte .mot")).toBeVisible();
  await page.keyboard.up("Space");
  await expect(page.locator(".carte")).toBeEmpty();
});

test("une partie se reprend après fermeture, et l'on revoit un mot oublié", async ({ page }) => {
  await preparer(page, NOMS);
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  const lus = await lireLesMots(page, NOMS);
  await page.reload();
  await page.getByRole("button", { name: "Reprendre la partie" }).click();
  await page.getByRole("button", { name: "Un souci avec un mot ?" }).click();
  await page.getByRole("button", { name: "Chloé" }).click();
  await page.getByRole("button", { name: "Maintiens pour voir" }).hover();
  await page.mouse.down();
  await expect(page.locator(".carte .mot")).toHaveText(lus[2].mot ?? "M. Blanc");
  await page.mouse.up();
  await page.getByRole("button", { name: "Reprendre la discussion" }).click();
  await page.getByRole("button", { name: "Passer au vote" }).click();
  await page.getByRole("button", { name: "Égalité, personne ne sort" }).click();
  await expect(page.getByText("Manche 2")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Reprendre la partie" })).toBeVisible();
});

test("les réglages : doublon refusé, rôles bornés, au moins une catégorie", async ({ page }) => {
  await preparer(page, ["Alice", "alice", "Bruno"]);
  await expect(page.getByRole("button", { name: "Encore 1 joueur" })).toBeDisabled();
  await page.getByLabel("Prénom du joueur à ajouter").fill("ALICE");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Il y a déjà ALICE dans la partie.")).toBeVisible();
  for (const nom of ["Chloé", "David", "Emma"]) {
    await page.getByLabel("Prénom du joueur à ajouter").fill(nom);
    await page.keyboard.press("Enter");
  }
  await page.locator("#titre-roles").click();
  await expect(page.getByRole("button", { name: "Plus : Imposteurs" })).toBeDisabled();
  await page.getByRole("button", { name: "Moins : M. Blanc" }).click();
  await page.getByRole("button", { name: "Plus : Imposteurs" }).click();
  await expect(page.getByRole("status", { name: "Imposteurs" })).toHaveText("2");
  await page.getByRole("button", { name: "Revenir au conseil" }).click();
  await expect(page.getByRole("status", { name: "Imposteurs" })).toHaveText("1");
  await page.locator("#titre-mots").click();
  await page.getByRole("button", { name: "Tout décocher" }).click();
  await expect(page.getByRole("button", { name: "Choisis au moins une catégorie" })).toBeDisabled();
});

test("mes mots servent de catégorie, sans que rien ne s'injecte", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Mes mots" }).click();
  await page.getByLabel("Mot", { exact: true }).fill("<b>Tonton</b>");
  await page.getByLabel("Mot voisin").fill("Parrain");
  await page.getByRole("button", { name: "Ajouter la paire" }).click();
  await expect(page.getByText("<b>Tonton</b> / Parrain")).toBeVisible();
  await page.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByRole("heading", { name: "Réglages" })).toBeVisible();
  await page.getByRole("button", { name: "Retour" }).click();
  await page.getByRole("button", { name: "Nouvelle partie" }).click();
  const noms = NOMS.slice(0, 3);
  for (const nom of noms) {
    await page.getByLabel("Prénom du joueur à ajouter").fill(nom);
    await page.keyboard.press("Enter");
  }
  await page.locator("#titre-mots").click();
  await page.getByRole("button", { name: "Tout décocher" }).click();
  await page.getByRole("checkbox", { name: "Mes mots" }).click();
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  for (const { mot } of await lireLesMots(page, noms)) expect(["<b>Tonton</b>", "Parrain"]).toContain(mot);
});

test("le minuteur sonne la fin", async ({ page }) => {
  await page.clock.install();
  await preparer(page, NOMS.slice(0, 3));
  await page.getByText("Minuteur").click();
  await page.getByRole("radio", { name: "2 min" }).click();
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  await lireLesMots(page, NOMS.slice(0, 3));
  const cadran = page.getByRole("timer");
  await expect(cadran).toHaveText("2:00");
  await page.getByRole("button", { name: "Lancer" }).click();
  await page.clock.runFor(30_000);
  await expect(cadran).toHaveText("1:30");
  await page.getByRole("button", { name: "Pause" }).click();
  await page.clock.runFor(30_000);
  await expect(cadran).toHaveText("1:30");
  await page.getByRole("button", { name: "Reprendre" }).click();
  await page.clock.runFor(91_000);
  await expect(cadran).toHaveText("0:00");
  await expect(page.getByRole("button", { name: "Relancer" })).toBeVisible();
});

test("le jeu s'ouvre sans connexion", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "Playwright ne coupe pas le réseau des service workers sous WebKit");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => {
    const [nom] = await caches.keys();
    return nom ? (await (await caches.open(nom)).keys()).length : 0;
  })).toBeGreaterThan(8);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mytho" })).toBeVisible();
  await page.getByRole("button", { name: "Règles" }).click();
  await expect(page.getByRole("heading", { name: "Qui gagne" })).toBeVisible();
});

test("rien ne déborde, même sur un petit écran avec les mots les plus longs", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const noms = ["Maximilien-Hugo", "Anne-Charlotte", "Wwwwwwwwwwwwwwww"];
  await preparer(page, noms);
  // Rend les éléments fautifs, pour savoir où chercher. On compare à 320 et pas à innerWidth :
  // un téléphone élargit la page en silence quand quelque chose dépasse, et innerWidth avec.
  const deborde = () => page.evaluate(() => [...document.querySelectorAll("main *:not(.rangee *)")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.right > 320.5 || r.left < -0.5; })
    .map((e) => `${e.tagName}.${e.className} : ${e.textContent.slice(0, 40)}`));
  expect(await deborde()).toEqual([]);
  await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem("dolos.1"));
    e.mesMots = [["Conducteur de bus", "La Belle au bois dormant"]];
    e.categories = ["perso"];
    localStorage.setItem("dolos.1", JSON.stringify(e));
  });
  await page.reload();
  await page.getByRole("button", { name: "Nouvelle partie" }).click();
  await page.getByRole("button", { name: "Distribuer les mots" }).click();
  await page.getByRole("button", { name: "Maintiens pour voir" }).hover();
  await page.mouse.down();
  await expect(page.locator(".carte .mot")).toBeVisible();
  expect(await deborde()).toEqual([]);
  await page.mouse.up();
  await lireLesMots(page, noms);
  expect(await deborde()).toEqual([]);
  await eliminer(page, noms[2]);
  expect(await deborde()).toEqual([]);
});
