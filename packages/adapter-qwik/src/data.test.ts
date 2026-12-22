import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { diagnostic } from "hamur/kit"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("qwik-data")
}, 300_000)

afterAll(() => fixture?.close())

const page = async (path: string, headers: Record<string, string> = {}) => {
  const response = await fixture.fetch(path, { headers: { accept: "text/html", ...headers }, redirect: "manual" })
  return { response, html: await response.text() }
}

/** The text of the element with `id`, without the comments and tags Qwik writes inside it. */
const textOf = (html: string, id: string) => {
  const open = new RegExp(`<\\w+\\b[^>]*\\sid="${id}"[^>]*>`).exec(html)
  if (!open) return ""
  const rest = html.slice(open.index + open[0].length)
  return rest
    .slice(0, rest.search(/<\/(?:p|h1|h2)>/))
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

const container = (html: string) => /<hamur-app\b[^>]*>/.exec(html)?.[0] ?? ""

/** The JSON of the core's payload script. */
const payloadOf = (html: string) => /<script\b[^>]*id="__hamur_payload"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? ""

test("useData reads the loader's data, useAsyncData and useFetch the value the server awaited", async () => {
  const { response, html } = await page("/")
  expect(response.status).toBe(200)
  expect(textOf(html, "data")).toBe("Data: Hello from the loader")
  expect(textOf(html, "answer")).toBe("Answer: 42 success")
  expect(textOf(html, "counted")).toMatch(/^Counted: \d+$/)
  expect(payloadOf(html)).toContain("answer")
})

test("useData(reads) gives a page and its slot their own data, the slot the page's too, and throws HAMUR_E3083 in the page's boundary", async () => {
  const { response, html } = await page("/reads")
  expect(response.status).toBe(200)
  expect(textOf(html, "own")).toBe("Hello from the loader")
  expect(textOf(html, "side")).toBe("Beside the page")
  expect(textOf(html, "side-above")).toBe("Hello from the loader")
  const caught = await page("/reads-throws")
  expect(caught.response.status).toBe(500)
  expect(textOf(caught.html, "covering")).toBe("HAMUR_E3083")
})

test("useState gives every reader of a key one value, and useCookie reads the request's cookie", async () => {
  const { html } = await page("/", { cookie: "theme=dark" })
  expect(textOf(html, "count")).toBe("Count: 1")
  expect(textOf(html, "shared")).toBe("Shared count: 1")
  expect(textOf(html, "theme")).toBe("Theme: dark")
  expect(textOf((await page("/")).html, "theme")).toBe("Theme: light")
})

test("useHead, useSeoMeta and the Head components write the document's head", async () => {
  const { html } = await page("/head")
  const head = html.slice(0, html.indexOf("</head>"))
  expect(head).toContain("<title>Head page · Qwik</title>")
  expect(head).toMatch(/<meta\b[^>]*name="description"[^>]*content="The head page"/)
  expect(head).toMatch(/<meta\b[^>]*name="probe"[^>]*content="head-meta"/)
  expect(head).toMatch(/<meta\b[^>]*name="count"[^>]*content="0"/)
  expect(head).toMatch(/<meta\b[^>]*name="safe"[^>]*content="kept"/)
  expect(head).toMatch(/<link\b[^>]*rel="canonical"[^>]*href="https:\/\/example.com\/head"/)
  expect(html).not.toContain("alert(1)")
  expect(html).toMatch(/<html\b[^>]*\slang="en"/)
  expect(html).toMatch(/<body\b[^>]*\sclass="head-body"/)
})

test("the request functions read the request, and HttpStatusCode and HttpHeader set the answer", async () => {
  const { html } = await page("/", { "x-probe": "probed" })
  expect(textOf(html, "probe")).toBe("Probe: probed")
  expect(textOf(html, "path")).toBe("Path: /")
  const status = await page("/status")
  expect(status.response.status).toBe(203)
  expect(status.response.headers.get("x-qwik-data")).toBe("yes")
})

test("a page that throws in its render before the first flush renders its _error with status 500 and resumes", async () => {
  const { response, html } = await page("/throws")
  expect(response.status).toBe(500)
  expect(textOf(html, "boundary")).toBe("Boundary 500 at /throws")
  expect(textOf(html, "use-error")).toBe("useError: 500")
  expect(html).toContain('data-layout="default"')
  expect(html).not.toContain("App error page")
  expect(container(html)).toContain('q:container="paused"')
  expect(html).toMatch(/<button\b(?=[^>]*\sid="boundary-clear")(?=[^>]*\sq-e:click="[^"]+")[^>]*>/)
})

test("a page that throws in its render with no boundary answers the core's error page with 500", async () => {
  const { response, html } = await page("/uncaught")
  expect(response.status).toBe(500)
  expect(html).toContain("App error page 500")
  expect(html).not.toContain("Uncaught page")
})

test("a Catch of the app's own that catches before the first flush answers 500", async () => {
  const { response, html } = await page("/app-catch")
  expect(response.status).toBe(500)
  expect(html).toContain("App fallback: ")
  expect(html).toContain("App catch page")
})

test("an ErrorBoundary that catches before the first flush answers its error's status and shows its fallback", async () => {
  const { response, html } = await page("/element")
  expect(response.status).toBe(409)
  expect(textOf(html, "element-fallback")).toBe("Fallback: conflict in the render")
  expect(html).toContain('id="break"')
})

test("a page that throws after the first flush shows its _error in place, with the status already sent", async () => {
  const { response, html } = await page("/late")
  expect(response.status).toBe(200)
  expect(textOf(html, "slow")).toBe("Slow: slow value")
  expect(html).toMatch(/\sq:cf="\d+"[^>]*>[\s\S]*Boundary 500 at \/late/)
  expect(html).toMatch(/<script\b[^>]*>qErr\(\d+\)<\/script>/)
})

test("a streamed page that sets 404 after the useAsyncData it awaits answers 404 with its not-found text", async () => {
  const { response, html } = await page("/missing/nowhere")
  expect(response.status).toBe(404)
  expect(textOf(html, "entry")).toBe("No entry at this path")
  expect(textOf(html, "filler").length).toBeGreaterThan(20_000)
})

test("the same streamed page answers 200 when its useAsyncData finds the entry", async () => {
  const { response, html } = await page("/missing/found")
  expect(response.status).toBe(200)
  expect(textOf(html, "entry")).toBe("Found entry")
  expect(textOf(html, "filler").length).toBeGreaterThan(20_000)
})

test("a streamed page that throws a 404 after the useAsyncData it awaits shows its _error with 404", async () => {
  const { response, html } = await page("/missing-throw")
  expect(response.status).toBe(404)
  expect(textOf(html, "boundary")).toBe("Boundary 404 at /missing-throw")
  expect(html).not.toContain('id="entry"')
})

test("a streamed page under a layout with its own useAsyncData answers 404 when the page's data is missing", async () => {
  const missing = await page("/catalog/nowhere")
  expect(missing.response.status).toBe(404)
  expect(textOf(missing.html, "catalog-menu")).toBe("Menu: Books, Records")
  expect(textOf(missing.html, "entry")).toBe("No catalog entry at this path")
  const found = await page("/catalog/books")
  expect(found.response.status).toBe(200)
  expect(textOf(found.html, "entry")).toBe("Books entry")
})

test("a Catch of the app's own that catches after the awaited useAsyncData answers 500", async () => {
  const { response, html } = await page("/app-catch-late")
  expect(response.status).toBe(500)
  expect(html).toContain("App fallback: ")
  expect(textOf(html, "filler").length).toBeGreaterThan(20_000)
})

test.each([
  ["/document", "direct", "Direct text"],
  ["/document-data", "loaded", "Loaded text"],
])(
  "the first answer of a streamed %s links the stylesheet of the document's component in its head, in front of the page's",
  async (path, name, text) => {
    const { html } = await page(path)
    expect(html).toContain(text)
    const head = html.slice(0, html.indexOf("</head>"))
    const links = [...head.matchAll(/<link\b[^>]*>/g)].flatMap(([tag]) =>
      tag.includes('rel="stylesheet"') ? [/ href="([^"]+)"/.exec(tag)![1]!] : [],
    )
    const sheets = await Promise.all(links.map((href) => Bun.file(join(fixture.root, ".output/public", href)).text()))
    expect(sheets.flatMap((css) => css.match(/\.(?:direct|loaded|document)\b/g) ?? [])).toEqual([
      `.${name}`,
      ".document",
    ])
  },
)

test("a streamed page that waits on no async data answers at Qwik's first flush, before the rest of its render", async () => {
  const response = await fixture.fetch("/no-data", { headers: { accept: "text/html" } })
  expect(response.status).toBe(200)
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let html = ""
  let before = ""
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    html += decoder.decode(chunk.value, { stream: true })
    if (!html.includes('id="after-wait"')) before = html
  }
  expect(before).not.toBe("")
  expect(before).toContain("No data page")
  expect(textOf(html, "after-wait")).toBe("After the wait")
})

test("a streamed page whose useAsyncData never settles answers 504 at its route rule's timeout", async () => {
  const started = performance.now()
  const { response, html } = await page("/never")
  expect(response.status).toBe(504)
  // real clock: the rule's one-second timeout is the behaviour under test; a 504 before it elapsed would be a failure of another kind
  expect(performance.now() - started).toBeGreaterThanOrEqual(900)
  expect(html).not.toContain("Never page")
})

test("a redirect caught by a level's Catch still answers the redirect", async () => {
  const { response } = await page("/go")
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("/")
})

test("a script-free page whose level throws renders its _error in place with status 500, and no script or swap host", async () => {
  const { response, html } = await page("/quiet")
  expect(response.status).toBe(500)
  expect(textOf(html, "boundary")).toBe("Boundary 500 at /quiet")
  expect(html).not.toContain("<script")
  expect(html).not.toMatch(/\sq:c[cf]=/)
  expect(html).not.toContain("Quiet page")
})

test("two sibling ErrorBoundarys that both catch on a script-free page each show their own fallback, with the masked message", async () => {
  const { response, html } = await page("/quiet-siblings")
  expect(textOf(html, "first")).toBe("First: Internal Server Error")
  expect(textOf(html, "second")).toBe("Second: Internal Server Error")
  expect(textOf(html, "after")).toBe("After the boundaries")
  expect(html).not.toContain("<script")
  expect(html).not.toMatch(/\sq:c[cf]=/)
  expect(response.status).toBe(500)
})

test("a page that does not stream answers with the status a boundary sets after Qwik's first flush", async () => {
  const { response, html } = await page("/big-late")
  expect(response.status).toBe(500)
  expect(textOf(html, "boundary")).toBe("Boundary 500 at /big-late")
})

test("a page that does not stream answers an error no boundary shows after Qwik's first flush with the core's error page", async () => {
  const { response, html } = await page("/big-uncaught")
  expect(response.status).toBe(500)
  expect(html).toContain("App error page 500")
  expect(html).not.toContain("Big uncaught page")
})

test("a page that does not stream answers a redirect after Qwik's first flush", async () => {
  const { response } = await page("/big-go")
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("/")
})

test("the page carries the server's useHead inputs to the browser, a script that does not run", async () => {
  const { html } = await page("/head")
  const seed = /<script type="application\/json" data-hamur-qwik-head>([\s\S]*?)<\/script>/.exec(html)?.[1]
  const inputs = JSON.stringify(Object.values(JSON.parse(seed ?? "{}")))
  expect(inputs).toContain('"name":"probe","content":"head-meta"')
  expect(inputs).toContain('"name":"layout","content":"default"')
  expect(inputs).toContain('"title":"Head page","titleTemplate":"%s · Qwik"')
})

test("a function titleTemplate throws in the render with the message that names the string form", async () => {
  const { response, html } = await page("/title-template")
  expect(response.status).toBe(200)
  expect(textOf(html, "template-error")).toBe(
    diagnostic(
      {
        code: "HAMUR_E4709",
        message:
          "@hamur/adapter-qwik: useHead({{ titleTemplate }}) got a function, which the page cannot carry to the browser; use a string with %s",
      },
      {},
    ),
  )
  expect(html).not.toContain("| fn")
})

test("a string titleTemplate of a layout is in the seed and the document's title", async () => {
  const { html } = await page("/shell/one")
  const seed = /<script type="application\/json" data-hamur-qwik-head>([\s\S]*?)<\/script>/.exec(html)?.[1]
  expect(JSON.stringify(Object.values(JSON.parse(seed ?? "{}")))).toContain('"titleTemplate":"%s | Shell"')
  expect(html).toContain("<title>One | Shell</title>")
})
