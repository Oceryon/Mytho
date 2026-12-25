// Les idoles des Cyclades : des figurines de marbre au visage lisse, où seul le nez est taillé.
// Celle de Dolos est une copie. L'argile lui a manqué pour les pieds, comme dans la fable.

const COUPE = "M42 60H58V82C76 83 88 88 86 99C83 122 75 150 70 176L65 213H35L30 176C25 150 17 122 14 99C12 88 24 83 42 82Z"; // la copie s\'arrête aux chevilles
const ENTIER = "M42 60H58V82C76 83 88 88 86 99C83 122 75 150 70 176L65 211L69 225Q58 232 51 223V214H49V223Q42 232 31 225L35 211L30 176C25 150 17 122 14 99C12 88 24 83 42 82Z";
const TETE = "M27 9Q50 -1 73 9C80 30 70 69 50 69C30 69 20 30 27 9Z";
const NEZ = "M50 22L55 45Q50 49 45 45Z";
const TRAITS = "M24 115H70M30 126H75M50 162V211";

/** @param role "citoyen" (marbre), "imposteur" (rose, sans pieds) ou "blanc" (un simple contour) */
export function idole(role) {
  return `<g class="idole ${role}">
    <path class="masse" d="${role === "imposteur" ? COUPE : ENTIER}"/><path class="masse" d="${TETE}"/>
    <path class="trait" d="${TRAITS}"/><path class="nez" d="${NEZ}"/>
  </g>`;
}

/** Une rangée d'idoles posées sur la même ligne. */
export function rangee(roles, classe = "") {
  const boite = document.createElement("div");
  boite.className = `rangee ${classe}`.trim();
  boite.setAttribute("aria-hidden", "true");
  const pas = 92;
  boite.innerHTML = `<svg viewBox="0 0 ${roles.length * pas + 8} 230">${roles
    .map((r, i) => `<g transform="translate(${i * pas})">${idole(r)}</g>`).join("")}</svg>`;
  return boite;
}

/** Code QR de https://oceryon.github.io/Dolos/, figé ici : l'adresse ne change pas. */
export function codeQR() {
  const boite = document.createElement("div");
  boite.className = "qr";
  boite.innerHTML = `<svg viewBox="-4 -4 33 33" role="img" aria-label="Code QR vers oceryon.github.io/Dolos" shape-rendering="crispEdges"><path d="M0 0h7v1h-7zM8 0h1v1h-1zM11 0h1v1h-1zM13 0h1v1h-1zM16 0h1v1h-1zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM9 1h3v1h-3zM14 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h1v1h-1zM12 2h4v1h-4zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM10 3h6v1h-6zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h1v1h-1zM10 4h1v1h-1zM12 4h1v1h-1zM15 4h2v1h-2zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h2v1h-2zM12 5h3v1h-3zM16 5h1v1h-1zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h7v1h-7zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h3v1h-3zM0 8h4v1h-4zM6 8h1v1h-1zM8 8h4v1h-4zM14 8h4v1h-4zM20 8h3v1h-3zM24 8h1v1h-1zM0 9h1v1h-1zM3 9h1v1h-1zM7 9h1v1h-1zM11 9h1v1h-1zM13 9h1v1h-1zM19 9h1v1h-1zM23 9h1v1h-1zM1 10h4v1h-4zM6 10h1v1h-1zM8 10h4v1h-4zM14 10h1v1h-1zM17 10h1v1h-1zM19 10h1v1h-1zM0 11h1v1h-1zM3 11h1v1h-1zM8 11h1v1h-1zM12 11h2v1h-2zM15 11h1v1h-1zM17 11h2v1h-2zM20 11h3v1h-3zM0 12h1v1h-1zM2 12h2v1h-2zM6 12h1v1h-1zM8 12h2v1h-2zM12 12h3v1h-3zM17 12h2v1h-2zM20 12h1v1h-1zM22 12h3v1h-3zM1 13h1v1h-1zM3 13h3v1h-3zM11 13h2v1h-2zM15 13h6v1h-6zM24 13h1v1h-1zM1 14h1v1h-1zM3 14h1v1h-1zM6 14h2v1h-2zM9 14h2v1h-2zM12 14h3v1h-3zM17 14h1v1h-1zM20 14h1v1h-1zM22 14h2v1h-2zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h2v1h-2zM7 15h2v1h-2zM10 15h2v1h-2zM14 15h1v1h-1zM16 15h5v1h-5zM24 15h1v1h-1zM0 16h2v1h-2zM3 16h5v1h-5zM10 16h1v1h-1zM13 16h1v1h-1zM15 16h10v1h-10zM8 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM24 17h1v1h-1zM0 18h7v1h-7zM9 18h1v1h-1zM13 18h1v1h-1zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM22 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM10 19h1v1h-1zM12 19h1v1h-1zM14 19h3v1h-3zM20 19h1v1h-1zM23 19h1v1h-1zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h3v1h-3zM16 20h6v1h-6zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM8 21h4v1h-4zM13 21h1v1h-1zM17 21h2v1h-2zM20 21h3v1h-3zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM8 22h6v1h-6zM16 22h1v1h-1zM18 22h1v1h-1zM20 22h1v1h-1zM22 22h2v1h-2zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h1v1h-1zM10 23h1v1h-1zM13 23h1v1h-1zM15 23h1v1h-1zM20 23h1v1h-1zM22 23h1v1h-1zM0 24h7v1h-7zM8 24h2v1h-2zM11 24h4v1h-4zM19 24h6v1h-6z"/></svg>`;
  return boite;
}

/** Largeur du plus long morceau d'un texte, pour une taille de 1. */
let mesure;
export function largeur(texte) {
  mesure ??= document.createElement("canvas").getContext("2d");
  mesure.font = "800 100px Bricolage, system-ui, sans-serif";
  return (Math.max(...texte.split(" ").map((m) => mesure.measureText(m).width)) * 0.0102).toFixed(3);
}

/** Réduit le mot jusqu'à ce que chaque ligne tienne dans la fenêtre, arrondi compris. Répond faux si rien n'y fait. */
export function tenir(carte) {
  const fenetre = carte.closest(".fenetre"), r = document.createRange();
  r.selectNodeContents(carte);
  const dedans = (x, y) => fenetre.contains(document.elementFromPoint(x, y));
  for (let taille = 1; taille > 0.4; taille -= 0.06) {
    carte.style.setProperty("--tenir", taille);
    if ([...r.getClientRects()].every((l) => [0.25, 0.8].every((v) =>
      dedans(l.left + 1, l.top + l.height * v) && dedans(l.right - 1, l.top + l.height * v)))) return true;
  }
  return false;
}
