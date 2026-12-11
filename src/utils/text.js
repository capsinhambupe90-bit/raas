const STOP_WORDS = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);

export function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function damerauLevenshtein(a, b) {
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const dp = Array.from({ length: lenA + 1 }, () => new Array(lenB + 1).fill(0));
  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[lenA][lenB];
}

function getQueryTokens(queryNorm) {
  const rawTokens = queryNorm.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter(t => !STOP_WORDS.has(t));
  return meaningful.length > 0 ? meaningful : rawTokens;
}

function tokenMatchesTarget(token, targetNorm, targetWords) {
  if (targetNorm.includes(token)) return 2; // match exato/substring

  if (token.length < 4) return 0;

  const maxDist = token.length >= 7 ? 2 : 1;
  for (const word of targetWords) {
    if (word.length < 4) continue;
    if (Math.abs(word.length - token.length) > maxDist) continue;
    if (damerauLevenshtein(token, word) <= maxDist) {
      return 1; // match aproximado (erro de digitação)
    }
  }
  return 0;
}

export function matchesSearch(value, searchTerm) {
  const queryNorm = normalizeText(searchTerm);
  if (!queryNorm) return true;

  const targetNorm = normalizeText(value);
  if (!targetNorm) return false;
  if (targetNorm.includes(queryNorm)) return true;

  const tokens = getQueryTokens(queryNorm);
  const targetWords = targetNorm.split(' ').filter(Boolean);

  return tokens.every(token => tokenMatchesTarget(token, targetNorm, targetWords) > 0);
}

export function getSearchScore(value, searchTerm) {
  const queryNorm = normalizeText(searchTerm);
  if (!queryNorm) return 0;

  const targetNorm = normalizeText(value);
  if (!targetNorm) return -1;

  if (targetNorm === queryNorm) return 100;
  if (targetNorm.startsWith(queryNorm)) return 80;
  if (targetNorm.includes(queryNorm)) return 60;

  const tokens = getQueryTokens(queryNorm);
  const targetWords = targetNorm.split(' ').filter(Boolean);

  let score = 0;
  for (const token of tokens) {
    const matchLevel = tokenMatchesTarget(token, targetNorm, targetWords);
    if (matchLevel === 0) return -1;
    score += matchLevel === 2 ? 20 : 5;
    if (targetWords.some(w => w.startsWith(token))) {
      score += 5;
    }
  }
  return score;
}
