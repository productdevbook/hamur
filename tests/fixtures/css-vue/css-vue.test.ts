import { expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "../../utils/app.ts"
import { devFixture, linkFixtureDeps, outputText } from "../../utils/vite-compat.ts"

test("css-vue: the build holds the scoped scss block with its partial and the <style src> sheet in the client CSS, and none of it in the server build", async () => {
  const app = await buildFixture("css-vue", { prepare: (root) => linkFixtureDeps(root, "css-vue") })
  try {
    expect(await app.html("/")).toContain("Vue styles")
    const css = flat(await outputText(join(app.root, ".output/public/_hamur")))
    expect(css).toMatch(rule("\\.title", "olive"))
    expect(css).toMatch(rule("\\.note", "teal"))
    expect(flat(await outputText(join(app.root, ".output/server")))).not.toContain("olive")
  } finally {
    await app.close()
  }
}, 120_000)

const flat = (css: string) => css.replace(/\s+/g, "")
const rule = (selector: string, value: string) => new RegExp(`${selector}(?:\\[data-v-\\w+\\])?\\{color:${value};?\\}`)

test("css-vue: under hamur dev a scoped scss block and a <style src> reach the page, and an edit of the partial or of the src file updates it without a restart", async () => {
  const dev = await devFixture("css-vue")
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
      (html) => html.includes("Vue styles"),
      "the page",
    )
    const fail = (error: Error) => {
      throw new Error(`${error.message}\n--- what the shell gave\n${seen}\n--- GET /\n${page}`)
    }
    await dev
      .until(
        stylesheets,
        (text) => rule("\\.title", "olive").test(text) && rule("\\.note", "teal").test(text),
        "the compiled CSS",
      )
      .catch(fail)
    const output = dev.output()
    await writeFile(join(dev.root, "app/styles/_partial.scss"), ".title { color: navy }\n")
    await dev
      .until(stylesheets, (text) => rule("\\.title", "navy").test(text), "the edited partial", 15_000)
      .catch(fail)
    await writeFile(join(dev.root, "app/styles/sheet.css"), ".note { color: maroon }\n")
    await dev
      .until(stylesheets, (text) => rule("\\.note", "maroon").test(text), "the edited src file", 15_000)
      .catch(fail)
    expect(dev.output().slice(output.length)).not.toContain("restarting")
  } finally {
    await dev.stop()
  }
}, 120_000)
