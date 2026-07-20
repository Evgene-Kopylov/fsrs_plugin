# Рефакторинг больших модулей

- [x] `wasm-lib/src/cache.rs` (1495 строк)
- [x] `src/main.ts` (683 строки)

## cache.rs → `wasm-lib/src/cache/`

| Файл | Что | Строки |
|---|---|---|
| `core.rs` | structs, global_cache, init/clear/set_params/add/remove/get_all/size | ~350 |
| `query.rs` | query_cards, query_cards_count, expression_contains_field | ~280 |
| `heatmap.rs` | get_heatmap_data, get_heatmap_reviews, color_level, last_day_of_month, plural_ru, compute_month_positions | ~240 |

Текущий `cache/mod.rs` — публичный API.

Тесты оставить в `cache.rs` или вынести в `tests/`.

## main.ts → `src/scan.ts`

| Файл | Что | Строки |
|---|---|---|
| `main.ts` | FsrsPlugin, onload, initializeWasm, ensureCacheScanned, review-методы, renderers | ~430 |
| `scan.ts` | performCacheScanAsync, scheduleCardScan, scanSingleCard, parseReviewsFromCache, extractTagsFromCache | ~250 |

`collectTags` остаётся в `main.ts` (23 строки, чистая функция, используется в обоих модулях).
