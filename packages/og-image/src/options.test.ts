import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { loadStaticPreset } from "../../../tests/utils/static-preset.ts"
import { resolveOptions, runtimeRasteriser, runtimeWarnings } from "./options.ts"

test("ogImage defaults to Default, 1200 × 630, prerendered, no run time, no fonts and Noto emoji", () => {
  expect(resolveOptions(undefined)).toEqual({
    template: "Default",
    width: 1200,
    height: 630,
    prerender: true,
    runtime: false,
    fonts: [],
    emoji: "noto",
  })
  expect(resolveOptions({ runtime: { bun: true }, fonts: ["Inter:700"], emoji: false }).runtime).toEqual({ bun: true })
})

test("each wrong ogImage value fails at load with its message", () => {
  const cases: Array<[unknown, string]> = [
    [{ size: 1 }, "ogImage.size is not an option"],
    [{ width: 0 }, "ogImage.width must be an integer from 1 to 16384 (got 0)"],
    [{ height: 16385 }, "ogImage.height must be an integer from 1 to 16384 (got 16385)"],
    [{ prerender: "yes" }, 'ogImage.prerender must be a boolean (got "yes")'],
    [{ runtime: true }, "ogImage.runtime must be false or { cloudflare?, bun? } (got true)"],
    [{ runtime: { cloudflare: "" } }, 'ogImage.runtime.cloudflare must be a binding name (got "")'],
    [{ runtime: { bun: "yes" } }, 'ogImage.runtime.bun must be a boolean (got "yes")'],
    [{ fonts: ["Inter"] }, 'ogImage.fonts[0] "Inter" must be "<family>:<weight>" such as "Inter:400"'],
    [{ emoji: true }, 'ogImage.emoji must be "noto" or false (got true)'],
  ]
  for (const [input, message] of cases) expect(() => resolveOptions(input)).toThrow(message)
})

test("the run-time rasteriser is Bun.WebView on the bun family with runtime.bun, the binding on cloudflare with runtime.cloudflare, else none", () => {
  expect(runtimeRasteriser({ bun: true }, "bun")).toBe("webview")
  expect(runtimeRasteriser({ bun: true }, "bun-compile")).toBe("webview")
  expect(runtimeRasteriser({ cloudflare: "BROWSER" }, "cloudflare")).toBe("cloudflare")
  expect(runtimeRasteriser({ cloudflare: "BROWSER" }, "cloudflare-pages")).toBe("cloudflare")
  for (const preset of ["node", "vercel", "netlify"])
    expect(runtimeRasteriser({ bun: true, cloudflare: "BROWSER" }, preset)).toBeUndefined()
  expect(runtimeRasteriser({ bun: false }, "bun")).toBeUndefined()
  expect(runtimeRasteriser(false, "bun")).toBeUndefined()
})

test("every static preset, one of your own included, logs that ogImage.runtime has no effect", async () => {
  const own = await loadStaticPreset("own-static-host")
  for (const preset of ["cloudflare-pages-static", "vercel-static", "zeabur-static", own])
    expect(runtimeWarnings({ bun: true }, preset)).toEqual([
      diagnostic({ code: "HAMUR_W6110", message: "og-image: ogImage.runtime has no effect on a static preset" }, {}),
    ])
})

test("a build logs what ogImage.runtime does not do on its preset", () => {
  expect(runtimeWarnings(false, "node")).toEqual([])
  expect(runtimeWarnings({ bun: true }, "bun")).toEqual([])
  expect(runtimeWarnings({ bun: true }, "static")).toEqual([
    diagnostic({ code: "HAMUR_W6110", message: "og-image: ogImage.runtime has no effect on a static preset" }, {}),
  ])
  expect(runtimeWarnings({ cloudflare: "BROWSER" }, "node")).toEqual([
    diagnostic(
      { code: "HAMUR_W6126", message: 'og-image: ogImage.runtime.cloudflare has no effect on preset "node"' },
      {},
    ),
    diagnostic(
      {
        code: "HAMUR_W6128",
        message:
          'og-image: preset "node" has no browser at run time; pages rendered there get SVG images, which Facebook, X and LinkedIn do not show',
      },
      {},
    ),
  ])
  expect(runtimeWarnings({ bun: true }, "cloudflare")).toEqual([
    diagnostic(
      { code: "HAMUR_W6127", message: 'og-image: ogImage.runtime.bun has no effect on preset "cloudflare"' },
      {},
    ),
    diagnostic(
      {
        code: "HAMUR_W6128",
        message:
          'og-image: preset "cloudflare" has no browser at run time; pages rendered there get SVG images, which Facebook, X and LinkedIn do not show',
      },
      {},
    ),
  ])
})
