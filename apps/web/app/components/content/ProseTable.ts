import { attribute } from "../../../lib/html.ts"

/** Each table in a box that scrolls sideways. */
export default function ProseTable({
  class: name,
  "aria-label": label = "Table",
  children = "",
}: {
  class?: string
  "aria-label"?: string
  children?: string
}): string {
  return `<div class="dt${name ? ` ${name}` : ""}" tabindex="0" role="region"${attribute("aria-label", label)}><table>${children}</table></div>`
}
