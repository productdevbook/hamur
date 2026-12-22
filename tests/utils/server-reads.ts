import type { LazyRoute } from "../../packages/hamur/src/app/routes.ts"
import type { Handler } from "../../packages/hamur/src/app/server-function.ts"
import { defineHandler, isServerFunction, nameServerFunction } from "../../packages/hamur/src/runtime/function.ts"
import type { HandlerContext } from "../../packages/hamur/src/server/index.ts"
import type { ReadRecord } from "../../packages/hamur/src/shared/page-reads.ts"

type ReadHandler = Handler<any, any>
type Run = (input: any, ctx: HandlerContext) => unknown
interface Declared {
  fn: Run | ReadHandler
  input?: unknown
  lazy?: true
}

/** The input sources `param(name)` and `searchParam(name)` as the build writes them. */
export const fromParam = (name: string) => ({ "~p": name })
export const fromSearch = (name: string) => ({ "~s": name })

let ids = 0
/** A `GET` handler with an id, as the build names one. */
export function readHandler(run: Run): ReadHandler {
  const fn = defineHandler({ method: "GET", handler: run } as never)
  const id = `server-read-${++ids}`
  nameServerFunction(fn, { id, label: `reads.ts#${id}`, url: `/_hamur/fn/${id}` })
  return fn as unknown as ReadHandler
}

/** What the build writes in the record of a page, a layout or a slot route for its `reads`, each a function of the event or a handler. */
export function readsOf(
  declared: Record<string, Run | ReadHandler | Declared>,
): Required<Pick<LazyRoute, "reads" | "readHandlers">> {
  const entries = Object.entries(declared).map(([name, given]) => {
    const { fn, input, lazy } = typeof given === "function" ? ({ fn: given } as Declared) : given
    const handler = isServerFunction(fn) ? (fn as ReadHandler) : readHandler(fn as Run)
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
