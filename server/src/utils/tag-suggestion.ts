// Common stop words to filter out
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'it', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'but',
  'not', 'with', 'as', 'by', 'from', 'this', 'that', 'are', 'was', 'were', 'be', 'been',
  'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'can', 'shall', 'i', 'you', 'he', 'she', 'we', 'they', 'me', 'him',
  'her', 'us', 'them', 'my', 'your', 'his', 'its', 'our', 'their', 'what', 'which',
  'who', 'whom', 'when', 'where', 'why', 'how', 'all', 'each', 'every', 'both', 'few',
  'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'only', 'own', 'same', 'so',
  'than', 'too', 'very', 'just', 'about', 'above', 'after', 'again', 'against', 'before',
  'below', 'between', 'during', 'further', 'here', 'there', 'then', 'once', 'if', 'because',
]);

/**
 * Extract keyword suggestions from OCR text.
 * Returns an array of suggested tag names (lowercase, deduplicated).
 */
export const suggestTagsFromOcr = (ocrText: string, maxSuggestions: number = 10): string[] => {
  if (!ocrText || ocrText.trim().length === 0) {
    return [];
  }

  // Normalize: lowercase, remove punctuation, split into words
  const words = ocrText
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

  // Count word frequency
  const freq = new Map<string, number>();
  for (const word of words) {
    freq.set(word, (freq.get(word) || 0) + 1);
  }

  // Sort by frequency, then alphabetically
  const sorted = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([word]) => word);

  // Deduplicate and limit
  const seen = new Set<string>();
  const result: string[] = [];
  for (const word of sorted) {
    if (!seen.has(word)) {
      seen.add(word);
      result.push(word);
      if (result.length >= maxSuggestions) break;
    }
  }

  return result;
};
