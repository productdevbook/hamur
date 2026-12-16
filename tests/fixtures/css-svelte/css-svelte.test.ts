import { expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "../../utils/app.ts"
import { devFixture, linkFixtureDeps, outputText } from "../../utils/vite-compat.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const flat = (css: string) => css.replace(/\s+/g, "")
const HASH = "(?:\\.svelte-[\\w-]+|:where\\(\\.svelte-[\\w-]+\\))?"
const rule = (selector: string, value: string) => new RegExp(`${selector}${HASH}\\{color:${value};?\\}`)

test("css-svelte: the build holds the nested scss rule and its partial, scoped by Svelte's class hash, in the client CSS and none of it in the server build", async () => {
  const app = await buildFixture("css-svelte", { prepare: (root) => linkFixtureDeps(root, "css-svelte") })
  try {
    expect(await app.html("/")).toContain("Svelte styles")
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    expect(css).toMatch(rule("\\.title", "olive"))
    expect(css).toMatch(rule(`main${HASH}\\.note`, "teal"))
    expect(flat(await outputText(join(app.root, ".output/server")))).not.toContain("olive")
  } finally {
    await app.close()
  }
}, 120_000)

test("css-svelte: a script error after the style block reports the line of the .svelte file as written", async () => {
  const bad = `<style lang="scss">\n  .a {\n    .b { color: red; }\n    .c { color: blue; }\n  }\n</style>\n\n<script lang="ts">\n  import { $fetch } from "hamur/app";\n</script>\n`
  const failure = await buildFixture("css-svelte", {
    prepare: async (root) => {
      await linkFixtureDeps(root, "css-svelte")
      await writeFile(join(root, "app/pages/bad.svelte"), bad)
    },
  }).then(
    () => "",
    (error: Error) => error.message,
  )
  expect(failure).toContain("app/pages/bad.svelte:9:12: The $ prefix is reserved")
  expect(failure).toContain(`  9 |   import { $fetch } from "hamur/app";`)
}, 120_000)

test("css-svelte: without @hamur/css in modules the build names the module to install", async () => {
  const failure = await buildFixture("css-svelte", {
    prepare: async (root) => {
      await linkFixtureDeps(root, "css-svelte")
      await writeFile(
        join(root, "hamur.config.ts"),
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "svelte" }));\n`,
      )
    },
  }).then(
    () => "",
    (error: Error) => error.message,
  )
  expect(failure).toContain(
    `<style lang="scss"> needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts`,
  )
  expect(failure.match(/index\.svelte: <style lang/g)?.length ?? 0).toBeLessThanOrEqual(1)
}, 120_000)

test("css-svelte: under hamur dev the scss block reaches the page and an edit of its partial updates it without a restart", async () => {
  const dev = await devFixture("css-svelte")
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
      (html) => html.includes("Svelte styles"),
      "the page",
    )
    const fail = (error: Error) => {
      throw new Error(
        `${error.message}\n--- what the shell gave\n${seen}\n--- GET /\n${page}\n--- dev output\n${dev.output()}`,
      )
    }
    await dev
      .until(
        stylesheets,
        (text) => rule("\\.title", "olive").test(text) && rule(`main${HASH}\\.note`, "teal").test(text),
        "the compiled CSS",
      )
      .catch(fail)
    const output = dev.output()
    await writeFile(join(dev.root, "app/styles/_partial.scss"), ".title { color: navy }\n")
    await dev
      .until(stylesheets, (text) => rule("\\.title", "navy").test(text), "the edited partial", 15_000)
      .catch(fail)
    expect(dev.output().slice(output.length)).not.toContain("restarting")
  } finally {
    await dev.stop()
  }
}, 120_000)
