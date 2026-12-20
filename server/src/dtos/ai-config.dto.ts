import { createZodDto } from '@immich/nestjs-standard-schema/zod';
import { z } from 'zod';

const baseUrlSchema = z
  .string()
  .refine((value) => value.length === 0 || z.url().validate(value), {
    message: 'Base URL must be an empty string or a valid URL',
  })
  .describe('OpenAI-compatible API base URL');

export class AiConfigDto extends createZodDto({
  enabled: z.boolean().describe('Enabled'),
  baseUrl: baseUrlSchema,
  apiKey: z.string().describe('API key'),
  visionModel: z.string().describe('Model used for vision enrichment'),
  textModel: z.string().describe('Model used for text inference'),
}) {}

export class AiModelsRequestDto extends createZodDto({
  baseUrl: z.url().describe('OpenAI-compatible API base URL'),
  apiKey: z.string().describe('API key'),
}) {}

export class AiModelsResponseDto extends createZodDto({
  models: z.array(z.string()).describe('Available model IDs'),
}) {}