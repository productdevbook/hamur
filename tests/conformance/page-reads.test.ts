import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { parse } from "../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../utils/app.ts"

const LIBRARIES = ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"] as const
const RUNS: Array<{ label: string; options: FixtureOptions }> = [
  { label: "in process", options: {} },
  { label: "served by bun", options: { serve: "bun" } },
  { label: "preset node served by node", options: { preset: "node", serve: "node" } },
  { label: "preset cloudflare in process", options: { preset: "cloudflare" } },
]
/** The runs of the served outputs are the server's, the same whatever library renders. */
const runsOf = (library: (typeof LIBRARIES)[number]) =>
  library === "html" || library === "react" ? RUNS : RUNS.slice(0, 1)
const HTML = { accept: "text/html" }

interface PagePayload {
  dataOnly?: string
  data?: Record<string, unknown>
  reads?: Record<string, Record<string, unknown>>
}

const payloadOf = (html: string) =>
  parse(
    /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]!,
    undefined,
    undefined,
    new Map(),
  ) as PagePayload

/** The markup without what a library adds for hydration: its comments and the attributes of the elements. */
const plain = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(h1|p|header|title)\s[^>]*>/g, "<$1>")

/** The body up to and with the chunk that ends the head. */
async function headChunks(response: Response): Promise<{ head: string; rest: string }> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let head = ""
  let rest = ""
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    const text = decoder.decode(chunk.value, { stream: true })
    if (head.includes("</head>")) rest += text
    else head += text
  }
  return { head, rest }
}

for (const library of LIBRARIES)
  for (const { label, options } of runsOf(library))
    describe(`page reads · ${library} · ${label}`, () => {
      let app: Fixture
      beforeAll(async () => {
        app = await buildFixture(`page-reads-${library}`, options)
      }, 120_000)
      afterAll(() => app.close())

      test("the page and its layout show their own data under one read name, and share the run of an equal read", async () => {
        const html = await app.html("/posts/hello?view=full")
        const shown = plain(html)
        const layout = /<header>Layout: Section of hello, visit (\d+)<\/header>/.exec(shown)
        const page = /<p>View: full, visit (\d+)<\/p>/.exec(shown)
        expect(layout).not.toBeNull()
        expect(page?.[1]).toBe(layout![1])
        expect(shown).toContain("<h1>Post hello</h1>")
        expect(shown).toContain("<p>Above: Section of hello</p>")
        expect(shown).toContain("Comment on hello")
        const { data, reads } = payloadOf(html)
        expect(data).toEqual({})
        const visit = { run: Number(page![1]) }
        expect(reads!["layout:section"]).toEqual({ post: { name: "Section of hello" }, visit })
        const own = Object.entries(reads!).find(([route]) => route !== "layout:section")![1]
        expect(own).toMatchObject({ post: { title: "Post hello", view: "full" }, visit })
      })

      test("the title of the data stands in the head that is sent first", async () => {
        const response = await app.fetch("/posts/hello", { headers: HTML })
        expect(response.status).toBe(200)
        const { head } = await headChunks(response)
        expect(plain(head.split("</head>")[0]!)).toContain("<title>Post hello</title>")
      })

      test("a lazy read's value is HTML outside every script: streamed, and in its place in an answer sent whole", async () => {
        const shown = (html: string) => plain(html.replace(/<script\b[\s\S]*?<\/script>/g, ""))
        // Without experimental.svelteAsync the browser renders what Svelte waits for.
        expect(shown(await app.html("/posts/hello")).includes("<p>Comment on hello</p>")).toBe(library !== "svelte")
        const response = await app.fetch("/posts/hello", {
          headers: { ...HTML, "user-agent": "facebookexternalhit/1.1" },
        })
        const whole = shown(await response.text())
        expect(whole).toContain("<p>Comment on hello</p>")
        expect(whole).not.toContain("Comments on their way")
      })

      test('the pending component of an ssr: "data-only" page sets the title from the data of its reads', async () => {
        const html = await app.html("/charts/hello")
        const [head, body] = plain(html).split("</head>") as [string, string]
        expect(head).toContain("<title>Post hello</title>")
        expect(body).toContain("<p>Drawing Post hello</p>")
        expect(body).not.toContain("Chart of")
        const { dataOnly, reads } = payloadOf(html)
        expect(reads![dataOnly!]).toEqual({ post: { title: "Post hello", view: "none" } })
      })

      test("one request renders the page once", async () => {
        const count = async () => {
          const response = await app.fetch("/posts/hello", { headers: HTML })
          await response.text()
          return Number(response.headers.get("x-renders"))
        }
        const first = await count()
        expect(await count()).toBe(first + 1)
      })

      test("a 404 and a 301 of a read are the answer of the page", async () => {
        const gone = await app.fetch("/posts/gone", { headers: HTML })
        expect(gone.status).toBe(404)
        expect(await gone.text()).toContain("Error page")
        const moved = await app.fetch("/posts/moved", { headers: HTML, redirect: "manual" })
        expect(moved.status).toBe(301)
        expect(moved.headers.get("location")).toBe("/posts/hello")
      })

      test("a page sets its title and its cache-control from its data", async () => {
        for (const [id, maxAge] of [
          ["gold", 60],
          ["silver", 300],
        ]) {
          const response = await app.fetch(`/rates/${id}`, { headers: HTML })
          expect(response.status).toBe(200)
          expect(response.headers.get("cache-control")).toBe(`public, max-age=${maxAge}`)
          expect(plain(await response.text())).toContain(`<title>Rate of ${id}</title>`)
        }
      })

      test("one component is the page of two routes, each with the input of its own reads", async () => {
        const first = plain(await app.html("/cards/first"))
        expect(first).toContain("<h1>Post first</h1>")
        expect(first).toContain("<p>View: none</p>")
        const second = plain(await app.html("/cards/second"))
        expect(second).toContain("<h1>Post second</h1>")
        expect(second).toContain("<p>View: full</p>")
      })

      test("a visit to the path of an intercepting page runs the reads of the page alone", async () => {
        const html = await app.html("/picture/one")
        expect(plain(html)).toContain("<h1>Post one</h1>")
        expect(Object.values(payloadOf(html).reads!)).toEqual([{ post: { title: "Post one", view: "none" } }])
        expect(plain(await app.html("/gallery"))).toContain("<p>No picture open</p>")
      })

      test("the build writes the page and the data of the query its entries list", async () => {
        const written = (name: string) => Bun.file(join(app.root, ".output/public/archive", name)).text()
        expect(plain(await written("2026/index.html"))).toContain("<p>Page 1 of 2026</p>")
        const plainFile = await written("2026/_payload.json")
        expect(plainFile).toContain("Page 1 of 2026")
        const listed = await written("2026/_search/page~3D2/_payload.json")
        expect(listed).toContain("Page 2 of 2026")
        expect(listed).not.toContain("Page 1 of 2026")
      })

      test("a query key given twice reaches the schema as a list, which answers 400", async () => {
        const response = await app.fetch("/posts/hello?view=a&view=b", { headers: HTML })
        expect(response.status).toBe(400)
      })

      test("the middleware of the handler answers for the page, and each visitor gets their own data", async () => {
        const refused = await app.fetch("/account", { headers: HTML })
        expect(refused.status).toBe(401)
        expect(await refused.text()).not.toContain("Account of")
        for (const user of ["ada", "eve"]) {
          const response = await app.fetch("/account", { headers: { ...HTML, "x-user": user } })
          expect(response.status).toBe(200)
          expect(await response.text()).toContain(`Account of ${user}`)
        }
      })

      test("a page with ssr: false whose module throws on the server answers its shell, and its reads do not run", async () => {
        const response = await app.fetch("/browser", { headers: HTML })
        expect(response.status).toBe(200)
        expect(payloadOf(await response.text())).not.toHaveProperty("reads")
      })
    })
