//! Модуль для оценки WHERE-условий в SQL-подобном синтаксисе
//! Поддерживает операторы сравнения и логические операторы AND/OR
//! Поддерживает числовые поля (reps, stability, ...) и строковые (due, state, file, file.path)

use crate::table_processing::filtering::calculator::CardWithComputedFields;
use crate::table_processing::parsing::{ComparisonOp, Expression, LogicalOp, Value};
use log;

/// Поля, сравнивающиеся как строки
const STRING_FIELDS: &[&str] = &["due", "state", "file", "file.path"];

/// Ошибка оценки выражения
#[derive(Debug, Clone, PartialEq)]
pub enum EvaluationError {
    /// Неизвестное поле
    UnknownField(String),
    /// Отсутствующее значение поля в карточке
    MissingField(String),
}

impl std::fmt::Display for EvaluationError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            EvaluationError::UnknownField(field) => write!(f, "Неизвестное поле: {}", field),
            EvaluationError::MissingField(field) => write!(f, "Отсутствует поле: {}", field),
        }
    }
}

impl std::error::Error for EvaluationError {}

/// Оценивает выражение WHERE для заданной карточки
pub fn evaluate_condition(
    condition: &Expression,
    card: &CardWithComputedFields,
) -> Result<bool, EvaluationError> {
    log::debug!("evaluate_condition called: {:?}", condition);

    let result = match condition {
        Expression::Comparison {
            field,
            operator,
            value,
        } => evaluate_comparison(field, *operator, value, card),
        Expression::Logical {
            left,
            operator,
            right,
        } => {
            let left_result = evaluate_condition(left, card)?;
            let right_result = evaluate_condition(right, card)?;

            match operator {
                LogicalOp::And => Ok(left_result && right_result),
                LogicalOp::Or => Ok(left_result || right_result),
            }
        }
        Expression::FunctionCall { function, args } => evaluate_function_call(function, args, card),
        Expression::Not(expr) => {
            let inner = evaluate_condition(expr, card)?;
            Ok(!inner)
        }
    };

    match &result {
        Ok(value) => log::debug!("evaluate_condition result: {}", value),
        Err(err) => log::warn!("evaluate_condition error: {}", err),
    }

    result
}

/// Оценивает вызов функции в WHERE (сейчас только contains)
fn evaluate_function_call(
    function: &str,
    args: &[crate::table_processing::parsing::Value],
    card: &CardWithComputedFields,
) -> Result<bool, EvaluationError> {
    match function {
        "contains" => evaluate_contains(args, card),
        _ => Err(EvaluationError::UnknownField(format!(
            "Неизвестная функция: {}",
            function
        ))),
    }
}

/// contains(file.tags, "тег") — проверяет вхождение тега в массив
fn evaluate_contains(
    args: &[crate::table_processing::parsing::Value],
    card: &CardWithComputedFields,
) -> Result<bool, EvaluationError> {
    if args.len() != 2 {
        return Err(EvaluationError::UnknownField(format!(
            "contains() ожидает 2 аргумента, получено {}",
            args.len()
        )));
    }

    let field_ref = match &args[0] {
        crate::table_processing::parsing::Value::String(s) => s.as_str(),
        _ => return Ok(false),
    };

    let query = match &args[1] {
        crate::table_processing::parsing::Value::String(s) => s.as_str(),
        _ => return Ok(false),
    };

    if field_ref != "file.tags" {
        return Err(EvaluationError::UnknownField(format!(
            "Неизвестное поле для contains(): {}. Доступно только file.tags",
            field_ref
        )));
    }

    let tags = match &card.tags {
        Some(t) => t,
        None => return Ok(false),
    };

    let query_lower = query.to_lowercase();
    let query_normalized = query_lower.strip_prefix('#').unwrap_or(&query_lower);
    let query_prefix = format!("{}/", query_normalized);
    let found = tags.iter().any(|t| {
        let t_lower = t.to_lowercase();
        let t_normalized = t_lower.strip_prefix('#').unwrap_or(&t_lower);
        t_normalized == query_normalized || t_normalized.starts_with(&query_prefix)
    });
    Ok(found)
}

/// Оценивает сравнение для одного поля (числового или строкового)
fn evaluate_comparison(
    field: &str,
    operator: ComparisonOp,
    value: &Value,
    card: &CardWithComputedFields,
) -> Result<bool, EvaluationError> {
    log::debug!(
        "evaluate_comparison: field={}, operator={:?}",
        field,
        operator
    );

    if STRING_FIELDS.contains(&field) {
        return evaluate_string_comparison(field, operator, value, card);
    }

    evaluate_numeric_comparison(field, operator, value, card)
}

/// Строковое сравнение (due, state, file)
fn evaluate_string_comparison(
    field: &str,
    operator: ComparisonOp,
    value: &Value,
    card: &CardWithComputedFields,
) -> Result<bool, EvaluationError> {
    let field_value = get_string_field_value(field, card)?;

    let target_value = match value {
        Value::String(s) => s.clone(),
        Value::Number(n) => {
            log::warn!(
                "Строковое поле {} сравнивается с числом {}, возвращаем false",
                field,
                n
            );
            return Ok(false);
        }
    };

    log::debug!(
        "string compare: field={}, value={:?}, target={:?}",
        field,
        field_value,
        target_value
    );

    // Regex-операторы (~ и !~)
    if operator == ComparisonOp::Regex || operator == ComparisonOp::NotRegex {
        let re = regex_lite::Regex::new(&target_value).map_err(|e| {
            log::warn!("Некорректный regex '{}': {}", target_value, e);
            EvaluationError::MissingField(format!("regex: {}", e))
        })?;
        let matches = re.is_match(&field_value);
        return Ok(if operator == ComparisonOp::Regex {
            matches
        } else {
            !matches
        });
    }

    // Для state — регистронезависимое сравнение (New/new, Review/review и т.д.)
    let result = if field == "state" {
        match operator {
            ComparisonOp::Equal => field_value.eq_ignore_ascii_case(&target_value),
            ComparisonOp::NotEqual => !field_value.eq_ignore_ascii_case(&target_value),
            _ => {
                let a = field_value.to_lowercase();
                let b = target_value.to_lowercase();
                match operator {
                    ComparisonOp::Greater => a > b,
                    ComparisonOp::Less => a < b,
                    ComparisonOp::GreaterOrEqual => a >= b,
                    ComparisonOp::LessOrEqual => a <= b,
                    _ => unreachable!(),
                }
            }
        }
    } else {
        match operator {
            ComparisonOp::Greater => field_value > target_value,
            ComparisonOp::Less => field_value < target_value,
            ComparisonOp::GreaterOrEqual => field_value >= target_value,
            ComparisonOp::LessOrEqual => field_value <= target_value,
            ComparisonOp::Equal => field_value == target_value,
            ComparisonOp::NotEqual => field_value != target_value,
            ComparisonOp::Regex | ComparisonOp::NotRegex => unreachable!(),
        }
    };

    Ok(result)
}

/// Числовое сравнение (reps, stability, и т.д.)
fn evaluate_numeric_comparison(
    field: &str,
    operator: ComparisonOp,
    value: &Value,
    card: &CardWithComputedFields,
) -> Result<bool, EvaluationError> {
    let target_value = match value {
        Value::Number(n) => *n,
        Value::String(_) => {
            log::warn!(
                "Числовое поле {} сравнивается со строкой, возвращаем false",
                field
            );
            return Ok(false);
        }
    };

    let field_value = get_field_value(field, card)?;

    log::debug!(
        "numeric compare: field={}, value={}, target={}",
        field,
        field_value,
        target_value
    );

    let result = match operator {
        ComparisonOp::Greater => field_value > target_value,
        ComparisonOp::Less => field_value < target_value,
        ComparisonOp::GreaterOrEqual => field_value >= target_value,
        ComparisonOp::LessOrEqual => field_value <= target_value,
        ComparisonOp::Equal => (field_value - target_value).abs() < f64::EPSILON,
        ComparisonOp::NotEqual => (field_value - target_value).abs() >= f64::EPSILON,
        ComparisonOp::Regex | ComparisonOp::NotRegex => {
            log::warn!("Regex-оператор не применим к числовому полю {}", field);
            return Ok(false);
        }
    };

    Ok(result)
}

/// Получает числовое значение поля из карточки
fn get_field_value(field: &str, card: &CardWithComputedFields) -> Result<f64, EvaluationError> {
    match field {
        "reps" => card
            .reps
            .ok_or_else(|| EvaluationError::MissingField("reps".to_string()))
            .map(|r| r as f64),
        "stability" => card
            .stability
            .ok_or_else(|| EvaluationError::MissingField("stability".to_string())),
        "difficulty" => card
            .difficulty
            .ok_or_else(|| EvaluationError::MissingField("difficulty".to_string())),
        "retrievability" => card
            .retrievability
            .ok_or_else(|| EvaluationError::MissingField("retrievability".to_string())),
        "elapsed" => card
            .elapsed
            .ok_or_else(|| EvaluationError::MissingField("elapsed".to_string())),
        "scheduled" => card
            .scheduled
            .ok_or_else(|| EvaluationError::MissingField("scheduled".to_string())),
        "retired" => card
            .retired
            .map(|r| if r { 1.0 } else { 0.0 })
            .ok_or_else(|| EvaluationError::MissingField("retired".to_string())),
        _ => Err(EvaluationError::UnknownField(field.to_string())),
    }
}

/// Получает строковое значение поля из карточки
fn get_string_field_value(
    field: &str,
    card: &CardWithComputedFields,
) -> Result<String, EvaluationError> {
    match field {
        "due" => card
            .due
            .clone()
            .ok_or_else(|| EvaluationError::MissingField("due".to_string())),
        "state" => card
            .state
            .clone()
            .ok_or_else(|| EvaluationError::MissingField("state".to_string())),
        "file" => card
            .file
            .clone()
            .ok_or_else(|| EvaluationError::MissingField("file".to_string())),
        "file.path" => card
            .path
            .clone()
            .ok_or_else(|| EvaluationError::MissingField("file.path".to_string())),
        _ => Err(EvaluationError::UnknownField(field.to_string())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::table_processing::parsing::{ComparisonOp, Expression, Value};

    fn create_test_card() -> CardWithComputedFields {
        CardWithComputedFields {
            file: Some("test.md".to_string()),
            path: Some("folder/test.md".to_string()),
            reps: Some(5),
            stability: Some(0.7),
            difficulty: Some(0.3),
            retrievability: Some(0.4),
            retired: None,
            due: Some("2024-01-01".to_string()),
            state: Some("Review".to_string()),
            elapsed: Some(10.5),
            scheduled: Some(30.2),
            additional_fields: std::collections::HashMap::new(),
            tags: None,
        }
    }

    #[test]
    fn test_evaluate_comparison_less() {
        let card = create_test_card();
        let expr = Expression::comparison("reps", ComparisonOp::Less, Value::Number(10.0));
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_evaluate_comparison_equal() {
        let card = create_test_card();
        let expr = Expression::comparison("stability", ComparisonOp::Equal, Value::Number(0.7));
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_evaluate_comparison_not_equal() {
        let card = create_test_card();
        let expr = Expression::comparison("difficulty", ComparisonOp::NotEqual, Value::Number(0.5));
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_evaluate_logical_and() {
        let card = create_test_card();
        let expr = Expression::and(
            Expression::comparison("retrievability", ComparisonOp::Greater, Value::Number(0.0)),
            Expression::comparison("reps", ComparisonOp::Less, Value::Number(10.0)),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_evaluate_logical_or() {
        let card = create_test_card();
        let expr = Expression::or(
            Expression::comparison("stability", ComparisonOp::Greater, Value::Number(1.0)),
            Expression::comparison("retrievability", ComparisonOp::Less, Value::Number(0.5)),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_evaluate_complex_expression() {
        let card = create_test_card();
        let expr = Expression::and(
            Expression::comparison("reps", ComparisonOp::Greater, Value::Number(0.0)),
            Expression::or(
                Expression::comparison("retrievability", ComparisonOp::Less, Value::Number(0.3)),
                Expression::comparison("stability", ComparisonOp::Greater, Value::Number(0.5)),
            ),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_evaluate_unknown_field() {
        let card = create_test_card();
        let expr =
            Expression::comparison("unknown_field", ComparisonOp::Greater, Value::Number(0.0));
        assert!(matches!(
            evaluate_condition(&expr, &card),
            Err(EvaluationError::UnknownField(_))
        ));
    }

    // Тесты строковых сравнений

    #[test]
    fn test_string_comparison_due_less() {
        let card = create_test_card();
        // due = "2024-01-01", сравниваем с "2024-06-01" — карточка должна быть раньше
        let expr = Expression::comparison(
            "due",
            ComparisonOp::Less,
            Value::String("2024-06-01".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_due_greater() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "due",
            ComparisonOp::Greater,
            Value::String("2023-01-01".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_state_equal() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "state",
            ComparisonOp::Equal,
            Value::String("review".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_state_not_equal() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "state",
            ComparisonOp::NotEqual,
            Value::String("learning".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_file_equal() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "file",
            ComparisonOp::Equal,
            Value::String("test.md".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_file_not_equal_false() {
        let card = create_test_card();
        // file = "test.md", != "test.md" ложно
        let expr = Expression::comparison(
            "file",
            ComparisonOp::NotEqual,
            Value::String("test.md".to_string()),
        );
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_due_greater_or_equal() {
        let card = create_test_card();
        // due = "2024-01-01" >= "2024-01-01" истинно
        let expr = Expression::comparison(
            "due",
            ComparisonOp::GreaterOrEqual,
            Value::String("2024-01-01".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_due_less_or_equal() {
        let card = create_test_card();
        // due = "2024-01-01" <= "2023-12-31" ложно
        let expr = Expression::comparison(
            "due",
            ComparisonOp::LessOrEqual,
            Value::String("2023-12-31".to_string()),
        );
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_comparison_state_less() {
        let card = create_test_card();
        // state = "review" < "reviewing" истинно (лексикографически)
        let expr = Expression::comparison(
            "state",
            ComparisonOp::Less,
            Value::String("reviewing".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_mixed_string_and_numeric_and() {
        let card = create_test_card();
        // state = "review" AND reps > 3
        let expr = Expression::and(
            Expression::comparison(
                "state",
                ComparisonOp::Equal,
                Value::String("review".to_string()),
            ),
            Expression::comparison("reps", ComparisonOp::Greater, Value::Number(3.0)),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_mixed_string_and_numeric_and_false() {
        let card = create_test_card();
        // state = "review" AND reps > 10 (reps=5, не > 10)
        let expr = Expression::and(
            Expression::comparison(
                "state",
                ComparisonOp::Equal,
                Value::String("review".to_string()),
            ),
            Expression::comparison("reps", ComparisonOp::Greater, Value::Number(10.0)),
        );
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_string_field_with_numeric_value_returns_false() {
        let card = create_test_card();
        // Строковое поле state с числовым значением — должно вернуть false
        let expr = Expression::comparison("state", ComparisonOp::Equal, Value::Number(5.0));
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_numeric_field_with_string_value_returns_false() {
        let card = create_test_card();
        // Числовое поле reps со строковым значением — должно вернуть false
        let expr = Expression::comparison(
            "reps",
            ComparisonOp::Equal,
            Value::String("hello".to_string()),
        );
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_file_tilde_matches() {
        let mut card = create_test_card();
        card.file = Some("алгебра.md".to_string());
        let expr = Expression::comparison(
            "file",
            ComparisonOp::Regex,
            Value::String("алге".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_file_tilde_no_match() {
        let mut card = create_test_card();
        card.file = Some("геометрия.md".to_string());
        let expr = Expression::comparison(
            "file",
            ComparisonOp::Regex,
            Value::String("алге".to_string()),
        );
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_file_not_tilde() {
        let mut card = create_test_card();
        card.file = Some("геометрия.md".to_string());
        let expr = Expression::comparison(
            "file",
            ComparisonOp::NotRegex,
            Value::String("алге".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_path_folder_prefix() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "file.path",
            ComparisonOp::Regex,
            Value::String("^folder/".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_path_folder_prefix_no_match() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "file.path",
            ComparisonOp::Regex,
            Value::String("^other/".to_string()),
        );
        assert!(!evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_due_anchor() {
        let card = create_test_card();
        let expr = Expression::comparison(
            "due",
            ComparisonOp::Regex,
            Value::String("^2024".to_string()),
        );
        assert!(evaluate_condition(&expr, &card).unwrap());
    }

    #[test]
    fn test_regex_invalid_pattern_returns_error() {
        let card = create_test_card();
        let expr =
            Expression::comparison("file", ComparisonOp::Regex, Value::String("[".to_string()));
        assert!(evaluate_condition(&expr, &card).is_err());
    }

    #[test]
    fn test_retired_equals_zero_filters_active() {
        // create_test_card имеет retired: None → MissingField → ошибка
        // Используем карточку с явным retired: Some(false)
        let active = CardWithComputedFields {
            retired: Some(false),
            ..create_test_card()
        };
        let expr = Expression::comparison("retired", ComparisonOp::Equal, Value::Number(0.0));
        assert!(evaluate_condition(&expr, &active).unwrap());
    }

    #[test]
    fn test_retired_equals_one_matches_retired() {
        let retired = CardWithComputedFields {
            retired: Some(true),
            ..create_test_card()
        };
        let expr = Expression::comparison("retired", ComparisonOp::Equal, Value::Number(1.0));
        assert!(evaluate_condition(&expr, &retired).unwrap());
    }
}
