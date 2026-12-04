import type { MdHeading } from "./ast.ts"
import { TOC_DEFAULTS } from "./options.ts"

export interface TocLink {
  id: string
  text: string
  depth: number
  children: TocLink[]
}

/** Nests the headings whose depth is in `[from, to]` under the nearest shallower kept heading. */
export function toc(headings: MdHeading[], options: { depth?: [number, number] } = {}): TocLink[] {
  const [from, to] = options.depth ?? TOC_DEFAULTS.depth
  const links: TocLink[] = []
  const open: TocLink[] = []
  for (const { depth, id, text } of headings) {
    if (depth < from || depth > to) continue
    const link: TocLink = { id, text, depth, children: [] }
    while (open.length > 0 && open.at(-1)!.depth >= depth) open.pop()
    ;(open.at(-1)?.children ?? links).push(link)
    open.push(link)
  }
  return links
}
