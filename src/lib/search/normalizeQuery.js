export function normalizeQuery(query) {
  if (!query || typeof query !== "string") return "";
  return query
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[^\w\s]/g, "")
    .trim();
}

export function isQueryTooShort(query) {
  return !query || query.length < 2;
}

export function isQueryTooLong(query) {
  return query.length > 200;
}
