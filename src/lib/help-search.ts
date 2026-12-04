function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function matchesHelpSearch(query: string, content: string): boolean {
  const terms = normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  const searchableContent = normalizeSearchText(content);
  return terms.every((term) => searchableContent.includes(term));
}
