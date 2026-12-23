import Link from "next/link";

export default function NotFound() {
  return <main className="mx-auto flex min-h-[80vh] max-w-xl flex-col justify-center gap-6 px-6 py-20"><p className="text-sm tracking-widest">MODA COMMERCE / 404</p><h1 className="text-4xl font-medium">Não encontramos esta página.</h1><p>A loja ou a peça procurada não existe neste endereço. Escolha uma das lojas demonstrativas para continuar.</p><Link className="underline underline-offset-4" href="/loja/casa-lume">Visitar Casa Lume →</Link><Link className="underline underline-offset-4" href="/loja/linha-violeta">Visitar Linha Violeta →</Link><Link className="underline underline-offset-4" href="/">Voltar ao Moda Commerce</Link></main>;
}
