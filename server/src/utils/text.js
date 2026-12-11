export const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be', 'been', 'being',
  'it', 'its', 'this', 'that', 'these', 'those', 'my', 'your', 'his', 'her',
  'our', 'their', 'me', 'him', 'she', 'he', 'we', 'they', 'them', 'i', 'you',
  'near', 'around', 'after', 'before', 'into', 'onto', 'out', 'up', 'down',
  'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could',
  'should', 'just', 'very', 'some', 'any', 'no', 'not', 'so', 'if', 'then',
  'there', 'here', 'when', 'where', 'which', 'who', 'what',
]);

export const SYNONYMS = new Map([
  ['mobile', 'phone'],
  ['mobiles', 'phone'],
  ['cellphone', 'phone'],
  ['cellphones', 'phone'],
  ['earbud', 'earphones'],
  ['earbuds', 'earphones'],
  ['headphone', 'earphones'],
  ['headphones', 'earphones'],
  ['airpod', 'earphones'],
  ['airpods', 'earphones'],
  ['spec', 'spectacles'],
  ['specs', 'spectacles'],
  ['glasses', 'spectacles'],
  ['flask', 'bottle'],
  ['flasks', 'bottle'],
  ['adapter', 'charger'],
  ['adapters', 'charger'],
  ['purse', 'wallet'],
  ['purses', 'wallet'],
  ['idcard', 'id'],
  ['idcards', 'id'],
  ['smartphone', 'phone'],
  ['smartphones', 'phone'],
  ['sipper', 'bottle'],
  ['sippers', 'bottle'],
  ['tumbler', 'bottle'],
  ['tumblers', 'bottle'],
  ['backpack', 'bag'],
  ['backpacks', 'bag'],
  ['rucksack', 'bag'],
  ['bagpack', 'bag'],
  ['tiffin', 'lunchbox'],
  ['keyring', 'keychain'],
  ['keyrings', 'keychain'],
  ['sweatshirt', 'hoodie'],
  ['grey', 'gray'],
  ['wristwatch', 'watch'],
]);

export function tokenize(text) {
  if (!text || typeof text !== 'string') return [];

  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const tokens = [];
  for (let word of rawTokens) {
    if (word.length < 2 || STOPWORDS.has(word)) continue;

    if (SYNONYMS.has(word)) {
      word = SYNONYMS.get(word);
    }

    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
      word = word.slice(0, -1);
    }

    if (word.length < 2 || STOPWORDS.has(word)) continue;
    tokens.push(word);
  }

  return tokens;
}

export function termFrequency(tokens) {
  const tf = new Map();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) || 0) + 1);
  }
  return tf;
}

export function cosineSimilarity(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;

  const tfA = termFrequency(tokensA);
  const tfB = termFrequency(tokensB);

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const [term, countA] of tfA.entries()) {
    magA += countA * countA;
    if (tfB.has(term)) {
      dot += countA * tfB.get(term);
    }
  }
  for (const countB of tfB.values()) {
    magB += countB * countB;
  }

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export function tokenIntersection(tokensA, tokensB) {
  const setB = new Set(tokensB);
  const shared = new Set();
  for (const token of tokensA) {
    if (setB.has(token)) {
      shared.add(token);
    }
  }
  return [...shared];
}
