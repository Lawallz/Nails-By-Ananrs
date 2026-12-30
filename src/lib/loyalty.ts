// One stamp per completed appointment. The reward for a full card is not automated yet.
export const STAMPS_PER_CARD = 10;
export function loyaltyCard(stamps: number) {
  const total = Math.max(0, Math.floor(stamps) || 0);
  const current = total === 0 ? 0 : total % STAMPS_PER_CARD || STAMPS_PER_CARD;
  return { total, current, complete: current === STAMPS_PER_CARD, fullCards: Math.floor(total / STAMPS_PER_CARD) };
}
