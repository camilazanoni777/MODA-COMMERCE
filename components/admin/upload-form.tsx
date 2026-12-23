import { ActionForm } from './action-form';
import { Field,Save } from './fields';
export function UploadForm({company,branch,kind,productId,position=0}:{company:string;branch:string;kind:'product'|'logo'|'banner';productId?:string;position?:number}) {
  return <ActionForm operation="upload" company={company} branch={branch} reset>
    <input type="hidden" name="kind" value={kind}/>{productId && <input type="hidden" name="product_id" value={productId}/>}
    <label className="admin-field">{kind==='product'?'Nova foto':kind==='logo'?'Novo logo':'Novo banner'}<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required/></label>
    <Field name="alt_text" label="Descrição da imagem" defaultValue={kind==='product'?'':kind==='logo'?'Logo da marca':'Banner da marca'}/>
    {kind==='product'?<Field name="position" type="number" min={0} max={10000} label="Ordem (zero é a primeira)" defaultValue={position}/>:<input type="hidden" name="position" value="0"/>}
    <p className="form-note">JPEG, PNG ou WebP, até 5 MB. SVG não é aceito. O arquivo fica no Storage da empresa ativa.</p><Save>Enviar imagem</Save>
  </ActionForm>;
}
