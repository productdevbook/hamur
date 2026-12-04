import { afterAll, describe, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const fixtures: Fixture[] = []

afterAll(async () => {
  for (const fixture of fixtures) await fixture.close()
})

const html = { headers: { accept: "text/html" } }

describe.each(["bun", "node", "cloudflare"])("%s preset", (preset) => {
  let app: Fixture
  const hookLines = async () => ((await app.json("/api/hook-lines")) as { lines: string[] }).lines.slice()

  test("builds", async () => {
    app = await buildFixture("error-handler", { preset })
    fixtures.push(app)
  }, 120_000)

  test("/api/missing answers the error handler's problem+json", async () => {
    const response = await app.fetch("/api/missing")
    expect(response.status).toBe(404)
    expect(response.headers.get("content-type")).toBe("application/problem+json")
    expect(await response.json()).toEqual({ type: "about:blank", title: "Not Found", status: 404 })
    expect(response.headers.get("x-layer-error")).toBeNull()
  })

  test("/nope renders the app's error page; the layer's handler runs after the app's undefined", async () => {
    const response = await app.fetch("/nope", html)
    expect(response.status).toBe(404)
    expect(response.headers.get("x-layer-error")).toBe("base")
    expect(await response.text()).toContain("<main><h1>App error page</h1><p>404 Not Found</p></main>")
  })

  test("an error class mapped through next(createError({ status: 404 })) is a 404 page", async () => {
    const response = await app.fetch("/gone", html)
    expect(response.status).toBe(404)
    expect(response.headers.get("x-layer-error")).toBe("base")
    expect(await response.text()).toContain("<p>404 Not Found</p>")
  })

  test("a handler that throws keeps Hamur's JSON answer and logs one line with phase hook", async () => {
    const before = (await hookLines()).length
    const response = await app.fetch("/api/throws")
    expect(response.status).toBe(404)
    expect(response.headers.get("content-type")).toContain("application/json")
    expect(await response.json()).toEqual({ status: 404, message: "Not Found" })
    expect((await hookLines()).slice(before)).toEqual(["app handler broke"])
  })

  test("the render handler stamps pages and the error page, not /api/*; the app's wraps the layer's", async () => {
    const page = await app.fetch("/", html)
    expect(page.headers.get("x-rendered-by")).toBe("hamur")
    expect(page.headers.get("x-layer-render")).toBe("inside")
    expect(await page.text()).toContain("<h1>Home</h1>")
    expect((await app.fetch("/nope", html)).headers.get("x-rendered-by")).toBe("hamur")
    expect((await app.fetch("/gone", html)).headers.get("x-rendered-by")).toBe("hamur")
    const route = await app.fetch("/api/hello")
    expect(await route.json()).toEqual({ hello: "world" })
    expect(route.headers.get("x-rendered-by")).toBeNull()
    expect((await app.fetch("/api/missing")).headers.get("x-rendered-by")).toBeNull()
  })

  test("render() may be called once per request", async () => {
    const [first, second] = await Promise.all([app.fetch("/twice", html), app.fetch("/twice", html)])
    for (const response of [first!, second!]) {
      expect(response.status).toBe(200)
      expect(response.headers.get("x-twice")).toBe("render() was called twice")
      expect(await response.text()).toContain("<h1>Twice</h1>")
    }
  })
})
