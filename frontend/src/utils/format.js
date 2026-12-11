export function formatDate(value, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, withTime
    ? { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatBytes(bytes = 0) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInitials(name = "User") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("");
}

export function normalizeSources(sources = []) {
  return sources.map((source, index) => ({
    sourceNumber: source.sourceNumber ?? index + 1,
    documentId: source.documentId,
    chunkId: source.chunkId,
    documentName: source.documentName || source.fileName || "Document",
    pageNumber: source.pageNumber ?? null,
    snippet: source.snippet || "",
    score: source.score ?? null,
  }));
}
