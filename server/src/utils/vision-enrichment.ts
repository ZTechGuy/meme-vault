export interface VisionEnrichment {
  caption: string;
  tags: string[];
}

export interface VisionConfig {
  apiUrl: string;
  apiKey: string;
  model: string;
}

export const MAX_VISION_TAGS = 20;

export const VISION_SYSTEM_PROMPT =
  'You are an expert meme cataloguer. You analyze images and return only valid JSON.';

export const VISION_USER_PROMPT = [
  'Analyze this image as a meme cataloguer.',
  'Return ONLY a JSON object with this exact schema:',
  '{"caption": "...", "tags": ["..."]}',
  '',
  'caption: A thorough 2-4 sentence description useful for search and accessibility. Identify the characters, people, or subjects; the franchise, show, game, movie, or source if recognizable; the meme template or format if recognizable; the text shown and the joke or meaning; the setting and notable objects; and the overall tone or emotion. Be specific and factual; do not invent details.',
  '',
  'tags: 12-20 lowercase tags. Each tag must be a single word or hyphenated phrase (for example "spongebob", "reaction-image", "task-failed-successfully"). Cover:',
  '- specific characters, people, or creatures',
  '- franchise, show, game, movie, or source',
  '- meme template or format',
  '- tone and emotion (for example "funny", "sarcastic", "wholesome", "relatable", "dark-humor")',
  '- relatable situation or theme',
  '- setting, objects, or visual style',
  'Avoid generic or redundant tags like "meme", "image", "picture", "text", or duplicates. Prefer concrete, searchable descriptors.',
].join('\n');

export const getVisionConfig = (): VisionConfig | null => {
  const apiUrl = process.env.VISION_API_URL?.trim();
  const apiKey = process.env.VISION_API_KEY?.trim();
  const model = process.env.VISION_MODEL?.trim();
  if (!apiUrl || !model) {
    return null;
  }

  return { apiUrl: apiUrl.replace(/\/+$/, ''), apiKey: apiKey ?? '', model };
};

export const getVisionConfigFromAiConfig = (stored: {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  visionModel: string;
} | null): VisionConfig | null => {
  if (!stored) {
    return getVisionConfig();
  }

  if (!stored.enabled) {
    return null;
  }

  const apiUrl = stored.baseUrl?.trim();
  const model = stored.visionModel?.trim();
  if (!apiUrl || !model) {
    return null;
  }

  return { apiUrl: apiUrl.replace(/\/+$/, ''), apiKey: stored.apiKey?.trim() ?? '', model };
};

export const normalizeVisionTag = (value: string): string => {
  return value
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
};

export const normalizeVisionTags = (tags: unknown): string[] => {
  if (!Array.isArray(tags)) {
    return [];
  }

  const result: string[] = [];
  const seen = new Set<string>();

  for (const entry of tags) {
    if (typeof entry !== 'string') {
      continue;
    }

    for (const part of entry.split(',')) {
      const tag = normalizeVisionTag(part);
      if (tag.length < 2 || seen.has(tag)) {
        continue;
      }
      seen.add(tag);
      result.push(tag);
      if (result.length >= MAX_VISION_TAGS) {
        return result;
      }
    }
  }

  return result;
};

const parseJsonString = (raw: string): string => {
  try {
    return JSON.parse(`"${raw}"`);
  } catch {
    return raw.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
};

const extractCaption = (text: string): string => {
  const closed = text.match(/"caption"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (closed) {
    return parseJsonString(closed[1]);
  }

  const open = text.match(/"caption"\s*:\s*"((?:[^"\\]|\\.)*)/);
  return open ? parseJsonString(open[1]) : '';
};

const extractTags = (text: string): string[] => {
  const keyIndex = text.search(/"tags"\s*:\s*\[/);
  if (keyIndex === -1) {
    return [];
  }

  const rest = text.slice(keyIndex);
  const bracketIndex = rest.indexOf('[');
  const end = rest.indexOf(']');
  const scope = (end === -1 ? rest : rest.slice(0, end)).slice(bracketIndex + 1);
  const tags: string[] = [];
  const matches = scope.matchAll(/"((?:[^"\\]|\\.)*)"/g);
  for (const match of matches) {
    tags.push(parseJsonString(match[1]));
  }

  return tags;
};

const coerceVisionEnrichment = (value: unknown): VisionEnrichment | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const { caption, tags } = value as { caption?: unknown; tags?: unknown };
  const normalizedCaption = typeof caption === 'string' ? caption.trim().replace(/\s+/g, ' ') : '';
  const normalizedTags = normalizeVisionTags(tags);
  if (!normalizedCaption && normalizedTags.length === 0) {
    return null;
  }

  return { caption: normalizedCaption, tags: normalizedTags };
};

export const parseVisionResponse = (content: string): VisionEnrichment | null => {
  if (!content) {
    return null;
  }

  const cleaned = content.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const result = coerceVisionEnrichment(JSON.parse(cleaned.slice(start, end + 1)));
      if (result) {
        return result;
      }
    } catch (error) {
      void error;
    }
  }

  return coerceVisionEnrichment({ caption: extractCaption(cleaned), tags: extractTags(cleaned) });
};

export const visionImageMimeType = (path: string): string => {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) {
    return 'image/png';
  }
  if (lower.endsWith('.webp')) {
    return 'image/webp';
  }
  if (lower.endsWith('.gif')) {
    return 'image/gif';
  }
  return 'image/jpeg';
};
