// Run by error.test.ts in its own process: Preact renders into the fake DOM while the app's error store still holds the last error; prints JSON.
import type { ComponentChildren } from "preact"
import type { ErrorPageProps } from "hamur/app"
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
const { h } = await import("preact")
const { mount, update } = await import("../runtime/client.ts")
const { useError } = await import("../index.ts")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
const listeners = new Set<() => void>()
let stored: ErrorPageProps | undefined
const set = (error: ErrorPageProps | undefined) => {
  stored = error
  for (const listener of [...listeners]) listener()
}
const app = {
  error: { get: () => stored, subscribe: (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn)) },
}
const ErrorPage = () => h("main", null, `page ${useError()?.message}`)
const Layout = ({ children }: { children?: ComponentChildren }) =>
  h("div", null, `layout ${useError()?.message ?? "none"} `, children)
const Home = () => "home"
const NotFound = () => `caught ${useError()?.message}`
const context = (tree: object) =>
  ({
    url: new URL("http://localhost/"),
    route: { name: "x", path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree,
    payload: { data: {} },
    head: {},
    app,
    baseURL: "/",
    root: dom.root,
  }) as unknown as Context
const text = () => dom.root.textContent
const effects = () => new Promise((resolve) => setTimeout(resolve, 150))
const layout = { id: "layout:default", component: Layout }
const home = { components: [layout, { id: "index", component: Home }] }
const caught = {
  components: [
    layout,
    {
      id: ":not-found",
      caught: "not-found",
      component: NotFound,
      props: { error: { status: 404, message: "missing" } },
    },
  ],
}
const failed = Object.assign(new Error("first"), { status: 500 })

set({ status: 500, message: "first", url: "/" } as ErrorPageProps)
await mount(context({ components: [{ id: "error", component: ErrorPage }], error: failed }))
await effects()
const shown = [text()]
set({ status: 500, message: "second", url: "/" } as ErrorPageProps)
await effects()
shown.push(text())

await update(context(home))
const recovered = text()
set(undefined)
await effects()
const settled = text()

await update(context(caught))
const below = text()
await update(context(home))
const left = text()
console.log(JSON.stringify({ shown, recovered, settled, below, left }))
