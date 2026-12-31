/** The trimmed string, or null when the value isn't a non-empty string. */
export function cleanText(value: unknown, maxLength = 2000): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text === "" || text.length > maxLength ? null : text;
}
