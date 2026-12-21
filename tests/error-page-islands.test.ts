import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

const MARKER = "HAMUR_ERROR_PAGE_ISLAND_MARKER"

const ERROR_PAGE = (meta: string, island = true) => `import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "./islands/Counter.tsx"
import Why from "./islands/Why.tsx"

export const meta = ${meta} satisfies PageMeta

export default function ErrorPage() {
  return (
    <main>
      <h1>${MARKER}</h1>
      ${island ? `<Island component={Counter} props={{ start: 1, label: "Broken" }} on="visible" />` : ""}
      ${island ? "<Island component={Why} />" : ""}
    </main>
  )
}
`

const WHY = `import { useError } from "@hamur/adapter-react"

export default function Why() {
  const error = useError()
  return <p id="why">{\`\${error?.status} \${error?.message}\`}</p>
}
`

const BOOM = `export default function Boom() {
  return <h1>boom</h1>
}
`

const BOOM_LOAD = `import { createError } from "hamur/app"

export const load = () => {
  throw createError({ status: 500, message: "boom" })
}
`

const prepare =
  (meta: string, island = true) =>
  async (root: string) => {
    await Bun.write(join(root, "app/error.tsx"), ERROR_PAGE(meta, island))
    await Bun.write(join(root, "app/islands/Why.tsx"), WHY)
    await Bun.write(join(root, "app/pages/boom.tsx"), BOOM)
    await Bun.write(join(root, "app/pages/boom.load.ts"), BOOM_LOAD)
  }

const payloadOf = (html: string) =>
  /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)?.[1]

function expectIslandDocument(html: string, entry: string) {
  expect(html).toContain(`<h1>${MARKER}</h1>`)
  expect(html).toMatch(/<hamur-island uid="i0" component="#hamur-chunk\/islands\/Counter" library="react" on="visible"/)
  expect(html).not.toContain(`src="${entry}"`)
  expect(html).not.toContain(`href="${entry}"`)
  expect(html).toMatch(/<script type="module" src="[^"]+"/)
  expect(payloadOf(html)).toContain('"islands":true')
  expect(payloadOf(html)).toContain('"error"')
}

describe("an app error page with meta.hydrate islands", () => {
  let app: Fixture
  let entry: string

  beforeAll(async () => {
    app = await buildFixture("islands-react", { prepare: prepare(`{ hydrate: "islands" }`) })
    entry = /<script type="module" src="([^"]+)"/.exec(await app.html("/full"))![1]!
  }, 120_000)
  afterAll(() => app?.close())

  test("a loader that throws answers 500 with the error page as an island page and no app entry", async () => {
    const response = await app.fetch("/boom", { headers: { accept: "text/html" } })
    expect([response.status, response.headers.get("content-type")]).toEqual([500, "text/html; charset=utf-8"])
    const html = await response.text()
    expectIslandDocument(html, entry)
    expect(html).toContain('<p id="why">500 boom</p>')
  })
})

describe("an app error page with meta.scripts false", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("islands-react", { prepare: prepare(`{ scripts: false }`, false) })
  }, 120_000)
  afterAll(() => app?.close())

  test("a loader that throws answers 500 with no script and no payload", async () => {
    const response = await app.fetch("/boom", { headers: { accept: "text/html" } })
    expect(response.status).toBe(500)
    const html = await response.text()
    expect(html).toContain(`<h1>${MARKER}</h1>`)
    expect(html).not.toContain("__hamur_payload")
    expect(html).not.toMatch(/<script type="module"/)
  })
})

describe("an app error page with meta.hydrate islands on the static preset", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("islands-react", {
      preset: "static",
      prepare: prepare(`{ hydrate: "islands" }`),
      config: { prerender: { failOnError: false, errorPages: [500] } },
    })
  }, 120_000)
  afterAll(() => app?.close())

  test("500.html is the island page", async () => {
    const html = await readFile(join(app.root, ".output/public/500.html"), "utf8")
    expect(html).toContain(`<h1>${MARKER}</h1>`)
    expect(payloadOf(html)).toContain('"islands":true')
    const full = await readFile(join(app.root, ".output/public/full/index.html"), "utf8").catch(() =>
      readFile(join(app.root, ".output/public/full.html"), "utf8"),
    )
    expectIslandDocument(html, /<script type="module" src="([^"]+)"/.exec(full)![1]!)
  })
})
