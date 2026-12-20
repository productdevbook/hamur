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
  `.${name}:dir(rtl){top:0}.${name}:is(.a,.b):dir(ltr){top:1px}.${name}:where(:dir(rtl)){top:2px}.${name}:not(:dir(ltr)){top:3px}.${name}{&:dir(rtl){left:4px}}` +
  `.${name}-l{inset-inline-start:1px;inset-inline-end:2px;border-start-start-radius:3px;transition:opacity 1s,inset-inline-start 1s}` +
  `.${name}-f{font-family:Inter,system-ui,sans-serif}`

const written = (name: string) => [
  `.${name}:dir(rtl){top:0}`,
  `.${name}:is(.a,.b):dir(ltr)`,
  `.${name}:where(:dir(rtl))`,
  `.${name}:not(:dir(ltr))`,
  `.${name}:dir(rtl){left:4px}`,
  `.${name}-l{inset-inline-start:1px;inset-inline-end:2px;border-start-start-radius:3px;transition:opacity 1s,inset-inline-start 1s}`,
  `.${name}-f{font-family:Inter,system-ui,sans-serif}`,
]

test("hamur build keeps :dir(), logical properties and system-ui as written in a stylesheet, a CSS module and ?inline", async () => {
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
  expect(text).not.toMatch(/-hamur-(?:inset|border|system)/)
  for (const name of ["page", "text"]) for (const selector of written(name)) expect(text).toContain(selector)
  expect(text).toMatch(/\.[\w-]*part[\w-]*:dir\(rtl\)\{top:0\}/)
  expect(text).toMatch(/-l\{inset-inline-start:1px;inset-inline-end:2px;border-start-start-radius:3px/)
  expect(text).toMatch(/-f\{font-family:Inter,system-ui,sans-serif\}/)
}, 60_000)
