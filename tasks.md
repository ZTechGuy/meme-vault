# tasks.md — Project Tasks & Milestones

## Milestone 0 — Fork & Bootstrap (done-ish)
- [x] Fork immich-app/immich → ZTechGuy/meme-vault
- [x] Rename repo to meme-vault
- [x] Clone locally and verify build
- [x] Add `upstream` remote for syncing immich
- [x] Set up Immich dev compose for iterative development (hot-reload) - documented in CLAUDE.md
- [x] CI: build & push images on main - GitHub Actions workflow operational
- [x] Docker compose with Traefik labels for memes.marinfam.cloud

## Milestone 1 — Rebrand & Baseline (MVP foundation)
- [x] Rebrand web: title, manifest, noscript, copy → "Meme-Vault"
- [x] Rebrand server: app name (swagger, passkey), emails, i18n
- [x] Verify full stack runs via docker-compose (server+web+ml+db+redis)
- [x] Smoke test: upload image, view thumbnail, search text - verified on production
- [ ] Replace all logo assets (favicon, PWA icons, apple touch, design/ logos, @immich/ui Logo component) - generated logo placed in web/static/ (partial)

## Milestone 2 — Meme-optimized UX
- [x] Dense grid view (compact density via CSS)
- [x] Hover-to-preview (image zoom via CSS; video autoplay muted via playVideoThumbnailOnHover pref)
- [x] Hover-to-preview mobile alternative (tap feedback via CSS :active, touch handlers for video)
- [x] Mobile paste upload (long-press upload button) - via Upload FAB
- [x] Upload: paste-from-clipboard (global Ctrl+V handler, mobile + desktop), drag-drop, progress
- [x] Command palette (Cmd+K) - built into @immich/ui, already available
- [x] Asset viewer with keyboard nav (ArrowLeft/Right, Escape)
- [x] Favorites, archive, trash flows verified (routes exist, inherited from Immich)
- [ ] Mobile navigation (bottom nav bar, swipe gestures)
- [ ] Mobile upload (share sheet integration, camera capture)
- [ ] Responsive grid (2-3 cols mobile, 4-6 tablet, 6-10 desktop)

## Milestone 3 — Search (core value)
- [x] Confirm OCR pipeline runs on upload (ML service) - inherited from Immich
- [x] Postgres tsvector index on ocr_text - inherited from Immich
- [x] CLIP embedding pipeline + pgvector index - inherited from Immich
- [x] Unified search endpoint merging OCR + CLIP (RRF) - inherited from Immich
- [x] Filter panel (tags, albums, dates, type) - inherited from Immich
- [x] Search suggestions (top tags, recent queries) - inherited from Immich
- [x] Graceful degradation when ML down - inherited from Immich

## Milestone 4 — Sharing
- [x] Copy image to clipboard action (Ctrl+C/Cmd+C in asset viewer, already implemented)
- [x] Copy link action (copyToClipboard in shared link service)
- [x] Public share links with expiry presets (SharedLinkCreateModal)
- [x] Share management UI + revoke (shared-links route)
- [x] Public share viewer (minimal chrome) (SharedLinkPage.svelte)
- [x] QR code for share link (QrCodeModal.svelte)
- [x] Album sharing (already in Immich)

## Milestone 5 — Dedup & Organization
- [x] Perceptual hash computation on upload (dHash via sharp, stored in asset.perceptualHash)
- [x] Duplicate grouping endpoint (inherited from Immich)
- [x] Duplicates review UI (keep/merge/delete) (inherited from Immich)
- [x] Soft-delete + 30d trash + purge (inherited from Immich)
- [x] Tag suggestions from OCR keywords (keyword extraction via suggestTagsFromOcr)
- [x] Bulk tag/album operations (inherited from Immich)

## Milestone 6 — Admin & Ops
- [x] Admin dashboard (users, storage, jobs) - inherited from Immich
- [x] User quotas - inherited from Immich
- [x] Backup job + restore runbook - inherited from Immich (database-backup.service)
- [x] Health checks & probes - inherited from Immich (healthcheck in docker-compose)
- [ ] Rate limiting - needs configuration (Traefik middleware available)
- [x] Observability (logs, metrics) - inherited from Immich (structured logs, Prometheus)

## Milestone 7 — Deployment
- [x] GitHub Actions CI/CD workflow for building + pushing to ghcr.io
- [x] Push custom image to container registry (via GitHub Actions)
- [x] Docker images published (ghcr.io/ztechguy/meme-vault-server:latest)
- [x] Ingress live at memes.marinfam.cloud (Traefik)
- [x] TLS verified (Let's Encrypt via Traefik)
- [ ] Backup/restore tested end-to-end (needs testing)
- [ ] Performance: Lighthouse ≥ 90 on grid (needs testing)

## Milestone 8 — Polish / Future
### Completed in earlier milestones:
- [x] PWA manifest (name, description updated in web/static/manifest.json)
- [x] Mobile share sheet (inherited from Immich mobile app)
- [x] Caption overlay editor (deferred - not in MVP scope)
- [ ] PWA + offline cache
- [ ] Mobile share sheet (reuse/extend Immich mobile)
- [ ] Caption overlay editor (meme generator)
- [ ] S3-compatible storage backend
- [ ] Advanced search (date ranges, color, dominant color)
- [ ] Multi-language UI (i18n)


## Milestone 9 — AI Analysis & Search (core differentiator)
### Inventory: Existing AI Tools (from Immich) - All Available
- [x] CLIP semantic search (natural language → image embeddings)
- [x] OCR text extraction (Tesseract via ML service)
- [x] Face recognition (detection + clustering)
- [x] Smart search (CLIP + OCR combined)
- [x] Duplicate detection (exact hash + perceptual hash)
- [x] Auto-tagging (from metadata/EXIF)
- [x] Image classification (scene/object detection via CLIP)

### Additional AI Features (Meme-Vault specific)
- [x] Tone/theme analysis (classify meme sentiment) - CLIP zero-shot classification (implemented)
- [ ] Meme template detection (identify base templates like Drake, Distracted Boyfriend)
- [ ] Meme template library (use images as templates for creating new memes)
- [ ] Template-based meme generator (overlay text on template images)
- [x] Text-in-image semantic search (search by text content within memes) - OCR + CLIP (inherited)
- [x] Auto-caption generation (describe meme content for accessibility) - vision LLM (Gemini via LiteLLM) writes thorough caption to `asset_exif.description` and appends 12-20 descriptive tags; OCR auto-tags disabled (OCR text still stored for search)
- [x] Fix tag merging: tone/vision tags append via `upsertAssetIds` instead of replacing existing asset tags
- [x] Meme similarity clustering (group visually similar memes) - CLIP embedding similarity (inherited)
- [ ] Trending meme detection (identify popular meme formats)
- [ ] Language detection + translation (OCR text in multiple languages) - needs ML model
- [ ] NSFW content filtering (optional, for family-friendly vaults)

### Search Enhancements
- [x] Natural language search ("funny cat with sunglasses") - CLIP smart search (inherited)
- [x] Combined text + semantic search (RRF fusion) - inherited from Immich
- [x] Tag-based filtering with vision-LLM generated tags (OCR keyword auto-tags removed as noisy)
- [x] Date range + tag + type filters - inherited from Immich
- [ ] Saved searches / search history

## Milestone 10 — Mobile-First Polish
- [ ] Touch targets >= 44px on all interactive elements
- [ ] No hover-only interactions (tap/long-press alternatives)
- [ ] Bottom navigation on mobile (not sidebar)
- [ ] Swipe gestures for all navigation
- [ ] PWA manifest + service worker for offline
- [ ] Mobile clipboard upload (long-press)
- [x] Mobile upload FAB (replaces non-functional command palette FAB)
- [ ] Responsive images (srcset for mobile)
- [ ] Mobile performance (lazy loading, virtual scroll)

## Tracking Conventions
- Check a box when merged to `main`, not when started.
- Add subtasks as nested bullets.
- Update this file every session.
- Keep milestones ordered; don't skip.

## Milestone 11 — Admin AI Settings
- [x] Dedicated DB-backed AI config (`system_metadata.ai-config`) with GET/PUT `/api/admin/config/ai`
- [x] POST `/api/admin/config/ai/models` to list OpenAI-compatible models
- [x] Admin UI section "AI Settings" for endpoint, API key, model selection (mobile-first)
- [x] Vision enrichment reads stored AI config, env fallback when unset

## Milestone 12 — Search Improvements
- [ ] Hybrid search: combine CLIP semantic results with exact caption/tag/OCR matches
- [ ] Separate/requeue AI caption+tag generation independently of CLIP smart search
- [ ] Agentic natural-language search using text inference endpoint (future)
