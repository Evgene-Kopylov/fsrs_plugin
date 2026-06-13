# Вывод записи из повторений

## Этап 1 — поле retired и исключение из выборки

- `types.rs` — `retired: bool` в `CardData`, `#[serde(default)]`
- `yaml_parsing.rs` — парсинг `fsrs_retired` из YAML в `card.retired`
- `AVAILABLE_FIELDS` — `retired` доступен в SELECT, WHERE, ORDER BY
- `CardWithComputedFields.retired` — вычисляемое поле
- `evaluator` — `retired` как числовое (0/1)
- `query_cards` — умолчание `WHERE retired = 0` когда WHERE не указан
- `get_heatmap_data`/`get_heatmap_reviews` — исключают retired
- TTL-пересчёт — пропускает retired
- `card_to_yaml` — вырезает `retired` при сериализации
- TS: `retired?: boolean` в `CardData`, `formatFieldValue` для retired
- TS: интеграционный тест — retired-карточка не попадает в выборку

## Этап 2 — команды и UI

- `commands/toggle-retire.ts` — команда retire (флаг + рескан + notifyRenderers)
- `commands/add-fsrs-fields.ts` — реактивация (убирает флаг + рескан)
- `commands/index.ts` — регистрация `retire-card`
- `main.ts` — `rescanFile`
- `ui/review-button-renderer.ts` — кнопка disabled для retired
- `locales` — все строки
