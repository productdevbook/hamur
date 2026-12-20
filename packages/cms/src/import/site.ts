import type { ListedCollection } from "../server/admin/api.ts"
import type { AdminSettings } from "../server/admin/settings.ts"
import type { AdminMedia } from "../server/media.ts"
import { decodedPath, withoutSlash } from "../server/paths.ts"
import { reasonOf } from "./download.ts"
import { hashOf } from "./hash.ts"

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

export interface Entry {
  /** What is saved: the fields, beside `id`, `collection`, `path`, `locale` and `body`. */
  entry: Record<string, unknown>
  status: "draft" | "published" | "scheduled" | "archived"
  version: number
}

/** An entry as it is sent to the write API. */
export interface NewEntry {
  id: string
  path?: string | null
  locale?: string
  /** The id of the entry it is a translation of. */
  translationOf?: string
  data: Record<string, unknown>
  body?: unknown
}

export interface NewFile {
  name: string
  folder: string
  type: string
  bytes: number
  alt: string
  focal?: { x: number; y: number }
}

const enc = encodeURIComponent

/** The calls an import makes of a site, each as the user of its access token. */
export function createSite({ url, adminPath, token, fail, send = fetch, wait = Bun.sleep }: SiteOptions) {
  const pause = async (attempt: number, response?: Response) => {
    const asked = Number(response?.headers.get("retry-after") ?? Number.NaN) * 1000
    await wait(Math.min(Number.isFinite(asked) && asked > 0 ? asked : 500 * 2 ** attempt, WAIT_MAX))
  }

  async function ask(
    address: string,
    init: () => RequestInit,
    { timeMax = TIME_MAX, mayRedirect = false }: { timeMax?: number; mayRedirect?: boolean } = {},
  ): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
      let response: Response
      try {
        response = await send(address, { ...init(), redirect: "manual", signal: AbortSignal.timeout(timeMax) })
      } catch (error) {
        if (attempt === TRIES) throw fail(`did not answer: ${reasonOf(error)}; run the import again to go on`)
        await pause(attempt)
        continue
      }
      if (!mayRedirect && response.status >= 300 && response.status < 400)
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

  /** A path below the address of the site, decoded and without its last slash, to compare with another. */
  const placeOf = (address: string | URL) => decodedPath(withoutSlash(new URL(address).pathname))

  /** What a visitor gets at the path `from`: `undefined` for nothing, `"to"` for a redirect to the path `to`, else the status. */
  async function answeredAt(from: string, to: string): Promise<"to" | number | undefined> {
    for (let [address, count] = [`${url}${from}`, 0]; ; count++) {
      const response = await ask(address, () => ({ method: "GET", headers: { accept: "*/*" } }), { mayRedirect: true })
      const { status } = response
      await response.body?.cancel()
      if (status === 404 || status === 410) return undefined
      const location = status >= 300 && status < 400 ? response.headers.get("location") : null
      const target = location === null ? null : URL.parse(location, address)
      if (!target || target.origin !== new URL(url).origin) return status
      if (placeOf(target) === placeOf(`${url}${to}`)) return "to"
      // `app.trailingSlash` may send every path, also one nothing is at, to its form with or without the slash.
      if (count > 0 || placeOf(target) !== placeOf(address)) return status
      address = target.href
    }
  }

  async function hasFile(id: string): Promise<boolean> {
    const answer = await call<Record<string, unknown>>("GET", `/api/_cms/media?id=${enc(id)}`)
    return answer.problem === undefined && Boolean(answer.body[id])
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
    /** The path of the page of an entry below the address of the site, in the entry's locale; `undefined` when the site names none. */
    async pageOf(collection: string, id: string): Promise<string | undefined> {
      const answer = await call<{ page: string | null }>("GET", `${admin}/c/${enc(collection)}/${enc(id)}`)
      if (answer.problem !== undefined || typeof answer.body.page !== "string") return undefined
      const { pathname } = new URL(answer.body.page, url)
      const base = new URL(url).pathname.replace(/\/$/, "")
      return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname
    },
    /** Makes a collection of the site. */
    createCollection: ({
      read,
      ...collection
    }: {
      name: string
      type: string
      singleton: boolean
      schema: unknown
      read: string
    }) => call("POST", `${admin}/collections`, { ...collection, ...(read === "everyone" ? {} : { read }) }),
    createMenu: (menu: { name: string; items: unknown }) => call("POST", `${admin}/menus`, menu),
    settings: () => call<AdminSettings & Record<string, unknown>>("GET", `${admin}/settings`),
    saveSettings: (change: { version: number } & Record<string, unknown>) =>
      call<AdminSettings>("PATCH", `${admin}/settings`, change),
    create: (collection: string, entry: NewEntry) => call<{ version: number }>("POST", entries(collection), entry),
    publish: (collection: string, id: string, version: number, { at, until }: { at?: string; until?: string }) =>
      call<{ version: number }>("POST", `${entries(collection)}/${enc(id)}/publish`, {
        version,
        ...(at === undefined ? {} : { at }),
        ...(until === undefined ? {} : { until }),
      }),
    trash: (collection: string, id: string, version: number) =>
      call<{ version: number }>("DELETE", `${entries(collection)}/${enc(id)}`, { version }),
    update: (collection: string, id: string, change: { version: number; data?: object; body?: unknown }) =>
      call<{ version: number }>("PATCH", `${entries(collection)}/${enc(id)}`, change),
    /** Adds a redirect from a path nothing is at; one that the site answers, with a page, a file or another redirect, is left as it is, without a `status` of a write. */
    async redirect(
      from: string,
      to: string,
      status: number = 301,
    ): Promise<{ problem?: string | undefined; status?: number }> {
      const answered = await answeredAt(from, to)
      if (answered === "to") return {}
      if (answered !== undefined) return { problem: `the site answers it already (${answered})` }
      return call("POST", `${admin}/redirects`, { from, to, status })
    },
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
    /** Whether the library has the file `id`. */
    hasFile,
    /** The hash of the bytes a visitor gets of a file of the library; `undefined` when the site does not answer them. */
    async hashOf(file: Pick<AdminMedia, "url">): Promise<string | undefined> {
      const response = await ask(new URL(file.url, url).href, () => ({ method: "GET" }), {
        timeMax: UPLOAD_TIME_MAX,
        mayRedirect: true,
      })
      if (response.ok && response.body) return hashOf(response.body)
      await response.body?.cancel()
      return undefined
    },
    /** Uploads a file to the library: its id there, or why it was refused. */
    async upload(path: string, file: NewFile): Promise<{ id: string } | { problem: string }> {
      const { alt, ...own } = file
      const reserved = await call<{ id: string; uploadURL: string }>("POST", "/api/_cms/media", {
        ...own,
        ...(alt === "" ? {} : { alt: alt.slice(0, ALT_MAX) }),
      })
      if (reserved.problem !== undefined) return { problem: reserved.problem }
      const { id, uploadURL } = reserved.body
      const cancel = () => call("POST", `/api/_cms/media/${enc(id)}/cancel`)
      const upload = async (): Promise<string | undefined> => {
        const put = await ask(
          new URL(uploadURL, url).href,
          () => ({ method: "PUT", headers: { "content-type": file.type }, body: Bun.file(path) }),
          { timeMax: UPLOAD_TIME_MAX },
        )
        if (!put.ok) {
          const text = await put.text()
          return `the upload was answered ${put.status}${text === "" ? "" : `: ${text.slice(0, 200)}`}`
        }
        const done = await call("POST", `/api/_cms/media/${enc(id)}/complete`)
        // The complete of an earlier try counts, whose answer was lost.
        return done.status === 409 && (await hasFile(id)) ? undefined : done.problem
      }
      let problem: string | undefined
      try {
        problem = await upload()
      } catch (error) {
        await cancel().catch(() => {})
        throw error
      }
      if (problem === undefined) return { id }
      await cancel()
      return { problem }
    },
  }
}

export type Site = ReturnType<typeof createSite>
