use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

use crate::types::{CardData, ComputedState};
use serde::{Deserialize, Serialize};
use wasm_bindgen::JsValue;

// ---------------------------------------------------------------------------
// Структуры данных
// ---------------------------------------------------------------------------

/// Карточка, хранящаяся в кэше вместе с её вычисленным состоянием
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CachedCard {
    pub card: CardData,
    pub state: ComputedState,
    pub last_recalc_at: chrono::DateTime<chrono::Utc>,
}

/// Элемент входного массива для `add_or_update_cards`
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CardInputItem {
    #[serde(rename = "filePath")]
    pub file_path: String,
    pub card_json: String,
    pub state_json: String,
}

/// Результат операции добавления/обновления
#[derive(Debug, Clone, Serialize)]
struct UpdateResult {
    updated: usize,
    errors: Vec<String>,
}

/// Результат операции удаления
#[derive(Debug, Clone, Serialize)]
struct RemoveResult {
    removed: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<String>,
}

// ---------------------------------------------------------------------------
// Глобальный кэш
// ---------------------------------------------------------------------------

/// Данные кэша: карточки + инкрементальный счётчик повторений по датам + параметры пересчёта
pub(crate) struct CacheData {
    pub cards: HashMap<String, CachedCard>,
    pub count_by_date: HashMap<String, u32>,
    pub params: Option<crate::types::FsrsCacheParams>,
}

/// Возвращает ссылку на глобальный кэш (инициализируется при первом вызове)
pub(crate) fn global_cache() -> &'static Mutex<CacheData> {
    static CACHE: OnceLock<Mutex<CacheData>> = OnceLock::new();
    CACHE.get_or_init(|| {
        Mutex::new(CacheData {
            cards: HashMap::new(),
            count_by_date: HashMap::new(),
            params: None,
        })
    })
}

// ---------------------------------------------------------------------------
// WASM-функции
// ---------------------------------------------------------------------------

/// Инициализирует кэш (очищает, если уже существует).
pub fn init_cache() {
    let mut cache = global_cache().lock().unwrap();
    cache.cards.clear();
    cache.count_by_date.clear();
    cache.params = None;
}

/// Полностью очищает кэш.
pub fn clear_cache() {
    let mut cache = global_cache().lock().unwrap();
    cache.cards.clear();
    cache.count_by_date.clear();
    cache.params = None;
}

/// Устанавливает параметры FSRS для пересчёта состояния в кэше.
pub fn set_cache_params(params_json: &str) -> String {
    let mut cache = global_cache().lock().unwrap();
    match serde_json::from_str::<crate::types::FsrsCacheParams>(params_json) {
        Ok(params) => {
            cache.params = Some(params);
            serde_json::to_string(&serde_json::json!({"ok": true}))
                .unwrap_or_else(|_| r#"{"ok":true}"#.to_string())
        }
        Err(e) => serde_json::to_string(&serde_json::json!({
            "ok": false,
            "error": format!("Ошибка парсинга параметров: {}", e)
        }))
        .unwrap_or_else(|_| r#"{"ok":false,"error":"serialization error"}"#.to_string()),
    }
}

/// Пакетное добавление или обновление карточек в кэше (JSON).
pub fn add_or_update_cards(cards_json_array: &str) -> String {
    add_or_update_cards_inner(cards_json_array)
}

/// Принимает JS-массив объектов напрямую.
pub fn add_or_update_cards_js(cards: JsValue) -> String {
    add_or_update_cards_inner_js(cards)
}

fn add_or_update_cards_inner(cards_json_array: &str) -> String {
    let cache = global_cache();

    let items: Vec<CardInputItem> = match serde_json::from_str(cards_json_array) {
        Ok(items) => items,
        Err(e) => {
            return serde_json::to_string(&serde_json::json!({
                "updated": 0,
                "errors": [format!("Ошибка парсинга входного массива: {}", e)]
            }))
            .unwrap_or_else(|_| r#"{"updated":0,"errors":["serialization error"]}"#.to_string());
        }
    };

    let mut updated = 0usize;
    let mut errors: Vec<String> = Vec::new();

    {
        let mut cache = cache.lock().unwrap();

        for item in &items {
            let mut card: CardData = match serde_json::from_str(&item.card_json) {
                Ok(c) => c,
                Err(e) => {
                    errors.push(format!(
                        "Ошибка парсинга card_json для '{}': {}",
                        item.file_path, e
                    ));
                    continue;
                }
            };
            card.file_path = Some(item.file_path.clone());

            let state: ComputedState = match serde_json::from_str(&item.state_json) {
                Ok(s) => s,
                Err(e) => {
                    errors.push(format!(
                        "Ошибка парсинга state_json для '{}': {}",
                        item.file_path, e
                    ));
                    continue;
                }
            };

            {
                let old_dates: Vec<String> = match cache.cards.get(&item.file_path) {
                    Some(old) => old
                        .card
                        .reviews
                        .iter()
                        .map(|s| s.date.chars().take(10).collect())
                        .collect(),
                    None => Vec::new(),
                };
                for date_str in old_dates {
                    let entry = cache.count_by_date.entry(date_str).or_default();
                    *entry = entry.saturating_sub(1);
                }
            }

            for session in &card.reviews {
                let date_str: String = session.date.chars().take(10).collect();
                *cache.count_by_date.entry(date_str).or_default() += 1;
            }

            cache.cards.insert(
                item.file_path.clone(),
                CachedCard {
                    card,
                    state,
                    last_recalc_at: chrono::Utc::now(),
                },
            );
            updated += 1;
        }
    }

    let result = UpdateResult { updated, errors };
    serde_json::to_string(&result)
        .unwrap_or_else(|_| r#"{"updated":0,"errors":["serialization error"]}"#.to_string())
}

fn add_or_update_cards_inner_js(cards: JsValue) -> String {
    let arr = js_sys::Array::from(&cards);
    let cache = global_cache();
    let mut updated = 0usize;
    let mut errors: Vec<String> = Vec::new();

    {
        let mut cache = cache.lock().unwrap();
        for item in arr.iter() {
            let file_path = js_sys::Reflect::get(&item, &JsValue::from_str("filePath"))
                .unwrap_or_default()
                .as_string()
                .unwrap_or_default();

            if file_path.is_empty() {
                continue;
            }

            let card_js =
                js_sys::Reflect::get(&item, &JsValue::from_str("card")).unwrap_or_default();
            let state_js =
                js_sys::Reflect::get(&item, &JsValue::from_str("state")).unwrap_or_default();

            let card_json = js_sys::JSON::stringify(&card_js)
                .map(|s| s.as_string().unwrap_or_default())
                .unwrap_or_default();
            let state_json = js_sys::JSON::stringify(&state_js)
                .map(|s| s.as_string().unwrap_or_default())
                .unwrap_or_default();

            let mut card: CardData = match serde_json::from_str(&card_json) {
                Ok(c) => c,
                Err(e) => {
                    errors.push(format!("Карточка '{}': {}", file_path, e));
                    continue;
                }
            };
            card.file_path = Some(file_path.clone());

            let state: ComputedState = match serde_json::from_str(&state_json) {
                Ok(s) => s,
                Err(e) => {
                    errors.push(format!("Состояние '{}': {}", file_path, e));
                    continue;
                }
            };

            {
                let old_dates: Vec<String> = match cache.cards.get(&file_path) {
                    Some(old) => old
                        .card
                        .reviews
                        .iter()
                        .map(|s| s.date.chars().take(10).collect())
                        .collect(),
                    None => Vec::new(),
                };
                for date_str in old_dates {
                    let entry = cache.count_by_date.entry(date_str).or_default();
                    *entry = entry.saturating_sub(1);
                }
            }

            for session in &card.reviews {
                let date_str: String = session.date.chars().take(10).collect();
                *cache.count_by_date.entry(date_str).or_default() += 1;
            }

            cache.cards.insert(
                file_path,
                CachedCard {
                    card,
                    state,
                    last_recalc_at: chrono::Utc::now(),
                },
            );
            updated += 1;
        }
    }

    let result = UpdateResult { updated, errors };
    serde_json::to_string(&result).unwrap_or_default()
}

/// Удаляет карточку из кэша по пути файла.
pub fn remove_card(file_path: &str) -> String {
    let cache = global_cache();
    let mut cache = cache.lock().unwrap();

    if let Some(old) = cache.cards.remove(file_path) {
        for session in &old.card.reviews {
            let date_str: String = session.date.chars().take(10).collect();
            let entry = cache.count_by_date.entry(date_str).or_default();
            *entry = entry.saturating_sub(1);
        }
        let result = RemoveResult {
            removed: true,
            reason: None,
        };
        serde_json::to_string(&result)
            .unwrap_or_else(|_| r#"{"removed":false,"reason":"serialization error"}"#.to_string())
    } else {
        let result = RemoveResult {
            removed: false,
            reason: Some("not_found".to_string()),
        };
        serde_json::to_string(&result)
            .unwrap_or_else(|_| r#"{"removed":false,"reason":"serialization error"}"#.to_string())
    }
}

/// Возвращает все карточки из кэша в формате JSON (для отладки).
pub fn get_all_cards() -> String {
    let cache = global_cache();
    let cache = cache.lock().unwrap();

    let entries: Vec<serde_json::Value> = cache
        .cards
        .iter()
        .map(|(file_path, cached)| {
            serde_json::json!({
                "filePath": file_path,
                "card": cached.card,
                "state": cached.state,
            })
        })
        .collect();

    serde_json::to_string(&entries).unwrap_or_else(|_| "[]".to_string())
}

/// Возвращает количество карточек в кэше.
pub fn get_cache_size() -> usize {
    let cache = global_cache();
    let cache = cache.lock().unwrap();
    cache.cards.len()
}
