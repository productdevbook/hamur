import { attribute } from "../../../lib/html.ts"

/** Each table in a box that scrolls sideways. */
export default function ProseTable({
  "aria-label": label = "Table",
  children = "",
}: {
  "aria-label"?: string
  children?: string
}): string {
  return `<div class="u-scroll" tabindex="0" role="region"${attribute("aria-label", label)}><table class="u-tbl">${children}</table></div>`
}
