export function Field({label,name,defaultValue='',type='text',required=true,min,max,step,placeholder}: {
  label:string;name:string;defaultValue?:string|number;type?:string;required?:boolean;min?:number;max?:number;step?:string;placeholder?:string;
}) {
  return <label className="admin-field">{label}<input name={name} type={type} defaultValue={defaultValue} required={required} min={min} max={max} step={step} placeholder={placeholder}/></label>;
}
export function Check({name,label,checked=false}:{name:string;label:string;checked?:boolean}) {
  return <label className="admin-check"><input type="checkbox" name={name} defaultChecked={checked}/>{label}</label>;
}
export function Empty({children}:{children:React.ReactNode}) { return <div className="admin-empty">{children}</div>; }
export function Save({children='Salvar'}:{children?:React.ReactNode}) { return <button className="admin-button" type="submit">{children}</button>; }
