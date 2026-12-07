# Recipe Library Add-on — Configuration

This document describes every Home Assistant add-on option defined in `config.yaml` and how it maps to the backend environment variables the container expects (the same semantics as the monorepo root `.env.example`). The container entrypoint (`docker/entrypoint.js`) reads `/data/options.json` (populated by HA from these options), sets `process.env`, and then launches `node backend/src/server.js`. If an option is missing from `options.json`, the entrypoint falls back to any pre-existing environment variable or the default listed here.

## Server & storage

| Add-on option | Environment variable | Default | Notes |
| ------------- | -------------------- | ------- | ----- |
| `port` | `PORT` | `8097` | HTTP listen/ingress port. |
| `db_path` | `DB_PATH` | `/data/recipe-library.db` | Local SQLite file; keep it under `/data` for persistence. |
| `static_dir` | `STATIC_DIR` | `/app/public` | Built frontend assets packaged with the container image. |
| `upload_dir` | `UPLOAD_DIR` | `/data/uploads` | Recipe/source images, thumbnails, and pending uploads. |

`dbPath`, `staticDir`, and `uploadDir` remain supported as legacy aliases inside the entrypoint.

## Image processing

| Add-on option | Environment variable | Default | Description |
| ------------- | -------------------- | ------- | ----------- |
| `image_quality` | `IMAGE_QUALITY` | `80` | WebP quality (1–100) for resized recipe/source uploads. |
| `image_max_dimension` | `IMAGE_MAX_DIMENSION` | `2400` | Longest side cap for recipe/source images. |
| `thumbnail_max_dimension` | `THUMBNAIL_MAX_DIMENSION` | `600` | Longest side for generated thumbnails. |
| `text_image_max_dimension` | `TEXT_IMAGE_MAX_DIMENSION` | `1400` | Longest side for vision extract images before sending to OpenAI. |
| `text_image_webp_quality` | `TEXT_IMAGE_WEBP_QUALITY` | `90` | WebP quality (1–100) for vision model inputs / Observatory artifacts (high by default so text stays sharp). |

The container image installs `opencv-python-headless` + `numpy` (see `backend/requirements.txt`), so 4-point perspective crop works automatically. If you encounter `ModuleNotFoundError: No module named 'cv2'`, rebuild the add-on/image from an up-to-date `Dockerfile`.

## Recipe URL fetch

Used by `POST /api/recipes/extract-from-url` / `POST /api/recipes/import-from-url`.

| Add-on option | Environment variable | Default | Description |
| ------------- | -------------------- | ------- | ----------- |
| `recipe_url_fetch_timeout_ms` | `RECIPE_URL_FETCH_TIMEOUT_MS` | `25000` | Timeout in milliseconds for HTTP GET. |
| `recipe_url_max_bytes` | `RECIPE_URL_MAX_BYTES` | `2000000` | Maximum response size (bytes). |
| `recipe_url_user_agent` | `RECIPE_URL_USER_AGENT` | `RecipeLibrary/1.0` | Outbound User-Agent header. |

## OpenAI — shared & vision

| Add-on option | Environment variable | Default | Description |
| ------------- | -------------------- | ------- | ----------- |
| `openai_api_key` | `OPENAI_API_KEY` | *(empty)* | **Required** for every AI-powered feature (vision, URL normalize, nutrition, health, time, tags). Leave empty only if you use the app entirely manually. |
| `openai_extract_model` | `OPENAI_EXTRACT_MODEL` | `gpt-6-luna` | Model for `POST /api/recipes/:id/extract-from-images`. |
| `openai_extract_reasoning_effort` | `OPENAI_EXTRACT_REASONING_EFFORT` | `high` | Reasoning effort for vision extract (`none`\|`minimal`\|`low`\|`medium`\|`high`\|`xhigh`). Sent only for GPT-5+/GPT-6+/o-series. OpenAI default when omitted is `medium`. Not every model accepts every value (e.g. `none`). |
| `openai_text_extract_model` | `OPENAI_TEXT_EXTRACT_MODEL` | `gpt-6-luna` | Model for pasted-text recipe extraction. |
| `openai_text_extract_reasoning_effort` | `OPENAI_TEXT_EXTRACT_REASONING_EFFORT` | `medium` | Reasoning effort for pasted-text extract. Same values as above. |
| `openai_extract_detail` | `OPENAI_EXTRACT_DETAIL` | `high` | Vision detail level (`low`|`high`|`auto`). |

## OpenAI — normalization & helper APIs

| Add-on option | Environment variable | Default | Description |
| ------------- | -------------------- | ------- | ----------- |
| `openai_normalize_model_primary` | `OPENAI_NORMALIZE_MODEL_PRIMARY` | `gpt-6-luna` | Model for `.normalizeRecipeWithLLM`. |
| `openai_normalize_reasoning_effort` | `OPENAI_NORMALIZE_REASONING_EFFORT` | `medium` | Reasoning effort for URL normalization. Same values as vision extract. |
| `openai_nutrition_model` | `OPENAI_NUTRITION_MODEL` | `gpt-6-luna` | Nutrition estimation model. |
| `openai_nutrition_reasoning_effort` | `OPENAI_NUTRITION_REASONING_EFFORT` | `low` | Reasoning effort for nutrition estimates. |
| `openai_health_score_model` | `OPENAI_HEALTH_SCORE_MODEL` | `gpt-6-luna` | Health score estimation model. |
| `openai_health_score_reasoning_effort` | `OPENAI_HEALTH_SCORE_REASONING_EFFORT` | `low` | Reasoning effort for health-score estimates. |
| `openai_time_estimate_model` | `OPENAI_TIME_ESTIMATE_MODEL` | `gpt-6-luna` | Time estimate model. |
| `openai_time_estimate_reasoning_effort` | `OPENAI_TIME_ESTIMATE_REASONING_EFFORT` | `low` | Reasoning effort for prep/cook time estimates. |
| `openai_recipe_tag_model` | `OPENAI_RECIPE_TAG_MODEL` | `gpt-6-luna` | Controlled vocabulary tagging. |
| `openai_recipe_tag_reasoning_effort` | `OPENAI_RECIPE_TAG_REASONING_EFFORT` | `low` | Reasoning effort for tagging. Ignored for non-reasoning models such as `gpt-4o-mini`. |
| `ai_cup_conversion_model` | `AI_CUP_CONVERSION_MODEL` | `gpt-6-luna` | Cup-to-gram conversion model. |
| `ai_cup_conversion_reasoning_effort` | `AI_CUP_CONVERSION_REASONING_EFFORT` | `low` | Reasoning effort for cup conversion. |

Non-reasoning models (e.g. `gpt-4o-mini`) still receive a fixed low temperature (`0.2`) and do not send `reasoning_effort`. Live Observatory events include the sampling actually sent as optional `requestConfig` (`reasoningEffort` and/or `temperature`).

Cup conversion, tagging, and the other AI helpers log token usage in `ai_token_usage`; the container mirrors the upstream `logAiTokenUsage` calls. When `ai_observatory_url` and `ai_observatory_api_key` are set, the same calls dual-write fire-and-forget events through `@nikolausstoll/ai-observatory-client` to AI Usage Observatory (`POST /api/v1/events`). Missing values disable Observatory reporting without affecting recipe flows.

## AI Usage Observatory (optional)

| Add-on option | Environment variable | Default | Description |
| ------------- | -------------------- | ------- | ----------- |
| `ai_observatory_url` | `AI_OBSERVATORY_URL` | *(empty)* | Base URL of the Observatory instance (no trailing path). Leave empty to disable dual-write. |
| `ai_observatory_api_key` | `AI_OBSERVATORY_API_KEY` | *(empty)* | Application API key (`Authorization: Bearer …`). Leave empty to disable dual-write. |

Transport uses the shared [`@nikolausstoll/ai-observatory-client`](https://github.com/NikolausStoll/ai-usage-observatory/tree/main/packages/ai-observatory-client) package (≥ 0.4.0 for `cacheWriteTokens` plus subject context + artifact upload); Recipe Library maps each local `usage_kind` to separate Observatory `feature` / `operation`, attaches `applicationVersion` plus `promptId`/`promptVersion` from `backend/src/constants/promptRegistry.js`, optional `requestConfig` (`reasoningEffort` / `temperature` actually sent to OpenAI), sets optional `subjectId` (recipe id) / `subjectLabel` (best-available recipe title — explicit when known, otherwise looked up from `recipes.title`; later events may refine the label), and for vision extract uploads the **same post-resize/crop high-quality WebP bytes** sent to OpenAI via `uploadArtifact`.

### Historical backfill (admin)

Live dual-write only covers new `ai_token_usage` rows. To push existing rows from the add-on’s SQLite into Observatory, call the in-app admin endpoint (same host/port as the Recipe Library UI — not a laptop CLI):

```bash
# Dry-run: count + sample events, no POSTs
curl -X POST 'http://homeassistant.local:8097/api/admin/observatory-backfill' \
  -H 'Content-Type: application/json' \
  -d '{"dryRun":true,"limit":50}'

# Real run (requires ai_observatory_url + ai_observatory_api_key)
curl -X POST 'http://homeassistant.local:8097/api/admin/observatory-backfill' \
  -H 'Content-Type: application/json' \
  -d '{"limit":50,"batchSize":25,"delayMs":100}'
```

Optional body/query fields: `dryRun`, `limit` (default 50), `since` (ISO / SQLite datetime), `batchSize`, `delayMs`. **Hard filter:** only rows with `created_at` strictly before `2026-09-28 00:00:00` are exported (later rows are covered by live dual-write; remove this endpoint after migration). Without Observatory env/options the endpoint returns **503** (unless `dryRun`). Re-runs are safe: each row uses a deterministic UUID v5 `eventId` (`recipe-library:ai_token_usage:{id}`); Observatory returns `duplicate: true` for already-ingested events. Historical rows have no cached/cache-write/reasoning token breakdown and no `durationMs` — those fields are not invented (`durationMs` is `0`).

## Environment & naming conventions

- Add-on options use snake_case in `config.yaml` (e.g. `openai_api_key`).
- Environment variables use UPPER_SNAKE_CASE (e.g. `OPENAI_API_KEY`).
- `docker/entrypoint.js` keeps the canonical `OPTION_MAP` that pairs every option with its environment name (the same map the HA UI consults).

## Persistence & backup recommendations

- Mount HA’s `/data` volume so `db_path` and `upload_dir` remain untouched during updates. That keeps recipes, cookbooks, uploads, and pending crops alive.
- Back up `recipe-library.db` alongside `/data/uploads` for a complete snapshot.

## Further reading

- Application API and features: [../README.md](../README.md)
- Agent/developer context: [../CLAUDE.md](../CLAUDE.md)
