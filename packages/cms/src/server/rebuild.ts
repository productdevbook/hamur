import type { Storage } from "hamur/server"
import { RETRY_FOR, retryWait } from "./retries.ts"

const MARK_KEY = "cms:rebuild"
const TIMEOUT = 10_000

/** That a rebuild is owed: one mark, which each publish writes anew. `next` is the time of the next try. */
interface Mark {
  id: string
  since: number
  attempts: number
  next: number
}

const isMark = (value: unknown): value is Mark => {
  const { id, since, attempts, next } = (value ?? {}) as Partial<Mark>
  return typeof id === "string" && [since, attempts, next].every((field) => typeof field === "number")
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
  storage(): Pick<Storage, "getItem" | "setItem" | "removeItem">
  log(): { warn(message: string): void; error(error: unknown, message: string): void }
  send?(url: string, init: RequestInit): Promise<Response>
}

const isTimeout = (error: unknown) => ["TimeoutError", "AbortError"].includes((error as { name?: string }).name ?? "")

/** Why the request failed, without the URL of the hook, which may hold a token: an error of `fetch` names it in its text and its fields. */
function reasonOf(error: unknown): string {
  const { code, cause } = error as { code?: unknown; cause?: { code?: unknown } }
  const reason = code ?? cause?.code
  return typeof reason === "string" ? `the request failed (${reason})` : "the request failed"
}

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
  const read = async () => {
    const stored = await storage().getItem(MARK_KEY)
    return isMark(stored) ? stored : undefined
  }
  const keep = (mark: Mark) => storage().setItem(MARK_KEY, { ...mark })
  /** One post for `mark`, whose next try is set before it, so a sweep that runs meanwhile does not post too. */
  const attempt = async (mark: Mark) => {
    const wait = retryWait(mark.attempts + 1)
    const tried = { ...mark, attempts: mark.attempts + 1, next: Date.now() + wait.ms }
    await keep(tried)
    try {
      await request()
    } catch (error) {
      if (tried.next < mark.since + RETRY_FOR) {
        log().error(error, `cms: the rebuild hook failed; cms:due posts it again in ${wait.text}`)
        if (!(await read())) await keep(tried)
        return
      }
      log().error(error, "cms: gave up on the rebuild hook after 24 hours; the next publish posts it again")
    }
    // another id is a newer publish, which the build may have missed
    if ((await read())?.id === mark.id) await storage().removeItem(MARK_KEY)
  }
  /** An ask the storage did not take: the next post is made without a mark, once. */
  let unkept = false
  /** The mark of the last ask, until a post takes it: a post for an older mark may clear it between its read and its delete. */
  let asked: Mark | undefined
  return {
    async ask() {
      const now = Date.now()
      try {
        const mark = { id: crypto.randomUUID(), since: now, attempts: 0, next: now }
        await keep(mark)
        asked = mark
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
        const mark = (await read()) ?? asked
        if (mark?.id === asked?.id) asked = undefined
        if (mark && mark.next <= Date.now()) await attempt(mark)
      } catch (error) {
        log().error(error, notAsked)
      }
    },
  }
}
