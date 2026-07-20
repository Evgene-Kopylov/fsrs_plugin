// Чистые функции для извлечения тегов

/**
 * Собирает теги из metadataCache.tags и frontmatter.tags.
 * Не зависит от Obsidian API — тестируема.
 */
export function collectTags(
    fileCacheTags: Array<{ tag: string }> | null | undefined,
    frontmatterTags: unknown,
): string[] {
    const items: string[] = [];
    if (fileCacheTags) {
        for (const t of fileCacheTags) items.push(t.tag.toLowerCase());
    }
    if (frontmatterTags) {
        const raw: string[] = Array.isArray(frontmatterTags)
            ? frontmatterTags.filter((v): v is string => typeof v === 'string')
            : typeof frontmatterTags === 'string' ? [frontmatterTags] : [];
        for (const s of raw) {
            const tag = s.trim().toLowerCase();
            items.push(tag.startsWith('#') ? tag : '#' + tag);
        }
    }
    return items.filter(v => v.length > 1);
}
