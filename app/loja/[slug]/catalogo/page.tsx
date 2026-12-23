import { Catalog } from "@/components/store/catalog";
import { catalog } from "@/lib/storefront";

export default async function CatalogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Catalog slug={slug} products={await catalog(slug)} />;
}
