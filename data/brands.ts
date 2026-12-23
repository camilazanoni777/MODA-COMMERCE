import type { Brand } from "@/lib/types";

// Identidade e conteúdo editorial, separados do catálogo fictício.
export const brands: Brand[] = [
  {
    slug: "casa-lume", name: "Casa Lume", theme: "lume",
    collection: "Coleção Dias de Sol",
    headline: "Leveza para habitar o dia.",
    introduction: "Texturas naturais, silhuetas livres e tempo para o que importa. Vista seus pequenos rituais.",
    caption: "Menos pressa. Mais presença.",
  },
  {
    slug: "linha-violeta", name: "Linha Violeta", theme: "violeta",
    collection: "Coleção Fora da Linha",
    headline: "Seu ritmo. Suas regras.",
    introduction: "Cor, movimento e personalidade. Peças para inventar novas versões de você todos os dias.",
    caption: "O comum não faz a nossa linha.",
  },
];

export function getBrand(slug: string) {
  return brands.find((brand) => brand.slug === slug);
}
