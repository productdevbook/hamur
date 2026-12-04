import { afterAll, beforeAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("isr-html", { serve: "bun" })
}, 120_000)
afterAll(() => fixture?.close())

const output = async (path: string) => JSON.parse(await readFile(join(fixture.root, ".output", path), "utf8"))

async function headline(init: RequestInit = {}): Promise<string | undefined> {
  const response = await fixture.fetch("/news", { ...init, headers: { accept: "text/html", ...init.headers } })
  return /<h1 id="headline">([^<]*)<\/h1>/.exec(await response.text())?.[1]
}

const post = (path: string, body: unknown = {}) =>
  fixture.fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })

async function until(
  read: () => Promise<string | undefined>,
  wanted: string,
  ms = 15_000,
): Promise<string | undefined> {
  const deadline = performance.now() + ms
  let value = await read()
  while (value !== wanted && performance.now() < deadline) {
    await Bun.sleep(50)
    value = await read()
  }
  return value
}

test("the bun build writes the prerendered isr path as a seed in .output/server/isr/, not as a public file, and lists it under isr", async () => {
  expect(existsSync(join(fixture.root, ".output/public/news/index.html"))).toBe(false)
  expect(await readFile(join(fixture.root, ".output/server/isr/news/index.html"), "utf8")).toContain(
    '<h1 id="headline">first</h1>',
  )
  const meta = await output("server/isr/news/index.json")
  expect(meta.status).toBe(200)
  expect(meta.tags).toEqual([])
  expect(Object.fromEntries(meta.headers)["content-type"]).toStartWith("text/html")
  expect(Object.fromEntries(meta.headers)["x-request-id"]).toBeUndefined()
  const info = await output("hamur.json")
  expect(info.isr).toEqual(["/news"])
  expect(info.prerendered).not.toContain("/news")
})

test("isr: 2 serves the stale seed past 2 s and then the fresh page; revalidatePath makes the next request fresh; a Range request reaches the handler and leaves the entry", async () => {
  const { buildTime } = await output("hamur.json")
  expect((await post("/api/headline", { headline: "second" })).status).toBe(200)
  const wait = Date.parse(buildTime) + 2_100 - Date.now()
  if (wait > 0) await Bun.sleep(wait)
  expect(await headline()).toBe("first")
  expect(await until(headline, "second")).toBe("second")

  expect((await post("/api/headline", { headline: "third" })).status).toBe(200)
  expect(await headline()).toBe("second")
  expect((await post("/api/revalidate")).status).toBe(200)
  expect(await headline()).toBe("third")

  expect((await post("/api/headline", { headline: "fourth" })).status).toBe(200)
  expect(await headline({ headers: { range: "bytes=0-9" } })).toBe("fourth")
  expect(await headline()).toBe("third")
})
