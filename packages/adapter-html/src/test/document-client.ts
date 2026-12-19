// Run by index.test.ts in its own process: the adapter reads `document` when it loads to tell the browser from the server; prints JSON.
import type { AppContext } from "hamur/app"
import type { MdRoot } from "hamur/markdown"
Object.assign(globalThis, { document: {} })
const alert = Promise.withResolvers<{ default: () => string }>()
const files = {
  alert: () => alert.promise,
  broken: async () => ({
    default: () => {
      throw new Error("broken")
    },
  }),
}
Bun.plugin({
  name: "document-files",
  setup(build) {
    build.module("#hamur/markdown-components", () => ({ exports: { default: files }, loader: "object" }))
  },
})
const { createAsyncData } = await import("hamur/adapter")
const { hydrate, update } = await import("../runtime/client.ts")
const { MarkdownRenderer } = await import("../markdown.ts")

const errors: string[] = []
const root = { innerHTML: "server markup", querySelector: () => null, querySelectorAll: () => [] }
const app = {
  asyncData: createAsyncData({ initial: {} }),
  error: {
    get: () => undefined,
    subscribe: () => () => {},
    show: (error: Error) => void errors.push(error.message),
    clear: async () => {},
  },
} as unknown as AppContext
const page = (value: MdRoot) =>
  ({
    url: new URL("http://localhost/"),
    route: { name: "index", path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: [{ id: "page", component: () => `<main>${MarkdownRenderer({ value })}</main>` }] },
    payload: { data: {} },
    app,
    baseURL: "/",
    head: { push: () => ({ dispose() {} }), apply() {} },
    root,
    setRootHTML: (html: string) => void (root.innerHTML = html.replace(/<!--\/?hamur-(?:page|layout)-->/g, "")),
    navigator: {},
  }) as never
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

await hydrate(page(["root", {}, ["p", {}, "old"]]))
const seen = [root.innerHTML]
update(page(["root", {}, ["alert", {}]]))
await settle()
seen.push(root.innerHTML)
alert.resolve({ default: () => "<aside>alert</aside>" })
await settle()
seen.push(root.innerHTML)
update(page(["root", {}, ["broken", {}]]))
await settle()
console.log(JSON.stringify({ seen, errors }))
