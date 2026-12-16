import { expect, test } from "bun:test"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, linkFixtureDeps, outputText } from "../../utils/vite-compat.ts"
import css from "../../../packages/css/src/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const build = (options: FixtureOptions = {}) =>
  buildFixture("css-postcss", {
    ...options,
    prepare: async (root) => {
      await linkFixtureDeps(root, "css-postcss")
      await options.prepare?.(root)
    },
  })
const flat = (css: string) => css.replace(/\s+/g, "")
const rule = (selector: string) => new RegExp(`${selector}\\{(?:margin:2px;)?color:(?:#f00|red);?(?:margin:2px;?)?\\}`)

test("css-postcss: the built page CSS holds the plugin's output for a .css file and for Sass output, and no `brand`", async () => {
  const app = await build()
  try {
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    expect(css).toMatch(rule("h1"))
    expect(css).toMatch(rule("h2"))
    expect(css).not.toContain("brand")
  } finally {
    await app.close()
  }
}, 120_000)

test("css-postcss: a Vue <style> block's CSS gets the pass", async () => {
  const app = await build({
    prepare: async (root) => {
      await writeFile(
        join(root, "hamur.config.ts"),
        `import css from "@hamur/css";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "vue", use: [css()] }));\n`,
      )
      await rm(join(root, "app/pages/index.tsx"))
      await writeFile(
        join(root, "app/pages/index.vue"),
        `<template>\n  <main><h3>Vue</h3></main>\n</template>\n\n<style>\nh3 { color: brand }\n</style>\n`,
      )
    },
  })
  try {
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    expect(css).toMatch(rule("h3"))
    expect(css).not.toContain("brand")
  } finally {
    await app.close()
  }
}, 120_000)

test("css-postcss: css({ postcss: false }) ignores postcss.config.mjs", async () => {
  const app = await build({ config: { use: [css({ postcss: false })] } })
  try {
    expect(flat(await outputText(join(app.root, ".output/public/_hamur")))).toContain("color:brand")
  } finally {
    await app.close()
  }
}, 120_000)

const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, ...new Array(12).fill(0)])
const FONTS_CONFIG = `import fonts from "@hamur/fonts";
import css from "@hamur/css";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "react",
  use: [
    fonts({ families: [{ name: "DM Sans", provider: "local" }, { name: "Lora", provider: "local" }], fallbacks: false }),
    css({
      postcss: {
        plugins: [{ postcssPlugin: "family", Once(root) { if (root.nodes.length === 0) root.append("body { font-family: DM Sans, ui-sans-serif, sans-serif }"); } }],
      },
    }),
  ],
  build: { assetsInlineLimit: 0 },
}));
`

test("@hamur/fonts writes the faces of a family named only in PostCSS output and in Sass output", async () => {
  const app = await build({
    prepare: async (root) => {
      await writeFile(join(root, "hamur.config.ts"), FONTS_CONFIG)
      await mkdir(join(root, "app/assets/fonts"), { recursive: true })
      await writeFile(join(root, "app/assets/fonts/DMSans-Regular.woff2"), WOFF2)
      await writeFile(join(root, "app/assets/fonts/Lora-700.woff2"), WOFF2)
      await writeFile(join(root, "app/empty.css"), "")
      await writeFile(join(root, "app/heading.scss"), "$heading: Lora;\nh3 { font-family: $heading, serif; }\n")
      await writeFile(
        join(root, "app/pages/index.tsx"),
        `import "../empty.css";\nimport "../heading.scss";\n\nexport default function Page() {\n  return <main><h3>Fonts</h3></main>;\n}\n`,
      )
    },
  })
  try {
    // Bun's minifier may quote or escape a family name, so quotes and escapes are dropped before matching.
    const css = flat(await outputText(join(app.root, ".output/public/_hamur"))).replace(/["\\]/g, "")
    expect(css).toContain("font-family:DMSans,ui-sans-serif,sans-serif")
    expect(css).toMatch(/@font-face\{font-family:DMSans;src:url\([^)]*DMSans-Regular-[0-9a-z]+\.woff2\)/)
    expect(css).toMatch(/@font-face\{font-family:Lora;src:url\([^)]*Lora-700-[0-9a-z]+\.woff2\)[^}]*font-weight:700/)
  } finally {
    await app.close()
  }
}, 120_000)

test("css-postcss: under hamur dev the page's CSS went through PostCSS", async () => {
  const dev = await devFixture("css-postcss")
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
      (html) => html.includes("<h1>PostCSS</h1>"),
      "the page",
    )
    const css = await dev
      .until(stylesheets, (text) => rule("h1").test(text), "the PostCSS output")
      .catch((error: Error) => {
        throw new Error(
          `${error.message}\n--- what the shell gave\n${seen}\n--- GET /\n${page}\n--- output\n${dev.output()}`,
        )
      })
    expect(css).not.toContain("brand")
  } finally {
    await dev.stop()
  }
}, 120_000)
