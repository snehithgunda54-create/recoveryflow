import type { AvailableItem } from '../types/item';

export type MatchConfidence =
  | 'High Similarity'
  | 'Moderate Similarity'
  | 'Low Similarity';

export interface MatchSuggestion {
  id: string;
  lostItem: AvailableItem;
  foundItem: AvailableItem;
  score: number;
  confidenceLabel: MatchConfidence;
  reasons: string[];
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'has',
  'have',
  'in',
  'inside',
  'is',
  'it',
  'its',
  'my',
  'near',
  'of',
  'on',
  'or',
  'that',
  'the',
  'this',
  'to',
  'was',
  'with',
]);

const CAMPUS_SYNONYMS: Record<string, string> = {
  bldg: 'building',
  lib: 'library',
  rm: 'room',
  fl: 'floor',
  flr: 'floor',
  '1f': 'first floor',
  '1st': 'first',
  '2f': 'second floor',
  '2nd': 'second',
  '3f': 'third floor',
  '3rd': 'third',
  '4f': 'fourth floor',
  '4th': 'fourth',
  univ: 'university',
  dept: 'department',
  caf: 'cafeteria',
  lab: 'laboratory',
  pkg: 'package',
  bagpack: 'backpack',
  rucksack: 'backpack',
  navy: 'blue',
  laptop: 'computer',
  macbook: 'laptop',
  airpods: 'earbuds',
};

const WEIGHTS = {
  name: 40,
  category: 20,
  description: 25,
  location: 15,
} as const;

const MIN_MATCH_SCORE = 30;
const MIN_TYPO_LENGTH = 6;
const MIN_TYPO_DICE = 0.75;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveSynonym(
  token: string,
  synonyms: Record<string, string> = CAMPUS_SYNONYMS,
): string {
  let current = token;
  const visited = new Set<string>([current]);

  while (Object.prototype.hasOwnProperty.call(synonyms, current)) {
    const next = synonyms[current];
    if (!next || visited.has(next)) {
      break;
    }
    visited.add(next);
    current = next;
  }

  return current;
}

function stemToken(token: string): string {
  if (token.length > 4 && token.endsWith('ies')) {
    return `${token.slice(0, -3)}y`;
  }
  if (
    token.length > 4 &&
    (token.endsWith('ches') ||
      token.endsWith('shes') ||
      token.endsWith('xes') ||
      token.endsWith('sses') ||
      token.endsWith('zzes'))
  ) {
    return token.slice(0, -2);
  }
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenize(value: string): string[] {
  const normalized = normalizeText(value);
  if (!normalized) return [];

  const tokens: string[] = [];
  for (const raw of normalized.split(' ')) {
    if (!raw || STOP_WORDS.has(raw)) continue;
    const mapped = resolveSynonym(raw);
    for (const part of mapped.split(' ')) {
      if (part && !STOP_WORDS.has(part)) {
        const resolvedPart = resolveSynonym(part);
        tokens.push(stemToken(resolvedPart));
      }
    }
  }

  return Array.from(new Set(tokens));
}

function getBigrams(value: string): string[] {
  const compact = normalizeText(value).replace(/\s+/g, '');
  if (compact.length < 2) return compact ? [compact] : [];

  const bigrams: string[] = [];
  for (let i = 0; i < compact.length - 1; i += 1) {
    bigrams.push(compact.slice(i, i + 2));
  }
  return bigrams;
}

function computeBigramDice(a: string, b: string): number {
  const bigramsA = getBigrams(a);
  const bigramsB = getBigrams(b);

  if (bigramsA.length === 0 || bigramsB.length === 0) return 0;

  const counts = new Map<string, number>();
  for (const bg of bigramsA) {
    counts.set(bg, (counts.get(bg) ?? 0) + 1);
  }

  let matches = 0;
  for (const bg of bigramsB) {
    const count = counts.get(bg) ?? 0;
    if (count > 0) {
      matches += 1;
      counts.set(bg, count - 1);
    }
  }

  return (2 * matches) / (bigramsA.length + bigramsB.length);
}

interface TokenSimilarity {
  score: number;
  sharedTokens: string[];
}

function computeTokenSimilarity(a: string, b: string): TokenSimilarity {
  const tokensA = tokenize(a);
  const tokensB = tokenize(b);

  if (tokensA.length === 0 || tokensB.length === 0) {
    return { score: 0, sharedTokens: [] };
  }

  const setB = new Set(tokensB);
  const sharedTokens = tokensA.filter((token) => setB.has(token));

  const unionSize = new Set([...tokensA, ...tokensB]).size;
  const jaccard = unionSize > 0 ? sharedTokens.length / unionSize : 0;
  const overlap = sharedTokens.length / Math.min(tokensA.length, tokensB.length);

  return {
    score: 0.55 * jaccard + 0.45 * overlap,
    sharedTokens,
  };
}

function computeFieldSimilarity(
  a: string,
  b: string,
  useBigramFallback: boolean,
): TokenSimilarity {
  const tokenResult = computeTokenSimilarity(a, b);
  if (!useBigramFallback) {
    return tokenResult;
  }

  const dice = computeBigramDice(a, b);

  if (tokenResult.sharedTokens.length > 0) {
    return {
      score: Math.max(tokenResult.score, 0.7 * tokenResult.score + 0.3 * dice),
      sharedTokens: tokenResult.sharedTokens,
    };
  }

  const compactA = normalizeText(a).replace(/\s+/g, '');
  const compactB = normalizeText(b).replace(/\s+/g, '');

  if (
    compactA.length >= MIN_TYPO_LENGTH &&
    compactB.length >= MIN_TYPO_LENGTH &&
    dice >= MIN_TYPO_DICE
  ) {
    return {
      score: dice,
      sharedTokens: [],
    };
  }

  return { score: 0, sharedTokens: [] };
}

function getConfidenceLabel(score: number): MatchConfidence {
  if (score >= 75) return 'High Similarity';
  if (score >= 50) return 'Moderate Similarity';
  return 'Low Similarity';
}

function scorePair(
  lostItem: AvailableItem,
  foundItem: AvailableItem,
): MatchSuggestion | null {
  const nameSim = computeFieldSimilarity(
    lostItem.item_name,
    foundItem.item_name,
    true,
  );
  const descSim = computeFieldSimilarity(
    lostItem.description,
    foundItem.description,
    false,
  );
  const locationSim = computeFieldSimilarity(
    lostItem.location,
    foundItem.location,
    true,
  );

  const normalizedLostCat = normalizeText(lostItem.category);
  const normalizedFoundCat = normalizeText(foundItem.category);
  const sameCategory =
    normalizedLostCat.length > 0 && normalizedLostCat === normalizedFoundCat;
  const categoryScore = sameCategory
    ? 1
    : computeTokenSimilarity(lostItem.category, foundItem.category).score;

  // Require at least one meaningful item-level similarity signal
  const hasSubstantiveSignal =
    nameSim.score >= 0.25 || (sameCategory && descSim.score >= 0.25);

  if (!hasSubstantiveSignal) {
    return null;
  }

  const rawScore =
    nameSim.score * WEIGHTS.name +
    categoryScore * WEIGHTS.category +
    descSim.score * WEIGHTS.description +
    locationSim.score * WEIGHTS.location;

  const score = Math.min(100, Math.round(rawScore));
  if (score < MIN_MATCH_SCORE) {
    return null;
  }

  const reasons: string[] = [];

  if (nameSim.score >= 0.25) {
    if (nameSim.sharedTokens.length > 0) {
      reasons.push(
        `Similar item name (shared terms: ${nameSim.sharedTokens.slice(0, 4).join(', ')})`,
      );
    } else {
      reasons.push('Closely matching item name spelling');
    }
  }

  if (sameCategory) {
    reasons.push(`Same category: ${lostItem.category}`);
  } else if (categoryScore >= 0.3) {
    reasons.push(`Related categories (${lostItem.category} / ${foundItem.category})`);
  }

  if (descSim.sharedTokens.length > 0) {
    reasons.push(
      `Matching description keywords: ${descSim.sharedTokens.slice(0, 5).join(', ')}`,
    );
  }

  if (locationSim.score >= 0.25) {
    if (locationSim.sharedTokens.length > 0) {
      reasons.push(
        `Overlapping campus location (${locationSim.sharedTokens.slice(0, 4).join(', ')})`,
      );
    } else {
      reasons.push('Similar campus location');
    }
  }

  if (reasons.length === 0) {
    return null;
  }

  return {
    id: `${lostItem.id}__${foundItem.id}`,
    lostItem,
    foundItem,
    score,
    confidenceLabel: getConfidenceLabel(score),
    reasons,
  };
}

/**
 * Compares only LOST reports against FOUND reports to surface possible matches.
 * Never pairs two LOST reports or two FOUND reports.
 */
export function findPossibleMatches(
  items: AvailableItem[],
): MatchSuggestion[] {
  const lostItems = items.filter((item) => item.item_type === 'lost');
  const foundItems = items.filter((item) => item.item_type === 'found');

  const suggestions: MatchSuggestion[] = [];

  for (const lostItem of lostItems) {
    for (const foundItem of foundItems) {
      const suggestion = scorePair(lostItem, foundItem);
      if (suggestion) {
        suggestions.push(suggestion);
      }
    }
  }

  return suggestions.sort((a, b) => b.score - a.score);
}
