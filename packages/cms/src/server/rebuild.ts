import type { Storage } from "hamur/server"

const ASK_KEY = "cms:rebuild"
const TIMEOUT = 10_000

type Log = { error(error: unknown, message: string): void }

/** The rebuild of the static site: `cms.rebuildHook`, `POST`ed for a write that changed what its visitors read. */
export interface Rebuild {
  /** Posts the hook; a failure is logged and kept for the next sweep, and never thrown. */
  post(): Promise<void>
  /** Leaves the post to the end of the sweep, one for everything it announced. */
  ask(): Promise<void>
  /** Posts the hook when an ask is kept, and forgets the ask once the hook answered 2xx. */
  again(log: Log): Promise<void>
}

export interface RebuildOptions {
  /** The URL of `cms.rebuildHook`, read when it is posted. */
  url(): string
  storage(): Pick<Storage, "getItem" | "setItem" | "removeItem">
  log(): Log
  send?(url: string, init: RequestInit): Promise<Response>
}

/** Why the hook did not answer, without its URL, which may hold a token: an error of `fetch` names it in its text and its fields. */
function reasonOf(error: unknown): string {
  const { name, code, cause } = error as { name?: string; code?: unknown; cause?: { code?: unknown } }
  if (name === "TimeoutError" || name === "AbortError") return `no answer in ${TIMEOUT / 1000} s`
  const reason = code ?? cause?.code
  return typeof reason === "string" ? `the request failed (${reason})` : "the request failed"
}

export function createRebuild({ url, storage, log, send = fetch }: RebuildOptions): Rebuild {
  /** Throws an error that names the host of the hook and nothing else of its URL. */
  const request = async () => {
    const hook = url()
    const target = URL.canParse(hook) ? new URL(hook) : undefined
    if (target?.protocol !== "https:") throw new Error("cms.rebuildHook must be an https URL")
    let response: Response
    try {
      response = await send(hook, {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT),
        headers: { "content-type": "application/json" },
      })
    } catch (error) {
      throw new Error(`${target.host}: ${reasonOf(error)}`)
    }
    await response.body?.cancel().catch(() => undefined)
    if (!response.ok) throw new Error(`${target.host} answered ${response.status}`)
  }
  const failed = (logger: Log, error: unknown) =>
    logger.error(error, "cms: the rebuild hook failed; the next sweep posts it again")
  const ask = async () => storage().setItem(ASK_KEY, crypto.randomUUID())
  return {
    ask,
    async post() {
      try {
        await request()
      } catch (error) {
        failed(log(), error)
        await ask()
      }
    },
    async again(logger) {
      const asked = await storage().getItem(ASK_KEY)
      if (typeof asked !== "string") return
      try {
        await request()
      } catch (error) {
        failed(logger, error)
        return
      }
      if ((await storage().getItem(ASK_KEY)) === asked) await storage().removeItem(ASK_KEY)
    },
  }
}
