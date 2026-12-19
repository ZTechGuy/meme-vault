// Tone categories with their CLIP text prompts
export const TONE_CATEGORIES = [
  { name: 'funny', prompts: ['a funny meme', 'a hilarious meme', 'comedy meme'] },
  { name: 'sarcastic', prompts: ['a sarcastic meme', 'ironic meme', 'sardonic meme'] },
  { name: 'wholesome', prompts: ['a wholesome meme', 'a cute meme', 'heartwarming meme'] },
  { name: 'dark-humor', prompts: ['a dark humor meme', 'edgy meme', 'dark comedy meme'] },
  { name: 'relatable', prompts: ['a relatable meme', 'mood meme', 'this is me meme'] },
  { name: 'reaction', prompts: ['a reaction meme', 'reaction image', 'response meme'] },
];

/**
 * Compute cosine similarity between two embedding vectors.
 */
export const cosineSimilarity = (a: number[], b: number[]): number => {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
};

/**
 * Parse a pgvector embedding string into a float array.
 */
export const parseEmbedding = (embedding: string): number[] => {
  try {
    const cleaned = embedding.replace(/^\[|\]$/g, '');
    return cleaned.split(',').map((v) => parseFloat(v.trim()));
  } catch {
    return [];
  }
};

/**
 * Classify an image embedding against tone categories.
 * Returns the best matching tone name.
 */
export const classifyTone = (imageEmbedding: number[], toneEmbeddings: Map<string, number[]>): string | null => {
  if (imageEmbedding.length === 0 || toneEmbeddings.size === 0) return null;

  let bestTone: string | null = null;
  let bestScore = -Infinity;

  for (const [tone, embedding] of toneEmbeddings) {
    const score = cosineSimilarity(imageEmbedding, embedding);
    if (score > bestScore) {
      bestScore = score;
      bestTone = tone;
    }
  }

  // Only return a tone if confidence is above threshold
  return bestScore > 0.15 ? bestTone : null;
};
