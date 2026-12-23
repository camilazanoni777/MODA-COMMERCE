"use client";
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export function ActionForm({ operation,company='',branch='',id,children,reset=false,className='' }: {
  operation:string;company?:string;branch?:string;id?:string;children:React.ReactNode;reset?:boolean;className?:string;
}) {
  const router=useRouter();
  const [pending,setPending]=useState(false), [message,setMessage]=useState(''), [error,setError]=useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(pending) return;
    const form=event.currentTarget;
    setPending(true); setMessage(''); setError(false);
    try {
      const response=await fetch('/api/painel/operacoes',{method:'POST',body:new FormData(form)});
      const result=await response.json() as {message:string;next?:string};
      if(!response.ok) {
        if(response.status===401) router.push('/login');
        throw new Error(result.message || 'Não foi possível salvar.');
      }
      setMessage(result.message);
      if(reset) form.reset();
      if(result.next) router.push(result.next);
      router.refresh();
    } catch(failure) { setError(true); setMessage(failure instanceof Error ? failure.message : 'Falha de conexão. Tente novamente.'); }
    finally { setPending(false); }
  }
  return <form onSubmit={submit} className={`admin-form ${className}`} aria-busy={pending}>
    <input type="hidden" name="operation" value={operation}/><input type="hidden" name="context_company" value={company}/><input type="hidden" name="context_branch" value={branch}/>
    {id && <input type="hidden" name="id" value={id}/>}
    <fieldset disabled={pending}>{children}</fieldset>
    {pending && <p role="status" className="form-note">Salvando…</p>}
    {message && <p className={error ? 'admin-error' : 'admin-success'} role={error?'alert':'status'}>{message}</p>}
  </form>;
}
