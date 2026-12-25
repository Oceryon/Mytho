// Les yeux des coupes grecques : le buveur qui levait sa coupe portait un masque.
// Celui de droite est une copie à qui il manque le bas, comme la statue modelée par Dolos.

const OEIL = "M8 108C42 46 138 40 166 106C173 126 181 139 194 150C171 152 155 147 145 139C108 170 46 160 8 108Z";
const SOURCIL = "M6 72C48 2 146 -4 192 74C142 24 58 28 6 72Z";

const disques = `
  <circle cx="92" cy="104" r="45" fill="var(--trait)"/>
  <circle cx="92" cy="104" r="36" fill="var(--blanc-oeil)"/>
  <circle cx="92" cy="104" r="29" fill="var(--pourpre)"/>
  <circle cx="92" cy="104" r="15" fill="var(--pupille)"/>`;

const oeil = (copie) => `
  <g${copie ? ' transform="translate(400) scale(-1 1)"' : ""}>
    <path class="sourcil" d="${SOURCIL}" fill="var(--trait)"/>
    <g class="oeil">
      <path d="${OEIL}" fill="var(--blanc-oeil)" stroke="var(--trait)" stroke-width="7" stroke-linejoin="round"/>
      <g${copie ? ' clip-path="url(#argile)"' : ""}>${disques}</g>
    </g>
  </g>`;

/** Les deux yeux, ouverts ou fermés selon la classe « ouverts ». */
export function yeux(ouverts) {
  const boite = document.createElement("div");
  boite.className = "yeux" + (ouverts ? " ouverts" : "");
  boite.setAttribute("aria-hidden", "true");
  boite.innerHTML = `<svg viewBox="0 0 400 172">
    <clipPath id="argile"><rect x="0" y="0" width="200" height="126"/></clipPath>
    ${oeil(false)}${oeil(true)}</svg>`;
  return boite;
}
