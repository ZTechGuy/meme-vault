import { BadRequestException, Injectable } from '@nestjs/common';
import { isEqual } from 'lodash-es';
import { OnEvent } from 'src/decorators.js';
import {
  AdminConfigDto,
  PublicConfigDto,
  UserConfigDto,
  defaults,
  mapAdminConfig,
  mapPublicConfig,
  mapUserConfig,
} from 'src/dtos/config.dto.js';
import { AiConfigDto, AiModelsRequestDto, AiModelsResponseDto } from 'src/dtos/ai-config.dto.js';
import { BootstrapEventPriority, SystemMetadataKey } from 'src/enum.js';
import type { ArgOf } from 'src/repositories/event.repository.js';
import { Resource } from 'src/resource-paths.js';
import { BaseService } from 'src/services/base.service.js';
import { clearConfigCache } from 'src/utils/config.js';
import { toPlainObject } from 'src/utils/object.js';

@Injectable()
export class SystemConfigService extends BaseService {
  @OnEvent({ name: 'AppBootstrap', priority: BootstrapEventPriority.SystemConfig })
  async onBootstrap() {
    const config = await this.getConfig({ withCache: false });
    await this.eventRepository.emit('ConfigInit', { newConfig: config });
  }

  @OnEvent({ name: 'AppShutdown' })
  onShutdown() {
    this.machineLearningRepository.teardown();
  }

  async getAdminConfig(): Promise<AdminConfigDto> {
    const config = await this.getConfig({ withCache: false });
    return mapAdminConfig(config);
  }

  getAdminConfigDefaults(): AdminConfigDto {
    return mapAdminConfig(defaults);
  }

  async getUserConfig(): Promise<UserConfigDto> {
    const config = await this.getConfig({ withCache: false });
    return mapUserConfig(config);
  }

  getUserConfigDefaults(): UserConfigDto {
    return mapUserConfig(defaults);
  }

  async getPublicConfig(): Promise<PublicConfigDto> {
    const config = await this.getConfig({ withCache: false });
    return mapPublicConfig(config);
  }

  getPublicConfigDefaults(): PublicConfigDto {
    return mapPublicConfig(defaults);
  }

  @OnEvent({ name: 'ConfigInit', priority: -100 })
  onConfigInit({ newConfig: { logging, machineLearning } }: ArgOf<'ConfigInit'>) {
    const { logLevel: envLevel } = this.configRepository.getEnv();
    const configLevel = logging.enabled && logging.level;
    const level = envLevel ?? configLevel;
    this.logger.setLogLevel(level);
    this.logger.log(`LogLevel=${level} ${envLevel ? '(set via IMMICH_LOG_LEVEL)' : '(set via system config)'}`);

    this.machineLearningRepository.setup(machineLearning);
  }

  @OnEvent({ name: 'ConfigUpdate', server: true })
  onConfigUpdate({ newConfig }: ArgOf<'ConfigUpdate'>) {
    this.onConfigInit({ newConfig });
    clearConfigCache();
  }

  @OnEvent({ name: 'ConfigValidate' })
  onConfigValidate({ newConfig, oldConfig }: ArgOf<'ConfigValidate'>) {
    const { logLevel } = this.configRepository.getEnv();
    if (logLevel && !isEqual(toPlainObject(newConfig.logging), oldConfig.logging)) {
      throw new Error('Logging cannot be changed while the environment variable IMMICH_LOG_LEVEL is set.');
    }
  }

  async updateAdminConfig(dto: AdminConfigDto): Promise<AdminConfigDto> {
    const { configFile } = this.configRepository.getEnv();
    if (configFile) {
      throw new BadRequestException('Cannot update configuration while IMMICH_CONFIG_FILE is in use');
    }

    const oldConfig = await this.getConfig({ withCache: false });

    try {
      await this.eventRepository.emit('ConfigValidate', { newConfig: toPlainObject(dto), oldConfig });
    } catch (error) {
      this.logger.warn(`Unable to save system config due to a validation error: ${error}`);
      throw new BadRequestException(error instanceof Error ? error.message : error);
    }

    const newConfig = await this.updateConfig(dto);
    this.resourceRepository.send({
      userIds: await this.userRepository.getAdminIds(),
      changed: [Resource.adminConfig()],
    });

    await this.eventRepository.emit('ConfigUpdate', { newConfig, oldConfig });

    return mapAdminConfig(newConfig);
  }

  async getAiConfig(): Promise<AiConfigDto> {
    const stored = await this.systemMetadataRepository.get(SystemMetadataKey.AiConfig);
    if (stored) {
      return {
        enabled: Boolean(stored.enabled),
        baseUrl: stored.baseUrl ?? '',
        apiKey: stored.apiKey ?? '',
        visionModel: stored.visionModel ?? '',
        textModel: stored.textModel ?? '',
      };
    }

    const baseUrl = process.env.VISION_API_URL?.trim() ?? '';
    const apiKey = process.env.VISION_API_KEY?.trim() ?? '';
    const visionModel = process.env.VISION_MODEL?.trim() ?? '';
    return {
      enabled: Boolean(baseUrl && visionModel),
      baseUrl,
      apiKey,
      visionModel,
      textModel: '',
    };
  }

  async updateAiConfig(dto: AiConfigDto): Promise<AiConfigDto> {
    const config = {
      enabled: dto.enabled,
      baseUrl: dto.baseUrl.trim().replace(/\/+$/, ''),
      apiKey: dto.apiKey.trim(),
      visionModel: dto.visionModel.trim(),
      textModel: dto.textModel.trim(),
    };
    await this.systemMetadataRepository.set(SystemMetadataKey.AiConfig, config);
    return config;
  }

  async getAiModels(dto: AiModelsRequestDto): Promise<AiModelsResponseDto> {
    const baseUrl = dto.baseUrl.trim().replace(/\/+$/, '');
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (dto.apiKey.trim().length > 0) {
      headers.Authorization = `Bearer ${dto.apiKey.trim()}`;
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/models`, { headers, signal: AbortSignal.timeout(20_000) });
    } catch (error) {
      throw new BadRequestException(
        `Unable to reach LLM endpoint: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new BadRequestException(`LLM endpoint returned ${response.status}: ${body.slice(0, 200)}`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      void error;
      throw new BadRequestException('LLM endpoint returned invalid JSON');
    }

    const models = this.extractAiModels(payload);
    if (models.length === 0) {
      throw new BadRequestException('LLM endpoint returned no models');
    }

    return { models: models.sort((a, b) => a.localeCompare(b)) };
  }

  private extractAiModels(payload: unknown): string[] {
    const data = Array.isArray(payload) ? payload : (payload as { data?: unknown })?.data;
    if (!Array.isArray(data)) {
      return [];
    }

    const models: string[] = [];
    for (const entry of data) {
      if (typeof entry === 'string') {
        const id = entry.trim();
        if (id.length > 0) {
          models.push(id);
        }
        continue;
      }

      if (!entry || typeof entry !== 'object') {
        continue;
      }

      const record = entry as { id?: unknown; name?: unknown };
      const id = typeof record.id === 'string' ? record.id : typeof record.name === 'string' ? record.name : '';
      const normalized = id.trim();
      if (normalized.length > 0) {
        models.push(normalized);
      }
    }

    return [...new Set(models)];
  }

  async getCustomCss(): Promise<string> {
    const { theme } = await this.getConfig({ withCache: false });
    return theme.customCss;
  }
}
