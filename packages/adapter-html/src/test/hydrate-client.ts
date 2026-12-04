// Run by index.test.ts in its own process: the adapter reads `document` when it loads to tell the browser from the server; prints JSON.
import type { AppContext } from "hamur/app"
Object.assign(globalThis, { document: {} })
const { createAsyncData } = await import("hamur/adapter")
const { useFetch } = await import("../index.ts")
const { hydrate } = await import("../runtime/client.ts")

const SERVER_HTML = "<p>server markup</p>"
const fetcher = Object.assign(async () => 42, { raw: () => {} })

async function hydrated(payload: object, page: () => string) {
  let runs = 0
  const asyncData = createAsyncData({ initial: {} })
  const root = { innerHTML: SERVER_HTML, querySelector: () => null }
  await hydrate({
    url: new URL("http://localhost/"),
    route: { name: "index", path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: [{ id: "index", component: () => (runs++, page()) }] },
    payload,
    app: { asyncData, fetch: fetcher } as unknown as AppContext,
    baseURL: "/",
    head: { push: () => ({ dispose() {} }), apply() {} },
    root,
    setRootHTML: (html: string) => void (root.innerHTML = html.replace(/<!--\/?hamur-(?:page|layout)-->/g, "")),
    navigator: {},
  } as never)
  const afterHydrate = { runs, html: root.innerHTML }
  asyncData.endHydration()
  await new Promise((resolve) => setTimeout(resolve, 20))
  return { afterHydrate, runs, html: root.innerHTML }
}

const plain = await hydrated({ data: {} }, () => `<p>${useFetch("/api/n").status}</p>`)
const deferred = await hydrated({ data: { $deferred: true } }, () => {
  const n = useFetch<number>("/api/n", { server: false })
  return `<p>${n.status} ${n.data ?? "none"}</p>`
})
console.log(JSON.stringify({ plain, deferred }))
