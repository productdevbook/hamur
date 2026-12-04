import { afterAll, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { inCallerContext, NO_CHROME_AT_RUN_TIME, webViewRaster } from "./bun.ts"
import type { RasterJob } from "./job.ts"
import type { View } from "./webview.ts"

const JOB: RasterJob = { html: "<h1>A</h1>", width: 1200, height: 630, baseURL: "/", page: "/blog/a", template: "Post" }

test("on bun without Chrome the route answers SVG, logged once, and Chrome is not looked for again", async () => {
  const warnings: string[] = []
  let looked = 0
  const raster = webViewRaster(false, {
    warn: (message) => void warnings.push(message),
    create: () => {
      looked++
      throw new Error("Failed to spawn Chrome (set BUN_CHROME_PATH, backend.path, or install Chrome/Chromium)")
    },
  })
  expect(
    await Promise.all([raster(JOB, { origin: "http://localhost" }), raster(JOB, { origin: "http://localhost" })]),
  ).toEqual([undefined, undefined])
  expect(await raster(JOB, { origin: "http://localhost" })).toBeUndefined()
  expect(warnings).toEqual([NO_CHROME_AT_RUN_TIME])
  expect(looked).toBe(2)
})

test("an error other than a missing Chrome fails the request", async () => {
  const raster = webViewRaster(false, {
    warn: () => {},
    timeout: 5,
    create: () => ({
      navigate: async () => {},
      cdp: async () => ({ frameTree: { frame: { id: "f" } } }) as never,
      addEventListener: () => {},
      evaluate: () => new Promise(() => {}),
      screenshot: async () => new Blob([]),
      close: () => {},
    }),
  })
  await expect(raster(JOB, { origin: "http://localhost" })).rejects.toThrow(
    'og-image: /blog/a: template "Post" did not finish loading in 0.005 s',
  )
})

test("another error making a view fails the request and does not stop the next one from looking for Chrome", async () => {
  const warnings: string[] = []
  let looked = 0
  const raster = webViewRaster(false, {
    warn: (message) => void warnings.push(message),
    create: () => {
      looked++
      throw new Error("Too many open files")
    },
  })
  await expect(raster(JOB, { origin: "http://localhost" })).rejects.toThrow("Too many open files")
  await expect(raster(JOB, { origin: "http://localhost" })).rejects.toThrow("Too many open files")
  expect(looked).toBe(2)
  expect(warnings).toEqual([])
})

const store = new AsyncLocalStorage<string>()
const outside: Array<() => void> = []
const drainOutside = setInterval(() => {
  for (const run of outside.splice(0)) run()
}, 1)
afterAll(() => clearInterval(drainOutside))

test("a read made from a callback outside the request's context runs in the context of the call that made the reader", async () => {
  const seen: Array<string | undefined> = []
  const read = async (path: string) => (seen.push(store.getStore()), new Response(path))
  const reader = store.run("request", () => inCallerContext(read))
  const answer = await new Promise<Response | undefined>((resolve) =>
    outside.push(() => void reader.serve("/logo.png").then(resolve)),
  )
  reader.stop()
  expect(await answer!.text()).toBe("/logo.png")
  expect(seen).toEqual(["request"])
  expect(await reader.serve("/late.png")).toBeUndefined()
})

test("on bun the page's requests reach the public files in the request's context, though Chrome's callbacks carry none", async () => {
  const seen: Array<string | undefined> = []
  const raster = webViewRaster(false, {
    warn: () => {},
    read: async (path) => (seen.push(`${store.getStore()} ${path}`), new Response(new Uint8Array([1]))),
    create: (): View => {
      let listener: ((event: Event) => void) | undefined
      return {
        navigate: async () => {},
        addEventListener: (_type, fn) => void (listener = fn),
        cdp: async (method: string) => {
          if (method === "Page.setDocumentContent")
            outside.push(() =>
              listener!(
                new MessageEvent("Fetch.requestPaused", {
                  data: {
                    requestId: "r1",
                    resourceType: "Image",
                    request: { url: "https://og.hamur.invalid/logo.png", method: "GET" },
                  },
                }),
              ),
            )
          return (method === "Page.getFrameTree" ? { frameTree: { frame: { id: "main" } } } : {}) as never
        },
        evaluate: async () => (await Bun.sleep(5), true) as never,
        screenshot: async () => new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]),
        close: () => {},
      }
    },
  })
  await store.run("request", () => raster(JOB, { origin: "http://localhost" }))
  expect(seen).toEqual(["request /logo.png"])
})
