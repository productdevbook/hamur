import { afterEach, beforeEach, expect, test } from "bun:test"
import { chmod, mkdir, mkdtemp, rename, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { png } from "../../../../tests/utils/png.ts"
import { fakeSite, refusal, stateOf, type FakeSite } from "../../tests/fake-site.ts"
import { FOLDER, writeFolder } from "../../tests/markdown-folder.ts"
import { importMarkdown } from "./markdown.ts"
import { createSite } from "./site.ts"

let root: string
let dir: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "cms-markdown-"))
  dir = join(root, "content")
  await mkdir(dir)
})
afterEach(() => rm(root, { recursive: true, force: true }))

const schema = {
  type: "object",
  properties: { title: { type: "string" }, image: { type: "string", "x-hamur-cms": "media" } },
}

function siteOfPosts(): FakeSite {
  const site = fakeSite()
  site.schema = schema
  return site
}

async function run(
  to: FakeSite | undefined,
  more: Partial<Parameters<typeof importMarkdown>[0]> = {},
): Promise<{ code: number; lines: string[] }> {
  const lines: string[] = []
  const fail = (problem: string) => new Error(problem)
  const code = await importMarkdown({
    dir,
    collection: undefined,
    folders: new Map(),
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
    send: async () => new Response("gone", { status: 404 }),
    out: (line) => void lines.push(line),
    failFile: fail,
    failSite: fail,
    ...more,
  })
  return { code, lines }
}

const entryOf = (site: FakeSite, path: string) => [...site.entries.values()].find((entry) => entry.path === path)
const fileOf = (site: FakeSite, name: string) =>
  [...site.files.values()].find((file) => file.name.startsWith(`${name}-`))!

test("writes each file as an entry: its folder the collection, its path the path, its frontmatter the fields", async () => {
  await writeFolder(dir, FOLDER)
  const site = siteOfPosts()
  const { code, lines } = await run(site)
  expect(lines).toEqual([
    "pages: 1 published",
    "posts: 2 published, 1 scheduled, 1 as drafts",
    "media: 1 picture of other sites stay at their address",
    "taken out of the text: 1 comment",
    "imported 1 pages, 4 posts, 2 media",
  ])
  expect(code).toBe(0)
  const places = [...site.entries.values()].map(({ collection, path, locale, status, at }) => [
    collection,
    path,
    locale,
    status,
    at,
  ])
  expect(places).toEqual([
    ["pages", "/", undefined, "published", undefined],
    ["posts", "/posts/lake", undefined, "published", "2024-05-01T00:00:00.000Z"],
    ["posts", "/posts/gol", "tr", "published", undefined],
    ["posts", "/posts/idea", undefined, "draft", undefined],
    ["posts", "/posts/later", undefined, "scheduled", "2998-12-31T18:00:00.000Z"],
  ])
  expect([...site.files.values()].map(({ folder, type, alt }) => [folder, type, alt])).toEqual([
    ["markdown/pictures", "image/png", null],
    ["markdown/pictures", "image/png", "A boat"],
  ])
  expect(JSON.stringify(entryOf(site, "/")!.body)).toContain('"/posts/lake#shore"')
  const lake = entryOf(site, "/posts/lake")!
  expect(lake.data).toMatchObject({ title: "The lake", image: fileOf(site, "cover").id })
  const text = JSON.stringify(lake.body)
  expect(text).toContain(`/_hamur/cms/media/${fileOf(site, "boat").id}`)
  expect(text).toContain("https://elsewhere.example/x.png")
  expect(text).toContain('{"href":"/"}')
  expect(text).not.toContain("A note of the writer")
  expect(entryOf(site, "/posts/gol")!.data).toEqual({ title: "Göl" })
  expect(entryOf(site, "/posts/idea")!.data).toEqual({ title: "Idea" })
})

test("a second run writes nothing, and a dry run asks nobody", async () => {
  await writeFolder(dir, FOLDER)
  const site = siteOfPosts()
  await run(site)
  const before = stateOf(site)
  site.calls.length = 0
  const { code, lines } = await run(site)
  expect([code, lines]).toEqual([0, ["imported 0 pages, 0 posts, 0 media; skipped 5 (exists)"]])
  expect(stateOf(site)).toBe(before)
  expect(site.calls.filter((call) => !call.startsWith("GET"))).toEqual([])
  const dry = await run(undefined)
  expect([dry.code, dry.lines.at(-1)]).toEqual([0, "would import 1 pages, 4 posts, 1 media"])
})

test("a run that stops at any request is finished by the next", async () => {
  await writeFolder(dir, FOLDER)
  const whole = siteOfPosts()
  await run(whole)
  const expected = stateOf(whole)
  for (let at = 0; at < whole.calls.length; at++) {
    const stopped = siteOfPosts()
    stopped.stopAt = at
    await expect(run(stopped)).rejects.toThrow("did not answer: the line is down; run the import again to go on")
    stopped.stopAt = Infinity
    await run(stopped)
    expect([at, stateOf(stopped)]).toEqual([at, expected])
  }
})

test("a draft somebody wrote since, or that holds another text than the file, is not published", async () => {
  await writeFolder(dir, FOLDER)
  const site = siteOfPosts()
  await run(site)
  const [gol, later] = [entryOf(site, "/posts/gol")!, entryOf(site, "/posts/later")!]
  Object.assign(gol, { status: "draft", version: 3 })
  Object.assign(later, { status: "draft", version: 1, data: { title: "Mine" } })
  await run(site)
  expect([gol, later].map(({ status, version }) => [status, version])).toEqual([
    ["draft", 3],
    ["draft", 1],
  ])
})

test("a file that cannot be an entry is named with the reason, and the others go on", async () => {
  await writeFolder(dir, {
    "posts/1.same.md": "One.",
    "posts/2.same.md": "Two.",
    "posts/broken.md": "---\ntitle: [a\n---\nText.",
    "posts/latin.md": new Uint8Array([0x67, 0xf6, 0x6c]),
    "posts/locale.md": "---\nlocale: 3\n---\nText.",
    "posts/refused.md": "---\nrating: ten\n---\nText.",
  })
  const site = siteOfPosts()
  const send = site.send
  site.send = async (url, init) =>
    typeof init.body === "string" && init.body.includes('"rating"')
      ? refusal(422, "rating: Expected a number")
      : send(url, init)
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines[0]).toBe("not imported: posts/2.same.md: its path /posts/same is that of posts/1.same.md")
  expect(lines[1]).toStartWith("not imported: posts/broken.md: line ")
  expect(lines.slice(2)).toEqual([
    "not imported: posts/latin.md: it is no UTF-8 text",
    "not imported: posts/locale.md: locale must be a string (got 3)",
    "not imported: posts/refused.md: rating: Expected a number",
    "posts: 1 published",
    "imported 1 posts, 0 media; 5 not imported",
  ])
})

test("a plan that is full names the first files it refuses and counts the rest", async () => {
  await writeFolder(dir, Object.fromEntries(Array.from({ length: 9 }, (_, at) => [`posts/${at}.md`, "Text."])))
  const site = siteOfPosts()
  const send = site.send
  const full = "This site's plan allows 2 entries. Delete some or change the plan."
  site.send = async (url, init) =>
    init.method === "POST" && url.endsWith("/posts") && site.entries.size === 2 ? refusal(403, full) : send(url, init)
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines.filter((line) => line.startsWith("not imported: posts/"))).toHaveLength(5)
  expect(lines).toContain(`not imported: 2 more: ${full}`)
  expect(lines.at(-1)).toBe("imported 2 posts, 0 media; 7 not imported")
})

test("nothing outside the folder is read: no link of the file system, no path that leaves it", async () => {
  const secret = png(5, 5)
  await writeFolder(root, { "secret.png": secret, "outside/a.md": "Secret." })
  await writeFolder(dir, {
    "posts/a.md": "![a](../../secret.png) ![b](./linked.png) ![c](./gone.png) ![d](/site.png) ![e](./key.png)",
    "posts/key.png": "not a picture",
  })
  await symlink(join(root, "outside"), join(dir, "linked"))
  await symlink(join(root, "secret.png"), join(dir, "posts/linked.png"))
  const site = siteOfPosts()
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(site.files.size).toBe(0)
  expect(site.entries.size).toBe(1)
  expect(lines).toEqual([
    "left out: posts/key.png is no picture, video, audio or PDF by its content",
    "posts: 1 published",
    "outside the folder: 2 addresses left as written, first in posts/a.md",
    "not in the folder: 1 address left as written, first in posts/a.md",
    "left out: 2 links of the file system, first linked; none is followed",
    "imported 1 posts, 0 media",
  ])
  expect(JSON.stringify(entryOf(site, "/posts/a")!.body)).toContain('"../../secret.png"')
})

test("the collection and the path of a file follow the options", async () => {
  await writeFolder(dir, { "my-blog/a.md": "A.", "about.md": "B." })
  const placesOf = async (more: Parameters<typeof run>[1]) => {
    const site = siteOfPosts()
    await run(site, more)
    return [...site.entries.values()].map(({ collection, path }) => [collection, path])
  }
  const folders = new Map([["my-blog", "posts"]])
  expect(await placesOf({ folders })).toEqual([
    ["pages", "/about"],
    ["posts", "/my-blog/a"],
  ])
  expect(await placesOf({ folders, prefixes: new Map([["posts", "/blog"]]) })).toEqual([
    ["pages", "/about"],
    ["posts", "/blog/a"],
  ])
  expect(await placesOf({ collection: "posts", prefixes: new Map([["posts", "/docs"]]) })).toEqual([
    ["posts", "/docs/about"],
    ["posts", "/docs/my-blog/a"],
  ])
  await expect(run(siteOfPosts())).rejects.toThrow(
    'has no collection of pages named "my-blog"; it has posts, pages. Name one for every file with --collection, or for a folder with --map',
  )
  await expect(run(siteOfPosts(), { collection: "facts" })).rejects.toThrow('named "facts"')
})

test("a folder without a Markdown file is refused", async () => {
  await writeFolder(dir, { "a.txt": "A." })
  await expect(run(siteOfPosts())).rejects.toThrow("holds no .md file")
})

test("files the site refused come into their entries by a later run, and every run before it fails", async () => {
  await writeFolder(dir, FOLDER)
  const site = siteOfPosts()
  const send = site.send
  let isFull = true
  site.send = async (url, init) =>
    isFull && init.method === "POST" && url.endsWith("/api/_cms/media") ? refusal(403, "no room") : send(url, init)
  expect((await run(site)).code).toBe(1)
  const lake = entryOf(site, "/posts/lake")!
  expect(lake.data.image).toBeUndefined()
  expect(JSON.stringify(lake.body)).toContain('"../pictures/boat.png"')
  const before = stateOf(site)
  expect((await run(site)).code).toBe(1)
  expect(stateOf(site)).toBe(before)
  isFull = false
  const { code, lines } = await run(site)
  expect(code).toBe(0)
  expect(lines).toContain("media: 1 entry of an earlier run got the files missing then")
  expect(lake.data.image).toBe(fileOf(site, "cover").id)
  expect(JSON.stringify(lake.body)).toContain(`/_hamur/cms/media/${fileOf(site, "boat").id}`)
  expect(lake.status).toBe("published")
  const mended = stateOf(site)
  expect((await run(site)).code).toBe(0)
  expect(stateOf(site)).toBe(mended)
})

test("a field an editor changed since stays when the missing files come", async () => {
  await writeFolder(dir, FOLDER)
  const site = siteOfPosts()
  const send = site.send
  let isFull = true
  site.send = async (url, init) =>
    isFull && init.method === "POST" && url.endsWith("/api/_cms/media") ? refusal(403, "no room") : send(url, init)
  await run(site)
  const lake = entryOf(site, "/posts/lake")!
  Object.assign(lake, { data: { title: "Mine" }, version: 3 })
  isFull = false
  const { lines } = await run(site)
  expect(lines).toContain("kept: 1 entry of the site, not as in the folder, first posts/1.lake.md")
  expect(lake.data).toEqual({ title: "Mine" })
  expect(JSON.stringify(lake.body)).toContain(`/_hamur/cms/media/${fileOf(site, "boat").id}`)
})

test("a folder that moved finds its entries, and files of one name in another collection or at another path are others", async () => {
  await writeFolder(dir, { "a.md": "Mine." })
  const site = siteOfPosts()
  await run(site, { collection: "posts" })
  const moved = join(root, "moved")
  await rename(dir, moved)
  expect((await run(site, { dir: moved, collection: "posts" })).lines).toEqual([
    "imported 0 posts, 0 media; skipped 1 (exists)",
  ])
  const other = join(root, "other")
  await writeFolder(other, { "a.md": "Other." })
  await run(site, { dir: other })
  await run(site, { dir: other, collection: "posts", prefixes: new Map([["posts", "/docs"]]) })
  expect([...site.entries.values()].map(({ collection, path }) => [collection, path])).toEqual([
    ["posts", "/a"],
    ["pages", "/a"],
    ["posts", "/docs/a"],
  ])
  const { lines } = await run(site, { dir: other, collection: "posts" })
  expect(lines).toContain("kept: 1 entry of the site, not as in the folder, first a.md")
})

test("a date that cannot be read makes a draft, and is said", async () => {
  await writeFolder(dir, { "posts/a.md": "---\ndate: next spring\n---\nText." })
  const site = siteOfPosts()
  const { lines } = await run(site)
  expect(lines[0]).toBe('draft, since its date "next spring" cannot be read: posts/a.md')
  expect(entryOf(site, "/posts/a")!.status).toBe("draft")
})

test("a link to a file whose path has a ? or a # leads to its entry", async () => {
  await writeFolder(dir, { "posts/a.md": "[Why](./why%3F%20%231.md#top)", "posts/why? #1.md": "So." })
  const site = siteOfPosts()
  await run(site)
  expect(JSON.stringify(entryOf(site, "/posts/a")!.body)).toContain('"/posts/why%3F%20%231#top"')
})

test("a file that a component names is reported, since no one brings it", async () => {
  await writeFolder(dir, { "posts/a.md": '::figure{src="./boat.png" title="v1.5"}\n::\n', "posts/boat.png": png(8, 4) })
  const { code, lines } = await run(siteOfPosts())
  expect(code).toBe(1)
  expect(lines).toContain("in a component: 1 address left as written, first in posts/a.md")
})

test("a day no month has, a list and a mapping are no date", async () => {
  await writeFolder(dir, {
    "posts/day.md": "---\ndate: 2024-02-30\n---\nText.",
    "posts/leap.md": "---\ndate: 2024-02-29T23:30:00-05:00\n---\nText.",
    "posts/list.md": "---\ndate: [2024-05-01]\n---\nText.",
    "posts/map.md": "---\ndate: {toString: 0}\n---\nText.",
  })
  const site = siteOfPosts()
  await run(site)
  expect([...site.entries.values()].map(({ path, status, at }) => [path, status, at])).toEqual([
    ["/posts/day", "draft", undefined],
    ["/posts/leap", "published", "2024-03-01T04:30:00.000Z"],
    ["/posts/list", "draft", undefined],
    ["/posts/map", "draft", undefined],
  ])
})

test("HTML between two comments is no comment", async () => {
  const many = "<!-- a --> ".repeat(5_000)
  await writeFolder(dir, {
    "posts/a.md": "<!-- a --><b>x</b><!-- b -->\n",
    "posts/b.md": "<!-- a -->\n\nText.\n",
    "posts/c.md": `${many}<b>x</b>\n`,
  })
  const site = siteOfPosts()
  const { lines } = await run(site)
  expect(lines).toContain("taken out of the text: 1 comment")
  for (const path of ["/posts/a", "/posts/c"]) expect(JSON.stringify(entryOf(site, path)!.body)).toContain("<b>x</b>")
})

test("a picture behind a link of the file system and a link that leaves the folder are reported", async () => {
  await writeFolder(dir, { "posts/a.md": "![a](./in.png) [b](../../manual.pdf)", "pictures/boat.png": png(8, 4) })
  await symlink(join(dir, "pictures/boat.png"), join(dir, "posts/in.png"))
  const site = siteOfPosts()
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(site.files.size).toBe(0)
  expect(lines).toContain("behind a link of the file system: 1 address left as written, first in posts/a.md")
  expect(lines).toContain("outside the folder: 1 address left as written, first in posts/a.md")
})

test.skipIf(process.getuid?.() === 0)("a picture that cannot be read is left out, and the others go on", async () => {
  await writeFolder(dir, { "posts/a.md": "![a](./a.png)", "posts/a.png": png(8, 4), "posts/b.md": "Text." })
  await chmod(join(dir, "posts/a.png"), 0)
  const site = siteOfPosts()
  const { code, lines } = await run(site)
  expect(code).toBe(1)
  expect(lines[0]).toStartWith("left out: posts/a.png cannot be read: ")
  expect(site.entries.size).toBe(2)
})

test("a link an editor added stays, though the folder has a file at its path", async () => {
  await writeFolder(dir, { "posts/a.md": "Text.", "files/manual.pdf": png(8, 4) })
  const site = siteOfPosts()
  await run(site)
  const entry = entryOf(site, "/posts/a")!
  const body = ["root", {}, ["p", {}, ["a", { href: "/files/manual.pdf" }, "Manual"]]]
  Object.assign(entry, { body, version: 3 })
  await run(site)
  expect(entry.body).toEqual(body)
  expect(site.files.size).toBe(0)
})

test("a field that has its file keeps it when a missing one comes", async () => {
  const media = { type: "string", "x-hamur-cms": "media" }
  const site = fakeSite()
  site.schema = { type: "object", properties: { image: media, cover: media } }
  const text = (cover: string) => `---\nimage: ./boat.png\ncover: ./${cover}.png\n---\nText.`
  await writeFolder(dir, {
    "posts/a.md": text("cover"),
    "posts/boat.png": png(8, 4),
    "posts/cover.png": png(6, 3),
    "posts/other.png": png(5, 5),
  })
  const send = site.send
  let isFull = true
  site.send = async (url, init) =>
    isFull && typeof init.body === "string" && init.body.includes('"name":"boat-')
      ? refusal(403, "no room")
      : send(url, init)
  expect((await run(site)).code).toBe(1)
  isFull = false
  await writeFolder(dir, { "posts/a.md": text("other") })
  expect((await run(site)).code).toBe(0)
  expect(entryOf(site, "/posts/a")!.data).toEqual({ image: fileOf(site, "boat").id, cover: fileOf(site, "cover").id })
})
