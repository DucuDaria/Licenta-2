export function normalizeText(str = '') {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['de', 'la', 'cu', 'din', 'si', 'și', 'in', 'în', 'buc', 'bio', 'eco', 'uht', 'gust']);

export function strongKey(str) {
  return normalizeText(str)
    .split(' ')
    .filter(t => t && !STOP.has(t) && !/\d/.test(t))
    .slice(0, 2)
    .join(' ');
}
