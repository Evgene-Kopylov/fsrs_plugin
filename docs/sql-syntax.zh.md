# SQL 语法参考

## 示例

### 按状态过滤

```sql
SELECT file, due, retrievability
WHERE state = "review"
ORDER BY retrievability ASC
LIMIT 20
```

### 排除学习中的卡片

```sql
SELECT file, stability, difficulty
WHERE state != "learning"
```

### 指定日期之前的卡片

```sql
SELECT file, due, reps
WHERE due < "2025-06-01"
```

### 日期范围

```sql
SELECT file, due
WHERE due >= "2025-01-01" AND due <= "2025-06-01"
ORDER BY due ASC
```

### 按文件名搜索

```sql
SELECT file, reps, state
WHERE file = "integrals"
```

### 文件夹中的卡片

```sql
SELECT file, due, retrievability
WHERE file.path ~ "^math/"
ORDER BY due ASC
LIMIT 20
```

## 标签搜索

标签从 frontmatter (`tags: [...]`) 和内联标签 (`#tag`) 中收集。搜索不区分大小写，前缀匹配 — `"#sleep"` 匹配 `#sleep` 和 `#sleep/dreams`。

### 包含标签的卡片

```sql
SELECT file, due, retrievability
WHERE contains(file.tags, "#sleep")
ORDER BY due ASC
LIMIT 20
```

### 排除带标签的卡片

```sql
SELECT file, reps, state
WHERE !contains(file.tags, "#archive")
```

### 与数值条件组合

```sql
SELECT file, stability, retrievability
WHERE contains(file.tags, "#important") AND retrievability < 0.6
ORDER BY retrievability ASC
```

## 可用的数值字段

- `difficulty` (D)
- `stability` (S)
- `retrievability` (R)
- `reps`
- `elapsed`
- `scheduled`

## 可用的字符串字段

- `state` — 状态 (`"new"`, `"learning"`, `"review"`, `"relearning"`)
- `due` — 下次复习日期 (格式 `YYYY-MM-DD_HH:MM`)
- `file` — 不含文件夹和扩展名的文件名
- `file.path` — 从仓库根目录开始的完整路径 (例如 `math/integrals.md`)

## 比较运算符

`=` `!=` `<` `>` `<=` `>=` — 适用于数字和字符串。

`~` 正则匹配, `!~` 正则不匹配 — 用于字符串字段，包括 `file.path`：`WHERE file.path ~ "^math/"`。

`contains(file.tags, "...")` — 标签搜索。`!contains(...)` — 反向。
