import Link from 'next/link';
import { adminSession } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import type { Branch } from '@/lib/admin/types';
import { ActionForm } from '@/components/admin/action-form';
import { Empty,Save } from '@/components/admin/fields';
export default async function SelectContext({searchParams}:{searchParams:Promise<{empresa?:string}>}) {
  const session=await adminSession(),query=await searchParams;
  const selected=session.companies.find(c=>c.id===query.empresa) ?? (!query.empresa && session.companies.length===1?session.companies[0]:null);
  const member=session.memberships.find(m=>m.company_id===selected?.id);
  const branchResult=selected?await session.client.from('branches').select('*').eq('company_id',selected.id).eq('active',true).order('name'):{data:[],error:null};
  checkDb(branchResult.error);
  const branches=(branchResult.data ?? []) as Branch[];
  return <main className="admin-selection"><Link href="/" className="admin-wordmark">Moda Commerce</Link><h1>Escolha onde trabalhar</h1><p>Conectado como {session.user.email}. Somente vínculos ativos aparecem aqui.</p>
    {!session.companies.length ? <Empty>Seu usuário ainda não tem vínculo ativo com uma empresa. Solicite a associação ao administrador.</Empty> : <>
    <form method="get" className="admin-form admin-card"><label className="admin-field">Empresa<select name="empresa" defaultValue={selected?.id ?? ''} required><option value="">Selecione</option>{session.companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><Save>Carregar filiais</Save></form>
    {query.empresa && !selected && <p role="alert" className="admin-error">Empresa não autorizada. Escolha um dos seus vínculos.</p>}
    {selected && member && <ActionForm operation="select-context" className="admin-card"><input type="hidden" name="company_id" value={selected.id}/><h2>{selected.name}</h2><label className="admin-field">Filial<select name="branch_id" required={member.access_scope==='branches'} defaultValue=""><option value="">{member.access_scope==='branches'?'Selecione uma filial atribuída':'Todas as filiais autorizadas'}</option>{branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      {member.access_scope==='branches' && !branches.length ? <Empty>Seu vínculo exige uma filial, mas nenhuma filial ativa está atribuída.</Empty> : <Save>Acessar painel</Save>}</ActionForm>}
    </>}
    <form action="/api/auth/logout" method="post"><button className="admin-text-button">Sair da conta</button></form>
  </main>;
}
