import { expect, test } from "bun:test"
import { join } from "node:path"
import { png } from "../../../../tests/utils/png.ts"
import { importSite } from "../import-command.ts"
import type { Send } from "./download.ts"
import { shortHash } from "./library.ts"
import { createSite } from "./site.ts"
import { importWordPress, TYPES } from "./wordpress.ts"

const EXPORT = Bun.file(join(import.meta.dir, "../../tests/fixtures/wordpress.xml"))
const PICTURE = png(8, 4)
const UPLOADS = "old.example.com/wp-content/uploads/2024/05"
const MARK = shortHash("old.example.com/", 8)
const PHOTO = `photo-${shortHash(`${UPLOADS}/photo.jpg`, 12)}.png`
const COVER = `cover-${shortHash(`${UPLOADS}/cover.png`, 12)}.png`

interface Stored {
  collection: string
  id: string
  path: string | null
  data: Record<string, unknown>
  body: unknown
  status: string
  version: number
  at?: string
}
interface StoredFile {
  id: string
  name: string
  folder: string
  type: string
  alt: string | null
  bytes?: number
  isReady: boolean
  isTrashed: boolean
}

const refusal = (status: number, message: string) => Response.json({ message }, { status })

/** What the importer asks of a site, with its answers; `stopAt` is the request from which it answers none, `loseAt` the one whose answer is lost. */
function fakeSite() {
  const entries = new Map<string, Stored>()
  const redirects = new Map<string, string>()
  const files = new Map<string, StoredFile>()
  /** What the app answers itself, by path. */
  const pages = new Map<string, number>()
  const calls: string[] = []
  const site = {
    pages,
    entries,
    redirects,
    files,
    calls,
    stopAt: Infinity,
    loseAt: Infinity,
    schema: { type: "object", properties: { title: { type: "string" } } } as Record<string, unknown>,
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
      const { name, folder, type, bytes, alt = null } = JSON.parse(String(init.body)) as StoredFile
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
      return bytes.length === files.get(second!)!.bytes ? new Response(null, { status: 204 }) : refusal(400, "cut off")
    }
    const isAsked = pathname.startsWith("/api/") || pathname.startsWith("/admin/")
    expect(new Headers(init.headers).get("authorization")).toBe(isAsked ? "Bearer t-1" : null)
    if (!isAsked) {
      const to = redirects.get(decodeURIComponent(pathname))
      return to === undefined
        ? new Response("", { status: pages.get(pathname) ?? 404 })
        : new Response(null, { status: 301, headers: { location: to } })
    }
    if (pathname === "/admin/api/collections")
      return Response.json({
        items: [
          { name: "posts", type: "page", schema: site.schema },
          { name: "pages", type: "page", schema: {} },
          { name: "facts", type: "data", schema: {} },
        ],
      })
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
      return Response.json({ items, nextCursor: null })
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
      if (body.path !== null && others.some((entry) => entry.path === body.path))
        return refusal(409, `${body.path} is the path of another entry`)
      entries.set(key, { collection, ...body, status: "draft", version: 1 })
      return Response.json({ id: body.id, version: 1 }, { status: 201 })
    }
    const entry = entries.get(`${collection}/${id}`)
    if (!entry || entry.status === "trash") return refusal(404, "no entry")
    if (init.method === "GET") {
      const { data, path, body, status, version } = entry
      return Response.json({
        entry: { ...data, id, collection, path, locale: "", body },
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
    }
    return Response.json({ version: entry.version })
  }

  return site
}
type FakeSite = ReturnType<typeof fakeSite>

const oldSite: Send = async (url) =>
  /\/(?:photo\.jpg|cover\.png)$/.test(url)
    ? new Response(PICTURE, { headers: { "content-type": "image/jpeg" } })
    : new Response("gone", { status: 404 })

async function run(
  to: FakeSite | undefined,
  more: Partial<Parameters<typeof importWordPress>[0]> & { text?: string } = {},
): Promise<{ code: number; lines: string[] }> {
  const { text, ...options } = more
  const lines: string[] = []
  const fail = (problem: string) => new Error(problem)
  const code = await importWordPress({
    read: () => (text === undefined ? EXPORT : new Blob([text])).stream(),
    types: new Map(TYPES),
    prefixes: new Map(),
    site:
      to &&
      createSite({
        url: "https://new.example.com",
        adminPath: "/admin",
        token: "t-1",
        fail,
        send: to.send,
        wait: async () => {},
      }),
    send: oldSite,
    out: (line) => void lines.push(line),
    failFile: fail,
    failSite: fail,
    ...options,
  })
  return { code, lines }
}

const entryOf = (site: FakeSite, number: number, collection = "posts") =>
  site.entries.get(`${collection}/wp-${MARK}-${number}`)
const idOf = (site: FakeSite, name: string) => [...site.files.values()].find((file) => file.name === name)!.id
const link = (href: string, text: string) => ["a", { href }, text]
/** What a site holds, the ids of its files as their names, which a stopped run may have numbered. */
function stateOf({ entries, redirects, files }: FakeSite): string {
  const ready = [...files.values()].filter((file) => file.isReady)
  const named = (name: string) => name.replace("-2.", ".")
  const state = {
    entries: [...entries.values()].sort((one, two) => (one.id < two.id ? -1 : 1)),
    redirects: [...redirects].sort(),
    files: ready.map(({ name, folder, alt }) => [named(name), folder, alt]).sort(),
  }
  return ready.reduce(
    (text, { id, name }) => text.replaceAll(`"${id}"`, named(name)).replaceAll(`/${id}"`, named(name)),
    JSON.stringify(state),
  )
}

test("writes the posts, pages, media and redirects of an export, each as it was on the old site", async () => {
  const site = fakeSite()
  const { code, lines } = await run(site)
  expect(code).toBe(0)
  expect([...site.files.values()].map(({ name, folder, type, alt }) => [name, folder, type, alt])).toEqual([
    [PHOTO, "wordpress/old.example.com/2024/05", "image/png", "A lake"],
    [COVER, "wordpress/old.example.com/2024/05", "image/png", null],
  ])
  expect(entryOf(site, 10)).toEqual({
    collection: "posts",
    id: `wp-${MARK}-10`,
    path: "/posts/hello",
    data: {
      title: "Hello & welcome",
      description: "A short text",
      date: "2024-05-01T09:00:00.000Z",
      author: "Ada Writer",
      categories: ["News"],
      tags: ["Lake"],
      image: idOf(site, COVER),
    },
    body: [
      "root",
      {},
      ["p", {}, "Look at ", link("/about#us", "us"), " and ", link("/posts/later", "later"), "."],
      ["p", {}, ["img", { src: `/_hamur/cms/media/${idOf(site, PHOTO)}`, alt: "A lake" }]],
      ["p", {}, ["img", { src: "https://elsewhere.example/x.png", alt: "X" }]],
      ["p", {}, '[contact-form id="1"]'],
    ],
    status: "published",
    version: 2,
    at: "2024-05-01T09:00:00.000Z",
  })
  const places = [...site.entries.values()].map(({ collection, path, status, at }) => [collection, path, status, at])
  const there = "2024-04-01T09:00:00.000Z"
  expect(places).toEqual([
    ["pages", "/", "published", there],
    ["pages", "/about", "published", there],
    ["pages", "/about/team", "published", there],
    ["posts", "/posts/hello", "published", "2024-05-01T09:00:00.000Z"],
    ["posts", "/posts/later", "scheduled", "2998-12-31T21:00:00.000Z"],
    ["posts", null, "draft", undefined],
    ["posts", "/posts/secret", "draft", undefined],
    ["posts", "/posts/old", "trash", undefined],
    // The export has no UTC date of this one, so it is the three hours of the others that count.
    ["posts", "/posts/second", "published", "2024-05-01T21:00:00.000Z"],
  ])
  expect(entryOf(site, 2, "pages")!.body).toEqual([
    "root",
    {},
    ["p", {}, "Notes from a lake."],
    ["p", {}, '[acme/form title="Write to us"]'],
    ["p", {}, "Saved once."],
  ])
  expect(entryOf(site, 12)!.data).toEqual({ title: "Idea", author: "Ada Writer" })
  expect([...site.redirects]).toEqual([
    ["/2024/05/hello", "/posts/hello"],
    ["/2024/05/second", "/posts/second"],
  ])
  expect(lines).toEqual([
    "posts: 2 published, 1 scheduled, 2 as drafts, 1 in the trash",
    "pages: 3 published",
    'draft, since it was private: 1 entry, first "Secret"',
    "media: 1 picture of other sites stay at their address",
    "redirects: 2 old addresses",
    "no redirect: 1 old address with a query, such as ?p=12; a redirect answers a path",
    "authors: Ada Writer in the field author; no account is made",
    'shortcode [contact-form]: 1 left as text, first in "Hello & welcome"',
    'block acme/form: 1 left as text, first in "About"',
    'taken out of the text: event handler (1), first in "Hello & welcome"',
    'taken out of the text: script (1), first in "Hello & welcome"',
    "left out: 1 comment",
    "left out: the custom fields of 1 entry",
    "left out: 1 of the type nav_menu_item",
    "left out: 1 of the type product; --map product=<collection> imports them",
    "imported 6 posts, 3 pages, 2 media; 1 shortcode left as text",
  ])
})

test("a second run writes nothing and counts what is there", async () => {
  const site = fakeSite()
  await run(site)
  const before = stateOf(site)
  site.calls.length = 0
  const { code, lines } = await run(site)
  expect([code, lines.at(-1)]).toEqual([0, "imported 0 posts, 0 pages, 0 media; skipped 11 (exists)"])
  expect(stateOf(site)).toBe(before)
  const writes = site.calls.filter((call) => !call.startsWith("GET"))
  expect(writes).toEqual(["POST /api/_cms/posts"])
})

test("a run that stops at any request is finished by the next, and a lost answer makes no double", async () => {
  const whole = fakeSite()
  await run(whole)
  const expected = stateOf(whole)
  for (let at = 0; at < whole.calls.length; at++) {
    const stopped = fakeSite()
    stopped.stopAt = at
    await expect(run(stopped)).rejects.toThrow("did not answer: the line is down; run the import again to go on")
    stopped.stopAt = Infinity
    await run(stopped)
    expect([at, stateOf(stopped)]).toEqual([at, expected])

    const lossy = fakeSite()
    lossy.loseAt = at + 1
    await run(lossy)
    expect([at, stateOf(lossy)]).toEqual([at, expected])
  }
})

test("a dry run says the same and asks nobody", async () => {
  const send: Send = async (url) => Promise.reject(new Error(`asked ${url}`))
  const { code, lines } = await run(undefined, { send })
  expect(code).toBe(0)
  expect(lines).toContain("posts: 2 published, 1 scheduled, 2 as drafts, 1 in the trash")
  expect(lines).toContain("redirects: 2 old addresses")
  expect(lines.at(-1)).toBe("would import 6 posts, 3 pages, 2 media; 1 shortcode left as text")
})

test("an entry the site refuses is named and the others go on; its exit code is 1", async () => {
  const site = fakeSite()
  const send = site.send
  site.send = async (url, init) =>
    typeof init.body === "string" && init.body.includes('"title":"Second"')
      ? refusal(422, "posts: summary: Required")
      : send(url, init)
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines[0]).toBe('not imported: "Second" (post 15): posts: summary: Required')
  expect(lines.at(-1)).toBe("imported 5 posts, 3 pages, 2 media; 1 not imported; 1 shortcode left as text")
  expect([...site.redirects.keys()]).toEqual(["/2024/05/hello"])
})

test("a file that cannot be fetched is named, and the text keeps its old address", async () => {
  const site = fakeSite()
  const { code, lines } = await run(site, { send: async () => new Response("<html>", { status: 200 }) })
  expect(code).toBe(1)
  expect(lines[0]).toBe(`left out: https://${UPLOADS}/photo.jpg is no picture, video, audio or PDF by its content`)
  expect(lines).toContain("media: 2 files left out; the texts name them at the old address")
  const { body, data } = entryOf(site, 10)!
  expect((body as unknown[])[3]).toEqual(["p", {}, ["img", { src: `https://${UPLOADS}/photo.jpg`, alt: "" }]])
  expect(data.image).toBeUndefined()
  expect(site.files.size).toBe(0)
})

const noFiles: Send = async () => new Response("gone", { status: 404 })

test("a second run gives an entry the files the first could not fetch, and an entry that has them all is whole", async () => {
  const [whole, site] = [fakeSite(), fakeSite()]
  await run(whole)
  await run(site, { send: noFiles })
  const { code, lines } = await run(site)
  expect(code).toBe(0)
  expect(lines).toContain("media: 1 entry of an earlier run got the files missing then")
  expect(entryOf(site, 10)!.version).toBe(3)
  entryOf(site, 10)!.version = 2
  expect(stateOf(site)).toBe(stateOf(whole))
})

test("a second run publishes a draft of a stopped one before it gives it its files", async () => {
  const site = fakeSite()
  await run(site, { send: noFiles })
  const entry = entryOf(site, 10)!
  Object.assign(entry, { status: "draft", version: 1 })
  site.calls.length = 0
  await run(site)
  const path = `/api/_cms/posts/wp-${MARK}-10`
  const writes = site.calls.filter((call) => call.includes(path) && !call.startsWith("GET"))
  expect(writes).toEqual([`POST ${path}/publish`, `PATCH ${path}`])
  expect(entry.data.image).toBe(idOf(site, COVER))
})

test("an entry the site does not take its missing files into is named; the exit code is 1", async () => {
  const site = fakeSite()
  await run(site, { send: noFiles })
  const send = site.send
  site.send = async (url, init) => (init.method === "PATCH" ? refusal(403, "Forbidden") : send(url, init))
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines[0]).toBe('still without its files: "Hello & welcome" (post 10): Forbidden')
  expect(lines.at(-1)).toBe("imported 0 posts, 0 pages, 2 media; skipped 9 (exists)")
})

test("an upload whose storage does not answer is cancelled before the import ends", async () => {
  const site = fakeSite()
  const send = site.send
  site.send = async (url, init) =>
    init.method === "PUT" ? Promise.reject(new Error("the storage is down")) : send(url, init)
  await expect(run(site)).rejects.toThrow("did not answer: the storage is down")
  expect(site.files.size).toBe(0)
})

test("a second run leaves what an editor changed or emptied as it is", async () => {
  const site = fakeSite()
  await run(site, { send: noFiles })
  const entry = entryOf(site, 10)!
  const root = entry.body as unknown[]
  root.push(["p", {}, "A line of the editor"])
  entry.version = 3
  const before = structuredClone(entry)
  await run(site)
  expect(entryOf(site, 10)).toEqual(before)

  const cleared = fakeSite()
  await run(cleared)
  const own = entryOf(cleared, 10)!
  delete own.data.image
  own.version = 3
  cleared.files.get(idOf(cleared, PHOTO))!.alt = null
  const state = stateOf(cleared)
  await run(cleared)
  expect(stateOf(cleared)).toBe(state)
})

test("a second run publishes a draft no one wrote since the import, and none that was sent back from a review or unpublished", async () => {
  const site = fakeSite()
  await run(site)
  const [stopped, sentBack, unpublished] = [entryOf(site, 10)!, entryOf(site, 11)!, entryOf(site, 15)!]
  Object.assign(stopped, { status: "draft", version: 1 })
  delete stopped.at
  Object.assign(sentBack, { status: "draft", version: 3 })
  delete sentBack.at
  Object.assign(unpublished, { status: "draft", version: 3 })
  const { lines } = await run(site)
  expect([stopped, sentBack, unpublished].map(({ status, version }) => [status, version])).toEqual([
    ["published", 2],
    ["draft", 3],
    ["draft", 3],
  ])
  expect(lines.at(-1)).toBe("imported 1 posts, 0 pages, 0 media; skipped 10 (exists)")
})

test("a draft under the id of an entry that holds another text is not published", async () => {
  const site = fakeSite()
  await run(site)
  const entry = entryOf(site, 10)!
  Object.assign(entry, { status: "draft", version: 1, body: ["root", {}, ["p", {}, "Not of the export"]] })
  await run(site)
  expect([entry.status, entry.version]).toEqual(["draft", 1])
})

test("no redirect takes the place of another or of a page of the app; each is named", async () => {
  const site = fakeSite()
  site.redirects.set("/2024/05/hello", "/landing")
  site.pages.set("/2024/05/second", 200)
  const { code, lines } = await run(site)
  expect(code).toBe(0)
  expect([...site.redirects]).toEqual([["/2024/05/hello", "/landing"]])
  expect(lines).toContain("no redirect from /2024/05/hello: the site answers it already (301)")
  expect(lines).toContain("no redirect from /2024/05/second: the site answers it already (200)")
  expect(site.calls).not.toContain("POST /admin/api/redirects")
})

test("pictures whose address differs by its query alone are two files", async () => {
  const site = fakeSite()
  const src = (name: string) => `https://old.example.com/thumb.php?src=/${name}.jpg&w=300`
  const pictures = ["a", "b"].map((name) => `<img src="${src(name)}" alt="${name}">`).join("")
  const text = (await EXPORT.text()).replace("Again.", () => pictures)
  const asked: string[] = []
  const send: Send = async (url) => {
    asked.push(url)
    return new Response(PICTURE)
  }
  await run(site, { text, send })
  expect(asked).toContain(src("a"))
  expect(asked).toContain(src("b"))
  expect([...site.files.values()].filter(({ name }) => name.startsWith("thumb-"))).toHaveLength(2)
})

test("a file put in the trash of the library stays there and is not uploaded again", async () => {
  const site = fakeSite()
  await run(site)
  site.files.get(idOf(site, PHOTO))!.isTrashed = true
  const { lines } = await run(site)
  expect(lines[0]).toBe(`left out: https://${UPLOADS}/photo.jpg is in the trash of the library`)
  expect(site.files.size).toBe(2)
})

test("types, paths and fields follow the options and the schema of the collection", async () => {
  const site = fakeSite()
  site.schema = {
    type: "object",
    additionalProperties: false,
    properties: {
      title: { type: "string" },
      date: { type: "string", format: "date" },
      photo: { type: "string", "x-hamur-cms": "media" },
    },
  }
  const types = new Map([...TYPES, ["product", "posts"] as const])
  const { code, lines } = await run(site, { types, prefixes: new Map([["posts", "/blog"]]) })
  expect(code).toBe(0)
  const { path, data } = entryOf(site, 10)!
  expect([path, data]).toEqual([
    "/blog/hello",
    { title: "Hello & welcome", date: "2024-05-01", photo: idOf(site, COVER) },
  ])
  // Its moment is still the first of May in UTC; the old site showed the second.
  expect(entryOf(site, 15)!.data.date).toBe("2024-05-02")
  expect(entryOf(site, 22)!.path).toBe("/blog/boat")
  expect(lines).toContain('left out: posts has no field categories; 1, first in "Hello & welcome"')
  await expect(run(site, { types: new Map([["post", "articles"]]) })).rejects.toThrow(
    'has no collection of pages named "articles"; it has posts, pages. Name one with --map',
  )
  await expect(run(site, { types: new Map([["post", "facts"]]) })).rejects.toThrow('named "facts"')
})

test("a file that is no export, or is cut off, is refused before anything is written", async () => {
  const site = fakeSite()
  const text = await EXPORT.text()
  const refused: Array<[string, string]> = [
    [text.slice(0, -40), "the file is cut off"],
    ["<rss><channel><item></item></channel></rss>", "is not a WordPress export (WXR)"],
    ["<html></html>", "is not a WordPress export (WXR)"],
    [text.replace("<rss", '<!DOCTYPE rss [<!ENTITY a SYSTEM "file:///etc/passwd">]><rss'), "document type declaration"],
  ]
  for (const [given, message] of refused) await expect(run(site, { text: given })).rejects.toThrow(message)
  expect(site.calls).toEqual([])
})

test("a title and the name of the file cannot write to the terminal", async () => {
  const command = { format: "wxr", file: "/none/\u001b[2J.xml", dryRun: true, out: () => {} }
  await expect(importSite(command, "/admin", oldSite)).rejects.toThrow("/none/\\u001b[2J.xml is not there")
  const text = (await EXPORT.text()).replace("<![CDATA[Secret]]>", "<![CDATA[Se\u009b2J\u007fcret&#27;[2J]]>")
  const { lines } = await run(undefined, { text })
  expect(lines.find((line) => line.startsWith("draft, since"))).toBe(
    'draft, since it was private: 1 entry, first "Se\\u009b2J\\u007fcret[2J"',
  )
})
