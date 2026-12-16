import { afterAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { planConfigs, writeConfigs } from "./config.ts"

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function tree(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-migrate-config-"))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, name)), { recursive: true })
    await writeFile(join(root, name), text)
  }
  return root
}

const after = (plan: Awaited<ReturnType<typeof planConfigs>>, file: string) =>
  plan.changes.find((change) => change.file.endsWith(file))?.after

describe("planConfigs", () => {
  test("modules, their options keys, extends and blocks become one use list and a config function", async () => {
    const root = await tree({
      "hamur.config.ts": [
        'import sitemap from "@hamur/seo";',
        'import i18n from "@hamur/i18n";',
        "",
        "export default defineConfig({",
        '  framework: "react",',
        '  extends: ["./layers/base", "./layers/theme"],',
        '  modules: [sitemap, [i18n, { strategy: "prefix" }], "@hamur/image"],',
        "  i18n: { fallback: false },",
        "  seo: { robots: false },",
        '  $production: { preset: "node" },',
        '  $env: { staging: { app: { baseURL: "/s/" } } },',
        "})",
        "",
      ].join("\n"),
      "layers/base/hamur.config.ts": 'export default { app: { head: { title: "x" } } }\n',
      "layers/theme/app/pages/index.ts": "export default () => 'x'\n",
    })
    const plan = await planConfigs(root)
    expect(plan.rows).toEqual([])
    expect(plan.files).toBe(2)
    expect(after(plan, "/hamur.config.ts")).toBe(
      [
        'import sitemap from "@hamur/seo";',
        'import i18n from "@hamur/i18n";',
        'import base from "./layers/base/hamur.config.ts";',
        'import theme from "./layers/theme/hamur.config.ts";',
        'import image from "@hamur/image";',
        "",
        "export default defineConfig(({ mode }) => ({",
        '  framework: "react",',
        "  use: [",
        "    base(),",
        "    theme(),",
        "    sitemap({ robots: false }),",
        '    i18n({ strategy: "prefix", fallback: false }),',
        "    image(),",
        "  ],",
        '  ...(mode === "production" ? { preset: "node" } : {}),',
        '  ...(mode === "staging" ? { app: { baseURL: "/s/" } } : {}),',
        "}))",
        "",
      ].join("\n"),
    )
  })

  test("a layer's plain object becomes defineConfig, and a layer folder with no config gets one", async () => {
    const root = await tree({
      "hamur.config.ts": 'export default defineConfig({ extends: ["./layers/base", "./layers/theme"] })\n',
      "layers/base/hamur.config.ts": 'export default { app: { head: { title: "x" } } }\n',
      "layers/theme/app/pages/index.ts": "export default () => 'x'\n",
    })
    const plan = await planConfigs(root)
    expect(after(plan, "/layers/base/hamur.config.ts")).toBe(
      'import { defineConfig } from "hamur"\n\nexport default defineConfig({ app: { head: { title: "x" } } })\n',
    )
    const created = plan.changes.find((change) => change.file.endsWith("/layers/theme/hamur.config.ts"))
    expect(created?.before).toBeUndefined()
    expect(created?.after).toBe('import { defineConfig } from "hamur"\n\nexport default defineConfig({})\n')
  })

  test("a form it cannot rewrite is a row with its file and line, and the file stays as it is", async () => {
    const root = await tree({
      "a/hamur.config.ts":
        'import seo from "@hamur/seo"\n\nexport default defineConfig({ modules: [...shared, seo] })\n',
      "b/hamur.config.ts": 'export default makeConfig({ modules: ["@hamur/seo"] })\n',
      "c/hamur.config.ts": 'export default defineConfig({ use: [], modules: ["@hamur/seo"] })\n',
    })
    const plan = await planConfigs(root)
    expect(plan.rows.map((row) => `${row.file}:${row.line} ${row.reason}`)).toEqual([
      "a/hamur.config.ts:3 a spread in modules; its entries are not called",
      "b/hamur.config.ts:1 hamur.config.ts has no export default defineConfig({ … }); rewrite it by hand",
      "c/hamur.config.ts:1 the config has use already; move modules and extends into it by hand",
    ])
    expect(after(plan, "/b/hamur.config.ts")).toBeUndefined()
    expect(after(plan, "/c/hamur.config.ts")).toBeUndefined()
  })

  test("a config in the new form is left alone, and node_modules is not walked", async () => {
    const config = 'import { defineConfig } from "hamur"\nexport default defineConfig({ use: [] })\n'
    const root = await tree({
      "hamur.config.ts": config,
      "node_modules/pkg/hamur.config.ts": "export default { modules: [] }\n",
    })
    const plan = await planConfigs(root)
    expect(plan).toEqual({ files: 1, changes: [], rows: [] })
  })
})

describe("writeConfigs", () => {
  test("writes the changes and creates the layer config, and leaves a file that changed since it was read", async () => {
    const root = await tree({
      "hamur.config.ts": 'export default defineConfig({ extends: ["./layers/x"] })\n',
      "layers/x/app/pages/index.ts": "export default () => 'x'\n",
    })
    const plan = await planConfigs(root)
    await writeFile(join(root, "hamur.config.ts"), "// edited\n")
    const stale = await writeConfigs(plan)
    expect(stale).toEqual([join(root, "hamur.config.ts")])
    expect(await readFile(join(root, "hamur.config.ts"), "utf8")).toBe("// edited\n")
    expect(await readFile(join(root, "layers/x/hamur.config.ts"), "utf8")).toContain("defineConfig({})")
  })
})
