import { afterAll, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { atLeast } from "../packages/hamur/src/shared/runtimes.ts"
import { createApp, linkPackages } from "./utils/app.ts"
import { devFixture, outputText } from "./utils/vite-compat.ts"

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

/** Nesting, `oklch()` and a media query range: Chrome 80, Firefox 78 and Safari 14 read none of them. */
const css = (name: string) =>
  `.${name}{color:oklch(70% 0.1 200);.in{top:0}}@media (width >= 600px){.${name}-wide{top:0}}`

function expectOlder(text: string, name: string): void {
  const flat = text.replace(/\s/g, "")
  expect(flat).toMatch(new RegExp(`\\.${name}\\{color:#[0-9a-f]{3,6}`))
  expect(flat).toContain(`.${name}.in{top:0`)
  expect(flat).toMatch(new RegExp(`@media\\(min-width:600px\\)\\{\\.${name}-wide`))
}

test("hamur build writes a stylesheet and ?inline for the browsers of CSS_TARGET, whatever Bun's default is", async () => {
  const app = await createApp({
    "app/pages/page.css":
      css("page") + ".scheme{color:#333}@supports (color:light-dark(red,red)){.scheme{color:light-dark(#333,#eee)}}",
    "app/pages/text.css": css("text"),
    "app/pages/index.ts": `import "./page.css";\nimport text from "./text.css?inline";\nexport default () => text;\n`,
  })
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const text = await outputText(join(app.root, ".output/public"))
  for (const name of ["page", "text"]) expectOlder(text, name)
  expect(text).toContain(".scheme{color:#333}")
  expect(text).toMatch(/@supports ?\(color: ?light-dark\(/)
  // Bun 1.5 leaves `light-dark()` as written for every target.
  expect(text.includes(".scheme{color:light-dark(#333,#eee)}")).toBe(atLeast(Bun.version, "1.5.0"))
}, 60_000)

test("hamur dev writes a stylesheet for the same browsers", async () => {
  const dev = await devFixture("css-postcss", "Local:", async (root) => {
    await writeFile(join(root, "app/older.css"), css("older"))
    await writeFile(
      join(root, "app/pages/older.tsx"),
      `import "../older.css";\n\nexport default function Older() {\n  return <main>older</main>;\n}\n`,
    )
  })
  cleanups.push(dev.stop)
  const shell = `${dev.base}/_hamur/shell`
  const text = await dev.until(
    async () => {
      const links = [...(await (await fetch(shell)).text()).matchAll(/<link[^>]+href="([^"]+\.css)"/g)]
      return (await Promise.all(links.map(async ([, href]) => (await fetch(new URL(href!, shell))).text()))).join("\n")
    },
    (sheets) => sheets.includes(".older-wide"),
    "the stylesheet",
  )
  expectOlder(text, "older")
}, 90_000)
