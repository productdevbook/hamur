import type { ResolvedRoute } from "../adapter/types.ts"
import { hasSource, type ReadWait } from "../shared/page-reads.ts"
import type { EarlyTarget } from "./reads.ts"
import { readPlace } from "./read-place.ts"
import type { LayoutMap, LayoutSetting, LazyRoute, SlotLoad, TableMatch } from "./routes.ts"

/** A page the browser is about to render, as the route table has it before the page's code is there. */
export interface EarlyPage {
  match: TableMatch
  slots: readonly SlotLoad[]
  layouts: LayoutMap
  /** The name of the layout around the page; `undefined` for none, and where only the page's code tells. */
  layout: string | undefined
  /** The params and the query as the URL has them. */
  placeOf(match: TableMatch): Pick<ResolvedRoute, "params" | "search">
  /** The app has a search codec of its own. */
  codec: boolean
}

const waitsOf = (chain: LazyRoute[]): Set<ReadWait> => new Set(chain.flatMap(({ waits }) => waits ?? []))

/** Whether code of the pages of `chain` runs before their reads and may refuse the page or change who asks. */
const guarded = (waits: Set<ReadWait>): boolean => waits.has("middleware") || waits.has("validate")

/** The layout the route table names for `chain`, over `rule`, that of a route rule; `null` where only the page's code tells. */
export function layoutBefore(chain: LazyRoute[], rule: LayoutSetting | undefined): LayoutSetting | undefined | null {
  const set = chain.flatMap(({ known }) => (known?.layout === undefined ? [] : [known.layout]))
  return set.length ? set.at(-1)! : rule
}

/** Whether code of the pages of `chain` that may change who asks runs before their reads. */
export const isGuarded = (chain: LazyRoute[]): boolean => guarded(waitsOf(chain))

/** Where reads may be sent before the page's code is there: nowhere when its middleware or its `meta.validate` runs first. */
export function earlyTargets({ match, slots, layouts, layout, placeOf, codec }: EarlyPage): EarlyTarget[] {
  const targetOf = (part: TableMatch, waits: Set<ReadWait>, around?: string): EarlyTarget => ({
    chain: part.chain,
    layout: around,
    layouts,
    place: { ...readPlace(part, placeOf(part)), path: part.path },
    waits: (input) =>
      ((codec || waits.has("search")) && hasSource(input, "~s")) || (waits.has("params") && hasSource(input, "~p")),
  })
  const waits = waitsOf(match.chain)
  if (guarded(waits)) return []
  return [
    targetOf(match, waits, layout),
    ...slots.flatMap((slot) => {
      const own = waitsOf(slot.match.chain)
      return guarded(own) ? [] : [targetOf(slot.match, own)]
    }),
  ]
}
