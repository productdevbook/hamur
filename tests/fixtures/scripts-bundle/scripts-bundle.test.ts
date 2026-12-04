import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const FILES: Record<string, string> = {
  "https://cdn.example.test/widget.js": "window.widget = { ready: true };\n",
  "https://plausible.io/js/script.js": "window.plausible = window.plausible || function () {};\n",
}

let fixture: Fixture
const requested: string[] = []

const hex = async (algorithm: "SHA-256" | "SHA-384", data: Uint8Array): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest(algorithm, data))

async function cacheFile(root: string, url: string): Promise<string> {
  const digest = await hex("SHA-256", new TextEncoder().encode(url))
  return join(
    root,
    "node_modules/.cache/hamur/scripts",
    `${Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")}.js`,
  )
}

beforeAll(async () => {
  const real = globalThis.fetch
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    if (/^https:\/\/(cdn\.example\.test|plausible\.io)\//.test(url)) {
      requested.push(url)
      return Promise.reject(new Error(`the build reached ${url}`))
    }
    return real(input, init)
  }) as unknown as typeof fetch
  try {
    fixture = await buildFixture("scripts-bundle", {
      preset: "bun",
      prepare: async (root) => {
        for (const [url, source] of Object.entries(FILES)) await Bun.write(await cacheFile(root, url), source)
      },
    })
  } finally {
    globalThis.fetch = real
  }
}, 180_000)

afterAll(() => fixture.close())

function tagOf(html: string, key: string): Record<string, string> {
  const escaped = key.replace(/[.*+?^$(){}|[\]\\/]/g, "\\$&")
  const tag = html.match(new RegExp(`<script\\b[^>]*\\bdata-hamur-script="${escaped}"[^>]*>`))?.[0]
  if (!tag) throw new Error(`no script tag for ${key} in:\n${html}`)
  return Object.fromEntries(
    [...tag.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/g)].map((match) => [match[1]!, match[2] ?? ""]),
  )
}

test("a bundled script is served first-party from app.buildAssetsDir with an integrity that matches the file, and no cross-origin attributes", async () => {
  const html = await fixture.html("/")
  for (const [key, url] of [
    ["https://cdn.example.test/widget.js", "https://cdn.example.test/widget.js"],
    ["plausibleAnalytics", "https://plausible.io/js/script.js"],
  ] as const) {
    const tag = tagOf(html, key)
    expect(tag.src).toStartWith("/_assets/")
    expect(tag).not.toHaveProperty("crossorigin")
    expect(tag).not.toHaveProperty("referrerpolicy")
    const response = await fixture.fetch(tag.src!)
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(new TextDecoder().decode(bytes)).toBe(FILES[url]!)
    expect(tag.integrity).toBe(`sha384-${btoa(String.fromCharCode(...(await hex("SHA-384", bytes))))}`)
  }
  expect(tagOf(html, "plausibleAnalytics")["data-api"]).toBe("/_hamur/scripts/p/plausible/api/event")
  expect(requested).toEqual([])
})

test("a script that scripts.bundle does not name keeps its remote URL and the cross-origin defaults", async () => {
  const tag = tagOf(await fixture.html("/"), "https://cdn.example.test/remote.js")
  expect(tag.src).toBe("https://cdn.example.test/remote.js")
  expect(tag.crossorigin).toBe("anonymous")
  expect(tag).not.toHaveProperty("integrity")
})

test("the configured proxied entry gets the collection proxy on a server preset; another vendor is a 404", async () => {
  const response = await fixture.fetch("/_hamur/scripts/p/foo/api/event")
  expect(response.status).toBe(404)
  expect(await response.text()).toBe('scripts: no collection proxy for "foo"')
})
