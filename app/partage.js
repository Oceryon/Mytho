// Échanger ses paires de mots : un lien qui les contient, ou un simple texte à coller.
// La liste voyage après le « # » de l'adresse, que les navigateurs n'envoient jamais au serveur.
import { clePaire, normaliser } from "./moteur.js";

const LONGUEUR_MAX = 26;
export const PAIRES_MAX = 500;

function emballer(texte) {
  const octets = new TextEncoder().encode(texte);
  const b64 = btoa(Array.from(octets, (o) => String.fromCharCode(o)).join(""));
  return b64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** La partie de l'adresse qui contient les paires. */
export const coder = (paires) => "#mots=" + emballer(paires.map((p) => p.join("|")).join("\n"));

/** Ce qui ne voyage pas : la partie en cours, les mots déjà joués et le carnet (trop longs) et ce qui ne vaut que pour ce téléphone. */
const RESTE_ICI = ["partie", "ecran", "vues", "carnet", "nouveautes"];

/** Tout le jeu dans un message. */
export const coderSauvegarde = (etat) => "Mytho-sauvegarde:"
  + emballer(JSON.stringify(Object.fromEntries(Object.entries(etat).filter(([cle]) => !RESTE_ICI.includes(cle)))));

/** Le contenu d'une sauvegarde, à faire relire par la mémoire, ou null si le message n'en contient pas d'entière. */
export function lireSauvegarde(message) {
  const brut = decoder(message.match(/Mytho-sauvegarde:([\w-]+)/)?.[1] ?? "");
  try { return JSON.parse(brut)?.palmares ? brut : null; } catch { return null; }
}

function decoder(code) {
  try {
    const brut = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(brut, (c) => c.charCodeAt(0)));
  } catch { return ""; } // lien coupé ou recopié de travers
}

/** Une paire propre, ou null si elle ne se joue pas. */
export function nettoyer(mots) {
  const paire = mots.map((m) => m.trim().replace(/[\s|]+/g, " "));
  const bonne = paire.length === 2 && paire.every((m) => m && m.length <= LONGUEUR_MAX && normaliser(m))
    && normaliser(paire[0]) !== normaliser(paire[1]);
  return bonne ? paire : null;
}

/** Lit un message qui contient un lien, ou des lignes « mot | mot voisin » (la barre / marche aussi). */
export function lirePaires(texte) {
  const lien = texte.match(/#mots=([\w-]+)/);
  const vues = new Set(), paires = [];
  for (const ligne of (lien ? decoder(lien[1]) : texte).split(/\r?\n/)) {
    const paire = nettoyer(ligne.split(ligne.includes("|") ? "|" : /[/\t]/));
    if (!paire || vues.has(clePaire(paire)) || paires.length >= PAIRES_MAX) continue;
    vues.add(clePaire(paire));
    paires.push(paire);
  }
  return paires;
}
