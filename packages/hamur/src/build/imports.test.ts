import { expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { importsMatch, importsPlugin, mapImport, type ScopeCache } from "./imports.ts"
import { trackDirectory } from "../../../../tests/utils/processes.ts"

type Callback = (args: { path: string; importer: string; kind: string }) => { path: string } | undefined

function rules(root: string) {
  const found: { filter: RegExp; run: Callback }[] = []
  importsPlugin(root).setup({
    onResolve: (options: { filter: RegExp }, run: Callback) => found.push({ filter: options.filter, run }),
  } as unknown as Bun.PluginBuilder)
  const resolve = (path: string, kind: string, importer = join(root, "app/main.css")) => {
    for (const rule of found) {
      if (!rule.filter.test(path)) continue
      const result = rule.run({ path, importer, kind })
      if (result) return result
    }
    return undefined
  }
  return { found, resolve }
}

function project() {
  const root = realpathSync(trackDirectory(mkdtempSync(join(tmpdir(), "hamur-imports-"))))
  for (const dir of ["app/styles", "app/pages", "shared", "node_modules/pkg", "layer/app", "layer/lib"])
    mkdirSync(join(root, dir), { recursive: true })
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      imports: {
        "#app/*": "./app/*",
        "#shared/*": "./shared/*",
        "#app/styles/*": { bun: "./app/styles/*", default: "./nowhere/*" },
        "#theme": "./app/styles/theme.css",
        "#pkg": "pkg/x.css",
      },
    }),
  )
  writeFileSync(join(root, "layer/package.json"), JSON.stringify({ imports: { "#app/*": "./lib/*" } }))
  writeFileSync(join(root, "node_modules/pkg/x.css"), "a{}")
  writeFileSync(join(root, "app/styles/base.css"), "b{}")
  writeFileSync(join(root, "app/styles/theme.css"), "c{}")
  writeFileSync(join(root, "app/main.css"), "")
  writeFileSync(
    join(root, "app/pages/index.tsx"),
    `export default () => null\n\nimport { Button } from "~/components/Button"\nimport { x } from '@/utils/x'\n`,
  )
  return root
}

test("a specifier maps through the nearest package.json imports: exact key, longest * prefix, the bun condition", () => {
  const root = project()
  const from = join(root, "app/pages/index.tsx")
  expect(mapImport("#app/components/Button.tsx", from)).toBe(join(root, "app/components/Button.tsx"))
  expect(mapImport("#shared/format.ts", from)).toBe(join(root, "shared/format.ts"))
  expect(mapImport("#app/styles/base.css", from)).toBe(join(root, "app/styles/base.css"))
  expect(mapImport("#theme", from)).toBe(join(root, "app/styles/theme.css"))
  expect(mapImport("#pkg", from)).toBe("pkg/x.css")
  expect(mapImport("#nope/x", from)).toBe("#nope/x")
  expect(mapImport("./x.ts", from)).toBe("./x.ts")
  expect(importsMatch("#app/posts/*.md", from)).toEqual({
    path: join(root, "app/posts/*.md"),
    prefix: "#app/",
    base: `${join(root, "app")}/`,
  })
})

test("a layer package's own imports win inside it, so one specifier names each package's own folder", () => {
  const root = project()
  expect(mapImport("#app/util.ts", join(root, "layer/app/page.ts"))).toBe(join(root, "layer/lib/util.ts"))
  expect(mapImport("#app/util.ts", join(root, "app/page.ts"))).toBe(join(root, "app/util.ts"))
})

test("a build's scope cache maps as a fresh read does and keeps the scope of each folder it walked for the rest of that build", () => {
  const root = project()
  const page = join(root, "app/pages/index.tsx")
  const layerPage = join(root, "layer/app/page.ts")
  const cache: ScopeCache = new Map()
  for (const [specifier, from] of [
    ["#app/components/Button.tsx", page],
    ["#app/util.ts", layerPage],
    ["#theme", page],
    ["#nope/x", page],
    ["#app/x.ts", join(root, "app/pages")],
  ])
    expect(mapImport(specifier!, from!, cache)).toBe(mapImport(specifier!, from!))
  expect(cache.get(join(root, "app"))?.dir).toBe(root)
  expect(cache.get(join(root, "layer/app"))?.dir).toBe(join(root, "layer"))
  writeFileSync(join(root, "app/package.json"), JSON.stringify({ imports: { "#app/*": "./other/*" } }))
  expect(mapImport("#app/x.ts", page, cache)).toBe(join(root, "app/x.ts"))
  expect(mapImport("#app/x.ts", page)).toBe(join(root, "app/other/x.ts"))
  expect(mapImport("#app/x.ts", page, new Map())).toBe(join(root, "app/other/x.ts"))
})

test("a build's scope cache answers one specifier once per package scope, so folders with their own imports keep their own answer", () => {
  const root = project()
  const page = join(root, "app/pages/index.tsx")
  const layerPage = join(root, "layer/app/page.ts")
  const cache: ScopeCache = new Map()
  for (let round = 0; round < 2; round++) {
    expect(importsMatch("#app/util.ts", page, cache)).toEqual(importsMatch("#app/util.ts", page))
    expect(importsMatch("#app/util.ts", layerPage, cache)).toEqual(importsMatch("#app/util.ts", layerPage))
    expect(mapImport("#app/util.ts", page, cache)).toBe(join(root, "app/util.ts"))
    expect(mapImport("#app/util.ts", layerPage, cache)).toBe(join(root, "layer/lib/util.ts"))
    expect(importsMatch("#nope/x", page, cache)).toBeUndefined()
    expect(importsMatch("#app/styles/base.css", page, cache)?.prefix).toBe("#app/styles/")
  }
  writeFileSync(join(root, "app/package.json"), JSON.stringify({ imports: { "#app/*": "./other/*" } }))
  expect(mapImport("#app/util.ts", page, cache)).toBe(join(root, "app/util.ts"))
  expect(mapImport("#app/util.ts", page, new Map())).toBe(join(root, "app/other/util.ts"))
})

test("~/ and @/ fail with the file, the line and the import to write, for scripts and CSS alike", () => {
  const root = project()
  const { resolve } = rules(root)
  const page = join(root, "app/pages/index.tsx")
  expect(() => resolve("~/components/Button", "import-statement", page)).toThrow(
    'app/pages/index.tsx:3 imports "~/components/Button"; the ~ alias was removed: write "#app/components/Button" with "#app/*" in package.json imports, or a relative path',
  )
  expect(() => resolve("@/utils/x", "import-statement", page)).toThrow(
    'app/pages/index.tsx:4 imports "@/utils/x"; the @ alias was removed: write "#app/utils/x" with "#app/*" in package.json imports, or a relative path',
  )
  expect(() => resolve("~/styles/base.css", "import-rule")).toThrow(
    'app/main.css imports "~/styles/base.css"; the ~ alias was removed',
  )
})

test("a CSS @import of a #… specifier resolves through imports; a script's is left to Bun", () => {
  const root = project()
  const { resolve } = rules(root)
  expect(resolve("#app/styles/base.css", "import-rule")).toEqual({ path: join(root, "app/styles/base.css") })
  expect(resolve("#theme", "import-rule")).toEqual({ path: join(root, "app/styles/theme.css") })
  expect(resolve("#pkg", "import-rule")).toEqual({ path: join(root, "node_modules/pkg/x.css") })
  expect(resolve("#app/styles/base.css", "import-statement")).toBeUndefined()
  expect(resolve("#nope/x.css", "import-rule")).toBeUndefined()
})

test("a bare script import is left to Bun and no filter matches react-refresh/runtime or a scoped package", () => {
  const { found, resolve } = rules(project())
  expect(resolve("react-refresh/runtime/index.js", "import-statement")).toBeUndefined()
  expect(found.some(({ filter }) => filter.test("react-refresh/runtime/index.js"))).toBe(false)
  expect(found.some(({ filter }) => filter.test("@scope/pkg"))).toBe(false)
  expect(resolve("pkg/x.css", "import-statement")).toBeUndefined()
})

test("a bare CSS @import resolves from the importing file", () => {
  const root = project()
  expect(rules(root).resolve("pkg/x.css", "import-rule")).toEqual({ path: join(root, "node_modules/pkg/x.css") })
})

test("~pkg fails only for @import", () => {
  const { resolve } = rules(project())
  expect(() => resolve("~pkg/x.css", "import-rule")).toThrow('app/main.css: HAMUR_E1387 remove the ~ from "~pkg/x.css"')
  expect(resolve("~pkg/x.css", "import-statement")).toBeUndefined()
})
