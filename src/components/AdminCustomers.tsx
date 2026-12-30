import React, { useEffect, useMemo, useState } from "react";
import { listCustomers, RegisteredCustomer } from "../lib/supabase";
import { dateLabel } from "../lib/schedule";
import { loyaltyCard, STAMPS_PER_CARD } from "../lib/loyalty";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const digits = (text: string) => text.replace(/\D/g, "");
function whatsapp(phone: string) {
  const number = digits(phone);
  return `https://wa.me/${number.length <= 11 ? "55" : ""}${number}`;
}

export function AdminCustomers() {
  const [customers, setCustomers] = useState<RegisteredCustomer[] | null>(null);
  const [complete, setComplete] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const load = async () => {
    setError(""); setCustomers(null);
    try { const result = await listCustomers(); setCustomers(result.customers); setComplete(result.complete); }
    catch (e) { setError((e as Error).message || "Não foi possível carregar as clientes."); }
  };
  useEffect(() => { void load(); }, []);
  const visible = useMemo(() => {
    const text = normalize(search.trim()), number = digits(search);
    return (customers || []).filter(c => !text || normalize(`${c.name} ${c.email}`).includes(text) || (number.length > 2 && digits(c.phone).includes(number)));
  }, [customers, search]);

  return <section className="space-y-5">
    <div>
      <h2 className="text-xl font-serif text-[#dec0b3] uppercase">Clientes cadastradas</h2>
      <p className="text-sm text-zinc-400 mt-1">Quem criou conta no site. O selo entra sozinho quando você marca o atendimento da conta como concluído.</p>
    </div>
    {error && <div role="alert" className="text-sm text-rose-300"><p>{error}</p><button type="button" className="underline py-2" onClick={() => void load()}>Tentar novamente</button></div>}
    {!customers && !error && <p role="status" className="text-sm text-zinc-400">Carregando clientes…</p>}
    {customers && <>
      {!complete && <p role="status" className="text-sm text-amber-200">Mostrando só quem já agendou com a conta. A lista completa de cadastros está indisponível agora.</p>}
      <label className="block text-sm text-zinc-300">Buscar por nome, e-mail ou WhatsApp
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} className="mt-1.5 w-full h-11 bg-zinc-900 border border-zinc-800 rounded px-3 text-base text-white focus:outline-none focus:border-[#dec0b3]" />
      </label>
      <p className="text-sm text-zinc-400" role="status">{visible.length === 1 ? "1 cliente" : `${visible.length} clientes`}</p>
      {customers.length === 0 && <p className="rounded border border-zinc-800 p-6 text-sm text-zinc-300">Nenhuma cliente criou conta ainda. Elas aparecem aqui assim que se cadastrarem.</p>}
      <ul className="grid grid-cols-1 xl:grid-cols-2 gap-4">{visible.map(c => {
        const card = loyaltyCard(c.stamps);
        return <li key={c.id} className="rounded border border-zinc-800 bg-zinc-950 p-5 space-y-4">
          <div className="min-w-0">
            <h3 className="font-serif text-lg text-white break-words">{c.name || "Sem nome"}</h3>
            {c.email && <p className="text-sm text-zinc-400 break-all">{c.email}</p>}
            {c.phone && <a className="inline-block py-1 text-sm text-[#dec0b3] underline" href={whatsapp(c.phone)} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${c.name || "cliente"}`}>{c.phone}</a>}
          </div>
          <div className="space-y-2">
            <div className="flex justify-between gap-3 text-sm"><span className="text-zinc-300">Selos</span><span className="text-[#dec0b3] font-semibold">{card.current} de {STAMPS_PER_CARD}</span></div>
            <div className="flex gap-1" aria-hidden="true">{Array.from({ length: STAMPS_PER_CARD }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < card.current ? "bg-[#dec0b3]" : "bg-zinc-800"}`} />)}</div>
            {card.fullCards > 0 && <p className="text-sm text-emerald-300">{card.fullCards === 1 ? "1 cartão completo" : `${card.fullCards} cartões completos`} · {card.total} selos no total</p>}
          </div>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-zinc-400">Agendamentos</dt><dd className="text-zinc-200 mt-0.5">{c.bookings}</dd></div>
            <div><dt className="text-zinc-400">Última visita</dt><dd className="text-zinc-200 mt-0.5">{c.last_visit ? dateLabel(c.last_visit) : "—"}</dd></div>
            <div><dt className="text-zinc-400">Próxima</dt><dd className="text-zinc-200 mt-0.5">{c.next_visit ? dateLabel(c.next_visit) : "—"}</dd></div>
          </dl>
        </li>;
      })}</ul>
      {customers.length > 0 && visible.length === 0 && <p className="text-sm text-zinc-300">Nenhuma cliente encontrada nesta busca.</p>}
    </>}
  </section>;
}
