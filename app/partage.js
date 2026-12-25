// Échanger ses paires de mots : un lien qui les contient, ou un simple texte à coller.
// La liste voyage après le « # » de l'adresse, que les navigateurs n'envoient jamais au serveur.
import { clePaire, normaliser } from "./moteur.js";

const LONGUEUR_MAX = 26;
export const PAIRES_MAX = 500;

/** La partie de l'adresse qui contient les paires. */
export function coder(paires) {
  const octets = new TextEncoder().encode(paires.map((p) => p.join("|")).join("\n"));
  const b64 = btoa(Array.from(octets, (o) => String.fromCharCode(o)).join(""));
  return "#mots=" + b64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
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
