import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import type { AdapterBuildContext, TransformContext } from "hamur/adapter"
import { posix } from "../../../tests/utils/paths.ts"

const { angularDevProgram, compileStep } = await import("./compile.ts")

const FIXTURE = resolve(import.meta.dir, "../../../tests/fixtures/angular-compile")

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

const context = (rootDir: string, extra: Partial<AdapterBuildContext> = {}): AdapterBuildContext => ({
  target: "client",
  dev: true,
  hmr: true,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
  ...extra,
})

const load = (id: string): TransformContext => ({ id, loader: "ts", target: "client", dev: true })

async function app(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-angular-dev-"))
  dirs.push(root)
  await symlink(join(FIXTURE, "node_modules"), join(root, "node_modules"))
  for (const [file, text] of Object.entries(files)) await put(join(root, file), text)
  return root
}

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, text)
}

const page = (name: string, template: string, extra = "") => `import { Component } from "@angular/core"

@Component({ template: \`${template}\`${extra} })
export default class ${name} {}
`

async function emitted(step: ReturnType<typeof compileStep>, file: string): Promise<string> {
  const result = await step.transform(await Bun.file(file).text(), load(file))
  if (!result || typeof result !== "object") throw new Error(`no emit for ${file}`)
  return result.code
}

const PACKAGE = {
  "fields/package.json": JSON.stringify({
    name: "fields-package",
    exports: { ".": "./src/index.ts" },
    peerDependencies: { "@angular/core": "*" },
  }),
  "fields/tsconfig.json": JSON.stringify({
    compilerOptions: { target: "ES2022", experimentalDecorators: true, useDefineForClassFields: false },
  }),
  "fields/src/index.ts": `export { Fields } from "./Fields"\n`,
  "fields/src/Fields.ts": `import { Component } from "@angular/core"

@Component({ selector: "fields-label", template: "<p>{{ label() }}</p>", providers: [{ provide: "self", useValue: Fields }] })
export class Fields {
  private text: string | undefined

  label(): string {
    return this.text ?? ""
  }
}
`,
}

/** An app and, beside it in the folder whose `node_modules` links it, a source package with a `tsconfig.json` of its own options. */
async function appWithPackage(): Promise<string> {
  const base = await mkdtemp(join(tmpdir(), "hamur-angular-package-"))
  dirs.push(base)
  for (const [file, text] of Object.entries(PACKAGE)) {
    await mkdir(dirname(join(base, file)), { recursive: true })
    await writeFile(join(base, file), text)
  }
  await mkdir(join(base, "node_modules"))
  await symlink(join(base, "fields"), join(base, "node_modules/fields-package"))
  await symlink(join(FIXTURE, "node_modules/@angular"), join(base, "node_modules/@angular"))
  const root = join(base, "app")
  await mkdir(join(root, "app/pages"), { recursive: true })
  await symlink(join(FIXTURE, "node_modules"), join(root, "node_modules"))
  await writeFile(
    join(root, "app/pages/index.ts"),
    `import { Component } from "@angular/core"
import { Fields } from "fields-package"

@Component({ imports: [Fields], template: "<fields-label />" })
export default class Home {
  note: string | undefined
}
`,
  )
  return root
}

const FIELD = (name: string) => new RegExp(`^\\s*${name};$`, "m")

test("the dev program is built once, and an edit of one of 50 pages builds it again with oldProgram and re-emits that page alone", async () => {
  const files: Record<string, string> = {}
  for (let n = 1; n <= 50; n++) files[`app/pages/p${n}.ts`] = page(`P${n}`, `<h1>Page ${n}</h1>`)
  const root = await app(files)
  const ctx = context(root)
  const step = compileStep(ctx)
  const program = angularDevProgram(ctx)
  const p1 = join(root, "app/pages/p1.ts")
  const p7 = join(root, "app/pages/p7.ts")

  await emitted(step, p1)
  const first = program.emitted
  for (let n = 1; n <= 50; n++) expect(first).toContain(realpathSync(join(root, `app/pages/p${n}.ts`)))
  await emitted(step, join(root, "app/pages/p2.ts"))
  expect(program.emitted).toBe(first)

  await put(p7, page("P7", "<h1>Page seven, edited</h1>"))
  expect(await emitted(step, p7)).toContain("Page seven, edited")
  expect(program.emitted).toEqual([realpathSync(p7)])
  expect(await emitted(step, p1)).toContain("Page 1")
  expect(program.emitted).toEqual([realpathSync(p7)])
}, 120_000)

test("generated types written again with the same text keep the build incremental: an edit re-emits that page alone", async () => {
  const types = 'declare module "#hamur-test" {\n  export const value: string\n}\n'
  const root = await app({
    "app/pages/a.ts": page("A", "<h1>A</h1>"),
    "app/pages/b.ts": page("B", "<h1>B</h1>"),
    ".hamur/types/hamur.d.ts": types,
  })
  const ctx = context(root)
  const step = compileStep(ctx)
  const program = angularDevProgram(ctx)
  const a = join(root, "app/pages/a.ts")
  await emitted(step, a)
  expect(program.emitted).toContain(realpathSync(join(root, "app/pages/b.ts")))

  await rm(join(root, ".hamur/types/hamur.d.ts"))
  await put(join(root, ".hamur/types/hamur.d.ts"), types)
  await put(a, page("A", "<h1>A, edited</h1>"))
  expect(await emitted(step, a)).toContain("A, edited")
  expect(program.emitted).toEqual([realpathSync(a)])
}, 120_000)

test("a templateUrl or styleUrl edit re-emits the component that uses it with the new text", async () => {
  const root = await app({
    "app/pages/index.ts": page("Index", "<p>inline</p>"),
    "app/components/counter.ts": `import { Component } from "@angular/core"

@Component({ selector: "app-counter", templateUrl: "./counter.html", styleUrl: "./counter.css" })
export class Counter {}
`,
    "app/components/counter.html": `<p class="count">template v1</p>`,
    "app/components/counter.css": `.count { color: rgb(10, 20, 30); }`,
  })
  const ctx = context(root)
  const step = compileStep(ctx)
  const program = angularDevProgram(ctx)
  const counter = join(root, "app/components/counter.ts")

  const before = await emitted(step, counter)
  expect(before).toContain("template v1")
  expect(before).toContain("rgb(10, 20, 30)")

  await put(join(root, "app/components/counter.html"), `<p class="count">template v2, edited</p>`)
  expect(await emitted(step, counter)).toContain("template v2, edited")
  expect(program.emitted).toEqual([realpathSync(counter)])

  await put(join(root, "app/components/counter.css"), `.count { color: rgb(200, 100, 50); }`)
  const after = await emitted(step, counter)
  expect(after).toContain("rgb(200, 100, 50)")
  expect(after).not.toContain("rgb(10, 20, 30)")
  expect(program.emitted).toEqual([realpathSync(counter)])
}, 120_000)

const scssPage = page("X", "<p class='x'>x</p>", `, styleUrl: "./x.scss"`)

test("styleUrl in a style language without @hamur/css fails with the CSS pipeline message", async () => {
  const root = await app({ "app/pages/x.ts": scssPage, "app/pages/x.scss": "$c: red;\n.x { color: $c; }\n" })
  await expect(
    Promise.resolve(compileStep(context(root)).transform(scssPage, load(join(root, "app/pages/x.ts")))),
  ).rejects.toThrow(
    `HAMUR_E4604 app/pages/x.ts: styleUrl "./x.scss" needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts`,
  )
}, 60_000)

test("with @hamur/css a styleUrl in a style language goes through preprocessStyle, in dev and in a build", async () => {
  for (const dev of [true, false]) {
    const root = await app({ "app/pages/x.ts": scssPage, "app/pages/x.scss": "$c: red;\n.x { color: $c; }\n" })
    const calls: Array<{ lang: string; code: string; file: string }> = []
    const ctx = context(root, {
      dev,
      hmr: dev,
      target: "server",
      preprocessStyle: async (input) => {
        calls.push({ ...input, file: posix(input.file) })
        return { code: ".x { color: rgb(1, 2, 3); }", dependencies: [] }
      },
    })
    const file = join(root, "app/pages/x.ts")
    const result = await compileStep(ctx).transform(scssPage, { id: file, loader: "ts", target: "server", dev })
    if (!result || typeof result !== "object") throw new Error(`no emit for ${file}`)
    expect(result.code).toContain("rgb(1, 2, 3)")
    expect(calls).toEqual([
      { lang: "scss", code: "$c: red;\n.x { color: $c; }\n", file: posix(join(root, "app/pages/x.scss")) },
    ])
  }
}, 120_000)

test("a template error throws for its page with file, line, column and NG8002; other pages load; the fix loads again", async () => {
  const root = await app({
    "app/pages/index.ts": page("Index", "<h1>Home</h1>"),
    "app/pages/bad.ts": page("Bad", `<div [foo]="1"></div>`),
  })
  const step = compileStep(context(root))
  const bad = join(root, "app/pages/bad.ts")

  const error = await Promise.resolve(step.transform(await Bun.file(bad).text(), load(bad))).then(
    () => undefined,
    (thrown: unknown) => thrown,
  )
  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toContain("app/pages/bad.ts(3,")
  expect((error as Error).message).toContain("error NG8002")
  expect(await emitted(step, join(root, "app/pages/index.ts"))).toContain("Home")

  await put(bad, page("Bad", `<div title="fixed">fixed</div>`))
  expect(await emitted(step, bad)).toContain("fixed")
}, 120_000)

test("the generated modules of hamur dev read the declaration files the dev program parsed, not their own copies", async () => {
  const root = await app({ "app/pages/index.ts": page("Index", "<h1>Home</h1>") })
  const ctx = context(root)
  const step = compileStep(ctx)
  const program = angularDevProgram(ctx)
  await emitted(step, join(root, "app/pages/index.ts"))
  const core = () =>
    [...program.sourceFiles].find(([file]) => /@angular[\\/]core[\\/].*index\.d\.ts$/.test(file))?.[1].file
  const parsed = core()
  expect(parsed).toBeDefined()

  for (const name of ["a", "b"]) {
    const file = join(root, ".hamur/markdown", `${name}.ts`)
    await put(file, page(name.toUpperCase(), `<p>${name}</p>`))
    expect(await emitted(step, file)).toContain(`class ${name.toUpperCase()}`)
  }
  expect(core()).toBe(parsed)
  const generated = [...program.sourceFiles.keys()].filter((file) => file.includes(".hamur/markdown/"))
  expect(generated.map((file) => file.split("/").pop()).sort()).toEqual(["a.ts", "b.ts"])
}, 120_000)

test("in hamur dev a source package is compiled with the options of its own tsconfig.json and the app with its own", async () => {
  const root = await appWithPackage()
  const step = compileStep(context(root))
  const page = await emitted(step, join(root, "app/pages/index.ts"))
  const fields = await emitted(step, join(root, "../fields/src/Fields.ts"))
  expect(page).toMatch(FIELD("note"))
  expect(fields).toContain("ɵɵdefineComponent")
  expect(fields).not.toMatch(FIELD("text"))
}, 120_000)
