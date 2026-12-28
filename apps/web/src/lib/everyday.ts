import pairs from "./everyday-pairs";
export const draftPacket = "04-Everyday-V52";
export const draftVersion = "fb38ce62c66e58adf38dc76c97e0012581c81fc8b349a63445b1e660fb33a046";
export const byId = new Map(pairs.map((p) => [p.id, p]));
export function shuffle() {
  const deck = [...pairs];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
export type Counts = { id: string; approved: number; corrected: number; rejected: number };
