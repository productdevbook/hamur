import { expect, test } from "bun:test"
import { png } from "../../../../tests/utils/png.ts"
import { archiveOf, type ArchiveParts } from "../../tests/archive.ts"
import { fakeSite, refusal, stateOf, type FakeSite } from "../../tests/fake-site.ts"
import { FILE_HASH } from "../server/mixed.ts"
import { importArchive } from "./archive.ts"
import { createSite } from "./site.ts"
import { tarBytes } from "./untar.ts"

const CAT = "11111111-1111-4111-8111-111111111111"
const DOG = "22222222-2222-4222-8222-222222222222"
const PICTURE = png(8, 4)
const AT = "2024-05-01T09:00:00.000Z"
const LATER = "2998-01-01T00:00:00.000Z"

const entry = (id: string, more: Record<string, unknown> = {}) => ({
  tenant_id: "a",
  collection: "posts",
  id,
  locale: "",
  path: `/posts/${id}`,
  status: "published",
  data: { title: id },
  body: ["root", {}, ["p", {}, id]],
  published_at: AT,
  unpublish_at: null,
  trashed_at: null,
  hidden: 0,
  review: null,
  ...more,
})
const file = (id: string, name: string, more: Record<string, unknown> = {}) => ({
  id,
  name,
  folder: "pets",
  type: "image/png",
  status: "ready",
  alt: null,
  focal_x: null,
  focal_y: null,
  trashed_at: null,
  ...more,
})

const TABLES: Record<string, unknown[]> = {
  cms_tenants: [
    {
      id: "a",
      settings: {
        timeZone: "Europe/Istanbul",
        mailFrom: "a@example.com",
        webhooks: [{ id: "w", url: "https://x.example" }],
      },
    },
  ],
  cms_memberships: [{ user_id: "ada", role: "admin" }],
  cms_collections: [{ name: "events", type: "data", singleton: 0, schema: { type: "object" } }],
  cms_entries: [
    entry("fair", { collection: "events", path: null, data: { title: "Fair", picture: CAT }, body: null }),
    entry("a-merhaba", { locale: "tr", translation_of: "hello" }),
    entry("draft", { status: "draft", published_at: null, review: "asked" }),
    entry("edit", { data: { title: "Edit", [FILE_HASH]: "1" } }),
    entry("gone", { status: "draft", published_at: null, trashed_at: AT }),
    entry("hello", {
      data: { title: "Hello", image: CAT },
      body: ["root", {}, ["p", {}, ["img", { src: `/_hamur/cms/media/${CAT}.3.png`, alt: "A cat" }]]],
    }),
    entry("later", { status: "scheduled", published_at: LATER, unpublish_at: "2999-01-01T00:00:00.000Z" }),
    entry("old", { status: "archived" }),
  ],
  cms_revisions: [{ version: 1 }, { version: 2 }],
  cms_media: [
    file(CAT, "cat.png", { alt: "A cat", focal_x: 0.25, focal_y: 1 }),
    file(DOG, "dog.png", { trashed_at: AT }),
    file("33333333-3333-4333-8333-333333333333", "half.png", { status: "pending" }),
  ],
  cms_menus: [
    {
      id: "main",
      name: "main",
      items: [
        { label: "Hello", entry: "posts/hello" },
        { label: "Cat", url: `/_hamur/cms/media/${CAT}.3.png` },
      ],
    },
  ],
  cms_redirects: [
    { from_path: "/alt", to_path: "/posts/hello", status: 302, source: "manual", collection: null, entry_id: null },
    { from_path: "/eski", to_path: null, status: 301, source: "slug", collection: "posts", entry_id: "hello" },
  ],
  cms_audit: [{ id: "one", action: "update" }],
}
const PARTS: ArchiveParts = { tables: TABLES, media: { [`${CAT}.png`]: PICTURE, [`${DOG}.png`]: PICTURE } }

async function run(
  to: FakeSite | undefined,
  parts: ArchiveParts | Blob = PARTS,
): Promise<{ code: number; lines: string[] }> {
  const lines: string[] = []
  const fail = (problem: string) => new Error(problem)
  const blob = parts instanceof Blob ? parts : await archiveOf(parts)
  const code = await importArchive({
    read: () => tarBytes(blob, fail),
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
    out: (line) => void lines.push(line),
    failFile: fail,
    failSite: fail,
  })
  return { code, lines }
}

const withRows = (table: string, rows: unknown[]): ArchiveParts => ({ ...PARTS, tables: { ...TABLES, [table]: rows } })

test("writes the collections, files, entries, menus, redirects and settings, each file under a new id", async () => {
  const site = fakeSite()
  const { code, lines } = await run(site)
  expect(lines).toEqual([
    "left out: the settings mailFrom, webhooks; set them on the site",
    "settings: timeZone",
    "events: 1 published",
    "posts: 2 published, 1 scheduled, 2 as drafts, 1 in the trash",
    "draft, since it was archived: 1 entry, first posts/old",
    "menus: 1",
    "redirects: 2",
    "left out: 1 edit of an entry that is a file; the app has the files",
    "left out: 1 file in the trash",
    "left out: 1 request for a review",
    "left out: 1 publish date of an entry that is not public",
    "left out: 2 revisions; the history of each entry starts anew",
    "left out: 1 row of the audit log; the site logs the import as the user of the token",
    "left out: 1 member; invite them on the site",
    "imported 1 events, 6 posts, 1 media",
  ])
  expect(code).toBe(0)
  expect(site.collections).toEqual([{ name: "events", type: "data", singleton: false, schema: { type: "object" } }])
  const [cat, ...others] = [...site.files.values()]
  expect(others).toEqual([])
  expect(cat).toMatchObject({ name: "cat.png", folder: "pets", alt: "A cat", focal: { x: 0.25, y: 1 } })
  expect(cat!.content).toEqual(PICTURE)
  expect(site.entries.get("posts/hello")).toMatchObject({
    path: "/posts/hello",
    data: { title: "Hello", image: cat!.id },
    body: ["root", {}, ["p", {}, ["img", { src: `/_hamur/cms/media/${cat!.id}.1.png`, alt: "A cat" }]]],
    status: "published",
    at: AT,
  })
  expect(site.entries.get("events/fair")!.data.picture).toBe(cat!.id)
  expect(site.entries.get("posts/later")).toMatchObject({ at: LATER, until: "2999-01-01T00:00:00.000Z" })
  expect(site.entries.get("posts/a-merhaba")).toMatchObject({ locale: "tr", translationOf: "hello" })
  expect([...site.entries.keys()].at(-1)).toBe("posts/a-merhaba")
  expect(site.entries.has("posts/edit")).toBe(false)
  expect(site.menus.get("main")).toEqual([
    { label: "Hello", entry: "posts/hello" },
    { label: "Cat", url: `/_hamur/cms/media/${cat!.id}.1.png` },
  ])
  expect([...site.redirects]).toEqual([
    ["/alt", "/posts/hello"],
    ["/eski", "/posts/hello"],
  ])
  expect(site.settings).toEqual({ version: 1, feeds: [], localeFallback: false, timeZone: "Europe/Istanbul" })
  expect(stateOf(site)).not.toContain(CAT)
})

test("a second run writes nothing, and a dry run asks nobody", async () => {
  const site = fakeSite()
  await run(site)
  const before = stateOf(site)
  const { code, lines } = await run(site)
  expect([code, lines.at(-1)]).toEqual([0, "imported 0 events, 0 posts, 0 media; skipped 8 (exists)"])
  expect(lines).toContain("kept: the menu main of the site")
  expect(stateOf(site)).toBe(before)
  expect(site.files.size).toBe(1)
  expect((await run(undefined)).lines.at(-1)).toBe("would import 1 events, 6 posts, 1 media")
})

test("a run that stops at any request is finished by the next", async () => {
  const whole = fakeSite()
  await run(whole)
  const expected = stateOf(whole)
  const blob = await archiveOf(PARTS)
  for (let at = 0; at < whole.calls.length; at++) {
    const stopped = fakeSite()
    stopped.stopAt = at
    await expect(run(stopped, blob)).rejects.toThrow("did not answer: the line is down; run the import again to go on")
    stopped.stopAt = Infinity
    await run(stopped, blob)
    expect([at, stateOf(stopped)]).toEqual([at, expected])
  }
})

test("what a site has already stays, and what cannot come beside it is named", async () => {
  const site = fakeSite()
  site.menus.set("main", [])
  site.settings.timeZone = "Asia/Tokyo"
  site.pages.set("/alt", 200)
  site.entries.set("posts/mine", {
    collection: "posts",
    id: "mine",
    path: "/posts/hello",
    data: { title: "Mine" },
    body: null,
    status: "published",
    version: 2,
  })
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines).toContain("not imported: posts/hello: /posts/hello is the path of another entry")
  expect(lines).toContain("kept: the menu main of the site")
  expect(lines).toContain("kept: the settings timeZone of the site")
  expect(lines).toContain("no redirect from /alt: the site answers it already (200)")
  expect(site.menus.get("main")).toEqual([])
  expect(site.settings.timeZone).toBe("Asia/Tokyo")
  expect(site.entries.get("posts/mine")!.data).toEqual({ title: "Mine" })
})

test("two files of one name are two, and one whose bytes the archive lacks is named", async () => {
  const twice = withRows("cms_media", [
    file(CAT, "cat.png"),
    file(DOG, "cat.png"),
    file(crypto.randomUUID(), "lost.png"),
  ])
  const site = fakeSite()
  const { code, lines } = await run(site, twice)
  expect(code).toBe(1)
  expect(lines).toContain("left out: lost.png: the archive does not have its bytes")
  expect([...site.files.values()].map(({ name }) => name)).toEqual(["cat.png", "cat-2.png"])
  await run(site, twice)
  expect(site.files.size).toBe(2)
})

test("a translation that the site takes no link of is written without it, and said", async () => {
  const site = fakeSite()
  const send = site.send
  site.send = async (url, init) =>
    typeof init.body === "string" && init.body.includes('"translationOf"')
      ? refusal(409, "Translations need @hamur/i18n in the app")
      : send(url, init)
  const { code, lines } = await run(site)
  expect(code).toBe(0)
  expect(lines).toContain("no translation of hello any more: posts/a-merhaba: Translations need @hamur/i18n in the app")
  expect(site.entries.get("posts/a-merhaba")!.translationOf).toBeUndefined()
})

test("a plan that is full names the first entries it refuses and counts the rest", async () => {
  const site = fakeSite()
  const send = site.send
  const full = "This site's plan allows 1 entries. Delete some or change the plan."
  site.send = async (url, init) =>
    init.method === "POST" && url.endsWith("/api/_cms/posts") ? refusal(403, full) : send(url, init)
  const rows = Array.from({ length: 8 }, (_, at) => entry(`e${at}`))
  const { code, lines } = await run(site, { tables: { cms_entries: rows } })
  expect(code).toBe(1)
  expect(lines.filter((line) => line.startsWith("not imported: posts/"))).toHaveLength(5)
  expect(lines).toContain(`not imported: 3 more: ${full}`)
  expect(lines.at(-1)).toBe("imported 0 posts, 0 media; 8 not imported")
})

test("an archive that is damaged, of a later format or of something else is refused before the site is asked anything", async () => {
  const good = new Uint8Array(await (await archiveOf(PARTS)).arrayBuffer())
  const refused: Array<[ArchiveParts | Blob, string]> = [
    [{ ...PARTS, format: { format: 2 } }, "was made by a later version of @hamur/cms (format 2, this one reads 1)"],
    [{ ...PARTS, format: {} }, "is damaged: export.json names no format"],
    [{ ...PARTS, format: { format: 1, read: { posts: 1 } } }, "export.json does not say who reads each collection"],
    [{ tables: { cms_media: [] } }, "is no archive of hamur cms export: it has no tables/cms_entries.jsonl"],
    [withRows("cms_entries", [1]), "is damaged: tables/cms_entries.jsonl line 1 is no row"],
    [withRows("cms_entries", [entry("a"), entry("b", { data: null })]), "tables/cms_entries.jsonl line 2 has no data"],
    [withRows("cms_entries", [entry("a", { id: 1 })]), "tables/cms_entries.jsonl line 1 has no text in id"],
    [new Blob([good.slice(0, -100)]), "is damaged or cut short"],
    [new Blob(["no archive"]), "is cut short"],
  ]
  const site = fakeSite()
  for (const [parts, message] of refused) await expect(run(site, parts)).rejects.toThrow(message)
  expect(site.calls).toEqual([])
  expect((await run(undefined, { ...PARTS, format: null })).code).toBe(0)
})

test("a document the site would refuse, and a collection it lacks, are named", async () => {
  const site = fakeSite()
  const bad = entry("bad", { body: ["div", {}] })
  const { code, lines } = await run(site, { tables: { cms_entries: [bad, entry("good")] } })
  expect(code).toBe(1)
  expect(lines[0]).toStartWith("not imported: posts/bad: ")
  expect([...site.entries.keys()]).toEqual(["posts/good"])
  const missing = fakeSite()
  await expect(run(missing, { tables: { cms_entries: [entry("a", { collection: "news" })] } })).rejects.toThrow(
    'has no collection named "news", of which the archive has 1 entry; add it to the content.config.ts',
  )
  expect(missing.calls).toEqual(["GET /admin/api/collections"])
})

test("a file the site refused comes into what names it by a later run, and every run before it fails", async () => {
  const site = fakeSite()
  const send = site.send
  let isFull = true
  site.send = async (url, init) =>
    isFull && init.method === "POST" && url.endsWith("/api/_cms/media") ? refusal(403, "no room") : send(url, init)
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines).toContain("not imported: the menu main: it names a file that is left out")
  expect(site.menus.size).toBe(0)
  expect((await run(site)).code).toBe(1)
  isFull = false
  const mended = await run(site)
  expect(mended.code).toBe(0)
  expect(mended.lines).toContain("media: 2 entries of an earlier run got the files missing then")
  expect(mended.lines.filter((line) => line.startsWith("kept: "))).toEqual([])
  expect(stateOf(site)).not.toContain(CAT)
  const [cat] = [...site.files.values()]
  expect(site.entries.get("posts/hello")!.data).toEqual({ title: "Hello", image: cat!.id })
  expect(JSON.stringify(site.menus.get("main"))).toContain(cat!.id)
  const after = stateOf(site)
  expect((await run(site)).code).toBe(0)
  expect(stateOf(site)).toBe(after)
})

test("a setting the site refuses costs no other", async () => {
  const site = fakeSite()
  const send = site.send
  site.send = async (url, init) =>
    typeof init.body === "string" && init.body.includes('"feeds"') ? refusal(400, "no such feed") : send(url, init)
  const settings = { feeds: [{ path: "/feed.xml" }], timeZone: "Europe/Istanbul", localeFallback: true }
  const given = withRows("cms_tenants", [{ id: "a", settings }])
  const { code, lines } = await run(site, given)
  expect(code).toBe(1)
  expect(lines).toContain("not imported: the setting feeds: no such feed")
  expect(lines).toContain("settings: timeZone, localeFallback")
  expect(site.settings).toEqual({ version: 2, feeds: [], timeZone: "Europe/Istanbul", localeFallback: true })
})

test("a site that links no translations loses neither a link nor the locale fallback without a word", async () => {
  const site = fakeSite()
  delete site.settings.localeFallback
  const settings = { timeZone: "Europe/Istanbul", localeFallback: true }
  const { code, lines } = await run(site, withRows("cms_tenants", [{ id: "a", settings }]))
  expect(code).toBe(0)
  expect(lines).toContain("no translation of hello any more: posts/a-merhaba: the site links no translations")
  expect(lines).toContain("left out: the setting localeFallback, which needs @hamur/i18n in the app")
  expect(site.entries.get("posts/a-merhaba")!.translationOf).toBeUndefined()
  expect(site.settings.timeZone).toBe("Europe/Istanbul")
})

test("a redirect whose path could name another host is refused before the site is asked anything", async () => {
  const site = fakeSite()
  for (const from_path of ["@evil.example/", ".evil.example/"]) {
    const row = { from_path, to_path: "/a", status: 301, source: "manual", collection: null, entry_id: null }
    await expect(run(site, withRows("cms_redirects", [row]))).rejects.toThrow("has no path in from_path")
  }
  expect(site.calls).toEqual([])
})

test("a redirect to an entry whose path has a ? or a # leads to the entry", async () => {
  const site = fakeSite()
  const slug = { from_path: "/old", to_path: null, status: 301, source: "slug", collection: "posts", entry_id: "why" }
  await run(site, {
    tables: { cms_entries: [entry("why", { path: "/posts/why? #1" })], cms_redirects: [slug] },
  })
  expect(site.redirects.get("/old")).toBe("/posts/why%3F%20%231")
})

test("a redirect to a translation leads to its page in its locale, and one that is out of date is named", async () => {
  const site = fakeSite()
  const slug = { from_path: "/tr/eski", to_path: null, status: 301, source: "slug", collection: "posts" }
  const { code, lines } = await run(site, {
    tables: {
      cms_entries: [
        entry("merhaba", { locale: "tr", translation_of: "hello", content_at: AT }),
        entry("salut", { locale: "fr", translation_of: "hello", content_at: LATER }),
        entry("hello", { content_at: "2024-05-02T09:00:00.000Z" }),
      ],
      cms_redirects: [{ ...slug, entry_id: "merhaba" }],
    },
  })
  expect(code).toBe(0)
  expect(site.redirects.get("/tr/eski")).toBe("/tr/posts/merhaba")
  expect(lines).toContain("out of date: 1 translation, which the site does not mark, first posts/merhaba")
})

test("no redirect to an entry of a collection that not everyone reads, in the archive or on the site, is written", async () => {
  const slug = { to_path: null, status: 301, source: "slug" }
  const guides = { name: "guides", type: "page", singleton: 0, schema: { type: "object" }, read_by: "signedIn" }
  const parts: ArchiveParts = {
    tables: {
      cms_collections: [guides],
      cms_entries: [entry("hello"), entry("secret-plan", { collection: "guides", path: "/guides/secret-plan" })],
      cms_redirects: [
        { ...slug, from_path: "/guides/old", collection: "guides", entry_id: "secret-plan" },
        { ...slug, from_path: "/eski", collection: "posts", entry_id: "hello" },
      ],
    },
  }
  const left = (from: string, collection: string) =>
    `no redirect from ${from}: not everyone reads the collection ${collection} of the entry it leads to`
  const site = fakeSite()
  const { code, lines } = await run(site, parts)
  expect(code).toBe(0)
  expect(lines).toContain(left("/guides/old", "guides"))
  expect([...site.redirects]).toEqual([["/eski", "/posts/hello"]])
  expect((await run(undefined, parts)).lines).toContain(left("/guides/old", "guides"))

  const closed = fakeSite()
  closed.read = "policy"
  expect((await run(closed, parts)).lines).toContain(left("/eski", "posts"))
  expect([...closed.redirects]).toEqual([])
})

test("a collection of an older export is made with the schema of today", async () => {
  const site = fakeSite()
  const of = (type: string) => ({ type: "object", properties: { text: { type, "x-hamur-cms": "markdown" } } })
  const schema = of("object")
  await run(site, withRows("cms_collections", [{ name: "events", type: "data", singleton: 0, schema }]))
  expect(site.collections[0]!.schema).toEqual(of("array"))
})

test("a collection that not everyone reads is made closed, and is never written into one with more readers", async () => {
  const rows = (read_by?: string) =>
    withRows("cms_collections", [
      { name: "events", type: "data", singleton: 0, schema: { type: "object" }, ...(read_by ? { read_by } : {}) },
    ])
  const withNewFirst = (read_by: string) =>
    withRows(
      "cms_collections",
      ["alpha", "events"].map((name) => ({ name, type: "data", singleton: 0, schema: { type: "object" }, read_by })),
    )
  const site = fakeSite()
  await run(site, rows("signedIn"))
  const made = { name: "events", type: "data", singleton: false, schema: { type: "object" } }
  expect(site.collections).toEqual([{ ...made, read: "signedIn" }])
  expect((await run(site, rows("signedIn"))).code).toBe(0)

  const old = fakeSite()
  await run(old, rows())
  expect(old.collections).toEqual([made])
  for (const [own, archived] of [
    [undefined, "signedIn"],
    ["signedIn", "policy"],
    ["members", "members2"],
  ]) {
    const open = fakeSite()
    open.collections.push({ ...made, ...(own ? { read: own } : {}) })
    await expect(run(open, withNewFirst(archived!))).rejects.toThrow(
      `opens the collection "events" to more readers than the archive: its read is "${own ?? "everyone"}", that of the archive "${archived}"; change it in the admin and run the import again`,
    )
    expect(open.calls).toEqual(["GET /admin/api/collections"])
  }
  const closed = fakeSite()
  closed.collections.push({ ...made, read: "policy" })
  expect((await run(closed, rows("signedIn"))).code).toBe(0)
  expect(closed.collections).toEqual([{ ...made, read: "policy" }])
})

test("a collection of the app that the new site shows to more readers stops the import before it writes", async () => {
  const slug = {
    from_path: "/eski",
    to_path: null,
    status: 301,
    source: "slug",
    collection: "posts",
    entry_id: "hello",
  }
  const parts = (read?: object): ArchiveParts => ({
    tables: { cms_entries: [entry("hello")], cms_redirects: [slug] },
    format: { format: 1, ...(read ? { read } : {}) },
  })
  for (const [own, archived] of [
    [undefined, "policy"],
    ["signedIn", "policy"],
    ["everyone", "signedIn"],
  ]) {
    const site = fakeSite()
    site.read = own
    await expect(run(site, parts({ posts: archived }))).rejects.toThrow(
      `opens the collection "posts" to more readers than the archive: its read is "${own ?? "everyone"}", that of the archive "${archived}"; change it in the content.config.ts of the app and run the import again`,
    )
    expect(site.calls).toEqual(["GET /admin/api/collections"])
  }
  const left = "no redirect from /eski: not everyone reads the collection posts of the entry it leads to"
  const closed = fakeSite()
  closed.read = "signedIn"
  expect((await run(closed, parts({ posts: "signedIn" }))).lines).toContain(left)
  expect([...closed.redirects]).toEqual([])
  expect((await run(undefined, parts({ posts: "signedIn" }))).lines).toContain(left)

  const unknown =
    "who reads posts is not in the archive: check that the site does not show it to more readers than the old one"
  expect((await run(fakeSite(), parts())).lines).toContain(unknown)
  expect((await run(undefined, parts({}))).lines).toContain(unknown)
  const guarded = fakeSite()
  guarded.read = "policy"
  expect((await run(guarded, parts())).lines).not.toContain(unknown)
  expect((await run(fakeSite(), parts({ posts: "everyone" }))).lines).not.toContain(unknown)
})

test("a file an earlier run left out does not take the one whose own name looks like its second", async () => {
  const given = withRows("cms_media", [file(CAT, "cat.png", { alt: "one" }), file(DOG, "cat-2.png", { alt: "two" })])
  const site = fakeSite()
  const send = site.send
  let isFull = true
  site.send = async (url, init) =>
    isFull && typeof init.body === "string" && init.body.includes('"name":"cat.png"')
      ? refusal(403, "no room")
      : send(url, init)
  expect((await run(site, given)).code).toBe(1)
  isFull = false
  expect((await run(site, given)).code).toBe(0)
  expect([...site.files.values()].map(({ name, alt }) => [name, alt])).toEqual([
    ["cat-2.png", "two"],
    ["cat.png", "one"],
  ])
})

test("a draft at another path is not published, though it says the same", async () => {
  const site = fakeSite()
  const { id, data, body } = entry("hello")
  const draft = { collection: "posts", id, path: "/private-note", data, body, status: "draft", version: 1 }
  site.entries.set("posts/hello", draft)
  const { lines } = await run(site, { tables: { cms_entries: [entry("hello")] } })
  expect(site.entries.get("posts/hello")).toMatchObject({ path: "/private-note", status: "draft", version: 1 })
  expect(lines).toContain("kept: 1 entry of the site, not as in the archive, first posts/hello")
})

test("a redirect the site refuses to write fails the import", async () => {
  const site = fakeSite()
  const send = site.send
  site.send = async (url, init) => (url.endsWith("/admin/api/redirects") ? refusal(403, "Forbidden") : send(url, init))
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines).toContain("not imported: the redirect from /alt: Forbidden")
})
