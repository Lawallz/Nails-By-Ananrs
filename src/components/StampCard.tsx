import React from "react";
import { Sparkles } from "lucide-react";
import { loyaltyCard, STAMPS_PER_CARD } from "../lib/loyalty";

export function StampCard({ stamps }: { stamps: number }) {
  const card = loyaltyCard(stamps);
  return <section className="rounded border border-[#dec0b3]/30 bg-gradient-to-br from-[#1b1614] to-[#0c0b0b] p-5 sm:p-6 space-y-5" aria-labelledby="stamp-card-title">
    <div className="flex items-baseline justify-between gap-4">
      <h3 id="stamp-card-title" className="font-serif text-xl text-white">Cartão de selos</h3>
      <p className="text-sm text-[#dec0b3] shrink-0">{card.current} de {STAMPS_PER_CARD}</p>
    </div>
    <div className="grid grid-cols-5 gap-3 max-w-sm" aria-hidden="true">
      {Array.from({ length: STAMPS_PER_CARD }, (_, i) => i < card.current
        ? <span key={i} className="aspect-square rounded-full bg-[#dec0b3] text-zinc-950 flex items-center justify-center"><Sparkles className="w-5 h-5" /></span>
        : <span key={i} className="aspect-square rounded-full border border-dashed border-zinc-600 text-zinc-400 text-sm flex items-center justify-center">{i + 1}</span>)}
    </div>
    <p className="text-sm text-zinc-300">{card.complete ? "Cartão completo! Fale com a Ana no próximo atendimento." : "Você ganha um selo a cada atendimento concluído."}</p>
  </section>;
}
