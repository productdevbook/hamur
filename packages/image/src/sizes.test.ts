import { expect, test } from "bun:test"
import { resolveOptions, type ResolveEnvironment } from "./options.ts"
import none from "./providers/none.ts"
import { createHamurProvider } from "./providers/hamur-url.ts"
import { createImage, type ImageApi } from "./runtime/image.ts"
import { planSizes } from "./runtime/sizes.ts"
import type { ImageRuntimeOptions, ImageSizes, ImageSources } from "./types.ts"
import { DiagnosticError } from "hamur/adapter"

const env: ResolveEnvironment = { rootDir: "/app", publicDirs: ["/app/public"], exists: () => true }
const SCREENS: Record<string, number> = { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 }

const SOURCES: ImageSources = {
  "/photos/a.jpg": [1200, 800, "jpeg", "3f9a01c2"],
  "/logo.svg": [100, 50, "svg", "cccccccc"],
}

function api(input: unknown = {}): ImageApi {
  const resolved = resolveOptions(input, env)
  const options: ImageRuntimeOptions = {
    baseURL: "/",
    provider: resolved.provider,
    providers: {},
    presets: resolved.presets,
    screens: resolved.screens,
    densities: resolved.densities,
    widths: resolved.widths,
    format: resolved.format,
    domains: resolved.domains,
    alias: resolved.alias,
  }
  return createImage({
    options,
    sources: SOURCES,
    providers: { hamur: createHamurProvider(SOURCES), none },
    warn: () => {},
  })
}

const sizes = (src: string, options: Parameters<ImageApi["getSizes"]>[1], input: unknown = {}): ImageSizes =>
  api(input).getSizes(src, options)

function error(run: () => unknown): string {
  try {
    run()
  } catch (thrown) {
    return thrown instanceof DiagnosticError ? thrown.text : (thrown as Error).message
  }
  return ""
}

test("sizes entries become conditions largest first, with a slot per range", () => {
  expect(planSizes("100vw md:50vw xl:400px", SCREENS)).toEqual({
    attribute: "(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw",
    slots: [768, 640, 400],
  })
  expect(planSizes("sm:100vw md:50vw", SCREENS)).toEqual({
    attribute: "(min-width: 768px) 50vw, (min-width: 640px) 100vw, 100vw",
    slots: [640, 768, 768],
  })
  expect(planSizes("100vw", SCREENS)).toEqual({ attribute: "100vw", slots: [1536] })
  expect(planSizes("300", SCREENS)).toEqual({ attribute: "300px", slots: [300] })
  expect(planSizes("50vw lg:25vw", SCREENS)).toEqual({ attribute: "(min-width: 1024px) 25vw, 50vw", slots: [512, 384] })
})

test("every sizes error names the string", () => {
  expect(error(() => planSizes("100vw tablet:50vw", SCREENS))).toBe(
    'image: sizes "100vw tablet:50vw": "tablet" is not a key of image.screens or a number of pixels',
  )
  expect(error(() => planSizes("0:50vw", SCREENS))).toBe(
    'image: sizes "0:50vw": "0" is not a key of image.screens or a number of pixels',
  )
  expect(error(() => planSizes("50%", SCREENS))).toBe('image: sizes "50%": a size is <n>vw, <n>px or <n>')
  expect(error(() => planSizes("md:50vw md:30vw", SCREENS))).toBe('image: sizes "md:50vw md:30vw" names md twice')
  expect(error(() => planSizes("100vw 50vw", SCREENS))).toBe('image: sizes "100vw 50vw" has two sizes without a screen')
  expect(() => planSizes("50%", SCREENS)).toThrow(expect.objectContaining({ code: "HAMUR_E6023" }))
})

test("a breakpoint written as a number of pixels starts its range there, beside the named screens", () => {
  expect(planSizes("100vw 900:50vw xl:400px", SCREENS)).toEqual({
    attribute: "(min-width: 1280px) 400px, (min-width: 900px) 50vw, 100vw",
    slots: [900, 640, 400],
  })
  expect(planSizes("100vw 2000:50vw", SCREENS)).toEqual({
    attribute: "(min-width: 2000px) 50vw, 100vw",
    slots: [2000, 1000],
  })
})

test("sizes as an object is the string of its entries, and its narrowest entry also holds below its screen", () => {
  expect(planSizes({ sm: "100vw", md: "50vw" }, SCREENS)).toEqual(planSizes("sm:100vw md:50vw", SCREENS))
  expect(planSizes({ xl: 400, 900: "50vw" }, SCREENS)).toEqual({
    attribute: "(min-width: 1280px) 400px, (min-width: 900px) 50vw, 50vw",
    slots: [450, 640, 400],
  })
  expect(error(() => planSizes({ tablet: "50vw" }, SCREENS))).toBe(
    'image: sizes "tablet:50vw": "tablet" is not a key of image.screens or a number of pixels',
  )
  expect(sizes("/photos/a.jpg", { sizes: { sm: "100vw", md: "50vw" } })).toEqual(
    sizes("/photos/a.jpg", { sizes: "sm:100vw md:50vw" }),
  )
  const input = { presets: { hero: { modifiers: {}, sizes: { md: "50vw" } } } }
  expect(sizes("/photos/a.jpg", { preset: "hero" }, input)).toEqual(sizes("/photos/a.jpg", { sizes: "md:50vw" }))
})

test("a preset's sizes and densities stand in for the call's, and the call's win", () => {
  const input = { presets: { hero: { modifiers: {}, sizes: "100vw md:50vw", densities: [1] } } }
  expect(sizes("/other.jpg", { preset: "hero" }, input)).toEqual(
    sizes("/other.jpg", { sizes: "100vw md:50vw", densities: [1] }),
  )
  expect(sizes("/other.jpg", { preset: "hero", sizes: "50vw" }, input)).toEqual(
    sizes("/other.jpg", { sizes: "50vw", densities: [1] }),
  )
  expect(sizes("/other.jpg", { preset: "hero", width: 300 }, input).srcset).toBe(
    "/_hamur/image/w_768/other.jpg.webp 768w",
  )
  expect(sizes("/other.jpg", { preset: "hero", densities: [1, 2] }, input)).toEqual(
    sizes("/other.jpg", { sizes: "100vw md:50vw" }),
  )
})

test("sizes gives w descriptors from every slot and density, rounded, capped and de-duplicated", () => {
  expect(sizes("/other.jpg", { sizes: "100vw md:50vw xl:400px" })).toEqual({
    src: "/_hamur/image/w_1536/other.jpg.webp",
    srcset: [640, 768, 1024, 1280, 1536].map((w) => `/_hamur/image/w_${w}/other.jpg.webp ${w}w`).join(", "),
    sizes: "(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw",
  })
  expect(sizes("/photos/a.jpg", { sizes: "sm:100vw md:50vw" })).toEqual({
    src: "/_hamur/image/v_3f9a01c2,w_1200/photos/a.jpg.webp",
    srcset: [640, 768, 1200].map((w) => `/_hamur/image/v_3f9a01c2,w_${w}/photos/a.jpg.webp ${w}w`).join(", "),
    sizes: "(min-width: 768px) 50vw, (min-width: 640px) 100vw, 100vw",
    width: 1200,
    height: 800,
  })
})

test("width without sizes gives x descriptors, and two densities that round to one width keep the lower", () => {
  expect(sizes("/other.jpg", { width: 300 })).toEqual({
    src: "/_hamur/image/w_384/other.jpg.webp",
    srcset: "/_hamur/image/w_384/other.jpg.webp 1x, /_hamur/image/w_640/other.jpg.webp 2x",
    width: 300,
  })
  expect(sizes("/other.jpg", { width: 600 }, { densities: [1, 1.05] })).toEqual({
    src: "/_hamur/image/w_640/other.jpg.webp",
    srcset: "/_hamur/image/w_640/other.jpg.webp 1x",
    width: 600,
  })
  expect(sizes("/other.jpg", { width: 300, densities: [3] }).srcset).toBe("/_hamur/image/w_1024/other.jpg.webp 3x")
})

test("a fit with width and height keeps the aspect ratio at every width", () => {
  expect(sizes("/other.jpg", { width: 300, height: 200, modifiers: { fit: "outside" } })).toEqual({
    src: "/_hamur/image/fit_outside,h_256,w_384/other.jpg.webp",
    srcset:
      "/_hamur/image/fit_outside,h_256,w_384/other.jpg.webp 1x, /_hamur/image/fit_outside,h_427,w_640/other.jpg.webp 2x",
    width: 300,
    height: 200,
  })
})

test("neither sizes nor width gives the source with the other modifiers, and the size comes from the source", () => {
  expect(sizes("/photos/a.jpg", { modifiers: { quality: 50 } })).toEqual({
    src: "/_hamur/image/q_50,v_3f9a01c2/photos/a.jpg.webp",
    width: 1200,
    height: 800,
  })
  expect(sizes("/photos/a.jpg", { width: 300 })).toMatchObject({ width: 300, height: 200 })
  expect(sizes("/photos/a.jpg", { height: 400 })).toMatchObject({ width: 600, height: 400 })
  expect(sizes("/other.jpg", {})).toEqual({ src: "/_hamur/image/_/other.jpg.webp" })
})

test("a source that is not transformed gives src, width and height only", () => {
  expect(sizes("/logo.svg", { width: 100, sizes: "100vw" })).toEqual({ src: "/logo.svg", width: 100, height: 50 })
  expect(sizes("/photos/a.jpg", { width: 300, sizes: "100vw" }, { provider: "none" })).toEqual({
    src: "/photos/a.jpg",
    width: 300,
    height: 200,
  })
})

test("a preset and a provider name apply to getSizes as to getImage", () => {
  const built = api({ presets: { card: { modifiers: { quality: 60 } } } })
  expect(built.getSizes("/other.jpg", { width: 64, preset: "card" }).src).toBe("/_hamur/image/q_60,w_64/other.jpg.webp")
  expect(error(() => built.getSizes("/other.jpg", { width: 64, preset: "hero" }))).toBe(
    'image: no preset named "hero" (configured: card)',
  )
})
