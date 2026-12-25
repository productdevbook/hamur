import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import type { AdapterBuildContext, TransformContext } from "hamur/adapter"

const { angularProgram, compileStep, linkStep, sourcesOf } = await import("./compile.ts")

const FIXTURE = resolve(import.meta.dir, "../../../tests/fixtures/angular-compile")

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

const context = (rootDir: string): AdapterBuildContext => ({
  target: "server",
  dev: false,
  hmr: false,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
})

const load = (id: string): TransformContext => ({ id, loader: "ts", target: "server", dev: false })

/** A temp app whose `node_modules` is the fixture's, so Angular and TypeScript 6 resolve as in the fixture. */
async function app(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-angular-"))
  dirs.push(root)
  await symlink(join(FIXTURE, "node_modules"), join(root, "node_modules"))
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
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
async function appWithPackage(manifest?: object): Promise<string> {
  const base = await mkdtemp(join(tmpdir(), "hamur-angular-package-"))
  dirs.push(base)
  const files = manifest ? { ...PACKAGE, "fields/package.json": JSON.stringify(manifest) } : PACKAGE
  for (const [file, text] of Object.entries(files)) {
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

async function emitted(step: ReturnType<typeof compileStep>, file: string): Promise<string> {
  const result = await step.transform(await Bun.file(file).text(), load(file))
  if (!result || typeof result !== "object") throw new Error(`no emit for ${file}`)
  return result.code
}

const FIELD = (name: string) => new RegExp(`^\\s*${name};$`, "m")

test("a fixture page compiles ahead of time and its server module exports a class with ɵcmp", async () => {
  const page = join(FIXTURE, "app/pages/index.ts")
  const result = await compileStep(context(FIXTURE)).transform(await Bun.file(page).text(), load(page))
  if (!result || typeof result !== "object") throw new Error(`no emit for ${page}`)
  expect(result.loader).toBe("js")
  expect(result.code).toContain("ɵɵdefineComponent")
  expect(result.code).not.toContain("@Component(")
  const root = await app({ "page.mjs": result.code })
  const mod = (await import(join(root, "page.mjs"))) as { default: { ɵcmp?: unknown } }
  expect(typeof mod.default).toBe("function")
  expect(mod.default.ɵcmp).toBeDefined()
}, 60_000)

test("a template error fails with its NG code, file and line, uncolored", async () => {
  const root = await app({
    "app/pages/bad.ts": `import { Component } from "@angular/core"

@Component({ template: \`<div [foo]="1"></div>\` })
export default class Bad {}
`,
  })
  const page = join(root, "app/pages/bad.ts")
  const error = await Promise.resolve(compileStep(context(root)).transform("", load(page))).then(
    () => undefined,
    (thrown: unknown) => thrown,
  )
  expect(error).toBeInstanceOf(Error)
  const { message } = error as Error
  expect(message).toStartWith("HAMUR_E4605 ")
  expect(message).toContain("error NG8002")
  expect(message).toContain("app/pages/bad.ts(3,")
  expect(message).not.toContain("\u001b[")
}, 60_000)

test("a page whose default export is not a @Component class fails the build", async () => {
  const root = await app({
    "app/pages/about.ts": `export default function About() {
  return "about"
}
`,
  })
  await expect(
    Promise.resolve(compileStep(context(root)).transform("", load(join(root, "app/pages/about.ts")))),
  ).rejects.toThrow(
    "app/pages/about.ts: the default export of an Angular page must be a class with @Component (found: function)",
  )
}, 60_000)

test("a server .ts under server/ is not in the program and goes on through the chain", async () => {
  const ping = join(FIXTURE, "server/routes/ping.ts")
  const files = await angularProgram(context(FIXTURE))
  expect(files.has(realpathSync(join(FIXTURE, "app/pages/index.ts")))).toBe(true)
  expect(files.has(realpathSync(ping))).toBe(false)
  expect(await compileStep(context(FIXTURE)).transform(await Bun.file(ping).text(), load(ping))).toBeUndefined()
}, 60_000)

test("the linker step links a partial ɵɵngDeclareComponent file under node_modules and leaves a plain one", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-angular-link-"))
  dirs.push(root)
  const stub = join(root, "node_modules/stub-lib/index.mjs")
  const plain = join(root, "node_modules/plain-lib/index.mjs")
  const declared = `import * as i0 from "@angular/core";
export class Stub {
  static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "14.0.0", version: "22.3.2", type: Stub, isStandalone: true, selector: "hamur-stub", ngImport: i0, template: "<p>stub</p>", isInline: true });
}
`
  await mkdir(dirname(stub), { recursive: true })
  await mkdir(dirname(plain), { recursive: true })
  await writeFile(stub, declared)
  await writeFile(plain, "export const plain = 1;\n")
  const step = linkStep(context(FIXTURE))
  const linked = await step.transform(declared, { id: stub, loader: "js", target: "client", dev: false })
  expect(typeof linked).toBe("string")
  expect(linked as string).toContain("ɵɵdefineComponent")
  expect(linked as string).not.toContain("ɵɵngDeclareComponent")
  const edited = declared.replace(">stub<", ">next<")
  expect(edited.length).toBe(declared.length)
  const relinked = await linkStep(context(FIXTURE)).transform(edited, {
    id: stub,
    loader: "js",
    target: "client",
    dev: false,
  })
  expect(relinked as string).toContain("next")
  expect(relinked).not.toBe(linked)
  expect(
    await step.transform("export const plain = 1;\n", { id: plain, loader: "js", target: "client", dev: false }),
  ).toBeUndefined()
}, 60_000)

test("a tsconfig the compiler cannot parse is HAMUR_E4606", async () => {
  const root = await app({
    ".hamur/tsconfig.app.json": "{ nope",
    "app/pages/index.ts": "export default class Index {}\n",
  })
  await expect(Promise.resolve().then(() => angularProgram(context(root)))).rejects.toThrow(
    `HAMUR_E4606 ${join(root, ".hamur/tsconfig.app.json")}:`,
  )
}, 60_000)

test("a client component with no file under app/components is HAMUR_E4607", async () => {
  const root = await app({})
  const adapter = (await import("./adapter.ts")).default
  const stub = adapter.clientComponent!.module({ name: "Chart", target: "client" })
  const id = join(root, ".hamur/client-components/Chart-client.ts")
  await mkdir(dirname(id), { recursive: true })
  await writeFile(id, stub.contents)
  await expect(Promise.resolve(compileStep(context(root)).transform(stub.contents, load(id)))).rejects.toThrow(
    "HAMUR_E4607 Chart.client: there is no app/components/**/Chart.client.ts file",
  )
}, 60_000)

test("a client component file that default-exports no @Component class is HAMUR_E4608", async () => {
  const root = await app({ "app/components/Chart.client.ts": "export default class Chart {}\n" })
  const adapter = (await import("./adapter.ts")).default
  const file = join(root, "app/components/Chart.client.ts")
  const stub = adapter.clientComponent!.module({ name: "Chart", target: "client", file })
  const id = join(root, ".hamur/client-components/Chart-client.ts")
  await mkdir(dirname(id), { recursive: true })
  await writeFile(id, stub.contents)
  await expect(Promise.resolve(compileStep(context(root)).transform(stub.contents, load(id)))).rejects.toThrow(
    "HAMUR_E4608 app/components/Chart.client.ts: a .client component must default-export a class with @Component",
  )
}, 60_000)

test("a source package is compiled with the options of its own tsconfig.json and the app with its own", async () => {
  const root = await appWithPackage()
  const step = compileStep(context(root))
  const page = await emitted(step, join(root, "app/pages/index.ts"))
  const fields = await emitted(step, join(root, "../fields/src/Fields.ts"))
  expect(page).toMatch(FIELD("note"))
  expect(fields).toContain("ɵɵdefineComponent")
  expect(fields).not.toMatch(FIELD("text"))
}, 120_000)

test("a linked component without a package tsconfig keeps the app's emit", async () => {
  const root = realpathSync(await appWithPackage())
  await rm(join(root, "../fields/tsconfig.json"))
  const fields = await emitted(compileStep(context(root)), join(root, "../fields/src/Fields.ts"))
  expect(fields).toContain("ɵɵdefineComponent")
  expect(fields).toMatch(FIELD("text"))
}, 120_000)

test("a package that lists @angular/core only in devDependencies fails the client build with HAMUR_E4612", async () => {
  const root = await appWithPackage({
    name: "fields-package",
    exports: { ".": "./src/index.ts" },
    devDependencies: { "@angular/core": "*" },
  })
  const step = compileStep({ ...context(root), target: "client" })
  const file = join(root, "../fields/src/Fields.ts")
  const error = await Promise.resolve(step.transform(await Bun.file(file).text(), load(file))).then(
    () => undefined,
    (thrown: unknown) => thrown,
  )
  expect((error as Error | undefined)?.message).toStartWith("HAMUR_E4612 fields-package: ")
  expect((error as Error).message).toContain("../fields/src/Fields.ts")
  expect((error as Error).message).toContain("peerDependencies")
}, 120_000)

test("a build error of the program is thrown once and the other modules go on unchanged", async () => {
  const root = await app({
    "app/pages/bad.ts": `import { Component } from "@angular/core"

@Component({ template: \`<div [foo]="1"></div>\` })
export default class Bad {}
`,
    "app/pages/other.ts": `import { Component } from "@angular/core"

@Component({ template: "<p></p>" })
export default class Other {}
`,
  })
  const step = compileStep(context(root))
  const bad = join(root, "app/pages/bad.ts")
  const other = join(root, "app/pages/other.ts")
  await expect(Promise.resolve(step.transform("", load(bad)))).rejects.toThrow("HAMUR_E4605")
  expect(await step.transform("", load(other))).toBeUndefined()
}, 60_000)

test("the HAMUR_E4612 path is relative to the real project root when the project is reached through a symlink", async () => {
  const root = await appWithPackage({
    name: "fields-package",
    exports: { ".": "./src/index.ts" },
    devDependencies: { "@angular/core": "*" },
  })
  const link = `${dirname(root)}-link`
  dirs.push(link)
  await symlink(dirname(root), link)
  const linked = join(link, "app")
  const step = compileStep({ ...context(linked), target: "client" })
  const file = join(link, "fields/src/Fields.ts")
  const error = await Promise.resolve(step.transform(await Bun.file(file).text(), load(file))).then(
    () => undefined,
    (thrown: unknown) => thrown,
  )
  expect((error as Error | undefined)?.message).toContain(" ../fields/src/Fields.ts has Angular decorators")
  expect((error as Error).message).toContain("../fields/package.json")
}, 120_000)

const ISLAND = `import { Component } from "@angular/core"

@Component({ template: "<p></p>" })
export default class Island {}
`

test("generated modules share parsed files with their pass and the server takes only the emit", async () => {
  const root = realpathSync(await app({ "app/pages/index.ts": ISLAND, ".hamur/svg/icon.ts": ISLAND }))
  const client = { ...context(root), target: "client" as const }
  const server = context(root)
  const files = await angularProgram(client)
  const parsed = sourcesOf(client)
  const lib = [...parsed.keys()].find((name) => name.endsWith("lib.es5.d.ts"))!
  const original = parsed.get(lib)?.file
  expect(original).toBeDefined()
  const icon = join(root, ".hamur/svg/icon.ts")
  const step = compileStep(client)
  const result = await step.transform(ISLAND, { ...load(icon), target: "client" })
  expect(result).toBeDefined()
  expect(parsed.has(icon)).toBe(true)
  expect(parsed.get(lib)?.file).toBe(original)
  expect(await angularProgram(server)).toBe(files)
  expect(sourcesOf(server).size).toBe(0)
  expect(await compileStep(server).transform(ISLAND, load(icon))).toEqual(result)
  expect(sourcesOf(server).size).toBe(0)
}, 60_000)

const rejection = (step: ReturnType<typeof compileStep>, file: string) =>
  Promise.resolve(step.transform("", load(file))).then(
    () => undefined,
    (thrown: unknown) => (thrown as Error).message,
  )

test("the program's roots are the folders `roots` gives less the files under `excluded`", async () => {
  const root = realpathSync(
    await app({
      "app/pages/index.ts": ISLAND,
      "app/islands/vue/store.ts": "export const broken: number = 'a'\n",
      "layers/base/app/pages/layer.ts": ISLAND,
    }),
  )
  const files = await angularProgram({
    ...context(root),
    roots: [join(root, "app"), join(root, "layers/base/app")],
    excluded: [join(root, "app/islands/vue")],
  })
  expect(files.has(join(root, "app/pages/index.ts"))).toBe(true)
  expect(files.has(join(root, "layers/base/app/pages/layer.ts"))).toBe(true)
  expect(files.has(join(root, "app/islands/vue/store.ts"))).toBe(false)
}, 60_000)

test("an island library's program holds its library folders, a layer's too, and no page of the app", async () => {
  const root = realpathSync(
    await app({
      "app/islands/angular/Accordion.ts": ISLAND,
      "layers/base/app/islands/angular/Badge.ts": ISLAND,
      "app/pages/index.ts": "export default function Page() {}\n",
    }),
  )
  const files = await angularProgram({
    ...context(root),
    roots: [join(root, "app/islands/angular"), join(root, "layers/base/app/islands/angular")],
    excluded: [],
  })
  expect(files.has(join(root, "app/islands/angular/Accordion.ts"))).toBe(true)
  expect(files.has(join(root, "layers/base/app/islands/angular/Badge.ts"))).toBe(true)
  expect(files.has(join(root, "app/pages/index.ts"))).toBe(false)
}, 60_000)

test("an island whose default export is a function fails the build", async () => {
  const root = await app({ "app/islands/angular/Accordion.ts": "export default function Accordion() {}\n" })
  const step = compileStep({ ...context(root), roots: [join(root, "app/islands/angular")], excluded: [] })
  expect(await rejection(step, join(root, "app/islands/angular/Accordion.ts"))).toContain(
    "app/islands/angular/Accordion.ts: the default export of an Angular island must be a class with @Component (found: function)",
  )
}, 60_000)

test("a template error in an island fails with HAMUR_E4605", async () => {
  const root = await app({
    "app/islands/angular/Bad.ts": `import { Component } from "@angular/core"

@Component({ template: '<div [foo]="1"></div>' })
export default class Bad {}
`,
  })
  const step = compileStep({ ...context(root), roots: [join(root, "app/islands/angular")], excluded: [] })
  const message = await rejection(step, join(root, "app/islands/angular/Bad.ts"))
  expect(message).toStartWith("HAMUR_E4605 ")
  expect(message).toContain("app/islands/angular/Bad.ts(3,")
}, 60_000)
