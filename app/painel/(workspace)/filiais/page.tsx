import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import type { Branch } from '@/lib/admin/types';
import { Empty } from '@/components/admin/fields';
export default async function BranchesPage() {
  const ctx=await panelContext();
  const branchesResult=await ctx.client.from('branches').select('*').eq('company_id',ctx.company.id).order('name');checkDb(branchesResult.error);
  const registersResult=await ctx.client.from('cash_registers').select('*').eq('company_id',ctx.company.id).order('name');checkDb(registersResult.error);
  const branches=((branchesResult.data ?? []) as Branch[]).filter(b=>!ctx.branch || b.id===ctx.branch.id);
  const registers=(registersResult.data ?? []) as {id:string;name:string;branch_id:string;code:string;active:boolean}[];
  return <><div className="admin-heading"><p className="admin-eyebrow">Estrutura da operação</p><h1>Filiais e caixas</h1><p>Visualização dos registros autorizados da empresa e filial ativas. A integração com maquininha ainda não existe.</p></div>{!branches.length?<Empty>Nenhuma filial autorizada neste contexto.</Empty>:branches.map(b=><section className="admin-card" key={b.id}><h2>{b.name} <span className="admin-badge">{b.active?'Ativa':'Inativa'}</span></h2><p>Código: {b.code}</p>{!registers.some(r=>r.branch_id===b.id)?<Empty>Nenhum caixa cadastrado nesta filial.</Empty>:<div className="admin-table-wrap"><table><thead><tr><th>Caixa</th><th>Código</th><th>Status</th></tr></thead><tbody>{registers.filter(r=>r.branch_id===b.id).map(r=><tr key={r.id}><td>{r.name}</td><td>{r.code}</td><td>{r.active?'Ativo':'Inativo'}</td></tr>)}</tbody></table></div>}</section>)}</>;
}
