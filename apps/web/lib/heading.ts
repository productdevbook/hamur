import { escapeHtml } from "./html.ts"
import { publishedId } from "./heading-id.ts"

export const heading =
  (tag: string) =>
  ({ id, children = "" }: { id?: string; children?: string }): string =>
    `<${tag}${id === undefined ? "" : ` id="${escapeHtml(publishedId(id))}"`}>${children}</${tag}>`
