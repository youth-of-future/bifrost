/** AP-07: defence in depth for catalogue links. Only absolute http(s) URLs become clickable; anything else
 * (javascript:, data:, relative paths, malformed text) is rendered as plain text by the caller. The catalogue
 * validator already restricts sources to http(s); this guards against a future data regression. */
export function safeHref(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}
