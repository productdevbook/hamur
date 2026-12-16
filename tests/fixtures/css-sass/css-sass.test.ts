import { expect, test } from "bun:test"
import { readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, linkFixtureDeps, outputText } from "../../utils/vite-compat.ts"
import css from "../../../packages/css/src/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const build = (options: FixtureOptions = {}) =>
  buildFixture("css-sass", { prepare: (root) => linkFixtureDeps(root, "css-sass"), ...options })
const flat = (css: string) => css.replace(/\s+/g, "")
const rule = (selector: string, value: string) => new RegExp(`${selector}\\{color:${value};?\\}`)

test("css-sass: the client CSS holds the compiled main.scss, its #app/ import, load-path and relative partials, the .sass file and the CSS module; the server build has none of it", async () => {
  const app = await build()
  try {
    expect(await app.html("/")).toContain("<h1>Sass</h1>")
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    for (const [selector, value] of [
      ["h1", "red"],
      ["h3", "orange"],
      ["h4", "teal"],
      ["\\.p", "olive"],
      ["h2", "green"],
    ] as const)
      expect(css).toMatch(rule(selector, value))
    expect(css).toMatch(/\.card[\w-]*\{color:purple;?\}/)
    expect(flat(await outputText(join(app.root, ".output/server")))).not.toMatch(/h1\{color:/)
  } finally {
    await app.close()
  }
}, 120_000)

test("css-sass: ?inline of a .scss file is its compiled, minified text, ?url writes it as <name>-<hash>.css, and no stylesheet links card.scss", async () => {
  const app = await build({
    prepare: async (root) => {
      await linkFixtureDeps(root, "css-sass")
      await writeFile(join(root, "app/card.scss"), "$c: red;\n.a { .b { color: $c } }\n")
      await writeFile(
        join(root, "app/pages/inline.tsx"),
        `import text from "../card.scss?inline";\nimport sheet from "../card.scss?url";\n\nexport default () => <pre>{text + "|" + sheet}</pre>;\n`,
      )
    },
  })
  try {
    const [text, sheet] = (await app.html("/inline")).match(/<pre>(.*?)<\/pre>/s)![1]!.split("|") as [string, string]
    expect(text.trimEnd()).toBe(".a .b{color:red}")
    expect(sheet).toMatch(/\/card-[a-z0-9]+\.css$/)
    const written = await readFile(join(app.root, ".output/public", sheet), "utf8")
    expect(written.trimEnd()).toBe(".a .b{color:red}")
    const home = await app.html("/")
    expect(home).not.toContain("card-")
  } finally {
    await app.close()
  }
}, 120_000)

test("css-sass: the sass additionalData of css() is prepended, so $c: blue; wins over the file's default", async () => {
  const app = await build({
    config: {
      use: [css({ sass: { loadPaths: ["styles-root"], additionalData: "$c: blue;" } })],
    },
  })
  try {
    expect(flat(await outputText(join(app.root, ".output/public/_hamur")))).toMatch(rule("h1", "(?:blue|#00f)"))
  } finally {
    await app.close()
  }
}, 120_000)

test("css-sass: under hamur dev the page's CSS is compiled, and an edit of a partial reaches it without a restart", async () => {
  const dev = await devFixture("css-sass")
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
      (html) => html.includes("<h1>Sass</h1>"),
      "the page",
    )
    expect(page).toContain("<h1>Sass</h1>")
    const css = await dev
      .until(stylesheets, (text) => rule("h1", "red").test(text), "the compiled CSS")
      .catch((error: Error) => {
        throw new Error(`${error.message}\n--- what the shell gave\n${seen}\n--- GET /\n${page}`)
      })
    expect(css).toMatch(rule("\\.p", "olive"))
    const output = dev.output()
    await writeFile(join(dev.root, "app/styles/_partial.scss"), ".p { color: navy }\n")
    expect(
      await dev.until(stylesheets, (text) => rule("\\.p", "navy").test(text), "the edited partial", 15_000),
    ).toMatch(rule("h1", "red"))
    expect(dev.output().slice(output.length)).not.toContain("restarting")
  } finally {
    await dev.stop()
  }
}, 120_000)

test("css-sass: under hamur dev with the html framework, the page's .scss import is compiled and linked from the shell", async () => {
  const dev = await devFixture("css-sass", "Local:", async (root) => {
    await writeFile(
      join(root, "hamur.config.ts"),
      `import css from "@hamur/css";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [css({ sass: { loadPaths: ["styles-root"] } })] }));\n`,
    )
    await rm(join(root, "app/pages/index.tsx"))
    await writeFile(
      join(root, "app/pages/index.ts"),
      `import "../main.scss";\n\nexport default (): string => "<main><h1>Sass</h1></main>";\n`,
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
      .until(read, (text) => rule("h1", "red").test(text), "the compiled CSS")
      .catch((error: Error) => {
        throw new Error(`${error.message}\n--- shell\n${seen}`)
      })
    expect(css).toMatch(rule("h4", "teal"))
  } finally {
    await dev.stop()
  }
}, 120_000)

const scoped = (file: string, local: string, stem: string) =>
  `${stem}_${local}_${new Bun.CryptoHasher("sha256").update(`${file}:${local}`).digest("hex").slice(0, 8)}`
const h1Class = (html: string) => html.match(/<h1[^>]*class="([^"]+)"/)?.[1]

test("css-sass: ./box.module.scss has Hamur's class name in the server HTML and the client CSS", async () => {
  const app = await build()
  try {
    const name = scoped("app/pages/box.module.scss", "box", "box")
    expect(h1Class(await app.html("/box-module"))).toBe(name)
    expect(flat(await outputText(join(app.root, ".output/public/_hamur")))).toMatch(
      new RegExp(`\\.${name}\\{color:(?:navy|#000080);?\\}`),
    )
    expect(await outputText(join(app.root, ".output/server"))).toContain(`"${name}"`)
  } finally {
    await app.close()
  }
}, 120_000)

test("css-sass: under hamur dev, ./box.module.scss and a plain ./plain.module.css render Hamur's class names and their rules reach the shell's stylesheets", async () => {
  const dev = await devFixture("css-sass", "Local:", async (root) => {
    await writeFile(join(root, "app/pages/plain.module.css"), ".plain-box { color: tan }\n")
    await writeFile(
      join(root, "app/pages/plain-module.tsx"),
      'import styles from "./plain.module.css";\n\nexport default function PlainModule() {\n  return <main><h1 className={styles["plain-box"]}>Plain module</h1></main>;\n}\n',
    )
  })
  try {
    const box = scoped("app/pages/box.module.scss", "box", "box")
    const plain = scoped("app/pages/plain.module.css", "plain-box", "plain")
    const html = (path: string) => async () =>
      (await fetch(`${dev.base}${path}`, { headers: { accept: "text/html" } })).text()
    expect(h1Class(await dev.until(html("/box-module"), (text) => text.includes("Box module"), "/box-module"))).toBe(
      box,
    )
    expect(
      h1Class(await dev.until(html("/plain-module"), (text) => text.includes("Plain module"), "/plain-module")),
    ).toBe(plain)
    const stylesheets = async () => {
      const shell = await (await fetch(`${dev.base}/_hamur/shell`)).text()
      const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
      return flat(
        (
          await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${dev.base}/_hamur/shell`))).text()))
        ).join("\n"),
      )
    }
    const css = await dev.until(
      stylesheets,
      (text) => text.includes(`.${box}{`) && text.includes(`.${plain}{`),
      "the scoped rules",
    )
    expect(css).toMatch(new RegExp(`\\.${box}\\{color:(?:navy|#000080)`))
    expect(css).toMatch(new RegExp(`\\.${plain}\\{color:tan`))
  } finally {
    await dev.stop()
  }
}, 120_000)
