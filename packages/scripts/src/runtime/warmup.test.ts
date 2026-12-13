import { afterEach, beforeEach, expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { createHead } from "hamur/adapter"
import { scriptOf } from "./registry.ts"
import { resolveScript } from "./script.ts"
import { checkWarmup, warmupHead } from "./warmup.ts"

class FakeLink {
  readonly attrs = new Map<string, string>()
  nonce = ""
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value)
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null
  }
}

let links: FakeLink[]

beforeEach(() => {
  links = []
  Object.assign(globalThis, {
    location: { origin: "https://app.test" },
    document: {
      head: {
        querySelectorAll: (selector: string) => {
          const rel = /^link\[rel="(.+)"\]$/.exec(selector)?.[1]
          return rel ? links.filter((link) => link.attrs.get("rel") === rel) : []
        },
        append: (link: FakeLink) => links.push(link),
      },
      createElement: () => new FakeLink(),
    },
  })
})

afterEach(() => {
  delete (globalThis as { document?: unknown }).document
  delete (globalThis as { location?: unknown }).location
})

const fakeApp = (origin?: string) =>
  ({
    asyncData: { hydrating: false },
    modulePayload: {},
    hooks: {},
    ...(origin ? { event: { url: new URL(origin) } } : {}),
  }) as unknown as AppContext

const attrs = (link: FakeLink) => Object.fromEntries(link.attrs)

function ssr(
  app: AppContext,
  input: Parameters<typeof resolveScript>[0],
  strategy: Parameters<typeof warmupHead>[2],
): string[] {
  const head = createHead()
  const spec = warmupHead(app, resolveScript(input), strategy)
  if (spec) head.push(spec)
  return head.render().head
}

test("the default is preload for the client trigger and false for the others; a bad value throws", () => {
  expect(checkWarmup(undefined, "client")).toBe("preload")
  expect(checkWarmup(undefined, "server")).toBe(false)
  expect(checkWarmup(undefined, "manual")).toBe(false)
  expect(checkWarmup(undefined, Promise.resolve())).toBe(false)
  expect(checkWarmup(false, "client")).toBe(false)
  expect(checkWarmup("preconnect", "manual")).toBe("preconnect")
  expect(() => checkWarmup("now", "client")).toThrow(
    'scripts: warmupStrategy must be false, "preload", "preconnect" or "dns-prefetch" (got "now")',
  )
  expect(() => checkWarmup("now", "client")).toThrow(expect.objectContaining({ code: "HAMUR_E6323" }))
})

test("a cross-origin preload carries the script's crossorigin and integrity, with fetchpriority low", () => {
  const html = ssr(
    fakeApp("https://app.test/"),
    { src: "https://x.test/a.js", integrity: "sha384-abc" },
    "preload",
  ).join("")
  expect(html.match(/<link\b[^>]*>/g)).toHaveLength(1)
  expect(html).toMatch(
    /<link\b(?=[^>]* rel="preload")(?=[^>]* as="script")(?=[^>]* href="https:\/\/x\.test\/a\.js")(?=[^>]* crossorigin="anonymous")(?=[^>]* integrity="sha384-abc")(?=[^>]* fetchpriority="low")[^>]*>/,
  )
})

test("preconnect and dns-prefetch use the origin only, and preconnect to the app's own origin is skipped", () => {
  const app = fakeApp("https://app.test/page")
  const preconnect = ssr(app, "https://x.test/a/b.js", "preconnect").join("")
  expect(preconnect).toMatch(
    /<link\b(?=[^>]* rel="preconnect")(?=[^>]* href="https:\/\/x\.test")(?=[^>]* crossorigin="anonymous")(?=[^>]* fetchpriority="low")[^>]*>/,
  )
  const dns = ssr(app, "https://x.test/a/b.js", "dns-prefetch").join("")
  expect(dns).toMatch(
    /<link\b(?=[^>]* rel="dns-prefetch")(?=[^>]* href="https:\/\/x\.test")(?=[^>]* fetchpriority="low")[^>]*>/,
  )
  expect(dns).not.toContain("crossorigin")
  expect(ssr(app, "/s.js", "preconnect").join("")).not.toContain("<link")
  expect(ssr(app, "https://app.test/s.js", "preconnect").join("")).not.toContain("<link")
  expect(ssr(app, "/s.js", false).join("")).not.toContain("<link")
})

test("callers of one key write one link", () => {
  const head = createHead()
  for (let caller = 0; caller < 3; caller++)
    head.push(warmupHead(fakeApp(), resolveScript("https://x.test/a.js"), "preload")!)
  expect(
    head
      .render()
      .head.join("")
      .match(/<link\b/g),
  ).toHaveLength(1)
})

test("warmup() adds the link to document.head once per strategy and skips a link the server wrote", () => {
  const { instance } = scriptOf(fakeApp(), "https://x.test/a.js")
  instance.warmup("preload")
  instance.warmup("preload")
  expect(links.map(attrs)).toEqual([
    { rel: "preload", as: "script", href: "https://x.test/a.js", crossorigin: "anonymous", fetchpriority: "low" },
  ])
  instance.warmup("dns-prefetch")
  instance.warmup("preconnect")
  instance.warmup("preconnect")
  expect(links.map(attrs).slice(1)).toEqual([
    { rel: "dns-prefetch", href: "https://x.test", fetchpriority: "low" },
    { rel: "preconnect", href: "https://x.test", crossorigin: "anonymous", fetchpriority: "low" },
  ])

  links.length = 0
  const written = new FakeLink()
  written.setAttribute("rel", "preload")
  written.setAttribute("href", "/s.js")
  links.push(written)
  scriptOf(fakeApp(), "/s.js").instance.warmup("preload")
  expect(links).toHaveLength(1)
})

test("warmup() preconnect to the page's own origin adds nothing, and on the server it does nothing", () => {
  scriptOf(fakeApp(), "https://app.test/a.js").instance.warmup("preconnect")
  scriptOf(fakeApp(), "/b.js").instance.warmup("preconnect")
  expect(links).toHaveLength(0)
  delete (globalThis as { document?: unknown }).document
  expect(() => scriptOf(fakeApp(), "https://x.test/c.js").instance.warmup("preload")).not.toThrow()
})
