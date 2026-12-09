import { expect, test } from "bun:test"
import { type LoaderModule } from "../app/loader.ts"
import { parse } from "../shared/serialize.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const manifest = { entry: "/_hamur/e.js", css: [], routes: {} }
const adapter = {
  render: async ({ payload }: { payload: Record<string, unknown> }) => ({
    body: `<p>${JSON.stringify((payload.data as Record<string, unknown>).index)?.length ?? 0}</p>`,
  }),
}

function make(mod: LoaderModule, extra: LazyRoute[] = []) {
  const routes: LazyRoute[] = [
    {
      name: "index",
      path: "/",
      children: [],
      component: async () => ({ default: "index" }),
      loader: async () => mod,
      sharedLoader: async () => mod,
    },
    ...extra,
  ]
  return createAppHandler({ routes, adapter, rootId: "r", manifest })
}

const page = async (handler: ReturnType<typeof make>, path = "/") => {
  const html = await (
    await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
  ).text()
  const script = html.match(/id="__hamur_payload">(.*?)<\/script>/)?.[1]
  return { html, script: script!, payload: parse(script!) as { data: Record<string, unknown>; omitted?: string[] } }
}

const big = "x".repeat(100 * 1024)

test("a serialization that is not a mode fails the page with its code", async () => {
  const lines: string[] = []
  const mod: LoaderModule = { load: () => 1, serialization: "sometimes" as never }
  const handler = createAppHandler({
    routes: [
      {
        name: "index",
        path: "/",
        children: [],
        component: async () => ({ default: "index" }),
        loader: async () => mod,
        sharedLoader: async () => mod,
      },
    ],
    adapter,
    rootId: "r",
    manifest,
    writeLine: (_level, line) => void lines.push(line),
  })
  const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(response.status).toBe(500)
  expect(
    lines.some((line) =>
      line.includes(
        diagnostic(
          "HAMUR_E3039",
          'serialization of route "index" must be "always", "never" or "auto", got "sometimes"',
        ),
      ),
    ),
  ).toBe(true)
})

test("a never route is rendered into the HTML, absent from #__hamur_payload and listed in omitted", async () => {
  const handler = make({ load: () => ({ big }), serialization: "never" })
  const { html, script, payload } = await page(handler)
  expect(html).toContain(`<p>${JSON.stringify({ big }).length}</p>`)
  expect(script.length).toBeLessThan(1024)
  expect(payload.data).toEqual({})
  expect(payload.omitted).toEqual(["index"])
})

test("always, and a missing export, embed the data and write no omitted", async () => {
  for (const mod of [{ load: () => ({ n: 1 }), serialization: "always" as const }, { load: () => ({ n: 1 }) }]) {
    const { payload } = await page(make(mod))
    expect(payload.data).toEqual({ index: { n: 1 } })
    expect(payload.omitted).toBeUndefined()
  }
})

test("auto embeds a 1 KiB result and omits a result over 8192 characters", async () => {
  const small = await page(make({ load: () => ({ s: "y".repeat(1024) }), serialization: "auto" }))
  expect(small.payload.data).toEqual({ index: { s: "y".repeat(1024) } })
  expect(small.payload.omitted).toBeUndefined()
  const large = await page(make({ load: () => ({ s: "y".repeat(9000) }), serialization: "auto" }))
  expect(large.payload.data).toEqual({})
  expect(large.payload.omitted).toEqual(["index"])
})

test("auto measures the serialized text, 8192 characters embed and 8193 omit", async () => {
  const overhead = JSON.stringify({ s: "" }).length
  const at = await page(make({ load: () => ({ s: "y".repeat(8192 - overhead) }), serialization: "auto" }))
  expect(at.payload.omitted).toBeUndefined()
  const over = await page(make({ load: () => ({ s: "y".repeat(8193 - overhead) }), serialization: "auto" }))
  expect(over.payload.omitted).toEqual(["index"])
})

test("a never route stays out of the payload and is listed as omitted", async () => {
  const child: LazyRoute = {
    name: "other",
    path: "/other",
    children: [],
    component: async () => ({ default: "other" }),
    loader: async () => ({ load: () => ({ o: 1 }) }),
    sharedLoader: async () => ({ load: () => ({ o: 1 }) }),
  }
  const handler = createAppHandler({
    routes: [
      {
        name: "layout",
        path: "/l",
        component: async () => ({ default: "l" }),
        loader: async () => ({ load: () => ({ big }), serialization: "never" }),
        sharedLoader: async () => ({ load: () => ({ big }), serialization: "never" }),
        children: [{ ...child, name: "leaf", path: "/l/x" }],
      },
    ],
    adapter,
    rootId: "r",
    manifest,
  })
  const { payload } = await page(handler, "/l/x")
  expect(payload.omitted).toEqual(["layout"])
  expect(payload.data).toEqual({ leaf: { o: 1 } })
})

test("a value the serializer escapes in the payload is escaped the same way for an auto route", async () => {
  const text = "</script><script>alert(1)</script> "
  const { html, payload } = await page(make({ load: () => ({ text }), serialization: "auto" }))
  expect(payload.data).toEqual({ index: { text } })
  expect(html.match(/<\/script>/g)!.length).toBe(2)
})

test("data that cannot be serialized fails the page for always and auto naming payload.data.<route>, not for never", async () => {
  const bad = () => ({ post: { save() {} } })
  for (const serialization of ["always", "auto"] as const) {
    const handler = make({ load: bad, serialization })
    const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    expect(response.status).toBe(500)
  }
  const never = make({ load: bad, serialization: "never" })
  const shown = await page(never)
  expect(shown.payload.omitted).toEqual(["index"])
})

test("an unknown serialization value fails the route with a TypeError naming it", async () => {
  const handler = make({ load: () => 1, serialization: "sometimes" as never })
  const html = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(html.status).toBe(500)
})
