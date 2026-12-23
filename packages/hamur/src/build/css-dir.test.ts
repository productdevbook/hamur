import { describe, expect, test } from "bun:test"
import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { trackDirectory } from "../../../../tests/utils/processes.ts"
import { createSourceMapper, type RawSourceMap } from "../shared/sourcemap.ts"
import { protectCssDir, restoreCssDir, restoreCssDirFiles } from "./css-dir.ts"
import { CSS_TARGET } from "./css-targets.ts"

async function bundle(css: string, minify = false, cssTarget = CSS_TARGET): Promise<string> {
  const result = await Bun.build({
    entrypoints: ["/a/a.css"],
    files: { "/a/a.css": css },
    minify,
    ...(cssTarget.length ? { cssTarget } : {}),
  })
  return (await result.outputs[0]!.text()).trim()
}

/** Every form Bun lowers to `:lang()` rules for `CSS_TARGET`, measured one declaration at a time. */
const LOWERED = [
  ".x{inset-inline:1px 2px}",
  ".x{inset-inline-start:1px}",
  ".x{inset-inline-end:1px}",
  ".x{border-start-start-radius:4px}",
  ".x{border-start-end-radius:4px}",
  ".x{border-end-start-radius:4px}",
  ".x{border-end-end-radius:4px}",
  ".x{border-start-start-radius:4px 2px}",
  ".x{transition:inset-inline-start 1s}",
  ".x{transition:opacity 1s,inset-inline-end 1s}",
  ".x{transition-property:inset-inline-start}",
  ".x{transition-property:inset-inline-end}",
]

/** Logical properties Bun writes as they are. */
const KEPT = [
  "inset-inline:1px",
  "inset-block:1px 2px",
  "inset-block-start:1px",
  "inset-block-end:1px",
  "margin-inline:1px 2px",
  "margin-inline-start:1px",
  "margin-inline-end:1px",
  "margin-block:1px 2px",
  "padding-inline:1px 2px",
  "padding-inline-start:1px",
  "padding-inline-end:1px",
  "padding-block:1px 2px",
  "border-inline:1px solid red",
  "border-inline-start:1px solid red",
  "border-inline-end:1px solid red",
  "border-inline-start-width:1px",
  "border-inline-end-color:red",
  "border-block-start:1px solid red",
  "scroll-margin-inline-start:1px",
  "scroll-padding-inline-end:1px",
  "text-align:start",
  "text-align:end",
  "text-align-last:end",
  "float:inline-start",
  "float:inline-end",
  "clear:inline-start",
  "clear:inline-end",
  "caption-side:inline-start",
  "transition:margin-inline-start 1s",
  "transition-property:border-start-start-radius",
]

describe("Bun lowers the logical forms to :lang() for CSS_TARGET: when one fails, it goes from css-dir.ts", () => {
  for (const css of LOWERED) test(css, async () => expect(await bundle(css)).toContain(":lang("))
})

describe("Bun keeps the logical forms for its own targets (oven-sh/bun#40361)", () => {
  for (const css of LOWERED) test(css, async () => expect(await bundle(css, false, [])).not.toContain(":lang("))
})

describe("Bun on its own keeps :dir()", () => {
  for (const css of [
    ".x:dir(ltr){top:0}",
    ".x:dir(rtl){top:0}",
    ".x:is(:dir(rtl),.y){top:0}",
    ".x:not(:dir(ltr)){top:0}",
  ])
    for (const minify of [false, true])
      test(`${css}${minify ? ", minified" : ""}`, async () => {
        const text = await bundle(css, minify)
        expect(text).not.toContain(":lang(")
        expect(text.replace(/\s/g, "")).toContain(css.slice(0, css.indexOf("{")))
      })
})

describe("Bun writes these logical properties as they are for CSS_TARGET too: when one fails, add it to css-dir.ts and LOWERED", () => {
  for (const declaration of KEPT)
    test(declaration, async () => {
      const text = await bundle(`.x{${declaration}}`)
      expect(text, `Bun lowers ${declaration} to :lang() rules`).not.toContain(":lang(")
    })
})

const STACK = "h1{font-family:Inter,system-ui,sans-serif}"

test("Bun adds named fonts after system-ui for CSS_TARGET and not for its own targets: when it fails, system-ui goes from css-dir.ts", async () => {
  expect(await bundle(STACK, true)).toContain("system-ui,-apple-system,BlinkMacSystemFont,Segoe UI")
  expect(await bundle(STACK, true, [])).toBe(STACK)
})

describe("a font stack comes back as written", () => {
  for (const css of [
    STACK,
    "h1{font-family:system-ui}",
    "h1{font:700 12px/1.5 system-ui,sans-serif}",
    "h1{font-family:Inter,system-ui,sans-serif!important}",
    "@media print{.a{font-family:system-ui,serif}}",
    "h1{--font:system-ui,serif;font-family:var(--font)}",
    "h1{font-family:var(--font),system-ui}",
  ])
    test(css, async () => expect(restoreCssDir(await bundle(protectCssDir(css), true))).toBe(css))

  test("in any case, and a quoted name is left to Bun", async () => {
    expect(restoreCssDir(await bundle(protectCssDir("h1{FONT-FAMILY : System-UI , serif}"), true))).toBe(
      "h1{font-family:system-ui,serif}",
    )
    const quoted = `h1{font-family:"system-ui",'a system-ui b',my-system-ui}`
    expect(protectCssDir(quoted)).toBe(quoted)
  })

  test("with an apostrophe or a semicolon in a comment", async () => {
    for (const comment of ["/* don't */", "/* a; system-ui b */"])
      expect(
        restoreCssDir(await bundle(protectCssDir(`h1{font-family:Inter${comment},system-ui,'Segoe UI'}`), true)),
      ).toBe("h1{font-family:Inter,system-ui,Segoe UI}")
    expect(protectCssDir("h1{font-family:/* system-ui */serif}")).toBe("h1{font-family:/* system-ui */serif}")
  })

  for (const sourcemap of ["external", "inline"] as const)
    test(`with its source map, ${sourcemap}`, async () => {
      const css = ".a{font-family:system-ui,serif}.b{top:0}\n.c{inset-inline-start:1px}.d{left:0}\n"
      const outdir = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-css-map-")))
      const { outputs } = await Bun.build({
        entrypoints: ["/a/a.css"],
        files: { "/a/a.css": protectCssDir(css) },
        outdir,
        minify: true,
        sourcemap,
        cssTarget: CSS_TARGET,
      })
      await restoreCssDirFiles(outputs)
      const { path } = outputs.find((output) => output.path.endsWith(".css"))!
      const text = await Bun.file(path).text()
      const encoded = /base64,(\S+)/.exec(text)?.[1]
      const map = (encoded ? JSON.parse(atob(encoded)) : await Bun.file(`${path}.map`).json()) as RawSourceMap
      expect(text).not.toContain("-hamur-")
      expect(map.sourcesContent).toEqual([css])
      const original = createSourceMapper(map)
      const lines = css.split("\n")
      for (const name of [".a", ".b", ".c", ".d"]) {
        const line = lines.findIndex((content) => content.includes(name))
        expect(original(1, text.indexOf(name) + 1)).toMatchObject({
          line: line + 1,
          column: lines[line]!.indexOf(name) + 1,
        })
      }
    })
})

test("the sizes of the metafile are those of the restored files", async () => {
  const outdir = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-css-sizes-")))
  const { outputs, metafile } = await Bun.build({
    entrypoints: ["/a/a.css"],
    files: {
      "/a/a.css": '@import "./b.css";\n.a{inset-inline-start:1px}',
      "/a/b.css": protectCssDir(".b{font-family:system-ui;inset-inline-end:2px}"),
    },
    outdir,
    minify: true,
    metafile: true,
    cssTarget: CSS_TARGET,
  })
  await restoreCssDirFiles(outputs, metafile, outdir)
  const text = await Bun.file(outputs[0]!.path).text()
  const [output] = Object.values(metafile!.outputs)
  expect(output!.bytes).toBe(Buffer.byteLength(text))
  const sizes = Object.entries(output!.inputs).map(([input, { bytesInOutput }]) => [input.slice(-5), bytesInOutput])
  expect(sizes[0]).toEqual(["b.css", ".b{font-family:system-ui;inset-inline-end:2px}".length])
})

describe("a protected stylesheet comes back as written", () => {
  for (const css of LOWERED)
    test(css, async () => {
      const held = protectCssDir(css)
      expect(held).not.toMatch(/(?<![\w-])(?:inset-inline-(?:start|end)|border-(?:start|end)-(?:start|end)-radius)/)
      const text = restoreCssDir(await bundle(held, true))
      expect(text).not.toContain(":lang(")
      expect(text).not.toMatch(/-hamur-(?:inset|border)/)
      expect(text.replace(/\s|;(?=})/g, "")).toBe(css.replace(/\s|;(?=})/g, "").replace(/([:,])\s+/g, "$1"))
    })

  test("in any case and spacing, nested, in @media, with !important and a fallback", async () => {
    const css =
      ".a:dir( RTL ),.b:is(:dir(ltr),.c){INSET-INLINE-START :1px;inset-inline-start:var(--x)}.d{&:dir(rtl){inset-inline-end:0!important}}@media (min-width:1px){.e{border-end-start-radius:5px}}.f{--inset-inline-start:1px;left:var(--inset-inline-start)}.g:not(:dir(ltr)){transition:opacity 1s,inset-inline-start 1s}"
    const text = restoreCssDir(await bundle(protectCssDir(css), true))
    expect(text).not.toContain(":lang(")
    for (const written of [
      ".a:dir(rtl)",
      ".b:is(:dir(ltr),.c)",
      "inset-inline-start:1px;inset-inline-start:var(--x)",
      ".d:dir(rtl){inset-inline-end:0!important}",
      "border-end-start-radius:5px",
      "--inset-inline-start:1px;left:var(--inset-inline-start)",
      ".g:not(:dir(ltr)){transition:opacity 1s,inset-inline-start 1s}",
    ])
      expect(text).toContain(written)
  })
})
