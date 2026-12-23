import type { ProductRow,Category } from '@/lib/admin/types';
import { ActionForm } from './action-form';
import { Field,Check,Save } from './fields';

export function ProductForm({company,branch,product,categories,editable}:{company:string;branch:string;product?:ProductRow;categories:Category[];editable:boolean}) {
  return <ActionForm operation="product" company={company} branch={branch} id={product?.id}>
    <fieldset disabled={!editable || !categories.length}>
      <div className="admin-form-grid"><Field name="name" label="Nome da peça" defaultValue={product?.name}/><Field name="slug" label="Slug (letras minúsculas e hífens)" defaultValue={product?.slug}/></div>
      <label className="admin-field">Descrição<textarea name="description" defaultValue={product?.description} maxLength={5000} rows={4}/></label>
      <div className="admin-form-grid"><label className="admin-field">Categoria<select name="category_id" defaultValue={product?.category_id ?? ''} required><option value="">Selecione</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}{!c.active?' (inativa)':''}</option>)}</select></label>
      <Field name="price" label="Preço em reais" defaultValue={product ? (product.price_cents/100).toFixed(2) : ''} placeholder="129,90"/></div>
      <Check name="published" label="Publicado no catálogo do banco" checked={product?.published}/>
      <p className="form-note">A publicação exige categoria ativa. As duas vitrines demonstrativas continuam lendo o catálogo local.</p>
      {editable && <Save>{product?'Salvar produto':'Criar rascunho'}</Save>}
    </fieldset>
    {!categories.length && <p className="admin-error">Crie uma categoria em Categorias e coleções antes de cadastrar peças.</p>}
  </ActionForm>;
}
