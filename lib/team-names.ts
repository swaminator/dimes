/** Basketball mascots for "<Neighborhood> <Mascot>" team name suggestions. */
const MASCOTS = [
  "Alley-Oops", "Assists",
  "Ballers", "Buckets", "Bricklayers", "Bigs",
  "Crossovers", "Cagers",
  "Dimes", "Dunkers", "Dribblers",
  "Euro Steppers",
  "Fast Breakers", "Floaters",
  "Glass Cleaners", "Gunners",
  "Hoopers", "Hustlers",
  "Jumpers",
  "Kickouts",
  "Layups", "Lobs",
  "Mid-Rangers", "Moneyballers",
  "Net Rippers",
  "Outlets",
  "Pick-and-Rollers", "Posterizers", "Putbacks",
  "Rim Rockers", "Rebounders",
  "Swishers", "Sixth Men", "Shot Blockers",
  "Triple-Doubles", "Tip-Ins",
  "Windmills",
  "Zone Busters",
];

const MAX_LENGTH = 32; // matches nameSchema in lib/validation.ts

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Up to `count` team names for a neighborhood, alliterative ones first
 * ("Bernal Buckets" before "Bernal Swishers"). Random, so call it from event handlers.
 */
export function suggestTeamNames(neighborhood: string, count = 3): string[] {
  // "noe valley" → "Noe Valley"; leaves "SoMa" alone.
  const place = neighborhood
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  if (!place) return [];

  const initial = place[0].toLowerCase();
  const fits = MASCOTS.filter((m) => place.length + 1 + m.length <= MAX_LENGTH);
  const alliterative = shuffle(fits.filter((m) => m[0].toLowerCase() === initial));
  const others = shuffle(fits.filter((m) => m[0].toLowerCase() !== initial));

  // At most two alliterative picks, so there's always some variety.
  return [...alliterative.slice(0, 2), ...others]
    .slice(0, count)
    .map((m) => `${place} ${m}`);
}
