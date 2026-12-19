import { resetAnnouncerClaims } from "../app/announcer.ts"
import type { AppContext } from "../app/app.ts"
import { documentsSettled } from "../app/document-names.ts"
import type { Head } from "../app/head.ts"
import { snapshotResponse } from "../app/response.ts"
import { resetPrehydrate } from "./prehydrate.ts"

const MAX_PASSES = 8
const waiting = new WeakSet<object>()

/** Called by a composable while rendering on the server when it started an entry that is pending and not `lazy`; `renderInPasses` then renders again once the store has settled. */
export function markWaiting(store: object): void {
  waiting.add(store)
}

function takeWaiting(store: object): boolean {
  return waiting.delete(store)
}

/** Entries a pass pushed, so a pass that renders again does not leave its own behind. */
function trackHead(head: Head) {
  const entries: Array<ReturnType<Head["push"]>> = []
  return {
    head: {
      ...head,
      push(input, options) {
        const entry = head.push(input, options)
        entries.push(entry)
        return entry
      },
    } satisfies Head,
    discard: () => entries.forEach((entry) => entry.dispose()),
  }
}

export interface RenderInPassesOptions<T> {
  /** `ctx.app`; its `asyncData` store decides whether a pass is dropped. */
  app: object
  /** `ctx.head`; a render must push into the `head` its callback receives, not into this one. */
  head: Head
  /** Renders once with the head to push into; `pass` counts from 1. */
  render(head: Head, pass: number): T | Promise<T>
  /** Called with a render that is dropped, before its head entries are disposed. */
  drop?(result: T): void | Promise<void>
}

/** Server render: renders, drops a render that started a pending non-`lazy` entry or met a document whose files still load, awaits `asyncData.settled()` and the files of the documents it rendered, and renders again, up to 8 passes, then returns the last render. A dropped pass's status, status text and headers are put back too. */
export async function renderInPasses<T>({ app, head, render, drop }: RenderInPassesOptions<T>): Promise<T> {
  const store = (app as Partial<AppContext>).asyncData
  // What a render of the same app that threw left: the error page waits on its own files alone.
  documentsSettled(app)?.catch(() => {})
  for (let pass = 1; ; pass++) {
    resetAnnouncerClaims(app as AppContext)
    resetPrehydrate(app)
    if (store) takeWaiting(store)
    const tracked = trackHead(head)
    const restoreResponse = snapshotResponse(app)
    const result = await render(tracked.head, pass)
    const documents = documentsSettled(app)
    documents?.catch(() => {})
    const waits = store !== undefined && takeWaiting(store)
    if ((!waits && !documents) || pass === MAX_PASSES) return result
    await drop?.(result)
    tracked.discard()
    restoreResponse()
    await Promise.all([waits && store?.settled(), documents])
  }
}
