import { afterAll, expect, test } from "bun:test"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const fixtures: Fixture[] = []
afterAll(() => Promise.all(fixtures.map((fixture) => fixture.close())))

async function built(format: "directory" | "file" | "preserve") {
  const fixture = await buildFixture("static-react", {
    preset: "static",
    config: { prerender: { format, routes: ["/", "/team"] } },
    prepare: async (root) => {
      await mkdir(join(root, "app/pages/team"), { recursive: true })
      await Bun.write(
        join(root, "app/pages/team/index.tsx"),
        `export default function Team() {\n  return <h1>Team page</h1>;\n}\n`,
      )
    },
  })
  fixtures.push(fixture)
  const exists = (path: string) => Bun.file(join(fixture.root, ".output/public", path)).exists()
  return { fixture, exists }
}

const info = async (fixture: Fixture) =>
  (await Bun.file(join(fixture.root, ".output/hamur.json")).json()) as { prerendered: string[] }

test("directory writes <path>/index.html", async () => {
  const { fixture, exists } = await built("directory")
  expect(await exists("about/index.html")).toBe(true)
  expect(await exists("about.html")).toBe(false)
  expect(await exists("team/index.html")).toBe(true)
  expect(await exists("blog/hello/index.html")).toBe(true)
  expect((await info(fixture)).prerendered.toSorted()).toEqual([
    "/",
    "/about",
    "/blog/hello",
    "/blog/second",
    "/old",
    "/team",
  ])
}, 180_000)

test("file writes <path>.html and no <path>/index.html; payloads, redirect pages and the shells keep their files; preview answers /about", async () => {
  const { fixture, exists } = await built("file")
  for (const path of [
    "about.html",
    "team.html",
    "blog/hello.html",
    "blog/second.html",
    "index.html",
    "200.html",
    "404.html",
    "old/index.html",
    "_payload.json",
    "about/_payload.json",
    "blog/hello/_payload.json",
  ]) {
    expect(await exists(path), path).toBe(true)
  }
  for (const path of ["about/index.html", "team/index.html", "blog/hello/index.html"])
    expect(await exists(path), path).toBe(false)
  expect((await info(fixture)).prerendered.toSorted()).toEqual([
    "/",
    "/about",
    "/blog/hello",
    "/blog/second",
    "/old",
    "/team",
  ])
  const page = await fixture.fetch("/about", { headers: { accept: "text/html" } })
  expect(page.status).toBe(200)
  expect(await page.text()).toContain("<h1>About static</h1>")
  expect(await (await fixture.fetch("/blog/hello", { headers: { accept: "text/html" } })).text()).toContain(
    "Post hello",
  )
}, 180_000)

test("preserve follows the page file: about.tsx is about.html, team/index.tsx is team/index.html", async () => {
  const { fixture, exists } = await built("preserve")
  for (const path of [
    "about.html",
    "team/index.html",
    "blog/hello.html",
    "index.html",
    "about/_payload.json",
    "team/_payload.json",
  ])
    expect(await exists(path), path).toBe(true)
  for (const path of ["about/index.html", "team.html", "blog/hello/index.html"])
    expect(await exists(path), path).toBe(false)
  expect(await (await fixture.fetch("/team")).text()).toContain("Team page")
  expect(await (await fixture.fetch("/about")).text()).toContain("About static")
}, 180_000)
