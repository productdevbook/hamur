import { expect, test } from "bun:test"
import { createAppContext } from "../app/app.ts"
import type { Head } from "../app/head.ts"
import { createHead } from "../app/head.ts"
import { documentComponents, documentFiles } from "../app/document-components.ts"
import { createState } from "../app/state.ts"
import type { MdRoot } from "../markdown/ast.ts"
import { markWaiting, renderInPasses } from "./index.ts"

const appContext = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

function recordingHead() {
  const disposed: string[] = []
  const pushed: string[] = []
  const head = {
    push(input: { title?: string }) {
      const title = input.title ?? ""
      pushed.push(title)
      return { patch() {}, dispose: () => void disposed.push(title) }
    },
    render: () => ({ htmlAttrs: "", head: [], bodyAttrs: "" }),
    apply() {},
  } as unknown as Head
  return { head, pushed, disposed }
}

test("a render that waits on nothing is the only pass", async () => {
  const app = appContext()
  const { head, pushed, disposed } = recordingHead()
  const passes: number[] = []
  const result = await renderInPasses({
    app,
    head,
    render: (headOfPass, pass) => (passes.push(pass), headOfPass.push({ title: "t" }), "html"),
  })
  expect(result).toBe("html")
  expect(passes).toEqual([1])
  expect(pushed).toEqual(["t"])
  expect(disposed).toEqual([])
})

test("a pending non-lazy entry drops the pass, disposes its head entries, awaits the store and renders again", async () => {
  const app = appContext()
  const { head, disposed } = recordingHead()
  const dropped: string[] = []
  const result = await renderInPasses({
    app,
    head,
    render: (headOfPass, pass) => {
      headOfPass.push({ title: `pass ${pass}` })
      const entry = app.asyncData.fetch("k", async () => "value")
      if (entry.status === "pending") markWaiting(app.asyncData)
      return `${pass}:${entry.data ?? "-"}`
    },
    drop: (previous) => void dropped.push(previous),
  })
  expect(result).toBe("2:value")
  expect(dropped).toEqual(["1:-"])
  expect(disposed).toEqual(["pass 1"])
})

test("a render that never settles stops at 8 passes and returns the last render", async () => {
  const app = appContext()
  const { head, disposed } = recordingHead()
  let passes = 0
  const result = await renderInPasses({
    app,
    head,
    render: (headOfPass, pass) => {
      passes++
      headOfPass.push({ title: `pass ${pass}` })
      app.asyncData.fetch(`k${pass}`, async () => pass)
      markWaiting(app.asyncData)
      return pass
    },
  })
  expect(passes).toBe(8)
  expect(result).toBe(8)
  expect(disposed).toEqual([1, 2, 3, 4, 5, 6, 7].map((pass) => `pass ${pass}`))
})

test("a document whose component file still loads causes another pass on its own, and the file's error ends the render", async () => {
  const value: MdRoot = ["root", {}, ["alert", {}]]
  const render = async (load: () => Promise<{ default: unknown }>) => {
    const files = documentFiles({ alert: load })
    const app = appContext()
    const { head } = recordingHead()
    const passes: string[][] = []
    const result = await renderInPasses({
      app,
      head,
      render: () => {
        const { components, loading } = documentComponents<string>(app, value, files, undefined)
        passes.push(Object.keys(components))
        return loading ? "" : components.alert!
      },
    })
    return { result, passes }
  }
  expect(await render(async () => ({ default: "alert" }))).toEqual({ result: "alert", passes: [[], ["alert"]] })
  await expect(render(() => Promise.reject(new Error("alert broke")))).rejects.toThrow("alert broke")
})

test("the error page of a render that threw before its document's file failed renders once, without that file's error", async () => {
  const app = appContext()
  const { head } = recordingHead()
  const files = documentFiles({ alert: () => Promise.reject(new Error("alert broke")) })
  await expect(
    renderInPasses({
      app,
      head,
      render: async () => {
        await documentComponents(app, ["root", {}, ["alert", {}]], files, undefined).loading
        return "page"
      },
    }),
  ).rejects.toThrow("alert broke")
  const passes: number[] = []
  expect(await renderInPasses({ app, head, render: (_, pass) => (passes.push(pass), "error page") })).toBe("error page")
  expect(passes).toEqual([1])
})

test("a lazy entry does not cause another pass", async () => {
  const app = appContext()
  const { head } = recordingHead()
  let passes = 0
  await renderInPasses({
    app,
    head,
    render: () => {
      passes++
      app.asyncData.fetch("k", async () => "value", { lazy: true })
      return "html"
    },
  })
  expect(passes).toBe(1)
})

test("a flag set before the first pass does not cause a second pass", async () => {
  const app = appContext()
  const { head } = recordingHead()
  markWaiting(app.asyncData)
  let passes = 0
  await renderInPasses({ app, head, render: () => (passes++, "html") })
  expect(passes).toBe(1)
})

test("an app without a store renders once", async () => {
  const { head } = recordingHead()
  let passes = 0
  await renderInPasses({ app: {}, head, render: () => (passes++, "html") })
  expect(passes).toBe(1)
})

test("a pass hands the push options on, so a server-only entry stays server-only", async () => {
  const app = appContext()
  const head = createHead()
  await renderInPasses({
    app,
    head,
    render: (headOfPass) => (
      headOfPass.push({ meta: [{ property: "og:title", content: "T" }] }, { server: true }),
      "html"
    ),
  })
  expect(head.render().head).toEqual(['<meta property="og:title" content="T" data-hamur-head="s">'])
})
