/** The island call a failure is reported under: the last one the islands runtime made on the element. */
export type IslandPhase = "hydrate" | "mount" | "update"

export interface IslandRun {
  /** Written back when the island fails: the element's children as the runtime first met it, or as they were just before the last update. */
  nodes: Node[]
  phase: IslandPhase
  unmount?: (el: Element) => void
  failed?: boolean
  /** The island failed and its report waits on a module still loading. */
  failing?: boolean
}

const islandRuns = new WeakMap<Element, IslandRun>()

export function islandRun(el: Element): IslandRun {
  let run = islandRuns.get(el)
  if (!run) islandRuns.set(el, (run = { nodes: [...el.childNodes], phase: "hydrate" }))
  return run
}

/**
 * Records the call the runtime is about to make, or is loading for; `unmount` is the `unmountIsland` of the entry that makes it.
 * The first record of an element takes the nodes it holds, and so does each update.
 */
export function noteIslandCall(el: Element, phase: IslandPhase, unmount?: (el: Element) => void): void {
  const run = islandRun(el)
  if (phase === "update") run.nodes = [...el.childNodes]
  run.phase = phase
  if (unmount) run.unmount = unmount
}

/** Marks the island of `el` failed before its report runs, so it is neither updated nor started again meanwhile. */
export function noteIslandFailing(el: Element): void {
  islandRun(el).failing = true
}

/** Forgets the island of `el`, as when the element is given another component. */
export function resetIslandRun(el: Element): void {
  islandRuns.delete(el)
}

/** True once the island of `el` failed: it is neither updated nor started again. */
export function islandFailed(el: Element): boolean {
  const run = islandRuns.get(el)
  return run?.failed === true || run?.failing === true
}
