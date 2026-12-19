import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkDeps, checkEngines } from "./check-deps.ts"

const roots: string[] = []

function tree(files: Record<string, string | object>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-deps-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, typeof content === "string" ? content : JSON.stringify(content, null, 2))
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const core = { name: "hamur", type: "module" }
const react = {
  name: "@hamur/adapter-react",
  type: "module",
  peerDependencies: { react: "^19.0.0", "react-dom": "^19.0.0", hamur: "workspace:*" },
}

test("a clean tree passes", () => {
  const root = tree({
    "packages/hamur/package.json": core,
    "packages/hamur/src/index.ts": `import { file } from "bun";\nimport "bun:test";\nimport { join } from "node:path";\nimport { x } from "hamur/app";\nimport { y } from "#hamur/shared";\nimport { z } from "./z.ts";\nexport * from "../up.ts";\nconst m = await import("node:fs");\n`,
    "packages/hamur/bin/hamur.ts": `#!/usr/bin/env bun\nimport "../src/index.ts";\n`,
    "packages/adapter-react/package.json": react,
    "packages/adapter-react/src/index.ts": `import { createRoot } from "react-dom/client";\nimport React from "react";\nimport type { Adapter } from "hamur/adapter";\nimport { join } from "node:path";\nimport { core } from "hamur";\n`,
  })
  expect(checkDeps(root)).toEqual([])
})

test("a package may import itself by name", () => {
  const root = tree({
    "packages/i18n/package.json": { name: "@hamur/i18n", type: "module" },
    "packages/i18n/src/types.ts": `export type Own = import("@hamur/i18n").HamurLocale;\nimport "@hamur/icon";\n`,
  })
  expect(checkDeps(root).map(({ detail }) => detail)).toEqual(["@hamur/icon"])
})

test("a package's admin/ may import its peers and devDependencies, and its tests the repository's devDependencies", () => {
  const root = tree({
    "package.json": { name: "repo", devDependencies: { jsdom: "31.0.0" } },
    "packages/cms/package.json": {
      name: "@hamur/cms",
      type: "module",
      devDependencies: { "@hamur/ui-web": "workspace:*" },
      peerDependencies: { "@hamur/db": "workspace:*" },
    },
    "packages/cms/admin/main.ts": `import "@hamur/ui-web/button";\nimport type { Database } from "@hamur/db";\nimport type { X } from "../src/x.ts";\nimport "hamur/server";\n`,
    "packages/cms/admin/form.test.ts": `import { JSDOM } from "jsdom";\nimport { expect } from "bun:test";\n`,
    "packages/cms/admin/list.ts": `import { JSDOM } from "jsdom";\nimport "left-pad";\n`,
  })
  expect(checkDeps(root)).toEqual([
    { file: "packages/cms/admin/list.ts", line: 1, detail: "jsdom" },
    { file: "packages/cms/admin/list.ts", line: 2, detail: "left-pad" },
  ])
})

test("non-empty dependencies fail with the manifest line", () => {
  const root = tree({
    "packages/hamur/package.json": { name: "hamur", type: "module", dependencies: { left: "1.0.0" } },
  })
  const violations = checkDeps(root)
  expect(violations).toHaveLength(1)
  expect(violations[0]).toMatchObject({ file: "packages/hamur/package.json", line: 4 })
})

test("empty dependencies pass", () => {
  const root = tree({ "packages/hamur/package.json": { ...core, dependencies: {} } })
  expect(checkDeps(root)).toEqual([])
})

test("the core importing a bare specifier fails with file:line specifier", () => {
  const root = tree({
    "packages/hamur/package.json": core,
    "packages/hamur/src/a.ts": `import { join } from "node:path";\n\nimport {\n  h,\n} from "preact";\nexport { v } from "@scope/pkg/sub";\n`,
    "packages/hamur/bin/hamur.ts": `const lazy = await import("react");\n`,
  })
  const found = checkDeps(root).map((v) => `${v.file}:${v.line} ${v.detail}`)
  expect(found).toEqual([
    "packages/hamur/src/a.ts:5 preact",
    "packages/hamur/src/a.ts:6 @scope/pkg/sub",
    "packages/hamur/bin/hamur.ts:1 react",
  ])
})

test("the core may not use an adapter peer even if declared", () => {
  const root = tree({
    "packages/hamur/package.json": { ...core, peerDependencies: { react: "^19.0.0" } },
    "packages/hamur/src/a.ts": `import "react";\n`,
  })
  expect(checkDeps(root).map((v) => v.detail)).toEqual(["react"])
})

test("an adapter importing a library outside its peerDependencies fails", () => {
  const root = tree({
    "packages/adapter-react/package.json": react,
    "packages/adapter-react/src/index.ts": `import "react";\nimport "vue";\nimport "@babel/core";\n`,
  })
  const found = checkDeps(root).map((v) => `${v.file}:${v.line} ${v.detail}`)
  expect(found).toEqual([
    "packages/adapter-react/src/index.ts:2 vue",
    "packages/adapter-react/src/index.ts:3 @babel/core",
  ])
})

test("a # specifier passes only when the package's own imports field declares it", () => {
  const root = tree({
    "packages/adapter-react/package.json": {
      ...react,
      imports: { "#renderer": { bun: "./bun.ts", default: "./node.ts" } },
    },
    "packages/adapter-react/src/index.ts": `import { a } from "#renderer";\nimport { b } from "#other";\n`,
  })
  expect(checkDeps(root)).toEqual([{ file: "packages/adapter-react/src/index.ts", line: 2, detail: "#other" }])
})

test("scoped peers match by package name", () => {
  const root = tree({
    "packages/adapter-solid/package.json": {
      name: "@hamur/adapter-solid",
      peerDependencies: { "@babel/core": "^7", hamur: "workspace:*" },
    },
    "packages/adapter-solid/src/index.ts": `import "@babel/core";\nimport "@babel/core/lib/x";\nimport "@babel/types";\n`,
  })
  expect(checkDeps(root).map((v) => v.detail)).toEqual(["@babel/types"])
})

test("imports in comments and non-import strings are ignored", () => {
  const root = tree({
    "packages/hamur/package.json": core,
    "packages/hamur/src/a.ts": `// import "react";\n/* import x from "vue"; */\nconst s = "hello from here";\nconst t = \`from "x"\`;\n`,
  })
  expect(checkDeps(root)).toEqual([])
})

test("graphql in a non-test source file of a package fails, in a test file passes", () => {
  const root = tree({
    "packages/hamur/package.json": core,
    "packages/hamur/src/server/graphql/a.ts": `import { buildSchema } from "graphql";\nimport "graphql/utilities";\n`,
    "packages/hamur/src/server/graphql/a.test.ts": `import { graphql } from "graphql";\nimport { x } from "graphql/language";\n`,
    "packages/adapter-react/package.json": react,
    "packages/adapter-react/src/b.ts": `import "graphql-yoga";\n`,
  })
  expect(checkDeps(root).map((v) => `${v.file}:${v.line} ${v.detail}`)).toEqual([
    "packages/adapter-react/src/b.ts:1 graphql-yoga (test oracle, tests only)",
    "packages/hamur/src/server/graphql/a.ts:1 graphql (test oracle, tests only)",
    "packages/hamur/src/server/graphql/a.ts:2 graphql/utilities (test oracle, tests only)",
  ])
})

test("@cedar-policy/cedar-wasm passes in a core test file and fails in a source file or a package's dependencies", () => {
  const root = tree({
    "packages/hamur/package.json": { ...core, peerDependencies: { "@cedar-policy/cedar-wasm": "4.15.0" } },
    "packages/hamur/src/authz/a.ts": `import { isAuthorized } from "@cedar-policy/cedar-wasm/nodejs";\n`,
    "packages/hamur/src/authz/a.test.ts": `import { validate } from "@cedar-policy/cedar-wasm/nodejs";\n`,
  })
  expect(checkDeps(root).map((v) => `${v.file}:${v.line} ${v.detail}`)).toEqual([
    "packages/hamur/package.json:5 @cedar-policy/cedar-wasm is a test oracle and may not be in peerDependencies",
    "packages/hamur/src/authz/a.ts:1 @cedar-policy/cedar-wasm/nodejs (test oracle, tests only)",
  ])
})

test("graphql or graphql-yoga in a package's dependencies or peerDependencies fails", () => {
  const root = tree({
    "packages/hamur/package.json": { ...core, peerDependencies: { graphql: "^17.0.2" } },
    "packages/adapter-react/package.json": { ...react, dependencies: { "graphql-yoga": "1.0.0" } },
  })
  const found = checkDeps(root).map((v) => `${v.file} ${v.detail}`)
  expect(found).toContain("packages/hamur/package.json graphql is a test oracle and may not be in peerDependencies")
  expect(found).toContain(
    "packages/adapter-react/package.json graphql-yoga is a test oracle and may not be in dependencies",
  )
})

test("wrangler in a package's dependencies or peerDependencies fails", () => {
  const root = tree({
    "packages/hamur/package.json": { ...core, peerDependencies: { wrangler: "^4.0.0" } },
    "packages/adapter-react/package.json": { ...react, dependencies: { wrangler: "4.0.0" } },
  })
  const found = checkDeps(root).map((v) => `${v.file} ${v.detail}`)
  expect(found).toContain("packages/hamur/package.json wrangler is the app's own and may not be in peerDependencies")
  expect(found).toContain(
    "packages/adapter-react/package.json wrangler is the app's own and may not be in dependencies",
  )
})

test("graphql in a fixture package.json fails; in bench and the root it passes", () => {
  const root = tree({
    "tests/fixtures/app/package.json": { name: "app", devDependencies: { graphql: "^17.0.2" } },
    "bench/package.json": { name: "bench", devDependencies: { graphql: "^17.0.2", "graphql-yoga": "5.0.0" } },
    "package.json": { name: "root", devDependencies: { graphql: "^17.0.2" } },
  })
  expect(checkDeps(root).map((v) => `${v.file}:${v.line} ${v.detail}`)).toEqual([
    "tests/fixtures/app/package.json:4 graphql is a test oracle and may not be in a fixture (devDependencies)",
  ])
})

test("a vite, rollup or rolldown import under packages/vite-compat/src fails, also from a test or with the package a peer", () => {
  const root = tree({
    "packages/vite-compat/package.json": {
      name: "@hamur/vite-compat",
      type: "module",
      peerDependencies: { hamur: "workspace:*", vite: "^8.0.0" },
    },
    "packages/vite-compat/src/index.ts": `import type { Plugin } from "vite";\nimport { fromVite } from "./module.ts";\nimport { defineModule } from "hamur/kit";\n`,
    "packages/vite-compat/src/module.test.ts": `import type { RollupError } from "rollup";\nconst r = await import("rolldown/experimental");\n`,
    "packages/adapter-react/package.json": {
      ...react,
      peerDependencies: { ...react.peerDependencies, vite: "^8.0.0" },
    },
    "packages/adapter-react/src/index.ts": `import type { Plugin } from "vite";\n`,
  })
  expect(checkDeps(root).map((v) => `${v.file}:${v.line} ${v.detail}`)).toEqual([
    "packages/vite-compat/src/index.ts:1 vite (@hamur/vite-compat copies Vite's types by hand)",
    "packages/vite-compat/src/module.test.ts:1 rollup (@hamur/vite-compat copies Vite's types by hand)",
    "packages/vite-compat/src/module.test.ts:2 rolldown/experimental (@hamur/vite-compat copies Vite's types by hand)",
  ])
})

test("vite, rollup, rolldown and Vite plugins fail in any package.json but bench and tests/fixtures/vite-compat-*", () => {
  const root = tree({
    "package.json": { name: "root", devDependencies: { typescript: "6.0.0", vite: "8.3.5" } },
    "packages/hamur/package.json": core,
    "packages/adapter-react/package.json": {
      ...react,
      devDependencies: { rollup: "4.0.0", "vite-plugin-svgr": "5.2.0" },
    },
    "apps/playground/react/package.json": {
      name: "p",
      devDependencies: { "@vitejs/plugin-react": "6.1.2", "@unocss/vite": "66.13.0" },
    },
    "examples/a/package.json": {
      name: "a",
      dependencies: { rolldown: "1.0.0", "unplugin-icons": "24.0.0", "@mdx-js/rollup": "3.1.1" },
    },
    "bench/package.json": { name: "bench", devDependencies: { vite: "8.3.5", "@vitejs/plugin-react": "6.1.2" } },
    "tests/fixtures/vite-compat-svgr/package.json": {
      name: "f",
      devDependencies: { vite: "8.3.5", "vite-plugin-svgr": "5.2.0" },
    },
    "tests/fixtures/basic-react/package.json": { name: "g", devDependencies: { "vite-plugin-svgr": "5.2.0" } },
  })
  expect(checkDeps(root).map((v) => `${v.file} ${v.detail.split(" ")[0]} ${v.detail.split(" ").at(-1)}`)).toEqual([
    "package.json vite (devDependencies)",
    "apps/playground/react/package.json @vitejs/plugin-react (devDependencies)",
    "apps/playground/react/package.json @unocss/vite (devDependencies)",
    "examples/a/package.json rolldown (dependencies)",
    "examples/a/package.json unplugin-icons (dependencies)",
    "examples/a/package.json @mdx-js/rollup (dependencies)",
    "packages/adapter-react/package.json rollup (devDependencies)",
    "packages/adapter-react/package.json vite-plugin-svgr (devDependencies)",
    "tests/fixtures/basic-react/package.json vite-plugin-svgr (devDependencies)",
  ])
})

test("pkg-pr-new may only be in the root devDependencies", () => {
  const tool = { "pkg-pr-new": "0.0.95" }
  expect(checkDeps(tree({ "package.json": { devDependencies: tool } }))).toEqual([])
  const root = tree({
    "package.json": { dependencies: tool },
    "bench/package.json": { devDependencies: tool },
    "packages/hamur/package.json": { ...core, peerDependencies: tool },
    "examples/todo/package.json": { optionalDependencies: tool },
  })
  expect(checkDeps(root).map((v) => `${v.file} ${v.detail}`)).toEqual(
    ["package.json", "bench/package.json", "examples/todo/package.json", "packages/hamur/package.json"].map(
      (file) => `${file} pkg-pr-new is a CI tool and may only be in the root devDependencies`,
    ),
  )
})

test("every package names the Bun minimum in engines", () => {
  const root = tree({
    "packages/a/package.json": { name: "a", engines: { bun: ">=1.5.0" } },
    "packages/b/package.json": { name: "b" },
    "packages/c/package.json": { name: "c", engines: { bun: ">=1.3.0" } },
  })
  expect(checkEngines(root).map((v) => `${v.file} ${v.detail}`)).toEqual([
    'packages/b/package.json engines.bun must be ">=1.5.0" (MIN_BUN), not undefined',
    'packages/c/package.json engines.bun must be ">=1.5.0" (MIN_BUN), not ">=1.3.0"',
  ])
})
