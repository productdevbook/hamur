import { afterAll, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages } from "./utils/app.ts"
import { devFixture, outputText } from "./utils/vite-compat.ts"

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const css = (name: string) => `.d{--${name}-one:1}.x{color:red}.d{--${name}-two:1}`
const names = (name: string) => [`--${name}-one`, `--${name}-two`]

test("hamur build keeps the custom properties of a selector written twice, in a stylesheet, a CSS module and ?inline", async () => {
  const app = await createApp({
    "app/pages/page.css": css("page"),
    "app/pages/part.module.css": css("part"),
    "app/pages/text.css": css("text"),
    "app/pages/index.ts": `import "./page.css";\nimport part from "./part.module.css";\nimport text from "./text.css?inline";\nexport default () => part.d + text;\n`,
  })
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const text = await outputText(join(app.root, ".output/public"))
  for (const name of [...names("page"), ...names("part"), ...names("text")]) expect(text).toContain(name)
}, 60_000)

test("hamur dev keeps them in a stylesheet PostCSS wrote", async () => {
  const dev = await devFixture("css-postcss", "Local:", async (root) => {
    await writeFile(join(root, "app/kept.css"), css("dev"))
    await writeFile(
      join(root, "app/pages/kept.tsx"),
      `import "../kept.css";\n\nexport default function Kept() {\n  return <main>kept</main>;\n}\n`,
    )
  })
  cleanups.push(dev.stop)
  const shell = `${dev.base}/_hamur/shell`
  const text = await dev.until(
    async () => {
      const links = [...(await (await fetch(shell)).text()).matchAll(/<link[^>]+href="([^"]+\.css)"/g)]
      return (await Promise.all(links.map(async ([, href]) => (await fetch(new URL(href!, shell))).text()))).join("\n")
    },
    (sheets) => sheets.includes("--dev-two"),
    "the stylesheet",
  )
  expect(text).toContain("--dev-one")
}, 90_000)
