// Ilustrações SVG originais deste projeto. Sem fotografias ou dependências externas.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const destination = fileURLToPath(new URL("../public/illustrations/", import.meta.url));
mkdirSync(destination, { recursive: true });
const pieces = [
  { slug: "aurora", name: "Vestido Aurora", background: "#e8dfd0", color: "#c5a67c", kind: "dress" },
  { slug: "brisa", name: "Camisa Brisa", background: "#e0e3d6", color: "#69754e", kind: "shirt" },
  { slug: "horizonte", name: "Calça Horizonte", background: "#e9e0d6", color: "#a77c51", kind: "pants" },
  { slug: "orbita", name: "Top Órbita", background: "#e7ddf3", color: "#a68acb", kind: "top" },
  { slug: "pulso", name: "Saia Pulso", background: "#ead6df", color: "#66416e", kind: "skirt" },
  { slug: "vertice", name: "Jaqueta Vértice", background: "#e3e8cc", color: "#b3bd64", kind: "jacket" },
];
function garment(kind, color) {
  const shapes = {
    dress: '<path d="M240 175 L263 165 Q300 200 337 165 L360 175 L350 295 Q360 405 425 590 Q300 625 175 590 Q240 405 250 295Z"/><path d="M240 175L250 295M360 175L350 295M250 295Q300 308 350 295M270 340L240 570M330 340L360 570" class="seam"/>',
    shirt: '<path d="M240 210L270 190L330 190L360 210L430 285L385 335L355 310L365 525Q300 545 235 525L245 310L215 335L170 285Z"/><path d="M270 190L300 245L330 190M300 245V530M245 310L250 255M355 310L350 255" class="seam"/><path d="M270 190L250 230L280 255L300 245L320 255L350 230L330 190" fill="#ffffff22"/><g fill="#ffffffb0" stroke="none"><circle cx="300" cy="285" r="4"/><circle cx="300" cy="335" r="4"/><circle cx="300" cy="385" r="4"/><circle cx="300" cy="435" r="4"/><circle cx="300" cy="485" r="4"/></g>',
    pants: '<path d="M220 180L380 180L390 310L405 600L315 600L300 335L285 600L195 600L210 310Z"/><path d="M220 205H380M300 205V335M225 215Q230 275 212 285M375 215Q370 275 388 285M250 330L240 570M350 330L360 570" class="seam"/>',
    top: '<path d="M235 235L270 235L275 285L325 285L330 235L365 235L355 330L370 490Q300 510 230 490L245 330Z"/><path d="M245 330Q300 345 355 330M240 470Q300 487 360 470M260 350V455M280 350V460M300 350V465M320 350V460M340 350V455" class="seam"/>',
    skirt: '<path d="M245 235L355 235Q365 390 425 570Q300 615 175 570Q235 390 245 235Z"/><path d="M245 260H355M275 270L245 580M325 270L355 580" class="seam"/><path d="M250 350L390 470L375 490L240 375Z" fill="#ffffff20"/>',
    jacket: '<path d="M250 205L275 185L325 185L350 205L385 220L435 430L390 445L355 330L365 500L235 500L245 330L210 445L165 430L215 220Z"/><path d="M275 185L300 250L325 185M300 250V500M240 460H360M255 315H285V365H255ZM315 315H345V365H315Z" class="seam"/><path d="M275 185L250 220L275 265L300 250L325 265L350 220L325 185" fill="#ffffff30"/><g fill="#ffffffaa" stroke="none"><circle cx="300" cy="295" r="4"/><circle cx="300" cy="350" r="4"/><circle cx="300" cy="405" r="4"/><circle cx="300" cy="460" r="4"/></g>',
  };
  return `<g fill="${color}" stroke="#30251f45" stroke-width="2" stroke-linejoin="round">${shapes[kind]}</g>`;
}
for (const piece of pieces) {
  for (const detail of [false, true]) {
    const image = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750" viewBox="0 0 600 750"><title>${piece.name} — ilustração ${detail ? "de detalhe" : "frontal"}</title><defs><radialGradient id="light"><stop stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><filter id="shadow" x="-40%" y="-30%" width="180%" height="180%"><feDropShadow dx="9" dy="18" stdDeviation="13" flood-color="#35251c" flood-opacity=".14"/></filter><style>.seam{fill:none;stroke:#30251f40;stroke-width:2}</style></defs><path fill="${piece.background}" d="M0 0H600V750H0Z"/><circle cx="180" cy="150" r="450" fill="url(#light)"/><path d="M35 0V750M565 0V750" stroke="#fff" stroke-opacity=".25"/><g filter="url(#shadow)" transform="${detail ? "translate(-100,-100) scale(1.4)" : "translate(0,5)"}">${garment(piece.kind, piece.color)}</g><text x="35" y="710" font-family="Arial,sans-serif" font-size="10" letter-spacing="3" fill="#30251f99">ESTUDO DE PEÇA / ${detail ? "DETALHE" : "FRENTE"}</text></svg>`;
    writeFileSync(`${destination}${piece.slug}${detail ? "-detail" : ""}.svg`, image);
  }
}
console.log("12 placeholders SVG originais gerados.");
