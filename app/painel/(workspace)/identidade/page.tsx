import Image from 'next/image';
import Link from 'next/link';
import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import { mediaUrl } from '@/lib/admin/media';
import type { Settings,Collection } from '@/lib/admin/types';
import { ActionForm } from '@/components/admin/action-form';
import { UploadForm } from '@/components/admin/upload-form';
import { Field,Save } from '@/components/admin/fields';
export default async function Identity() {
  const ctx=await panelContext(),company=ctx.company.id,branch=ctx.branch?.id ?? '';
  const settingsResult=await ctx.client.from('storefront_settings').select('*').eq('company_id',company).maybeSingle();checkDb(settingsResult.error);
  const s=settingsResult.data as Settings|null;
  const collectionsResult=await ctx.client.from('collections').select('*').eq('company_id',company).eq('published',true).order('name');checkDb(collectionsResult.error);
  return <><div className="admin-heading admin-heading-row"><div><p className="admin-eyebrow">A expressão da sua marca</p><h1>Identidade da vitrine</h1><p>Configurações reais salvas no banco. As alterações salvas aparecem na vitrine pública ao recarregar.</p></div><Link href="/painel/identidade/preview" className="admin-button">Abrir prévia</Link></div>
    <section className="admin-card"><h2>Nome, paleta e destaque</h2><ActionForm operation="identity" company={company} branch={branch}><fieldset disabled={!ctx.canCatalog}><div className="admin-form-grid"><Field name="display_name" label="Nome da vitrine" defaultValue={s?.display_name ?? ctx.company.name}/><label className="admin-field">Composição visual<select name="theme" defaultValue={s?.theme ?? 'lume'}><option value="lume">Editorial natural</option><option value="violeta">Gráfica expressiva</option></select></label><Field name="primary_color" label="Cor principal (botões)" type="color" defaultValue={s?.primary_color ?? '#84442f'}/><Field name="background_color" label="Cor de fundo" type="color" defaultValue={s?.background_color ?? '#f9f5ed'}/><Field name="text_color" label="Cor do texto" type="color" defaultValue={s?.text_color ?? '#382c24'}/><label className="admin-field">Coleção em destaque<select name="featured_collection_id" defaultValue={s?.featured_collection_id ?? ''}><option value="">Sem coleção em destaque</option>{((collectionsResult.data ?? []) as Collection[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div><Field name="banner_title" label="Título do banner" required={false} defaultValue={s?.banner_title}/><p className="form-note">A paleta deve manter contraste mínimo de 4,5:1 para texto/fundo e texto branco/botão.</p>{ctx.canCatalog && <Save>Salvar identidade</Save>}</fieldset></ActionForm></section>
    <div className="admin-columns">{await Promise.all((['logo','banner'] as const).map(async kind=>{const path=s?.[kind==='logo'?'logo_path':'banner_path'] ?? null,url=await mediaUrl(ctx.client,path,company);return <section className="admin-card" key={kind}><h2>{kind==='logo'?'Logo':'Banner'}</h2>{url?<Image className="admin-identity-image" src={url} alt={kind==='logo'?'Logo da vitrine':'Banner da vitrine'} width={600} height={300} unoptimized/>:<p className="admin-empty">Nenhuma imagem cadastrada.</p>}{ctx.canCatalog && <><UploadForm company={company} branch={branch} kind={kind}/>{path && <ActionForm operation="identity-clear-image" company={company} branch={branch}><input type="hidden" name="kind" value={kind==='logo'?'logo_path':'banner_path'}/><button className="admin-text-button">Retirar {kind} da identidade</button></ActionForm>}</>}</section>;}))}</div>
  </>;
}
