import type { Product, Variant } from "@/lib/types";

function variants(prefix: string, colors: [string, string][]): Variant[] {
  return colors.flatMap(([color, hex], colorIndex) =>
    ["P", "M", "G"].map((size, sizeIndex) => ({
      id: `${prefix}-${colorIndex}-${size}`, color, hex, size,
      stock: colorIndex === 0 && sizeIndex === 2 ? 0 : 5,
    })),
  );
}

const productsByStore: Record<string, Product[]> = {
  "casa-lume": [
    {
      id: "lume-vestido", slug: "vestido-aurora", name: "Vestido Aurora", category: "Vestidos", priceCents: 28990,
      description: "Um vestido midi de linhas suaves, alças largas e caimento solto. Feito para acompanhar manhãs tranquilas e encontros ao pôr do sol.",
      material: "Composição fictícia: 70% viscose, 30% linho. Modelagem ampla. Lavar à mão com água fria.",
      images: ["/illustrations/aurora.svg", "/illustrations/aurora-detail.svg"],
      variants: variants("aurora", [["Areia", "#c5a67c"], ["Terracota", "#ad5e44"]]),
    },
    {
      id: "lume-camisa", slug: "camisa-brisa", name: "Camisa Brisa", category: "Camisas", priceCents: 18990,
      description: "Camisa de mangas curtas com gola aberta e botões frontais. Uma peça versátil para usar solta ou com um nó na cintura.",
      material: "Composição fictícia: 100% algodão. Modelagem reta. Lavar em ciclo delicado.",
      images: ["/illustrations/brisa.svg", "/illustrations/brisa-detail.svg"],
      variants: variants("brisa", [["Oliva", "#69754e"], ["Cru", "#d8ccb6"]]),
    },
    {
      id: "lume-calca", slug: "calca-horizonte", name: "Calça Horizonte", category: "Calças", priceCents: 24990,
      description: "Cintura alta e pernas amplas para deixar o movimento acontecer. Bolsos laterais e cós confortável para o dia inteiro.",
      material: "Composição fictícia: 55% linho, 45% viscose. Modelagem pantalona. Secar à sombra.",
      images: ["/illustrations/horizonte.svg", "/illustrations/horizonte-detail.svg"],
      variants: variants("horizonte", [["Caramelo", "#a77c51"], ["Preto", "#34322f"]]),
    },
  ],
  "linha-violeta": [
    {
      id: "violeta-top", slug: "top-orbita", name: "Top Órbita", category: "Tops", priceCents: 12990,
      description: "Top de alças largas e decote quadrado, com estrutura macia. Cor em evidência para criar combinações do seu jeito.",
      material: "Composição fictícia: 95% algodão, 5% elastano. Modelagem ajustada. Lavar com cores semelhantes.",
      images: ["/illustrations/orbita.svg", "/illustrations/orbita-detail.svg"],
      variants: variants("orbita", [["Lilás", "#a68acb"], ["Lima", "#b9c65c"]]),
    },
    {
      id: "violeta-saia", slug: "saia-pulso", name: "Saia Pulso", category: "Saias", priceCents: 21990,
      description: "Saia midi com recortes gráficos e cintura marcada. Uma silhueta que encontra equilíbrio entre atitude e conforto.",
      material: "Composição fictícia: 98% algodão, 2% elastano. Modelagem evasê. Não usar alvejante.",
      images: ["/illustrations/pulso.svg", "/illustrations/pulso-detail.svg"],
      variants: variants("pulso", [["Ameixa", "#66416e"], ["Rosa", "#d58d9c"]]),
    },
    {
      id: "violeta-jaqueta", slug: "jaqueta-vertice", name: "Jaqueta Vértice", category: "Jaquetas", priceCents: 35990,
      description: "Jaqueta curta com ombros levemente amplos e bolsos frontais. A terceira peça para transformar uma combinação básica.",
      material: "Composição fictícia: 100% sarja de algodão. Modelagem ampla. Lavar do avesso.",
      images: ["/illustrations/vertice.svg", "/illustrations/vertice-detail.svg"],
      variants: variants("vertice", [["Verde ácido", "#b3bd64"], ["Violeta", "#7661a6"]]),
    },
  ],
};

export function getProducts(storeSlug: string): Product[] {
  return Object.hasOwn(productsByStore, storeSlug) ? productsByStore[storeSlug] : [];
}

export function getProduct(storeSlug: string, productSlug: string) {
  return getProducts(storeSlug).find((product) => product.slug === productSlug);
}
