<script lang="ts">
  import SettingAccordion from '#lib/components/shared-components/settings/SettingAccordion.svelte';
  import SettingInputField from '#lib/components/shared-components/settings/SettingInputField.svelte';
  import SettingSelect from './SettingSelect.svelte';
  import SettingSwitch from '#lib/components/shared-components/settings/SettingSwitch.svelte';
  import { SettingInputFieldType } from '#lib/constants.ts';
  import { Button, toastManager } from '@immich/ui';
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { t } from 'svelte-i18n';

  type AiConfig = {
    enabled: boolean;
    baseUrl: string;
    apiKey: string;
    visionModel: string;
    textModel: string;
  };

  let config = $state<AiConfig | null>(null);
  let loading = $state(true);
  let loadError = $state('');
  let saving = $state(false);
  let models = $state<string[]>([]);
  let modelsLoading = $state(false);
  let modelsError = $state('');
  let rerunning = $state(false);
  const uniqueModelOptions = $derived.by(() => {
    const values = new Set(models);
    if (config?.visionModel) {
      values.add(config.visionModel);
    }
    if (config?.textModel) {
      values.add(config.textModel);
    }
    return [...values].map((value) => ({ value, text: value }));
  });

  const visionOptions = $derived([{ value: '', text: $t('none') }, ...uniqueModelOptions]);
  const textOptions = $derived([{ value: '', text: $t('none') }, ...uniqueModelOptions]);

  const loadModels = async (silent = false) => {
    if (!config?.baseUrl) {
      return;
    }

    modelsLoading = true;
    modelsError = '';
    try {
      const response = await fetch('/api/admin/config/ai/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl: config.baseUrl, apiKey: config.apiKey }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Request failed (${response.status})`);
      }

      models = Array.isArray(data?.models) ? data.models : [];
    } catch (error) {
      if (!silent) {
        modelsError = error instanceof Error ? error.message : String(error);
      }
    } finally {
      modelsLoading = false;
    }
  };

  const save = async () => {
    if (!config) {
      return;
    }

    saving = true;
    try {
      const response = await fetch('/api/admin/config/ai', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Request failed (${response.status})`);
      }

      config = data;
      toastManager.primary($t('settings_saved'));
    } catch (error) {
      toastManager.danger(error instanceof Error ? error.message : $t('errors.unable_to_save_settings'));
    } finally {
      saving = false;
    }
  };

  const rerunEnrichment = async () => {
    rerunning = true;
    try {
      const response = await fetch('/api/jobs/smartSearch', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'start', force: true }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Request failed (${response.status})`);
      }

      toastManager.primary($t('settings_saved'));
    } catch (error) {
      toastManager.danger(error instanceof Error ? error.message : $t('errors.unable_to_save_settings'));
    } finally {
      rerunning = false;
    }
  };

  onMount(async () => {
    try {
      const response = await fetch('/api/admin/config/ai');
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Request failed (${response.status})`);
      }

      config = data;
      if (config?.baseUrl) {
        void loadModels(true);
      }
    } catch (error) {
      loadError = error instanceof Error ? error.message : String(error);
    } finally {
      loading = false;
    }
  });
</script>

<div class="mt-2">
  <div in:fade={{ duration: 500 }}>
    {#if loading}
      <p class="ms-4 mt-4 text-sm immich-form-label">{$t('loading')}</p>
    {:else if loadError}
      <p class="ms-4 mt-4 text-sm text-red-500">{loadError}</p>
    {:else if config}
      <form autocomplete="off" class="mx-4 mt-4" onsubmit={(event) => event.preventDefault()}>
        <div class="flex flex-col gap-4">
          <SettingSwitch
            title={$t('admin.ai_enabled')}
            subtitle={$t('admin.ai_enabled_description')}
            bind:checked={config.enabled}
          />

          <hr />

          <SettingInputField
            inputType={SettingInputFieldType.TEXT}
            label={$t('admin.ai_base_url')}
            description={$t('admin.ai_base_url_description')}
            bind:value={config.baseUrl}
            required={true}
          />

          <SettingInputField
            inputType={SettingInputFieldType.PASSWORD}
            label={$t('admin.ai_api_key')}
            description={$t('admin.ai_api_key_description')}
            bind:value={config.apiKey}
          />

          <div class="flex items-center gap-2">
            <Button
              size="small"
              shape="round"
              disabled={modelsLoading || !config.baseUrl}
              onclick={() => void loadModels()}
            >
              {modelsLoading ? $t('loading') : $t('admin.ai_load_models')}
            </Button>
            {#if modelsError}
              <span class="text-sm text-red-500">{modelsError}</span>
            {/if}
          </div>

          <hr />

          <SettingSelect
            label={$t('admin.ai_vision_model')}
            desc={$t('admin.ai_vision_model_description')}
            bind:value={config.visionModel}
            options={visionOptions}
            name="ai-vision-model"
          />

          <SettingSelect
            label={$t('admin.ai_text_model')}
            desc={$t('admin.ai_text_model_description')}
            bind:value={config.textModel}
            options={textOptions}
            name="ai-text-model"
          />

          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="text-sm font-medium text-primary">{$t('admin.ai_rerun_enrichment')}</p>
              <p class="text-sm immich-form-label">{$t('admin.ai_rerun_enrichment_description')}</p>
            </div>
            <Button size="small" shape="round" disabled={rerunning} onclick={() => void rerunEnrichment()}>
              {rerunning ? $t('loading') : $t('admin.ai_rerun_enrichment')}
            </Button>
          </div>

          <div class="mt-8 flex justify-end gap-2">
            <Button size="small" shape="round" disabled={saving} onclick={() => void save()}>
              {$t('save')}
            </Button>
          </div>
        </div>
      </form>
    {/if}
  </div>
</div>