import { escapeHtml } from "../../../shared/html.ts"

/** `children` is HTML already; a prop is text someone typed. */
export default function Callout({ type, title = "", children = "" }: Record<string, unknown>): string {
  return `<aside class="callout-${escapeHtml(String(type))}"><strong>${escapeHtml(String(title))}</strong>${children}</aside>`
}
