"use client";
import Link from 'next/link';
export default function ErrorPage({reset}:{reset:()=>void}){return <main className="admin admin-selection"><h1>Não foi possível carregar o painel</h1><p role="alert">Confira se o Supabase está ativo e as variáveis locais estão configuradas. Nenhum dado fictício foi usado para substituir a consulta.</p><button className="admin-button" onClick={reset}>Tentar novamente</button> <Link href="/login">Voltar ao acesso</Link></main>;}
