// Tous les écrans passés à axe, l'outil de contrôle d'accessibilité : contraste, noms des boutons, structure.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { lireLesMots } from "./outils.js";

const noms = ["Alice", "Bruno", "Chloé", "David", "Emma"];
const bouton = (page, name) => page.getByRole("button", { name, exact: true });
const joueur = (nom, points) => ({ nom, parties: 4, points, gagnees: 2, mytho: 2, reussites: 1, demasque: 1 });

for (const apparence of ["clair", "sombre"]) {
  /** Ouvre le jeu avec un passé bien rempli et rend de quoi contrôler l'écran affiché. */
  const ouvrir = async (page, plus = {}) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate((e) => localStorage.setItem("dolos.1", JSON.stringify(e)), {
      apparence, guide: true, joueurs: noms.map((nom, i) => ({ nom, points: i * 2 })), mesMots: [["Loup", "Coyote"]], ecartees: ["Chat|Chien", "Loup|Renard"], remplacements: { "Loup|Renard": ["Loup", "Coyote"] }, vues: ["Cheval|Poney"],
      carnet: [{ le: 1e12, mode: "proches", mots: ["Lapin", "Lièvre"], gagnants: "citoyens", manches: 1, seul: null, menteurs: ["Alice"] },
        { le: 1e12, mode: "secret", mots: ["Vin", "Bière"], gagnants: "blanc", manches: 2, seul: "Bruno", menteurs: ["Bruno", "Emma"] }],
      tables: [{ nom: "Famille", joueurs: noms }], parole: 30, minuteur: 3, averti: true,
      palmares: { citoyens: 3, imposteurs: 1, joueurs: [...noms, "Farid"].map((n, i) => joueur(n, i * 2)) },
      soiree: { citoyens: 3, imposteurs: 1, depuis: 1e12, derniere: 1e12, joueurs: noms.map((n, i) => joueur(n, i * 2)) }, ...plus,
    });
    await page.reload();
    const defauts = [];
    const voir = async (ou) => {
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of violations) for (const n of v.nodes) defauts.push(`${ou} : ${v.id}, ${n.html.slice(0, 110)} ${n.any[0]?.message ?? ""}`);
    };
    return { voir, defauts };
  };
  const menu = async (page, nom) => { await page.goto("/"); await bouton(page, nom).click(); };

  test(`${apparence} : accueil, réglages et écrans annexes`, async ({ page }) => {
    const { voir, defauts } = await ouvrir(page);
    await voir("accueil");
    await bouton(page, "Quoi de neuf ?").click();
    await voir("nouveautés");
    for (const nom of ["Règles", "Partager", "Installer", "Palmarès"]) { await menu(page, nom); await voir(nom); }
    await page.getByRole("button", { name: /^La soirée/ }).click();
    await voir("soirée");
    await bouton(page, "Retour").click();
    await page.getByRole("button", { name: /^Le carnet/ }).click();
    await voir("carnet");
    await bouton(page, "Retour").click();
    await bouton(page, "Emma").click();
    await voir("fiche");
    await menu(page, "Réglages");
    for (const s of await page.locator("summary").all()) await s.click();
    await voir("réglages dépliés");
    for (const nom of [/^Mes mots/, /^Toutes les paires/, /^Mots écartés/, /^Sauvegarde/]) {
      await menu(page, "Réglages");
      await page.getByRole("button", { name: nom }).click();
      if (String(nom).includes("paires")) for (const s of (await page.locator("summary").all()).slice(0, 2)) await s.click();
      if (String(nom).includes("paires")) await page.getByRole("button", { name: /^Une meilleure idée/ }).first().click();
      await voir(String(nom));
    }
    expect(defauts).toEqual([]);
  });

  test(`${apparence} : une partie entière`, async ({ page }) => {
    const { voir, defauts } = await ouvrir(page, { vote: "secret", juge: true, vengeur: true });
    await bouton(page, "Nouvelle partie").click();
    for (const s of await page.locator("summary").all()) await s.click();
    await voir("table");
    await bouton(page, "Distribuer les mots").click();
    await voir("distribution");
    await page.evaluate(() => {
      const e = JSON.parse(localStorage.getItem("dolos.1"));
      const roles = { Alice: ["citoyen", "juge"], Bruno: ["citoyen", "vengeur"], David: ["blanc"], Emma: ["imposteur"] };
      for (const j of e.partie.joueurs) { delete j.pouvoir; [j.role, j.pouvoir] = roles[j.nom] ?? ["citoyen"]; }
      localStorage.setItem("dolos.1", JSON.stringify(e));
    });
    await page.reload();
    await bouton(page, "Reprendre la partie").click();
    await lireLesMots(page, noms);
    await voir("discussion");
    await bouton(page, "Un souci ?").click();
    await voir("un souci");
    await page.getByRole("button", { name: /^Quelqu'un doit partir/ }).click();
    await page.locator(".candidats label").first().click();
    await voir("départ");
    await bouton(page, "Retour").click();
    await bouton(page, "Retour").click();
    await bouton(page, "Passer au vote").click();
    await voir("urne");
    for (const contre of ["Bruno", "Alice", "Bruno", "Alice", "Chloé"]) {
      await page.getByRole("radio", { name: contre, exact: true }).click();
      await bouton(page, `Voter contre ${contre}`).click();
    }
    await voir("dépouillement");
    await bouton(page, "Au Juge de trancher").click();
    await page.locator(".candidats label").first().click();
    await voir("juge");
    await bouton(page, "Éliminer Bruno").click();
    await voir("vengeance");
    await page.getByRole("radio", { name: "David" }).click();
    await bouton(page, "Emporter David").click();
    await voir("dernière chance");
    await bouton(page, "Je ne sais pas").click();
    await expect(bouton(page, "Passer au vote")).toBeVisible();
    await bouton(page, "Passer au vote").click();
    for (const contre of ["Emma", "Emma", "Alice"]) {
      await page.getByRole("radio", { name: contre, exact: true }).click();
      await bouton(page, `Voter contre ${contre}`).click();
    }
    await bouton(page, "Éliminer Emma").click();
    await voir("révélation");
    await bouton(page, "Voir le résultat").click();
    await page.locator("#titre-recit").click();
    await voir("fin");
    expect(defauts).toEqual([]);
  });
}
