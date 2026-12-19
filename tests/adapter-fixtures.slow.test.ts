import { afterEach, describe, expect, test } from "bun:test"
import { buildFixture } from "./utils/app.ts"
import { devFixture } from "./utils/vite-compat.ts"

const cleanups: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

const FIXTURES = [
  ["html", "conformance-html", "Home"],
  ["react", "conformance-react", "Home"],
  ["preact", "conformance-preact", "Home"],
  ["vue", "conformance-vue", "Home"],
  ["svelte", "conformance-svelte", "Home"],
  ["solid", "conformance-solid", "Home"],
  ["angular", "conformance-angular", "Home"],
  ["qwik", "qwik-dev", "Qwik dev"],
] as const

describe.each(FIXTURES)("%s", (_, fixture, heading) => {
  const title = new RegExp(`<h1[^>]*>${heading}`)

  test("is built and serves its page", async () => {
    const app = await buildFixture(fixture)
    cleanups.push(app.close)
    expect(await app.html("/")).toMatch(title)
  }, 120_000)

  test("serves its page and its client bundle under hamur dev", async () => {
    const dev = await devFixture(fixture)
    cleanups.push(dev.stop)
    const page = await fetch(dev.base, { headers: { accept: "text/html" } })
    expect([page.status, await page.text()]).toEqual([200, expect.stringMatching(title)])
    const shell = await fetch(`${dev.base}/_hamur/shell`)
    const html = await shell.text()
    expect(shell.status, html.slice(0, 2000)).toBe(200)
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(([, src]) => new URL(src!, dev.base))
    expect(scripts.length).toBeGreaterThan(0)
    for (const url of scripts) expect((await fetch(url)).status, url.href).toBe(200)
  }, 120_000)
})
