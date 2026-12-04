import { expect, expectTypeOf, test } from "bun:test"
import type { ComputedRef } from "vue"
import { createRenderer, createSSRApp, isRef, nextTick } from "vue"
import { renderToString } from "vue/server-renderer"
import type { ClientContext, RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { createRoot } from "../../../adapter-vue/src/context.ts"
import { render } from "../../../adapter-vue/src/runtime/server.ts"
import { useLocale, type CurrentLocale } from "./vue.ts"
import { i18n, noPrefixI18n, routes, type TestRoute } from "./test/runtime.ts"
import { Page, mounts } from "./test/vue-page.ts"
import { BoldPage, PlainPage } from "./test/vue-rich.ts"

const source = (route: TestRoute, component: unknown = Page) =>
  ({
    url: new URL(`http://localhost${route.path}`),
    route,
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: {},
    app: { i18n },
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  }) as unknown as RenderContext & ClientContext

const html = async (route: TestRoute, component?: unknown) =>
  String((await render(source(route, component))).body).replace(/<!--.*?-->/g, "")

test("a server render on /fr/a-propos is French with the localized paths", async () => {
  expect(await html(routes.frAbout)).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/hawl</p>")
})

test("/ar/hawl is rtl and an error page for /fr/nope is French", async () => {
  expect(await html(routes.arAbout)).toBe("<p>Marhaba Ada|ar|ar-EG|rtl|3|/ar/hawl|/ar/hawl</p>")
  expect(await html(routes.frNope)).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/nope</p>")
})

test("t.rich renders a handler's result inside the sentence, and a tag without a handler renders its chunks as text", async () => {
  expect(await html(routes.fr, BoldPage)).toBe("<p>Hello <b>Ada</b>!</p>")
  expect(await html(routes.fr, PlainPage)).toBe("<p>Hello &lt;script&gt;!</p>")
})

test("useLocale is a ref", async () => {
  let locale: unknown
  const Probe = { setup: () => ((locale = useLocale()), () => null) }
  const root = createRoot({ ...source(routes.fr), tree: { components: [{ id: "probe", component: Probe }] } })
  const app = createSSRApp(root.component)
  root.install(app)
  await renderToString(app)
  expect(isRef(locale)).toBe(true)
})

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

const textOf = (node: Node): string => node.text ?? node.children.map(textOf).join("")

test("after a navigation from /fr to / the same component shows English and mounts once", async () => {
  const container: Node = { tag: "body", children: [], parent: null }
  const root = createRoot(source(routes.fr))
  const app = renderer.createApp(root.component as never)
  root.install(app)
  app.mount(container)
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(textOf(container)).toContain("Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar")
  await root.update(source(routes.home))
  expect(textOf(container)).toContain("Hello Ada|en|en|ltr|3|/about|/ar")
  expect(mounts).toEqual([1])
})

test("setLocale('fr') under no_prefix re-renders French and the mount counter stays 1", async () => {
  const runtime = noPrefixI18n(async () => {})
  const before = mounts.length
  const container: Node = { tag: "body", children: [], parent: null }
  const root = createRoot({ ...source(routes.about), app: { i18n: runtime } } as unknown as ReturnType<typeof source>)
  const app = renderer.createApp(root.component as never)
  root.install(app)
  app.mount(container)
  await nextTick()
  expect(textOf(container)).toContain("Hello Ada|en|en|ltr|3|/about|/about")
  await runtime.setLocale("fr")
  await nextTick()
  expect(textOf(container)).toContain("Bonjour Ada|fr|fr-FR|ltr|3|/about|/about")
  expect(mounts.length - before).toBe(1)
})

test("useLocale has the shape of its library", () => {
  expectTypeOf<ReturnType<typeof useLocale>>().toEqualTypeOf<ComputedRef<CurrentLocale>>()
})
