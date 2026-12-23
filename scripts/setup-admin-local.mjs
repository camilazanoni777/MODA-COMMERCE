// Configura APENAS o ambiente local. Nenhuma chave privilegiada é gravada em .env.local.
import { execFileSync } from 'node:child_process';
import { existsSync,readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root=new URL('../',import.meta.url);
const status=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('node_modules/supabase/dist/supabase.js',root)),'status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
if(status.API_URL!=='http://127.0.0.1:55321') throw new Error('Este script só configura o Supabase local do Moda Commerce na porta 55321.');
const envPath=new URL('.env.local',root);
let env=existsSync(envPath)?readFileSync(envPath,'utf8'):'';
const previous=env.match(/^NEXT_PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
if(previous && previous!==status.API_URL) throw new Error('.env.local aponta a outro ambiente. Preserve esse arquivo e configure as variáveis locais manualmente.');
for(const [key,value] of Object.entries({NEXT_PUBLIC_SUPABASE_URL:status.API_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:status.PUBLISHABLE_KEY ?? status.ANON_KEY})) {
  env=env.replace(new RegExp(`^${key}=.*\\r?\\n?`,'m'),'');
  env+=`\n${key}=${value}\n`;
}
writeFileSync(envPath,env,{mode:0o600});
const directory=new URL('.local/',root), accessPath=new URL('panel-access.json',directory);
mkdirSync(directory,{recursive:true});
const accounts=existsSync(accessPath)?JSON.parse(readFileSync(accessPath,'utf8')):[];
const adminKey=status.SERVICE_ROLE_KEY ?? status.SECRET_KEY;
const definitions=[{label:'Administrador (duas empresas)',role:'owner',companies:['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']},
  {label:'Gerente da Centro',role:'manager',companies:['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],branch:'a1000000-0000-4000-8000-000000000001'},
  {label:'Operador de caixa da Centro',role:'sales',companies:['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],branch:'a1000000-0000-4000-8000-000000000001'}];
function sql(command){execFileSync('docker',['exec','-i','supabase_db_moda-commerce','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],{input:command,stdio:['pipe','pipe','pipe']});}
for(const definition of definitions) {
  const existing=accounts.find(a=>a.label===definition.label);
  if(existing) {
    const response=await fetch(`${status.API_URL}/auth/v1/admin/users/${existing.id}`,{headers:{apikey:adminKey,Authorization:`Bearer ${adminKey}`}});
    if(response.ok) continue;
    accounts.splice(accounts.indexOf(existing),1);
  }
  const email=`painel-${randomUUID().slice(0,8)}@example.test`,password=`${randomUUID()}Aa1!`;
  const response=await fetch(`${status.API_URL}/auth/v1/admin/users`,{method:'POST',headers:{apikey:adminKey,Authorization:`Bearer ${adminKey}`,'Content-Type':'application/json'},body:JSON.stringify({email,password,email_confirm:true})});
  if(!response.ok) throw new Error('Não foi possível criar a conta local. Nenhuma credencial foi exibida.');
  const user=await response.json();
  if(!/^[0-9a-f-]{36}$/.test(user.id)) throw new Error('ID de teste inválido.');
  for(const company of definition.companies) {
    sql(`insert into public.company_members(company_id,user_id,role,access_scope) values ('${company}','${user.id}','${definition.role}','${definition.branch?'branches':'company'}') on conflict do nothing;`);
    if(definition.branch) sql(`insert into public.member_branches(company_id,user_id,branch_id) values ('${company}','${user.id}','${definition.branch}') on conflict do nothing;`);
  }
  accounts.push({label:definition.label,id:user.id,email,password});
  writeFileSync(accessPath,JSON.stringify(accounts,null,2),{mode:0o600});
}
console.log('Configuração local preparada. .env.local contém somente URL/chave pública.');
console.log('Acessos locais (não versionados): .local/panel-access.json. Abra esse arquivo no VS Code para copiar e-mail e senha.');
console.log('Se o Next.js já estava ativo, aguarde recarregar as variáveis; se necessário, reinicie npm.cmd run dev.');
