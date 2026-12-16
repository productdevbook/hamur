import { expect, test } from "bun:test"
import { rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, linkFixtureDeps, outputText } from "../../utils/vite-compat.ts"
import css from "../../../packages/css/src/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const build = (options: FixtureOptions = {}) =>
  buildFixture("css-less", { ...options, prepare: (root) => linkFixtureDeps(root, "css-less") })
const flat = (css: string) => css.replace(/\s+/g, "")
const rule = (selector: string, value: string) => new RegExp(`${selector}\\{color:${value};?\\}`)
const BLUE = "(?:blue|#00f)"
const GREEN = "(?:green|#008000)"

test("css-less: the client CSS holds the compiled a.less and b.styl, their #app/ imports, load-path and relative imports and the CSS modules; the server build has none of it", async () => {
  const app = await build()
  try {
    expect(await app.html("/")).toContain("<h1>Less</h1>")
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    for (const [selector, value] of [
      ["h1", "red"],
      ["h2", BLUE],
      ["h3", "orange"],
      ["\\.s3", "(?:orange|#ffa500)"],
      ["h4", "teal"],
      ["\\.s4", "(?:teal|#008080)"],
      ["\\.p", "olive"],
      ["\\.sp", "(?:olive|#808000)"],
      ["h5", GREEN],
      ["\\.s5", GREEN],
    ] as const) {
      expect(css).toMatch(rule(selector, value))
    }
    expect(css).toMatch(/\.card[\w-]*\{color:purple;?\}/)
    expect(css).toMatch(/\.tile[\w-]*\{color:(?:maroon|#800000);?\}/)
    expect(flat(await outputText(join(app.root, ".output/server")))).not.toMatch(/h1\{color:/)
  } finally {
    await app.close()
  }
}, 120_000)

test("css-less: the less and stylus additionalData of css() are prepended", async () => {
  const config = {
    use: [
      css({
        less: { loadPaths: ["styles-root"], additionalData: "@d: blue;" },
        stylus: { loadPaths: ["styles-root"], additionalData: "d = blue" },
      }),
    ],
  }
  const app = await build({ config })
  try {
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    expect(css).toMatch(rule("h5", BLUE))
    expect(css).toMatch(rule("\\.s5", BLUE))
  } finally {
    await app.close()
  }
}, 120_000)

test("css-less: under hamur dev the page's CSS is compiled, and an edit of an imported file reaches it without a restart", async () => {
  const dev = await devFixture("css-less")
  try {
    let seen = ""
    const stylesheets = async () => {
      const response = await fetch(`${dev.base}/_hamur/shell`)
      const shell = await response.text()
      const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
      const texts = await Promise.all(
        sheets.map(async (href) => {
          const sheet = await fetch(new URL(href, `${dev.base}/_hamur/shell`))
          return { href, status: sheet.status, text: await sheet.text() }
        }),
      )
      seen = `shell ${response.status}:\n${shell}\n${texts.map(({ href, status, text }) => `${href} ${status}: ${text.slice(0, 400)}`).join("\n")}`
      return flat(texts.map(({ text }) => text).join("\n"))
    }
    const page = await dev.until(
      async () => (await fetch(dev.base, { headers: { accept: "text/html" } })).text(),
      (html) => html.includes("<h1>Less</h1>"),
      "the page",
    )
    expect(page).toContain("<h1>Less</h1>")
    const css = await dev
      .until(stylesheets, (text) => rule("h1", "red").test(text) && rule("h2", BLUE).test(text), "the compiled CSS")
      .catch((error: Error) => {
        throw new Error(`${error.message}\n--- what the shell gave\n${seen}\n--- GET /\n${page}`)
      })
    expect(css).toMatch(rule("\\.p", "olive"))
    const output = dev.output()
    await writeFile(join(dev.root, "app/styles/partial.less"), ".p { color: navy }\n")
    expect(
      await dev.until(stylesheets, (text) => rule("\\.p", "navy").test(text), "the edited Less partial", 15_000),
    ).toMatch(rule("h1", "red"))
    await writeFile(join(dev.root, "app/styles/partial.styl"), ".sp\n  color: navy\n")
    expect(
      await dev.until(
        stylesheets,
        (text) => rule("\\.sp", "(?:navy|#000080)").test(text),
        "the edited Stylus partial",
        15_000,
      ),
    ).toMatch(rule("h2", BLUE))
    expect(dev.output().slice(output.length)).not.toContain("restarting")
  } finally {
    await dev.stop()
  }
}, 120_000)

test("css-less: under hamur dev with the html framework, the page's .less and .styl imports are compiled and linked from the shell", async () => {
  const dev = await devFixture("css-less", "Local:", async (root) => {
    await writeFile(
      join(root, "hamur.config.ts"),
      `import css from "@hamur/css";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [css({ less: { loadPaths: ["styles-root"], additionalData: "@d: green;" }, stylus: { loadPaths: ["styles-root"], additionalData: "d = green" } })] }));\n`,
    )
    await rm(join(root, "app/pages/index.tsx"))
    await writeFile(
      join(root, "app/pages/index.ts"),
      `import "../a.less";\nimport "../b.styl";\n\nexport default (): string => "<main><h1>Less</h1></main>";\n`,
    )
  })
  try {
    let seen = ""

    const read = async () => {
      await fetch(dev.base, { headers: { accept: "text/html" } })
      const shell = await (await fetch(`${dev.base}/_hamur/shell`)).text()
      const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
      seen = shell
      return flat(
        (
          await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${dev.base}/_hamur/shell`))).text()))
        ).join("\n"),
      )
    }
    const css = await dev
      .until(read, (text) => rule("h1", "red").test(text) && rule("h2", BLUE).test(text), "the compiled CSS")
      .catch((error: Error) => {
        throw new Error(`${error.message}\n--- shell\n${seen}`)
      })
    expect(css).toMatch(rule("h4", "teal"))
  } finally {
    await dev.stop()
  }
}, 120_000)
