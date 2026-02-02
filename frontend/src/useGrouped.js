import { useMemo } from 'react';
import stringSimilarity from 'string-similarity';
import { normalizeText } from './normalize';

const STOP_WORDS = new Set([
  'de', 'la', 'cu', 'din', 'si', 'și', 'in', 'în',
  'buc', 'bio', 'eco', 'uht', 'gust'
]);

function getStrongKey(str = '') {
  return normalizeText(str)
    .split(' ')
    .filter(t => t && !STOP_WORDS.has(t) && !/\d/.test(t))
    .slice(0, 3)
    .join(' ');
}

function containsWholeWord(haystack, needle) {
  const pattern = new RegExp(`\\b${needle}\\b`, 'i');
  return pattern.test(haystack);
}

export function useGrouped(products, similarityThreshold = 0.92) {
  return useMemo(() => {
    const grouped = new Map();
    const indexed = new Map();

    for (const product of products) {
      const { name = '', description = '' } = product;
      const fullText = `${name} ${description}`;
      const key = getStrongKey(fullText);

      if (!key || key.length < 3) continue;

      let groupKey = indexed.get(key);

      if (!groupKey) {
        for (const existingKey of grouped.keys()) {
          if (
            containsWholeWord(existingKey, key) || containsWholeWord(key, existingKey)
          ) {
            const similarity = stringSimilarity.compareTwoStrings(existingKey, key);
            if (similarity >= similarityThreshold) {
              groupKey = existingKey;
              break;
            }
          }
        }

        if (!groupKey) groupKey = key;
        indexed.set(key, groupKey);
      }

      if (!grouped.has(groupKey)) {
        grouped.set(groupKey, []);
      }

      grouped.get(groupKey).push(name);
    }

    return Array.from(grouped.entries()).map(([label, variants]) => ({
      label,
      variants: [...new Set(variants)]
    }));
  }, [products, similarityThreshold]);
}
