# memory.md — Long-term Learnings

## Bugs Fixed

(To be populated as issues emerge.)

## Patterns That Worked

### Vision LLM Meme Enrichment
- `SmartInfoService.handleEncodeClip` calls `enrichWithVision` after CLIP/tone classification, guarded by `VISION_API_URL`, `VISION_API_KEY`, `VISION_MODEL` env vars (from gitignored `.env`, injected via `env_file`).
- Uses LiteLLM endpoint `https://llm-router.marinfam.cloud/v1`, model `google/gemini-helium` (not `-latest`), `temperature: 0.2`, `max_tokens: 4000` (reasoning tokens require headroom).
- Writes 2-4 sentence caption to `asset_exif.description` (`upsertExif` + `updateLockedColumns` with `lockedPropertiesBehavior: 'append'`) and appends up to 20 normalized tags via `upsertTags` + `tagRepository.upsertAssetIds`.
- `parseVisionResponse` tolerates code fences and truncated JSON (long collages can hit `finish_reason: length`).
- Requeue all assets with `PUT /api/jobs/smartSearch` body `{"command":"start","force":true}`.
- Never use `tagRepository.replaceAssetTags` from multiple services: tone, OCR, and vision passes overwrite each other. Always append with `upsertAssetIds`.

## Integration Gotchas

### Immich Upstream Churn
- Immich updates fast; rebase-on-main frequently causes conflicts in `web/src/routes/`, `server/src/controllers/`, `machine-learning/`.
- **Solution:** Keep custom changes minimal; use feature branches; track merge conflicts in this doc when they're tricky.

### pgvector Index Performance
- Initial HNSW index build on large datasets (> 10k assets) can lock the table briefly.
- **Solution:** Build index concurrently during off-hours; test restore time in pre-prod.

### CLIP Embedding Latency
- First run of CLIP model loads from disk; subsequent queries fast.
- **Solution:** Pre-warm model in ML service startup; consider model quantization if edge hardware.

### ML Service Crashes
- If FastAPI crashes, server keeps accepting uploads but search degraded (falls back to text-only).
- **Solution:** Health check on `/api/health` endpoint; restart policy (Kubernetes: always); alerting on restarts.

### File Deduplication at Scale
- Computing perceptual hashes on thousands of images serially is slow.
- **Solution:** Batch pHash jobs (10 at a time); consider GPU acceleration if available.

## Recent Learnings

### Admin AI Settings
- Dedicated DB-backed AI config stored in `system_metadata.ai-config`, exposed via `/api/admin/config/ai` and model listing via `/api/admin/config/ai/models`.
- Vision enrichment now reads stored AI config and falls back to `VISION_API_*` env vars when unset.
- Text model field is reserved for future text inference; vision model generates both caption and tags.
- Smart search remains CLIP-based and returns nearest neighbors without a similarity cutoff, so exact caption/tag terms may require metadata filters or future hybrid search.

## Code Examples (Reusable Patterns)

(To be populated with snippets of patterns that worked well.)
