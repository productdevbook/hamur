import { expect, test } from "bun:test"
import { createAppContext, createState, createHead } from "hamur/adapter"
import { mount, update } from "./runtime/client.ts"
import { repaintPage, setCurrent, setRepaint } from "./context.ts"

const delay = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

// `isServer` is read once when the module loads, so the client build of `Await` needs `document` there and a module of its own.
async function clientAwait(): Promise<typeof import("./api.ts").Await> {
  const globals = globalThis as { document?: unknown }
  globals.document = {}
  try {
    const specifier = "./api.ts?client"
    return ((await import(specifier)) as typeof import("./api.ts")).Await
  } finally {
    delete globals.document
  }
}

test("on the client Await writes the fallback, and the page paints again with the value once the browser's promise settles", async () => {
  const Await = await clientAwait()
  const slow = delay(20, 2)
  let shown = ""
  const page = () => (shown = Await(slow, { fallback: "<p>waiting</p>", then: (value) => `<p>slow: ${value}</p>` }))
  let paints = 0
  setRepaint(() => {
    paints++
    page()
  })
  page()
  expect(shown).toBe("<p>waiting</p>")
  await delay(80, undefined)
  expect(shown).toBe("<p>slow: 2</p>")
  expect(paints).toBe(1)
  setRepaint(undefined)
})

test("on the client a rejection with an error option paints again with the error", async () => {
  const Await = await clientAwait()
  const failed = delay(20, 0).then(() => Promise.reject(new Error("late")))
  let shown = ""
  const page = () =>
    (shown = Await(failed, { fallback: "waiting", then: () => "value", error: (error) => `error: ${error.message}` }))
  setRepaint(page)
  page()
  expect(shown).toBe("waiting")
  await delay(80, undefined)
  expect(shown).toBe("error: late")
  setRepaint(undefined)
})

test("a paint replaces refresh callbacks and leaving for a static page releases its last data subscription", async () => {
  const app = createAppContext({ state: createState(), head: createHead(), config: { public: {} } })
  const globals = globalThis as { document?: unknown }
  globals.document = {}
  const specifier = "./api.ts?client"
  const { useAsyncData, useFetch } = (await import(specifier)) as typeof import("./api.ts")
  delete globals.document
  const calls: string[] = []
  let current = "a"
  const component = () => {
    const page = current
    if (page) useAsyncData("item", async () => calls.push(page), { immediate: false })
    return ""
  }
  const ctx = {
    app,
    head: { apply() {} },
    root: {},
    setRootHTML() {},
    route: { name: "page", path: "/", meta: {}, matched: [] },
    tree: { components: [{ id: "page", component }] },
  } as never
  await mount(ctx)
  useAsyncData("late", async () => 1, { immediate: false })
  repaintPage()
  useFetch("/after", { key: "after", immediate: false })
  current = "b"
  update(ctx)
  await app.asyncData.refreshHook("item")!()
  expect(calls).toEqual(["b"])
  current = ""
  update(ctx)
  await Promise.resolve()
  setCurrent(undefined)
  setRepaint(undefined)
  expect(app.asyncData.has("late")).toBe(false)
  expect(app.asyncData.has("after")).toBe(false)
  expect(app.asyncData.hookedKeys()).toEqual([])
  expect(app.asyncData.has("item")).toBe(false)
})
