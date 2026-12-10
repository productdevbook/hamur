import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages } from "./utils/app.ts"
import { outputText } from "./utils/vite-compat.ts"

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const css = (name: string) =>
  `.${name}:dir(rtl){top:0}.${name}:is(.a,.b):dir(ltr){top:1px}.${name}:where(:dir(rtl)){top:2px}.${name}:not(:dir(ltr)){top:3px}.${name}{&:dir(rtl){left:4px}}`

const written = (name: string) => [
  `.${name}:dir(rtl)`,
  `.${name}:is(.a,.b):dir(ltr)`,
  `.${name}:where(:dir(rtl))`,
  `.${name}:not(:dir(ltr))`,
  `.${name}:dir(rtl){left:4px}`,
]

test("hamur build keeps :dir() as written in a stylesheet, a CSS module and ?inline", async () => {
  const app = await createApp({
    "app/pages/page.css": css("page"),
    "app/pages/part.module.css": css("part"),
    "app/pages/text.css": css("text"),
    "app/pages/index.ts": `import "./page.css";\nimport part from "./part.module.css";\nimport text from "./text.css?inline";\nexport default () => part.part + text;\n`,
  })
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const text = await outputText(join(app.root, ".output/public"))
  expect(text).not.toContain(":lang(")
  expect(text).not.toContain(":dirx-")
  for (const name of ["page", "text"]) {
    expect(text).toContain(`.${name}:dir(rtl){top:0}`)
    for (const selector of written(name)) expect(text).toContain(selector)
  }
  expect(text).toMatch(/\.[\w-]*part[\w-]*:dir\(rtl\)\{top:0\}/)
}, 60_000)
