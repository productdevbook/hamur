import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("matchers-react")
})

afterAll(() => fixture.close())

const heading = async (path: string) => {
  const html = await fixture.html(path)
  return /<h1>([^<]*)<\/h1>/.exec(html)?.[1]
}

test("/items/12 is items/[id=integer] and /items/abc falls through to items/[slug]", async () => {
  expect(await heading("/items/12")).toBe("Integer item 12")
  expect(await heading("/items/abc")).toBe("Slug item abc")
  expect(await heading("/items/12abc")).toBe("Slug item 12abc")
  expect(await heading("/items/1.5")).toBe("Slug item 1.5")
})

test("the route name and its param are id, not id=integer", async () => {
  expect(await fixture.html("/items/12")).toContain("Route items-id")
  expect(await fixture.html("/items/abc")).toContain("Route items-slug")
  const home = await fixture.html("/")
  expect(home).toContain('href="/items/7"')
})

test("an optional param with a matcher: a value is checked, an absent one takes the page", async () => {
  expect(await heading("/users")).toBe("User by id none")
  expect(await heading("/users/5")).toBe("User by id 5")
  expect(await heading("/users/bob")).toBe("Users rest bob")
  expect(await heading("/users/5/x")).toBe("Users rest 5/x")
})

test("a catch-all's matcher gets the segments joined by a slash", async () => {
  expect(await heading("/files/a/b.png")).toBe("Image a/b.png")
  expect(await heading("/files/a/b.txt")).toBe("File a/b.txt")
})

test("a matcher inside a mixed segment", async () => {
  expect(await heading("/shop/12-red")).toBe("Sku 12 in red")
  expect(await heading("/shop/x-red")).toBe("Shop item x-red")
})

test("a matcher is decoded before it runs", async () => {
  expect(await heading("/items/%31%32")).toBe("Integer item 12")
})

test("the matchers ship to the client, so a navigation picks the route the server picks", async () => {
  const assets = join(fixture.root, ".output/public")
  let source = ""
  for (const file of new Bun.Glob("**/*.js").scanSync({ cwd: assets }))
    source += await Bun.file(join(assets, file)).text()
  expect(source).toContain("\\d+")
  expect(source).toContain('"integer"')
  expect(source).toContain(".png")
})

test("meta.validate answers 404 for a value it refuses and renders one it accepts", async () => {
  expect(await heading("/accounts/12")).toBe("Account 12")
  const response = await fixture.fetch("/accounts/abc", { headers: { accept: "text/html" } })
  expect(response.status).toBe(404)
  expect(await response.text()).not.toContain("Account abc")
})

test("meta.params gives useRoute().params the schema's output, and a refused value is a 404 with no issues in a build", async () => {
  expect(await heading("/people/12")).toBe("Person number 12")
  const response = await fixture.fetch("/people/abc", { headers: { accept: "text/html" } })
  expect(response.status).toBe(404)
  const html = await response.text()
  expect(html).not.toContain("Person")
  expect(html).not.toContain("not an integer")
})
