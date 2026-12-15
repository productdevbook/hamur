import { expect, test } from "bun:test"
import { resolve } from "node:path"
import { resolveOptions, type ResolveEnvironment } from "./options.ts"
import { DiagnosticError } from "hamur/kit"

const env: ResolveEnvironment = { rootDir: "/app", publicDirs: ["/app/public", "/layer/public"], exists: () => true }

function error(input: unknown, at: ResolveEnvironment = env): string {
  try {
    resolveOptions(input, at)
  } catch (thrown) {
    return (thrown as DiagnosticError).text
  }
  return ""
}

test("a bad option is a coded error", () => {
  expect(() => resolveOptions({ provider: "imgx" }, env)).toThrow(expect.objectContaining({ code: "HAMUR_E6025" }))
})

test("the defaults", () => {
  expect(resolveOptions(undefined, env)).toEqual({
    provider: "auto",
    providers: {},
    presets: {},
    screens: { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 },
    densities: [1, 2],
    widths: [64, 128, 256, 384, 640, 768, 1024, 1280, 1536, 2048, 2560, 3072],
    format: ["webp"],
    domains: [],
    alias: {},
    dirs: ["/app/public", "/layer/public"],
    maxPixels: 50_000_000,
    maxBytes: 26_214_400,
    prerender: [],
    sources: {},
    endpoint: { path: "/_hamur/image/", maxAge: 3600 },
  })
})

test("image.endpoint keeps its path and max-age, and checks both", () => {
  expect(resolveOptions({ endpoint: { path: "/img/", maxAge: 0 } }, env).endpoint).toEqual({ path: "/img/", maxAge: 0 })
  expect(resolveOptions({ endpoint: { maxAge: 86400 } }, env).endpoint).toEqual({
    path: "/_hamur/image/",
    maxAge: 86400,
  })
  expect(error({ endpoint: "/img/" })).toBe('image.endpoint must be an object (got "/img/")')
  expect(error({ endpoint: { path: "/img" } })).toBe(
    'image.endpoint.path "/img" must start and end with "/" and hold only path segments',
  )
  expect(error({ endpoint: { path: "/a?b/" } })).toBe(
    'image.endpoint.path "/a?b/" must start and end with "/" and hold only path segments',
  )
  expect(error({ endpoint: { path: "/_hamur/img/" } })).toBe(
    'image.endpoint.path "/_hamur/img/" is below /_hamur/, where Hamur serves its own files',
  )
  expect(error({ endpoint: { maxAge: 1.5 } })).toBe("image.endpoint.maxAge must be a whole number of seconds (got 1.5)")
})

test("background and blur modifiers are checked", () => {
  expect(
    resolveOptions({ presets: { a: { modifiers: { background: "#fff", blur: 20 } } } }, env).presets.a,
  ).toMatchObject({
    modifiers: { background: "#fff", blur: 20 },
  })
  expect(error({ presets: { a: { modifiers: { background: "white" } } } })).toBe(
    'image.presets.a.modifiers.background must be a hex colour such as "#ffffff" (got "white")',
  )
  expect(error({ presets: { a: { modifiers: { blur: 0 } } } })).toBe(
    "image.presets.a.modifiers.blur must be a positive number (got 0)",
  )
})

test("screens merge key by key, and widths follow screens and densities unless given", () => {
  const options = resolveOptions({ screens: { md: 800, tv: 3000 }, densities: [2, 1, 2] }, env)
  expect(options.screens).toEqual({ sm: 640, md: 800, lg: 1024, xl: 1280, "2xl": 1536, tv: 3000 })
  expect(options.densities).toEqual([1, 2])
  expect(options.widths).toEqual([64, 128, 256, 384, 640, 800, 1024, 1280, 1536, 1600, 2048, 2560, 3000, 3072, 6000])
  expect(resolveOptions({ widths: [500, 100, 500] }, env).widths).toEqual([100, 500])
})

test("arrays are replaced, a quality, a dir and the limits are kept", () => {
  const options = resolveOptions(
    {
      format: ["avif", "jpeg"],
      quality: 75,
      dir: "assets/img",
      maxPixels: 10,
      maxBytes: 20,
      prerender: ["/photos/**"],
      sources: { blob: { prefix: "/blob/" } },
    },
    env,
  )
  expect(options).toMatchObject({
    format: ["avif", "jpeg"],
    quality: 75,
    dirs: [resolve("/app/assets/img")],
    maxPixels: 10,
    maxBytes: 20,
    prerender: ["/photos/**"],
    sources: { blob: { prefix: "/blob/" } },
  })
})

test("providers and presets resolve against the built-ins and the config", () => {
  const options = resolveOptions(
    {
      provider: "mycdn",
      providers: {
        mycdn: { provider: "./app/image-provider.ts", options: { base: "https://img.example.com" } },
        hamur: {},
      },
      presets: { avatar: { provider: "hamur", modifiers: { width: 64, height: 64, fit: "outside" } } },
    },
    env,
  )
  expect(options.providers).toEqual({
    mycdn: { file: "./app/image-provider.ts", options: { base: "https://img.example.com" } },
    hamur: { builtIn: "hamur", options: {} },
  })
  expect(options.presets).toEqual({
    avatar: { provider: "hamur", modifiers: { width: 64, height: 64, fit: "outside" } },
  })
})

test("a provider's modifiers, and a preset's sizes and densities, are kept as given", () => {
  const options = resolveOptions(
    {
      screens: { tablet: 900 },
      providers: { cloudinary: { options: { cloudName: "demo" }, modifiers: { quality: 60, flip: true } } },
      presets: { hero: { modifiers: { quality: 80 }, sizes: "100vw tablet:50vw 1400:800px", densities: [2, 1] } },
    },
    env,
  )
  expect(options.providers.cloudinary).toEqual({
    builtIn: "cloudinary",
    options: { cloudName: "demo" },
    modifiers: { quality: 60, flip: true },
  })
  expect(options.presets.hero).toEqual({
    modifiers: { quality: 80 },
    sizes: "100vw tablet:50vw 1400:800px",
    densities: [1, 2],
  })
})

test("a provider's modifiers and a preset's sizes and densities are checked like their image keys", () => {
  expect(error({ providers: { hamur: { modifiers: { quality: 0 } } } })).toBe(
    "image.providers.hamur.modifiers.quality must be an integer from 1 to 100 (got 0)",
  )
  expect(error({ providers: { hamur: { modifiers: "q_80" } } })).toBe(
    'image.providers.hamur.modifiers must be an object (got "q_80")',
  )
  expect(error({ presets: { hero: { modifiers: {}, sizes: "100vw tablet:50vw" } } })).toBe(
    'image.presets.hero.sizes is not valid: sizes "100vw tablet:50vw": "tablet" is not a key of image.screens or a number of pixels',
  )
  expect(error({ presets: { hero: { modifiers: {}, sizes: 100 } } })).toBe(
    "image.presets.hero.sizes must be a string or an object (got 100)",
  )
  expect(error({ presets: { hero: { modifiers: {}, densities: [5] } } })).toBe(
    "image.presets.hero.densities must be numbers from 1 to 4 (got 5)",
  )
  expect(error({ presets: { hero: { modifiers: {}, densities: [] } } })).toBe(
    "image.presets.hero.densities must list at least one density",
  )
})

test("every load error names the key", () => {
  expect(error({ provider: "imgx" })).toBe(
    'image.provider "imgx" is not "auto", "hamur", "none", a built-in provider or a key of image.providers',
  )
  expect(error({ providers: { a: { provider: "./x.ts" } } }, { ...env, exists: () => false })).toBe(
    'image.providers.a.provider "./x.ts" does not exist',
  )
  expect(error({ providers: { a: { provider: "imgx" } } })).toBe(
    'image.providers.a.provider "imgx" is not a built-in provider or a file path',
  )
  expect(error({ providers: { a: {} } })).toBe('image.providers.a.provider is required: "a" is not a built-in provider')
  expect(error({ providers: { hamur: { options: { key: "k" } } } })).toBe(
    "image.providers.hamur.options.key would be sent to every browser; signed URLs are not supported",
  )
  expect(error({ presets: { avatar: { provider: "x", modifiers: {} } } })).toBe(
    'image.presets.avatar.provider "x" is not "hamur", "none", a built-in provider or a key of image.providers',
  )
  expect(error({ presets: { avatar: { modifiers: { width: 0 } } } })).toBe(
    "image.presets.avatar.modifiers.width must be a positive integer up to 16384 (got 0)",
  )
  expect(error({ presets: { avatar: { modifiers: { fit: "tile" } } } })).toBe(
    'image.presets.avatar.modifiers.fit must be one of cover, contain, fill, inside, outside (got "tile")',
  )
  expect(error({ screens: { md: 0 } })).toBe("image.screens.md must be a positive integer (got 0)")
  expect(error({ screens: { "md lg": 700 } })).toBe('image.screens key "md lg" must match /^[a-z0-9]+$/i')
  expect(error({ densities: [0.5] })).toBe("image.densities must be numbers from 1 to 4 (got 0.5)")
  expect(error({ densities: [5] })).toBe("image.densities must be numbers from 1 to 4 (got 5)")
  expect(error({ densities: [] })).toBe("image.densities must list at least one density")
  expect(error({ widths: [300, 0] })).toBe("image.widths must be positive integers up to 16384 (got 0)")
  expect(error({ widths: [20000] })).toBe("image.widths must be positive integers up to 16384 (got 20000)")
  expect(error({ format: ["gif"] })).toBe('image.format[0] "gif" is not an output format (avif, webp, jpeg, png)')
  expect(error({ format: [] })).toBe("image.format must list at least one format")
  expect(error({ quality: 0 })).toBe("image.quality must be an integer from 1 to 100 (got 0)")
  expect(error({ domains: ["https://x.com/a?b"] })).toBe(
    'image.domains[0] "https://x.com/a?b" is not a host or URL pattern',
  )
  expect(error({ domains: ["https://x.com", "x.com/a"] })).toBe(
    'image.domains[1] "x.com/a" is not a host or URL pattern',
  )
  expect(error({ domains: ["*"] })).toBe('image.domains[0] "*" allows every host; name the hosts')
  expect(error({ domains: ["https://**/a"] })).toBe('image.domains[0] "https://**/a" allows every host; name the hosts')
  expect(error({ alias: { cms: "https://cms.example.com" } })).toBe('image.alias key "cms" must start with "/"')
  expect(error({ alias: { "/cms": "cms.example.com" } })).toBe(
    'image.alias["/cms"] "cms.example.com" must be an http or https URL',
  )
  expect(error({ dir: "assets/img" }, { ...env, exists: () => false })).toBe('image.dir "assets/img" does not exist')
  expect(error({ maxPixels: -1 })).toBe("image.maxPixels must be a positive integer (got -1)")
  expect(error({ maxBytes: 0 })).toBe("image.maxBytes must be a positive integer (got 0)")
  expect(error({ prerender: ["photos/**"] })).toBe('image.prerender[0] "photos/**" must start with "/"')
  expect(error({ sources: { blob: { prefix: "/blob" } } })).toBe(
    'image.sources.blob.prefix "/blob" must start and end with "/"',
  )
  expect(error({ sources: { blob: { prefix: "/" } } })).toBe(
    'image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/"',
  )
  expect(error({ sources: { blob: { prefix: "/_hamur/image/" } } })).toBe(
    'image.sources.blob.prefix "/_hamur/image/" is below /_hamur/, where Hamur serves its own files',
  )
  expect(error({ useImage: true })).toBe(
    'image has no "useImage" (it takes: provider, providers, presets, screens, densities, widths, format, quality, domains, alias, dir, maxPixels, maxBytes, prerender, sources, endpoint)',
  )
  expect(error("x")).toBe('image must be an object (got "x")')
})
