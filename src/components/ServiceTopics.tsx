import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { groupServices, ServiceTopic } from "../lib/serviceTopics";

interface ServiceTopicsProps<T> {
  services: T[];
  /** Topics containing this service start open. */
  openServiceId?: string;
  /** Opens everything, e.g. while searching. */
  openAll?: boolean;
  gridClassName: string;
  renderService: (service: T) => React.ReactNode;
}

function Topic<T extends { id: string }>({ topic, defaultOpen, gridClassName, renderService }: {
  topic: ServiceTopic<T>; defaultOpen: boolean; gridClassName: string; renderService: (service: T) => React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const count = topic.services.length;
  return (
    <details open={open} onToggle={e => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open); }} className="rounded border border-zinc-800 bg-zinc-950/60">
      <summary className="flex items-center justify-between gap-4 p-4 sm:p-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded hover:bg-[#121110] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dec0b3]">
        <span className="min-w-0">
          <span className="block font-serif text-lg text-white break-words">{topic.name}</span>
          <span className="block text-xs text-zinc-400 mt-1">
            {count === 1 ? "1 opção" : `${count} opções`} · {count === 1 ? "" : "a partir de "}<span className="text-[#dec0b3] font-semibold">R$ {topic.minPrice}</span>
          </span>
        </span>
        <ChevronDown aria-hidden="true" className={`w-5 h-5 shrink-0 text-[#dec0b3] transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </summary>
      {open && <div className={`p-4 sm:p-5 pt-1 sm:pt-1 ${gridClassName}`}>{topic.services.map(renderService)}</div>}
    </details>
  );
}

export function ServiceTopics<T extends { id: string; name: string; price: number }>({ services, openServiceId, openAll = false, gridClassName, renderService }: ServiceTopicsProps<T>) {
  return (
    <div className="space-y-3">
      {groupServices(services).map(topic => (
        <React.Fragment key={`${topic.key}-${openAll}`}>
          <Topic topic={topic} gridClassName={gridClassName} renderService={renderService}
            defaultOpen={openAll || topic.services.some(service => service.id === openServiceId)} />
        </React.Fragment>
      ))}
    </div>
  );
}
