import { afterAll, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages } from "./utils/app.ts"
import { LOST } from "./utils/css-cases.ts"
import { devFixture, outputText } from "./utils/vite-compat.ts"

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const css = (name: string) => `.d{--${name}-one:1}.x{color:red}.d{--${name}-two:1}`
const PROPERTY = /--(?=[a-z]:\d)/g
/** Each stylesheet of `LOST` with custom properties no other has. */
const cases = (kind: string) =>
  LOST.map(([, text], index) => text.replace(PROPERTY, `--${kind}${index}-`)).filter((text) =>
    text.includes(`--${kind}`),
  )
const names = (kind: string) => cases(kind).flatMap((text) => text.match(/--\w+-[a-z](?=:)/g)!)

test("hamur build keeps the custom properties of a selector written twice, in a stylesheet, a CSS module and ?inline", async () => {
  const files = (kind: string, suffix: string) =>
    Object.fromEntries(cases(kind).map((text, index) => [`app/pages/${kind}${index}${suffix}`, text]))
  const imports = cases("page").map(
    (_, index) =>
      `import "./page${index}.css";\nimport part${index} from "./part${index}.module.css";\nimport text${index} from "./text${index}.css?inline";\n`,
  )
  const used = imports.flatMap((_, index) => [`part${index}.d`, `text${index}`])
  const app = await createApp({
    ...files("page", ".css"),
    ...files("part", ".module.css"),
    ...files("text", ".css"),
    "app/pages/index.ts": `${imports.join("")}export default () => [${used.join(", ")}].join("");\n`,
  })
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const text = await outputText(join(app.root, ".output/public"))
  for (const name of [...names("page"), ...names("part"), ...names("text")]) expect(text).toContain(name)
}, 60_000)

test("hamur dev keeps them, and :dir(), in a stylesheet PostCSS wrote", async () => {
  const dev = await devFixture("css-postcss", "Local:", async (root) => {
    await writeFile(join(root, "app/kept.css"), `${css("dev")}.side:dir(rtl){top:0}`)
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
  expect(text.replace(/\s/g, "")).toContain(".side:dir(rtl){top:0")
}, 90_000)
