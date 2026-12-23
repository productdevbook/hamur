/**
 * Marks ranges of text with the CSS Custom Highlight API, which changes no DOM. The page has one
 * highlight per name, shared by everything that marks with that name.
 */

interface HighlightLike {
  priority: number
  readonly size: number
  add(range: AbstractRange): unknown
  delete(range: AbstractRange): boolean
}

interface RegistryLike {
  get(name: string): HighlightLike | undefined
  set(name: string, highlight: HighlightLike): unknown
  delete(name: string): boolean
}

interface HighlightWindow {
  readonly CSS?: { readonly highlights?: RegistryLike | undefined } | undefined
  readonly Highlight?: (new () => HighlightLike) | undefined
}

interface Shared {
  readonly highlight: HighlightLike
  /** How many owners mark with it. */
  count: number
  /** Whether the app registered it, which then keeps it. */
  readonly isForeign: boolean
}

const users = new WeakMap<RegistryLike, Map<string, Shared>>()

export interface TextHighlight {
  /** Marks these ranges and no other of this owner. */
  set(ranges: Iterable<AbstractRange>): void
  /** Takes this owner's marks away; the last mark takes the highlight with it. */
  dispose(): void
}

const NOTHING: TextHighlight = { set() {}, dispose() {} }

/**
 * An owner of marks under `name`, styled with `::highlight(name)`. The highlight with the higher
 * `priority` is painted over another. In a browser without the API it marks nothing.
 */
export function createTextHighlight(win: Window, name: string, priority = 0): TextHighlight {
  const { CSS: css, Highlight } = win as unknown as HighlightWindow
  const registry = css?.highlights
  if (!registry || !Highlight) return NOTHING
  let names = users.get(registry)
  if (!names) users.set(registry, (names = new Map()))
  let shared = names.get(name)
  const registered = registry.get(name)
  if (!shared || registered !== shared.highlight) {
    const highlight = registered ?? new Highlight()
    if (!registered) {
      highlight.priority = priority
      registry.set(name, highlight)
    }
    shared = { highlight, count: 0, isForeign: registered !== undefined }
    names.set(name, shared)
  }
  shared.count += 1
  const owned = shared
  let marked = new Set<AbstractRange>()
  let isDisposed = false
  return {
    set(ranges) {
      if (isDisposed) return
      const next = new Set(ranges)
      for (const range of marked) if (!next.has(range)) owned.highlight.delete(range)
      for (const range of next) if (!marked.has(range)) owned.highlight.add(range)
      marked = next
    },
    dispose() {
      if (isDisposed) return
      isDisposed = true
      for (const range of marked) owned.highlight.delete(range)
      marked = new Set()
      owned.count -= 1
      if (owned.count > 0) return
      if (names.get(name) === owned) names.delete(name)
      // The app may have marked with it too.
      const isOurs = !owned.isForeign && registry.get(name) === owned.highlight
      if (isOurs && owned.highlight.size === 0) registry.delete(name)
    },
  }
}
