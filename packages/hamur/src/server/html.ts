import { escapeHtml } from "../shared/escape.ts"

const BRAND = Symbol.for("hamur.html")

/** Markup that is already HTML; `html` and `unsafeHTML` make it, and a handler that returns one answers `text/html`. */
export interface HtmlString {
  readonly [BRAND]: true
  readonly value: string
  toString(): string
}

function htmlString(value: string): HtmlString {
  return { [BRAND]: true, value, toString: () => value }
}

export function isHtmlString(value: unknown): value is HtmlString {
  return typeof value === "object" && value !== null && (value as { [BRAND]?: boolean })[BRAND] === true
}

function render(value: unknown): string {
  if (isHtmlString(value)) return value.value
  if (value === null || value === undefined || value === false) return ""
  if (Array.isArray(value)) return value.map(render).join("")
  return escapeHtml(String(value))
}

/** A template whose interpolations are escaped; arrays are joined, `null`, `undefined` and `false` render nothing, and an `html` or `unsafeHTML` value is not escaped again. */
export function html(strings: TemplateStringsArray, ...values: unknown[]): HtmlString {
  let out = strings[0]!
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1]!
  return htmlString(out)
}

/** Marks `text` as HTML that is already safe; nothing in it is escaped. */
export function unsafeHTML(text: string): HtmlString {
  return htmlString(text)
}
