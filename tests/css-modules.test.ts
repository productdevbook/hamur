import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages } from "./utils/app.ts"
import { outputText } from "./utils/vite-compat.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CSS =
  ".box { color: red }\n.my-box { color: tan }\n.wide { composes: box; margin: 0 }\n:global(.plain) .box { color: red }\n"
const PAGE =
  'import styles from "./a.module.css";\nexport default () => "<p>" + [styles.box, styles["my-box"], styles.myBox, styles.wide, Object.keys(styles).join(",")].join("|") + "</p>";\n'
const NAMED =
  'import styles, { myBox } from "./a.module.css";\nexport default () => "<p>" + [myBox, styles["my-box"], Object.keys(styles).join(",")].join("|") + "</p>";\n'

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const hash = (local: string) =>
  new Bun.CryptoHasher("sha256").update(`app/pages/a.module.css:${local}`).digest("hex").slice(0, 8)
const name = (local: string) => `a_${local}_${hash(local)}`
const flat = (text: string) => text.replace(/\s+/g, "")

async function built(page: string, cssModules?: object) {
  const config = { framework: "fake", ...(cssModules ? { build: { cssModules } } : {}) }
  const app = await createApp(
    { "app/pages/a.module.css": CSS, "app/pages/index.ts": page },
    "import { defineConfig } from " +
      DEFINE_CONFIG +
      "\nexport default defineConfig(() => (" +
      JSON.stringify(config) +
      "));",
  )
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const server = await import(join(app.root, ".output/server/index.mjs"))
  const html: string = await (
    await server.default.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  const text = await outputText(join(app.root, ".output/public"))
  return { shown: html.match(/<p>(.*?)<\/p>/)?.[1]?.split("|") ?? [], text, css: flat(text) }
}

test("a CSS module's class map in the server render is the client's: Hamur's names, composes added, :global(…) left as written", async () => {
  const { shown, text, css } = await built(PAGE)
  expect(shown).toEqual([name("box"), name("my-box"), "", `${name("wide")} ${name("box")}`, "box,my-box,wide"])
  expect(css).toContain(`.${name("box")}{color:red}`)
  expect(css).toContain(`.${name("my-box")}{color:tan}`)
  expect(text).toContain(`.plain .${name("box")}`)
  expect(text).toContain(`"${name("wide")} ${name("box")}"`)
  expect(text).not.toContain("composes")
})

test("localsConvention camelCase adds myClass beside my-class and a named import reads it", async () => {
  const { shown } = await built(NAMED, { localsConvention: "camelCase" })
  expect(shown).toEqual([name("my-box"), name("my-box"), "box,my-box,wide,myBox"])
})

test("localsConvention camelCaseOnly drops the dashed key", async () => {
  const { shown } = await built(NAMED, { localsConvention: "camelCaseOnly" })
  expect(shown).toEqual([name("my-box"), "", "box,myBox,wide"])
})

test("generateScopedName is the template of every class name", async () => {
  const { shown, css } = await built(PAGE, { generateScopedName: "x-[local]-[hash]" })
  expect(shown[0]).toBe(`x-box-${hash("box")}`)
  expect(css).toContain(`.x-box-${hash("box")}{color:red}`)
})
