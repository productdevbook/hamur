import type { ListedCollection } from "../server/admin/api.ts"
import type { AdminMedia } from "../server/media.ts"
import { reasonOf } from "./download.ts"

/** An answer of the site: its JSON, or why it refused. */
export type Answer<T> = { status: number; body: T; problem?: undefined } | { status: number; problem: string }

/** How often a request is tried while the site does not answer or asks to wait, and the longest wait. */
const TRIES = 6
const WAIT_MAX = 60_000
const TIME_MAX = 120_000
const UPLOAD_TIME_MAX = 1_800_000
/** The longest alternative text the library keeps. */
const ALT_MAX = 2000
const BUSY = new Set([429, 502, 503, 504])

export interface SiteOptions {
  /** The address of the site, `app.baseURL` included, without a slash at its end. */
  url: string
  adminPath: string
  token: string
  /** The error that ends the import. */
  fail(problem: string): Error
  send?: (url: string, init: RequestInit) => Promise<Response>
  wait?: (ms: number) => Promise<unknown>
}

interface Entry {
  status: "draft" | "published" | "scheduled"
  version: number
}

const enc = encodeURIComponent

/** The calls an import makes of a site, each as the user of its access token. */
export function createSite({ url, adminPath, token, fail, send = fetch, wait = Bun.sleep }: SiteOptions) {
  const pause = async (attempt: number, response?: Response) => {
    const asked = Number(response?.headers.get("retry-after") ?? Number.NaN) * 1000
    await wait(Math.min(Number.isFinite(asked) && asked > 0 ? asked : 500 * 2 ** attempt, WAIT_MAX))
  }

  async function ask(address: string, init: () => RequestInit, timeMax: number = TIME_MAX): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
      let response: Response
      try {
        response = await send(address, { ...init(), redirect: "manual", signal: AbortSignal.timeout(timeMax) })
      } catch (error) {
        if (attempt === TRIES) throw fail(`did not answer: ${reasonOf(error)}; run the import again to go on`)
        await pause(attempt)
        continue
      }
      if (response.status >= 300 && response.status < 400)
        throw fail(`redirects to ${response.headers.get("location")}; give --to the address it answers at`)
      if (!BUSY.has(response.status) || attempt === TRIES) return response
      await response.body?.cancel()
      await pause(attempt, response)
    }
  }

  async function call<T>(method: string, path: string, json?: unknown): Promise<Answer<T>> {
    const headers = {
      accept: "application/json",
      authorization: `Bearer ${token}`,
      ...(method === "GET" ? {} : { "content-type": "application/json" }),
    }
    const response = await ask(`${url}${path}`, () => ({
      method,
      headers,
      ...(method === "GET" ? {} : { body: JSON.stringify(json ?? {}) }),
    }))
    const { status } = response
    const body: unknown = await response.json().catch(() => undefined)
    if (response.ok) return { status, body: body as T }
    const said = (body as { message?: unknown } | undefined)?.message
    const problem = typeof said === "string" ? said : `the site answered ${status}`
    if (status === 401) throw fail(`answered 401: ${problem}`)
    return { status, problem }
  }

  const entries = (collection: string) => `/api/_cms/${enc(collection)}`
  const admin = `${adminPath}/api`

  return {
    async collections(): Promise<ListedCollection[]> {
      const answer = await call<{ items: ListedCollection[] }>("GET", `${admin}/collections`)
      if (answer.problem !== undefined) throw fail(`answered ${answer.status}: ${answer.problem}`)
      return answer.body.items
    },
    /** The entry that is there and not in the trash. */
    async entry(collection: string, id: string): Promise<Entry | undefined> {
      const answer = await call<Entry>("GET", `${entries(collection)}/${enc(id)}?drafts=1`)
      if (answer.problem === undefined) return answer.body
      if (answer.status === 404) return undefined
      throw fail(`answered ${answer.status}: ${answer.problem}`)
    },
    create: (collection: string, entry: object) => call<{ version: number }>("POST", entries(collection), entry),
    publish: (collection: string, id: string, version: number, at: string | undefined) =>
      call<{ version: number }>("POST", `${entries(collection)}/${enc(id)}/publish`, {
        version,
        ...(at === undefined ? {} : { at }),
      }),
    trash: (collection: string, id: string, version: number) =>
      call<{ version: number }>("DELETE", `${entries(collection)}/${enc(id)}`, { version }),
    redirect: (from: string, to: string) => call("POST", `${admin}/redirects`, { from, to, status: 301 }),
    /** The files of the library that `query` finds, every page of them. */
    async files(query: { folder?: string; text?: string; trash?: boolean }): Promise<AdminMedia[]> {
      const found: AdminMedia[] = []
      let cursor: string | null = null
      do {
        const params = new URLSearchParams({
          ...(query.folder === undefined ? {} : { folder: query.folder }),
          ...(query.text === undefined ? {} : { text: query.text }),
          ...(query.trash ? { trash: "true" } : {}),
          ...(cursor === null ? {} : { cursor }),
        })
        const answer: Answer<{ items: AdminMedia[]; nextCursor: string | null }> = await call(
          "GET",
          `${admin}/media?${params}`,
        )
        if (answer.problem !== undefined) throw fail(`answered ${answer.status}: ${answer.problem}`)
        found.push(...answer.body.items)
        cursor = answer.body.nextCursor
      } while (cursor !== null)
      return found
    },
    describe: (id: string, alt: string) => call("PATCH", `${admin}/media/${enc(id)}`, { alt: alt.slice(0, ALT_MAX) }),
    /** Whether an upload was completed, by a request whose answer was lost. */
    async isThere(id: string): Promise<boolean> {
      const answer = await call<Record<string, unknown>>("GET", `/api/_cms/media?id=${enc(id)}`)
      return answer.problem === undefined && Boolean(answer.body[id])
    },
    /** Uploads a file to the library: its id there, or why it was refused. */
    async upload(
      path: string,
      file: { name: string; folder: string; type: string; bytes: number; alt: string },
    ): Promise<{ id: string } | { problem: string }> {
      const { alt, ...asked } = file
      const reserved = await call<{ id: string; uploadURL: string }>("POST", "/api/_cms/media", asked)
      if (reserved.problem !== undefined) return { problem: reserved.problem }
      const { id, uploadURL } = reserved.body
      const put = await ask(
        new URL(uploadURL, url).href,
        () => ({ method: "PUT", headers: { "content-type": file.type }, body: Bun.file(path) }),
        UPLOAD_TIME_MAX,
      )
      const text = put.ok ? "" : await put.text()
      const done = put.ok ? await call("POST", `/api/_cms/media/${enc(id)}/complete`) : undefined
      const isThere = done?.status === 409 && (await this.isThere(id))
      const problem = done
        ? isThere
          ? undefined
          : done.problem
        : `the upload was answered ${put.status}${text === "" ? "" : `: ${text.slice(0, 200)}`}`
      if (problem !== undefined) {
        await call("POST", `/api/_cms/media/${enc(id)}/cancel`)
        return { problem }
      }
      if (alt !== "") await this.describe(id, alt)
      return { id }
    },
  }
}

export type Site = ReturnType<typeof createSite>
