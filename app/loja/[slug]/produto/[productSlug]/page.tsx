import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/store/product-detail";
import { store, catalog } from "@/lib/storefront";

type Props = { params: Promise<{ slug: string; productSlug: string }> };
async function load(params: Props['params']) {
  const {slug,productSlug}=await params;
  const shop=await store(slug);
  if (!shop) notFound();
  const [product]=await catalog(slug,productSlug);
  if (!product) notFound();
  return {slug,product,shop};
}
export async function generateMetadata({params}:Props) {
  const {shop,product}=await load(params);
  return {title:product.name+' | '+shop.brand.name,description:product.description || product.name};
}
export default async function ProductPage({params}:Props) {
  const {slug,product}=await load(params);
  return <ProductDetail key={product.id} slug={slug} product={product} />;
}
