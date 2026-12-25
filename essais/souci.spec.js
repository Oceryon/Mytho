// Version 1.7.0 : départ en cours de partie, imposteurs avertis, règles en jeu, mots corrigés.
import { expect, test } from "@playwright/test";
import { lireLesMots, preparer } from "./outils.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});
const noms = ["Alice", "Bruno", "Chloé", "David", "Emma"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const lire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("dolos.1")));
/** Alice est l'imposteur, les autres sont citoyens, et la discussion commence. */
const lancer = async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparer(page, noms);
  await bouton(page, "Distribuer les mots").click();
  await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem("dolos.1"));
    e.partie.joueurs.forEach((j, i) => { j.role = i ? "citoyen" : "imposteur"; });
    localStorage.setItem("dolos.1", JSON.stringify(e));
  });
  await page.reload();
  await bouton(page, "Reprendre la partie").click();
};
const partir = async (page, nom) => {
  await bouton(page, "Un souci ?").click();
  await page.getByRole("button", { name: /^Quelqu'un doit partir/ }).click();
  await page.getByRole("radio", { name: nom, exact: true }).click();
  await bouton(page, `${nom} s'en va`).click();
};

test("quelqu'un part : la partie continue, survit à une fermeture, et se raconte à la fin", async ({ page }) => {
  await lancer(page);
  await lireLesMots(page, noms);
  await partir(page, "Emma");
  await expect(page.getByText("Emma s'en va, et était")).toBeVisible();
  await expect(page.getByText("Encore 1 adversaire à démasquer.")).toBeVisible();
  await page.reload();
  await bouton(page, "Reprendre la partie").click();
  await bouton(page, "Continuer la partie").click();
  await expect(page.locator(".ordre")).not.toContainText("Emma");
  await bouton(page, "Passer au vote").click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.getByRole("radio", { name: "Alice", exact: true }).click();
  await bouton(page, "Éliminer Alice").click();
  await bouton(page, "Voir le résultat").click();
  await expect(page.getByRole("row", { name: /^Emma Citoyen \+2 2$/ })).toBeVisible();
  await page.locator("#titre-recit").click();
  await expect(page.locator(".recit")).toContainText("Emma s'en va : Citoyen.");
  await expect(page.locator(".recit")).not.toContainText("Égalité");
  const e = await lire(page);
  expect(e.joueurs).toEqual(["Alice", "Bruno", "Chloé", "David"].map((nom, i) => ({ nom, points: i ? 2 : 0 })));
  // Emma n'est plus distribuée ; si elle revient, ses points sont là
  await bouton(page, "Rejouer").click();
  expect((await lire(page)).partie.joueurs).toHaveLength(4);
  await page.goto("/");
  await bouton(page, "Nouvelle partie").click();
  await page.getByLabel("Prénom du joueur à ajouter").fill("Emma");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await lire(page)).joueurs.at(-1)).toEqual({ nom: "Emma", points: 2 });
});

test("le seul imposteur part : la partie s'arrête, sans points pour personne", async ({ page }) => {
  await lancer(page);
  await lireLesMots(page, noms);
  await partir(page, "Alice");
  await expect(page.getByText("personne ne marque de points")).toBeVisible();
  await expect(page.getByText(/^Les mots étaient «\s.+\s» et «\s.+\s»\.$/)).toBeVisible();
  const e = await lire(page);
  expect([e.partie, e.soiree.joueurs, e.joueurs.length]).toEqual([null, [], 4]);
  await page.goBack();
  await expect(bouton(page, "Nouvelle partie")).toBeVisible();
  await expect(bouton(page, "Reprendre la partie")).toHaveCount(0);
});

test("les règles se relisent en pleine partie, et l'on revient à la discussion", async ({ page }) => {
  await lancer(page);
  await lireLesMots(page, noms);
  await bouton(page, "Un souci ?").click();
  await page.getByRole("button", { name: /^Relire les règles/ }).click();
  await expect(page.getByRole("heading", { name: "Qui gagne" })).toBeVisible();
  await expect(bouton(page, "Essayer en une minute")).toHaveCount(0);
  await bouton(page, "Retour").click();
  await bouton(page, "Retour").click();
  await expect(bouton(page, "Passer au vote")).toBeVisible();
});

test("imposteurs avertis : le mot le dit à eux seuls", async ({ page }) => {
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.locator("#titre-roles").click();
  await page.locator("#regler-averti").check();
  await expect(page.getByText("Les imposteurs reçoivent un mot voisin, et le savent.")).toBeVisible();
  await lancer(page);
  for (const [i, nom] of noms.entries()) {
    await page.getByRole("heading", { name: nom }).waitFor();
    const { x, y, width, height } = await bouton(page, "Maintiens pour voir").boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await expect(page.locator(".carte .mot")).toBeVisible();
    await expect(page.locator(".carte").getByText("Tu es l'imposteur")).toHaveCount(i ? 0 : 1);
    await page.mouse.up();
    await page.getByRole("button", { name: /^C'est retenu/ }).click();
  }
});

test("une paire de « Mes mots » se corrige sur place", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("dolos.1", JSON.stringify({ guide: true, mesMots: [["Chat", "Chein"], ["Lune", "Soleil"]] })));
  await page.reload();
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Mes mots/ }).click();
  await bouton(page, "Chat / Chein").click();
  await page.getByLabel("Mot voisin").fill("Chien");
  await bouton(page, "Corriger la paire").click();
  expect((await lire(page)).mesMots).toEqual([["Chat", "Chien"], ["Lune", "Soleil"]]);
  await expect(bouton(page, "Ajouter la paire")).toBeVisible();
  await bouton(page, "Chat / Chien").click();
  await page.getByLabel("Mot", { exact: true }).fill("Soleil");
  await page.getByLabel("Mot voisin").fill("Lune");
  await bouton(page, "Corriger la paire").click();
  await expect(page.getByText("Cette paire est déjà là.")).toBeVisible();
});
