import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { run } from "../../packages/hamur/src/cli/index.ts"
import { linkPackages } from "../../tests/utils/app.ts"

const sample = join(import.meta.dir, "samples/my-app")
let parent = ""
let app = ""

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-getting-started-"))
  app = join(parent, "my-app")
  const io = { out: () => {}, err: () => {} }
  expect(await run(["init", app, "--framework", "react"], io)).toBe(0)
})

afterAll(() => rm(parent, { recursive: true, force: true }))

const text = (root: string, file: string) => Bun.file(join(root, file)).text()

test("the starter has the files the tutorial starts from", async () => {
  expect(await text(app, "app/pages/index.tsx")).toContain("<h1>my-app</h1>")
  expect(await text(app, "server/hello.ts")).toBe(await text(sample, "server/hello.ts"))
  expect(await text(sample, "server/index.ts")).toStartWith(await text(app, "server/index.ts"))
})

test("the app of the tutorial builds and answers as the page says", async () => {
  await cp(sample, app, { recursive: true })
  await linkPackages(app)
  await build(await createContext({ rootDir: app }))
  const { default: server } = await import(join(app, ".output/server/index.mjs"))
  const get = (path: string): Promise<Response> => server.fetch(new Request(new URL(path, "http://localhost")))

  const home = await (await get("/")).text()
  expect(home).toContain("<h1>Hello, Hamur</h1>")
  expect(home).toMatch(/Server time: (?:<!-- -->)?\d{4}-\d\d-\d\dT/)
  expect(await (await get("/contact")).text()).toContain("<h1>Contact</h1>")
  expect(await (await get("/api/time")).json()).toEqual({ time: expect.any(String) })
}, 60_000)
