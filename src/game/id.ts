const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const ID_LENGTH = 4;

/**
 * Generates a short, human-readable unique Player ID like PAW-7K4Q.
 */
export function generatePlayerId(existingIds: Iterable<string> = []): string {
  const taken = new Set(Array.from(existingIds, (id) => normalizePlayerId(id)));

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < ID_LENGTH; i += 1) {
      const index = Math.floor(Math.random() * ID_ALPHABET.length);
      suffix += ID_ALPHABET[index];
    }
    const candidate = `PAW-${suffix}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }

  // Fallback deterministic-ish suffix if random attempts ever collide
  const fallback = Date.now().toString(36).toUpperCase().slice(-4).padStart(4, '7');
  return `PAW-${fallback}`;
}

/**
 * Normalizes user input for player ID lookup (trims, uppercases, adds PAW- prefix if omitted).
 */
export function normalizePlayerId(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('PAW-')) return cleaned;
  if (cleaned.startsWith('PAW') && cleaned.length === 7) {
    return `PAW-${cleaned.slice(3)}`;
  }
  if (/^[A-Z0-9]{4}$/.test(cleaned)) {
    return `PAW-${cleaned}`;
  }
  return cleaned;
}

export function isValidPlayerIdFormat(raw: string): boolean {
  const normalized = normalizePlayerId(raw);
  return /^PAW-[A-Z0-9]{4}$/.test(normalized);
}
