// Scheduling-логика FSRS v7 — вычислительные формулы (без burn/оптимизатора).
//
// Источник: https://github.com/open-spaced-repetition/fsrs-rs
// Файлы: model_v7.rs, inference_v7.rs (scalar-ядро).
// Адаптировано: только f32-формулы планирования, без обучения.

/// Параметры FSRS-7 по умолчанию (34 значения)
pub const DEFAULT_PARAMETERS: [f32; 34] = [
    0.1104, 2.2395, 3.9221, 11.7841, 6.1686, 0.6457, 3.6807, 1.9795, 0.0, 1.3826, 0.7024, 0.5999,
    0.8146, 0.6398, 1.0, 1.3207, 0.6707, 3.8668, 0.4416, 0.0934, 1.8631, 0.6162, 1.0869, 0.1567,
    0.0801, 0.2421, 0.9464, 0.1433, 0.7145, 0.0, 0.5667, 0.3734, 0.5333, 0.3048,
];

const S_MIN: f32 = 0.0001;
const S_MAX: f32 = 36500.0;
const D_MIN: f32 = 1.0;
const D_MAX: f32 = 10.0;

const DR_MIN: f32 = 0.0001;
const DR_MAX: f32 = 0.9999;
const INTERVAL_NEWTON_ITERS: usize = 7;
const BISECTION_ITERS: usize = 50;
const MIN_T: f32 = 1.0 / 86_400.0;

/// Состояние памяти карточки (FSRS-7: двойной трек стабильности)
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct MemoryState {
    /// Медленная (долговременная) стабильность
    pub stability: f32,
    /// Сложность
    pub difficulty: f32,
    /// Быстрая (кратковременная) стабильность
    pub stability_fast: f32,
}

/// Результат планирования для одной кнопки
#[derive(Debug, Clone, PartialEq)]
pub struct ItemState {
    pub memory: MemoryState,
    pub interval: f32,
}

/// Следующие состояния для всех четырёх рейтингов
#[derive(Debug, Clone, PartialEq)]
pub struct NextStates {
    pub again: ItemState,
    pub hard: ItemState,
    pub good: ItemState,
    pub easy: ItemState,
}

// ─── Приватные вычислительные функции ───────────────────────────────

#[inline]
fn init_stability(rating: u32, w: &[f32]) -> f32 {
    w[(rating.saturating_sub(1).min(3)) as usize]
}

#[inline]
fn init_difficulty(rating: u32, w: &[f32]) -> f32 {
    w[4] - (w[5] * (rating - 1) as f32).exp() + 1.0
}

#[inline]
fn linear_damping(delta_d: f32, old_d: f32) -> f32 {
    (10.0 - old_d) * delta_d / 9.0
}

#[inline]
fn mean_reversion(init: f32, current: f32) -> f32 {
    init * 0.01 + current * 0.99
}

#[inline]
fn next_difficulty_for_retention(d: f32, rating: u32, retention: f32, w: &[f32]) -> f32 {
    let rating = rating.clamp(1, 4);
    let mut delta_d = -w[6] * (rating as f32 - 3.0);
    if rating == 1 {
        delta_d *= retention + 0.1;
    }
    let new_d = d + linear_damping(delta_d, d);
    mean_reversion(init_difficulty(4, w), new_d).clamp(D_MIN, D_MAX)
}

/// Общая формула обновления стабильности для одного трека.
/// `start` = 7 для медленного трека, 15 для быстрого.
#[inline]
fn stability_for_set(
    last_s: f32,
    last_d: f32,
    retrievability: f32,
    rating: u32,
    start: usize,
    w: &[f32],
) -> f32 {
    let rating = rating.clamp(1, 4);
    let hard_penalty = if rating == 2 { w[start + 6] } else { 1.0 };
    let easy_bonus = if rating == 4 { w[start + 7] } else { 1.0 };
    let new_s_fail = w[start + 3]
        * ((last_s + 1.0).powf(w[start + 4]) - 1.0)
        * ((1.0 - retrievability) * w[start + 5]).exp();
    let pls = last_s.min(new_s_fail);
    let sinc = (w[start] - 1.5).exp()
        * (11.0 - last_d)
        * last_s.powf(-w[start + 1])
        * (((1.0 - retrievability) * w[start + 2]).exp() - 1.0)
        * hard_penalty
        * easy_bonus
        + 1.0;
    let new_s_success = pls.max(last_s * sinc);
    if rating > 1 { new_s_success } else { pls }.clamp(S_MIN, S_MAX)
}

/// Быстрый компонент кривой забывания (только трек stability_fast).
#[inline]
fn fast_component_recall(t: f32, s_fast: f32, w: &[f32]) -> f32 {
    let t = t.max(0.0);
    let s_fast = s_fast.clamp(S_MIN, S_MAX);
    let decay1_mag = (w[23] * s_fast.powf(w[33] - 0.3)).clamp(0.01, 0.95);
    let decay1 = -decay1_mag;
    let factor1 = ((w[25].ln() / decay1).min(60.0)).exp() - 1.0;
    (1.0 + factor1 * (t / s_fast)).powf(decay1)
}

/// Кривая забывания FSRS-7: взвешенная сумма быстрого и медленного треков.
#[inline]
fn forgetting_curve(t: f32, state: MemoryState, w: &[f32]) -> f32 {
    let t = t.max(0.0);
    let s = state.stability.max(S_MIN);
    let s_fast = state.stability_fast.max(S_MIN);
    let d = state.difficulty.clamp(D_MIN, D_MAX);

    let decay1_mag = (w[23] * s_fast.powf(w[33] - 0.3)).clamp(0.01, 0.95);
    let decay1 = -decay1_mag;
    let factor1 = ((w[25].ln() / decay1).min(60.0)).exp() - 1.0;
    let r1 = (1.0 + factor1 * (t / s_fast)).powf(decay1);

    let decay2 = -w[24].clamp(0.01, 0.95);
    let factor2 = w[26].powf(1.0 / decay2) - 1.0;
    let d_timescale = ((d - 5.0) * (w[32] - 0.3)).exp();
    let r2 = (1.0 + factor2 * d_timescale * (t / s)).powf(decay2);

    let weight1 = w[27] * s_fast.powf(-w[29]);
    let weight2 = w[28] * s.powf(w[30]) * ((d - 5.0) * (w[31] - 0.5)).exp();
    let retention = (weight1 * r1 + weight2 * r2) / (weight1 + weight2);
    retention.mul_add(1.0 - 2e-5, 1e-5)
}

/// Кривая забывания и её производная по времени (для метода Ньютона).
fn forgetting_curve_and_derivative(t: f32, state: MemoryState, w: &[f32]) -> (f32, f32) {
    let t = t.max(0.0);
    let s = state.stability.max(S_MIN);
    let s_fast = state.stability_fast.max(S_MIN);
    let d = state.difficulty.clamp(D_MIN, D_MAX);

    let decay1_mag = (w[23] * s_fast.powf(w[33] - 0.3)).clamp(0.01, 0.95);
    let decay1 = -decay1_mag;
    let factor1 = ((w[25].ln() / decay1).min(60.0)).exp() - 1.0;
    let b1 = 1.0 + factor1 * (t / s_fast);
    let r1 = b1.powf(decay1);
    let dr1_dt = decay1 * b1.powf(decay1 - 1.0) * factor1 / s_fast;

    let decay2 = -w[24].clamp(0.01, 0.95);
    let factor2 = w[26].powf(1.0 / decay2) - 1.0;
    let d_timescale = ((d - 5.0) * (w[32] - 0.3)).exp();
    let b2 = 1.0 + factor2 * d_timescale * (t / s);
    let r2 = b2.powf(decay2);
    let dr2_dt = decay2 * b2.powf(decay2 - 1.0) * factor2 * d_timescale / s;

    let weight1 = w[27] * s_fast.powf(-w[29]);
    let weight2 = w[28] * s.powf(w[30]) * ((d - 5.0) * (w[31] - 0.5)).exp();
    let weight_sum = (weight1 + weight2).max(1e-9);
    let retention = (weight1 * r1 + weight2 * r2) / weight_sum;
    let derivative = (weight1 * dr1_dt + weight2 * dr2_dt) / weight_sum;
    (
        retention.mul_add(1.0 - 2e-5, 1e-5),
        derivative * (1.0 - 2e-5),
    )
}

/// Вычисляет MemoryState после одного шага повторения.
fn step(delta_t: f32, rating: u32, state: MemoryState, nth: usize, w: &[f32]) -> MemoryState {
    let delta_t = delta_t.max(0.0);
    let rating = rating.clamp(1, 4);
    let last = MemoryState {
        stability: state.stability.clamp(S_MIN, S_MAX),
        difficulty: state.difficulty.clamp(D_MIN, D_MAX),
        stability_fast: state.stability_fast.clamp(S_MIN, S_MAX),
    };

    let retrievability = forgetting_curve(delta_t, last, w);
    let new_s_slow = stability_for_set(
        last.stability,
        last.difficulty,
        retrievability,
        rating,
        7,
        w,
    );
    let r_fast = fast_component_recall(delta_t, last.stability_fast, w);
    let mut new_s_fast =
        stability_for_set(last.stability_fast, last.difficulty, r_fast, rating, 15, w);
    if rating == 1 {
        new_s_fast = new_s_fast.min(new_s_slow * 0.8);
    }
    let new_d = next_difficulty_for_retention(last.difficulty, rating, retrievability, w);

    let mut next = MemoryState {
        stability: new_s_slow,
        difficulty: new_d,
        stability_fast: new_s_fast.clamp(S_MIN, S_MAX),
    };

    // Для новой карточки — инициализация по рейтингу.
    if nth == 0 && state.stability == 0.0 {
        let r = rating.clamp(1, 4);
        next.stability = init_stability(r, w).clamp(S_MIN, S_MAX);
        next.difficulty = init_difficulty(r, w).clamp(D_MIN, D_MAX);
        next.stability_fast = (next.stability * 0.8).clamp(S_MIN, S_MAX);
    }

    next
}

// ─── Решение интервала ─────────────────────────────────────────────

fn next_interval_bisection(state: MemoryState, desired_retention: f32, w: &[f32]) -> f32 {
    let desired_retention = desired_retention.clamp(DR_MIN, DR_MAX);
    if desired_retention >= DR_MAX {
        return 0.0;
    }
    let mut low = 0.0;
    let mut high = state.stability.max(state.stability_fast).max(1.0);
    while forgetting_curve(high, state, w) > desired_retention && high < S_MAX {
        high = (high * 2.0).min(S_MAX);
    }
    for _ in 0..BISECTION_ITERS {
        let mid = (low + high) * 0.5;
        if forgetting_curve(mid, state, w) > desired_retention {
            low = mid;
        } else {
            high = mid;
        }
    }
    ((low + high) * 0.5).clamp(0.0, S_MAX)
}

fn next_interval_scalar(state: MemoryState, desired_retention: f32, w: &[f32]) -> f32 {
    let desired_retention = desired_retention.clamp(DR_MIN, DR_MAX);
    if desired_retention >= DR_MAX {
        return 0.0;
    }

    let state = MemoryState {
        stability: state.stability.clamp(S_MIN, S_MAX),
        difficulty: state.difficulty.clamp(D_MIN, D_MAX),
        stability_fast: state.stability_fast.clamp(S_MIN, S_MAX),
    };
    let min_log_t = MIN_T.ln();
    let max_log_t = S_MAX.ln();
    let mut log_t = state.stability.max(state.stability_fast).max(MIN_T).ln();
    for _ in 0..INTERVAL_NEWTON_ITERS {
        log_t = log_t.clamp(min_log_t, max_log_t);
        let t = log_t.exp().clamp(MIN_T, S_MAX);
        let (retrievability, derivative) = forgetting_curve_and_derivative(t, state, w);
        let df_du = (derivative * t).min(-1e-12);
        let step = ((retrievability - desired_retention) / df_du).clamp(-4.0, 4.0);
        log_t -= step;
        if !log_t.is_finite() {
            return next_interval_bisection(state, desired_retention, w);
        }
    }
    let interval = log_t.exp().clamp(0.0, S_MAX);
    let retrievability = forgetting_curve(interval, state, w);
    if retrievability.is_finite() && (retrievability - desired_retention).abs() <= 1e-3 {
        interval
    } else {
        next_interval_bisection(state, desired_retention, w)
    }
}

// ─── Публичные функции ──────────────────────────────────────────────

/// Вычисляет следующие состояния для всех четырёх рейтингов
pub fn next_states(
    current_state: Option<MemoryState>,
    desired_retention: f32,
    days_elapsed: u32,
    w: &[f32],
) -> NextStates {
    let (state, nth) = match current_state {
        Some(s) => (s, 1),
        None => (
            MemoryState {
                stability: 0.0,
                difficulty: 0.0,
                stability_fast: 0.0,
            },
            0,
        ),
    };

    let again = step(days_elapsed as f32, 1, state, nth, w);
    let hard = step(days_elapsed as f32, 2, state, nth, w);
    let good = step(days_elapsed as f32, 3, state, nth, w);
    let easy = step(days_elapsed as f32, 4, state, nth, w);

    NextStates {
        again: ItemState {
            memory: again,
            interval: next_interval_scalar(again, desired_retention, w),
        },
        hard: ItemState {
            memory: hard,
            interval: next_interval_scalar(hard, desired_retention, w),
        },
        good: ItemState {
            memory: good,
            interval: next_interval_scalar(good, desired_retention, w),
        },
        easy: ItemState {
            memory: easy,
            interval: next_interval_scalar(easy, desired_retention, w),
        },
    }
}

/// Вычисляет извлекаемость (retrievability) на текущий момент
#[inline]
pub fn current_retrievability(state: MemoryState, days_elapsed: f32, w: &[f32]) -> f32 {
    forgetting_curve(days_elapsed.max(0.0), state, w)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn neutral_state(stability: f32, stability_fast: f32) -> MemoryState {
        MemoryState {
            stability,
            difficulty: 5.0,
            stability_fast,
        }
    }

    #[test]
    fn test_default_parameters_len() {
        assert_eq!(DEFAULT_PARAMETERS.len(), 34);
    }

    #[test]
    fn test_current_retrievability_decreases() {
        let state = neutral_state(1.0, 0.8);
        let r0 = current_retrievability(state, 0.0, &DEFAULT_PARAMETERS);
        let r1 = current_retrievability(state, 1.0, &DEFAULT_PARAMETERS);
        let r2 = current_retrievability(state, 2.0, &DEFAULT_PARAMETERS);
        assert!(
            (r0 - 1.0).abs() < 0.001,
            "t=0 должно быть ~1.0, получено {r0}"
        );
        assert!(r1 < r0);
        assert!(r2 < r1);
    }

    #[test]
    fn test_next_states_new_card_matches_reference() {
        // Эталон из doctest fsrs-rs (inference.rs, FSRS::next_states).
        // Значения побитово совпадают с reference-реализацией.
        let result = next_states(None, 0.9, 0, &DEFAULT_PARAMETERS);

        let expected = NextStates {
            again: ItemState {
                memory: MemoryState {
                    stability: 0.1104,
                    difficulty: 6.1686,
                    stability_fast: 0.08832,
                },
                interval: 3.8275626e-5,
            },
            hard: ItemState {
                memory: MemoryState {
                    stability: 2.2395,
                    difficulty: 5.261278,
                    stability_fast: 1.7916001,
                },
                interval: 0.5974598,
            },
            good: ItemState {
                memory: MemoryState {
                    stability: 3.9221,
                    difficulty: 3.5307243,
                    stability_fast: 3.13768,
                },
                interval: 4.7777247,
            },
            easy: ItemState {
                memory: MemoryState {
                    stability: 11.7841,
                    difficulty: 1.0,
                    stability_fast: 9.427279,
                },
                interval: 53.869392,
            },
        };

        assert_eq!(result, expected);
    }

    #[test]
    fn test_next_states_ordering() {
        let result = next_states(None, 0.9, 0, &DEFAULT_PARAMETERS);
        // Стабильность растёт: again < hard < good < easy
        assert!(result.again.memory.stability < result.hard.memory.stability);
        assert!(result.hard.memory.stability < result.good.memory.stability);
        assert!(result.good.memory.stability < result.easy.memory.stability);
        // Интервалы растут
        assert!(result.again.interval < result.good.interval);
        assert!(result.good.interval < result.easy.interval);
    }

    #[test]
    fn test_next_states_existing_card() {
        let state = neutral_state(5.0, 4.0);
        let result = next_states(Some(state), 0.9, 1, &DEFAULT_PARAMETERS);
        assert!(result.good.memory.stability > state.stability);
        assert!(result.again.memory.stability < state.stability);
        assert!(result.good.interval > 1.0);
    }

    #[test]
    fn test_next_states_with_elapsed_days() {
        let state = neutral_state(10.0, 8.0);
        let result = next_states(Some(state), 0.9, 5, &DEFAULT_PARAMETERS);
        assert!(result.good.memory.stability > 0.0);
        assert!(result.again.memory.stability > 0.0);
        // После lapse стабильность падает
        assert!(result.again.memory.stability < result.good.memory.stability);
    }

    #[test]
    fn test_forgetting_curve_decreasing() {
        let state = neutral_state(1.0, 0.8);
        let r0 = forgetting_curve(0.0, state, &DEFAULT_PARAMETERS);
        let r1 = forgetting_curve(1.0, state, &DEFAULT_PARAMETERS);
        let r2 = forgetting_curve(2.0, state, &DEFAULT_PARAMETERS);
        assert!((r0 - 1.0).abs() < 0.001);
        assert!(r2 < r1);
    }

    #[test]
    fn test_init_stability_and_difficulty() {
        // Rating 1 (Again) -> w[0], Rating 4 (Easy) -> w[3]
        assert!((init_stability(1, &DEFAULT_PARAMETERS) - DEFAULT_PARAMETERS[0]).abs() < 1e-6);
        assert!((init_stability(4, &DEFAULT_PARAMETERS) - DEFAULT_PARAMETERS[3]).abs() < 1e-6);
        // Сложность убывает с ростом рейтинга
        assert!(init_difficulty(1, &DEFAULT_PARAMETERS) > init_difficulty(4, &DEFAULT_PARAMETERS));
    }

    #[test]
    fn test_next_interval_monotonic_in_retention() {
        let state = neutral_state(1.0, 0.8);
        let interval = next_interval_scalar(state, 0.9, &DEFAULT_PARAMETERS);
        let interval_95 = next_interval_scalar(state, 0.95, &DEFAULT_PARAMETERS);
        assert!(interval > 0.0);
        // Выше retention — короче интервал
        assert!(interval_95 < interval);
    }

    #[test]
    fn test_s90_hits_target_retrievability() {
        // Интервал, решённый для 0.9, должен давать извлекаемость ~0.9.
        let state = neutral_state(10.0, 8.0);
        let s90 = next_interval_scalar(state, 0.9, &DEFAULT_PARAMETERS);
        let r = current_retrievability(state, s90, &DEFAULT_PARAMETERS);
        assert!(
            (r - 0.9).abs() <= 1e-3,
            "retrievability={r} при interval={s90}"
        );
    }
}
