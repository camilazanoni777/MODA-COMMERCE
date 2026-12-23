import Link from 'next/link';
import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
export default async function Overview() {
  const ctx=await panelContext();
  const result=await ctx.client.rpc('admin_overview',{p_company_id:ctx.company.id,p_branch_id:ctx.branch?.id ?? null});
  checkDb(result.error);
  const data=result.data as Record<string,number>;
  return <><div className="admin-heading"><p className="admin-eyebrow">Sua operação, em um só lugar</p><h1>Visão geral</h1><p>Indicadores consultados no banco para {ctx.company.name}. Estoque: {ctx.branch?.name ?? 'locais autorizados'}.</p></div>
    <div className="admin-metrics">{[['products','Produtos cadastrados'],['published','Produtos publicados'],['variants','Variantes ativas'],['physical','Unidades físicas'],['reserved','Unidades reservadas'],['available','Unidades disponíveis']].map(([key,label])=><article key={key}><p>{label}</p><strong>{new Intl.NumberFormat('pt-BR').format(data[key])}</strong></article>)}</div>
    <div className="admin-columns"><section className="admin-card"><h2>Próximas ações</h2><p>Cadastre e publique peças, confira o estoque e mantenha a identidade da marca atualizada.</p><div className="admin-quick-links"><Link href="/painel/catalogo">Consultar catálogo →</Link><Link href="/painel/estoque">Ver saldos e movimentações →</Link><Link href="/painel/identidade/preview">Visualizar identidade →</Link></div></section>
    <section className="admin-card"><h2>Pedidos e vendas</h2><div className="admin-empty">Ainda não há módulo de pedidos ou pagamentos conectado. Nenhum faturamento simulado é exibido.</div><p className="form-note">Reservas de checkout e PDV serão desenvolvidas depois. A sacola demonstrativa não reserva estoque.</p></section></div></>;
}
