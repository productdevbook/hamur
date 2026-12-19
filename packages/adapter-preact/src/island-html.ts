import { markWaiting } from "hamur/adapter"
import type { AppContext } from "hamur/app"

type Outcome = { value: unknown } | { error: unknown }

const outcomes = new WeakMap<Promise<unknown>, Outcome>()
let current: Promise<void>[] | undefined

/**
 * The HTML of an island whose root has finished rendering (or the attributes of a server island), or `undefined` while it renders, recorded in `pending`
 * so the render is done again once it has settled. A failed island throws where its `Island` renders, so the nearest
 * route boundary shows the error. An island's HTML is always rendered in its place, never spliced into the markup.
 */
export function settledIsland<T = string>(
  promise: Promise<T>,
  pending: Promise<void>[] | undefined = current,
): T | undefined {
  const outcome = outcomes.get(promise)
  if (outcome) {
    if ("error" in outcome) throw outcome.error
    return outcome.value as T
  }
  pending?.push(
    promise.then(
      (value) => void outcomes.set(promise, { value }),
      (error: unknown) => void outcomes.set(promise, { error }),
    ),
  )
  return undefined
}

/** Runs a synchronous render whose `Island`s record the islands still rendering in `pending`. */
export function collectingIslands<T>(pending: Promise<void>[], render: () => T): T {
  const outer = current
  current = pending
  try {
    return render()
  } finally {
    current = outer
  }
}

/** Makes the server render in progress wait for `loading` as it waits for its islands, and render again; `false` when none is: in the browser, and in a part of a stream rendered after its value settled. */
export function renderAgainAfter(loading: Promise<void>): boolean {
  current?.push(loading)
  return current !== undefined
}

/** A pass of `renderInPasses` that met islands still rendering waits for them and is dropped, so the next pass renders them in place. */
export async function islandsSettled(app: AppContext, pending: Promise<void>[]): Promise<void> {
  if (!pending.length) return
  await Promise.all(pending)
  markWaiting(app.asyncData)
}

/** An island's own root, rendered again until every island inside it has settled. */
export async function renderSettled<T>(render: (pending: Promise<void>[]) => T | Promise<T>): Promise<T> {
  for (;;) {
    const pending: Promise<void>[] = []
    const result = await collectingIslands(pending, () => render(pending))
    if (!pending.length) return result
    await Promise.all(pending)
  }
}
