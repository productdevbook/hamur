import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { stringify } from "../../hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("qwik-parts")
}, 300_000)

afterAll(() => fixture?.close())

const page = async (path: string) => {
  const response = await fixture.fetch(path, { headers: { accept: "text/html" }, redirect: "manual" })
  return { response, html: await response.text() }
}

const attributes = (html: string, id: string) => new RegExp(`<\\w+\\b[^>]*\\sid="${id}"[^>]*>`).exec(html)?.[0] ?? ""

/** The text of the element with `id`, without the comments and tags Qwik writes inside it. */
const textOf = (html: string, id: string) => {
  const open = new RegExp(`<\\w+\\b[^>]*\\sid="${id}"[^>]*>`).exec(html)
  if (!open) return ""
  const rest = html.slice(open.index + open[0].length)
  return rest
    .slice(0, rest.search(/<\/(?:p|h1|h2|button|time)>/))
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

test("/deferred writes the fallback first and the value after it, out of order", async () => {
  const served = await buildFixture("qwik-parts", { serve: "bun" })
  try {
    const response = await served.fetch("/deferred", { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    const started = performance.now()
    let html = ""
    let waiting: number | undefined
    let value: number | undefined
    for (;;) {
      const { done, value: bytes } = await reader.read()
      if (done) break
      html += decoder.decode(bytes, { stream: true })
      const at = performance.now() - started
      if (waiting === undefined && html.includes('id="waiting"')) waiting = at
      if (value === undefined && /<template\b[^>]*\sq:r="\d+"><p[^>]*>Slow: 2/.test(html)) value = at
    }
    expect(waiting).toBeDefined()
    expect(value).toBeDefined()
    expect(value! - waiting!).toBeGreaterThan(150)
    expect(html.indexOf('id="waiting"')).toBeLessThan(html.search(/<template\b[^>]*\sq:r="\d+"><p[^>]*>Slow: 2/))
    expect(textOf(html, "fast")).toBe("Fast: 1")
  } finally {
    await served.close()
  }
}, 300_000)

test("/deferred-static holds the value in place: no fallback, no template q:r and no script", async () => {
  const { response, html } = await page("/deferred-static")
  expect(response.status).toBe(200)
  expect(textOf(html, "slow")).toBe("Slow: 2")
  expect(html).not.toContain("Waiting")
  expect(html).not.toMatch(/<template\b[^>]*\sq:r="/)
  expect(html).not.toContain("<script")
})

test("Qwik's own Pending on a script-free page renders its value in place, its fallback hidden, and no script", async () => {
  const { response, html } = await page("/pending-static")
  expect(response.status).toBe(200)
  expect(html).not.toContain("<script")
  expect(html).not.toMatch(/<template\b[^>]*\sq:r="/)
  expect(textOf(html, "value")).toBe("Value: 42")
  expect(html).toMatch(/<div style="display:none"[^>]*><p[^>]*id="pending-fallback"/)
})

test("ClientOnly writes its fallback, not its content; useHydrated is false and DevOnly shows its fallback in a build", async () => {
  const { html } = await page("/client-parts")
  expect(textOf(html, "client-fallback")).toBe("Client fallback")
  expect(textOf(html, "hydrated")).toBe("Hydrated: false")
  expect(textOf(html, "id")).toBe("Id: set")
  expect(textOf(html, "dev-fallback")).toBe("Not dev")
  const shown = html.replace(/<q:template\b[^>]*>[\s\S]*?<\/q:template>/g, "")
  expect(shown).not.toContain("Client content")
})

test("a build leaves DevOnly's content out of the page, its unprojected template and every output file", async () => {
  const { html } = await page("/client-parts")
  expect(textOf(html, "dev-fallback")).toBe("Not dev")
  expect(html).not.toContain("Dev content")
  expect(html).not.toContain('id="dev-content"')
  const code = (files: string[]) => files.filter((file) => !file.endsWith(".map"))
  expect(code(await filesHolding(join(fixture.root, ".output/public"), "Dev content"))).toEqual([])
  expect(code(await filesHolding(join(fixture.root, ".output/server"), "Dev content"))).toEqual([])
})

test("Time writes a time element with the ISO datetime, the locale, the zone and the formatted text", async () => {
  const { html } = await page("/client-parts")
  const time = attributes(html, "when")
  expect(time).toMatch(/^<time\b/)
  expect(time).toMatch(/datetime="2026-03-04T05:06:07.000Z"/i)
  expect(time).toContain('data-locale="en"')
  expect(time).toContain('data-time-zone="UTC"')
  expect(textOf(html, "when")).toBe("March 4, 2026")
})

test("a Markdown page renders its component nodes as the app's components, with the title slot, and an internal link", async () => {
  const { response, html } = await page("/md-components")
  expect(response.status).toBe(200)
  expect(html).toContain("<title>Markdown components</title>")
  expect(html).toMatch(/<h1\b[^>]*>Markdown components<\/h1>/)
  expect(html).toMatch(/<div\b[^>]*data-type="info"[^>]*class="alert"|<div\b[^>]*class="alert"[^>]*data-type="info"/)
  const alert = html.slice(html.indexOf('class="alert"'))
  expect(alert.slice(alert.indexOf("alert-title"), alert.indexOf("alert-body"))).toContain("Heads up")
  expect(alert.slice(alert.indexOf("alert-body"))).toMatch(/<strong\b[^>]*>bold<\/strong>/)
  expect(textOf(html, "tally")).toBe("Tally: 3")
  expect(attributes(html, "tally")).toMatch(/\sq-e:click="[^"]+"/)
  expect(html).toMatch(/<a\b[^>]*href="\/"[^>]*>Markdown home<\/a>/)
  expect(html).toMatch(/<pre\b[^>]*><code\b/)
})

test("an SVG component renders the sanitised file once per use, each copy with its own ids, one labelled and one hidden", async () => {
  const { html } = await page("/svg")
  expect(html.match(/<svg\b/g)).toHaveLength(2)
  expect(html.match(/<title\b[^>]*>Hamur<\/title>/g)).toHaveLength(1)
  expect(html.match(/aria-hidden="true"/g)).toHaveLength(1)
  expect(html.match(/class="logo"/g)).toHaveLength(2)
  expect(html).toContain('viewBox="0 0 24 24"')
  const ids = [...html.matchAll(/<(?:linearGradient|path)\b[^>]*\sid="([^"]+)"/g)].map((found) => found[1]!)
  expect(ids).toHaveLength(4)
  expect(new Set(ids).size).toBe(4)
  const gradients = ids.filter((id) => id.endsWith("-fill"))
  expect(gradients).toHaveLength(2)
  for (const id of gradients) expect(html).toContain(`fill="url(#${id})"`)
})

test("a server-only component renders inline inside hamur-component and answers its endpoint with its html", async () => {
  const { html } = await page("/server-part")
  expect(html).toMatch(/<hamur-component\b[^>]*\sname="Card"[^>]*\suid="[^"]+"/)
  expect(attributes(html, "card")).toContain('data-server="yes"')
  expect(textOf(html, "card")).toBe("Card: hello")
  const response = await fixture.fetch(
    `/_hamur/components/Card?props=${encodeURIComponent(stringify({ text: "again" }, "props"))}`,
  )
  expect(response.status).toBe(200)
  const body = (await response.json()) as { html: string }
  expect(body.html).toContain("Card: again")
  expect(body.html).not.toContain("<script")
})

test("a client-only component renders nothing on the server and its code is in the client build only", async () => {
  const { html } = await page("/client-part")
  expect(html).toContain("Client part")
  expect(html).not.toContain("Map: ")
  expect(
    (await filesHolding(join(fixture.root, ".output/server"), "Map: ")).filter((file) => !file.endsWith(".map")),
  ).toEqual([])
  const code = (files: string[]) => files.filter((file) => !file.endsWith(".map"))
  expect(code(await filesHolding(join(fixture.root, ".output/public"), "Map: ")).length).toBeGreaterThan(0)
})
