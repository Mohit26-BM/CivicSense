// The waste-sorting game, independent of how it is drawn.

export const BINS = {
  wet: { label: "Wet", color: "#16a34a", hint: "food and garden waste" },
  dry: { label: "Dry", color: "#2563eb", hint: "paper, plastic, metal, glass" },
  hazardous: { label: "Hazardous", color: "#dc2626", hint: "batteries, bulbs, medicines, chemicals" },
};

export const ITEMS = [
  { name: "Banana peel", icon: "🍌", bin: "wet" },
  { name: "Leftover rice", icon: "🍚", bin: "wet" },
  { name: "Eggshells", icon: "🥚", bin: "wet" },
  { name: "Used tea leaves", icon: "🍵", bin: "wet" },
  { name: "Newspaper", icon: "📰", bin: "dry" },
  { name: "Plastic bottle", icon: "🧴", bin: "dry" },
  { name: "Glass jar", icon: "🫙", bin: "dry" },
  { name: "Cardboard box", icon: "📦", bin: "dry" },
  { name: "Drink can", icon: "🥫", bin: "dry" },
  { name: "Used battery", icon: "🔋", bin: "hazardous" },
  { name: "Expired medicine", icon: "💊", bin: "hazardous" },
  { name: "Broken bulb", icon: "💡", bin: "hazardous" },
];

export const ROUND = 10;

export function newGame(random = Math.random) {
  const items = [...ITEMS];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return { items: items.slice(0, ROUND), index: 0, score: 0, last: null };
}

export const currentItem = (game) => game.items[game.index] ?? null;

export function answer(game, bin) {
  const item = currentItem(game);
  if (!item) return game;
  const correct = item.bin === bin;
  return {
    ...game,
    index: game.index + 1,
    score: game.score + (correct ? 1 : 0),
    last: { item, correct },
  };
}
