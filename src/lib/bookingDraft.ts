// Keeps the chosen service and time while the customer signs in (Google and e-mail links leave the page).
// Never stores personal data.
const KEY = "nails_booking_draft";
const MAX_AGE = 60 * 60 * 1000;
export type BookingDraft = { serviceId: string; date: string; time: string };
export function saveDraft(draft: BookingDraft) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...draft, savedAt: Date.now() })); } catch { /* storage unavailable */ }
}
export function readDraft(): BookingDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!draft || typeof draft.serviceId !== "string" || typeof draft.date !== "string" || typeof draft.time !== "string") return null;
    if (!(Date.now() - draft.savedAt < MAX_AGE)) { clearDraft(); return null; }
    return { serviceId: draft.serviceId, date: draft.date, time: draft.time };
  } catch { return null; }
}
export function clearDraft() { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } }
