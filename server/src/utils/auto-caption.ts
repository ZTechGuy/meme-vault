// Predefined caption templates for CLIP zero-shot classification
export const CAPTION_TEMPLATES = [
  'a funny meme about a cat',
  'a funny meme about a dog',
  'a meme about work or office life',
  'a meme about relationships or dating',
  'a meme about gaming or video games',
  'a meme about food or eating',
  'a meme about school or studying',
  'a meme about money or finance',
  'a meme about technology or computers',
  'a meme about sleep or being tired',
  'a meme about social media',
  'a meme about exercise or fitness',
  'a meme about movies or TV shows',
  'a meme about music',
  'a meme about sports',
  'a meme about weather',
  'a meme about travel',
  'a meme about pets',
  'a meme about family',
  'a meme about friends',
  'a meme with text overlay',
  'a meme with a funny face',
  'a meme with a reaction',
  'a meme with a comparison',
  'a meme with a before and after',
  'a meme with a list or ranking',
  'a meme with a chart or graph',
  'a meme with a screenshot',
  'a meme with a cartoon',
  'a meme with a photo',
];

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
 * Generate an auto-caption for a meme using CLIP zero-shot classification.
 * Returns the best matching caption template.
 */
export const generateAutoCaption = (imageEmbedding: number[], captionEmbeddings: Map<string, number[]>): string | null => {
  if (imageEmbedding.length === 0 || captionEmbeddings.size === 0) return null;

  let bestCaption: string | null = null;
  let bestScore = -Infinity;

  for (const [caption, embedding] of captionEmbeddings) {
    const score = cosineSimilarity(imageEmbedding, embedding);
    if (score > bestScore) {
      bestScore = score;
      bestCaption = caption;
    }
  }

  // Only return a caption if confidence is above threshold
  return bestScore > 0.05 ? bestCaption : null;
};
