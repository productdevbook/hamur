import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

const MARKER = "HAMUR_NOT_FOUND_ISLAND_MARKER"

const NOT_FOUND = `import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function NotFound() {
  return (
    <main>
      <h1>${MARKER}</h1>
      <Island component={Counter} props={{ start: 1, label: "Lost" }} on="visible" />
    </main>
  )
}
`

const prepare = (root: string) => Bun.write(join(root, "app/pages/_not-found.tsx"), NOT_FOUND)

const payloadOf = (html: string) =>
  /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)?.[1]

function expectIslandDocument(html: string, entry: string) {
  expect(html).toContain(`<h1>${MARKER}</h1>`)
  expect(html).toMatch(/<hamur-island uid="i0" component="#hamur-chunk\/islands\/Counter" library="react" on="visible"/)
  expect(html).not.toContain(`src="${entry}"`)
  expect(html).not.toContain(`href="${entry}"`)
  expect(html).toMatch(/<script type="module" src="[^"]+"/)
  expect(payloadOf(html)).toContain('"islands":true')
}

describe("a root not-found component with meta.hydrate islands", () => {
  let app: Fixture
  let entry: string

  beforeAll(async () => {
    app = await buildFixture("islands-react", { prepare })
    entry = /<script type="module" src="([^"]+)"/.exec(await app.html("/full"))![1]!
  }, 120_000)
  afterAll(() => app?.close())

  test("a URL no page matches answers it as an island page, with no app entry, to a browser and to Accept */*", async () => {
    for (const accept of ["text/html", "*/*"]) {
      const response = await app.fetch("/no/such/page", { headers: { accept } })
      expect([accept, response.status, response.headers.get("content-type")]).toEqual([
        accept,
        404,
        "text/html; charset=utf-8",
      ])
      expectIslandDocument(await response.text(), entry)
    }
  })

  test("a request that prefers JSON still gets the JSON 404", async () => {
    const response = await app.fetch("/no/such/page", { headers: { accept: "application/json" } })
    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ status: 404 })
  })
})

describe("a root not-found component with meta.hydrate islands on the static preset", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("islands-react", {
      preset: "static",
      prepare,
      config: { prerender: { failOnError: false } },
    })
  }, 120_000)
  afterAll(() => app?.close())

  test("404.html is the island page", async () => {
    const html = await readFile(join(app.root, ".output/public/404.html"), "utf8")
    expect(html).toContain(`<h1>${MARKER}</h1>`)
    expect(payloadOf(html)).toContain('"islands":true')
    const full = await readFile(join(app.root, ".output/public/full/index.html"), "utf8").catch(() =>
      readFile(join(app.root, ".output/public/full.html"), "utf8"),
    )
    expectIslandDocument(html, /<script type="module" src="([^"]+)"/.exec(full)![1]!)
  })
})
