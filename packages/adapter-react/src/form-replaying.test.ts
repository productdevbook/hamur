import { afterAll, expect, spyOn, test } from "bun:test"
import { createElement, type ReactElement } from "react"
import type { RenderContext } from "hamur/adapter"
import { cspHash } from "hamur/adapter"
import * as renderer from "./runtime/renderer.bun.ts"

const { renderToReadableStream } = renderer
let probeFailures = 0
const spy = spyOn(renderer, "renderToReadableStream").mockImplementation(((
  element: ReactElement,
  options?: Parameters<typeof renderToReadableStream>[1],
) => {
  if (element.type === "form" && probeFailures > 0) {
    probeFailures--
    return Promise.reject(new Error("probe failed"))
  }
  return renderToReadableStream(element, options)
}) as typeof renderToReadableStream)
afterAll(() => spy.mockRestore())

// A module instance of its own, so a probe another test file already ran is not reused.
const fresh = "./runtime/server.ts?form-replaying"
const { render } = (await import(fresh)) as typeof import("./runtime/server.ts")

const FormPage = () => createElement("form", { action: async () => {} }, createElement("button", null, "go"))

function context(scriptHashes: string[]): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    tree: { components: [{ id: "index", component: FormPage }] },
    payload: {},
    head: {} as RenderContext["head"],
    app: {} as RenderContext["app"],
    stream: false,
    baseURL: "/",
    href: (to) => String(to),
    scriptHashes,
  }
}

test("a failed form-replaying probe still renders the page with no hash, and the next hash document probes again", async () => {
  probeFailures = 1
  const failed: string[] = []
  const body = (await render(context(failed))).body as string
  expect(body).toContain("<button>go</button>")
  expect(body).toContain("<script>")
  expect(failed).toEqual([])
  expect(probeFailures).toBe(0)

  const retried: string[] = []
  const again = (await render(context(retried))).body as string
  const script = again.match(/<script>([\s\S]*?)<\/script>/)![1]!
  expect(retried).toEqual([await cspHash(script)])
})
