# Вывод записи из повторений

## Что

Флаг `fsrs_retired: true` в YAML. Карточка в кэше, расчёты и выдача пропускаются.

## Как

- Rust: `CardData.retired: bool`, парсинг из YAML, исключение в `query_cards`/`get_heatmap_*`
- TS: команда retire, кнопка disabled для retired
- Ре-активация через команду добавления карточки
