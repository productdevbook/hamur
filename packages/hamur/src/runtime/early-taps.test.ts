import { expect, test } from "bun:test"
import type { RenderContext } from "../adapter/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import { resolveCsp } from "../config/defaults.ts"
import { cspHash } from "../shared/csp.ts"
import { earlyTapsText } from "./document.ts"
import { createAppHandler } from "./handler.ts"

const TAPS = "function earlyTaps(){}"
const pageText = earlyTapsText(TAPS, "hamur", { rootId: "r" })
const manifest = { entry: "/_hamur/e.js", css: [], routes: {}, importMap: { "#a": "/_hamur/a.js" } }

async function documentOf(
  meta: Record<string, unknown> | undefined,
  options: Partial<Parameters<typeof createAppHandler>[0]> = {},
) {
  const route: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    ...(meta?.hydrate === "islands" ? { islands: true } : {}),
    component: async () => ({ default: "index", ...(meta ? { meta } : {}) }),
  }
  const response = await createAppHandler({
    routes: [route],
    adapter: {
      render: async (ctx: RenderContext) => {
        ctx.head.push({ script: [{ src: "/head.js" }] })
        return { body: `<p>${ctx.route.name}</p>` }
      },
      renderComponent: async () => ({ html: "" }),
    } as never,
    rootId: "r",
    manifest,
    earlyTaps: TAPS,
    ...options,
  }).fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(response.status).toBe(200)
  return { response, text: await response.text() }
}

test("a page that hydrates runs the script after its import map and before its entry and the app's own head; one without client code has none", async () => {
  const { text } = await documentOf(undefined)
  const at = text.indexOf(`<script>${pageText}</script>`)
  expect(at).toBeGreaterThan(text.indexOf("<meta charset"))
  expect(at).toBeGreaterThan(text.indexOf('type="importmap"'))
  expect(at).toBeLessThan(text.indexOf('src="/head.js"'))
  expect(at).toBeLessThan(text.indexOf('src="/_hamur/e.js"'))
  expect(text.split("earlyTaps").length).toBe(2)
  expect((await documentOf({ scripts: false })).text).not.toContain("earlyTaps")
  expect((await documentOf({ hydrate: "islands" })).text).not.toContain("earlyTaps")
  expect((await documentOf(undefined, { ssr: false })).text).not.toContain("earlyTaps")
  expect((await documentOf(undefined, { earlyTaps: undefined })).text).not.toContain("earlyTaps")
})

test("the script carries the request's nonce, and a hash policy lists its hash", async () => {
  const strict = await documentOf(undefined, { server: { csp: resolveCsp({ mode: "nonce" }) } })
  const nonce = strict.response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]
  expect(strict.text).toContain(`<script nonce="${nonce}">${pageText}</script>`)
  const hashed = await documentOf(undefined, { server: { csp: resolveCsp({ mode: "hash" }) } })
  expect(hashed.response.headers.get("content-security-policy")).toContain(await cspHash(pageText))
})
