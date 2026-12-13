import { NOINDEX } from "../shared/robots.ts"
import { addHeadRule } from "./head.ts"
import type { HeadTag } from "./head.ts"

const ROBOTS_NAME = /^(robots|googlebot)$/i
const LINK_ALTERNATE = /(^|\s)alternate(\s|$)/i

let screenNoindex = false

/** Whether the route rule of the screen says `noindex`; true when it changed, so the head needs `apply()`. */
export function setHeadNoindex(noindex: boolean): boolean {
  const changed = screenNoindex !== noindex
  screenNoindex = noindex
  return changed
}

/** On a noindex page a `link rel="alternate"` with `hreflang` and every `og:locale:alternate` go; the canonical, `og:locale`, `lang` and `dir` stay. */
addHeadRule((tags: HeadTag[], site, noindex) =>
  noindex ||
  screenNoindex ||
  site?.indexable === false ||
  tags.some((t) => ROBOTS_NAME.test(t.attrs.name as string) && NOINDEX.test(t.attrs.content as string))
    ? tags.filter(
        (t) =>
          !(LINK_ALTERNATE.test(t.attrs.rel as string) && t.attrs.hreflang) &&
          t.attrs.property !== "og:locale:alternate",
      )
    : tags,
)
