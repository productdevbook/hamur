/**
 * Playground props for the example on the docs stage (07 · Hero and playground). The docs page sets
 * them before it mounts the example; everywhere else (the compare page, the server-rendering check)
 * every part gets none. The page shows the example with each `play('<Part>')` replaced by the props
 * the reader changed, so the code on the page is what the stage runs.
 *
 * A part's own handlers go in the mark (`{...play('Root', { onCheckedChange: setAccepted })}`), so
 * the page can log the event and still call them; the shown file writes them back as attributes
 * (`play-source.ts`). Vue needs no such form: it merges a listener of `v-bind` with an `@` one.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- the props of any part
export type PartProps = Record<string, any>

const NONE: PartProps = {}
let current: Record<string, PartProps> = {}

/** The props the playground gives a part, after the part's own (`own`), whose handlers still run. */
export const play = (part: string, own?: PartProps): PartProps => withOwn(current[part], own)

/** A part's playground props over its own ones; a handler both set calls the page's, then its own. */
export function withOwn(set: PartProps | undefined, own?: PartProps): PartProps {
  if (!own) return set ?? NONE
  if (!set) return own
  const out: PartProps = { ...own, ...set }
  for (const key of Object.keys(own)) {
    const mine = own[key]
    const theirs = set[key]
    if (typeof mine === 'function' && typeof theirs === 'function') {
      out[key] = (...args: unknown[]) => {
        theirs(...args)
        return mine(...args)
      }
    }
  }
  return out
}

/** Sets the props of every part for the next mount. */
export function setPlay(next: Record<string, PartProps>) {
  current = next
}
