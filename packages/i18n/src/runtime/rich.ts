import type { RichJoin, RichNode, RichParts } from "../types.ts"

/** The text of a rich message with its tags removed. */
export function richText(parts: RichParts): string {
  let text = ""
  for (const part of parts) text += typeof part === "string" ? part : richText(part.children)
  return text
}

/** Walks the parts of a rich message; a tag with a handler becomes `handler(chunks)`, one without becomes its chunks. */
export function renderRich<N>(parts: RichParts, handlers: object, join: RichJoin<N>): N {
  const out = parts.map((part: string | RichNode) => {
    if (typeof part === "string") return part
    const chunks = renderRich(part.children, handlers, join)
    const handler = Object.hasOwn(handlers, part.tag)
      ? (handlers as Record<string, ((chunks: N) => N) | undefined>)[part.tag]
      : undefined
    return { node: handler ? handler(chunks) : chunks }
  })
  return join(out)
}
