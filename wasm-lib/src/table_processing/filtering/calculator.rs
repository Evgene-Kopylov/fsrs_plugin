//! Модуль для вычисления значений полей карточек для сортировки в таблице FSRS
//! Включает вычисление retrievability, state и других полей
//! Использует существующие WASM функции для вычислений

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::json_parsing::parse_datetime_flexible;
use crate::types::{CardData, ComputedState};

/// Вычисленные поля карточки для сортировки
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CardWithComputedFields {
    /// Имя файла (строка)
    pub file: Option<String>,
    /// Количество повторений (число)
    pub reps: Option<u32>,
    /// Стабильность (число с плавающей точкой)
    pub stability: Option<f64>,
    /// Сложность (число с плавающей точкой)
    pub difficulty: Option<f64>,
    /// Извлекаемость (число с плавающей точкой, 0-1)
    pub retrievability: Option<f64>,
    /// Выведена из повторений (булево)
    pub retired: Option<bool>,
    /// Дата следующего повторения в формате Obsidian (строка)
    pub due: Option<String>,
    /// Состояние карточки (строка)
    pub state: Option<String>,
    /// Прошло дней с последнего повторения (число с плавающей точкой)
    pub elapsed: Option<f64>,
    /// Запланировано дней до следующего повторения (число с плавающей точкой)
    pub scheduled: Option<f64>,
    /// Дополнительные вычисленные поля
    pub additional_fields: HashMap<String, serde_json::Value>,
    /// Все теги (frontmatter + inline, с авто-родителями от Obsidian)
    pub tags: Option<Vec<String>>,
    /// Только теги из YAML фронтматтера (без inline, без авто-родителей)
    pub frontmatter_tags: Option<Vec<String>>,
}

pub fn compute_fields_from_state(
    card: &CardData,
    state: &ComputedState,
    now_iso: &str,
) -> CardWithComputedFields {
    // elapsed_days от последней сессии до now (игнорируем замороженное state.elapsed_days)
    let elapsed = if let Some(last_session) = card.reviews.last()
        && let Some(last_date) = parse_datetime_flexible(&last_session.date)
        && let Some(now_dt) = parse_datetime_flexible(now_iso)
    {
        Some((now_dt - last_date).num_days().max(0) as f64)
    } else {
        Some(state.elapsed_days as f64)
    };

    let mut result = CardWithComputedFields {
        file: card.file_path.as_ref().map(|p| {
            std::path::Path::new(p)
                .file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .to_string()
        }),
        reps: Some(state.reps as u32),
        stability: Some(state.stability),
        difficulty: Some(state.difficulty),
        retrievability: Some(state.retrievability),
        retired: Some(card.retired),
        due: None,
        state: Some(state.state.clone()),
        elapsed,
        scheduled: Some(state.scheduled_days as f64),
        additional_fields: HashMap::new(),
        tags: if card.tags.is_empty() {
            None
        } else {
            Some(card.tags.clone())
        },
        frontmatter_tags: if card.frontmatter_tags.is_empty() {
            None
        } else {
            Some(card.frontmatter_tags.clone())
        },
    };

    // Добавляем lapses в дополнительные поля
    result.additional_fields.insert(
        "lapses".to_string(),
        serde_json::Value::Number(state.lapses.into()),
    );

    // Преобразуем due из ISO в формат Obsidian
    if let Some(due_dt) = parse_datetime_flexible(&state.due) {
        result.due = Some(due_dt.format("%Y-%m-%d_%H:%M").to_string());
    } else {
        result.due = Some(state.due.clone());
    }

    result
}
