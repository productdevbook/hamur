import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir, readFile, stat } from "node:fs/promises"
import { join } from "node:path"
import type { Manifest } from "../../../packages/hamur/src/build/context.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const PAGE = "HAMUR_ISLAND_PAGE_MARKER_596"
let app: Fixture

beforeAll(async () => {
  app = await buildFixture("islands-react")
}, 120_000)
afterAll(() => app?.close())

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

const scriptURLs = (html: string) =>
  [...html.matchAll(/<script type="module" src="([^"]+)"|<link rel="modulepreload" href="([^"]+)"/g)].map(
    (match) => match[1] ?? match[2]!,
  )

async function shippedBytes(html: string): Promise<number> {
  const map = JSON.parse(/<script type="importmap"[^>]*>([^<]*)<\/script>/.exec(html)?.[1] ?? '{"imports":{}}') as {
    imports: Record<string, string>
  }
  const seen = new Set<string>()
  const queue = scriptURLs(html)
  let bytes = 0
  while (queue.length) {
    const url = queue.shift()!
    if (seen.has(url)) continue
    seen.add(url)
    const file = join(app.root, ".output/public", url)
    bytes += (await stat(file)).size
    const code = await readFile(file, "utf8")
    for (const [, specifier] of code.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?"([^"]+)"/g)) {
      const next = map.imports[specifier!] ?? (specifier!.startsWith("/") ? specifier : undefined)
      if (next) queue.push(next)
    }
  }
  return bytes
}

test("an island page ships no app entry, only the islands runtime and its payload", async () => {
  const html = await app.html("/post")
  const full = await app.html("/full")
  const entry = /<script type="module" src="([^"]+)"/.exec(full)![1]!
  expect(html).not.toContain(`src="${entry}"`)
  expect(html).toMatch(/<script type="module" src="[^"]+"/)
  const payload = /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]!
  expect(payload).toContain('"islands":true')
  expect(payload).not.toContain('"serverRendered"')
})

test("each island renders inside hamur-island with its chunk, library, trigger and serialized props", async () => {
  const html = await app.html("/post")
  expect(html).toMatch(
    /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Counter" library="react" on="visible" props="[^"]*start[^"]*" ssr=""><button type="button" id="counter">Likes 2<\/button><\/hamur-island>/,
  )
  expect(html).toContain(`<h1>${PAGE}</h1>`)
})

test("the island page's own code is in the server build only", async () => {
  expect(await filesHolding(join(app.root, ".output/public"), PAGE)).toEqual([])
  expect((await filesHolding(join(app.root, ".output/server"), PAGE)).length).toBeGreaterThan(0)
})

test("an island page without islands carries no module script", async () => {
  const html = await app.html("/still")
  expect(html).toContain(`<h1>${PAGE} still</h1>`)
  expect(html).not.toContain('type="module"')
  expect(html).not.toContain("__hamur_payload")
})

test("the island page ships less JS than the same component on a fully hydrated page", async () => {
  const islands = await shippedBytes(await app.html("/post"))
  const full = await shippedBytes(await app.html("/full"))
  console.log(`shipped JS: island page ${islands} B, fully hydrated page ${full} B`)
  expect(islands).toBeGreaterThan(0)
  expect(islands).toBeLessThan(full)
})

test("an Island on a full page, outside app/islands/, with a function prop, on never or an unknown directive fails the render", async () => {
  for (const path of ["/wrong-page", "/outside", "/function-prop", "/never", "/unknown-directive", "/persist-twice"]) {
    const response = await app.fetch(path, { headers: { accept: "text/html" } })
    expect(response.status).toBe(500)
  }
})

test("an island inside an island is its own root, and both read the route the browser rebuilds: no meta, no matched, no hash", async () => {
  const html = await app.html("/nested")
  expect(html).toMatch(
    /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Panel"[^>]*><section><p id="where">nested\|0\|\|0<\/p><hamur-island uid="i1" component="#hamur-chunk\/islands\/Counter"[^>]*><button type="button" id="counter">Inner 5<\/button><\/hamur-island><\/section><\/hamur-island>/,
  )
  const payload = /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]!
  expect(payload).not.toContain("hydrate")
})

/** Each island chunk's specifier and the URL of its file, from the build's manifest: the import map names none of them. */
async function islandChunkURLs(): Promise<Record<string, string>> {
  const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as Manifest
  return Object.fromEntries(
    Object.entries(manifest.islands?.chunks ?? {}).map(([key, chunk]) => [`#hamur-chunk/${key}`, chunk.js[0]!]),
  )
}

/** The chunk table of an island page's payload. */
const islandChunks = (html: string) =>
  (
    JSON.parse(/<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]!) as {
      chunks?: Record<string, string>
    }
  ).chunks ?? {}

test("each directive's server HTML: the only island holds its fallback and not the component's markup", async () => {
  const html = await app.html("/directives")
  expect(html).toMatch(
    /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Eager" library="react" on="load" props="[^"]*" ssr=""><button type="button" id="eager" data-render-id="_i0R_2_">eager 0<\/button><\/hamur-island>/,
  )
  expect(html).toMatch(
    /<hamur-island uid="i1" component="#hamur-chunk\/islands\/Idle" library="react" on="idle" props="[^"]*" ssr=""><button type="button" id="idle">idle 0<\/button><\/hamur-island>/,
  )
  expect(html).toMatch(
    /<hamur-island uid="i2" component="#hamur-chunk\/islands\/Narrow" library="react" on="media:\(max-width: 600px\)" props="[^"]*" ssr=""><button type="button" id="narrow">narrow 0<\/button><\/hamur-island>/,
  )
  expect(html).toMatch(
    /<hamur-island uid="i3" component="#hamur-chunk\/islands\/Only" library="react" on="only" props="[^"]*"><p id="only-fallback">only-fallback<\/p><\/hamur-island>/,
  )
  expect(html).toMatch(
    /<hamur-island uid="i4" component="#hamur-chunk\/islands\/Below" library="react" on="visible" props="[^"]*" ssr=""><button type="button" id="below">below 0<\/button><\/hamur-island>/,
  )
  expect(html).not.toContain('id="only"')
  expect(html).not.toContain("only 0")
})

test("the document preloads the load and only islands and the directive modules it uses, never a chunk that waits for its directive", async () => {
  const html = await app.html("/directives")
  const map = await islandChunkURLs()
  const shipped = new Set(scriptURLs(html))
  const url = (key: string) => {
    const found = map[`#hamur-chunk/${key}`]
    expect(found, key).toBeDefined()
    return found!
  }
  for (const key of [
    "islands/Eager",
    "islands/Only",
    "island-libraries/react",
    "island-directives/idle",
    "island-directives/media",
    "island-directives/visible",
  ])
    expect(shipped.has(url(key)), key).toBe(true)
  for (const key of [
    "islands/Idle",
    "islands/Narrow",
    "islands/Below",
    "island-directives/interaction",
    "island-directives/time",
  ])
    expect(shipped.has(url(key)), key).toBe(false)
})

test("each built-in directive module is its own small chunk", async () => {
  const map = await islandChunkURLs()
  const sizes: Record<string, number> = {}
  for (const name of ["idle", "visible", "interaction", "media", "time"])
    sizes[name] = (await stat(join(app.root, ".output/public", map[`#hamur-chunk/island-directives/${name}`]!))).size
  console.log(`directive chunks: ${JSON.stringify(sizes)} B`)
  for (const size of Object.values(sizes)) expect(size).toBeLessThan(4096)
})

const SLOT = "HAMUR_ISLAND_SLOT_MARKER_603"

test("two islands render one useState value, which the payload's state carries", async () => {
  const html = await app.html("/shared")
  expect(html).toMatch(
    /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Shared" library="react" on="load" props="[^"]*" ssr="" slot-uid="si0"><div id="shared-a"><button type="button" id="count-a">count 0<\/button>/,
  )
  expect(html).toMatch(
    /<hamur-island uid="i1" component="#hamur-chunk\/islands\/Shared" library="react" on="load" props="[^"]*" ssr=""><div id="shared-b"><button type="button" id="count-b">count 0<\/button><button type="button" id="toggle-b">toggle<\/button><\/div><\/hamur-island>/,
  )
  expect(/<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]).toMatch(
    /"count"/,
  )
})

test("an island's children are rendered by the page inside its hamur-slot, and are in no client file", async () => {
  const html = await app.html("/shared")
  expect(html).toMatch(
    new RegExp(
      `<div id="shared-a"><button type="button" id="count-a">count 0</button><hamur-slot uid="si0"><p id="slot">${SLOT} children</p><hamur-island uid="i2" component="#hamur-chunk/islands/Counter" library="react" on="load" props="[^"]*" ssr=""><button type="button" id="counter">Slotted 7</button></hamur-island></hamur-slot><button type="button" id="toggle-a">toggle</button></div></hamur-island>`,
    ),
  )
  expect(html.match(new RegExp(SLOT, "g"))).toHaveLength(1)
  expect(await filesHolding(join(app.root, ".output/public"), SLOT)).toEqual([])
  expect((await filesHolding(join(app.root, ".output/server"), SLOT)).length).toBeGreaterThan(0)
})

test("a module's directive writes its name, its island's chunk is not preloaded, and its module is the page's directive chunk", async () => {
  const html = await app.html("/hover")
  expect(html).toMatch(
    /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Hover" library="react" on="hover" props="[^"]*" ssr=""><button type="button" id="hover">hover 0<\/button><\/hamur-island>/,
  )
  const map = await islandChunkURLs()
  const shipped = new Set(scriptURLs(html))
  expect(islandChunks(html)["#hamur-chunk/island-directives/hover"]).toBe(map["#hamur-chunk/island-directives/hover"]!)
  expect(shipped.has(map["#hamur-chunk/island-directives/hover"]!)).toBe(true)
  expect(shipped.has(map["#hamur-chunk/islands/Hover"]!)).toBe(false)
  expect(shipped.has(map["#hamur-chunk/island-directives/idle"]!)).toBe(false)
})

test("a page without the module's directive does not preload it", async () => {
  const html = await app.html("/directives")
  expect(new Set(scriptURLs(html)).has((await islandChunkURLs())["#hamur-chunk/island-directives/hover"]!)).toBe(false)
})

test("the SSR HTML of a persisted island carries its persist id and persist-props", async () => {
  const html = await app.html("/hover")
  expect(html).toMatch(
    /<hamur-island uid="i1" component="#hamur-chunk\/islands\/Counter" library="react" on="load" props="[^"]*" ssr="" persist="player" persist-props=""><button type="button" id="counter">Player 1<\/button><\/hamur-island>/,
  )
})

test("two islands with one persist id fail the render with its message", async () => {
  const response = await app.fetch("/persist-twice", { headers: { accept: "text/html" } })
  expect(response.status).toBe(500)
})

test("the swap module is a chunk of its own that the document does not preload, and the swap page keeps its markers", async () => {
  const html = await app.html("/swap-a")
  const map = await islandChunkURLs()
  expect(map["#hamur-chunk/swap"]).toBeDefined()
  expect(islandChunks(html)["#hamur-chunk/swap"]).toBe(map["#hamur-chunk/swap"]!)
  expect(new Set(scriptURLs(html)).has(map["#hamur-chunk/swap"]!)).toBe(false)
  expect(html).toContain('<nav data-hamur-swap=""><a href="/swap-b">To B</a></nav>')
  expect(html).toMatch(
    /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Player" library="react" on="load" props="[^"]*" ssr="" persist="player">/,
  )
})
