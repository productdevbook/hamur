import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { cp } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, type LogRecord } from "../../../hamur/src/log/index.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../../../tests/utils/app.ts"
import type { IconifyJSON } from "../types.ts"
import icon from "../index.ts"
import { createClassesCss } from "./css.ts"

const MDI: IconifyJSON = {
  prefix: "mdi",
  width: 24,
  height: 24,
  icons: { home: { body: '<path fill="currentColor" d="M0 0h1"/>' }, dot: { body: '<circle fill="red" r="1"/>' } },
  aliases: { house: { parent: "home" } },
}
const OPTIONS = { cssLayer: undefined, cssWherePseudo: true }
const classes = (...entries: Array<[string, string]>) =>
  new Map(entries.map(([className, name]) => [className, { name, file: "app/pages/index.html" }]))

describe("createClassesCss", () => {
  test("a class gets the mask rule of Icon in CSS mode, the colour icon a background", () => {
    const css = createClassesCss(
      classes(["i-mdi-home", "mdi:home"], ["i-mdi-dot", "mdi:dot"]),
      { mdi: MDI },
      OPTIONS,
      () => {},
    )
    expect(css).toContain(
      ":where(.i-mdi-home) { display: inline-block; width: 1em; height: 1em; background-color: currentColor; -webkit-mask: var(--svg)",
    )
    expect(css).toContain(
      ":where(.i-mdi-dot) { display: inline-block; width: 1em; height: 1em; background: var(--svg) no-repeat center / 100% 100%;",
    )
  })

  test("the colon form is escaped in the selector, an alias resolves", () => {
    const css = createClassesCss(classes(["i-mdi:house", "mdi:house"]), { mdi: MDI }, OPTIONS, () => {})
    expect(css).toContain(":where(.i-mdi\\:house) {")
  })

  test("cssWherePseudo false writes the bare selector, cssLayer wraps the rules", () => {
    const css = createClassesCss(
      classes(["i-mdi-home", "mdi:home"]),
      { mdi: MDI },
      { cssLayer: "icons", cssWherePseudo: false },
      () => {},
    )
    expect(css.startsWith("@layer icons {\n.i-mdi-home { display: inline-block;")).toBe(true)
    expect(css).not.toContain(":where")
  })

  test("an unknown icon warns, with its file, and adds no rule; no class is an empty file", () => {
    const warnings: string[] = []
    const css = createClassesCss(
      classes(["i-mdi-nope", "mdi:nope"], ["i-lucide-sun", "lucide:sun"]),
      { mdi: MDI },
      OPTIONS,
      (message) => warnings.push(message),
    )
    expect(css).toBe("")
    expect(warnings).toEqual([
      '[icon] "lucide:sun" (app/pages/index.html) is not in the lucide collection',
      '[icon] "mdi:nope" (app/pages/index.html) is not in the mdi collection',
    ])
  })
})

const prepare = (root: string) =>
  cp(
    join(import.meta.dir, "../../../../tests/fixtures/icon-endpoint/iconify-json/mdi"),
    join(root, "node_modules/@iconify-json/mdi"),
    { recursive: true },
  )

async function build(options: FixtureOptions = {}): Promise<{ app: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  try {
    return { app: await buildFixture("icon-classes", { preset: "bun", prepare, ...options }), logs }
  } finally {
    remove()
  }
}

const builtCss = async (app: Fixture): Promise<string> => {
  const dir = join(app.root, ".output/public/_hamur")
  const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".css"))
  return files
    .map((file) => readFileSync(join(dir, file), "utf8"))
    .join("\n")
    .replace(/\s+/g, " ")
}

describe("icon-classes build", () => {
  test("a page with icon classes has their rules in the built CSS; an unknown class logs once and adds none", async () => {
    const { app, logs } = await build()
    try {
      expect(await app.html("/")).toContain('class="i-mdi-home"')
      const css = await builtCss(app)
      expect(css).toContain(".i-mdi-home")
      expect(css).toContain(".i-mdi\\:menu")
      expect(css).toMatch(/mask:\s*var\(--svg\)/)
      expect(css).not.toContain("i-mdi-nope")
      expect(
        logs.filter((line) => line.endsWith('"mdi:nope" (app/pages/index.ts) is not in the mdi collection')),
      ).toHaveLength(1)
    } finally {
      await app.close()
    }
  }, 120_000)

  test("cssClasses false writes no rule", async () => {
    const { app } = await build({ config: { use: [icon({ cssClasses: false })] } })
    try {
      expect(await builtCss(app)).not.toContain(".i-mdi-home")
    } finally {
      await app.close()
    }
  }, 120_000)

  test("cssLayer wraps the rules in @layer", async () => {
    const { app } = await build({ config: { use: [icon({ cssClasses: true, cssLayer: "icons" })] } })
    try {
      expect(await builtCss(app)).toMatch(/@layer icons\s*\{[^@]*\.i-mdi-home/)
    } finally {
      await app.close()
    }
  }, 120_000)
})
