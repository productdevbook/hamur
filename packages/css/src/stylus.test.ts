import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createStylus, MISSING_STYLUS, type StylusSetup } from "./stylus.ts"
import { real } from "../../../tests/utils/paths.ts"
import { importFromRoot } from "./shared.ts"

const FIXTURE = join(import.meta.dir, "../../../tests/fixtures/css-less")
const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function app(files: Record<string, string>): Promise<string> {
  const root = real(await mkdtemp(join(tmpdir(), "hamur-css-")))
  roots.push(root)
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
}

function counted(): { load: NonNullable<StylusSetup["load"]>; compiles: () => number } {
  let count = 0
  return {
    compiles: () => count,
    load: async (name) => {
      const stylus = (await importFromRoot(name, FIXTURE)) as { default: (...args: unknown[]) => unknown } | undefined
      if (!stylus) return undefined
      return Object.assign((...args: unknown[]) => {
        count++
        return stylus.default(...args)
      }, stylus.default)
    },
  }
}

const flat = (css: string) => css.replace(/\s+/g, "")

async function compile(root: string, file: string, options: StylusSetup["options"] = {}, load = counted().load) {
  const stylus = createStylus({
    rootDir: root,
    options,
    load,
  })
  const path = join(root, file)
  return stylus.compile(path, await Bun.file(path).text())
}

test("Stylus compiles to CSS", async () => {
  const root = await app({ "app/main.styl": "c = blue\nh1\n  color: c\n" })
  expect(flat((await compile(root, "app/main.styl")).code)).toContain("h1{color:#00f;}")
})

test("additionalData, a string or a function of the text and the path, is prepended", async () => {
  const root = await app({ "app/main.styl": "h1\n  color: c\n" })
  expect(flat((await compile(root, "app/main.styl", { additionalData: "c = blue" })).code)).toContain("h1{color:#00f;}")
  const seen: string[] = []
  const additionalData = (source: string, file: string) => {
    seen.push(source, file)
    return "c = blue"
  }
  expect(flat((await compile(root, "app/main.styl", { additionalData })).code)).toContain("h1{color:#00f;}")
  expect(seen).toEqual(["h1\n  color: c\n", join(root, "app/main.styl")])
})

// stylus names a file it read `//?/C:/…` on Windows, which is neither a dependency path nor one a message can show relative
test.skipIf(process.platform === "win32")(
  "@import resolves through package.json imports, loadPaths and the file's folder, and the files read are the dependencies",
  async () => {
    const root = await app({
      "package.json": JSON.stringify({ imports: { "#app/*": "./app/*" } }),
      "app/main.styl": `@import "#app/styles/vars"\n@import "theme"\n@import "styles/rel"\nh1\n  color: accent\nh2\n  color: tone\nh3\n  color: deep\n`,
      "app/styles/vars.styl": "accent = #f00\n",
      "app/styles/rel.styl": "deep = #00f\n",
      "styles-root/theme.styl": "tone = #0f0\n",
    })
    const { code, dependencies } = await compile(root, "app/main.styl", { loadPaths: ["styles-root"] })
    expect(flat(code)).toContain("h1{color:#f00;}h2{color:#0f0;}h3{color:#00f;}")
    expect(dependencies.sort()).toEqual(
      [
        join(root, "app/styles/rel.styl"),
        join(root, "app/styles/vars.styl"),
        join(root, "styles-root/theme.styl"),
      ].sort(),
    )
  },
)

test.skipIf(process.platform === "win32")(
  "an error is reported at the imported file's own file, line and column",
  async () => {
    const root = await app({
      "app/main.styl": `@import "styles/broken"\n`,
      "app/styles/broken.styl": ".a\n  color: red\n  foo: bar(\n",
    })
    const error = await compile(root, "app/main.styl").then(
      () => undefined,
      (thrown: Error) => thrown,
    )
    expect(error?.message).toStartWith("app/styles/broken.styl:4:")
    expect(error?.message).toContain('expected ")", got "outdent"')
  },
)

test("an error in the file is reported at its own line, with the lines of additionalData subtracted", async () => {
  const root = await app({ "app/main.styl": 'h1\n  color: red\n@import "nope"\n' })
  const error = await compile(root, "app/main.styl", { additionalData: "a = 1\nb = 2" }).then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toBe(
    'app/main.styl:3:9: failed to locate @import file nope.styl\n  3 | @import "nope"\n    |         ^',
  )
})

test("the compiler is imported on the first compile, and without it the compile fails", async () => {
  const asked: string[] = []
  const stylus = createStylus({
    rootDir: "/nowhere",
    options: {},
    load: async (name) => void asked.push(name),
  })
  expect(asked).toEqual([])
  await expect(stylus.compile("/nowhere/app/b.styl", "h1\n  color red\n")).rejects.toThrow(MISSING_STYLUS)
  expect(asked).toEqual(["stylus"])
  expect(MISSING_STYLUS).toBe('@hamur/css needs "stylus" installed in the app')
})

test("an edit of an unrelated file does not compile again; an edit of an import, of the file or of additionalData does", async () => {
  const root = await app({
    "app/main.styl": `@import "part"\nh1\n  color: c\n`,
    "app/part.styl": "c = #808000\n",
    "app/other.styl": "h2\n  color: red\n",
  })
  const { load, compiles } = counted()
  let data = ""
  const stylus = createStylus({ rootDir: root, options: { additionalData: () => data }, load })
  const main = join(root, "app/main.styl")
  const run = async () => flat((await stylus.compile(main, await Bun.file(main).text())).code)
  expect(await run()).toContain("h1{color:#808000;}")
  expect(compiles()).toBe(1)
  await writeFile(join(root, "app/other.styl"), "h2\n  color: blue\n")
  await run()
  expect(compiles()).toBe(1)
  await writeFile(join(root, "app/part.styl"), "c = #000080\n")
  expect(await run()).toContain("h1{color:#000080;}")
  expect(compiles()).toBe(2)
  await writeFile(main, `@import "part"\nh1\n  color: c\nh3\n  color: red\n`)
  expect(await run()).toContain("h3{color:#f00;}")
  expect(compiles()).toBe(3)
  data = "unused = 1"
  await run()
  expect(compiles()).toBe(4)
  await run()
  expect(compiles()).toBe(4)
})
