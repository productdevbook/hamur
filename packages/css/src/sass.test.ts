import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createSass, importFromRoot, MISSING_SASS, type SassSetup } from "./sass.ts"
import { real } from "../../../tests/utils/paths.ts"

const FIXTURE = join(import.meta.dir, "../../../tests/fixtures/css-sass")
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

/** The fixture's own `sass`, with each compile counted. */
function counted(): { load: NonNullable<SassSetup["load"]>; compiles: () => number } {
  let count = 0
  return {
    compiles: () => count,
    load: async (name) => {
      const sass = (await importFromRoot(name, FIXTURE)) as
        { compileStringAsync(...args: unknown[]): Promise<unknown> } | undefined
      if (!sass) return undefined
      return {
        ...sass,
        compileStringAsync: (...args: unknown[]) => {
          count++
          return sass.compileStringAsync(...args)
        },
      }
    },
  }
}

const flat = (css: string) => css.replace(/\s+/g, "")

async function compile(root: string, file: string, options: SassSetup["options"] = {}, load = counted().load) {
  const sass = createSass({ rootDir: root, options, load })
  const path = join(root, file)
  return sass.compile(path, await Bun.file(path).text(), file.endsWith(".sass") ? "indented" : "scss")
}

test("SCSS and the indented syntax compile to CSS", async () => {
  const root = await app({
    "app/main.scss": "$c: red; h1 { color: $c }",
    "app/indented.sass": "$c: green\nh2\n  color: $c\n",
  })
  expect(flat((await compile(root, "app/main.scss")).code)).toContain("h1{color:red;}")
  expect(flat((await compile(root, "app/indented.sass")).code)).toContain("h2{color:green;}")
})

test("additionalData, a string or a function of the text and the path, is prepended", async () => {
  const root = await app({ "app/main.scss": "$c: red !default; h1 { color: $c }" })
  expect(flat((await compile(root, "app/main.scss", { additionalData: "$c: blue;" })).code)).toContain(
    "h1{color:blue;}",
  )
  const seen: string[] = []
  const additionalData = (source: string, file: string) => {
    seen.push(source, file)
    return "$c: blue;"
  }
  expect(flat((await compile(root, "app/main.scss", { additionalData })).code)).toContain("h1{color:blue;}")
  expect(seen).toEqual(["$c: red !default; h1 { color: $c }", join(root, "app/main.scss")])
})

test("@use resolves through package.json imports, loadPaths and pkg:, and the files read are the dependencies", async () => {
  const root = await app({
    "package.json": JSON.stringify({ imports: { "#app/*": "./app/*" } }),
    "app/main.scss": `@use "#app/styles/vars";\n@use "theme";\n@use "pkg:fake-theme/tones";\nh1 { color: vars.$accent }\nh2 { color: theme.$tone }\nh3 { color: tones.$deep }\n`,
    "app/styles/_vars.scss": "$accent: orange;\n",
    "styles-root/_theme.scss": "$tone: teal;\n",
    "node_modules/fake-theme/package.json": JSON.stringify({ name: "fake-theme", version: "1.0.0" }),
    "node_modules/fake-theme/_tones.scss": "$deep: navy;\n",
  })
  const { code, dependencies } = await compile(root, "app/main.scss", { loadPaths: ["styles-root"] })
  expect(flat(code)).toContain("h1{color:orange;}h2{color:teal;}h3{color:navy;}")
  expect(dependencies.sort()).toEqual(
    [
      join(root, "app/styles/_vars.scss"),
      join(root, "node_modules/fake-theme/_tones.scss"),
      join(root, "styles-root/_theme.scss"),
    ].sort(),
  )
})

test("an error is reported at the partial's own file, line and column", async () => {
  const root = await app({
    "app/main.scss": `@use "styles/broken";\n`,
    "app/styles/_broken.scss": ".a {\n  color: $nope;\n}\n",
  })
  const error = await compile(root, "app/main.scss").then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toBe(
    "app/styles/_broken.scss:2:10: Undefined variable.\n  2 |   color: $nope;\n    |          ^",
  )
})

test("an error in the file is reported at its own line, with the lines of additionalData subtracted", async () => {
  const root = await app({ "app/main.scss": "h1 {\n  color: $nope;\n}\n" })
  const error = await compile(root, "app/main.scss", { additionalData: "$a: 1;\n$b: 2;" }).then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toStartWith("app/main.scss:2:10: Undefined variable.\n  2 |   color: $nope;")
})

test("the compiler is imported on the first compile, sass-embedded first, and without one the compile fails naming both", async () => {
  const asked: string[] = []
  const sass = createSass({ rootDir: "/nowhere", options: {}, load: async (name) => void asked.push(name) })
  expect(asked).toEqual([])
  await expect(sass.compile("/nowhere/app/main.scss", "h1 { color: red }", "scss")).rejects.toThrow(MISSING_SASS)
  expect(asked).toEqual(["sass-embedded", "sass"])
  expect(MISSING_SASS).toBe('@hamur/css needs "sass" or "sass-embedded" installed in the app')
})

test("an edit of an unrelated file does not compile again; an edit of a partial, of the file or of additionalData does", async () => {
  const root = await app({
    "app/main.scss": `@use "partial";\nh1 { color: partial.$c }\n`,
    "app/_partial.scss": "$c: olive;\n",
    "app/other.scss": "h2 { color: red }\n",
  })
  const { load, compiles } = counted()
  let data = ""
  const sass = createSass({ rootDir: root, options: { additionalData: () => data }, load })
  const main = join(root, "app/main.scss")
  const run = async () => flat((await sass.compile(main, await Bun.file(main).text(), "scss")).code)
  expect(await run()).toContain("h1{color:olive;}")
  expect(compiles()).toBe(1)
  await writeFile(join(root, "app/other.scss"), "h2 { color: blue }\n")
  expect(await run()).toContain("h1{color:olive;}")
  expect(compiles()).toBe(1)
  await writeFile(join(root, "app/_partial.scss"), "$c: navy;\n")
  expect(await run()).toContain("h1{color:navy;}")
  expect(compiles()).toBe(2)
  await writeFile(main, `@use "partial";\nh1 { color: partial.$c }\nh3 { color: red }\n`)
  expect(await run()).toContain("h3{color:red;}")
  expect(compiles()).toBe(3)
  data = "$unused: 1;"
  await run()
  expect(compiles()).toBe(4)
  await run()
  expect(compiles()).toBe(4)
})
