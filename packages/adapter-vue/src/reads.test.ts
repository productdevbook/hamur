import { describe, expect, test } from "bun:test"
import { createRenderer, h, watch } from "vue"
import type { ClientContext, RenderContext } from "hamur/adapter"
import {
  COVERED,
  DECLARATIONS,
  LEVELS,
  NAVIGATED,
  italics,
  navigations,
  readsContext,
  readsPages,
  shown,
} from "../../../tests/utils/page-reads.ts"
import { createRoot } from "./context.ts"
import { Outlet, useData } from "./index.ts"
import { render } from "./runtime/server.ts"

const callsOf = () =>
  DECLARATIONS.map((reads) => {
    const data = useData(reads)
    return () => data.value
  })

const Case = {
  inheritAttrs: false,
  props: { label: { type: String, default: "boundary" }, side: Boolean },
  setup(props: { label: string; side: boolean }, { slots }: { slots: { default?: () => unknown } }) {
    const calls = callsOf()
    return () => [
      h("i", shown(props.label, calls)),
      slots.default?.() as never,
      props.side ? h(Outlet, { name: "side" }) : null,
    ]
  },
}
const Broken = {
  setup() {
    throw new Error("broke")
  },
}
const pages = readsPages(Case, Broken)
const texts = async (page: (typeof pages)[keyof typeof pages]) => {
  const { body } = await render(readsContext("blog", page) as unknown as RenderContext)
  return italics(await new Response(body).text())
}

interface Node {
  children: Node[]
  parent: Node | null
}
const node = (): Node => ({ children: [], parent: null })
const remove = (child: Node) => {
  child.parent?.children.splice(child.parent.children.indexOf(child), 1)
  child.parent = null
}
const renderer = createRenderer<Node, Node>({
  createElement: node,
  createText: node,
  createComment: node,
  setText: () => {},
  setElementText: () => {},
  insert(child, parent, anchor) {
    remove(child)
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
    child.parent = parent
  },
  remove,
  parentNode: (child) => child.parent,
  nextSibling: (child) => child.parent?.children[child.parent.children.indexOf(child) + 1] ?? null,
  patchProp: () => {},
})

describe("useData(reads)", () => {
  test("a layout, its page and a slot of the page each get their own data and that of the levels above", async () => {
    expect(await texts(pages.levels)).toEqual(LEVELS)
  })

  test("a boundary gets the data of the layout, and HAMUR_E3083 for its page's own", async () => {
    expect(await texts(pages.caughtByTheRender)).toEqual(COVERED)
    expect(await texts(pages.caughtByTheLoad)).toEqual(COVERED)
  })

  test("data that is not there throws at every read, not only at the first", () => {
    const codes: unknown[] = []
    const Page = {
      setup() {
        const data = useData(DECLARATIONS[0]!)
        for (let at = 0; at < 2; at++)
          try {
            codes.push(data.value)
          } catch (error) {
            codes.push((error as { code?: string }).code)
          }
        return () => h("p")
      },
    }
    const { reads } = pages.levels.components[1]!
    const components = [{ id: "a", component: Page, ...(reads ? { reads } : {}) }]
    const root = createRoot(readsContext("a", { components, payload: { data: {} } }) as unknown as ClientContext)
    const app = renderer.createApp(root.component)
    root.install(app)
    app.mount(node())
    expect(codes).toEqual(["HAMUR_E3081", "HAMUR_E3081"])
  })

  test("a client navigation throws for a page on screen without data and never for one it leaves, also to a watcher that runs at once", async () => {
    const page = () => ({
      props: { label: { type: String, required: true } },
      setup(props: { label: string }) {
        const calls = callsOf()
        watch(
          () => shown(props.label, calls),
          () => {},
          { flush: "sync" },
        )
        return () => h("p")
      },
    })
    const Layout = {
      setup:
        (_: unknown, { slots }: { slots: { default?: () => unknown } }) =>
        () =>
          h("main", slots.default?.() as never),
    }
    let root: ReturnType<typeof createRoot> | undefined
    const result = await navigations(
      { Layout, Leaving: page(), Plain: { render: () => h("p") }, Twin: page() },
      (context) => {
        if (root) return root.update(context as unknown as ClientContext)
        root = createRoot(context as unknown as ClientContext)
        const app = renderer.createApp(root.component)
        root.install(app)
        app.mount(node())
      },
    )
    expect(result).toEqual(NAVIGATED)
  })
})
