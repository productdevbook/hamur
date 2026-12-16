import { describe, expect, test } from "bun:test"
import adapter from "./adapter.ts"
import { appModuleId, hotTransform, htmlPlugin } from "./plugin.ts"
import { hot } from "./runtime/hmr.ts"

const context = (overrides: { dev: boolean; target: "client" | "server"; hmr?: boolean }) => ({
  rootDir: "/app",
  buildDir: "/app/.hamur",
  hmr: overrides.dev,
  ...overrides,
})

describe("adapter transforms", () => {
  test("only the dev client build gets the hot and hydration plugins; a production build gets the DevOnly plugin", () => {
    expect(adapter.plugins).toBeUndefined()
    expect(adapter.transforms?.(context({ dev: true, target: "client" }))?.map(({ name }) => name)).toEqual([
      "hamur-html-client",
      "hamur-html-hydration",
    ])
    expect(adapter.transforms?.(context({ dev: true, target: "server" }))).toEqual([])
    expect(adapter.transforms?.(context({ dev: false, target: "client" }))?.map(({ name }) => name)).toEqual([
      "hamur-html-production-client",
    ])
    expect(adapter.transforms?.(context({ dev: false, target: "server" }))?.map(({ name }) => name)).toEqual([
      "hamur-html-production-server",
    ])
  })

  test("a dev client build with hmr false gets no hot plugin and keeps DevOnly code", () => {
    expect(adapter.transforms?.(context({ dev: true, hmr: false, target: "client" }))?.map(({ name }) => name)).toEqual(
      ["hamur-html-hydration"],
    )
    expect(adapter.transforms?.(context({ dev: true, hmr: true, target: "client" }))).toHaveLength(2)
  })
})

describe("hotTransform", () => {
  test("wraps a named default function and self-accepts", () => {
    const code = hotTransform(
      `export const meta = {};\nexport default function Home(): string {\n  return "x";\n}\n`,
      "app/pages/index.ts",
    )
    expect(code).toContain("function Home(): string")
    expect(code).not.toContain("export default function")
    expect(code).toContain(`__hamurHot("app/pages/index.ts", Home)`)
    expect(code).toContain("export const meta")
    expect(code).toContain("export default __hamurDefault;")
    expect(code).toContain("import.meta.hot.accept")
  })

  test("wraps an anonymous or expression default export", () => {
    expect(hotTransform(`export default (props) => "x";\n`, "app/app.ts")).toContain(
      `const __hamurImpl = (props) => "x";`,
    )
    expect(hotTransform(`export default function (props) {\n  return "x";\n}\n`, "app/app.ts")).toContain(
      "const __hamurImpl = function (props)",
    )
  })

  test("leaves a module without a default export alone", () => {
    const source = `export const meta = {};\n`
    expect(hotTransform(source, "app/pages/x.ts")).toBe(source)
  })
})

describe("htmlPlugin", () => {
  const root = "C:\\Temp\\hamur-app-x"
  const transform = htmlPlugin({
    target: "client",
    dev: true,
    hmr: true,
    rootDir: root,
    buildDir: `${root}\\.hamur`,
  }).transform
  const run = async (id: string) =>
    (await transform("export default function Home() {}\n", { id } as never)) as string | undefined

  test("keys a Windows page by its path from the root, written with /", async () => {
    expect(await run(`${root}\\app\\pages\\blog\\[slug].ts`)).toContain(`__hamurHot("app/pages/blog/[slug].ts", Home)`)
  })

  test("leaves a package, a build file and a file on another drive untransformed", async () => {
    expect(await run(`${root}\\node_modules\\x\\pages\\index.ts`)).toBeUndefined()
    expect(await run(`${root}\\.hamur\\dev\\pages\\index.ts`)).toBeUndefined()
    expect(await run("D:\\a\\hamur\\app\\pages\\index.ts")).toBeUndefined()
  })
})

test("appModuleId writes a Windows app file with / and names no package, build file or file on another drive", () => {
  const root = "C:\\Temp\\hamur-app-x"
  const id = appModuleId(root, `${root}\\.hamur`)
  expect(id(`${root}\\app\\pages\\blog\\[slug].ts`)).toBe("app/pages/blog/[slug].ts")
  expect(id(`${root}\\node_modules\\x\\index.ts`)).toBeUndefined()
  expect(id(`${root}\\.hamur\\dev\\virtual\\x.ts`)).toBeUndefined()
  expect(id("D:\\a\\hamur\\packages\\adapter-html\\src\\index.ts")).toBeUndefined()
})

describe("hot", () => {
  test("keeps one function per module and runs the latest implementation", () => {
    const first = hot("a", () => "one")
    const second = hot("a", () => "two")
    expect(second).toBe(first)
    expect(first({} as never)).toBe("two")
    expect(hot("b", () => "other")).not.toBe(first)
  })
})
