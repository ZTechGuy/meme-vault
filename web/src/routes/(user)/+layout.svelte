<script lang="ts">
  import { assetViewerManager } from '#lib/managers/asset-viewer-manager.svelte.ts';
  import { openFileUploadFromClipboard } from '#lib/utils/file-uploader.ts';
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import UploadCover from './DragAndDropUploadOverlay.svelte';

  interface Props {
    children?: Snippet;
  }

  let { children }: Props = $props();

  const handlePaste = (event: ClipboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }
    const items = event.clipboardData?.items;
    if (!items) return;
    const hasMedia = Array.from(items).some((item) => item.type.startsWith('image/') || item.type.startsWith('video/'));
    if (hasMedia) {
      event.preventDefault();
      void openFileUploadFromClipboard({ clipboardData: event.clipboardData });
    }
  };

  // $page.data.asset is loaded by route specific +page.ts loaders if that
  // route contains the assetId path.
  $effect.pre(() => {
    if (page.data.asset) {
      assetViewerManager.setAsset(page.data.asset);
    } else {
      assetViewerManager.showAssetViewer(false);
    }
    const asset = page.url.searchParams.get('at');
    assetViewerManager.gridScrollTarget = { at: asset };
  });
</script>

<svelte:window onpaste={handlePaste} />

<div class:display-none={assetViewerManager.isViewing}>
  {@render children?.()}
</div>
<UploadCover />

<!-- Mobile upload FAB (paste from clipboard or file picker) -->
<button
  class="fixed bottom-20 end-4 z-50 flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg md:hidden"
  onclick={() => {
    void openFileUploadFromClipboard({ clipboardData: null });
  }}
  aria-label="Upload meme"
>
  <svg xmlns="http://www.w3.org/2000/svg" class="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
    <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
  </svg>
</button>

<style>
  :root {
    overscroll-behavior: none;
  }
  .display-none {
    display: none;
  }
</style>