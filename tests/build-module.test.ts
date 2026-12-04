import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { buildModule } from "../packages/hamur/src/build/library.ts"
import { run } from "../packages/hamur/src/cli/index.ts"
import { buildFixture } from "./utils/app.ts"

const roots: string[] = []

async function project(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-build-module-"))
  roots.push(root)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return root
}

afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

const MODULE =
  'import { defineModule } from "hamur/kit";\n\nexport default defineModule({ meta: { name: "plain" } });\n'
const manifest = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({ name: "plain-module", type: "module", ...extra })

test("the module of kit-react built as a package and installed in an app gives the routes of the inline module", async () => {
  const root = await project({
    "package.json": manifest({ name: "hello-module", exports: { ".": "./dist/module.mjs" } }),
  })
  await cp(join(import.meta.dir, "fixtures/kit-react/modules/hello"), join(root, "src"), { recursive: true })
  await buildModule(root, () => {})
  expect(await Bun.file(join(root, "dist/module.json")).exists()).toBe(false)
  expect(await Bun.file(join(root, "dist/runtime/page.js")).exists()).toBe(true)
  expect(await readFile(join(root, "dist/module.mjs"), "utf8")).toContain("./runtime/page.js")

  const inline = await buildFixture("kit-react")
  const packaged = await buildFixture("kit-react", {
    prepare: async (app) => {
      await cp(root, join(app, "node_modules/hello-module"), {
        recursive: true,
        filter: (source) => !source.startsWith(join(root, "src")),
      })
      const config = await readFile(join(app, "hamur.config.ts"), "utf8")
      await writeFile(join(app, "hamur.config.ts"), config.replace("./modules/hello/module.ts", "hello-module"))
    },
  })
  try {
    expect(await packaged.html("/from-module")).toContain(
      '<main class="module-layout"><h1>Hello from the module</h1></main>',
    )
    expect(await packaged.json("/api/module")).toEqual(await inline.json("/api/module"))
    expect(await packaged.json("/api/secret")).toEqual(await inline.json("/api/secret"))
    expect(await (await packaged.fetch("/api/module", { method: "POST" })).json()).toEqual(
      await (await inline.fetch("/api/module", { method: "POST" })).json(),
    )
    expect((await packaged.fetch("/api/module")).headers.get("x-module-plugin")).toBe("1")
  } finally {
    await inline.close()
    await packaged.close()
  }
}, 180_000)

test("a module without a default export fails with the exact message", async () => {
  const root = await project({ "package.json": manifest(), "src/module.ts": "export const x = 1;\n" })
  await expect(buildModule(root, () => {})).rejects.toThrow("src/module.ts must default-export defineModule({ … })")
  const missing = await project({ "package.json": manifest() })
  const lines: string[] = []
  const code = await run(["build-module", missing], {
    out: (line) => lines.push(line),
    err: (line) => lines.push(line),
  })
  expect(code).toBe(1)
  expect(lines).toContain("error: src/module.ts must default-export defineModule({ … })")
})

test("without typescript the build warns once that dist/ has no .d.ts", async () => {
  const root = await project({ "package.json": manifest(), "src/module.ts": MODULE })
  const lines: string[] = []
  await buildModule(root, (line) => lines.push(line))
  expect(lines.filter((line) => line.includes("typescript is not installed; dist/ has no .d.ts"))).toHaveLength(1)
  expect(await Bun.file(join(root, "dist/module.mjs")).exists()).toBe(true)
  expect(await Bun.file(join(root, "dist/module.d.ts")).exists()).toBe(false)
})

test("dependencies in package.json give the D3 warning", async () => {
  const root = await project({
    "package.json": manifest({ dependencies: { "left-pad": "1.3.0" } }),
    "src/module.ts": MODULE,
  })
  const lines: string[] = []
  await buildModule(root, (line) => lines.push(line))
  expect(lines).toContain("warning: plain-module has dependencies; first-party modules keep it empty")
  const clean = await project({ "package.json": manifest({ dependencies: {} }), "src/module.ts": MODULE })
  const quiet: string[] = []
  await buildModule(clean, (line) => quiet.push(line))
  expect(quiet.some((line) => line.includes("has dependencies"))).toBe(false)
})

test("runtime files are transpiled one to one with their imports pointing at the output", async () => {
  const root = await project({
    "package.json": manifest(),
    "src/module.ts": MODULE,
    "src/runtime/a.ts": 'import { b } from "./b.ts";\nimport { c } from "./c";\nexport const a: string = b + c;\n',
    "src/runtime/b.ts": 'export const b: string = "b";\n',
    "src/runtime/c.ts": 'export const c: string = "c";\n',
    "src/runtime/Card.vue":
      '<script setup lang="ts">\nimport { b } from "./b.ts";\n</script>\n<template><p>{{ b }}</p></template>\n',
    "src/runtime/Tag.tsx": "export function Tag() {\n  return <b>tag</b>;\n}\n",
    "src/runtime/data.json": '{"x":1}\n',
  })
  await buildModule(root, () => {})
  const a = await readFile(join(root, "dist/runtime/a.js"), "utf8")
  expect(a).toContain('"./b.js"')
  expect(a).toContain('"./c.js"')
  expect(a).not.toContain(": string")
  expect(await readFile(join(root, "dist/runtime/Tag.js"), "utf8")).toContain("react/jsx-runtime")
  expect(await readFile(join(root, "dist/runtime/Card.vue"), "utf8")).toContain('from "./b.js"')
  expect(await readFile(join(root, "dist/runtime/data.json"), "utf8")).toBe('{"x":1}\n')
})
