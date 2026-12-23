import Link from 'next/link';
import type { Metadata } from 'next';
import { supabaseConfig } from '@/lib/supabase/config';
import '../painel/admin.css';
export const metadata:Metadata={title:'Entrar | Moda Commerce',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function Login({searchParams}:{searchParams:Promise<{erro?:string;saiu?:string}>}) {
  const query=await searchParams;
  const configured=!!supabaseConfig();
  return <main className="admin admin-login"><section className="admin-login-intro"><Link href="/" className="admin-wordmark">Moda Commerce<span>Uma operação. Muitas possibilidades.</span></Link><h1>O próximo capítulo<br/>da sua marca.</h1><p>Catálogo, identidade e estoque reunidos em um painel para a sua equipe.</p><Link href="/">← Voltar às vitrines demonstrativas</Link></section>
    <section className="admin-login-card"><p className="admin-eyebrow">Área da equipe</p><h2>Entrar na plataforma</h2><p>Use uma conta autorizada da sua empresa.</p>
      {!configured && <p className="admin-error">Configure o Supabase local com <code>npm.cmd run setup:local</code> e reinicie o servidor Next.js.</p>}
      {query.erro && <p role="alert" className="admin-error">{query.erro==='credenciais'?'E-mail ou senha inválidos. Confira os dados e tente novamente.':'Não foi possível entrar. Confira a conexão com o Supabase e tente novamente.'}</p>}
      {query.saiu && <p role="status" className="admin-success">Você saiu da plataforma.</p>}
      <form action="/api/auth/login" method="post" className="admin-form"><label className="admin-field">E-mail<input name="email" type="email" autoComplete="username" maxLength={254} required/></label><label className="admin-field">Senha<input name="password" type="password" autoComplete="current-password" required maxLength={256}/></label><button className="admin-button" disabled={!configured}>Entrar</button></form>
      <p className="form-note">Sem acesso? Solicite ao administrador da sua empresa. Não há cadastro público de equipe.</p>
    </section></main>;
}
