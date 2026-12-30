// A service belongs to a topic through its name: "Alongamento - Simples".
// The full name keeps identifying the service in bookings, WhatsApp and reports.
const SEPARATOR = /\s+[-–—]\s+/;
// Names registered before topics existed, such as "Alongamento Simples".
const LEGACY = /^(alongamento|manutenção|remoção|banho de gel)\s+(?!(?:em|de|do|da|com|e)\s)(.+)$/i;

export function splitServiceName(name: string): { topic: string; option: string } {
  const clean = (name || "").trim();
  const separator = SEPARATOR.exec(clean);
  if (separator) return { topic: clean.slice(0, separator.index), option: clean.slice(separator.index + separator[0].length) };
  const legacy = LEGACY.exec(clean);
  return legacy ? { topic: legacy[1], option: legacy[2] } : { topic: clean, option: "" };
}

export function joinServiceName(topic: string, option: string) {
  const cleanTopic = topic.trim().split(SEPARATOR).join(" ");
  return option.trim() ? `${cleanTopic} - ${option.trim()}` : cleanTopic;
}

export function optionLabel(name: string) {
  const { topic, option } = splitServiceName(name);
  return option || topic;
}

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export type ServiceTopic<T> = { key: string; name: string; services: T[]; minPrice: number };

/** Topics in alphabetical order; options from the lowest to the highest price. */
export function groupServices<T extends { name: string; price: number | string }>(services: T[]): ServiceTopic<T>[] {
  const topics = new Map<string, ServiceTopic<T>>();
  for (const service of services) {
    const { topic } = splitServiceName(service.name);
    const key = normalize(topic);
    const current = topics.get(key) || { key, name: topic, services: [], minPrice: Infinity };
    current.services.push(service);
    current.minPrice = Math.min(current.minPrice, Number(service.price));
    topics.set(key, current);
  }
  for (const topic of topics.values()) {
    topic.services.sort((a, b) => Number(a.price) - Number(b.price) || a.name.localeCompare(b.name, "pt-BR"));
  }
  return [...topics.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
