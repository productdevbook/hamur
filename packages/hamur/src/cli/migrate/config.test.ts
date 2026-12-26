import { afterAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { posix } from "../../../../../tests/utils/paths.ts"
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
  plan.changes.find((change) => posix(change.file).endsWith(file))?.after

describe("planConfigs", () => {
  test("a list with code after its bracket is left to do by hand", async () => {
    const root = await tree({
      "hamur.config.ts":
        'export default defineConfig({ modules: ["@hamur/seo"].concat(extra), extends: ["./a"].filter(Boolean) })\n',
    })
    const plan = await planConfigs(root)
    expect(plan.rows.map((row) => row.reason)).toEqual([
      "extends is not an array literal; rewrite it by hand",
      "modules is not an array literal; rewrite it by hand",
    ])
    expect(after(plan, "/hamur.config.ts")).toContain('modules: ["@hamur/seo"].concat(extra)')
    expect(after(plan, "/hamur.config.ts")).toContain('extends: ["./a"].filter(Boolean)')
  })

  test("a block whose names the config function does not take stays with a row", async () => {
    const root = await tree({
      "hamur.config.ts":
        'export default defineConfig(({ dev }) => ({ $production: { preset: "node" }, $env: { staging: { ssr: false } } }))\n',
    })
    const plan = await planConfigs(root)
    expect(plan.rows.map((row) => row.reason)).toEqual([
      "the config function does not take test; move $production by hand",
      "the config function does not take mode; move $env by hand",
    ])
  })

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
        "export default defineConfig(({ mode, dev, test }) => ({",
        '  framework: "react",',
        "  use: [",
        "    base(),",
        "    theme(),",
        "    sitemap({ robots: false }),",
        '    i18n({ strategy: "prefix", fallback: false }),',
        "    image(),",
        "  ],",
        '  ...(!dev && !test ? { preset: "node" } : {}),',
        '  ...(mode === "staging" ? { app: { baseURL: "/s/" } } : {}),',
        "}))",
        "",
      ].join("\n"),
    )
  })

  test("a layer's object becomes defineConfig of a function, and a layer folder with no config gets one", async () => {
    const root = await tree({
      "hamur.config.ts": 'export default defineConfig({ extends: ["./layers/base", "./layers/theme"] })\n',
      "layers/base/hamur.config.ts": 'export default { app: { head: { title: "x" } } }\n',
      "layers/theme/app/pages/index.ts": "export default () => 'x'\n",
    })
    const plan = await planConfigs(root)
    expect(after(plan, "/layers/base/hamur.config.ts")).toBe(
      'import { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({ app: { head: { title: "x" } } }))\n',
    )
    const created = plan.changes.find((change) => change.file.endsWith("/layers/theme/hamur.config.ts"))
    expect(created?.before).toBeUndefined()
    expect(created?.after).toBe('import { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({}))\n')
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
      "b/hamur.config.ts:1 hamur.config.ts has no export default defineConfig(() => ({ … })); rewrite it by hand",
      "c/hamur.config.ts:1 the config has use already; move modules and extends into it by hand",
    ])
    expect(after(plan, "/b/hamur.config.ts")).toBeUndefined()
    expect(after(plan, "/c/hamur.config.ts")).toBeUndefined()
  })

  test("the kind blocks keep their old rule and an $env block is written after them; a key a block replaces as a whole is a row", async () => {
    const root = await tree({
      "hamur.config.ts": [
        "export default defineConfig({",
        '  site: { url: "https://x.example" },',
        '  $env: { production: { site: { name: "P" } } },',
        '  $production: { site: { name: "Q" }, preset: "node" },',
        '  $test: { preset: "bun" },',
        "})",
        "",
      ].join("\n"),
    })
    const plan = await planConfigs(root)
    expect(plan.rows.map((row) => `${row.file}:${row.line} ${row.reason}`)).toEqual([
      "hamur.config.ts:4 site is set by a block and outside it; the block's value replaces it as a whole; merge its nested keys by hand",
      "hamur.config.ts:3 site is set by a block and outside it; the block's value replaces it as a whole; merge its nested keys by hand",
    ])
    expect(after(plan, "/hamur.config.ts")).toBe(
      [
        "export default defineConfig(({ mode, dev, test }) => ({",
        '  site: { url: "https://x.example" },',
        '  ...(!dev && !test ? { site: { name: "Q" }, preset: "node" } : {}),',
        '  ...(test ? { preset: "bun" } : {}),',
        '  ...(mode === "production" ? { site: { name: "P" } } : {}),',
        "}))",
        "",
      ].join("\n"),
    )
  })

  test("a block's module option that replaces an object of the module's own options is a row", async () => {
    const root = await tree({
      "hamur.config.ts": [
        'import i18n from "@hamur/i18n"',
        "",
        "export default defineConfig({",
        "  modules: [i18n],",
        '  i18n: { detect: { cookie: true }, strategy: "prefix" },',
        '  $production: { i18n: { detect: { header: true }, strategy: "no_prefix" } },',
        "})",
        "",
      ].join("\n"),
    })
    const plan = await planConfigs(root)
    expect(plan.rows.map((row) => `${row.file}:${row.line} ${row.reason}`)).toEqual([
      "hamur.config.ts:6 i18n.detect is set by a block and outside it; the block's value replaces it as a whole; merge its nested keys by hand",
    ])
    expect(after(plan, "/hamur.config.ts")).toContain(
      'i18n({ detect: { cookie: true }, strategy: "prefix", ...(!dev && !test ? { detect: { header: true }, strategy: "no_prefix" } : {}) })',
    )
  })

  test("a block that sets every key of the object it replaces is no row", async () => {
    const root = await tree({
      "hamur.config.ts": [
        "export default defineConfig({",
        '  build: { assetsInclude: ["glb"], cssModules: { scope: "global" } },',
        '  $env: { edge: { build: { assetsInclude: [], cssModules: { scope: "local" }, inlineStyles: 0 } } },',
        "})",
        "",
      ].join("\n"),
    })
    const plan = await planConfigs(root)
    expect(plan.rows).toEqual([])
  })

  test("moved options take the config's indentation, and a template literal's lines stay as written", async () => {
    const root = await tree({
      "hamur.config.ts": [
        'import seo from "@hamur/seo"',
        'import i18n from "@hamur/i18n"',
        "",
        "export default defineConfig({",
        "\tmodules: [seo, i18n],",
        "\tseo: {",
        "\t\trobots: false,",
        "\t},",
        "\ti18n: {",
        "\t\tprefix: `a",
        "\tb`,",
        "\t},",
        "})",
        "",
      ].join("\n"),
    })
    const plan = await planConfigs(root)
    expect(after(plan, "/hamur.config.ts")).toBe(
      [
        'import seo from "@hamur/seo"',
        'import i18n from "@hamur/i18n"',
        "",
        "export default defineConfig(() => ({",
        "\tuse: [",
        "\t\tseo({",
        "\t\t\trobots: false,",
        "\t\t}),",
        "\t\ti18n({",
        "\t\tprefix: `a",
        "\tb`,",
        "\t}),",
        "\t],",
        "}))",
        "",
      ].join("\n"),
    )
  })

  test("a layer that is not rewritten to defineConfig, in the tree or outside it, is a row and is not called", async () => {
    const root = await tree({
      "app/hamur.config.ts":
        'export default defineConfig({ extends: ["./layers/base", "../shared", "./layers/ok"] })\n',
      "app/layers/base/hamur.config.ts": "const config = { routeRules: {} }\nexport default config\n",
      "app/layers/ok/hamur.config.ts": "export default { app: {} }\n",
      "shared/hamur.config.ts": "export default { app: {} }\n",
    })
    const plan = await planConfigs(join(root, "app"))
    expect(plan.rows.map((row) => `${row.file}:${row.line} ${row.reason}`)).toEqual([
      'hamur.config.ts:1 the layer "./layers/base" is not rewritten to defineConfig; import it and add it to use by hand',
      'hamur.config.ts:1 the layer "../shared" is in ../shared/hamur.config.ts, which the rewrite does not walk, and it does not export defineConfig; import it and add it to use by hand',
      "layers/base/hamur.config.ts:2 hamur.config.ts has no export default defineConfig(() => ({ … })); rewrite it by hand",
    ])
    expect(after(plan, "/app/hamur.config.ts")).toBe(
      'import ok from "./layers/ok/hamur.config.ts"\n\nexport default defineConfig(() => ({ use: [ok()] }))\n',
    )
  })

  test("an object, plain or in defineConfig, becomes defineConfig of a function with its text kept", async () => {
    const root = await tree({
      "a/hamur.config.ts":
        'import { defineConfig } from "hamur"\n\nexport default defineConfig({\n  // the site\n  site: { url: "x" },\n})\n',
      "b/hamur.config.ts": 'import seo from "@hamur/seo"\n\nexport default { framework: "html", use: [seo()] }\n',
    })
    const plan = await planConfigs(root)
    expect(plan.rows).toEqual([])
    expect(after(plan, "/a/hamur.config.ts")).toBe(
      'import { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({\n  // the site\n  site: { url: "x" },\n}))\n',
    )
    expect(after(plan, "/b/hamur.config.ts")).toBe(
      'import seo from "@hamur/seo"\nimport { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({ framework: "html", use: [seo()] }))\n',
    )
  })

  test("a config in the function form is left alone, and node_modules is not walked", async () => {
    const config = 'import { defineConfig } from "hamur"\nexport default defineConfig(() => ({ use: [] }))\n'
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
    expect(await readFile(join(root, "layers/x/hamur.config.ts"), "utf8")).toContain("defineConfig(() => ({}))")
  })
})
