import { Bag } from "@/components/store/bag";

export default async function BagPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Bag slug={slug} />;
}
