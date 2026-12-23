import { escapeHtml } from "./html.ts"
import { publishedId } from "./heading-id.ts"

/** A heading with the link to itself that shows on hover. */
export const heading =
  (tag: string) =>
  ({ id, children = "" }: { id?: string; children?: string }): string => {
    if (id === undefined) return `<${tag}>${children}</${tag}>`
    const anchor = escapeHtml(publishedId(id))
    const name = children.replace(/<[^>]+>/g, "").replaceAll('"', "&quot;")
    return `<${tag} id="${anchor}">${children} <a class="anc" href="#${anchor}" aria-label="Link to: ${name}">#</a></${tag}>`
  }
