import Link from 'next/link';
import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import type { ProductRow,VariantRow } from '@/lib/admin/types';
import { ActionForm } from '@/components/admin/action-form';
import { Field,Check,Save,Empty } from '@/components/admin/fields';
export default async function Variants({searchParams}:{searchParams:Promise<{produto?:string}>}) {
  const ctx=await panelContext(),query=await searchParams,company=ctx.company.id,branch=ctx.branch?.id ?? '';
  const productResult=await ctx.client.from('products').select('id,name').eq('company_id',company).order('name');checkDb(productResult.error);
  const products=(productResult.data ?? []) as ProductRow[];
  const chosen=products.find(p=>p.id===query.produto) ?? products[0];
  const variantResult=chosen?await ctx.client.from('product_variants').select('*').eq('company_id',company).eq('product_id',chosen.id).order('sku'):{data:[],error:null};checkDb(variantResult.error);
  const variants=(variantResult.data ?? []) as VariantRow[];
  function variantForm(variant?:VariantRow){return <ActionForm operation="variant" company={company} branch={branch} id={variant?.id} reset={!variant}><input type="hidden" name="product_id" value={chosen?.id ?? ''}/><fieldset disabled={!ctx.canCatalog}><div className="admin-form-grid"><Field name="sku" label="SKU único na empresa" defaultValue={variant?.sku}/><Field name="size" label="Tamanho" defaultValue={variant?.size}/><Field name="color" label="Nome da cor" defaultValue={variant?.color}/><Field name="color_hex" label="Cor hexadecimal" type="color" defaultValue={variant?.color_hex ?? '#84442f'}/></div><Check name="active" label="Variante ativa" checked={variant?.active ?? true}/>{ctx.canCatalog && <Save>{variant?'Salvar variante':'Criar variante'}</Save>}</fieldset></ActionForm>;}
  return <><div className="admin-heading"><p className="admin-eyebrow">Grade de produtos</p><h1>Variantes</h1><p>Uma variante representa uma combinação de cor e tamanho. SKU não pode se repetir dentro da empresa.</p></div><form method="get" className="admin-filters"><label>Produto<select name="produto" defaultValue={chosen?.id ?? ''}>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="admin-button" disabled={!products.length}>Carregar variantes</button>{chosen && <Link href={`/painel/catalogo/${chosen.id}`}>Abrir produto →</Link>}</form>
    {!chosen?<Empty>Cadastre uma peça antes de criar variantes.</Empty>:<section className="admin-card"><h2>{chosen.name}</h2>{!variants.length && <Empty>Nenhuma variante cadastrada para esta peça.</Empty>}{variants.map(v=><details key={v.id} className="admin-details"><summary>{v.sku} · {v.color} / {v.size} · {v.active?'Ativa':'Inativa'}</summary>{variantForm(v)}</details>)}{ctx.canCatalog && <details className="admin-details" open={!variants.length}><summary>Criar variante</summary>{variantForm()}</details>}</section>}
  </>;
}
