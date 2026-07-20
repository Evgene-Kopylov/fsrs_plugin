# `search("текст")` в WHERE — встроенный поиск Obsidian

Поиск по содержимому карточек через Obsidian Search API.
Синтаксис: `search("текст для поиска")`.

## Отличие от `contains(file.tags, ...)`

`contains` — поиск по полю. `search` — полнотекстовый поиск Obsidian.

```sql
WHERE search("английский") AND retrievability < 0.6
```

## Архитектура

```
SQL: WHERE search("английский") AND retrievability < 0.6
         │
         ▼ TS: выкусывает search("...") из SQL
         │
         ▼ TS: Obsidian Search API → Set<filePath>
         │
         ▼ TS: перезаписывает → WHERE file IN (...) AND retrievability < 0.6
         │
         ▼ WASM: фильтрует + сортирует + лимит
```

## План

### 1. TS: парсинг `search()` из SQL

В `parseSqlBlock` — перед передачей в WASM — извлечь `search("...")` из исходной строки, выполнить поиск, подставить `file IN (...)`.

Или: новый шаг между `parseSqlBlock` и `cache.query` — `resolveSearch(tableParams, sqlSource)`.

### 2. TS: вызов Obsidian Search API

Варианты:
- `app.workspace.search?.(query)` — может не быть в API
- `SearchComponent` — внутренний API Obsidian
- `app.vault.getMarkdownFiles()` + фильтрация по имени/пути

Нужно исследовать доступное API.

### 3. TS: подстановка `file IN (...)`

Заменить `search("...")` в SQL на `file IN ("путь1.md", "путь2.md")`, затем обычный `parseSqlBlock` + `cache.query`.

Или: не модифицировать SQL, а добавить фильтр по `filePath` в `TableParams`.

## Вопросы

- Доступен ли `app.workspace.search()` в Obsidian API?
- Искать по имени файла, содержимому, или и тому и другому?
- Как `search()` комбинируется с `contains(file.tags, ...)`?
