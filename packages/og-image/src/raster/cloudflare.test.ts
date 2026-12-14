import { expect, test } from "bun:test"
import { cloudflareRaster } from "./cloudflare.ts"
import type { RasterJob } from "./job.ts"

const JOB: RasterJob = { html: "<h1>A</h1>", width: 1200, height: 630, baseURL: "/", page: "/blog/a", template: "Post" }
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])

test("on cloudflare the binding's screenshot quick action renders the wrapper document, whose URLs are the site's", async () => {
  const asked: unknown[] = []
  const BROWSER = {
    quickAction: async (action: string, options: unknown) => (asked.push([action, options]), new Response(PNG)),
  }
  const raster = cloudflareRaster("BROWSER", { warn: () => {} })
  expect(
    await raster(JOB, { origin: "https://worker.example.workers.dev", site: "https://example.com", env: { BROWSER } }),
  ).toEqual(PNG)
  const [[action, options]] = asked as Array<[string, { html: string; viewport: unknown }]>
  expect(action).toBe("screenshot")
  expect(options.viewport).toEqual({ width: 1200, height: 630 })
  expect(options.html).toContain('<base href="https://example.com/">')
  expect(options.html).toContain("img-src data: https://example.com;")
  expect(options.html).toContain("<body><h1>A</h1></body>")
})

test("without the binding the route answers SVG, and the build of that worker logs it once", async () => {
  const warnings: string[] = []
  const raster = cloudflareRaster("BROWSER", { warn: (message) => void warnings.push(message) })
  for (const env of [{}, { BROWSER: "not a binding" }, undefined])
    expect(await raster(JOB, { origin: "https://example.com", ...(env ? { env } : {}) })).toBeUndefined()
  expect(warnings).toEqual(["[og-image] env.BROWSER is not a Browser Rendering binding; run-time images are SVG"])
})

test("a failed screenshot or an answer that is no PNG fails the request, so nothing is cached; one that does not settle times out; at most max run at once", async () => {
  const failing = cloudflareRaster("BROWSER", { warn: () => {} })
  await expect(
    failing(JOB, {
      origin: "https://example.com",
      env: { BROWSER: { quickAction: async () => new Response("quota", { status: 429 }) } },
    }),
  ).rejects.toThrow("og-image: /blog/a: Browser Rendering answered 429")
  await expect(
    failing(JOB, {
      origin: "https://example.com",
      env: { BROWSER: { quickAction: async () => new Response("quota", { status: 429 }) } },
    }),
  ).rejects.toMatchObject({ code: "HAMUR_E6118" })
  for (const answer of [
    new Response("<html>quota</html>", { headers: { "content-type": "text/html" } }),
    new Response("GIF89a", { headers: { "content-type": "image/png" } }),
    new Response(PNG, { headers: { "content-type": "image/jpeg" } }),
  ]) {
    await expect(
      failing(JOB, { origin: "https://example.com", env: { BROWSER: { quickAction: async () => answer } } }),
    ).rejects.toThrow("not a PNG")
  }
  await expect(
    failing(JOB, {
      origin: "https://example.com",
      env: { BROWSER: { quickAction: async () => new Response(PNG, { headers: { "content-type": "image/jpeg" } }) } },
    }),
  ).rejects.toThrow("og-image: /blog/a: Browser Rendering answered image/jpeg, not a PNG")
  await expect(
    failing(JOB, {
      origin: "https://example.com",
      env: { BROWSER: { quickAction: async () => new Response(PNG, { headers: { "content-type": "image/jpeg" } }) } },
    }),
  ).rejects.toMatchObject({ code: "HAMUR_E6119" })
  const stuck = cloudflareRaster("BROWSER", { timeout: 10, warn: () => {} })
  await expect(
    stuck(JOB, { origin: "https://example.com", env: { BROWSER: { quickAction: () => new Promise(() => {}) } } }),
  ).rejects.toThrow('og-image: /blog/a: template "Post" did not finish loading in 0.01 s')
  let open = 0
  let peak = 0
  const BROWSER = {
    quickAction: async () => {
      peak = Math.max(peak, ++open)
      await Bun.sleep(2)
      open--
      return new Response(PNG)
    },
  }
  const limited = cloudflareRaster("BROWSER", { max: 2, warn: () => {} })
  await Promise.all(Array.from({ length: 6 }, () => limited(JOB, { origin: "https://example.com", env: { BROWSER } })))
  expect(peak).toBe(2)
})
