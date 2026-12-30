import React, { useState, useEffect, lazy, Suspense } from "react";
import { Navbar } from "./components/Navbar";
import { HomeView } from "./components/HomeView";
const ServicesView = lazy(() => import("./components/ServicesView").then(m => ({default:m.ServicesView})));
const PortfolioView = lazy(() => import("./components/PortfolioView").then(m => ({default:m.PortfolioView})));
const AIStylistView = lazy(() => import("./components/AIStylistView").then(m => ({default:m.AIStylistView})));
const BookingWizard = lazy(() => import("./components/BookingWizard").then(m => ({default:m.BookingWizard})));
const CustomerAccount = lazy(() => import("./components/CustomerAccount").then(m => ({default:m.CustomerAccount})));
const AdminView = lazy(() => import("./components/AdminView").then(m => ({default:m.AdminView})));
const AdminProtected = lazy(() => import("./components/AdminProtected").then(m => ({default:m.AdminProtected})));
import { Sparkles, Calendar, Heart, ShieldAlert, Award, FileText, CheckCircle2, Phone, Smile } from "lucide-react";
import { Service, Booking } from "./types";
import { readDraft } from "./lib/bookingDraft";

export default function App() {
  const [activeTab, setTab] = useState<string>(() => {
    if (window.location.pathname !== "/minha-conta") return "inicio";
    // Back from the sign-in with a booking in progress: continue where she stopped.
    return !new URLSearchParams(window.location.search).has("token") && readDraft() ? "agendar" : "conta";
  });
  const setActiveTab = (tab: string) => {
    // The account has its own address, used by the links sent by e-mail.
    window.history.replaceState({}, "", tab === "conta" ? "/minha-conta" : "/");
    setTab(tab);
  };
  const [preselectedService, setPreselectedService] = useState<Service | null>(null);
  const [pastBookings, setPastBookings] = useState<Booking[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Rota administrativa não fica exposta no menu público.
  const isAdminRoute = window.location.pathname === "/gestao-ananrs";

  const loadPastBookings = () => {
    try {
      const stored = localStorage.getItem("luxenail_bookings");
      if (stored) {
        setPastBookings(JSON.parse(stored));
      }
    } catch (err) {
      console.error("Local storage loadings failed:", err);
    }
  };

  useEffect(() => {
    loadPastBookings();
  }, []);

  const handleOpenBookingTab = () => {
    setPreselectedService(null);
    setActiveTab("agendar");
  };

  const clearPastBookings = () => {
    try {
      localStorage.removeItem("luxenail_bookings");
      setPastBookings([]);
    } catch (err) {
      console.error(err);
    }
  };

  // Se a rota administrativa for acessada, renderiza o painel protegido pelo Supabase Auth
  if (isAdminRoute) {
    return (
      <Suspense fallback={<p role="status" className="p-8 text-center">Carregando painel…</p>}>
      <AdminProtected>
        <div className="min-h-screen bg-[#0b0a0a] text-zinc-100 flex flex-col justify-between">
          <header className="bg-zinc-950 border-b border-zinc-900 px-6 py-4 flex justify-between items-center">
            <span className="font-serif text-sm tracking-widest text-[#dec0b3] uppercase">Nails By Ananrs • Admin</span>
            <a href="/" className="text-xs text-zinc-400 hover:text-white transition-colors underline">Voltar para o Site</a>
          </header>
          <main className="flex-grow">
            <AdminView />
          </main>
          <footer className="bg-zinc-950 border-t border-zinc-900 py-4 text-center text-xs text-zinc-600">
            Painel de Controle Restrito
          </footer>
        </div>
      </AdminProtected>
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0a0a] text-zinc-150 flex flex-col justify-between" id="app-root-container">
      
      {/* Top Level Sticky Blur Navbar */}
      <Navbar 
        activeTab={activeTab === "agendar" ? "" : activeTab} 
        setActiveTab={setActiveTab} 
        onOpenBooking={handleOpenBookingTab}
      />

      {/* Main Screen Active Panel Wrapper with soft entrance fading */}
      <main className="flex-grow pt-4">
        <Suspense fallback={<p role="status" className="p-8 text-center">Carregando…</p>}>
        {activeTab === "inicio" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <HomeView 
              onGoToServices={() => setActiveTab("servicos")}
              onGoToStylist={() => setActiveTab("ai-stylist")}
              onGoToBooking={handleOpenBookingTab}
            />
          </div>
        )}

        {activeTab === "servicos" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <ServicesView 
              onSelectServiceForBooking={(service) => {
                setPreselectedService(service);
                setActiveTab("agendar");
              }}
              onGoToStylist={() => setActiveTab("ai-stylist")}
            />
          </div>
        )}

        {activeTab === "portfolio" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <PortfolioView 
              onGoToBooking={handleOpenBookingTab}
              onGoToStylist={() => setActiveTab("ai-stylist")}
            />
          </div>
        )}

        {activeTab === "ai-stylist" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <AIStylistView 
              onBookService={(service) => {
                setPreselectedService(service);
                setActiveTab("agendar");
              }}
            />
          </div>
        )}

        {activeTab === "conta" && (
          <CustomerAccount onBook={handleOpenBookingTab} />
        )}

        {activeTab === "agendar" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <BookingWizard 
              preselectedService={preselectedService}
              onClearPreselectedService={() => setPreselectedService(null)}
              onOpenAccount={() => setActiveTab("conta")}
              onBookingSuccess={() => {
                loadPastBookings();
              }}
            />
          </div>
        )}
      </Suspense>
      </main>

      {/* Accordion panel block: Local agenda records history log */}
      {pastBookings.length > 0 && (
        <section className="bg-zinc-950 border-t border-zinc-900 py-6 text-zinc-400 select-none" id="app-bookings-history-section">
          <div className="max-w-4xl mx-auto px-4 z-40">
            <div className="flex items-center justify-between">
              <button 
                onClick={() => setShowHistory(!showHistory)}
                id="app-btn-history-toggle"
                className="flex items-center gap-2.5 text-xs font-semibold tracking-wider text-white uppercase bg-zinc-900 hover:bg-zinc-850 px-5 py-2.5 rounded border border-zinc-850 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#e0c56e]" />
                {showHistory ? "Fechar Meus Agendamentos Recentes" : `Visualizar Meus Agendamentos (${pastBookings.length})`}
              </button>

              {showHistory && (
                <button 
                  onClick={clearPastBookings}
                  id="app-btn-history-clear"
                  className="text-zinc-600 hover:text-red-400 text-[10px] tracking-wide uppercase transition-colors"
                >
                  Limpar Histórico Recente
                </button>
              )}
            </div>

            {showHistory && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 animate-in fade-in slide-in-from-bottom-2 duration-300" id="past-bookings-list">
                {pastBookings.map((b) => (
                  <div key={b.id} id={`past-booking-card-${b.id}`} className="p-4 rounded border border-zinc-900 bg-[#0c0b0b] space-y-3.5">
                    <div className="flex justify-between items-start border-b border-zinc-950 pb-2">
                      <div className="text-left">
                        <span className="text-[9px] text-zinc-500 tracking-wider block uppercase">Procedimento Agendado</span>
                        <h5 className="font-serif text-white font-medium text-sm break-words">{b.serviceName}</h5>
                      </div>
                      <span className="font-mono text-[10px] bg-zinc-900 border border-zinc-850 px-2 py-0.5 rounded text-[#e0c56e] font-bold">
                        #{b.id}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-sans text-left">
                      <div>
                        <span className="text-zinc-500 block">Horário</span>
                        <span className="text-zinc-300 font-semibold">{b.time}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Preço</span>
                        <span className="text-zinc-300 font-semibold">R$ {b.price}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Ultra elegant minimalist footer branding block */}
      <footer className="bg-zinc-980 py-8 border-t border-zinc-950/60" id="app-footer">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4 text-xs font-light tracking-wide text-zinc-600">
          <div className="flex items-center justify-center gap-2 text-zinc-500 font-serif text-sm">
            <span>Feito por @oglawall</span>
            <span>•</span>
            <span className="text-[#e2c56f]">Artistry in Every Detail.</span>
          </div>
          <address className="not-italic text-zinc-300">Rua Julio de Mesquita, 658, São Bernardo do Campo</address>
          <p className="text-zinc-400">Atendimento com agendamento de segunda a sábado, com horários das 9h às 19h.</p>
          <p className="max-w-lg mx-auto leading-relaxed">
            Desenvolvido com sofisticação. Nossa biossegurança de autoclaves protege o seu estilo de vida enquanto restauramos e adornamos a beleza de suas mãos.
          </p>
        </div>
      </footer>

    </div>
  );
}
