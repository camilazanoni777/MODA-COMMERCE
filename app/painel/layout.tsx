import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { adminSession } from '@/lib/admin/context';
import { AdminError } from '@/lib/admin/errors';
import './admin.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Painel | Moda Commerce',robots:{index:false,follow:false}};
export default async function PanelLayout({children}:{children:React.ReactNode}) {
  try { await adminSession(); }
  catch(error) { if(error instanceof AdminError && [401,503].includes(error.status)) redirect('/login'); throw error; }
  return <div className="admin">{children}</div>;
}
