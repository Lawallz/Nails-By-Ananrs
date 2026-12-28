export const studioToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR');
export const isSunday = (date: string) => new Date(`${date}T12:00:00`).getDay() === 0;
export const minutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
export const durationMinutes = (value: string) => {
  if (/^\d{1,2}:\d{2}$/.test(value)) return minutes(value);
  const hours = value.match(/(\d+)\s*h/i);
  const mins = value.match(/(\d+)\s*min/i);
  return Math.max(1, Math.min(720, hours ? Number(hours[1]) * 60 + Number(mins?.[1] || value.match(/h\s*(\d+)/i)?.[1] || 0) : Number(mins?.[1] || value.match(/\d+/)?.[0] || 60)));
};
// Keep these rules in step with private.nails_guard_booking() in the database.
export const times = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:30', '15:00', '16:00', '17:00', '18:00', '19:00'];
export const lunch = { start: '13:30', end: '14:30' };
export const BUFFER_MINUTES = 30;
export const overlaps = (start: number, duration: number, otherStart: number, otherDuration: number) => start < otherStart + otherDuration && start + duration > otherStart;
// The time reserved after an appointment must also end before lunch starts.
export const hitsLunch = (start: number, duration: number) => overlaps(start, duration, minutes(lunch.start), minutes(lunch.end) - minutes(lunch.start));
export function bookingTimes(
  date: string,
  serviceDuration: number,
  bookings: { time: string; duration_minutes: number }[],
  blocks: { start_time: string; end_time: string }[],
) {
  const baseTimes = times.map(minutes);
  const bookedIntervals = bookings.map(booking => ({
    start: minutes(booking.time),
    duration: Number(booking.duration_minutes) + BUFFER_MINUTES,
  }));
  const starts = [...new Set([
    ...baseTimes,
    ...bookedIntervals.map(({ start, duration }) => start + duration),
  ])].filter(start => start >= baseTimes[0] && start <= baseTimes[baseTimes.length - 1])
    .sort((a, b) => a - b);

  return starts.map(start => ({
    time: `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`,
    disabled: isSunday(date) ||
      hitsLunch(start, serviceDuration + BUFFER_MINUTES) ||
      bookedIntervals.some(booking => overlaps(start, serviceDuration + BUFFER_MINUTES, booking.start, booking.duration)) ||
      blocks.some(block => overlaps(start, serviceDuration, minutes(block.start_time), minutes(block.end_time) - minutes(block.start_time))),
  }));
}

export function confirmationUrl(b: {client_name: string; client_phone: string; service_name: string; date: string; time: string}) {
  let phone = b.client_phone.replace(/\D/g, '');
  if (phone.length === 10 || phone.length === 11) phone = `55${phone}`;
  if (!/^55\d{10,11}$/.test(phone)) return null;
  const text = `Olá, ${b.client_name}! 💅 Seu agendamento na Nails by Ananrs está confirmado:\n\nServiço: ${b.service_name}\nData: ${dateLabel(b.date)}\nHorário: ${b.time}\nEndereço: Rua Julio de Mesquita, 658, São Bernardo do Campo.\n\nSe precisar alterar, avise por aqui. Te espero!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
