import Link from 'next/link';
import { panelContext } from '@/lib/admin/context';
import { roleNames } from '@/lib/admin/types';
const links=[['/painel','Visão geral'],['/painel/catalogo','Catálogo'],['/painel/categorias','Categorias e coleções'],['/painel/variantes','Variantes'],['/painel/estoque','Estoque e histórico'],['/painel/identidade','Identidade da vitrine'],['/painel/filiais','Filiais e caixas']];
export default async function WorkspaceLayout({children}:{children:React.ReactNode}) {
  const ctx=await panelContext();
  return <div className="admin-shell"><a className="admin-skip" href="#panel-main">Pular para o conteúdo</a>
    <aside className="admin-sidebar"><Link className="admin-wordmark" href="/painel">Moda Commerce<span>Painel da lojista</span></Link><nav aria-label="Painel administrativo">{links.map(([href,label])=><Link href={href} key={href}>{label}</Link>)}</nav><Link className="admin-public-link" href="/">Abrir demonstrações ↗</Link></aside>
    <div className="admin-body"><header className="admin-topbar"><div><strong>{ctx.company.name}</strong><p>{ctx.branch?.name ?? 'Todas as filiais autorizadas'} · {roleNames[ctx.member.role]}</p></div><div className="admin-topbar-actions"><Link href="/painel/selecionar">Trocar empresa / filial</Link><form action="/api/auth/logout" method="post"><button type="submit">Sair</button></form></div></header>
      <main id="panel-main" className="admin-main" tabIndex={-1}>{!ctx.canCatalog && <p className="admin-notice">Seu vínculo permite consulta do catálogo. {ctx.canStock?'Entradas e ajustes estão disponíveis no estoque autorizado.':'Alterações administrativas não estão disponíveis para seu papel.'}</p>}{children}</main>
    </div></div>;
}
