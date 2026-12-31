export type Item = { id: string; kind: "character" | "world"; price: number };

// Prices suit roughly 350 to 400 coins a day: the first unlock comes on day
// one, the last after about seven weeks.
export const ITEMS: Item[] = [
  { id: "rubi", kind: "character", price: 0 },
  { id: "stub", kind: "character", price: 300 },
  { id: "glo", kind: "character", price: 900 },
  { id: "tack", kind: "character", price: 2200 },
  { id: "mugsy", kind: "character", price: 4200 },
  { id: "atlas", kind: "character", price: 6000 },
  { id: "desk", kind: "world", price: 0 },
  { id: "night", kind: "world", price: 1500 },
  { id: "studio", kind: "world", price: 3200 },
];

export function findItem(id: unknown): Item | undefined {
  return ITEMS.find((item) => item.id === id);
}
