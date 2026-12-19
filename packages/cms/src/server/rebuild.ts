import type { Storage } from "hamur/server"
import { RETRY_FOR, retryWait } from "./retries.ts"

const MARK_KEY = "cms:rebuild"
const TIMEOUT = 10_000
/** How long the storage keeps a mark and what posts wrote of it, in seconds: past the last try of either. */
const KEEP = { ttl: RETRY_FOR / 1000 + 3600 }

/**
 * That a rebuild is owed: one mark, which each publish writes anew, and nothing else does. What posts write is kept under its `id`, so
 * one that still runs for an older mark changes nothing of a newer one.
 */
interface Mark {
  id: string
  since: number
}

/** What the posts of a mark came to: how many failed, or that the hook has it or was given up. */
interface Tries {
  failed: number
  done: boolean
}

const triesKey = ({ id }: Mark) => `cms:rebuild-tries:${id}`
/** There while a mark must not be posted: while a post runs and for the wait after it. */
const waitKey = ({ id }: Mark) => `cms:rebuild-wait:${id}`

const isMark = (value: unknown): value is Mark => {
  const { id, since } = (value ?? {}) as Partial<Mark>
  return typeof id === "string" && typeof since === "number"
}

/** The rebuild of the static site: `cms.rebuildHook`, `POST`ed for a write that changed what its visitors read. Nothing here throws. */
export interface Rebuild {
  /** Keeps the mark that a rebuild is owed, over an older one and its waits. */
  ask(): Promise<void>
  /** Posts the hook for the mark, unless its wait is not over. */
  post(): Promise<void>
}

/** A rebuild asked for by an announce; a sweep posts for all of its own, so it gives no `post`. */
export type AskRebuild = Pick<Rebuild, "ask"> & Partial<Pick<Rebuild, "post">>

export interface RebuildOptions {
  /** The URL of `cms.rebuildHook`, read when it is posted. */
  url(): string
  storage(): Pick<Storage, "getItem" | "setItem" | "increment">
  log(): {
    warn(message: string): void
    error(message: string): void
    error(error: unknown, message: string): void
  }
  send?(url: string, init: RequestInit): Promise<Response>
}

const isTimeout = (error: unknown) => ["TimeoutError", "AbortError"].includes((error as { name?: string }).name ?? "")

/** Why the request failed, without the URL of the hook, which may hold a token: an error of `fetch` names it in its text and its fields. */
function reasonOf(error: unknown): string {
  const { code, cause } = error as { code?: unknown; cause?: { code?: unknown } }
  const reason = code ?? cause?.code
  return typeof reason === "string" ? `the request failed (${reason})` : "the request failed"
}

const GAVE_UP = "cms: gave up on the rebuild hook after 24 hours; the next publish posts it again"
const notAsked = "cms: the rebuild of the static site could not be asked for"

export function createRebuild({ url, storage, log, send = fetch }: RebuildOptions): Rebuild {
  /** Throws what a later try may not meet again; its message names the host of the hook and nothing else of its URL. */
  const request = async (): Promise<void> => {
    const hook = url()
    const target = URL.canParse(hook) ? new URL(hook) : undefined
    if (target?.protocol !== "https:") throw new Error("cms.rebuildHook must be an https URL")
    const { host } = target
    let response: Response
    try {
      response = await send(hook, {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT),
        headers: { "content-type": "application/json" },
      })
    } catch (error) {
      if (!isTimeout(error)) throw new Error(`${host}: ${reasonOf(error)}`)
      log().warn(
        `cms: the rebuild hook at ${host} did not answer in ${TIMEOUT / 1000} s; the build has most likely started, so it is not posted again`,
      )
      return
    }
    await response.body?.cancel().catch(() => undefined)
    const { ok, status } = response
    if (status >= 300 && status < 400)
      log().warn(
        `cms: the rebuild hook at ${host} answered ${status}, a redirect, which is not followed; set cms.rebuildHook to the URL that starts the build`,
      )
    else if (!ok) throw new Error(`${host} answered ${status}`)
  }
  const triesOf = async (mark: Mark): Promise<Tries> =>
    (await storage().getItem<Tries>(triesKey(mark))) ?? { failed: 0, done: false }
  const keepTries = (mark: Mark, tries: Tries) => storage().setItem(triesKey(mark), { ...tries }, KEEP)
  const isOver = (mark: Mark) => Date.now() >= mark.since + RETRY_FOR
  const giveUp = async (mark: Mark, tries: Tries) => {
    await keepTries(mark, { ...tries, done: true })
    log().error(GAVE_UP)
  }
  /** One post for `mark`, unless its wait is not over: of the instances that get here at once, the increment lets one through. */
  const attempt = async (mark: Mark) => {
    const before = await triesOf(mark)
    if (before.done) return
    if (isOver(mark)) return giveUp(mark, before)
    const wait = retryWait(before.failed + 1)
    if ((await storage().increment(waitKey(mark), 1, { ttl: wait.ms / 1000 })) !== 1) return
    if ((await triesOf(mark)).done) return
    const next = Date.now() + wait.ms
    await keepTries(mark, { failed: before.failed + 1, done: false })
    if (isOver(mark)) return giveUp(mark, before)
    try {
      await request()
    } catch (error) {
      if (next < mark.since + RETRY_FOR) {
        log().error(error, `cms: the rebuild hook failed; cms:due posts it again in ${wait.text}`)
        return
      }
      log().error(error, GAVE_UP)
    }
    await keepTries(mark, { failed: before.failed + 1, done: true })
  }
  /** An ask the storage did not take: the next post is made without a mark, once. */
  let unkept = false
  return {
    async ask() {
      try {
        await storage().setItem(MARK_KEY, { id: crypto.randomUUID(), since: Date.now() }, KEEP)
        unkept = false
      } catch (error) {
        unkept = true
        log().error(error, notAsked)
      }
    },
    async post() {
      try {
        if (unkept) {
          unkept = false
          await request()
          return
        }
        const mark = await storage().getItem(MARK_KEY)
        if (isMark(mark)) await attempt(mark)
      } catch (error) {
        log().error(error, notAsked)
      }
    },
  }
}
