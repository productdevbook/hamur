import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createLess, MISSING_LESS, type LessSetup } from "./less.ts"
import { posix, real } from "../../../tests/utils/paths.ts"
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

function counted(): { load: NonNullable<LessSetup["load"]>; compiles: () => number } {
  let count = 0
  return {
    compiles: () => count,
    load: async (name) => {
      const less = (await importFromRoot(name, FIXTURE)) as
        { default: { render(...args: unknown[]): Promise<unknown> } } | undefined
      if (!less) return undefined
      return {
        ...less.default,
        render: (...args: unknown[]) => {
          count++
          return less.default.render(...args)
        },
      }
    },
  }
}

const flat = (css: string) => css.replace(/\s+/g, "")

async function compile(root: string, file: string, options: LessSetup["options"] = {}, load = counted().load) {
  const less = createLess({ rootDir: root, options, load })
  const path = join(root, file)
  return less.compile(path, await Bun.file(path).text())
}

test("Less compiles to CSS", async () => {
  const root = await app({ "app/main.less": "@c: red; h1 { color: @c }" })
  expect(flat((await compile(root, "app/main.less")).code)).toContain("h1{color:red;}")
})

test("additionalData, a string or a function of the text and the path, is prepended", async () => {
  const root = await app({ "app/main.less": "h1 { color: @c }" })
  expect(flat((await compile(root, "app/main.less", { additionalData: "@c: blue;" })).code)).toContain(
    "h1{color:blue;}",
  )
  const seen: string[] = []
  const additionalData = (source: string, file: string) => {
    seen.push(source, file)
    return "@c: blue;"
  }
  expect(flat((await compile(root, "app/main.less", { additionalData })).code)).toContain("h1{color:blue;}")
  expect(seen).toEqual(["h1 { color: @c }", join(root, "app/main.less")])
})

test("@import resolves through package.json imports, loadPaths and the file's folder, and the files read are the dependencies", async () => {
  const root = await app({
    "package.json": JSON.stringify({ imports: { "#app/*": "./app/*" } }),
    "app/main.less": `@import "#app/styles/vars";\n@import "theme";\n@import "styles/rel";\nh1 { color: @accent }\nh2 { color: @tone }\nh3 { color: @deep }\n`,
    "app/styles/vars.less": "@accent: orange;\n",
    "app/styles/rel.less": "@deep: navy;\n",
    "styles-root/theme.less": "@tone: teal;\n",
  })
  const { code, dependencies } = await compile(root, "app/main.less", { loadPaths: ["styles-root"] })
  expect(flat(code)).toContain("h1{color:orange;}h2{color:teal;}h3{color:navy;}")
  expect(dependencies.map(posix).sort()).toEqual(
    [join(root, "app/styles/rel.less"), join(root, "app/styles/vars.less"), join(root, "styles-root/theme.less")]
      .map(posix)
      .sort(),
  )
})

test("an error is reported at the imported file's own line and column", async () => {
  const root = await app({
    "app/main.less": `@import "styles/broken";\n`,
    "app/styles/broken.less": ".a {\n  color: @nope;\n}\n",
  })
  const error = await compile(root, "app/main.less").then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toBe(
    "app/styles/broken.less:2:10: variable @nope is undefined\n  2 |   color: @nope;\n    |          ^",
  )
})

test("an error in the file is reported at its own line, with the lines of additionalData subtracted", async () => {
  const root = await app({ "app/main.less": "h1 {\n  color: @nope;\n}\n" })
  const error = await compile(root, "app/main.less", { additionalData: "@a: 1;\n@b: 2;" }).then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toStartWith("app/main.less:2:10: variable @nope is undefined\n  2 |   color: @nope;")
})

test("the compiler is imported on the first compile, and without it the compile fails", async () => {
  const asked: string[] = []
  const less = createLess({ rootDir: "/nowhere", options: {}, load: async (name) => void asked.push(name) })
  expect(asked).toEqual([])
  await expect(less.compile("/nowhere/app/a.less", "h1 { color: red }")).rejects.toThrow(MISSING_LESS)
  expect(asked).toEqual(["less"])
  expect(MISSING_LESS).toBe('@hamur/css needs "less" installed in the app')
})

test("an edit of an unrelated file does not compile again; an edit of an import, of the file or of additionalData does", async () => {
  const root = await app({
    "app/main.less": `@import "part";\nh1 { color: @c }\n`,
    "app/part.less": "@c: olive;\n",
    "app/other.less": "h2 { color: red }\n",
  })
  const { load, compiles } = counted()
  let data = ""
  const less = createLess({ rootDir: root, options: { additionalData: () => data }, load })
  const main = join(root, "app/main.less")
  const run = async () => flat((await less.compile(main, await Bun.file(main).text())).code)
  expect(await run()).toContain("h1{color:olive;}")
  expect(compiles()).toBe(1)
  await writeFile(join(root, "app/other.less"), "h2 { color: blue }\n")
  await run()
  expect(compiles()).toBe(1)
  await writeFile(join(root, "app/part.less"), "@c: navy;\n")
  expect(await run()).toContain("h1{color:navy;}")
  expect(compiles()).toBe(2)
  await writeFile(main, `@import "part";\nh1 { color: @c }\nh3 { color: red }\n`)
  expect(await run()).toContain("h3{color:red;}")
  expect(compiles()).toBe(3)
  data = "@unused: 1;"
  await run()
  expect(compiles()).toBe(4)
  await run()
  expect(compiles()).toBe(4)
})
