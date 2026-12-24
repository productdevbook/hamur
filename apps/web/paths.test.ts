import { beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { checkCeiling, staticGraph } from "../../tests/utils/static-graph.ts"
import { docsEntries } from "./build/docs-loader.ts"
import registry from "./data/modules.json" with { type: "json" }
import { withPresetTier } from "./build/preset-tiers.ts"
import { changelogSource } from "./build/changelog-source.ts"
import { readChangelog, releasePath } from "./lib/changelog.ts"
import { SECTIONS } from "./lib/nav-groups.ts"

const docsSite = import.meta.dir
const repo = join(docsSite, "../..")
const origin = "https://server.hamur.dev"

/** JS gzipped file by file, the document's static graph, of a docs page: the islands runtime, the html island entry, the search island, the page scripts and the app context a client plugin loads at start. */
const PAGE_JS_CEILING = 16_000
/** The home page has the script of its cables, tabs and demos on top. */
const HOME_JS_CEILING = 18_000

/** The page that is a redirect. */
const MOVED = "/roadmap"

let paths: string[] = []
let releases: string[] = []

/** The routes `hamur generate` wrote: each `index.html` below `.output/public` is the route of its folder. */
async function generatedPaths(): Promise<string[]> {
  const generate = Bun.spawn([process.execPath, join(repo, "packages/hamur/bin/hamur.ts"), "generate", docsSite], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(generate.stdout).text(),
    new Response(generate.stderr).text(),
    generate.exited,
  ])
  if (code !== 0) throw new Error(`hamur generate apps/web exited with ${code}\n${stdout}${stderr}`)
  const files = await readdir(join(docsSite, ".output/public"), { recursive: true })
  return files
    .map((file) => file.split("\\").join("/"))
    .filter((file) => file === "index.html" || file.endsWith("/index.html"))
    .map((file) => `/${file.slice(0, -"index.html".length).replace(/\/$/, "")}`)
    .sort()
}

const output = (file: string) => Bun.file(join(docsSite, ".output/public", file)).text()
const pageFile = (path: string) => (path === "/" ? "index.html" : `${path.slice(1)}/index.html`)
const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0

beforeAll(async () => {
  releases = readChangelog(await changelogSource()).releases.map(({ version }) => releasePath(version))
  paths = (await generatedPaths()).filter((path) => path !== MOVED)
}, 600_000)

test("hamur generate writes the paths of test/paths.txt and one for each release", async () => {
  const expected = (await Bun.file(join(docsSite, "test/paths.txt")).text()).split("\n").filter(Boolean)
  expect(paths).toEqual([...expected, ...releases].sort())
}, 600_000)

test("the sitemap lists every page of the build, each once, and robots.txt points at it", async () => {
  const locs = [...(await output("sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!)
  const listed = locs.map((loc) => new URL(loc).pathname.replace(/(.)\/$/, "$1"))
  expect(new Set(locs).size).toBe(locs.length)
  expect(locs.every((loc) => loc.startsWith(`${origin}/`))).toBe(true)
  expect([...listed].sort()).toEqual(paths)
  expect(await output("robots.txt")).toContain(`Sitemap: ${origin}/sitemap.xml`)
}, 600_000)

test("every page has one canonical link and one of og:title, og:description, og:url and twitter:card", async () => {
  for (const path of paths) {
    const html = await output(pageFile(path))
    const at = `${path}: `
    expect(at + count(html, /<link\b[^>]*\brel="canonical"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bproperty="og:title"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bproperty="og:description"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bproperty="og:url"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bname="twitter:card"/g)).toBe(`${at}1`)
  }
}, 600_000)

const isErrorCode = (path: string) => /^\/errors\/[^/]+$/.test(path)

const SHARED_PICTURE = `${origin}/opengraph-image.png`

const metaOf = (html: string, name: string): string[] =>
  [...html.matchAll(new RegExp(`<meta\\b[^>]*\\b(?:property|name)="${name}"[^>]*>`, "g"))].map(
    (match) => /\bcontent="([^"]*)"/.exec(match[0])![1]!,
  )

test("each page has one set of picture tags: its own picture in the build, or the shared one for the home page and the error codes", async () => {
  const own: string[] = []
  for (const path of paths) {
    const html = await output(pageFile(path))
    const at = `${path}: `
    const names = ["og:image", "og:image:width", "og:image:height", "og:image:type", "og:image:alt", "twitter:image"]
    for (const name of names) expect(`${at}${name} ${metaOf(html, name).length}`).toBe(`${at}${name} 1`)
    expect(at + metaOf(html, "twitter:card").join()).toBe(`${at}summary_large_image`)
    const [url] = metaOf(html, "og:image") as [string]
    expect(at + metaOf(html, "twitter:image")[0]).toBe(at + url)
    expect(await Bun.file(join(docsSite, ".output/public", new URL(url).pathname)).exists()).toBe(true)
    if (path === "/" || isErrorCode(path)) expect(at + url).toBe(at + SHARED_PICTURE)
    else {
      expect(at + url).toMatch(/: https:\/\/server\.hamur\.dev\/_hamur\/og\/[0-9a-f]{16}\.png$/)
      const title = metaOf(html, "og:title")[0]!
      expect(at + metaOf(html, "og:image:alt")[0]).toBe(`${at}${title}, on Hamur`)
      own.push(url)
    }
  }
  expect(own.length).toBeGreaterThan(0)
  expect(new Set(own).size).toBe(own.length)
}, 600_000)

async function listedPaths(): Promise<string[]> {
  return [...(await output("llms.txt")).matchAll(/^- \[.*\]\(https:\/\/server\.hamur\.dev(\/[^)]*)\)/gm)].map(
    (match) => match[1]!,
  )
}

test("llms.txt links every page of the build except /errors/<code>, each once", async () => {
  const text = await output("llms.txt")
  expect(text.startsWith("# Hamur\n\n> ")).toBe(true)
  const quote = text.split("\n")[2]!
  for (const entry of registry.filter((entry) => entry.firstParty))
    expect(quote.split(`\`${entry.npm}\``), entry.npm).toHaveLength(2)
  const listed = await listedPaths()
  expect(new Set(listed).size).toBe(listed.length)
  const entries = (await docsEntries(docsSite)).map((entry) => entry.path).filter((path) => !isErrorCode(path))
  expect([...listed].sort()).toEqual([...entries].sort())
  expect(paths.filter((path) => !isErrorCode(path) && !entries.includes(path))).toEqual([
    "/",
    "/api-reference/app/read",
    "/changelog",
    ...[...releases].sort(),
    "/docs",
    "/docs/all",
  ])
  expect(text).toMatch(/^## Guide$/m)
  expect(text).toMatch(/^- \[Getting started\]\(https:\/\/server\.hamur\.dev\/getting-started\): .+\.$/m)
}, 600_000)

test("/getting-started.md is the page with its includes resolved, and every content page has a Markdown copy", async () => {
  const entries = await docsEntries(docsSite)
  const page = entries.find((entry) => entry.path === "/getting-started")!
  expect(page.body).not.toMatch(/^@include /m)
  expect(await output("getting-started.md")).toBe(page.body)
  for (const entry of entries)
    expect(await Bun.file(join(docsSite, ".output/public", `${entry.path.slice(1)}.md`)).exists()).toBe(true)
}, 600_000)

test("llms-full.txt holds each listed page once, in the order of llms.txt", async () => {
  const bodies = new Map(
    (await docsEntries(docsSite)).map((entry) => [entry.path, withPresetTier(entry.body, entry.path).trimEnd()]),
  )
  const listed = await listedPaths()
  expect(await output("llms-full.txt")).toBe(`${listed.map((path) => bodies.get(path)).join("\n\n---\n\n")}\n`)
}, 600_000)

test("an HTML page links its Markdown copy", async () => {
  const links = (await output(pageFile("/getting-started")))
    .match(/<link\b[^>]*>/g)!
    .filter((tag) => /\brel="alternate"/.test(tag) && /\btype="text\/markdown"/.test(tag))
  expect(links).toHaveLength(1)
  expect(links[0]).toMatch(/\bhref="https:\/\/server\.hamur\.dev\/getting-started\.md"/)
}, 600_000)

test("the menu beside each page of the docs names every group of the docs", async () => {
  const groups = SECTIONS.filter(({ title }) => ["Start", "Guide", "Recipes"].includes(title)).flatMap((section) =>
    section.groups.slice(section.title === "Start" ? 1 : 0),
  )
  for (const path of ["/docs", "/docs/all", "/getting-started", "/data", "/caching-and-isr", "/recipes/swr"]) {
    const side = /<div class="ds-side">[\s\S]*?<\/nav>/.exec(await output(pageFile(path)))?.[0] ?? ""
    expect([...side.matchAll(/<summary>(.*?) <span>/g)].map(([, title]) => title)).toEqual(
      groups.map(({ title }) => title),
    )
    expect(count(side, /aria-current="page"/g)).toBe(1)
  }
}, 600_000)

const payloadOf = (html: string) =>
  /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)?.[1]

/** Strings of the layout, the menu and the search code, none of which an island page's static JS may hold. */
const SERVER_ONLY = ["Skip to the content", "Moving an app", "AI and editors", "queryCollection: unknown collection"]

test("every page is an island page, so no document loads the app entry", async () => {
  for (const path of paths) {
    const html = await output(pageFile(path))
    expect(`${path}: ${payloadOf(html)?.includes('"islands":true')}`).toBe(`${path}: true`)
  }
}, 600_000)

test("each page names the page scripts of the markup it renders, and the search box is the one island of every page but those with the picker of frameworks", async () => {
  for (const [path, names, islands = ["Search"]] of [
    ["/", ["home"], ["MovePicker", "Search"]],
    ["/docs", []],
    ["/docs/all", ["seek"]],
    ["/changelog", ["changelog"]],
    [releases[0]!, []],
    ["/getting-started", []],
    ["/routing", ["library-tabs"]],
    ["/module-list", ["modules"]],
    ["/auth", []],
    ["/deploy", ["hosts"]],
    ["/migration", [], ["MovePicker", "Search"]],
    ["/api-reference", ["seek"]],
    ["/api-reference/error-codes", ["error-list"]],
  ] as [string, string[], string[]?][]) {
    const html = await output(pageFile(path))
    const scripts = (html.match(/<script\b[^>]*\bdata-hamur-script\b[^>]*>/g) ?? []).map(
      (tag) => /\bsrc="\/_hamur\/([\w-]+)-[0-9a-f]{16}\.js"/.exec(tag)?.[1] ?? tag,
    )
    expect(`${path}: ${scripts.sort().join(" ")}`).toBe(`${path}: ${[...names, "site"].sort().join(" ")}`)
    const rendered = [...html.matchAll(/<hamur-island\b[^>]*\bcomponent="#hamur-chunk\/islands\/([^"]+)"/g)]
    expect(
      `${path}: ${rendered
        .map((match) => match[1])
        .sort()
        .join(" ")}`,
    ).toBe(`${path}: ${islands.join(" ")}`)
  }
}, 600_000)

test("the JS a docs page loads has no layout, menu, CSS or search code and stays under the ceiling", async () => {
  for (const path of ["/", "/docs", "/changelog", "/getting-started", "/module-list"]) {
    const graph = await staticGraph(docsSite, await output(pageFile(path)))
    expect(graph.length).toBeGreaterThan(0)
    for (const { url, code } of graph)
      for (const held of SERVER_ONLY)
        expect(`${path} ${url} holds "${held}": ${code.includes(held)}`).toBe(`${path} ${url} holds "${held}": false`)
    checkCeiling(path, graph, path === "/" ? HOME_JS_CEILING : PAGE_JS_CEILING)
  }
}, 600_000)

test("a static host answers an unknown URL with the not-found page: the header, the search and links into the docs", async () => {
  const html = await output("404.html")
  expect(html).toContain("<h1")
  expect(html).toContain('data-open="search"')
  expect(html).toMatch(/<a\b[^>]*\bhref="\/docs"/)
  expect(html).toMatch(/<link\b[^>]*\brel="stylesheet"/)
}, 600_000)

test("the address of the roadmap, which is gone, leads to the changelog", async () => {
  const html = await output(pageFile(MOVED))
  expect(html).toMatch(/<meta http-equiv="refresh" content="0; ?url=\/changelog"/)
}, 600_000)
