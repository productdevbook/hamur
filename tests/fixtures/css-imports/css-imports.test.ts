import { expect, test } from "bun:test"
import { cp, readFile, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, outputText } from "../../utils/vite-compat.ts"

const build = (options: FixtureOptions = {}) =>
  buildFixture("css-imports", {
    ...options,
    prepare: async (root) => {
      await cp(join(import.meta.dir, "node_modules"), join(root, "node_modules"), { recursive: true })
      await options.prepare?.(root)
    },
  })
const flat = (css: string) => css.replace(/\s+/g, "")

test("css-imports: @import through #app/, of a relative path and of a package is inlined, and a relative url() is the asset URL", async () => {
  const app = await build()
  try {
    expect(await app.html("/")).toContain("Imports")
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    expect(css).toContain(".base{color:red")
    expect(css).toContain(".a{color:green")
    expect(css).toContain("html{line-height:1.15")
    expect(css).not.toContain("./assets")
    const sheets = (await readdir(join(app.root, ".output/public/_hamur"), { recursive: true })).filter((file) =>
      file.endsWith(".css"),
    )
    for (const sheet of sheets)
      expect(await readFile(join(app.root, ".output/public/_hamur", sheet), "utf8")).not.toContain("@import")
    const inlined = `url(data:image/png;base64,${(await readFile(join(import.meta.dir, "app/assets/bg.png"))).toString("base64")})`
    expect(css.includes(inlined) || /url\([^)]*bg-[a-z0-9]+\.png/.test(css)).toBe(true)
  } finally {
    await app.close()
  }
}, 120_000)

test("css-imports: the same @import through #app/ inside a ?inline file resolves in the child build", async () => {
  const app = await build()
  try {
    const text = (await app.html("/inline")).match(/<pre>(.*?)<\/pre>/s)![1]!
    expect(flat(text)).toBe(".base{color:red}.own{color:#00f}")
  } finally {
    await app.close()
  }
}, 120_000)

test('css-imports: the webpack form @import "~pkg/x.css" fails with the file and the specifier', async () => {
  const failed = build({
    prepare: (root) => writeFile(join(root, "app/main.css"), `@import "~modern-normalize/modern-normalize.css";\n`),
  })
  await expect(failed).rejects.toThrow(
    'app/main.css:1: HAMUR_E1388 remove the ~ from "~modern-normalize/modern-normalize.css"',
  )
}, 120_000)

test('css-imports: @import "~/styles/a.css" fails with the file, the line and the import to write', async () => {
  const failed = build({
    prepare: (root) => writeFile(join(root, "app/main.css"), `/* base */\n@import "~/styles/a.css";\n`),
  })
  await expect(failed).rejects.toThrow(
    'app/main.css:2 imports "~/styles/a.css"; the ~ alias was removed: write "#app/styles/a.css" with "#app/*" in package.json imports, or a relative path',
  )
}, 120_000)

test("css-imports: under hamur dev the page's CSS holds the #app/ and package imports", async () => {
  const dev = await devFixture("css-imports", "Local:", (root) =>
    cp(join(import.meta.dir, "node_modules"), join(root, "node_modules"), { recursive: true }),
  )
  try {
    const stylesheets = async () => {
      const shell = await (await fetch(`${dev.base}/_hamur/shell`)).text()
      const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
      return flat(
        (
          await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${dev.base}/_hamur/shell`))).text()))
        ).join("\n"),
      )
    }
    const css = await dev.until(stylesheets, (text) => text.includes("line-height:1.15"), "the package's CSS")
    expect(css).toContain(".base{color:red")
    expect(css).toContain(".a{color:green")
  } finally {
    await dev.stop()
  }
}, 120_000)
