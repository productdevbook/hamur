import { expect, test } from "bun:test"
import { importPath } from "hamur/kit"
import { rasterModule, wranglerProblem } from "./runtime.ts"

const AT = { importPath: (file: string) => importPath("/app/.hamur/virtual/server/og-image/raster.ts", file) }

test("#hamur/og-image/raster is Bun.WebView in hamur dev and on bun, the named binding on cloudflare, else none", () => {
  expect(rasterModule("webview", false, undefined, AT)).toMatch(
    /import \{ webViewRaster \} from ["]\.\.\/.*raster\/bun\.ts";\nexport default webViewRaster\(false\);/,
  )
  expect(rasterModule(undefined, true, undefined, AT)).toContain("export default webViewRaster(true);")
  expect(rasterModule("cloudflare", true, "BROWSER", AT)).toContain("export default webViewRaster(true);")
  expect(rasterModule("cloudflare", false, "BROWSER", AT)).toMatch(
    /import \{ cloudflareRaster \} from ".*raster\/cloudflare\.ts";\nexport default cloudflareRaster\("BROWSER"\);/,
  )
  expect(rasterModule(undefined, false, undefined, AT)).toBe("export default undefined;\n")
})

test("the merged wrangler.json must declare the browser binding and a compatibility_date of 2026-03-24 or later", () => {
  expect(
    wranglerProblem({ browser: { binding: "BROWSER" }, compatibility_date: "2026-09-01" }, "BROWSER"),
  ).toBeUndefined()
  expect(wranglerProblem({ compatibility_date: "2026-09-01" }, "BROWSER")?.text).toBe(
    'og-image: ogImage.runtime.cloudflare is "BROWSER" but wrangler.json has no "browser": { "binding": "BROWSER" }',
  )
  expect(wranglerProblem({ browser: { binding: "OTHER" } }, "BROWSER")?.text).toBe(
    'og-image: ogImage.runtime.cloudflare is "BROWSER" but wrangler.json has no "browser": { "binding": "BROWSER" }',
  )
  expect(wranglerProblem(undefined, "BROWSER")?.text).toBe(
    'og-image: ogImage.runtime.cloudflare is "BROWSER" but wrangler.json has no "browser": { "binding": "BROWSER" }',
  )
  expect(wranglerProblem({ browser: { binding: "BROWSER" }, compatibility_date: "2026-01-10" }, "BROWSER")?.text).toBe(
    "og-image: Browser Rendering quick actions need compatibility_date 2026-03-24 or later (wrangler.json has 2026-01-10)",
  )
})
