import { Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { OnEvent, OnJob } from 'src/decorators.js';
import { SystemConfig } from 'src/dtos/config.dto.js';
import { AssetVisibility, DatabaseLock, ImmichWorker, JobName, JobStatus, QueueName, SystemMetadataKey } from 'src/enum.js';
import type { ArgOf } from 'src/repositories/event.repository.js';
import { BaseService } from 'src/services/base.service.js';
import type { JobOf } from 'src/types.js';
import { updateLockedColumns } from 'src/utils/database.js';
import { batched, getCLIPModelInfo, isSmartSearchEnabled } from 'src/utils/misc.js';
import { upsertTags } from 'src/utils/tag.js';
import { classifyTone, parseEmbedding, TONE_CATEGORIES } from 'src/utils/tone-analysis.js';
import {
  getVisionConfigFromAiConfig,
  parseVisionResponse,
  VISION_SYSTEM_PROMPT,
  VISION_USER_PROMPT,
  visionImageMimeType,
} from 'src/utils/vision-enrichment.js';

// Cache for tone text embeddings (computed once per process)
let cachedToneEmbeddings: Map<string, number[]> | null = null;

@Injectable()
export class SmartInfoService extends BaseService {
  @OnEvent({ name: 'ConfigInit', workers: [ImmichWorker.Microservices] })
  async onConfigInit({ newConfig }: ArgOf<'ConfigInit'>) {
    await this.init(newConfig);
  }

  @OnEvent({ name: 'ConfigUpdate', workers: [ImmichWorker.Microservices], server: true })
  async onConfigUpdate({ oldConfig, newConfig }: ArgOf<'ConfigUpdate'>) {
    await this.init(newConfig, oldConfig);
  }

  @OnEvent({ name: 'ConfigValidate' })
  onConfigValidate({ newConfig }: ArgOf<'ConfigValidate'>) {
    try {
      getCLIPModelInfo(newConfig.machineLearning.clip.modelName);
    } catch {
      throw new Error(
        `Unknown CLIP model: ${newConfig.machineLearning.clip.modelName}. Please check the model name for typos and confirm this is a supported model.`,
      );
    }
  }

  private async init(newConfig: SystemConfig, oldConfig?: SystemConfig) {
    if (!isSmartSearchEnabled(newConfig.machineLearning)) {
      return;
    }

    await this.databaseRepository.withLock(DatabaseLock.CLIPDimSize, async () => {
      const { dimSize } = getCLIPModelInfo(newConfig.machineLearning.clip.modelName);
      const dbDimSize = await this.databaseRepository.getDimensionSize('smart_search');
      this.logger.verbose(`Current database CLIP dimension size is ${dbDimSize}`);

      const modelChange =
        oldConfig && oldConfig.machineLearning.clip.modelName !== newConfig.machineLearning.clip.modelName;
      const isDimSizeChange = dbDimSize !== dimSize;
      if (!modelChange && !isDimSizeChange) {
        return;
      }

      if (isDimSizeChange) {
        this.logger.log(
          `Dimension size of model ${newConfig.machineLearning.clip.modelName} is ${dimSize}, but database expects ${dbDimSize}.`,
        );
        this.logger.log(`Updating database CLIP dimension size to ${dimSize}.`);
        await this.databaseRepository.setDimensionSize(dimSize);
        this.logger.log(`Successfully updated database CLIP dimension size from ${dbDimSize} to ${dimSize}.`);
      } else {
        await this.databaseRepository.deleteAllSearchEmbeddings();
      }

      // TODO: A job to reindex all assets should be scheduled, though user
      // confirmation should probably be requested before doing that.
    });
  }

  @OnJob({ name: JobName.SmartSearchQueueAll, queue: QueueName.SmartSearch })
  async handleQueueEncodeClip({ force }: JobOf<JobName.SmartSearchQueueAll>): Promise<JobStatus> {
    const { machineLearning } = await this.getConfig({ withCache: false });
    if (!isSmartSearchEnabled(machineLearning)) {
      return JobStatus.Skipped;
    }

    if (force) {
      const { dimSize } = getCLIPModelInfo(machineLearning.clip.modelName);
      // in addition to deleting embeddings, update the dimension size in case it failed earlier
      await this.databaseRepository.setDimensionSize(dimSize);
    }

    for await (const assets of batched(this.assetJobRepository.streamForEncodeClip(force))) {
      await this.jobRepository.queueAll(assets.map((asset) => ({ name: JobName.SmartSearch, data: { id: asset.id } })));
    }

    return JobStatus.Success;
  }

  @OnJob({ name: JobName.SmartSearch, queue: QueueName.SmartSearch })
  async handleEncodeClip({ id }: JobOf<JobName.SmartSearch>): Promise<JobStatus> {
    const { machineLearning } = await this.getConfig({ withCache: true });
    if (!isSmartSearchEnabled(machineLearning)) {
      return JobStatus.Skipped;
    }

    const asset = await this.assetJobRepository.getForClipEncoding(id);
    const previewFile = asset?.files.find((file) => file.isEdited) ?? asset?.files[0];
    if (!asset || !previewFile) {
      return JobStatus.Failed;
    }

    if (asset.visibility === AssetVisibility.Hidden) {
      return JobStatus.Skipped;
    }

    const embedding = await this.machineLearningRepository.encodeImage(previewFile.path, machineLearning.clip);

    if (this.databaseRepository.isBusy(DatabaseLock.CLIPDimSize)) {
      this.logger.verbose(`Waiting for CLIP dimension size to be updated`);
      await this.databaseRepository.wait(DatabaseLock.CLIPDimSize);
    }

    const newConfig = await this.getConfig({ withCache: true });
    if (machineLearning.clip.modelName !== newConfig.machineLearning.clip.modelName) {
      // Skip the job if the model has changed since the embedding was generated.
      return JobStatus.Skipped;
    }

    await this.searchRepository.upsert(asset.id, embedding);

    // Meme-Vault: Tone analysis using CLIP zero-shot classification
    try {
      const imageEmbedding = parseEmbedding(embedding);
      if (imageEmbedding.length > 0) {
        // Compute text embeddings for tone categories (cached per process)
        if (!cachedToneEmbeddings) {
          cachedToneEmbeddings = new Map<string, number[]>();
          for (const category of TONE_CATEGORIES) {
            const prompt = category.prompts[0];
            const textEmb = await this.machineLearningRepository.encodeText(prompt, {
              modelName: machineLearning.clip.modelName,
              language: 'en',
            });
            cachedToneEmbeddings.set(category.name, parseEmbedding(textEmb));
          }
        }
        const toneEmbeddings = cachedToneEmbeddings;
        const tone = classifyTone(imageEmbedding, toneEmbeddings);
        if (tone) {
          const tags = await upsertTags(this.tagRepository, { userId: asset.ownerId, tags: [tone] });
          await this.tagRepository.upsertAssetIds(tags.map((tag) => ({ assetId: asset.id, tagId: tag.id })));
          this.logger.debug('Classified tone as ' + tone + ' for ' + asset.id);
        }
      }
    } catch (error) {
      this.logger.warn('Failed to classify tone for ' + asset.id + ': ' + error);
    }

    try {
      await this.enrichWithVision(asset.id, asset.ownerId, previewFile.path);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Vision enrichment failed for ${asset.id}: ${message}`);
    }

    return JobStatus.Success;
  }

  private async enrichWithVision(id: string, ownerId: string, previewPath: string): Promise<void> {
    const stored = await this.systemMetadataRepository.get(SystemMetadataKey.AiConfig);
    const config = getVisionConfigFromAiConfig(stored);
    if (!config) {
      return;
    }

    const buffer = await readFile(previewPath);
    const dataUrl = `data:${visionImageMimeType(previewPath)};base64,${buffer.toString('base64')}`;
    const response = await fetch(`${config.apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: VISION_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: VISION_USER_PROMPT },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
        temperature: 0.2,
        max_tokens: 4000,
      }),
      signal: AbortSignal.timeout(120_000),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Vision API request failed (${response.status}): ${body.slice(0, 200)}`);
    }

    const payload = (await response.json()) as {
      choices?: {
        message?: { content?: unknown };
        finish_reason?: string;
      }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    const text =
      typeof content === 'string'
        ? content
        : Array.isArray(content)
          ? (content as (string | { text?: string })[])
              .map((part) => (typeof part === 'string' ? part : (part?.text ?? '')))
              .join('')
          : '';
    const enrichment = parseVisionResponse(text);
    if (!enrichment) {
      throw new Error('Vision API returned an unparseable response');
    }

    if (enrichment.caption) {
      await this.assetRepository.upsertExif({
        exif: updateLockedColumns({ assetId: id, description: enrichment.caption }),
        lockedPropertiesBehavior: 'append',
      });
    }

    if (enrichment.tags.length > 0) {
      const tags = await upsertTags(this.tagRepository, { userId: ownerId, tags: enrichment.tags });
      await this.tagRepository.upsertAssetIds(tags.map((tag) => ({ assetId: id, tagId: tag.id })));
    }

    this.logger.log(
      `Vision enrichment for ${id}: ${enrichment.tags.length} tag(s), ${enrichment.caption ? 'caption saved' : 'no caption'}`,
    );
  }
}
