import { expect, test } from "bun:test"
import { createAppHandler, type LazyRoute } from "./handler.ts"

const page = (name: string, path: string, body: () => string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: body }),
})
const adapter = {
  render: async (ctx: { tree: { components: Array<{ component: unknown; props?: object }> } }) => {
    const [first] = ctx.tree.components
    return { body: (first!.component as (props?: object) => string)(first!.props) }
  },
}

function app(loadErrorPage: () => Promise<{ default?: unknown }>) {
  const handler = createAppHandler({
    routes: [page("index", "/", () => "<p>home</p>")],
    adapter,
    rootId: "r",
    loadErrorPage,
    writeLine: () => {},
  })
  return (path: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }), {
      waitUntil: () => {},
    })
}

test("loadErrorPage runs on the first error page, not on a page that renders, and once", async () => {
  let loads = 0
  const get = app(async () => {
    loads++
    return { default: (props: { error: { status: number } }) => `<p>own ${props.error.status}</p>` }
  })
  const home = await get("/")
  expect(await home.text()).toContain("<p>home</p>")
  expect(loads).toBe(0)
  for (let request = 0; request < 2; request++) {
    const missing = await get("/missing")
    expect(missing.status).toBe(404)
    expect(await missing.text()).toContain("<p>own 404</p>")
  }
  expect(loads).toBe(1)
})

test("an error page module that fails to load answers with the built-in page and the error's status", async () => {
  const get = app(async () => {
    throw new Error("the error page did not load")
  })
  const missing = await get("/missing")
  expect(missing.status).toBe(404)
  expect(await missing.text()).toContain("<h1>404</h1>")
})

test("an error page module that failed to load is loaded again for the next error page", async () => {
  let loads = 0
  const get = app(async () => {
    if (++loads === 1) throw new Error("the error page did not load")
    return { default: () => "<p>own</p>" }
  })
  expect(await (await get("/missing")).text()).toContain("<h1>404</h1>")
  expect(await (await get("/missing")).text()).toContain("<p>own</p>")
  expect(loads).toBe(2)
})

test("an error page module without a default export answers with the built-in page", async () => {
  const missing = await app(async () => ({}))("/missing")
  expect(missing.status).toBe(404)
  expect(await missing.text()).toContain("<h1>404</h1>")
})
