// Запросы к кэшу: фильтрация, сортировка, лимит

use super::core::global_cache;
use crate::log_error;
use crate::table_processing::types::TableParams;

/// Рекурсивно проверяет, содержит ли выражение поле с указанным именем.
fn expression_contains_field(
    expr: &crate::table_processing::parsing::Expression,
    field: &str,
) -> bool {
    use crate::table_processing::parsing::Expression;
    match expr {
        Expression::Comparison { field: f, .. } => f == field,
        Expression::Logical { left, right, .. } => {
            expression_contains_field(left, field) || expression_contains_field(right, field)
        }
        Expression::FunctionCall { .. } => false,
        Expression::Not(expr) => expression_contains_field(expr, field),
    }
}

/// Запрашивает карточки из кэша с фильтрацией, сортировкой и лимитом.
pub fn query_cards(params_json: &str, now_iso: &str) -> String {
    use crate::json_parsing::parse_datetime_flexible;
    use chrono::{DateTime, Utc};

    let table_params: TableParams = match serde_json::from_str(params_json) {
        Ok(p) => p,
        Err(e) => {
            return serde_json::to_string(&serde_json::json!({
                "cards": [],
                "total_count": 0,
                "errors": [format!("Ошибка парсинга params_json: {}", e)]
            }))
            .unwrap_or_else(|_| {
                r#"{"cards":[],"total_count":0,"errors":["serialization error"]}"#.to_string()
            });
        }
    };

    let now: DateTime<Utc> = parse_datetime_flexible(now_iso).unwrap_or_else(Utc::now);

    let mut cache = global_cache().lock().unwrap();

    if cache.cards.is_empty() {
        return serde_json::to_string(&serde_json::json!({
            "cards": [],
            "total_count": 0,
            "errors": []
        }))
        .unwrap_or_else(|_| r#"{"cards":[],"total_count":0,"errors":[]}"#.to_string());
    }

    let recalc_start = chrono::Utc::now();
    let mut recalc_count: usize = 0;
    let total_cards = cache.cards.len();

    let params_for_recalc = cache.params.clone();
    let mut debug_sample: Option<(String, i64, i64)> = None;
    match &params_for_recalc {
        Some(params) => {
            for cached in cache.cards.values_mut() {
                let due_dt = match parse_datetime_flexible(&cached.state.due) {
                    Some(dt) => dt,
                    None => {
                        log_error!(
                            "FSRS cache: невалидная дата due '{}', пропуск пересчёта",
                            cached.state.due,
                        );
                        continue;
                    }
                };
                let distance_seconds = (due_dt - now).num_seconds().abs() as f64;

                let ttl_seconds = params
                    .min_recalc_ttl_seconds
                    .max(distance_seconds / params.recalc_ttl_divisor);
                let age_seconds = (now - cached.last_recalc_at).num_seconds().abs();

                if age_seconds > ttl_seconds as i64 {
                    let params_for_fsrs = crate::types::FsrsParameters {
                        request_retention: params.request_retention,
                        maximum_interval: params.maximum_interval,
                        w: crate::fsrs_schedule::DEFAULT_PARAMETERS.to_vec(),
                    };
                    let new_state = crate::current_state::compute_current_state_from_card(
                        &cached.card,
                        now,
                        &params_for_fsrs,
                        params.default_stability,
                        params.default_difficulty,
                    );
                    cached.state = new_state;
                    cached.last_recalc_at = now;
                    recalc_count += 1;
                } else if debug_sample.is_none() && age_seconds > 0 {
                    debug_sample =
                        Some((cached.state.due.clone(), age_seconds, ttl_seconds as i64));
                }
            }
        }
        None => {
            log_error!("FSRS cache: параметры не установлены, пересчёт пропущен");
        }
    }

    let recalc_log = if params_for_recalc.is_some() {
        let recalc_ms = (chrono::Utc::now() - recalc_start).num_milliseconds();
        let mut msg = format!(
            "🖩 recalc: {}/{} за {:.3} с | now={} | TTL min={}s div={}",
            recalc_count,
            total_cards,
            recalc_ms as f64 / 1000.0,
            now.format("%Y-%m-%d %H:%M:%S"),
            params_for_recalc
                .as_ref()
                .map(|p| p.min_recalc_ttl_seconds)
                .unwrap_or(0.0),
            params_for_recalc
                .as_ref()
                .map(|p| p.recalc_ttl_divisor)
                .unwrap_or(0.0),
        );
        if let Some((due, age, ttl)) = debug_sample {
            msg.push_str(&format!(
                " | sample: due={} age={}s ttl={}s",
                &due[..due.len().min(19)],
                age,
                ttl,
            ));
        }
        Some(msg)
    } else {
        None
    };

    let pairs: Vec<(crate::types::CardData, crate::types::ComputedState)> = cache
        .cards
        .values()
        .map(|cached| (cached.card.clone(), cached.state.clone()))
        .collect();

    // По умолчанию исключаем retired
    let table_params = {
        use crate::table_processing::parsing::{ComparisonOp, Expression, Value};

        let has_retired_filter = table_params
            .where_condition
            .as_ref()
            .is_some_and(|expr| expression_contains_field(expr, "retired"));

        if has_retired_filter {
            table_params
        } else {
            let retired_filter = Expression::Comparison {
                field: "retired".to_string(),
                operator: ComparisonOp::Equal,
                value: Value::Number(0.0),
            };
            let where_condition = match table_params.where_condition {
                Some(existing) => Some(Expression::and(existing, retired_filter)),
                None => Some(retired_filter),
            };
            TableParams {
                where_condition,
                ..table_params
            }
        }
    };

    drop(cache);

    match crate::table_processing::filtering::filter_and_sort_cards_with_states(
        &pairs,
        &table_params,
        "{}",
        now_iso,
    ) {
        Ok(result) => {
            let result_errors = result.errors.clone();
            let mut json = serde_json::to_value(&result).unwrap_or_else(|e| {
                log_error!("FSRS cache: ошибка сериализации результата: {}", e);
                let mut errs = result_errors;
                errs.push(format!("ошибка сериализации: {}", e));
                serde_json::json!({
                    "cards": [],
                    "total_count": 0,
                    "errors": errs
                })
            });
            if let Some(log) = recalc_log {
                json["recalc_log"] = serde_json::Value::String(log);
            }
            serde_json::to_string(&json).unwrap_or_else(|_| {
                r#"{"cards":[],"total_count":0,"errors":["serialization error"]}"#.to_string()
            })
        }
        Err(e) => serde_json::to_string(&serde_json::json!({
            "cards": [],
            "total_count": 0,
            "errors": [format!("Ошибка фильтрации: {}", e)]
        }))
        .unwrap_or_else(|_| {
            r#"{"cards":[],"total_count":0,"errors":["serialization error"]}"#.to_string()
        }),
    }
}

/// Запрашивает только количество карточек из кэша.
pub fn query_cards_count(params_json: &str, now_iso: &str) -> String {
    let result_json = query_cards(params_json, now_iso);

    match serde_json::from_str::<serde_json::Value>(&result_json) {
        Ok(val) => {
            let total = val.get("total_count").and_then(|v| v.as_u64()).unwrap_or(0);
            let errors = val
                .get("errors")
                .cloned()
                .unwrap_or(serde_json::Value::Array(vec![]));
            serde_json::to_string(&serde_json::json!({
                "total_count": total,
                "errors": errors
            }))
            .unwrap_or_else(|_| r#"{"total_count":0,"errors":[]}"#.to_string())
        }
        Err(_) => r#"{"total_count":0,"errors":["failed to parse query result"]}"#.to_string(),
    }
}
