# Переход на FSRS-7

Обновить вычислительное ядро с FSRS-6 (21 параметр, один трек стабильности)
на FSRS-7 (34 параметра, двойной трек стабильности).

Источник: <https://github.com/open-spaced-repetition/fsrs-rs> (model_v7.rs,
inference_v7.rs).

## Что меняется

| Аспект | v6 | v7 |
|---|---|---|
| Параметры `w` | 21 | 34 |
| `MemoryState` | stability, difficulty | + stability_fast |
| Кривая забывания | один степенной трек | взвешенная сумма быстрого и медленного треков |
| Интервал | аналитическая формула | метод Ньютона + бисекция |
| Reversion сложности | `w[7]` | фикс. 0.01 / 0.99 |

## План

- [x] `fsrs_schedule.rs` — переписать формулы v7 (DEFAULT_PARAMETERS, MemoryState,
      forgetting curve, next_interval, current_retrievability).
- [x] `types.rs` — `w: [f32; 34]`, `FsrsCard.stability_fast`.
- [x] `fsrs_logic.rs` — track stability_fast, get_retrievability(w).
- [x] `current_state.rs` — передавать w в get_retrievability.
- [x] `card_history.rs` — current_retrievability(state, days, w).
- [x] Обновить тесты.

TS-код не меняется: `w` не сериализуется в настройках плагина.
