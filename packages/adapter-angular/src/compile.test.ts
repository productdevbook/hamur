import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import type { AdapterBuildContext, TransformContext } from "hamur/adapter"

const { angularProgram, compileStep, linkStep } = await import("./compile.ts")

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
