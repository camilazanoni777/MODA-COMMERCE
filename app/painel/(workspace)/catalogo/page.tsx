import Link from 'next/link';
import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import type { Category,ProductRow } from '@/lib/admin/types';
import { money } from '@/lib/bag';
import { Empty } from '@/components/admin/fields';
export default async function CatalogPage({searchParams}:{searchParams:Promise<{q?:string;categoria?:string;status?:string;pagina?:string}>}) {
  const ctx=await panelContext(),filters=await searchParams;
  const page=Math.max(1,Math.min(Number(filters.pagina)||1,10000));
  const categoriesResult=await ctx.client.from('categories').select('*').eq('company_id',ctx.company.id).order('name'); checkDb(categoriesResult.error);
  const categories=(categoriesResult.data ?? []) as Category[];
  let query=ctx.client.from('products').select('*',{count:'exact'}).eq('company_id',ctx.company.id).order('created_at',{ascending:false});
  if(filters.q?.trim()) query=query.ilike('name',`%${filters.q.trim().slice(0,80)}%`);
  if(categories.some(c=>c.id===filters.categoria)) query=query.eq('category_id',filters.categoria!);
  if(filters.status==='publicado' || filters.status==='rascunho') query=query.eq('published',filters.status==='publicado');
  const result=await query.range((page-1)*25,page*25-1); checkDb(result.error);
  const products=(result.data ?? []) as ProductRow[];
  function pageLink(n:number){const params=new URLSearchParams(); if(filters.q)params.set('q',filters.q);if(filters.categoria)params.set('categoria',filters.categoria);if(filters.status)params.set('status',filters.status);params.set('pagina',String(n));return `/painel/catalogo?${params}`;}
  return <><div className="admin-heading admin-heading-row"><div><p className="admin-eyebrow">Catálogo da empresa</p><h1>Suas peças</h1><p>{result.count ?? 0} produtos encontrados no banco.</p></div>{ctx.canCatalog && <Link href="/painel/catalogo/novo" className="admin-button">Criar produto</Link>}</div>
    <form method="get" className="admin-filters"><label>Buscar pelo nome<input name="q" defaultValue={filters.q} maxLength={80} placeholder="Ex.: Vestido Aurora"/></label><label>Categoria<select name="categoria" defaultValue={filters.categoria ?? ''}><option value="">Todas</option>{categories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Publicação<select name="status" defaultValue={filters.status ?? ''}><option value="">Todos</option><option value="publicado">Publicado</option><option value="rascunho">Rascunho</option></select></label><button className="admin-button">Filtrar</button><Link href="/painel/catalogo">Limpar</Link></form>
    {!products.length?<Empty>Nenhum produto corresponde aos filtros. {ctx.canCatalog?'Crie uma peça ou ajuste sua busca.':'Consulte o administrador para cadastrar peças.'}</Empty>:<div className="admin-table-wrap"><table><caption className="sr-only">Produtos cadastrados</caption><thead><tr><th>Peça</th><th>Categoria</th><th>Preço</th><th>Publicação</th><th>Ação</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><strong>{p.name}</strong><small>{p.slug}</small></td><td>{categories.find(c=>c.id===p.category_id)?.name ?? 'Sem categoria'}</td><td>{money(p.price_cents)}</td><td><span className={`admin-badge ${p.published?'is-live':''}`}>{p.published?'Publicado':'Rascunho'}</span></td><td><Link href={`/painel/catalogo/${p.id}`}>{ctx.canCatalog?'Editar':'Consultar'} →</Link></td></tr>)}</tbody></table></div>}
    <nav aria-label="Paginação do catálogo" className="admin-pagination">{page>1 && <Link href={pageLink(page-1)}>← Anterior</Link>}<span>Página {page}</span>{page*25<(result.count ?? 0) && <Link href={pageLink(page+1)}>Próxima →</Link>}</nav>
  </>;
}
