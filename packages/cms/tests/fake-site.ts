import { expect } from "bun:test"

interface Stored {
  collection: string
  id: string
  locale?: string
  translationOf?: string
  path: string | null
  data: Record<string, unknown>
  body: unknown
  status: string
  version: number
  at?: string
  until?: string
}
interface StoredFile {
  id: string
  name: string
  folder: string
  type: string
  alt: string | null
  focal?: { x: number; y: number }
  bytes?: number
  content?: Uint8Array<ArrayBuffer>
  isReady: boolean
  isTrashed: boolean
}

export const refusal = (status: number, message: string) => Response.json({ message }, { status })

/** What an import asks of a site, with its answers; `stopAt` is the request from which it answers none, `loseAt` the one whose answer is lost. */
export function fakeSite() {
  const entries = new Map<string, Stored>()
  const redirects = new Map<string, string>()
  const files = new Map<string, StoredFile>()
  /** What the app answers itself, by path. */
  const pages = new Map<string, number>()
  const calls: string[] = []
  const menus = new Map<string, unknown>()
  const collections: Array<Record<string, unknown>> = []
  const site = {
    menus,
    /** The collections made in the admin. */
    collections,
    settings: { version: 0, feeds: [], localeFallback: false } as { version: number } & Record<string, unknown>,
    pages,
    entries,
    redirects,
    files,
    calls,
    stopAt: Infinity,
    loseAt: Infinity,
    schema: { type: "object", properties: { title: { type: "string" } } } as Record<string, unknown>,
    /** Who reads its `posts`. */
    read: undefined as string | undefined,
    send: async (url: string, init: RequestInit): Promise<Response> => {
      if (calls.length >= site.stopAt) throw new Error("the line is down")
      const { pathname, searchParams } = new URL(url)
      calls.push(`${init.method} ${pathname}`)
      const response = await answer(init, pathname, searchParams)
      if (calls.length === site.loseAt) throw new Error("the answer is lost")
      return response
    },
  }

  function media(init: RequestInit, id: string | undefined, action: string | undefined): Response {
    if (id === undefined) {
      const { name, folder, type, bytes, alt = null, focal } = JSON.parse(String(init.body)) as StoredFile
      const isTaken = [...files.values()].some((file) => file.name === name && file.folder === folder)
      const made = `file-${files.size + 1}`
      const free = isTaken ? name.replace(/(?=\.\w+$)/, "-2") : name
      files.set(made, {
        id: made,
        name: free,
        folder,
        type,
        bytes,
        alt,
        ...(focal ? { focal } : {}),
        isReady: false,
        isTrashed: false,
      } as StoredFile)
      return Response.json({ id: made, uploadURL: `/up/${made}` }, { status: 201 })
    }
    const file = files.get(id)
    if (!file || file.isReady) return refusal(409, "it was uploaded already")
    if (action === "complete") file.isReady = true
    else files.delete(id)
    return Response.json({ id })
  }

  async function answer(init: RequestInit, pathname: string, params: URLSearchParams): Promise<Response> {
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined
    const [, root, second, collection = "", id, action] = pathname.split("/")
    if (root === "up") {
      const bytes = await new Response(init.body).bytes()
      const file = files.get(second!)!
      file.content = bytes
      return bytes.length === file.bytes ? new Response(null, { status: 204 }) : refusal(400, "cut off")
    }
    const isAsked = pathname.startsWith("/api/") || pathname.startsWith("/admin/")
    expect(new Headers(init.headers).get("authorization")).toBe(isAsked ? "Bearer t-1" : null)
    const served = /^\/_hamur\/cms\/media\/([^.]+)/.exec(pathname)?.[1]
    if (served !== undefined) return new Response(files.get(served)?.content ?? null)
    if (!isAsked) {
      const to = redirects.get(decodeURIComponent(pathname))
      return to === undefined
        ? new Response("", { status: pages.get(pathname) ?? 404 })
        : new Response(null, { status: 301, headers: { location: to } })
    }
    if (pathname === "/admin/api/collections" && init.method === "POST") {
      if (collections.some(({ name }) => name === body.name)) return refusal(409, "it exists already")
      collections.push(body)
      return Response.json({ name: body.name, version: 1 }, { status: 201 })
    }
    if (pathname === "/admin/api/collections")
      return Response.json({
        items: [
          { name: "posts", type: "page", singleton: false, schema: site.schema, read: site.read, app: true },
          { name: "pages", type: "page", singleton: false, schema: {}, app: true },
          { name: "facts", type: "data", singleton: false, schema: {}, app: true },
          ...collections,
        ],
      })
    const asked = /^\/admin\/api\/c\/([^/]+)\/([^/]+)$/.exec(pathname)
    if (asked) {
      const entry = entries.get(`${asked[1]}/${asked[2]}`)
      if (!entry) return refusal(404, "no entry")
      return Response.json({ page: `https://new.example.com${entry.locale ? `/${entry.locale}` : ""}${entry.path}` })
    }
    if (pathname === "/admin/api/menus") {
      if (menus.has(body.name)) return refusal(409, "a menu has this name")
      menus.set(body.name, body.items)
      return Response.json({ name: body.name, version: 1 }, { status: 201 })
    }
    if (pathname === "/admin/api/settings") {
      if (init.method === "GET") return Response.json(site.settings)
      if (body.version !== site.settings.version) return refusal(409, "These settings changed since you opened them")
      Object.assign(site.settings, body, { version: body.version + 1 })
      return Response.json(site.settings)
    }
    if (pathname === "/admin/api/redirects") {
      const from = decodeURIComponent(body.from)
      if ((redirects.get(from) ?? body.to) !== body.to) return refusal(409, `${from} has a redirect already`)
      redirects.set(from, body.to)
      return Response.json(body, { status: 201 })
    }
    if (pathname === "/admin/api/media" && init.method === "GET") {
      const items = [...files.values()].filter(
        (file) =>
          file.isReady &&
          file.isTrashed === (params.get("trash") === "true") &&
          file.folder === (params.get("folder") ?? file.folder) &&
          file.name.includes(params.get("text") ?? ""),
      )
      return Response.json({
        items: items.map(({ content: _, ...file }) => ({ ...file, url: `/_hamur/cms/media/${file.id}` })),
        nextCursor: null,
      })
    }
    if (collection === "media") {
      const asked = params.get("id")
      if (asked !== null) return Response.json({ [asked]: files.get(asked)?.isReady ? {} : null })
      return media(init, id, action)
    }
    if (id === undefined) {
      const key = `${collection}/${body.id}`
      if (entries.has(key)) return refusal(409, `${key} exists already`)
      const others = [...entries.values()].filter((entry) => entry.collection === collection)
      if (body.path !== null && others.some((entry) => entry.path === body.path && entry.locale === body.locale))
        return refusal(409, `${body.path} is the path of another entry`)
      entries.set(key, { collection, ...body, status: "draft", version: 1 })
      return Response.json({ id: body.id, version: 1 }, { status: 201 })
    }
    const entry = entries.get(`${collection}/${id}`)
    if (!entry || entry.status === "trash") return refusal(404, "no entry")
    if (init.method === "GET") {
      const { data, path, locale = "", body, status, version } = entry
      return Response.json({
        entry: { ...data, id, collection, path, locale, body },
        status,
        version,
      })
    }
    if (body.version !== entry.version) return refusal(409, "This entry changed since you opened it")
    entry.version++
    if (init.method === "PATCH") Object.assign(entry, body, { version: entry.version })
    else if (init.method === "DELETE") entry.status = "trash"
    else {
      entry.status = new Date(body.at) > new Date() ? "scheduled" : "published"
      entry.at = body.at
      if (body.until !== undefined) entry.until = body.until
    }
    return Response.json({ version: entry.version })
  }

  return site
}
export type FakeSite = ReturnType<typeof fakeSite>

/** What a site holds, the ids of its files as their names, which a stopped run may have numbered. */
export function stateOf({ entries, redirects, files, menus, settings }: FakeSite): string {
  const ready = [...files.values()].filter((file) => file.isReady)
  const named = (name: string) => name.replace("-2.", ".")
  const state = {
    entries: [...entries.values()].sort((one, two) => (one.id < two.id ? -1 : 1)),
    redirects: [...redirects].sort(),
    menus: [...menus],
    settings,
    files: ready.map(({ name, folder, alt }) => [named(name), folder, alt]).sort(),
  }
  return ready.reduce(
    (text, { id, name }) =>
      text.replaceAll(`"${id}"`, named(name)).replaceAll(`/${id}"`, named(name)).replaceAll(`/${id}.`, named(name)),
    JSON.stringify(state),
  )
}
