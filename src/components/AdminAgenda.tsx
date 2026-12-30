import { groupServices } from "../lib/serviceTopics";
import { shiftMonth } from '../lib/bookingAnalytics';
import { BookingOperations } from './BookingOperations';
import { WeeklyAgenda } from './WeeklyAgenda';
import { ManagedBooking, canEditSchedule, isInactive, reminderUrl, statuses } from '../lib/bookingOperations';
import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { confirmationUrl, bookingTimes, dateLabel, durationMinutes, isSunday, studioToday } from '../lib/schedule';

type Service = { id: string; name: string; price: number; duration: string; description?: string };
type Booking = ManagedBooking;
type Block = { id: string; date: string; start_time: string; end_time: string };
const field = 'w-full rounded bg-zinc-900 border border-zinc-700 p-3 text-sm text-white';
const button = 'rounded border border-zinc-700 px-3 py-2 text-sm hover:border-[#dec0b3] disabled:opacity-40';
const empty = { service_id: '', date: '', time: '', client_name: '', client_phone: '', user_id: null as string | null };
type AgendaSection = 'calendar' | 'appointments' | 'new-booking' | 'blocks';
export function AdminAgenda({ services, section, onNavigateToNewBooking }: { services: Service[]; section: AgendaSection; onNavigateToNewBooking: () => void }) {
  const [day, setDay] = useState(studioToday);
  const [month, setMonth] = useState(() => studioToday().slice(0, 7));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [slots, setSlots] = useState<Array<{ date: string; time: string; duration_minutes: number }>>([]);
  const [loading, setLoading] = useState(true);
  const monthRef = useRef(month);
  monthRef.current = month;
  const requestId = useRef(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [form, setForm] = useState(empty);
  const formRef = useRef<HTMLFormElement>(null);
  const [allDay, setAllDay] = useState(true);
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('20:00');
  const [showAll, setShowAll] = useState(false);
  const [view, setView] = useState<'month' | 'week'>('month');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const load = async (silent = false) => {
    const request = ++requestId.current;
    const targetMonth = monthRef.current;
    const nextMonth = shiftMonth(targetMonth, 1);
    if (!silent) setLoading(true);
    try {
      const [b, x, s] = await Promise.all([
        supabase.from('bookings').select('*').gte('date', `${targetMonth}-01`).lt('date', `${nextMonth}-01`).order('date').order('time'),
        supabase.from('schedule_blocks').select('*').gte('date', `${targetMonth}-01`).lt('date', `${nextMonth}-01`).order('start_time'),
        supabase.from('booking_slots').select('date,time,duration_minutes').gte('date', `${targetMonth}-01`).lt('date', `${nextMonth}-01`),
      ]);
      if (b.error || x.error || s.error) throw b.error || x.error || s.error;
      if (request !== requestId.current) return;
      setBookings(b.data || []); setBlocks(x.data || []); setSlots(s.data || []); setRevision(n => n + 1);
    } catch (e) { if (request === requestId.current) { setBookings([]); setBlocks([]); setSlots([]); setError((e as Error).message || 'Não foi possível carregar a agenda.'); } }
    finally { if (request === requestId.current) setLoading(false); }
  };
  useEffect(() => { void load(); }, [month]);
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try { await action(); await load(); }
    catch (e) { setError((e as Error).message || 'Não foi possível salvar. Tente novamente.'); }
    finally { lock.current = false; setBusy(false); }
  };
  const changeMonth = (delta: number) => {
    const d = new Date(`${month}-01T12:00:00`); d.setMonth(d.getMonth() + delta);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    setMonth(m); setDay(`${m}-01`);
  };
  const selectDay = (date: string) => {
    if (!date) return;
    setDay(date); setShowAll(false);
    const nextMonth = date.slice(0, 7);
    if (nextMonth !== month) { monthRef.current = nextMonth; setMonth(nextMonth); }
  };
  const edit = (b: Booking) => {
    if (!canEditSchedule(b.status)) return;
    setEditing(b); setForm(b); setError(''); setNotice('');
    onNavigateToNewBooking();
  };
  const repeat = (b: Booking) => {
    setEditing(null); setForm({ service_id: b.service_id, date: '', time: '', client_name: b.client_name, client_phone: b.client_phone, user_id: b.user_id });
    setNotice('Dados copiados para uma nova manutenção. Escolha a data e o horário.');
    onNavigateToNewBooking();
  };
  const selectWeek = (date: string, time?: string) => {
    selectDay(date);
    if (time) { setEditing(null); setForm({ ...empty, date, time }); onNavigateToNewBooking(); }
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (isSunday(form.date)) throw new Error('Domingo é folga.');
      const service = services.find(s => s.id === form.service_id);
      if (!service) throw new Error('Selecione um serviço disponível.');
      const fields = { service_id: service.id, service_name: service.name, price: service.price, date: form.date, time: form.time, client_name: form.client_name.trim(), client_phone: form.client_phone.trim() };
      const query = editing ? supabase.from('bookings').update(fields).eq('id', editing.id) : supabase.from('bookings').insert({ id: crypto.randomUUID(), ...fields, ...(form.user_id ? { user_id: form.user_id } : {}) });
      const { data, error } = await query.select('id').single();
      if (error) throw error;
      if (!data) throw new Error('Agendamento não salvo. Confira seu acesso.');
      setNotice(editing ? 'Agendamento atualizado. Use o WhatsApp para avisar a cliente.' : 'Agendamento criado.');
      setDay(form.date); monthRef.current = form.date.slice(0, 7); setMonth(form.date.slice(0, 7)); setEditing(null); setForm(empty);
    });
  };
  const service = services.find(s => s.id === form.service_id);
  const visible = bookings.filter(b => b.status !== 'cancelled' && (showAll || b.date === day) && (statusFilter === 'all' || b.status === statusFilter) && (!search || `${b.client_name} ${b.client_phone} ${b.service_name}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))));
  const first = new Date(`${month}-01T12:00:00`).getDay();
  const count = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  const headings: Record<AgendaSection, string> = {
    calendar: 'Calendário do estúdio',
    appointments: 'Atendimentos',
    'new-booking': editing ? 'Editar agendamento' : 'Novo agendamento',
    blocks: 'Bloqueios da agenda',
  };
  return <section className="space-y-6" aria-label={headings[section]}>
    <h2 className="text-xl font-serif text-[#dec0b3]">{headings[section]}</h2>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {notice && <p role="status" className="text-emerald-300">{notice}</p>}
    {section === 'calendar' && <>
    <div className="flex gap-2"><button className={button} aria-pressed={view === 'month'} onClick={() => setView('month')}>Calendário mensal</button><button className={button} aria-pressed={view === 'week'} onClick={() => setView('week')}>Agenda semanal</button></div>
    {view === 'week' ? <WeeklyAgenda date={day} revision={revision} onSelect={selectWeek} /> : <div className="rounded border border-zinc-800 p-3 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button className={button} disabled={loading || busy} onClick={() => changeMonth(-1)} aria-label="Mês anterior">←</button>
        <h3 className="capitalize text-center">{new Date(`${month}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3>
        <button className={button} disabled={loading || busy} onClick={() => changeMonth(1)} aria-label="Próximo mês">→</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(w => <span key={w} className="py-2 text-zinc-400">{w}</span>)}
        {Array.from({ length: first }, (_, i) => <span key={`empty-${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, '0')}`;
          const n = bookings.filter(b => b.date === date && !isInactive(b.status)).length;
          const blocked = blocks.some(b => b.date === date);
          return <button key={date} disabled={loading} aria-pressed={day === date} aria-label={`${dateLabel(date)}, ${n} agendamentos${blocked ? ', com bloqueio' : ''}${isSunday(date) ? ', folga' : ''}`} onClick={() => selectDay(date)} className={`min-h-16 rounded border p-1 ${day === date ? 'border-[#dec0b3] bg-[#dec0b3]/15' : 'border-zinc-800'} ${isSunday(date) ? 'text-zinc-500' : ''}`}><span>{i + 1}</span><span className="block text-[10px] text-[#dec0b3]">{n > 0 ? `${n} ag.` : ''}</span><span className="block text-[9px] text-amber-300">{blocked ? 'Bloq.' : isSunday(date) ? 'Folga' : ''}</span></button>;
        })}
      </div>
      <p className="text-xs text-zinc-400">Clique em uma data para consultar os agendamentos. Domingos são folga.</p>
    </div>}
    </>}
    {section === 'appointments' && <>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="text-sm text-zinc-300">Data selecionada<input className={`${field} mt-1`} type="date" value={day} onChange={e => selectDay(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={() => setShowAll(v => !v)}>{showAll ? 'Ver somente o dia' : 'Ver mês inteiro'}</button><button className={button} disabled={loading || busy} onClick={() => { setError(''); void load(); }}>Atualizar atendimentos</button></div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3"><h3>Atendimentos — {showAll ? new Date(`${month}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : dateLabel(day)}</h3><label className="text-sm">Filtrar status<select className={`${field} mt-1`} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">Todos os status</option>{Object.entries(statuses).filter(([key]) => key !== 'cancelled').map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    <label className="block text-sm">Buscar cliente, WhatsApp ou serviço<input className={`${field} mt-1`} value={search} onChange={e => setSearch(e.target.value)} placeholder="Digite um nome, telefone ou serviço" /></label>
    {loading ? <p role="status">Carregando agenda…</p> : visible.length === 0 ? <p className="text-zinc-400 text-sm">Nenhum agendamento neste período.</p> : <div className="grid md:grid-cols-2 gap-4">{visible.map(b => {
      const url = confirmationUrl(b);
      const reminder = reminderUrl(b);
      const s = services.find(s => s.id === b.service_id);
      return <article key={b.id} className="rounded border border-zinc-800 p-5 space-y-3 min-w-0">
        <p className="font-semibold break-words">{b.client_name}</p><span className="inline-block rounded bg-zinc-800 px-2 py-1 text-xs">{statuses[b.status]}</span><p className="text-[#dec0b3]">{dateLabel(b.date)} às {b.time}</p>
        <details><summary className="cursor-pointer text-sm break-words">{b.service_name} — ver detalhes</summary><p className="text-sm text-zinc-400 mt-2">{s?.description || 'Procedimento personalizado conforme avaliação no estúdio.'}{s ? ` Duração prevista: ${s.duration}.` : ''}</p></details>
        <p className="text-sm text-zinc-400">{b.client_phone} · {Number(b.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
        <div className="flex flex-wrap gap-2">
          {canEditSchedule(b.status) && <button className={button} disabled={busy} onClick={() => edit(b)}>Editar / reagendar</button>}
          <button className={button} disabled={busy} onClick={() => repeat(b)}>Nova manutenção</button>
          {canEditSchedule(b.status) && url && <a className={`${button} text-emerald-300`} href={url} target="_blank" rel="noopener noreferrer">Confirmar pelo WhatsApp</a>}
          {canEditSchedule(b.status) && reminder && <a className={button} href={reminder} target="_blank" rel="noopener noreferrer">Lembrar pelo WhatsApp</a>}
        </div>
        <BookingOperations booking={b} onChanged={() => load(true)} />
      </article>;
    })}</div>}
    <p className="text-xs text-zinc-500">A confirmação abre a conversa com a mensagem pronta. Revise e toque em enviar no WhatsApp.</p>
    </>}
    {section === 'new-booking' && <>
    <form ref={formRef} onSubmit={save} className="rounded border border-zinc-800 p-5 space-y-4">
      <h3 className="text-[#dec0b3]">{editing ? 'Editar agendamento' : 'Novo agendamento'}</h3>
      <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm">Serviço<select className={field} required value={form.service_id} onChange={e => setForm({ ...form, service_id: e.target.value })}><option value="">Selecione</option>{!services.some(s => s.id === form.service_id) && form.service_id && <option value={form.service_id} disabled>Serviço removido — selecione outro</option>}{groupServices(services).map(topic => <optgroup key={topic.key} label={topic.name}>{topic.services.map(s => <option key={s.id} value={s.id}>{s.name} — R$ {s.price}</option>)}</optgroup>)}</select>{service && <span className="block mt-2 text-xs text-zinc-400 break-words">{service.name} · {service.duration}</span>}</label>
        <label className="text-sm">Data<input className={field} type="date" required min={studioToday()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value, time: '' })} /></label>
        <label className="text-sm">Horário<select className={field} required value={form.time} onChange={e => setForm({ ...form, time: e.target.value })}><option value="">Selecione</option>{editing && form.date === editing.date && !bookingTimes(form.date, 1, [], []).some(slot => slot.time === editing.time) && <option value={editing.time}>{editing.time} — horário atual</option>}{bookingTimes(
          form.date,
          durationMinutes(service?.duration || '60'),
          slots.filter(slot => slot.date === form.date && !(editing && slot.date === editing.date && slot.time === editing.time)),
          blocks.filter(block => block.date === form.date),
        ).map(slot => <option key={slot.time} disabled={slot.disabled} value={slot.time}>{slot.time}{slot.disabled ? ' — indisponível' : ''}</option>)}</select></label>
        <label className="text-sm">Nome da cliente<input className={field} required minLength={2} maxLength={120} value={form.client_name} onChange={e => setForm({ ...form, client_name: e.target.value })} /></label>
        <label className="text-sm">WhatsApp<input className={field} type="tel" required maxLength={30} value={form.client_phone} onChange={e => setForm({ ...form, client_phone: e.target.value, user_id: null })} /></label>
      </fieldset>
      <div className="flex gap-3"><button className={`${button} bg-[#dec0b3] text-zinc-950`} disabled={busy || loading} type="submit">{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar agendamento'}</button>{editing && <button type="button" className={button} disabled={busy} onClick={() => { setEditing(null); setForm(empty); }}>Cancelar edição</button>}</div>
    </form>
    </>}
    {section === 'blocks' && <>
    <form className="rounded border border-zinc-800 p-5 space-y-4" onSubmit={e => { e.preventDefault(); void run(async () => {
      const { error } = await supabase.from('schedule_blocks').insert({ date: day, start_time: allDay ? '00:00' : blockStart, end_time: allDay ? '24:00' : blockEnd });
      if (error) throw error; setNotice('Período bloqueado na agenda pública.');
    }); }}>
      <h3 className="text-[#dec0b3]">Bloquear agenda — {dateLabel(day)}</h3>
      <label className="block text-sm">Data do bloqueio<input type="date" min={studioToday()} className={`${field} mt-1`} value={day} onChange={e => selectDay(e.target.value)} /></label>
      <p className="text-xs text-zinc-400">Bloqueios que coincidam com agendamentos existentes serão recusados; reagende as clientes primeiro. O almoço (13h30 às 14h30) já fica bloqueado todos os dias.</p>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)} /> Dia inteiro</label>
      {!allDay && <div className="grid grid-cols-2 gap-3"><label>Início<input type="time" className={field} required value={blockStart} onChange={e => setBlockStart(e.target.value)} /></label><label>Fim<input type="time" className={field} required value={blockEnd} onChange={e => setBlockEnd(e.target.value)} /></label></div>}
      <button className={button} disabled={busy || loading || day < studioToday()}>Bloquear período</button>
      {blocks.filter(b => b.date === day).map(b => <div key={b.id} className="flex flex-wrap items-center gap-3 text-sm"><span>{b.start_time === '00:00' && b.end_time === '24:00' ? 'Dia inteiro bloqueado' : `${b.start_time}–${b.end_time} bloqueado`}</span><button type="button" className={button} disabled={busy} onClick={() => { if (confirm('Liberar este período para novos agendamentos?')) void run(async () => { const { error, data } = await supabase.from('schedule_blocks').delete().eq('id', b.id).select('id').single(); if (error) throw error; if (!data) throw new Error('Bloqueio não removido.'); setNotice('Período liberado.'); }); }}>Desbloquear</button></div>)}
    </form>
    </>}
  </section>;
}
