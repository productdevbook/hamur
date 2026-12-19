import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkApiDocs, documentedNames, exportNames, headingSpecifiers } from "./check-api-docs.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-api-docs-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const core = `export { defineConfig } from "./config.ts";\nexport type { HamurConfig, RouteRule as Rule } from "./types.ts";\n`

function report(root: string): string[] {
  return checkApiDocs(root).map((v) => v.detail)
}

test("reads named, aliased, type and declared exports", () => {
  const names = exportNames(
    `
    // export const hidden = 1;
    export { a, type B, c as d };
    export type { E, F as G };
    export { default as Link } from "./Link.svelte";
    export const h = 1;
    export async function i() {}
    export class J {}
    export interface K {}
    export type L = string;
    export default function () {}
  `,
    false,
  )
  expect(names).toEqual(["B", "E", "G", "J", "K", "L", "Link", "a", "d", "h", "i"].sort())
})

test("an export star cannot be listed", () => {
  expect(() => exportNames(`export * from "./a.ts";`, false)).toThrow("export *")
})

test("headings list the names they document", () => {
  const names = documentedNames(
    "# `Title`\n\n### `defineConfig`\n\n## `A`, `B`\n\n#### `useHead(input)` and more\n\ntext with `NotHeading`\n",
  )
  expect([...names].sort()).toEqual(["A", "B", "defineConfig", "useHead"])
})

test("every export documented passes", () => {
  const root = tree({
    "packages/hamur/src/index.ts": core,
    "apps/web/content/14-api-reference/hamur.md": "### `defineConfig`\n\n### `HamurConfig`, `Rule`\n",
  })
  expect(report(root).filter((detail) => detail.startsWith("hamur exports"))).toEqual([])
})

test("an undocumented export is named", () => {
  const root = tree({
    "packages/hamur/src/index.ts": core,
    "apps/web/content/14-api-reference/hamur.md": "### `defineConfig`\n",
  })
  const missing = report(root).filter((detail) => detail.startsWith("hamur exports"))
  expect(missing).toHaveLength(2)
  expect(missing.join("\n")).toContain('"HamurConfig"')
  expect(missing.join("\n")).toContain('"Rule"')
})

test("a name in prose or in another page does not count", () => {
  const root = tree({
    "packages/hamur/src/index.ts": core,
    "apps/web/content/14-api-reference/hamur.md": "`defineConfig` is mentioned here.\n### `Rule`, `HamurConfig`\n",
    "apps/web/content/14-api-reference/app.md": "### `defineConfig`\n",
  })
  expect(report(root).join("\n")).toContain('hamur exports "defineConfig"')
})

test("a missing page is reported", () => {
  const root = tree({ "packages/hamur/src/index.ts": core })
  expect(report(root)).toContain("no docs page for hamur")
})

test("adapter exports are unioned and reported per package", () => {
  const root = tree({
    "packages/adapter-react/src/index.ts": `export function useData() {}\nexport function useRouter() {}\n`,
    "packages/adapter-html/src/index.ts": `export function useData() {}\nexport function Link() {}\n`,
    "apps/web/content/14-api-reference/adapters.md": "### `useData`\n\n### `useRouter`\n",
  })
  const missing = checkApiDocs(root).filter((v) => v.detail.startsWith("@hamur/adapter-* exports"))
  expect(missing.map((v) => v.file)).toEqual(["packages/adapter-html/src/index.ts"])
  expect(missing[0]!.detail).toContain('"Link"')
})

test("headings list whole specifiers from level 1 to 4", () => {
  expect(
    [
      ...headingSpecifiers("# `hamur/kit`\n\n### `@hamur/adapter-<library>/adapter`, `useHead`\n\ntext `hamur/app`\n"),
    ].sort(),
  ).toEqual(["@hamur/adapter-<library>/adapter", "hamur/kit", "useHead"])
})

const manifest = (entries: Record<string, string | null>) => JSON.stringify({ name: "hamur", exports: entries })

test("an exports entry with no heading is named, and a documented one passes", () => {
  const root = tree({
    "packages/hamur/package.json": manifest({
      ".": "./src/index.ts",
      "./kit": "./src/kit.ts",
      "./extra": "./src/extra.ts",
      "./package.json": "./package.json",
    }),
    "apps/web/content/14-api-reference/hamur.md": "# `hamur`\n",
    "apps/web/content/14-api-reference/kit.md": "# `hamur/kit`\n",
  })
  const problems = checkApiDocs(root).filter((v) => v.file === "packages/hamur/package.json")
  expect(problems.map((v) => v.detail)).toEqual([
    'exports "./extra" of hamur has no docs page: add "hamur/extra" to entryPoints in scripts/check-api-docs.ts',
  ])
})

test("an adapter's markdown-tree entry has its heading on the contract's page, and its other entries on the adapters' page", () => {
  const root = tree({
    "packages/adapter-react/package.json": JSON.stringify({
      name: "@hamur/adapter-react",
      exports: { "./markdown": "./src/markdown.ts", "./markdown-tree": "./src/markdown-tree.ts" },
    }),
    "apps/web/content/14-api-reference/adapters.md": "### `@hamur/adapter-<library>/markdown`\n",
    "apps/web/content/14-api-reference/adapter.md": "# `hamur/adapter`\n",
  })
  const problems = () => checkApiDocs(root).filter((v) => v.file === "packages/adapter-react/package.json")
  expect(problems().map((v) => v.detail)).toEqual([
    'exports "./markdown-tree" of adapter-react has no heading naming `@hamur/adapter-<library>/markdown-tree` in apps/web/content/14-api-reference/adapter.md',
  ])
})

test("an exports key set to null is not exported and needs no docs page", () => {
  const root = tree({
    "packages/hamur/package.json": manifest({ ".": "./src/index.ts", "./hidden": null }),
    "apps/web/content/14-api-reference/hamur.md": "# `hamur`\n",
  })
  expect(checkApiDocs(root).filter((v) => v.file === "packages/hamur/package.json")).toEqual([])
})

test("an exports entry whose page exists but has no heading for it is named", () => {
  const root = tree({
    "packages/hamur/package.json": manifest({ ".": "./src/index.ts", "./kit": "./src/kit.ts" }),
    "apps/web/content/14-api-reference/hamur.md": "# `hamur`\n",
    "apps/web/content/14-api-reference/kit.md": "prose with `hamur/kit` and no heading\n",
  })
  expect(
    checkApiDocs(root)
      .filter((v) => v.file.endsWith("package.json"))
      .map((v) => v.detail),
  ).toEqual(['exports "./kit" of hamur has no heading naming `hamur/kit` in apps/web/content/14-api-reference/kit.md'])
})

test("adapter exports share one page and are named once, not per package", () => {
  const entries = { ".": "./src/index.ts", "./adapter": "./src/adapter.ts" }
  const root = tree({
    "packages/adapter-react/package.json": JSON.stringify({ name: "@hamur/adapter-react", exports: entries }),
    "packages/adapter-vue/package.json": JSON.stringify({ name: "@hamur/adapter-vue", exports: entries }),
    "apps/web/content/14-api-reference/adapters.md": "# `@hamur/adapter-<library>`\n",
  })
  expect(
    checkApiDocs(root)
      .filter((v) => v.file.endsWith("package.json"))
      .map((v) => v.detail),
  ).toEqual([
    'exports "./adapter" of adapter-react has no heading naming `@hamur/adapter-<library>/adapter` in apps/web/content/14-api-reference/adapters.md',
  ])
})
