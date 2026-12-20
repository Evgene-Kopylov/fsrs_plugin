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

## Как валидирован перенос

1. **Бит-в-бит сверка с эталоном fsrs-rs.** Тест
   `test_next_states_new_card_matches_reference` портирует doctest из
   `inference.rs` (`FSRS::next_states(None, 0.9, 0)`) и сравнивает полный
   результат через `assert_eq!` (все 4 кнопки × stability/difficulty/
   stability_fast/interval). Совпадение побитовое — значит формулы
   инициализации новой карточки и решатель интервала перенесены точно.

2. **Самосогласованность интервала.** `test_s90_hits_target_retrievability`
   повторяет `test_s90_fsrs7_hits_90_retrievability` из `model_v7.rs`:
   состояние `{stability: 10, difficulty: 5, stability_fast: 8}`, решённый
   интервал даёт извлекаемость ≈ 0.9.

3. **Инварианты.** Упорядоченность `again < hard < good < easy`,
   монотонность интервала по retention, рост/падение стабильности.

4. **Сборка WASM и тесты.** `cargo test` (207), `npm run build`,
   `npm run lint`, `npm test` (109) — зелёные.

### Не покрыто эталоном

В fsrs-rs нет точного теста «существующая карточка (elapsed_days > 0) →
числа» — путь `step` для карточек с историей сверен только инвариантами.
Строгий способ закрыть пробел — дифференциальный тест против крейта
`fsrs` (dev-dependency, прогон случайных состояний бит-в-бит). Не сделан.
