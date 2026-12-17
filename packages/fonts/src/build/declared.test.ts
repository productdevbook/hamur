import { afterEach, describe, expect, test } from "bun:test"
import { utimes } from "node:fs/promises"
import { join } from "node:path"
import { diagnostic } from "hamur/kit"
import type { HamurConfig } from "hamur"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { kitState } from "../../../hamur/src/kit/context.ts"
import { addBuildLogSink, type LogRecord } from "../../../hamur/src/log/index.ts"
import { fontTables, sfnt, type TestFont } from "../../test/sfnt.ts"
import { fallbackFaceRule } from "../inject.ts"
import fonts from "../index.ts"
import { scanCss } from "../scan.ts"
import type { FontsOptions } from "../types.ts"
import { fallbackOverrides, readFontMetrics, SYSTEM_METRICS } from "./fallbacks.ts"
import { declaredFile, declaredSource, type DeclaredScope } from "./declared.ts"

const FONT: TestFont = {
  unitsPerEm: 1000,
  ascender: 900,
  descender: -250,
  lineGap: 50,
  advances: [500, 200, 600],
  numGlyphs: 28,
  cmap: "format4",
}
const WIDE: TestFont = { ...FONT, ascender: 800, descender: -200, lineGap: 0, advances: [500, 200, 700] }
const bytes = (font: TestFont): Uint8Array => sfnt(fontTables(font))

const face = (family: string, system: string, font: TestFont = FONT): string =>
  fallbackFaceRule(family, system, fallbackOverrides(readFontMetrics(bytes(font))!, SYSTEM_METRICS[system]!))

const originalFetch = globalThis.fetch
const apps: FakeApp[] = []
const removers: Array<() => void> = []
afterEach(async () => {
  globalThis.fetch = originalFetch
  for (const remove of removers.splice(0)) remove()
  for (const app of apps.splice(0)) await app.cleanup()
})

type Files = Record<string, string | Uint8Array>

async function stage(files: Files): Promise<FakeApp> {
  const app = await createApp({})
  apps.push(app)
  for (const [file, content] of Object.entries(files)) await Bun.write(join(app.root, file), content)
  return app
}

const STYLESHEET = "app/pages/main.css"

/** The `fonts:css` transform of an app whose provider records what it is asked, run on CSS text. */
async function open(options: FontsOptions = {}, files: Files = {}, config: HamurConfig = {}) {
  const app = await stage(files)
  const asked: string[] = []
  const logs: string[] = []
  const counts = { resolved: 0, fetched: 0 }
  globalThis.fetch = (async () => {
    counts.fetched++
    throw new Error("no network in this test")
  }) as unknown as typeof fetch
  removers.push(
    addBuildLogSink({ write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`) }),
  )
  const hamur = await createContext({
    rootDir: app.root,
    overrides: {
      ...config,
      use: [fonts({ priority: ["asked"], ...options })],
      hooks: {
        "fonts:providers": (providers) =>
          void (providers.asked = {
            name: "asked",
            resolveFont: async (family) => {
              asked.push(family)
              return undefined
            },
          }),
        "fonts:resolved": () => void counts.resolved++,
      },
    },
  })
  const step = kitState(hamur).transforms.find((transform) => transform.name === "fonts:css")!
  const idOf = (file = STYLESHEET) => join(app.root, file)
  const run = async (css: string, id = idOf()): Promise<string | undefined> => {
    const result = await step.transform(css, { id, loader: "css", target: "client", dev: false })
    return result == null ? undefined : typeof result === "string" ? result : result.code
  }
  return {
    app,
    asked,
    counts,
    idOf,
    run,
    version: (id = idOf()) => step.version!(id),
    fontsLogs: () => logs.filter((line) => line.startsWith("[fonts]")),
  }
}

const RULE = `@font-face {
  font-family: Brand;
  src: url(./fonts/brand.ttf) format("truetype");
  font-display: swap;
}`
const LISTS = `h1 { font-family: Brand, sans-serif }
p { font: 16px/1.5 Brand, serif }
:root { --font-mono: Brand, monospace }`
const CSS = `${RULE}\n${LISTS}\n`
const BRAND = { "app/pages/fonts/brand.ttf": bytes(FONT) }

const EXPECTED = [
  face("Brand", "Arial"),
  face("Brand", "Times New Roman"),
  face("Brand", "Courier New"),
  `${RULE}
h1 { font-family: Brand, "Brand Fallback: Arial", sans-serif }
p { font: 16px/1.5 Brand, "Brand Fallback: Times New Roman", serif }
:root { --font-mono: Brand, "Brand Fallback: Courier New", monospace }
`,
].join("\n")

describe("a family the stylesheet declares", () => {
  test("keeps the app's rule byte for byte, gets one face per system font of its lists, and every list names them", async () => {
    const { run, asked, counts } = await open({}, BRAND)
    const out = await run(CSS)
    expect(out).toBe(EXPECTED)
    expect(out).toContain(RULE)
    expect(asked).toEqual([])
    expect(counts).toEqual({ resolved: 0, fetched: 0 })
  })

  test("an entry of fonts.families for the name, provider none included, changes nothing in this file", async () => {
    for (const families of [[{ name: "Brand", provider: "none" }], [{ name: "brand", display: "block" as const }]]) {
      const { run, asked, counts } = await open({ families }, BRAND)
      expect(await run(CSS)).toBe(EXPECTED)
      expect(asked).toEqual([])
      expect(counts).toEqual({ resolved: 0, fetched: 0 })
    }
  })

  test("its four numbers are those a resolved family with the same file gets", async () => {
    const { run } = await open({ families: [{ name: "Same", src: "./app/pages/fonts/brand.ttf" }] }, BRAND)
    const out = (await run(`${RULE}\nh1 { font-family: Brand, sans-serif }\nh2 { font-family: Same, sans-serif }\n`))!
    const numbers = (family: string) =>
      new RegExp(`font-family: "${family} Fallback: Arial"; src: local\\("Arial"\\); ([^}]*) \\}`).exec(out)![1]
    expect(numbers("Brand")).toBe(numbers("Same"))
    expect(out).toContain(face("Brand", "Arial"))
  })

  test("fonts.fallbacks: false returns the CSS unchanged and reads no file", async () => {
    const { run, fontsLogs } = await open({ fallbacks: false }, { "app/pages/fonts/brand.ttf": new Uint8Array(16) })
    expect(await run(CSS)).toBeUndefined()
    expect(fontsLogs()).toEqual([])
  })

  test("fonts.fallbacks sets the system fonts of a list by its generic family", async () => {
    const { run } = await open({ fallbacks: { serif: ["Georgia"] } }, BRAND)
    const out = (await run(`${RULE}\nh1 { font-family: Brand, serif }\n`))!
    expect(out).toContain('h1 { font-family: Brand, "Brand Fallback: Georgia", serif }')
    expect(out).toContain(face("Brand", "Georgia"))
    expect(out).not.toContain("Times New Roman")
  })

  test("a system name the app declares itself gets its face", async () => {
    const { run } = await open({}, BRAND)
    const out = (await run(
      '@font-face { font-family: Roboto; src: url(./fonts/brand.ttf) }\np { font-family: "Roboto", sans-serif }\n',
    ))!
    expect(out).toContain(face("Roboto", "Arial"))
    expect(out).toContain('p { font-family: "Roboto", "Roboto Fallback: Arial", sans-serif }')
  })

  test("a rule inside @layer and @media, and a name written in another case, are found", async () => {
    const { run } = await open({}, BRAND)
    const out = (await run(
      "@layer fonts { @font-face { font-family: Brand; src: url(./fonts/brand.ttf) } }\n@media print { a { font-family: BRAND, sans-serif } }\n",
    ))!
    expect(out).toContain('a { font-family: BRAND, "Brand Fallback: Arial", sans-serif }')
    expect(out).toContain(face("Brand", "Arial"))
  })

  test("the faces go after the leading @import and @layer statements", async () => {
    const { run } = await open({}, BRAND)
    const out = (await run('@import "x.css";\n@layer a, b;\n' + CSS))!
    expect(out.startsWith('@import "x.css";\n@layer a, b;\n' + face("Brand", "Arial"))).toBe(true)
  })
})

describe("nothing to measure, nothing said", () => {
  const list = "h1 { font-family: Brand, sans-serif }\n"
  const cases: Record<string, [string, Files]> = {
    "a remote URL": ["@font-face { font-family: Brand; src: url(https://fonts.example.test/b.woff2) }", {}],
    "a protocol-relative URL": ["@font-face { font-family: Brand; src: url(//fonts.example.test/b.woff2) }", {}],
    "a data: URL": ["@font-face { font-family: Brand; src: url(data:font/woff2;base64,AAAA) format('woff2') }", {}],
    "a file that is not there": ["@font-face { font-family: Brand; src: url(./fonts/missing.woff2) }", {}],
    "local() sources only": ['@font-face { font-family: Brand; src: local("Brand Sans"), local(Brand) }', {}],
    "an .eot or .svg source only": [
      "@font-face { font-family: Brand; src: url(./fonts/brand.eot?#iefix) format('embedded-opentype'), url(./fonts/brand.svg#b) format('svg') }",
      { "app/pages/fonts/brand.eot": "x", "app/pages/fonts/brand.svg": "<svg/>" },
    ],
    "a font with no a–z": [
      "@font-face { font-family: Brand; src: url(./fonts/icons.ttf) }",
      { "app/pages/fonts/icons.ttf": bytes({ ...FONT, cmap: "empty" }) },
    ],
    "a font that maps the space and none of a–z": [
      "@font-face { font-family: Brand; src: url(./fonts/icons.ttf) }",
      { "app/pages/fonts/icons.ttf": bytes({ ...FONT, cmap: "space" }) },
    ],
    "faces whose unicode-range holds no a": [
      "@font-face { font-family: Brand; src: url(./fonts/brand.ttf); unicode-range: U+0460-052F, U+20B4 }",
      BRAND,
    ],
  }
  for (const [label, [rule, files]] of Object.entries(cases)) {
    test(`${label} writes no face and logs nothing`, async () => {
      const { run, fontsLogs, asked, counts } = await open({}, files)
      expect(await run(rule + "\n" + list)).toBeUndefined()
      expect(fontsLogs()).toEqual([])
      expect(asked).toEqual([])
      expect(counts).toEqual({ resolved: 0, fetched: 0 })
    })
  }

  for (const descriptor of [
    "size-adjust: 105%",
    "ascent-override: 90%",
    "descent-override: 22%",
    "line-gap-override: 0%",
  ]) {
    test(`a measured face that sets ${descriptor.split(":")[0]} gets no fallback face`, async () => {
      const { run } = await open({}, BRAND)
      expect(
        await run(`@font-face { font-family: Brand; src: url(./fonts/brand.ttf); ${descriptor} }\n${list}`),
      ).toBeUndefined()
    })
  }

  test("a list that names a family declared with local() sources and a metric descriptor is left as it is; another list of the file is not", async () => {
    const { run } = await open({}, BRAND)
    const rules = `${RULE}
@font-face { font-family: "Brand Fallback"; src: local("Arial"); size-adjust: 104%; ascent-override: 90% }
`
    expect(await run(`${rules}h1 { font-family: Brand, "Brand Fallback", sans-serif }\n`)).toBeUndefined()
    expect(
      await run(`${rules}h1 { font-family: Brand, "Brand Fallback", sans-serif }\nh2 { font-family: Brand, serif }\n`),
    ).toBe(
      `${face("Brand", "Times New Roman")}\n${rules}h1 { font-family: Brand, "Brand Fallback", sans-serif }\nh2 { font-family: Brand, "Brand Fallback: Times New Roman", serif }\n`,
    )
  })

  test("CSS this module already wrote is not given a second set", async () => {
    const { run } = await open({}, BRAND)
    const written = (await run(CSS))!
    expect(await run(written)).toBeUndefined()
  })

  test("a family declared with local() sources and no metric descriptor does not stop the fallback of the others", async () => {
    const { run } = await open({}, BRAND)
    const out = await run(
      `@font-face { font-family: Pictures; src: local("Apple Color Emoji") }\n${RULE}\nh1 { font-family: Brand, Pictures, sans-serif }\n`,
    )
    expect(out).toContain('h1 { font-family: Brand, "Brand Fallback: Arial", Pictures, sans-serif }')
    expect(out).not.toContain("Pictures Fallback")
  })
})

describe("a file whose tables cannot be read", () => {
  const broken = { "app/pages/fonts/brand.ttf": new Uint8Array(16) }
  const message = diagnostic(
    { code: "HAMUR_W5730", message: "No fallback metrics for font Brand: its file has no readable cmap" },
    {},
  )

  test("logs the cmap line once per file, however many stylesheets name it", async () => {
    const { run, fontsLogs, idOf } = await open(
      {},
      { ...broken, "app/other/fonts/brand.ttf": broken["app/pages/fonts/brand.ttf"] },
    )
    expect(await run(CSS)).toBeUndefined()
    expect(await run(CSS)).toBeUndefined()
    expect(fontsLogs()).toEqual([`[fonts] ${message}`])
    expect(await run(CSS, idOf("app/other/main.css"))).toBeUndefined()
    expect(fontsLogs()).toEqual([`[fonts] ${message}`, `[fonts] ${message}`])
  })

  test("throws HAMUR_E5729 with fonts.throwOnError", async () => {
    const { run } = await open({ throwOnError: true }, broken)
    await expect(run(CSS)).rejects.toMatchObject({ code: "HAMUR_E5729" })
  })
})

describe("two stylesheets, one name", () => {
  test("each gets the numbers of its own file", async () => {
    const { run, idOf } = await open({}, { "app/a/fonts/brand.ttf": bytes(FONT), "app/b/fonts/brand.ttf": bytes(WIDE) })
    const css = `${RULE}\nh1 { font-family: Brand, sans-serif }\n`
    const a = (await run(css, idOf("app/a/main.css")))!
    const b = (await run(css, idOf("app/b/main.css")))!
    expect(a).toContain(face("Brand", "Arial", FONT))
    expect(b).toContain(face("Brand", "Arial", WIDE))
    expect(a).not.toBe(b)
  })

  test("a family another stylesheet declares is asked of the providers and gets no fallback face here", async () => {
    const { run, idOf, asked } = await open({}, BRAND)
    await run(`${RULE}\nh1 { font-family: Brand, sans-serif }\n`)
    expect(await run("h1 { font-family: Brand, sans-serif }\n", idOf("app/other/main.css"))).toBeUndefined()
    expect(asked).toEqual(["Brand"])
  })
})

describe("version(id)", () => {
  test("changes with the modification time of a file measured for id, and the next run measures it again", async () => {
    const { run, version, app } = await open({}, BRAND)
    const css = `${RULE}\nh1 { font-family: Brand, sans-serif }\n`
    const file = join(app.root, "app/pages/fonts/brand.ttf")
    const other = version(join(app.root, "app/pages/other.css"))
    expect(await run(css)).toContain(face("Brand", "Arial", FONT))
    const first = version()
    expect(version()).toBe(first)
    expect(version(join(app.root, "app/pages/other.css"))).toBe(other)
    await Bun.write(file, bytes(WIDE))
    await utimes(file, new Date(), new Date(Date.now() + 60_000))
    expect(version()).not.toBe(first)
    expect(await run(css)).toContain(face("Brand", "Arial", WIDE))
  })
})

describe("where the file is looked for", () => {
  const files = {
    "app/pages/fonts/a.ttf": bytes(FONT),
    "app/components/fonts/card.ttf": bytes(FONT),
    "app/fonts/hash.ttf": bytes(FONT),
    "public/fonts/p.ttf": bytes(FONT),
    "extra/e.ttf": bytes(FONT),
    "node_modules/brand-fonts/package.json": JSON.stringify({ name: "brand-fonts", version: "1.0.0" }),
    "node_modules/brand-fonts/files/pkg.ttf": bytes(FONT),
    "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#fonts/*": "./app/fonts/*" } }),
  }
  const config: HamurConfig = { app: { baseURL: "/shop/" }, publicAssets: [{ dir: "extra", baseURL: "/static/" }] }
  const rule = (url: string) =>
    `@font-face { font-family: Brand; src: url(${url}) }\nh1 { font-family: Brand, sans-serif }\n`

  const found: Array<[string, string]> = [
    ["a path next to the stylesheet", "./fonts/a.ttf"],
    ["a bare relative path", "fonts/a.ttf"],
    ["a suffix is removed", "./fonts/a.ttf?v=3#x"],
    ["a package imports key", "#fonts/hash.ttf"],
    ["a package path", "brand-fonts/files/pkg.ttf"],
    ["a / path in public/, written without app.baseURL", "/fonts/p.ttf"],
    ["a / path in a publicAssets entry", "/static/e.ttf"],
  ]
  for (const [label, url] of found) {
    test(`${label}: url(${url})`, async () => {
      const { run } = await open({}, files, config)
      expect(await run(rule(url))).toContain(face("Brand", "Arial"))
    })
  }

  test("a / path with app.baseURL in front is not the file; neither is one that climbs out of its folder", async () => {
    const { run, fontsLogs } = await open({}, files, config)
    expect(await run(rule("/shop/fonts/p.ttf"))).toBeUndefined()
    expect(await run(rule("/fonts/../fonts/p.ttf"))).toBeUndefined()
    expect(fontsLogs()).toEqual([])
  })

  test("a style block's id is read from the component's directory", async () => {
    const { run, app } = await open({}, files, config)
    const id = `hamur-vue-style:${join(app.root, "app/components/Card.vue")}.0.css`
    expect(await run(rule("./fonts/card.ttf"), id)).toContain(face("Brand", "Arial"))
    expect(await run(rule("./fonts/a.ttf"), id)).toBeUndefined()
  })
})

describe("declaredFile", () => {
  test("a layer's public/ is looked at after the app's, a publicAssets entry after both", async () => {
    const app = await stage({
      "public/fonts/both.ttf": "a",
      "layer/public/fonts/both.ttf": "b",
      "layer/public/fonts/layer.ttf": "b",
      "extra/fonts/extra.ttf": "c",
    })
    const scope: DeclaredScope = {
      rootDir: app.root,
      publicDirs: [join(app.root, "public"), join(app.root, "layer/public")],
      publicAssets: [{ dir: "extra" }],
    }
    const id = join(app.root, STYLESHEET)
    expect(declaredFile("/fonts/both.ttf", id, scope)).toBe(join(app.root, "public/fonts/both.ttf"))
    expect(declaredFile("/fonts/layer.ttf", id, scope)).toBe(join(app.root, "layer/public/fonts/layer.ttf"))
    expect(declaredFile("/fonts/extra.ttf", id, scope)).toBe(join(app.root, "extra/fonts/extra.ttf"))
    expect(declaredFile("/fonts/none.ttf", id, scope)).toBeUndefined()
  })

  test("a / path is read as the static server reads it: each segment decoded, an encoded .. or separator refused", async () => {
    const app = await stage({
      "public/fonts/a#b.woff2": "x",
      "public/fonts/ok.woff2": "x",
      "extra/c#d.woff2": "x",
      "app/pages/gone.woff2": "x",
    })
    const scope: DeclaredScope = {
      rootDir: app.root,
      publicDirs: [join(app.root, "public")],
      publicAssets: [{ dir: "extra", baseURL: "/static/" }],
    }
    const id = join(app.root, STYLESHEET)
    expect(declaredFile("/fonts/a%23b.woff2", id, scope)).toBe(join(app.root, "public/fonts/a#b.woff2"))
    expect(declaredFile("/static/c%23d.woff2", id, scope)).toBe(join(app.root, "extra/c#d.woff2"))
    expect(declaredFile("/fonts/ok.woff2", id, scope)).toBe(join(app.root, "public/fonts/ok.woff2"))
    for (const url of [
      "/fonts/%2e%2e/fonts/ok.woff2",
      "/fonts/%2E%2E%2Ffonts%2Fok.woff2",
      "/fonts/..%5Cfonts%5Cok.woff2",
      "/fonts/%zz/ok.woff2",
      "/static/%2e%2e/extra/c%23d.woff2",
    ])
      expect(declaredFile(url, id, scope)).toBeUndefined()
  })

  test("only woff2, woff, ttf and otf on disk count; a remote or data: URL does not", async () => {
    const app = await stage(
      Object.fromEntries(
        ["a.woff2", "a.WOFF", "a.ttf", "a.otf", "a.eot", "a.svg"].map((name) => [`app/pages/${name}`, "x"]),
      ),
    )
    const scope: DeclaredScope = { rootDir: app.root, publicDirs: [], publicAssets: [] }
    const id = join(app.root, STYLESHEET)
    for (const name of ["a.woff2", "a.WOFF", "a.ttf", "a.otf"])
      expect(declaredFile(`./${name}`, id, scope)).toBe(join(app.root, "app/pages", name))
    for (const url of [
      "./a.eot?#iefix",
      "./a.svg#b",
      "https://x.test/a.woff2",
      "//x.test/a.woff2",
      "data:font/woff2;base64,AA",
      "#a.woff2",
      "",
      "?x.woff2",
    ])
      expect(declaredFile(url, id, scope)).toBeUndefined()
  })
})

describe("declaredSource", () => {
  const sources = async (css: string, files: string[]) => {
    const app = await stage(Object.fromEntries(files.map((name) => [`app/pages/${name}`, "x"])))
    const scope: DeclaredScope = { rootDir: app.root, publicDirs: [], publicAssets: [] }
    const found = declaredSource(scanCss(css).declared, join(app.root, STYLESHEET), scope)
    return found && { file: found.file.slice(join(app.root, "app/pages/").length), adjusted: found.face.adjusted }
  }

  test("with Google's order of subsets the latin file is measured", async () => {
    const rule = (subset: string, range: string) =>
      `@font-face { font-family: Inter; font-weight: 400; src: url(./${subset}.woff2) format("woff2"); unicode-range: ${range} }`
    const css = [
      rule("cyrillic-ext", "U+0460-052F, U+1C80-1C88, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F"),
      rule("cyrillic", "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116"),
      rule("greek", "U+0370-03FF"),
      rule("latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329"),
      rule("latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329"),
    ].join("\n")
    const names = ["cyrillic-ext", "cyrillic", "greek", "latin-ext", "latin"].map((name) => `${name}.woff2`)
    expect((await sources(css, names))?.file).toBe("latin.woff2")
  })

  test("font-weight: bold before normal measures the normal one; italic before upright the upright one", async () => {
    expect(
      (
        await sources(
          "@font-face { font-family: A; font-weight: bold; src: url(./bold.woff2) } @font-face { font-family: A; font-weight: normal; src: url(./normal.woff2) }",
          ["bold.woff2", "normal.woff2"],
        )
      )?.file,
    ).toBe("normal.woff2")
    expect(
      (
        await sources(
          "@font-face { font-family: A; font-style: italic; src: url(./italic.woff2) } @font-face { font-family: A; src: url(./upright.woff2) }",
          ["italic.woff2", "upright.woff2"],
        )
      )?.file,
    ).toBe("upright.woff2")
  })

  test("a face with no file on disk hands over to the next; an .eot before a .woff2 is passed over; of two src the last", async () => {
    expect(
      (
        await sources(
          "@font-face { font-family: A; src: url(./gone.woff2) } @font-face { font-family: A; font-weight: 700; src: url(./a.eot?#iefix) format('embedded-opentype'), url(./a.woff2) format('woff2') }",
          ["a.eot", "a.woff2"],
        )
      )?.file,
    ).toBe("a.woff2")
    expect(
      (
        await sources("@font-face { font-family: A; src: url(./old.woff2); src: url(./new.woff2) }", [
          "old.woff2",
          "new.woff2",
        ])
      )?.file,
    ).toBe("new.woff2")
  })

  test("the face tells whether it sets a metric descriptor", async () => {
    expect(await sources("@font-face { font-family: A; src: url(./a.woff2); size-adjust: 90% }", ["a.woff2"])).toEqual({
      file: "a.woff2",
      adjusted: true,
    })
  })
})
