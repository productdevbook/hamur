// Run by index.test.ts in its own process: an island that throws as React renders it into the fake DOM; prints JSON.
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"

process.env.NODE_ENV = "production"
installFakeDom()
const logged: string[] = []
Object.defineProperty(globalThis, "reportError", {
  configurable: true,
  writable: true,
  value: (error: Error) => void logged.push(error.message),
})
const { createAppContext, createHead, createState } = await import("hamur/adapter")
const { mountIsland } = await import("../runtime/island.ts")
type Context = Parameters<typeof mountIsland>[3]

const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const reports: unknown[] = []
app.hooks.hook("app:error", (error, info) => void reports.push({ ...info, message: error.message }))
const el = document.createElement("hamur-island")
el.setAttribute("component", "#hamur-chunk/islands/Broken")
createFakeDom().root.appendChild(el as never)
function Broken(): never {
  throw new Error("island broke")
}
const route = { name: "", path: "/", fullPath: "/", params: {}, query: {}, search: {}, hash: "", meta: {}, matched: [] }
mountIsland(el, Broken, {}, { app, route, baseURL: "/", idPrefix: "i0", slots: {} } as unknown as Context)
await new Promise((resolve) => setTimeout(resolve, 50))
console.log(JSON.stringify({ reports, logged, children: el.childNodes.length }))
