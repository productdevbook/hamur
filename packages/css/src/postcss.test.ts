import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { diagnostic } from "hamur/kit"
import { createPostcss, MISSING_POSTCSS, NO_PLUGINS, notNeeded, type PostcssSetup } from "./postcss.ts"
import { real } from "../../../tests/utils/paths.ts"

const FIXTURE = join(import.meta.dir, "../../../tests/fixtures/css-postcss")
const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function app(files: Record<string, string>): Promise<string> {
  const root = real(await mkdtemp(join(tmpdir(), "hamur-postcss-")))
  roots.push(root)
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
}

const rename = (from: string, to: string) => ({
  postcssPlugin: `rename-${from}`,
  Declaration: { color: (decl: { value: string }) => void (decl.value === from && (decl.value = to)) },
})

function pass(setup: Partial<PostcssSetup>) {
  const warned: string[] = []
  const created = createPostcss({
    rootDir: FIXTURE,
    srcDirs: [join(FIXTURE, "app")],
    options: undefined,
    warn: (message) => warned.push(message),
    ...setup,
  })
  return { ...created, warned }
}

test("cssCompilers.postcss.plugins run in order on the CSS", async () => {
  const { process } = pass({ options: { plugins: [rename("brand", "mid"), rename("mid", "#00f")] } })
  expect(await process("h1 { color: brand }", join(FIXTURE, "app/a.css"))).toBe("h1 { color: #00f }")
})

test("the config file's plugins run when `plugins` is not given", async () => {
  const configured = pass({})
  expect(configured.on).toBe(true)
  expect(await configured.process("h1 { color: brand }", join(FIXTURE, "app/a.css"))).toBe("h1 { color: #f00 }")
})

test("the pass is off without a config file and with `false` over a file, and on with `true`", async () => {
  const empty = await app({})
  expect(pass({ rootDir: empty, options: undefined }).on).toBe(false)
  expect(pass({ options: false }).on).toBe(false)
  expect(pass({ rootDir: empty, options: true }).on).toBe(true)
})

test("a config file with postcss not installed fails with its name and the install message", async () => {
  const root = await app({ "postcss.config.mjs": "export default { plugins: [] };" })
  expect(() => pass({ rootDir: root })).toThrow(
    `postcss.config.mjs: ${diagnostic({ code: "HAMUR_E5409", message: MISSING_POSTCSS }, {})}`,
  )
  expect(MISSING_POSTCSS).toBe('@hamur/css needs "postcss" installed in the app')
})

test("on with no file and no plugins logs once and leaves the CSS as it is", async () => {
  const root = await app({})
  const empty = pass({ rootDir: root, options: true })
  expect(await empty.process("a { color: red }", join(root, "a.css"))).toBeUndefined()
  expect(await empty.process("a { color: red }", join(root, "b.css"))).toBeUndefined()
  expect(empty.warned).toEqual([diagnostic({ code: "HAMUR_W5411", message: NO_PLUGINS }, {})])
  expect(NO_PLUGINS).toBe(
    "cssCompilers.postcss is on and has no plugins: add postcss.config.mjs or cssCompilers.postcss.plugins",
  )
})

test("a plugin Bun's CSS bundler covers is logged once", async () => {
  const covered = pass({ options: { plugins: [{ postcssPlugin: "autoprefixer", Once() {} }] } })
  await covered.process("a { color: red }", join(FIXTURE, "app/a.css"))
  await covered.process("a { color: red }", join(FIXTURE, "app/b.css"))
  expect(covered.warned).toEqual([diagnostic({ code: "HAMUR_W5412", message: notNeeded("autoprefixer") }, {})])
  expect(notNeeded("autoprefixer")).toBe(
    `postcss plugin "autoprefixer" is not needed: Bun's CSS bundler already prefixes`,
  )
})

test("only files in srcDir or a layer's srcDir, outside node_modules, are seen; a style block by its component's path", () => {
  const at = (path: string) => resolve(path)
  const { sees } = pass({ srcDirs: [at("/app/src"), at("/layer/src")] })
  expect(sees(at("/app/src/main.css"))).toBe(true)
  expect(sees(at("/layer/src/a/b.scss"))).toBe(true)
  expect(sees(`hamur-vue-style:${at("/app/src/Card.vue.0.css")}`)).toBe(true)
  expect(sees(`hamur-svelte-style:${at("/app/src/Card.svelte.css")}`)).toBe(true)
  expect(sees(at("/app/src/node_modules/pkg/a.css"))).toBe(false)
  expect(sees(at("/elsewhere/a.css"))).toBe(false)
  expect(sees(at("/app/srcother/a.css"))).toBe(false)
})

test("a syntax error names the file, the line and the column", async () => {
  const { process } = pass({ options: { plugins: [rename("a", "b")] } })
  const error = await process("h1 {\n  color: red;\n", join(FIXTURE, "app/bad.css")).catch((thrown: Error) => thrown)
  expect((error as Error).message).toMatch(/bad\.css:1:1: Unclosed block/)
})
