import { expect, test } from "bun:test"
import type { ImageMeta } from "hamur"
import { resolveOptions, type ResolveEnvironment } from "./options.ts"
import none from "./providers/none.ts"
import { createHamurProvider } from "./providers/hamur-url.ts"
import { createImage, type ImageApi, type ImageCallOptions } from "./runtime/image.ts"
import type { ImageModifiers, ImageProvider, ImageRuntimeOptions, ImageSources } from "./types.ts"
import { DiagnosticError } from "hamur/adapter"

const env: ResolveEnvironment = { rootDir: "/app", publicDirs: ["/app/public"], exists: () => true }

const SOURCES: ImageSources = {
  "/photos/a.jpg": [1200, 800, "jpeg", "3f9a01c2"],
  "/small.png": [300, 200, "png", "aaaaaaaa"],
  "/anim.webp": [100, 100, "webp", "bbbbbbbb", true],
  "/logo.svg": [100, 50, "svg", "cccccccc"],
}

interface Built {
  api: ImageApi
  warnings: string[]
}

function build(
  input: unknown = {},
  baseURL = "/",
  providers: Record<string, ImageProvider> = {},
  extra: Partial<ImageRuntimeOptions> = {},
): Built {
  const resolved = resolveOptions(input, env)
  const options: ImageRuntimeOptions = {
    baseURL,
    provider: resolved.provider,
    providers: Object.fromEntries(
      Object.entries(resolved.providers).map(([name, { file, options: own, modifiers }]) => [
        name,
        { ...(file === undefined ? {} : { file }), options: own, ...(modifiers === undefined ? {} : { modifiers }) },
      ]),
    ),
    presets: resolved.presets,
    screens: resolved.screens,
    densities: resolved.densities,
    widths: resolved.widths,
    format: resolved.format,
    ...(resolved.quality === undefined ? {} : { quality: resolved.quality }),
    domains: resolved.domains,
    alias: resolved.alias,
    ...extra,
  }
  const warnings: string[] = []
  const api = createImage({
    options,
    sources: SOURCES,
    providers: { hamur: createHamurProvider(SOURCES), none, ...providers },
    warn: (message) => void warnings.push(message),
  })
  return { api, warnings }
}

const url = (built: Built, src: string, modifiers: ImageModifiers = {}, call: ImageCallOptions = {}): string =>
  built.api.getImage(src, modifiers, call).url

function error(run: () => unknown): string {
  try {
    run()
  } catch (thrown) {
    return thrown instanceof DiagnosticError ? thrown.text : (thrown as Error).message
  }
  return ""
}

test("a local file gets its v_ hash, the output format as the extension and a width rounded up to image.widths", () => {
  const b = build()
  expect(url(b, "/photos/a.jpg")).toBe("/_hamur/image/v_3f9a01c2/photos/a.jpg.webp")
  expect(url(b, "/photos/a.jpg", { width: 640 })).toBe("/_hamur/image/v_3f9a01c2,w_640/photos/a.jpg.webp")
  expect(url(b, "/photos/a.jpg", { width: 600, quality: 80 })).toBe(
    "/_hamur/image/q_80,v_3f9a01c2,w_640/photos/a.jpg.webp",
  )
  expect(url(b, "/other.jpg", { width: 1 })).toBe("/_hamur/image/w_64/other.jpg.webp")
})

test("a width above the source's own width becomes that width, and height follows the same factor", () => {
  const b = build()
  expect(url(b, "/photos/a.jpg", { width: 5000 })).toBe("/_hamur/image/v_3f9a01c2,w_1200/photos/a.jpg.webp")
  expect(url(b, "/small.png", { width: 640 })).toBe("/_hamur/image/v_aaaaaaaa,w_300/small.png.webp")
  expect(url(b, "/photos/a.jpg", { width: 300, height: 200, fit: "outside" })).toBe(
    "/_hamur/image/fit_outside,h_256,v_3f9a01c2,w_384/photos/a.jpg.webp",
  )
  expect(url(b, "/small.png", { width: 600, height: 400, fit: "fill" })).toBe(
    "/_hamur/image/fit_fill,h_200,v_aaaaaaaa,w_300/small.png.webp",
  )
})

test("height goes only with fit, and a fit the provider lacks becomes a resize by width with one warning per source", () => {
  const b = build()
  expect(url(b, "/photos/a.jpg", { width: 300, height: 200 })).toBe("/_hamur/image/v_3f9a01c2,w_384/photos/a.jpg.webp")
  expect(url(b, "/photos/a.jpg", { width: 300, height: 200, fit: "cover" })).toBe(
    "/_hamur/image/v_3f9a01c2,w_384/photos/a.jpg.webp",
  )
  expect(url(b, "/photos/a.jpg", { width: 640, height: 200, fit: "contain" })).toBe(
    "/_hamur/image/v_3f9a01c2,w_640/photos/a.jpg.webp",
  )
  expect(url(b, "/small.png", { fit: "cover" })).toBe("/_hamur/image/v_aaaaaaaa/small.png.webp")
  expect(b.warnings).toEqual([
    '[image] provider "hamur" has no fit "cover"; resized by width only (set CSS object-fit: cover on the image)',
    '[image] provider "hamur" has no fit "contain"; resized by width only (set CSS object-fit: contain on the image)',
    '[image] provider "hamur" has no fit "cover"; resized by width only (set CSS object-fit: cover on the image)',
  ])
})

test("a fit without height resizes by width, and fit or height without width throws", () => {
  const b = build()
  expect(url(b, "/photos/a.jpg", { width: 300, fit: "inside" })).toBe(
    "/_hamur/image/v_3f9a01c2,w_384/photos/a.jpg.webp",
  )
  expect(error(() => url(b, "/photos/a.jpg", { fit: "inside" }))).toBe(
    'image: the hamur provider resizes by width; fit "inside" needs width',
  )
  expect(error(() => url(b, "/photos/a.jpg", { height: 200, fit: "fill" }))).toBe(
    'image: the hamur provider resizes by width; fit "fill" needs width',
  )
})

test("the modifiers are sorted by key whatever the call's order, and rotate, flip and flop are written", () => {
  const b = build({ quality: 70 })
  expect(
    url(b, "/photos/a.jpg", { flop: true, rotate: 90, width: 64, flip: true, height: 64, fit: "inside", quality: 90 }),
  ).toBe("/_hamur/image/fit_inside,flip,flop,h_64,q_90,rot_90,v_3f9a01c2,w_64/photos/a.jpg.webp")
  expect(url(b, "/photos/a.jpg", { flip: false })).toBe("/_hamur/image/q_70,v_3f9a01c2/photos/a.jpg.webp")
})

test("the format is the first of image.format the provider makes, then the source's own, and an explicit format wins", () => {
  expect(url(build({ format: ["avif", "jpeg"] }), "/photos/a.jpg")).toBe("/_hamur/image/v_3f9a01c2/photos/a.jpg.jpg")
  expect(url(build({ format: ["avif"] }), "/small.png")).toBe("/_hamur/image/v_aaaaaaaa/small.png.png")
  expect(url(build(), "/photos/a.jpg", { width: 128, format: "png" })).toBe(
    "/_hamur/image/v_3f9a01c2,w_128/photos/a.jpg.png",
  )
  expect(url(build(), "/photos/a.jpg", { format: "avif" })).toBe("/_hamur/image/v_3f9a01c2/photos/a.jpg.webp")
})

test("a remote source in image.domains keeps its query and has no v_; another is served untransformed with one warning per host", () => {
  const b = build({ domains: ["images.example.com", "http://cdn.example.com:8080/img/**"] })
  expect(url(b, "https://images.example.com/u/42.jpg?x=1", { width: 1024 })).toBe(
    "/_hamur/image/w_1024/_https/images.example.com/u/42.jpg.webp?x=1",
  )
  expect(url(b, "http://cdn.example.com:8080/img/a.png")).toBe(
    "/_hamur/image/_/_http/cdn.example.com:8080/img/a.png.webp",
  )
  expect(url(b, "https://evil.test/a.jpg", { width: 640 })).toBe("https://evil.test/a.jpg")
  expect(url(b, "https://evil.test/b.jpg")).toBe("https://evil.test/b.jpg")
  expect(url(b, "http://images.example.com/a.jpg")).toBe("http://images.example.com/a.jpg")
  expect(b.api.getSizes("https://evil.test/a.jpg", { width: 300 })).toEqual({
    src: "https://evil.test/a.jpg",
    width: 300,
  })
  expect(
    b.api.getImage({ src: "https://meta.test/a.jpg", width: 800, height: 600, format: "jpeg" }, { width: 640 }).url,
  ).toBe("https://meta.test/a.jpg")
  expect(
    b.api.getImage({ src: "https://images.example.com/m.jpg", width: 800, height: 600, format: "jpeg" }, { width: 640 })
      .url,
  ).toBe("/_hamur/image/w_640/_https/images.example.com/m.jpg.webp")
  expect(b.warnings).toEqual([
    "[image] remote image host evil.test is not in image.domains; served untransformed",
    "[image] remote image host images.example.com is not in image.domains; served untransformed",
    "[image] remote image host meta.test is not in image.domains; served untransformed",
  ])
})

test("where the hamur provider transforms at build, a src below the blob prefix is its own URL; elsewhere it is transformed", () => {
  const kept = build({}, "/base/", {}, { blobUntransformed: { prefixes: ["/blob/"], providers: ["hamur"] } })
  expect(url(kept, "/base/blob/avatars/1.png", { width: 64 })).toBe("/base/blob/avatars/1.png")
  expect(kept.api.getSizes("/base/blob/avatars/1.png", { width: 64 })).toEqual({
    src: "/base/blob/avatars/1.png",
    width: 64,
  })
  expect(
    kept.api.getImage({ src: "/base/blob/a.png", width: 100, height: 100, format: "png" }, { width: 64 }).url,
  ).toBe("/base/blob/a.png")
  expect(url(kept, "/base/photos/a.jpg", { width: 640 })).toBe("/base/_hamur/image/v_3f9a01c2,w_640/photos/a.jpg.webp")
  expect(kept.warnings).toEqual([])
  const aliased = build(
    { alias: { "/blob/cdn": "https://cdn.example.com/x" } },
    "/",
    {},
    { blobUntransformed: { prefixes: ["/blob/"], providers: ["hamur"] } },
  )
  expect(url(aliased, "/blob/cdn/a.png", { width: 64 })).toBe("/_hamur/image/w_64/_https/cdn.example.com/x/a.png.webp")
  const run = build()
  expect(url(run, "/blob/avatars/1.png", { width: 64 })).toBe("/_hamur/image/w_64/blob/avatars/1.png.webp")
})

test("an alias target is allowed as if listed, and a path that leaves it throws", () => {
  const b = build({ alias: { "/cms": "https://cms.example.com/uploads" } })
  expect(url(b, "/cms/a.png", { width: 64 })).toBe("/_hamur/image/w_64/_https/cms.example.com/uploads/a.png.webp")
  expect(error(() => url(b, "/cms/../x.png"))).toBe('image: "/cms/../x.png" leaves its alias target')
})

test("a source the hamur provider does not transform gives its own URL", () => {
  const b = build()
  for (const src of ["/logo.svg", "/anim.webp", "/a.gif", "/a.avif", "/a.heic", "/a.ico", "/a.tiff", "/noextension"])
    expect(url(b, src, { width: 100 })).toBe(src)
  expect(url(build({ domains: ["x.test"] }), "https://x.test/a.svg")).toBe("https://x.test/a.svg")
})

test("a data or blob URL is its own URL, whatever the provider and the modifiers", () => {
  const b = build()
  const data = "data:image/png;base64,iVBORw0KGgo/AAAA"
  expect(url(b, data, { width: 300, rotate: 90 })).toBe(data)
  expect(url(b, "blob:https://app.test/0b1c", { width: 300 })).toBe("blob:https://app.test/0b1c")
  expect(b.api.getSizes(data, { width: 300, sizes: "100vw" })).toEqual({ src: data, width: 300 })
  expect(b.warnings).toEqual([])
})

test("a provider's own modifiers start every image of it; a preset's and the call's win key by key", () => {
  const b = build({
    providers: { hamur: { modifiers: { quality: 60, flop: true } } },
    presets: { sharp: { modifiers: { quality: 90 } } },
  })
  expect(url(b, "/photos/a.jpg", { width: 64 })).toBe("/_hamur/image/flop,q_60,v_3f9a01c2,w_64/photos/a.jpg.webp")
  expect(url(b, "/photos/a.jpg", { width: 64 }, { preset: "sharp" })).toBe(
    "/_hamur/image/flop,q_90,v_3f9a01c2,w_64/photos/a.jpg.webp",
  )
  expect(url(b, "/photos/a.jpg", { width: 64, quality: 70, flop: false })).toBe(
    "/_hamur/image/q_70,v_3f9a01c2,w_64/photos/a.jpg.webp",
  )
  expect(url(b, "/photos/a.jpg", { width: 64 }, { provider: "none" })).toBe("/photos/a.jpg")
})

test("getMeta gives what the build knows of a source: an ImageMeta as given, a file of the source dir, else nothing", () => {
  const b = build({ alias: { "/cms": "https://cms.example.com" } }, "/app/")
  const meta: ImageMeta = { src: "/_hamur/hero-abc123.png", width: 300, height: 200, format: "png" }
  expect(b.api.getMeta(meta)).toBe(meta)
  expect(b.api.getMeta("/app/photos/a.jpg?v=2")).toEqual({
    src: "/app/photos/a.jpg?v=2",
    width: 1200,
    height: 800,
    format: "jpeg",
  })
  expect(b.api.getMeta("/anim.webp")).toEqual({
    src: "/anim.webp",
    width: 100,
    height: 100,
    format: "webp",
    animated: true,
  })
  for (const src of ["/missing.jpg", "/cms/a.jpg", "https://cms.example.com/a.jpg", "data:image/png;base64,AAAA"])
    expect(b.api.getMeta(src)).toBeUndefined()
})

test("a local source below a reserved segment throws", () => {
  expect(error(() => url(build(), "/_https/a.jpg"))).toBe(
    'image: the local source "/_https/a.jpg" starts with a reserved segment',
  )
})

test("an asset URL from an ImageMeta is pinned by its name, capped at its width, and an animated meta is left alone", () => {
  const b = build()
  const meta: ImageMeta = { src: "/_hamur/hero-abc123.png", width: 300, height: 200, format: "png" }
  expect(b.api.getImage(meta, { width: 640 }).url).toBe("/_hamur/image/w_300/_hamur/hero-abc123.png.webp")
  expect(b.api.getImage({ ...meta, src: "/_hamur/a-1.webp", format: "webp", animated: true }, { width: 64 }).url).toBe(
    "/_hamur/a-1.webp",
  )
})

test("a file below a changed app.buildAssetsDir is pinned by its name, not by a v_ of the source dir", () => {
  const sources: ImageSources = { "/_site/hero-abc.png": [300, 200, "png", "11111111"] }
  const getImage = (provider: ImageProvider) =>
    provider.getImage("/_site/hero-abc.png", { modifiers: { width: 64 }, baseURL: "/" } as never)
  expect(getImage(createHamurProvider(sources, undefined, "_site/"))).toBe("/_hamur/image/w_64/_site/hero-abc.png.webp")
  expect(getImage(createHamurProvider(sources))).toBe("/_hamur/image/v_11111111,w_64/_site/hero-abc.png.webp")
  expect(getImage(createHamurProvider(sources, undefined, ""))).toBe(
    "/_hamur/image/v_11111111,w_64/_site/hero-abc.png.webp",
  )
})

test("app.baseURL prefixes the URL and is dropped from a local src", () => {
  const b = build({}, "/app/")
  expect(url(b, "/app/photos/a.jpg", { width: 64 })).toBe("/app/_hamur/image/v_3f9a01c2,w_64/photos/a.jpg.webp")
  expect(url(b, "/photos/a.jpg", { width: 64 })).toBe("/app/_hamur/image/v_3f9a01c2,w_64/photos/a.jpg.webp")
})

test("a preset starts the modifiers, the call's keys win, and the provider none returns the src", () => {
  const b = build({
    presets: {
      avatar: { modifiers: { width: 64, height: 64, fit: "outside" } },
      plain: { provider: "none", modifiers: { width: 64 } },
    },
  })
  expect(url(b, "/photos/a.jpg", {}, { preset: "avatar" })).toBe(
    "/_hamur/image/fit_outside,h_64,v_3f9a01c2,w_64/photos/a.jpg.webp",
  )
  expect(url(b, "/photos/a.jpg", { width: 128 }, { preset: "avatar" })).toBe(
    "/_hamur/image/fit_outside,h_64,v_3f9a01c2,w_128/photos/a.jpg.webp",
  )
  expect(url(b, "/photos/a.jpg", {}, { preset: "plain" })).toBe("/photos/a.jpg")
  expect(url(b, "/photos/a.jpg", { width: 300 }, { provider: "none" })).toBe("/photos/a.jpg")
  expect(url(b, "https://evil.test/a.jpg", {}, { provider: "none" })).toBe("https://evil.test/a.jpg")
})

test("a name that is not configured, and a transform the provider lacks, throw", () => {
  const b = build({ presets: { avatar: { modifiers: {} } } })
  expect(error(() => url(b, "/a.jpg", {}, { preset: "hero" }))).toBe(
    'image: no preset named "hero" (configured: avatar)',
  )
  expect(error(() => url(b, "/a.jpg", {}, { provider: "imgix" }))).toBe(
    'image: no provider named "imgix" (configured: hamur, none)',
  )
  expect(error(() => url(b, "/a.jpg", { rotate: 90 }, { provider: "none" }))).toBe(
    'image provider "none" does not support rotate',
  )
  expect(error(() => url(b, "/a.jpg", { blur: 5 }))).toBe('image provider "hamur" does not support blur')
  expect(error(() => url(build(), "/a.jpg", { quality: 101 }))).toBe(
    "image: q must be an integer from 1 to 100 (got 101)",
  )
})

test("a custom provider sees the modifiers after the rules, its options and the baseURL, and one without getImage throws", () => {
  const seen: string[] = []
  const custom: ImageProvider = {
    formats: ["webp", "jpeg"],
    negotiates: false,
    fits: ["cover"],
    modifiers: ["blur"],
    getImage: (src, { modifiers, options, baseURL }) => {
      seen.push(JSON.stringify(modifiers))
      return `${String(options.base)}${src}?w=${modifiers.width ?? ""}&b=${modifiers.blur ?? ""}&u=${baseURL}`
    },
  }
  const b = build(
    {
      provider: "mycdn",
      format: ["avif", "jpeg"],
      providers: { mycdn: { provider: "./p.ts", options: { base: "https://img.example.com" } } },
    },
    "/",
    { mycdn: custom },
  )
  expect(url(b, "/a.jpg", { width: 300, height: 100, fit: "cover", blur: 3 })).toBe(
    "https://img.example.com/a.jpg?w=384&b=3&u=/",
  )
  expect(seen).toEqual(['{"width":384,"height":128,"fit":"cover","blur":3,"format":"jpeg"}'])
  const broken = build({ provider: "mycdn", providers: { mycdn: { provider: "./p.ts" } } }, "/", {
    mycdn: {} as ImageProvider,
  })
  expect(error(() => url(broken, "/a.jpg"))).toBe('image provider "mycdn" (./p.ts) has no getImage')
})

test("a negotiating provider sends no format unless one is asked for", () => {
  const negotiating: ImageProvider = {
    formats: ["avif", "webp"],
    negotiates: true,
    fits: [],
    modifiers: [],
    getImage: (src, { modifiers }) => `${src}?f=${modifiers.format ?? ""}`,
  }
  const b = build({ provider: "cdn", format: ["avif"], providers: { cdn: { provider: "./p.ts" } } }, "/", {
    cdn: negotiating,
  })
  expect(url(b, "/a.jpg")).toBe("/a.jpg?f=")
  expect(url(b, "/a.jpg", { format: "webp" })).toBe("/a.jpg?f=webp")
})

test("the hamur provider writes the route it is given, below the base URL", () => {
  const provider = createHamurProvider(SOURCES, "img/")
  expect(
    provider.getImage("/base/photos/a.jpg", {
      modifiers: { width: 640, format: "webp" },
      options: {},
      baseURL: "/base/",
    }),
  ).toBe("/base/img/v_3f9a01c2,w_640/photos/a.jpg.webp")
})

function codeOf(run: () => unknown): string | undefined {
  try {
    run()
  } catch (thrown) {
    return (thrown as DiagnosticError).code
  }
  return undefined
}

test("every refusal of the url carries its code", () => {
  const b = build({ presets: { avatar: { modifiers: {} } }, alias: { "/cms": "https://cms.example.com/uploads" } })
  const broken = build({ provider: "mycdn", providers: { mycdn: { provider: "./p.ts" } } }, "/", {
    mycdn: {} as ImageProvider,
  })
  expect([
    codeOf(() => url(b, "/a.jpg", { quality: 101 })),
    codeOf(() => url(b, "/_https/a.jpg")),
    codeOf(() =>
      createHamurProvider(SOURCES).getImage("/a.jpg", { modifiers: { format: "avif" }, baseURL: "/" } as never),
    ),
    codeOf(() => url(b, "/a.jpg", { fit: "inside" })),
    codeOf(() => url(b, "/a.jpg", { width: 100, rotate: 45 as never })),
    codeOf(() => url(b, "/cms/../x.png")),
    codeOf(() => url(b, "/a.jpg", {}, { preset: "hero" })),
    codeOf(() => url(b, "/a.jpg", {}, { provider: "imgix" })),
    codeOf(() => url(broken, "/a.jpg")),
    codeOf(() => url(b, "/a.jpg", { rotate: 90 }, { provider: "none" })),
  ]).toEqual([
    "HAMUR_E6010",
    "HAMUR_E6011",
    "HAMUR_E6012",
    "HAMUR_E6013",
    "HAMUR_E6014",
    "HAMUR_E6016",
    "HAMUR_E6017",
    "HAMUR_E6018",
    "HAMUR_E6019",
    "HAMUR_E6020",
  ])
})
