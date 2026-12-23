import Link from "next/link";

const capabilities = [
  ["01", "A identidade da sua marca", "Uma vitrine própria para cada empresa, com coleções, cores e tamanhos."],
  ["02", "Da vitrine à loja física", "Catálogo e checkout online conectados à operação das suas lojas."],
  ["03", "Uma operação integrada", "Painel da equipe, filiais, locais de estoque e PDV no navegador."],
];

export default function Home() {
  return (
    <div className="mx-auto max-w-7xl px-6 sm:px-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d9dcd1] py-7">
        <span className="text-xl font-semibold tracking-tight">Moda Commerce<span className="text-[#64784b]">.</span></span>
        <Link href="/login" className="text-xs tracking-[0.15em] uppercase underline underline-offset-4">Acesso da equipe ↗</Link>
      </header>

      <main>
        <section className="grid gap-12 py-16 sm:py-24 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <p className="mb-6 text-xs font-semibold tracking-[0.2em] text-[#52633f] uppercase">Moda · tecnologia · conexão</p>
            <h1 className="max-w-3xl text-5xl leading-[1.07] font-medium tracking-tight sm:text-7xl">Sua marca.<br />Novas possibilidades.</h1>
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-[#58615a]">O próximo capítulo da sua loja começa aqui. Uma plataforma pensada para aproximar o e-commerce e as lojas físicas da sua marca de moda.</p>
          </div>

          <aside aria-labelledby="demo-title" className="rounded-2xl bg-[#253c30] p-8 text-[#f6f4ee] sm:p-10">
            <span className="inline-block rounded-full border border-[#809178] px-3 py-1 text-xs">Demonstrações disponíveis</span>
            <h2 id="demo-title" className="mt-10 text-3xl font-medium tracking-tight">Conheça a experiência</h2>
            <p className="mt-4 leading-relaxed text-[#d3dccf]">Duas marcas fictícias, duas identidades. Explore as primeiras vitrines e experimente suas sacolas independentes.</p>
            <nav aria-label="Lojas demonstrativas" className="mt-8 flex flex-col gap-4">
              <Link className="border border-[#809178] p-4 transition-colors hover:bg-[#364d3e]" href="/loja/casa-lume">Casa Lume ↗ <span className="block pt-1 text-xs text-[#d3dccf]">Natural, leve e essencial</span></Link>
              <Link className="border border-[#809178] p-4 transition-colors hover:bg-[#364d3e]" href="/loja/linha-violeta">Linha Violeta ↗ <span className="block pt-1 text-xs text-[#d3dccf]">Cor, ritmo e personalidade</span></Link>
            </nav>
          </aside>
        </section>

        <section aria-labelledby="vision-title" className="border-t border-[#d9dcd1] py-10 sm:py-14">
          <h2 id="vision-title" className="text-xs font-semibold tracking-[0.16em] uppercase">O que estamos construindo</h2>
          <div className="mt-8 grid gap-9 md:grid-cols-3">
            {capabilities.map(([number, title, description]) => (
              <article key={number}>
                <span className="text-sm text-[#64784b]">{number}</span>
                <h3 className="mt-4 text-xl font-medium">{title}</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-[#58615a]">{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#d9dcd1] py-6 text-sm text-[#58615a]">Moda Commerce · Vitrines demonstrativas com dados fictícios.</footer>
    </div>
  );
}
