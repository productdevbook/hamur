// Run by index.test.ts in its own process, which has its own list of component files; prints JSON.
import { h } from "vue"
import { createAppContext, createAsyncData, createHead, createState } from "hamur/adapter"
import type { RenderContext } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import { renderedDocumentComponents } from "../../../hamur/src/app/document-names.ts"

const files = {
  alert: async () => ({ default: () => h("aside", "alert") }),
  badge: async () => ({ default: () => h("i", "badge") }),
  broken: () => Promise.reject(new Error("no such file")),
}
Bun.plugin({
  name: "document-files",
  setup(build) {
    build.module("#hamur/markdown-components", () => ({ exports: { default: files }, loader: "object" }))
  },
})
const { render } = await import("../runtime/server.ts")
const { useAsyncData } = await import("../index.ts")
const { MarkdownRenderer } = await import("../markdown.ts")

const documentOf = (name: string): MdRoot => ["root", {}, [name, {}]]

async function streamed(child: unknown) {
  const head = createHead()
  const app = createAppContext({
    state: createState(),
    config: { public: {} },
    head,
    asyncData: createAsyncData({ ssr: true }),
  })
  const { body } = await render({
    url: new URL("http://localhost/"),
    route: { name: "index", path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: [{ id: "page", component: () => h("main", [h("h1", "shell"), h(child as never)]) }] },
    payload: {},
    head,
    app,
    stream: true,
    baseURL: "/",
    href: String,
  } as unknown as RenderContext)
  const names = renderedDocumentComponents(app)
  return { names, html: (await new Response(body).text()).replace(/<!--.*?-->/g, "") }
}

const direct = await streamed(() => h(MarkdownRenderer, { value: documentOf("alert") }))
const behindData = await streamed({
  setup() {
    const { data } = useAsyncData("document", async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return documentOf("badge")
    })
    return () => h(MarkdownRenderer, { value: data.value! })
  },
})
const failed = await streamed(() => h(MarkdownRenderer, { value: documentOf("broken") })).catch(
  (error: Error) => error.message,
)
console.log(JSON.stringify({ direct, behindData, failed }))
