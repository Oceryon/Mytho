// Version 1.8.0 : parcourir toutes les paires, chercher un mot, écarter les faibles.
import { expect, test } from "@playwright/test";
import { CATEGORIES } from "../app/mots.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const ecartees = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("dolos.1")).ecartees);
const ouvrir = async (page) => {
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Toutes les paires/ }).click();
};

test("on cherche un mot, on écarte sa paire, et la liste part", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = async ({ text }) => { window.envoye = text; }; });
  await ouvrir(page);
  await expect(page.locator("details")).toHaveCount(CATEGORIES.length);
  await expect(page.locator("main li")).toHaveCount(CATEGORIES.reduce((s, c) => s + c.paires.length, 0));
  const champ = page.getByLabel("Chercher un mot");
  await champ.fill("pingou");
  await expect(page.locator("details:visible")).toHaveCount(1);
  await expect(page.locator("main li:visible")).toHaveCount(1);
  await bouton(page, "Écarter Pingouin / Manchot").click();
  await expect(bouton(page, "Reprendre Pingouin / Manchot")).toBeVisible();
  await champ.fill("ECLAIR"); // sans accent ni majuscule, dans trois catégories
  expect(await page.locator("main li:visible").count()).toBeGreaterThan(1);
  await bouton(page, "Écarter Éclair / Tonnerre").click();
  await champ.fill("xyzxyz");
  await expect(page.getByText("Aucune paire avec ce mot.")).toBeVisible();
  await champ.fill("");
  await expect(page.locator("details:visible")).toHaveCount(CATEGORIES.length);
  await expect(page.locator("main li:visible")).toHaveCount(0); // tout se replie
  await bouton(page, "Envoyer les 2 paires écartées").click();
  expect(await page.evaluate(() => window.envoye)).toBe("Paires à revoir dans Mytho :\nManchot / Pingouin\nTonnerre / Éclair");
  await champ.fill("tonnerre");
  await bouton(page, "Reprendre Éclair / Tonnerre").click();
  expect(await ecartees(page)).toEqual(["Manchot|Pingouin"]);
  await bouton(page, "Retour").click();
  await expect(page.getByRole("button", { name: /^Mots écartés/ })).toContainText("1 paire");
});

test("écarter au milieu d'une longue liste ne la fait pas bouger", async ({ page }) => {
  await ouvrir(page);
  await page.locator("summary").first().click();
  const b = page.getByRole("button", { name: /^Écarter Courgette/ });
  await b.scrollIntoViewIfNeeded();
  const avant = await page.evaluate(() => scrollY);
  expect(avant).toBeGreaterThan(200);
  await b.click();
  await expect(page.getByRole("button", { name: /^Reprendre Courgette/ })).toBeVisible();
  expect(Math.abs(await page.evaluate(() => scrollY) - avant)).toBeLessThan(2);
});

test("les paires tiennent sur un petit téléphone en gros caractères", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await ouvrir(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = "130%"; document.querySelectorAll("details").forEach((d) => { d.open = true; }); });
  expect(await page.evaluate(() => {
    const r = document.createRange();
    return [...document.querySelectorAll(".joueurs li")].filter((li) => {
      r.selectNodeContents(li.firstElementChild);
      const bouton = li.lastElementChild.getBoundingClientRect();
      return bouton.right > 320.5 || [...r.getClientRects()].some((c) => c.right > bouton.left + 0.5);
    }).map((li) => li.textContent);
  })).toEqual([]);
});
