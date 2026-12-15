import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { resolveConfigPath, resolveOptions, type OptionsContext } from "./options.ts"
import { diagnostic } from "hamur/kit"

let dir: string
let ctx: OptionsContext

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-fonts-options-"))
  await writeFile(join(dir, "good.ts"), `export default { name: "good", async resolveFont() { return undefined; } };\n`)
  await writeFile(
    join(dir, "other.ts"),
    `export default { name: "other", async resolveFont() { return undefined; } };\n`,
  )
  await writeFile(join(dir, "none.ts"), `export default undefined;\n`)
  await writeFile(join(dir, "Brand.woff2"), "x")
  await writeFile(join(dir, "package.json"), JSON.stringify({ imports: { "#fonts/*": "./*" } }))
  ctx = {
    rootDir: dir,
    exists: existsSync,
    load: async (file) => (await import(pathToFileURL(file).href)).default,
  }
})

afterAll(() => rm(dir, { recursive: true, force: true }))

const LOAD_ERRORS: Array<[string, unknown, string]> = [
  ["enabled", { enabled: "yes" }, 'HAMUR_E5701 fonts.enabled must be a boolean (got "yes")'],
  [
    "priority not an array",
    { priority: "google" },
    'HAMUR_E5701 fonts.priority must be an array of provider names (got "google")',
  ],
  [
    "providers value true",
    { providers: { google: true } },
    "HAMUR_E5701 fonts.providers.google must be false, a file path or { options } (got true)",
  ],
  [
    "provider file missing",
    { providers: { mine: "./x.ts" } },
    'HAMUR_E5709 fonts.providers.mine "./x.ts" does not exist',
  ],
  [
    "provider file without a default export",
    { providers: { mine: "./none.ts" } },
    'HAMUR_E5713 fonts.providers.mine "./none.ts" must default-export { name, resolveFont } (got undefined)',
  ],
  [
    "provider name differs from its key",
    { providers: { mine: "./other.ts" } },
    'HAMUR_E5714 fonts.providers.mine "./other.ts" exports name "other"; the key and the name must match',
  ],
  [
    "adobe without a kit id",
    { providers: { adobe: {} } },
    "HAMUR_E5710 fonts.providers.adobe.options.id is required (the Adobe Fonts kit id)",
  ],
  [
    "defaults.weights",
    { defaults: { weights: [0] } },
    'HAMUR_E5701 fonts.defaults.weights[0] must be a CSS weight, 1 to 1000, or a range such as "100 900" (got 0)',
  ],
  [
    "defaults.styles",
    { defaults: { styles: ["slanted"] } },
    'HAMUR_E5707 fonts.defaults.styles[0] "slanted" is not a style (normal, italic, oblique)',
  ],
  [
    "defaults.subsets",
    { defaults: { subsets: [] } },
    "HAMUR_E5711 fonts.defaults.subsets must list at least one subset",
  ],
  [
    "defaults.display",
    { defaults: { display: "soon" } },
    'HAMUR_E5707 fonts.defaults.display "soon" is not a font-display value (auto, block, swap, fallback, optional)',
  ],
  [
    "defaults.formats",
    { defaults: { formats: ["eot"] } },
    'HAMUR_E5707 fonts.defaults.formats[0] "eot" is not a font format (woff2, woff, ttf, otf)',
  ],
  [
    "family without a name",
    { families: [{}] },
    "HAMUR_E5701 fonts.families[0].name must be a non-empty string (got undefined)",
  ],
  [
    "family listed twice",
    { families: [{ name: "Inter" }, { name: "Inter" }] },
    'HAMUR_E5716 fonts.families[1] "Inter" is listed twice; merge the entries',
  ],
  [
    "family provider",
    { families: [{ name: "A", provider: "x" }] },
    'HAMUR_E5707 fonts.families[0].provider "x" is not "none", a built-in provider or a key of fonts.providers',
  ],
  [
    "family src missing",
    { families: [{ name: "A", src: "./a.woff2" }] },
    'HAMUR_E5709 fonts.families[0].src "./a.woff2" does not exist',
  ],
  [
    "family src and provider",
    { families: [{ name: "A", src: "#fonts/Brand.woff2", provider: "local" }] },
    "HAMUR_E5717 fonts.families[0] sets src and provider; src means no provider is asked",
  ],
  [
    "family glyphs",
    { families: [{ name: "A", glyphs: 5 }] },
    "HAMUR_E5701 fonts.families[0].glyphs must be a string (got 5)",
  ],
  [
    "family weights over src files",
    { families: [{ name: "A", src: "#fonts/Brand.woff2", weights: [400, 700] }] },
    "HAMUR_E5718 fonts.families[0].weights lists 2 weights for 1 src file; list one weight per file",
  ],
  [
    "family unknown key",
    { families: [{ name: "A", colour: 1 }] },
    "HAMUR_E5708 fonts.families[0].colour is not an option; use name, provider, src, weights, styles, subsets, display, formats, preload, unicodeRange, stretch, featureSettings, variationSettings, glyphs, global",
  ],
  [
    "processCSSVariables",
    { processCSSVariables: "all" },
    'HAMUR_E5701 fonts.processCSSVariables must be true, false or "font-prefixed-only" (got "all")',
  ],
  [
    "fallbacks without metrics",
    { fallbacks: { serif: ["Comic Sans MS"] } },
    'HAMUR_E5715 fonts.fallbacks.serif[0] "Comic Sans MS" has no metrics here (Arial, Helvetica, Times New Roman, Georgia, Courier New, Segoe UI, Roboto)',
  ],
  ["cache", { cache: 1 }, "HAMUR_E5701 fonts.cache must be a boolean (got 1)"],
  ["throwOnError", { throwOnError: 1 }, "HAMUR_E5701 fonts.throwOnError must be a boolean (got 1)"],
  ["localSources", { localSources: 1 }, "HAMUR_E5701 fonts.localSources must be a boolean (got 1)"],
  [
    "unknown key",
    { speed: 1 },
    "HAMUR_E5708 fonts.speed is not an option; use enabled, priority, providers, defaults, families, processCSSVariables, fallbacks, localSources, cache, throwOnError",
  ],
]

describe("load errors", () => {
  for (const [name, input, message] of LOAD_ERRORS) {
    test(name, async () => {
      const error = await resolveOptions(input, ctx).then(
        () => undefined,
        (thrown: Error) => thrown,
      )
      const [code, ...text] = message.split(" ")
      expect(error?.message).toBe(diagnostic({ code: code as `HAMUR_E${string}`, message: text.join(" ") }, {}))
    })
  }
})

describe("resolved options", () => {
  test("the defaults", async () => {
    const options = await resolveOptions(undefined, ctx)
    expect(options).toMatchObject({
      enabled: true,
      priority: ["local", "npm", "google", "bunny", "fontshare", "fontsource", "googleicons", "adobe"],
      defaults: {
        weights: [400],
        styles: ["normal"],
        subsets: ["latin", "latin-ext"],
        display: "swap",
        formats: ["woff2"],
        preload: true,
      },
      families: [],
      processCSSVariables: "font-prefixed-only",
      fallbacks: { "sans-serif": ["Arial"], serif: ["Times New Roman"], monospace: ["Courier New"] },
      localSources: true,
      cache: true,
      throwOnError: false,
    })
  })

  test("a family takes the defaults, its own keys over them, and its src as absolute paths", async () => {
    const options = await resolveOptions(
      {
        defaults: { display: "optional" },
        families: [{ name: "Brand", src: "#fonts/Brand.woff2", weights: [600], preload: false }],
      },
      ctx,
    )
    expect(options.families).toEqual([
      {
        name: "Brand",
        src: [join(dir, "Brand.woff2")],
        weights: [600],
        ownWeights: true,
        styles: ["normal"],
        subsets: ["latin", "latin-ext"],
        display: "optional",
        formats: ["woff2"],
        preload: false,
        global: false,
      },
    ])
  })

  test("a provider file, a disabled built-in and a built-in's options", async () => {
    const options = await resolveOptions(
      {
        providers: { good: "./good.ts", google: false, adobe: { options: { id: "abc1def" } } },
        priority: ["good", "local", "adobe"],
      },
      ctx,
    )
    expect([...options.disabled]).toEqual(["google"])
    expect(options.providerOptions).toEqual({ adobe: { id: "abc1def" } })
    expect(Object.keys(options.custom)).toEqual(["good"])
    expect(options.priority).toEqual(["good", "local", "adobe"])
  })

  test("enabled: false is read, the rest is still checked", async () => {
    expect((await resolveOptions({ enabled: false }, ctx)).enabled).toBe(false)
    await expect(resolveOptions({ enabled: false, cache: 1 }, ctx)).rejects.toThrow(
      "fonts.cache must be a boolean (got 1)",
    )
  })

  test("a path is a package.json imports key, absolute or from the app root", () => {
    expect(resolveConfigPath(ctx, "#fonts/Brand.woff2")).toBe(join(dir, "Brand.woff2"))
    expect(resolveConfigPath(ctx, "./a.woff2")).toBe(join(dir, "a.woff2"))
    expect(resolveConfigPath(ctx, "/x/a.woff2")).toBe("/x/a.woff2")
  })
})
