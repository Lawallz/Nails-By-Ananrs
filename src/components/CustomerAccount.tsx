import React, { useEffect, useState } from "react";
import { supabase, myBookings, CustomerBooking } from "../lib/supabase";
import { dateLabel, studioToday } from "../lib/schedule";
import { StampCard } from "./StampCard";

export type Customer = { name: string; email: string };
const field = "mt-1.5 w-full h-11 bg-[#090808] border border-zinc-800 rounded px-3 text-base text-zinc-200 focus:outline-none focus:border-[#dec0b3]";
const primary = "w-full bg-[#dec0b3] hover:bg-[#b88f7f] text-zinc-950 font-semibold text-sm py-3 px-6 rounded-sm transition-colors disabled:opacity-50";
const link = "text-sm text-[#dec0b3] underline py-1";

export async function loadCustomer(): Promise<Customer | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return null;
  const data = session.user.user_metadata || {};
  return { name: String(data.displayName || data.name || ""), email: session.user.email || "" };
}

const messages: Record<string, string> = {
  user_already_exists: "Já existe uma conta com este e-mail. Entre ou redefina a senha.",
  email_exists: "Já existe uma conta com este e-mail. Entre ou redefina a senha.",
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail pela mensagem que enviamos e entre de novo.",
  weak_password: "Use uma senha com pelo menos 8 caracteres.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos.",
};

// Google refuses sign-ins inside the browsers embedded in Instagram, Facebook and TikTok.
const embeddedBrowser = () => /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok/i.test(navigator.userAgent);
function takeSignInError() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("error")) return "";
  const code = url.searchParams.get("error") || "";
  url.searchParams.delete("error"); url.searchParams.delete("error_description");
  window.history.replaceState({}, "", url.pathname + url.search);
  if (code === "access_denied") return "";
  if (/token|expired/i.test(code)) return "Este link expirou ou já foi usado. Peça um novo ou entre com sua conta.";
  return "Não foi possível entrar com o Google. Tente de novo ou use seu e-mail.";
}
const GoogleLogo = () => <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 shrink-0"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.2 3.5-8.8z" /><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" /><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" /><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.2A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" /></svg>;

type Mode = "login" | "signup" | "forgot" | "reset";
export function AccountForm({ onSignedIn, resetToken }: { onSignedIn: (customer: Customer) => void; resetToken?: string | null }) {
  const [mode, setMode] = useState<Mode>(resetToken ? "reset" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(takeSignInError);
  const [notice, setNotice] = useState("");
  const change = (next: Mode) => { setMode(next); setError(""); setNotice(""); setPassword(""); };

  const google = async () => {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    const back = `${window.location.origin}/minha-conta`;
    try {
      const { error } = await supabase.auth.getBetterAuthInstance().signIn.social({ provider: "google", callbackURL: back, errorCallbackURL: back });
      if (error) throw error;
      // The page is leaving for Google; if she comes back with the browser's button, the form works again.
      window.setTimeout(() => setBusy(false), 8000);
    } catch { setBusy(false); setError("Não foi possível abrir o Google agora. Tente de novo ou use seu e-mail."); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    const redirect = `${window.location.origin}/minha-conta`;
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect });
        if (error) throw error;
        setNotice("Se houver uma conta com este e-mail, você vai receber um link para criar uma nova senha.");
        return;
      }
      if (mode === "reset") {
        const { error } = await supabase.auth.getBetterAuthInstance().resetPassword({ token: resetToken!, newPassword: password });
        if (error) { setError("Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”."); return; }
        window.history.replaceState({}, "", "/minha-conta");
        change("login"); setNotice("Senha nova salva. Entre com ela.");
        return;
      }
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { displayName: name.trim() }, emailRedirectTo: redirect } });
        // Created, but the project requires the e-mail to be verified before the first login.
        if (error?.code === "session_not_found") { change("login"); setNotice("Conta criada. Confirme seu e-mail pela mensagem que enviamos e depois entre."); return; }
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      const customer = await loadCustomer();
      if (!customer) throw new Error("no session");
      onSignedIn(customer);
    } catch (e) {
      setPassword("");
      setError(messages[(e as { code?: string }).code || ""] || "Não foi possível concluir agora. Confira os dados e tente novamente.");
    } finally { setBusy(false); }
  };

  const action = { login: "Entrar", signup: "Criar conta", forgot: "Enviar link", reset: "Salvar nova senha" }[mode];
  return <div className="space-y-4 text-left">
    {(mode === "login" || mode === "signup") && <>
      {embeddedBrowser()
        ? <p className="text-sm text-zinc-300">Para entrar com o Google, abra o site no Safari ou no Chrome. Por aqui, use seu e-mail.</p>
        : <button type="button" onClick={() => void google()} aria-disabled={busy} className="w-full min-h-12 flex items-center justify-center gap-3 rounded-sm bg-white hover:bg-zinc-200 text-zinc-900 font-semibold text-sm py-3 px-6 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dec0b3]"><GoogleLogo />Continuar com o Google</button>}
      <div className="flex items-center gap-3 text-xs text-zinc-400"><span className="h-px flex-1 bg-zinc-800" />ou use seu e-mail<span className="h-px flex-1 bg-zinc-800" /></div>
    </>}
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        {mode === "signup" && <label className="block text-sm text-zinc-300">Seu nome<input className={field} required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>}
        {mode !== "reset" && <label className="block text-sm text-zinc-300">E-mail<input className={field} type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>}
        {mode !== "forgot" && <label className="block text-sm text-zinc-300">{mode === "reset" ? "Nova senha" : "Senha"}<input className={field} type="password" required minLength={mode === "login" ? undefined : 8} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} />{mode !== "login" && <span className="mt-1 block text-xs text-zinc-400">Pelo menos 8 caracteres.</span>}</label>}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
        <button className={primary}>{busy ? "Aguarde…" : action}</button>
      </fieldset>
    </form>
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      {mode === "login" && <><button type="button" className={link} onClick={() => change("signup")}>Criar conta</button><button type="button" className={link} onClick={() => change("forgot")}>Esqueci minha senha</button></>}
      {mode !== "login" && <button type="button" className={link} onClick={() => change("login")}>Já tenho conta</button>}
    </div>
  </div>;
}

const statusLabel: Record<CustomerBooking["status"], [string, string]> = {
  scheduled: ["Aguardando confirmação", "text-amber-200 border-amber-200/40"],
  confirmed: ["Confirmado", "text-emerald-300 border-emerald-300/40"],
  completed: ["Concluído", "text-zinc-300 border-zinc-700"],
  cancelled: ["Cancelado", "text-rose-300 border-rose-300/40"],
  no_show: ["Não realizado", "text-zinc-300 border-zinc-700"],
};
function BookingCard({ booking, past }: { booking: CustomerBooking; past: boolean }) {
  const [label, tone] = past && ["scheduled", "confirmed"].includes(booking.status) ? ["Data encerrada", "text-zinc-300 border-zinc-700"] : statusLabel[booking.status];
  const weekday = new Date(`${booking.date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long" });
  return <li className="rounded border border-zinc-800 bg-[#0c0b0b] p-5 space-y-2">
    <p className="text-lg text-[#dec0b3]"><span className="inline-block first-letter:uppercase">{weekday}</span>, {dateLabel(booking.date)} às {booking.time}</p>
    <p className="text-sm text-zinc-200 break-words">{booking.service_name} · {Number(booking.price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
    <span className={`inline-block rounded border px-2 py-1 text-xs ${tone}`}>{label}</span>
  </li>;
}

export function CustomerAccount({ onBook }: { onBook: () => void }) {
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get("token"));
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [checking, setChecking] = useState(!resetToken);
  const [bookings, setBookings] = useState<CustomerBooking[] | null>(null);
  const [error, setError] = useState("");
  const load = async () => {
    setError(""); setBookings(null);
    try { setBookings(await myBookings()); }
    catch (e) { setError((e as Error).message || "Não foi possível carregar seus agendamentos."); }
  };
  useEffect(() => {
    if (resetToken) return;
    loadCustomer().then(setCustomer).catch(() => {}).finally(() => setChecking(false));
  }, []);
  useEffect(() => { if (customer) void load(); }, [customer]);

  if (checking) return <p role="status" className="p-12 text-center text-zinc-400">Carregando sua conta…</p>;
  if (!customer) return <section className="max-w-md mx-auto px-4 py-10 space-y-6 text-left">
    <div className="space-y-2"><h2 className="text-3xl font-serif text-white">Minha conta</h2><p className="text-sm text-zinc-400">Entre para agendar, acompanhar seus horários e juntar selos.</p></div>
    <AccountForm resetToken={resetToken} onSignedIn={value => { setResetToken(null); setCustomer(value); }} />
  </section>;

  const today = studioToday();
  const upcoming = (bookings || []).filter(b => b.date >= today && (b.status === "scheduled" || b.status === "confirmed")).reverse();
  const others = (bookings || []).filter(b => !upcoming.includes(b));
  return <section className="max-w-2xl mx-auto px-4 py-10 space-y-8 text-left">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h2 className="text-3xl font-serif text-white">Meus agendamentos</h2><p className="mt-1 text-sm text-zinc-400 break-all">{customer.email}</p></div>
      <button type="button" className={link} onClick={async () => {
        const { error } = await supabase.auth.signOut();
        if (error) { setError("Não foi possível sair. Tente novamente."); return; }
        setCustomer(null); setBookings(null);
      }}>Sair da conta</button>
    </div>
    {error && <div role="alert" className="text-sm text-rose-300"><p>{error}</p><button type="button" className={link} onClick={() => void load()}>Tentar novamente</button></div>}
    {!bookings && !error && <p role="status" className="text-sm text-zinc-400">Carregando agendamentos…</p>}
    {bookings && <>
      <StampCard stamps={bookings.filter(b => b.status === "completed").length} />
      <div className="space-y-3">
        <h3 className="text-lg text-zinc-200">Próximos</h3>
        {upcoming.length ? <ul className="space-y-3">{upcoming.map(b => <BookingCard key={b.id} booking={b} past={false} />)}</ul> : <p className="text-sm text-zinc-400">Você não tem horário marcado.</p>}
        <button type="button" className={primary} onClick={onBook}>Agendar horário</button>
        <p className="text-xs text-zinc-400">Aqui aparecem só os agendamentos feitos com esta conta. Para alterar ou cancelar, fale com a Ana pelo WhatsApp.</p>
      </div>
      {others.length > 0 && <div className="space-y-3"><h3 className="text-lg text-zinc-200">Anteriores</h3><ul className="space-y-3">{others.map(b => <BookingCard key={b.id} booking={b} past={b.date < today} />)}</ul></div>}
    </>}
  </section>;
}
