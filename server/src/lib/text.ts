export const MAX_TEXT = 2000;

/** The trimmed string, or null when the value isn't a non-empty string. */
export function cleanText(value: unknown, maxLength = MAX_TEXT): string | null {
  if (typeof value !== "string") return null;
  // Postgres can't store NUL, and text copied from PDFs sometimes hides one.
  const text = value.replaceAll("\u0000", "").trim();
  return text === "" || text.length > maxLength ? null : text;
}
