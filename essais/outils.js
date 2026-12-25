// Gestes communs aux essais : ce que ferait une vraie main.
export async function preparer(page, noms, mode = "proches") {
  await page.goto("/");
  await page.getByRole("button", { name: "Nouvelle partie" }).click();
  for (const nom of noms) {
    await page.getByLabel("Prénom du joueur à ajouter").fill(nom);
    await page.keyboard.press("Enter");
  }
  if (mode === "secret") await page.getByRole("radio", { name: /^Mot secret/ }).click();
}

/** Fait le tour des joueurs et rend ce que chacun a lu : { nom, mot }, mot nul s'il n'en a pas. */
export async function lireLesMots(page, noms) {
  const lus = [];
  for (const [i, nom] of noms.entries()) {
    await page.getByRole("heading", { name: nom }).waitFor();
    const pave = page.getByRole("button", { name: "Maintiens pour voir" });
    const { x, y, width, height } = await pave.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    const mot = await page.locator(".carte .mot").textContent();
    const sans = await page.getByText("Tu n'as pas de mot").count();
    lus.push({ nom, mot: sans ? null : mot });
    await page.mouse.up();
    await page.getByRole("button", { name: i < noms.length - 1 ? `C'est retenu, à ${noms[i + 1]}` : "C'est retenu, on commence" }).click();
  }
  return lus;
}

export async function eliminer(page, nom) {
  await page.getByRole("button", { name: "Passer au vote" }).click();
  await page.getByRole("radio", { name: nom, exact: true }).click();
  await page.getByRole("button", { name: `Éliminer ${nom}` }).click();
}
