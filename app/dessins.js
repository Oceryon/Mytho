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
