import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { serverSupabase } from '@/lib/supabase/server';
import { AdminError, checkDb } from './errors';
import type { Membership, Company, Branch } from './types';

export async function adminSession() {
  const client = await serverSupabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new AdminError('Entre para acessar o painel.', 401);
  const members = await client.from('company_members').select('*').eq('user_id', data.user.id).eq('active', true);
  checkDb(members.error);
  const memberships = (members.data ?? []) as Membership[];
  const companyResult = memberships.length ? await client.from('companies').select('id,name,slug').in('id', memberships.map((m) => m.company_id)) : { data: [], error: null };
  checkDb(companyResult.error);
  return { client, user: data.user, memberships, companies: (companyResult.data ?? []) as Company[] };
}

export async function adminContext() {
  const session = await adminSession();
  const jar = await cookies();
  const selection = jar.get('mc-company')?.value ?? (session.memberships.length === 1 ? session.memberships[0].company_id : null);
  const member = session.memberships.find((m) => m.company_id === selection);
  const company = session.companies.find((c) => c.id === selection);
  if (!member || !company) throw new AdminError('Selecione uma empresa autorizada.', 409);
  const result = await session.client.from('branches').select('*').eq('company_id', company.id).eq('active', true).order('name');
  checkDb(result.error);
  const branches = (result.data ?? []) as Branch[];
  const selectedBranch = jar.get('mc-branch')?.value;
  const branch = branches.find((b) => b.id === selectedBranch) ?? null;
  if ((selectedBranch && !branch) || (member.access_scope === 'branches' && !branch)) throw new AdminError('Selecione uma filial autorizada.', 409);
  return { ...session, member, company, branches, branch,
    canCatalog: member.access_scope === 'company' && ['owner','manager'].includes(member.role),
    canStock: ['owner','manager','stock_operator'].includes(member.role),
  };
}
export type AdminContext = Awaited<ReturnType<typeof adminContext>>;
export async function panelContext() {
  try { return await adminContext(); }
  catch (error) {
    if (error instanceof AdminError && error.status === 401) redirect('/login');
    if (error instanceof AdminError && error.status === 409) redirect('/painel/selecionar');
    throw error;
  }
}
export function requireCatalog(context: AdminContext) {
  if (!context.canCatalog) throw new AdminError('Somente administradores e gerentes com escopo empresarial podem editar o catálogo e a identidade.', 403);
}
export function requireStock(context: AdminContext) {
  if (!context.canStock) throw new AdminError('Seu papel não permite entradas ou ajustes de estoque.', 403);
}
