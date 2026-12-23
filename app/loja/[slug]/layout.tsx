import { notFound } from "next/navigation";
import { store } from "@/lib/storefront";
import { BagProvider } from "@/components/store/bag-provider";
import { StoreShell } from "@/components/store/store-shell";
import "./store.css";

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{slug:string}> };
export async function generateMetadata({params}:Props) {
  const shop=await store((await params).slug);
  if (!shop) notFound();
  return {title:shop.brand.name+' | Moda Commerce', description:shop.brand.introduction};
}
export default async function StoreLayout({params,children}:Props & {children:React.ReactNode}) {
  const {slug}=await params;
  const shop=await store(slug);
  if (!shop) notFound();
  return <BagProvider key={shop.id} slug={slug}><StoreShell brand={shop.brand} identity={shop.identity}>{children}</StoreShell></BagProvider>;
}
