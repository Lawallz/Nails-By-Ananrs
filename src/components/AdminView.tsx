import { uploadServiceImage } from "../lib/serviceImage";
import React, { useState, useEffect, useRef } from "react";
import { AdminAgenda } from "./AdminAgenda";
import { AdminDashboard } from "./AdminDashboard";
import { AdminCustomers } from "./AdminCustomers";
import { supabase } from "../lib/supabase";
import { groupServices, joinServiceName, optionLabel, splitServiceName } from "../lib/serviceTopics";
import { ServiceTopics } from "./ServiceTopics";
import { Trash2, Plus, DollarSign, Calendar, Clock, User, Phone, Pencil, X, Loader2, LogOut, CheckCircle2, LayoutDashboard, CalendarDays, BriefcaseBusiness, ListChecks, CalendarPlus, CalendarX2, Wallet, Users } from "lucide-react";

interface Service {
  id: string;
  name: string;
  price: number;
  duration: string;
  image: string;
  description?: string;
}

export const AdminView: React.FC = () => {
  const [services, setServices] = useState<Service[]>([]);
  const [activeSection, setActiveSection] = useState<"overview" | "calendar" | "appointments" | "new-booking" | "blocks" | "finance" | "services" | "customers">("overview");
  const [loading, setLoading] = useState(true);

  const [newTopic, setNewTopic] = useState("");
  const [newOption, setNewOption] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newDuration, setNewDuration] = useState("");
  const [newImage, setNewImage] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!imageFile) { setPreview(""); return; }
    const url = URL.createObjectURL(imageFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const resetForm = () => {
    setEditingId(null); setNewDescription(""); setNewTopic(""); setNewOption(""); setNewPrice("");
    setNewDuration(""); setNewImage(""); setImageFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const editService = (service: Service) => {
    const { topic, option } = splitServiceName(service.name);
    setNewDescription(service.description || ""); setEditingId(service.id); setNewTopic(topic); setNewOption(option);
    setNewPrice(String(service.price)); setNewDuration(service.duration);
    setNewImage(service.image); setImageFile(null); setFailure(""); setMessage("");
    if (fileRef.current) fileRef.current.value = "";
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    formRef.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus({ preventScroll: true });
  };

  const selectImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFailure("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setFailure("Escolha uma foto JPG, PNG ou WebP com até 5 MB.");
      event.target.value = ""; return;
    }
    setImageFile(file);
  };

  const fetchData = async () => {
    setLoading(true);
    
    // Busca serviços
    const { data: servicesData, error: sError } = await supabase.from('services').select('*');
    if (sError) setFailure("Não foi possível carregar os serviços: " + sError.message);
    if (servicesData) setServices(servicesData);

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddService = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    setFailure(""); setMessage("");
    const price = Number(newPrice.replace(",", "."));
    if (!newTopic.trim() || !newDuration.trim() || !newPrice.trim() || !Number.isFinite(price) || price < 0) {
      setFailure("Preencha categoria, duração e um preço válido."); return;
    }
    if (!imageFile && !newImage) { setFailure("Escolha uma foto para o serviço."); return; }
    busyRef.current = true; setSaving(true);
    try {
      let image = newImage;
      if (imageFile) image = await uploadServiceImage(imageFile);
      const fields = { description: newDescription.trim(), name: joinServiceName(newTopic, newOption), price, duration: newDuration.trim(), image };
      const query = editingId
        ? supabase.from("services").update(fields).eq("id", editingId)
        : supabase.from("services").insert({ id: crypto.randomUUID(), ...fields });
      const { data, error } = await query.select("*").single();
      if (error) throw error;
      if (!data) throw new Error("O serviço não foi salvo. Confira seu acesso.");
      setServices(current => editingId ? current.map(service => service.id === editingId ? data : service) : [...current, data]);
      setMessage(editingId ? "Alterações salvas!" : "Serviço cadastrado!");
      resetForm();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : (error as { message?: string })?.message || "Não foi possível salvar o serviço.");
    } finally { busyRef.current = false; setSaving(false); }
  };

  const handleDeleteService = async (id: string) => {
    if (confirm("Deseja excluir este procedimento do site?")) {
      const { data, error } = await supabase.from('services').delete().eq('id', id).select('id');
      if (error || !data?.length) { setFailure(error?.message || 'Não foi possível excluir o serviço.'); return; }
      setServices(current => current.filter(service => service.id !== id));
      if (editingId === id) resetForm();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-10 text-left text-zinc-100">
      
      <div className="border-b border-zinc-800 pb-6 mb-6">
        <span className="text-[10px] text-[#dec0b3] font-bold uppercase tracking-[0.3em] block mb-1">Painel Exclusivo</span>
        <h1 className="text-3xl font-serif tracking-wide uppercase text-white">Gerenciamento do Estúdio</h1>
        <p className="text-xs text-zinc-400 mt-1">Gerencie os horários agendados pelas clientes e altere valores ou serviços em tempo real.</p>
      </div>

      {failure && <p role="alert" className="text-sm text-rose-400">{failure}</p>}
      {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}
      {loading ? (
        <p className="text-xs text-zinc-500 animate-pulse">Carregando dados da nuvem...</p>
      ) : (
        <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
          <nav aria-label="Navegação do painel" className="lg:sticky lg:top-6 lg:self-start grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2">
            {[
              { id: "overview" as const, label: "Resumo", icon: LayoutDashboard },
              { id: "calendar" as const, label: "Calendário", icon: CalendarDays },
              { id: "appointments" as const, label: "Atendimentos", icon: ListChecks },
              { id: "new-booking" as const, label: "Novo agendamento", icon: CalendarPlus },
              { id: "blocks" as const, label: "Bloqueios", icon: CalendarX2 },
              { id: "customers" as const, label: "Clientes", icon: Users },
              { id: "finance" as const, label: "Financeiro", icon: Wallet },
              { id: "services" as const, label: "Serviços", icon: BriefcaseBusiness },
            ].map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => setActiveSection(id)} aria-current={activeSection === id ? "page" : undefined} className={`flex min-w-0 items-center justify-center lg:justify-start gap-2.5 rounded-lg px-3 py-3 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dec0b3] ${activeSection === id ? "bg-[#dec0b3] text-zinc-950" : "text-zinc-400 hover:bg-zinc-900 hover:text-white"}`}>
                <Icon aria-hidden="true" className="w-4 h-4 shrink-0" /><span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="min-w-0 space-y-8">
            {activeSection === "overview" && <AdminDashboard revision={0} />}
            {activeSection === "finance" && <AdminDashboard revision={0} view="finance" />}
            {(activeSection === "calendar" || activeSection === "appointments" || activeSection === "new-booking" || activeSection === "blocks") && (
              <AdminAgenda
                services={services}
                section={activeSection === "new-booking" ? "new-booking" : activeSection}
                onNavigateToNewBooking={() => setActiveSection("new-booking")}
              />
            )}
            {activeSection === "customers" && <AdminCustomers />}
            {activeSection === "services" && (
<div className="space-y-6 pt-8 border-t border-zinc-800">
            <h2 className="text-xl font-serif text-[#dec0b3] uppercase flex items-center gap-2">
              <DollarSign className="w-5 h-5" /> Catálogo de Serviços & Preços
            </h2>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              
              <form ref={formRef} onSubmit={handleAddService} className="xl:col-span-5 bg-zinc-950 border border-zinc-900 p-6 rounded space-y-4">
                <h3 className="text-xs uppercase tracking-widest font-bold text-zinc-300 border-b border-zinc-900 pb-2">{editingId ? "Editar serviço" : "Adicionar serviço"}</h3>
                
                <fieldset disabled={saving} className="space-y-4 disabled:opacity-60">
                <div className="space-y-1">
                  <label htmlFor="service-topic" className="text-[10px] uppercase text-zinc-400 font-semibold">Categoria:</label>
                  <input
                    id="service-topic" type="text" list="service-topic-list" autoComplete="off"
                    required
                    placeholder="Ex: Alongamento"
                    value={newTopic}
                    onChange={e => setNewTopic(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded p-2.5 text-xs text-white focus:outline-none focus:border-[#dec0b3]"
                  />
                  <datalist id="service-topic-list">{groupServices(services).map(topic => <option key={topic.key} value={topic.name} />)}</datalist>
                </div>
                <div className="space-y-1">
                  <label htmlFor="service-option" className="text-[10px] uppercase text-zinc-400 font-semibold">Opção dentro da categoria:</label>
                  <input
                    id="service-option" type="text"
                    placeholder="Ex: Simples, Decorado, Premium"
                    value={newOption}
                    onChange={e => setNewOption(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded p-2.5 text-xs text-white focus:outline-none focus:border-[#dec0b3]"
                  />
                  <p className="text-xs text-zinc-400">Serviços com a mesma categoria aparecem juntos no site. Deixe a opção vazia se houver só um.</p>
                </div>

                <label className="block text-xs text-zinc-400">Descrição breve<textarea value={newDescription} maxLength={1000} onChange={e => setNewDescription(e.target.value)} className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded p-2.5 text-white" placeholder="Explique o procedimento para a cliente" /></label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase text-zinc-400 font-semibold">Preço (R$):</label>
                    <input 
                      type="number" min="0" step="0.01"
                      required
                      placeholder="120" 
                      value={newPrice} 
                      onChange={e => setNewPrice(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded p-2.5 text-xs text-white focus:outline-none focus:border-[#dec0b3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase text-zinc-400 font-semibold">Duração:</label>
                    <input 
                      type="text" 
                      required
                      placeholder="01:30" 
                      value={newDuration} 
                      onChange={e => setNewDuration(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded p-2.5 text-xs text-white focus:outline-none focus:border-[#dec0b3]"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label htmlFor="service-photo" className="block text-xs text-zinc-300">Foto do serviço</label>
                  {(preview || newImage) && <img src={preview || newImage} alt="Prévia da foto do serviço" className="w-full h-44 rounded object-cover" />}
                  <input id="service-photo" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} disabled={saving} className="block w-full text-xs text-zinc-300 file:mr-3 file:rounded file:border-0 file:bg-[#dec0b3] file:px-3 file:py-2 file:text-zinc-950" />
                  <p className="text-xs text-zinc-500">JPG, PNG ou WebP, até 5 MB. {editingId ? "Para manter a foto atual, não selecione outra." : "Escolha uma foto do seu aparelho."}</p>
                  {imageFile && <button type="button" disabled={saving} onClick={() => { setImageFile(null); if (fileRef.current) fileRef.current.value = ""; }} className="text-xs text-zinc-300 underline">Desfazer seleção da foto</button>}
                </div>
                <button type="submit" disabled={saving} className="w-full flex items-center justify-center gap-2 bg-[#dec0b3] text-zinc-950 font-bold text-sm py-3 rounded disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {saving ? "Salvando…" : editingId ? "Salvar alterações" : "Cadastrar serviço"}
                </button>
                {editingId && <button type="button" disabled={saving} onClick={resetForm} className="w-full flex items-center justify-center gap-2 py-2 text-sm text-zinc-400"><X className="w-4 h-4" /> Cancelar edição</button>}

                </fieldset>
              </form>

              <div className="xl:col-span-7">
                {services.length === 0 ? (
                  <div className="p-6 bg-zinc-950 border border-zinc-900 rounded text-center text-zinc-500 text-xs">
                    Nenhum serviço cadastrado na nuvem ainda. Adicione ao lado!
                  </div>
                ) : (
                  <ServiceTopics services={services} gridClassName="grid grid-cols-1 sm:grid-cols-2 gap-4" renderService={(serv) => (
                    <div key={serv.id} className="bg-zinc-950 border border-zinc-900 p-4 rounded flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={serv.image} alt={serv.name} className="w-12 h-12 rounded object-cover shrink-0 bg-zinc-900" referrerPolicy="no-referrer" />
                        <div className="min-w-0">
                          <h4 className="font-serif text-sm font-semibold text-white break-words">{optionLabel(serv.name)}</h4>
                          <p className="text-[10px] text-zinc-500">{serv.duration} • <span className="text-[#dec0b3] font-bold">R$ {serv.price}</span></p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                      <button type="button" disabled={saving} onClick={() => editService(serv)} className="flex items-center gap-1 text-[#dec0b3] text-xs p-2 disabled:opacity-50"><Pencil className="w-4 h-4" /> Editar</button>
                      <button disabled={saving}
                        onClick={() => handleDeleteService(serv.id)}
                        className="text-zinc-600 hover:text-red-400 p-2 transition-colors shrink-0 cursor-pointer"
                        title="Excluir serviço" aria-label={`Excluir ${serv.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      </div>
                    </div>
                  )} />
                )}
              </div>

            </div>
          </div>

            )}
          </div>
        </div>
      )}

    </div>
  );
};
