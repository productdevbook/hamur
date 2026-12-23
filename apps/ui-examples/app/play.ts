/**
 * The props the page gives an example's parts (`play('<Part>')`), one set per library. A docs page
 * sets them to hear the Root's events; Compare sets the Root's `open`, the Portal's container and a
 * mark on the Popup. Everywhere else every part gets none. The page and the islands of every library
 * share this module, so a change here reaches each library's `_play.ts`, which re-renders the
 * example in its own way.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- the props of any part
export type PartProps = Record<string, any>

export type Library = 'react' | 'vue' | 'svelte' | 'solid' | 'angular'

const NONE: PartProps = {}
const current: Partial<Record<Library, Record<string, PartProps>>> = {}
const listeners: Partial<Record<Library, Set<() => void>>> = {}

/** A part's play props over its own ones; a handler both set calls the page's, then its own. */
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

/**
 * The props `library`'s examples give `part`, after the part's own (`own`), whose handlers still run.
 * An example that repeats a part passes whether this one is the page's instead (`item === ITEMS[0]`).
 */
export const propsOf = (library: Library, part: string, own?: PartProps | boolean): PartProps =>
  own === false ? NONE : withOwn(current[library]?.[part], own === true ? undefined : own)

/** Sets the props of every part of `library`'s examples, and tells its examples. */
export function setPlay(library: Library, parts: Record<string, PartProps>): void {
  current[library] = parts
  for (const listener of listeners[library] ?? []) listener()
}

/** Calls `listener` after each `setPlay` of `library`; returns the call that stops it. */
export function onPlay(library: Library, listener: () => void): () => void {
  const set = (listeners[library] ??= new Set())
  set.add(listener)
  return () => set.delete(listener)
}
