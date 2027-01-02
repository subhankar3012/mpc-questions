import type {ReactNode} from "react";
import {Logo} from "@/components/Logo";

export default function AccessCard({title,children}:{title:string;children:ReactNode}){
  return <main className="admin-ui min-h-screen bg-[#F7F7F4] py-8 text-[#081C2C] sm:pt-[11vh]">
    <div className="mx-auto max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 sm:px-6 lg:px-8 xl:px-10">
      <section className="mx-auto max-w-[432px] rounded-2xl border border-[#D9DEE5] bg-white px-5 py-8 sm:px-8 sm:py-11
        [&_input]:rounded-lg [&_input]:bg-white [&_button[type=submit]]:rounded-lg [&_button[type=submit]]:bg-[#2563EB]
        [&_button[type=submit]]:text-sm [&_button[type=submit]]:shadow-none [&_button[type=submit]:hover]:bg-[#1d4ed8]">
        <Logo to="/" suffix="Admin"/>
        <p className="mt-9 text-xs font-medium tracking-wide text-[#475569]">Private workspace</p>
        <h1 className="mb-6 mt-2 text-[30px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {children}
      </section>
    </div>
  </main>
}

export function AuthenticatorPicker({choices, value, change, busy}: {
  choices: {id:string; label:string}[];
  value:string;
  change:(id:string)=>void;
  busy:boolean;
}) {
  if (choices.length < 2) return null;
  return <label className="block text-sm font-medium">Choose authenticator
    <select className="mt-2 block h-12 w-full rounded-lg border border-[#D9DEE5] bg-white px-3"
      value={value} disabled={busy} onChange={e=>change(e.target.value)}>
      {choices.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
    </select>
  </label>;
}
