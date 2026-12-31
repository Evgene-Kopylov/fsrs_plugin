# SQL Syntax Reference

## Examples

### Filter by State

```sql
SELECT file, due, retrievability
WHERE state = "review"
ORDER BY retrievability ASC
LIMIT 20
```

### Exclude Learning Cards

```sql
SELECT file, stability, difficulty
WHERE state != "learning"
```

### Cards Before a Date

```sql
SELECT file, due, reps
WHERE due < "2025-06-01"
```

### Date Range

```sql
SELECT file, due
WHERE due >= "2025-01-01" AND due <= "2025-06-01"
ORDER BY due ASC
```

### Search by Filename

```sql
SELECT file, reps, state
WHERE file = "integrals"
```

### Cards from a Folder

```sql
SELECT file, due, retrievability
WHERE file.path ~ "^math/"
ORDER BY due ASC
LIMIT 20
```

### Mixed Conditions: String + Number

```sql
SELECT file, stability, retrievability
WHERE state = "review" AND retrievability < 0.5
ORDER BY retrievability ASC
LIMIT 10
```

### Two String Conditions with OR

```sql
SELECT file, due, state
WHERE state = "review" OR state = "relearning"
ORDER BY due ASC
```

## Tag Search

Tags are collected from frontmatter (`tags: [...]`) and inline tags (`#tag` in text).
Search is case-insensitive, prefix-based — `"#sleep"` matches both `#sleep` and `#sleep/dreams`.

### Cards with a Tag

```sql
SELECT file, due, retrievability
WHERE contains(file.tags, "#sleep")
ORDER BY due ASC
LIMIT 20
```

### Exclude Cards with a Tag

```sql
SELECT file, reps, state
WHERE !contains(file.tags, "#archive")
```

### Combined with Numeric Condition

```sql
SELECT file, stability, retrievability
WHERE contains(file.tags, "#important") AND retrievability < 0.6
ORDER BY retrievability ASC
```

## Available Numeric Fields

- `difficulty` (D) — alias: `d`
- `stability` (S) — alias: `s`
- `retrievability` (R) — alias: `r`
- `reps` — review count
- `elapsed` — days since last review
- `scheduled` — days until next review

## Available String Fields

- `state` — card state (`"new"`, `"learning"`, `"review"`, `"relearning"`)
- `due` — next review date (format `YYYY-MM-DD_HH:MM`)
- `file` — file name without folder and extension
- `file.path` — full file path from the vault root (e.g. `math/integrals.md`)

## Field Aliases

Single-letter abbreviations for the three main FSRS parameters:

| Alias | Full Name | Description |
|-------|-----------|-------------|
| `d` | `difficulty` | Difficulty |
| `s` | `stability` | Stability |
| `r` | `retrievability` | Retrievability |

Aliases work in SELECT, WHERE, ORDER BY and `date_format(...)`:

```sql
SELECT d as "D", s as "S", r as "R"
WHERE s > 3.0 AND d < 7.0
ORDER BY r ASC
```

## Comparison Operators

`=` `!=` `<` `>` `<=` `>=` — work for both numbers and strings (lexicographically).

`~` regex match, `!~` regex non-match — for string fields, including `file.path`: `WHERE file.path ~ "^math/"`.

`contains(file.tags, "...")` — tag search. `!contains(...)` — negated.
