import { afterAll, beforeAll, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("public-assets")
})
afterAll(() => fixture.close())

const written = (path: string) => readFile(join(fixture.root, ".output/public", path), "utf8")

test("the static output holds the module's directory, the emitted asset and the hashed file", async () => {
  expect(await written("_fonts/readme.txt")).toBe("fonts-dir")
  expect(await written("_emitted/a.txt")).toBe("emitted")
  const url = (globalThis as Record<string, unknown>).__publicAssetsUrls as string
  expect(url).toMatch(/^\/_hamur\/data-[0-9a-f]{8}\.json$/)
  expect(await written(url)).toBe('{"a":1}')
  expect(await written("_emitted/done.txt")).toBe(url)
})

test("the files are served, the hashed one immutable, and _headers carries the maxAge rule", async () => {
  expect(await (await fixture.fetch("/_fonts/readme.txt")).text()).toBe("fonts-dir")
  const url = (globalThis as Record<string, unknown>).__publicAssetsUrls as string
  const answer = await fixture.fetch(url)
  expect(answer.status).toBe(200)
  expect(answer.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
  expect(await written("_headers")).toContain("cache-control: public, max-age=31536000, immutable")
})
