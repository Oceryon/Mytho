// Demandes de la première vraie partie : indices notés, plusieurs tours, joueurs déjà venus.
import { expect, test } from "@playwright/test";
import { eliminer, lireLesMots, preparer } from "./outils.js";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
});
const noms = ["Alice", "Bruno", "Chloé"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const lancer = async (page) => { await bouton(page, "Distribuer les mots").click(); return lireLesMots(page, noms); };
const assis = (page, nom) => page.getByRole("button", { name: new RegExp(`^Asseoir ${nom}, `) });
const parle = async (page) => (await page.locator("h1 .nom").textContent());

test("les indices se notent à la suite, se corrigent et se relisent au vote", async ({ page }) => {
  await preparer(page, noms);
  await lancer(page);
  const champ = page.locator("#indice-dit");
  const ordre = [await parle(page)];
  await champ.fill("Froid");
  await page.keyboard.press("Enter");
  await expect(champ).toBeFocused(); // le clavier reste ouvert d'un joueur à l'autre
  ordre.push(await parle(page));
  await champ.fill("le froid");
  await bouton(page, "Noter").click();
  await expect(page.getByText(`« le froid » a déjà été dit par ${ordre[0]}.`)).toBeVisible();
  ordre.push(await parle(page));
  expect(new Set(ordre).size).toBe(3);
  await bouton(page, "Passer").click();
  await expect(page.getByRole("heading", { name: "Tout le monde a parlé" })).toBeVisible();
  await expect(champ).toBeHidden();
  // Corriger le deuxième
  await page.getByRole("button", { name: new RegExp(`Noter l'indice .*${ordre[1]}`) }).click();
  await champ.fill("Banquise");
  await page.keyboard.press("Enter");
  await page.reload();
  await bouton(page, "Reprendre la partie").click();
  await expect(page.locator(".ordre li").nth(1)).toContainText("Banquise");
  await expect(page.locator(".ordre")).not.toContainText("le froid");
  // Un lecteur d'écran lit le nom du bouton : l'indice doit y être
  await expect(page.locator(".ordre button").nth(1)).toHaveAccessibleName(/^Noter l'indice .*, Banquise$/);
  await bouton(page, "Passer au vote").click();
  await expect(page.locator(".candidats label", { hasText: ordre[0] })).toContainText("Froid");
  await page.locator(".candidats label", { hasText: ordre[1] }).click();
  await expect(bouton(page, `Éliminer ${ordre[1]}`)).toBeVisible();
});

test("deux tours avant le vote : le minuteur repart, les indices s'ajoutent, on peut voter plus tôt", async ({ page }) => {
  await page.clock.install();
  await preparer(page, noms);
  await page.locator("#titre-tours").click();
  await page.getByRole("radio", { name: "2 tours" }).click();
  await page.locator("#titre-minuteur").click();
  await page.getByRole("radio", { name: "1 min" }).click();
  await lancer(page);
  const premier = await parle(page);
  await expect(page.getByText("Manche 1, tour 1")).toBeVisible();
  await expect(bouton(page, "Voter tout de suite")).toBeVisible();
  await bouton(page, "Lancer").click();
  await page.clock.runFor(20_000);
  await page.locator("#indice-dit").fill("Froid");
  await page.keyboard.press("Enter");
  await expect(bouton(page, "Pause")).toBeVisible(); // noter n'arrête pas le minuteur
  await expect(page.getByRole("timer")).toHaveText(/^0:(40|39)$/);
  await bouton(page, "Passer au tour 2").click();
  await expect(page.getByText("Manche 1, tour 2")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText("1:00");
  expect(await parle(page)).toBe(premier);
  await page.locator("#indice-dit").fill("Marche");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ordre li").first()).toContainText("Froid, Marche");
  await bouton(page, "Passer au vote").click();
  await bouton(page, "Égalité, personne ne sort").click();
  await expect(page.getByText("Manche 2, tour 1")).toBeVisible();
  await bouton(page, "Voter tout de suite").click();
  await expect(page.getByRole("heading", { name: "Qui est éliminé ?" })).toBeVisible();
});

test("sans noter, l'écran de discussion reste simple", async ({ page }) => {
  await preparer(page, noms);
  await page.locator("#titre-tours").click();
  await page.locator("#regler-noter").uncheck();
  await lancer(page);
  await expect(page.locator("#indice-dit")).toHaveCount(0);
  await expect(page.locator(".ordre li")).toHaveCount(3);
  await bouton(page, "Passer au vote").click();
});

test("un joueur déjà venu se rassoit avec ses parties et ses points, ou s'oublie", async ({ page }) => {
  await preparer(page, noms);
  const lus = await lancer(page);
  const imposteur = lus.find((l) => lus.filter((m) => m.mot === l.mot).length === 1).nom;
  const citoyen = noms.find((n) => n !== imposteur);
  await eliminer(page, imposteur);
  await bouton(page, "Voir le résultat").click();
  await bouton(page, "Table et réglages").click();
  for (const nom of noms) await bouton(page, `Retirer ${nom}`).click();
  await expect(assis(page, citoyen)).toContainText("1 partie, 2 points");
  await expect(assis(page, imposteur)).toContainText("1 partie, 0 point");
  await assis(page, citoyen).click();
  await expect(page.getByLabel("Joueur 1", { exact: true })).toHaveValue(citoyen);
  await expect(assis(page, citoyen)).toHaveCount(0);
  const oubli = page.getByRole("button", { name: `Oublier ${imposteur} et ses scores` });
  await oubli.click();
  await expect(oubli).toHaveText("Oublier ?");
  await oubli.click();
  await expect(oubli).toHaveCount(0);
  await page.reload();
  await bouton(page, "Palmarès").click();
  await expect(page.locator("tbody")).toContainText(citoyen);
  await expect(page.locator("tbody")).not.toContainText(imposteur);
});

test("rien ne déborde avec de longs indices sur un petit téléphone en gros caractères", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const longs = ["Maximilien-Hugo", "Anne-Charlotte", "Wwwwwwwwwwwwwwww"];
  const verifier = async (ou) => expect(await page.evaluate(() => [...document.querySelectorAll("main *:not(.rangee *)")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > 320.5 || r.left < -0.5); })
    .map((e) => `${e.tagName}.${e.className} : ${e.textContent.slice(0, 40)}`)), ou).toEqual([]);
  await preparer(page, longs);
  await bouton(page, "Distribuer les mots").click();
  await lireLesMots(page, longs);
  for (const t of ["Anticonstitutionnellement et longtemps", "W".repeat(40), "Court"]) {
    await page.locator("#indice-dit").fill(t);
    await page.keyboard.press("Enter");
  }
  await page.locator(".ordre li button").first().click();
  for (const taille of ["", "130%"]) {
    await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
    await verifier(`discussion ${taille}`);
  }
  await bouton(page, "Passer au vote").click();
  await verifier("vote");
});

test("une paire ratée s'écarte pendant la partie ou à la fin, et se reprend dans les réglages", async ({ page }) => {
  const ecartees = () => page.evaluate(() => JSON.parse(localStorage.getItem("dolos.1")).ecartees);
  await preparer(page, noms);
  const avant = (await lancer(page)).map((l) => l.mot);
  await bouton(page, "Un souci avec un mot ?").click();
  await bouton(page, "Et ne plus jamais proposer ceux-là").click();
  const apres = await lireLesMots(page, noms);
  expect((await ecartees())[0].split("|").sort()).toEqual([...new Set(avant)].sort());
  expect(apres.map((l) => l.mot)).not.toEqual(avant);
  const imposteur = apres.find((l) => apres.filter((m) => m.mot === l.mot).length === 1).nom;
  await eliminer(page, imposteur);
  await bouton(page, "Voir le résultat").click();
  await page.locator("#ecarter").click();
  expect(await ecartees()).toHaveLength(2);
  await expect(page.locator("#ecarter")).toHaveText("Ces mots ne reviendront plus. Annuler");
  await page.locator("#ecarter").click();
  expect(await ecartees()).toHaveLength(1);
  await page.goto("/");
  await bouton(page, "Réglages").click();
  await page.getByRole("button", { name: /^Mots écartés/ }).click();
  await page.getByRole("button", { name: /^Reprendre / }).click();
  expect(await ecartees()).toEqual([]);
});

test("clavier ouvert, les boutons du bas ne couvrent pas le champ de l'indice", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await preparer(page, noms);
  await lancer(page);
  await page.locator("#indice-dit").focus();
  await page.setViewportSize({ width: 360, height: 340 }); // ce que laisse un clavier Android
  await page.locator("#indice-dit").scrollIntoViewIfNeeded();
  const [champ, pied] = await Promise.all(["#indice-dit", ".pied"].map((s) => page.locator(s).boundingBox()));
  expect(champ.y + champ.height).toBeLessThanOrEqual(Math.min(pied.y, 340));
  expect(champ.width).toBeGreaterThan(120);
});
