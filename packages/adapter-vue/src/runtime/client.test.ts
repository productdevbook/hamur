import { afterEach, beforeEach, expect, test } from "bun:test"
import { join } from "node:path"
import { EXPECTED_SCENARIOS } from "../../../../tests/utils/transition-scenarios.ts"
import { createRenderer, h } from "vue"
import { createError, type AppContext } from "hamur/app"
import { rootErrorHandler } from "./client.ts"
import { islandErrorHandler } from "./island-errors.ts"

interface Node {
  tag?: string
  text?: string
  children: Node[]
  parent: Node | null
}

const renderer = createRenderer<Node, Node>({
  createElement: (tag) => ({ tag, children: [], parent: null }),
  createText: (text) => ({ text, children: [], parent: null }),
  createComment: (text) => ({ text, children: [], parent: null }),
  setText: (node, text) => void (node.text = text),
  setElementText: (node, text) => void (node.children = text ? [{ text, children: [], parent: node }] : []),
  insert(node, parent, anchor) {
    const at = anchor ? parent.children.indexOf(anchor) : -1
    parent.children.splice(at < 0 ? parent.children.length : at, 0, node)
    node.parent = parent
  },
  remove(node) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    node.parent = null
  },
  parentNode: (node) => node.parent,
  nextSibling: (node) => (node.parent ? (node.parent.children[node.parent.children.indexOf(node) + 1] ?? null) : null),
  patchProp: () => {},
})

const g = globalThis as { reportError?: (error: unknown) => void }
const savedReportError = g.reportError
const savedConsoleError = console.error
beforeEach(() => {
  g.reportError = () => {}
  console.error = () => {}
})
afterEach(() => {
  g.reportError = savedReportError
  console.error = savedConsoleError
})

function hamurApp() {
  const hooked: unknown[] = []
  const shown: unknown[] = []
  const app = {
    hooks: { callHook: async (_name: string, error: unknown) => void hooked.push(error) },
    error: { show: (error: unknown) => void shown.push(error) },
  } as unknown as AppContext
  return { app, hooked, shown }
}

function mountWithHandler(
  thrown: unknown,
  handler: (app: AppContext) => ReturnType<typeof rootErrorHandler> = rootErrorHandler,
) {
  const hamur = hamurApp()
  let press = () => {}
  const Button = {
    emits: ["press"],
    setup: (_: unknown, { emit }: { emit: (event: "press") => void }) => {
      press = () => emit("press")
      return () => h("button", "press")
    },
  }
  const Page = {
    setup: () => () =>
      h(Button, {
        onPress: () => {
          throw thrown
        },
      }),
  }
  const app = renderer.createApp(Page)
  app.config.errorHandler = handler(hamur.app)
  app.mount({ tag: "body", children: [], parent: null })
  press()
  return hamur
}

test("a non-fatal error from a click handler calls app:error and leaves the page", async () => {
  const thrown = new Error("click broke")
  const { hooked, shown } = mountWithHandler(thrown)
  await Promise.resolve()
  expect((hooked[0] as Error).message).toBe("click broke")
  expect(shown).toEqual([])
})

test("a fatal error from a click handler shows the error page", async () => {
  const thrown = createError({ status: 403, message: "forbidden", fatal: true })
  const { hooked, shown } = mountWithHandler(thrown)
  await Promise.resolve()
  expect(hooked).toEqual([thrown])
  expect(shown).toEqual([thrown])
})

test("a throw in render is a render failure and shows the error page", async () => {
  const hamur = hamurApp()
  const Page = {
    render: () => {
      throw new Error("render broke")
    },
  }
  const app = renderer.createApp(Page)
  app.config.errorHandler = rootErrorHandler(hamur.app)
  app.mount({ tag: "body", children: [], parent: null })
  await Promise.resolve()
  expect((hamur.shown[0] as Error).message).toBe("render broke")
})

test("a throw in an island's setup fails the island: app:error hears source island with its name, and no error page shows", async () => {
  const infos: unknown[] = []
  const shown: unknown[] = []
  const app = {
    hooks: { callHook: async (_name: string, _error: unknown, info: unknown) => void infos.push(info) },
    error: { show: (error: unknown) => void shown.push(error) },
  } as unknown as AppContext
  const el = {
    childNodes: [],
    getAttribute: (name: string) => (name === "component" ? "#hamur-chunk/islands/vue/Like" : null),
    replaceChildren: () => {},
  } as unknown as Element
  const reported: unknown[] = []
  g.reportError = (error) => void reported.push((error as Error).message)
  const Like = {
    setup: () => {
      throw new Error("setup broke")
    },
  }
  const island = renderer.createApp(Like)
  island.config.errorHandler = islandErrorHandler(app, el)
  island.mount({ tag: "body", children: [], parent: null })
  await Promise.resolve()
  expect(infos).toEqual([{ source: "island", island: "vue/Like" }])
  expect(reported).toEqual(["Island vue/Like failed to hydrate"])
  expect(shown).toEqual([])
})

test("outside dev an error from a click handler is logged to the console, not reported to the window", async () => {
  const reported: unknown[] = []
  const logged: unknown[] = []
  g.reportError = (error) => void reported.push(error)
  console.error = (error) => void logged.push(error)
  const thrown = new Error("click broke")
  mountWithHandler(thrown)
  await Promise.resolve()
  expect(logged).toEqual([thrown])
  expect(reported).toEqual([])
})

test("an error from an island's click handler is raised on window, as a React island's is, and the island stays", async () => {
  const reported: unknown[] = []
  g.reportError = (error) => void reported.push(error)
  const replaced: unknown[] = []
  const el = {
    childNodes: [],
    getAttribute: (name: string) => (name === "component" ? "#hamur-chunk/islands/vue/Like" : null),
    replaceChildren: (...nodes: unknown[]) => void replaced.push(nodes),
  } as unknown as Element
  const thrown = new Error("click broke")
  const { hooked, shown } = mountWithHandler(thrown, (app) => islandErrorHandler(app, el))
  await Promise.resolve()
  expect(reported).toEqual([thrown])
  expect(hooked).toEqual([])
  expect(shown).toEqual([])
  expect(replaced).toEqual([])
})

test("an update reaches the core as DOM mutations: a page swap, a layout swap, a turned-off page transition and an update with no element", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "../test/transition-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual(EXPECTED_SCENARIOS)
})
