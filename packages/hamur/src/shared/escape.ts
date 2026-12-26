const HTML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

export function escapeHtml(value: string): string {
  if (value.search(/[&<>"']/) === -1) return value
  return value.replace(/[&<>"']/g, (char) => HTML[char]!)
}

/** Serializes a value for a `<script type="application/json">` body: nothing in the output can close the tag or break a JS parser. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
}

/** `<!--` becomes `\u003C!--`, which reads the same inside JS and JSON strings, so a script body cannot enter the parser's double-escaped state. */
export function escapeInlineScript(source: string): string {
  return source.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "\\u003C!--")
}

export function escapeInlineStyle(source: string): string {
  return source.replace(/<\/(style)/gi, "<\\/$1")
}

export function escapeInlineNoscript(source: string): string {
  return source.replace(/<\/(noscript)/gi, "&lt;/$1")
}
