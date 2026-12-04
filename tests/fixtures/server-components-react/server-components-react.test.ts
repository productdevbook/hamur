import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { stringify } from "../../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const MARKER = "HAMUR_HEAVY_MARKER_594"
const heavyModule = (root: string) =>
  Bun.write(
    join(root, "app/heavy.ts"),
    `export const HEAVY = ${JSON.stringify(`${MARKER}${"x".repeat(200 * 1024)}`)};\n`,
  )
let app: Fixture

beforeAll(async () => {
  app = await buildFixture("server-components-react", { prepare: heavyModule })
}, 120_000)
afterAll(() => app?.close())

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

const propsQuery = (props: Record<string, unknown>) => `props=${encodeURIComponent(stringify(props, "props"))}`
const endpoint = (query: string) => `/_hamur/components/Highlight?${query}`

test("the component and its 200 KB import are in the server build only", async () => {
  expect(await filesHolding(join(app.root, ".output/public"), MARKER)).toEqual([])
  expect((await filesHolding(join(app.root, ".output/server"), MARKER)).length).toBeGreaterThan(0)
})

test("the page renders the component inline inside hamur-component", async () => {
  const html = await app.html("/")
  expect(html).toMatch(/<hamur-component name="Highlight" uid="[^"]+"><pre data-lang="ts"/)
  expect(html).toContain("<code>const a = 1</code></pre></hamur-component>")
})

test("GET /_hamur/components/Highlight answers its html as JSON with < escaped", async () => {
  const response = await app.fetch(endpoint(propsQuery({ code: "a < b", lang: "js" })))
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toContain("application/json")
  const text = await response.text()
  expect(text).not.toContain("<")
  const body = JSON.parse(text)
  expect(body.css).toEqual([])
  expect(body.html).toMatch(/^<pre data-lang="js" data-heavy="\d+" data-render="\d+"><code>a &lt; b<\/code><\/pre>$/)
})

test("routeRules swr on /_hamur/components/** keeps an answer by its URL, so other props render anew", async () => {
  const url = endpoint(propsQuery({ code: "cached" }))
  const first = (await (await app.fetch(url)).json()).html as string
  const second = (await (await app.fetch(url)).json()).html as string
  expect(second).toBe(first)
  const other = (await (await app.fetch(endpoint(propsQuery({ code: "other" })))).json()).html as string
  expect(other).toContain("<code>other</code>")
  expect(other.match(/data-render="(\d+)"/)![1]).not.toBe(first.match(/data-render="(\d+)"/)![1])
})

test("a POST carries the props in its body and is never cached", async () => {
  const body = stringify({ code: "posted" }, "props")
  const post = () =>
    app
      .fetch("/_hamur/components/Highlight", { method: "POST", headers: { "content-type": "application/json" }, body })
      .then((response) => response.json())
  const first = await post()
  const second = await post()
  expect(first.html).toContain("<code>posted</code>")
  expect(second.html).not.toBe(first.html)
})

test("an unknown name answers 404, invalid props 400, props over the bodyLimit rule 413", async () => {
  const unknown = await app.fetch("/_hamur/components/Nope")
  expect(unknown.status).toBe(404)
  expect((await unknown.json()).message).toBe("Unknown server-only component Nope")
  const inherited = await app.fetch("/_hamur/components/constructor")
  expect(inherited.status).toBe(404)
  for (const query of [propsQuery({ code: 1 }), "props=%7B", `props=${encodeURIComponent("[1]")}`]) {
    const response = await app.fetch(endpoint(query))
    expect(response.status, query).toBe(400)
    expect((await response.json()).message).toBe("Invalid props for server-only component Highlight")
  }
  expect((await app.fetch(endpoint(propsQuery({ code: "x".repeat(5000) })))).status).toBe(413)
})

test("a __proto__ prop stays the component's own prop", async () => {
  const response = await app.fetch(
    endpoint(`props=${encodeURIComponent('{"__proto__":{"polluted":true},"code":"p"}')}`),
  )
  expect(response.status).toBe(200)
  expect(({} as { polluted?: unknown }).polluted).toBeUndefined()
})

test("a function prop or children fail the page's server render", async () => {
  expect((await app.fetch("/function-prop", { headers: { accept: "text/html" } })).status).toBe(500)
  expect((await app.fetch("/children", { headers: { accept: "text/html" } })).status).toBe(500)
})

test("an app file a server-only component reaches keeps the client import rules in the server build", async () => {
  const failed = buildFixture("server-components-react", {
    prepare: async (root) => {
      await heavyModule(root)
      await Bun.write(
        join(root, "app/components/Files.server.tsx"),
        `import { readFileSync } from "node:fs";\nexport default function Files() {\n  return <p>{String(readFileSync)}</p>;\n}\n`,
      )
    },
  })
  await expect(failed).rejects.toThrow(
    "node:fs is server-only (node built-in) and cannot be imported from a server-only component: app/components/Files.server.tsx → node:fs",
  )
}, 120_000)
