import { afterEach, describe, expect, test } from "bun:test"
import { Suspense, createElement, use } from "react"
import type { RenderContext } from "hamur/adapter"
import { createError, isHamurError } from "hamur/app"
import { BoundaryIdContext } from "./boundary.ts"
import { ErrorBoundary } from "./index.ts"
import { render } from "./runtime/server.ts"

const FIELD = "_currentValue"

// React's dev build calls components outside a render to describe a stack, so the page must not create the promise.
let promise: Promise<string>

function Late() {
  return createElement("p", null, use(promise))
}

function Page() {
  return createElement(
    "main",
    null,
    createElement(
      ErrorBoundary,
      { fallback: ({ error }) => createElement("i", null, `caught ${(error as Error).message}`) },
      createElement(Suspense, { fallback: createElement("p", null, "Loading") }, createElement(Late)),
    ),
  )
}

async function renderLate(app: object = {}): Promise<string> {
  const late = Promise.withResolvers<string>()
  promise = late.promise
  const ctx = {
    url: new URL("http://localhost/"),
    route: { name: "index", path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: [{ id: "p", component: Page }] },
    payload: {},
    head: {},
    app,
    stream: true,
  } as unknown as RenderContext
  const { body } = await render(ctx)
  if (typeof body === "string") return body
  const decoder = new TextDecoder()
  let html = ""
  for await (const chunk of body) {
    html += decoder.decode(chunk, { stream: true })
    if (html.includes("Loading")) late.reject(new Error("late kaboom"))
  }
  return html
}

const states = (html: string) =>
  [...html.matchAll(/<script type="application\/json" data-hamur-boundary>([\s\S]*?)<\/script>/g)].map((match) =>
    JSON.parse(match[1]!),
  )

const original = Object.getOwnPropertyDescriptor(BoundaryIdContext, FIELD)

afterEach(() => {
  if (original) Object.defineProperty(BoundaryIdContext, FIELD, original)
})

describe("an ErrorBoundary error after the streamed shell", () => {
  test(`canary: react-dom keeps a retried task's context value in ${FIELD}`, async () => {
    const html = await renderLate()
    const found = states(html).flatMap((state) => Object.values(state))
    if (!original || found.length !== 1 || !html.includes("hamur-boundary:")) {
      throw new Error(`React internal ${FIELD} changed: hamur-boundary falls back`)
    }
    expect(found).toEqual([{ name: "Error", message: "late kaboom" }])
  })

  test("with the app's maskError the streamed state holds the masked error", async () => {
    const app = { maskError: (error: unknown) => (isHamurError(error) ? error : createError({ status: 500 })) }
    const html = await renderLate(app)
    expect(states(html).flatMap((state) => Object.values(state))).toEqual([
      { name: "HamurError", message: "Internal Server Error", status: 500, statusText: "Internal Server Error" },
    ])
  })

  for (const [name, read] of [
    ["is missing", () => undefined],
    ["is not a string", () => ({ id: "x" })],
    ["is not a boundary of this request", () => "«R0»"],
  ] as const) {
    test(`when ${FIELD} ${name}, the client renders the Suspense again as before`, async () => {
      Object.defineProperty(BoundaryIdContext, FIELD, { configurable: true, get: read, set: () => {} })
      const html = await renderLate()
      expect(html).toContain("<p>Loading</p>")
      expect(html).toContain('$RX("B:0"')
      expect(html).not.toContain("data-hamur-boundary")
      expect(html).not.toContain("hamur-boundary:")
      expect(html).not.toContain("caught")
    })
  }
})
