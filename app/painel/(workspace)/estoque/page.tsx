import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import type { ProductRow,VariantRow,Location,Balance,Movement } from '@/lib/admin/types';
import { ActionForm } from '@/components/admin/action-form';
import { Field,Save,Empty } from '@/components/admin/fields';
export default async function Stock({searchParams}:{searchParams:Promise<{local?:string}>}) {
  const ctx=await panelContext(),query=await searchParams,company=ctx.company.id;
  let locationsQuery=ctx.client.from('stock_locations').select('*').eq('company_id',company).order('name');
  if(ctx.branch) locationsQuery=locationsQuery.eq('branch_id',ctx.branch.id);
  const locationsResult=await locationsQuery;checkDb(locationsResult.error);
  const locations=(locationsResult.data ?? []) as Location[];
  const chosen=locations.find(l=>l.id===query.local) ?? locations[0];
  const productResult=await ctx.client.from('products').select('id,name').eq('company_id',company);checkDb(productResult.error);
  const products=(productResult.data ?? []) as ProductRow[];
  const variantsResult=await ctx.client.from('product_variants').select('*').eq('company_id',company).order('sku');checkDb(variantsResult.error);
  const variants=(variantsResult.data ?? []) as VariantRow[];
  const balanceResult=chosen?await ctx.client.from('stock_balances').select('*').eq('company_id',company).eq('stock_location_id',chosen.id):{data:[],error:null};checkDb(balanceResult.error);
  const balances=(balanceResult.data ?? []) as Balance[];
  const movementResult=chosen?await ctx.client.from('stock_movements').select('*',{count:'exact'}).eq('company_id',company).eq('stock_location_id',chosen.id).order('created_at',{ascending:false}).limit(50):{data:[],count:0,error:null};checkDb(movementResult.error);
  const movements=(movementResult.data ?? []) as Movement[];
  function label(variant:VariantRow){return `${products.find(p=>p.id===variant.product_id)?.name ?? 'Produto'} · ${variant.color} / ${variant.size} · ${variant.sku}`;}
  return <><div className="admin-heading"><p className="admin-eyebrow">Fonte única de estoque</p><h1>Estoque por local</h1><p>Disponível = físico − reservado. A sacola de demonstração não altera estes saldos.</p></div><form method="get" className="admin-filters"><label>Local autorizado<select name="local" defaultValue={chosen?.id ?? ''}>{locations.map(l=><option key={l.id} value={l.id}>{l.name}{l.active?'':' (inativo)'}</option>)}</select></label><button className="admin-button" disabled={!locations.length}>Consultar local</button></form>
    {!chosen?<Empty>Nenhum local de estoque autorizado neste contexto. Confira a empresa e a filial selecionadas.</Empty>:<>
      <section className="admin-card"><h2>{chosen.name}</h2>{!variants.length?<Empty>Nenhuma variante cadastrada.</Empty>:<div className="admin-table-wrap"><table><caption className="sr-only">Saldo das variantes neste local</caption><thead><tr><th>Peça / variante</th><th>Físico</th><th>Reservado</th><th>Disponível</th></tr></thead><tbody>{variants.map(v=>{const b=balances.find(b=>b.variant_id===v.id);return <tr key={v.id}><td>{label(v)}{!v.active && <small>Variante inativa</small>}</td><td>{b?.physical ?? 0}</td><td>{b?.reserved ?? 0}</td><td><strong>{b?.available ?? 0}</strong></td></tr>;})}</tbody></table></div>}<p className="form-note">Uma variante sem movimentação neste local começa com zero unidades. Reservas ainda não têm operação de criação no painel.</p></section>
      {ctx.canStock && chosen.active && <section className="admin-card"><h2>Entrada ou ajuste</h2><p>Entrada adiciona unidades; ajuste é um delta positivo ou negativo. O motivo e sua autoria serão registrados.</p><ActionForm operation="stock" company={company} branch={ctx.branch?.id ?? ''}><input type="hidden" name="stock_location_id" value={chosen.id}/><input type="hidden" name="request_id" value={crypto.randomUUID()}/><label className="admin-field">Variante ativa<select name="variant_id" required defaultValue=""><option value="">Selecione</option>{variants.filter(v=>v.active).map(v=><option key={v.id} value={v.id}>{label(v)}</option>)}</select></label><div className="admin-form-grid"><label className="admin-field">Tipo<select name="kind"><option value="receipt">Entrada</option><option value="adjustment">Ajuste (delta)</option></select></label><Field name="quantity_delta" type="number" min={-2147483647} max={2147483647} step="1" label="Quantidade (ex.: 2 ou -1)"/></div><label className="admin-field">Motivo<textarea name="reason" required minLength={3} maxLength={500} rows={3}/></label><Save>Registrar movimentação</Save></ActionForm></section>}
      <section className="admin-card"><h2>Histórico de movimentações</h2><p className="form-note">{movementResult.count ?? 0} registros neste local. Exibindo os 50 mais recentes; o histórico é imutável.</p>{!movements.length?<Empty>Nenhuma movimentação registrada neste local.</Empty>:<div className="admin-table-wrap"><table><thead><tr><th>Data</th><th>SKU</th><th>Tipo / delta</th><th>Físico antes → depois</th><th>Motivo</th><th>Autor</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(m.created_at))}</td><td>{variants.find(v=>v.id===m.variant_id)?.sku ?? m.variant_id}</td><td>{m.kind==='receipt'?'Entrada':m.kind==='adjustment'?'Ajuste':'Baixa'} / {m.quantity_delta>0?'+':''}{m.quantity_delta}</td><td>{m.physical_before} → {m.physical_after}</td><td>{m.reason}</td><td><span title={m.actor_user_id}>{m.actor_user_id===ctx.user.id?'Você':m.actor_user_id.slice(0,8)+'…'}</span></td></tr>)}</tbody></table></div>}</section>
    </>}
  </>;
}
