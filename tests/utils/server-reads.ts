import type { LazyRoute } from "../../packages/hamur/src/app/routes.ts"
import { defineHandler, nameServerFunction } from "../../packages/hamur/src/runtime/function.ts"
import type { HandlerContext } from "../../packages/hamur/src/server/index.ts"
import type { ReadRecord } from "../../packages/hamur/src/shared/page-reads.ts"

type Run = (input: Record<string, unknown>, ctx: HandlerContext) => unknown
interface Declared {
  fn: Run
  input?: unknown
  lazy?: true
}

/** The input sources `param(name)` and `searchParam(name)` as the build writes them. */
export const fromParam = (name: string) => ({ "~p": name })
export const fromSearch = (name: string) => ({ "~s": name })

let ids = 0
/** A `GET` handler with an id, as the build names one. */
export function readHandler(run: Run) {
  const fn = defineHandler({ method: "GET", handler: run })
  const id = `server-read-${++ids}`
  nameServerFunction(fn, { id, label: `reads.ts#${id}`, url: `/_hamur/fn/${id}` })
  return fn
}

/** What the build writes in the record of a page, a layout or a slot route for its `reads`, each a handler that runs the function given. */
export function readsOf(declared: Record<string, Run | Declared>): Required<Pick<LazyRoute, "reads" | "readHandlers">> {
  const entries = Object.entries(declared).map(([name, given]) => {
    const { fn, input, lazy }: Declared = typeof given === "function" ? { fn: given } : given
    const handler = readHandler(fn)
    const record: ReadRecord = {
      h: handler.id,
      ...(input === undefined ? {} : { i: input }),
      ...(lazy ? { lazy } : {}),
    }
    return { name, handler, record }
  })
  return {
    reads: Object.fromEntries(entries.map(({ name, record }) => [name, record])),
    readHandlers: Object.fromEntries(entries.map(({ name, handler }) => [name, async () => handler])),
  }
}
