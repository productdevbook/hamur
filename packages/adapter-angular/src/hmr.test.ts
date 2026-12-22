import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import type { AdapterBuildContext, AdapterTransform, TransformContext } from "hamur/adapter"
import type { HamurConfig } from "hamur"
import { addAdapter, defineModule, type DevChange, type HamurContext } from "hamur/kit"
import { ADAPTER_CONTRACT } from "../../hamur/src/adapter/types.ts"
import { adapterContext } from "../../hamur/src/build/shared.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { kitState } from "../../hamur/src/kit/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const { angularDevProgram, compileStep, releaseDevProgram, setDevBaseURL } = await import("./compile.ts")

const FIXTURE = resolve(import.meta.dir, "../../../tests/fixtures/angular-compile")

const dirs: string[] = []
const contexts = new Set<HamurContext>()
const close = async (hamur: HamurContext) => {
  if (contexts.delete(hamur)) await hamur.hooks.callHook("close")
}
afterAll(async () => {
  for (const hamur of contexts) await close(hamur)
  for (const dir of dirs) {
    releaseDevProgram(dir, join(dir, ".hamur"))
    await rm(dir, { recursive: true, force: true })
  }
})

const context = (rootDir: string, extra: Partial<AdapterBuildContext> = {}): AdapterBuildContext => ({
  target: "client",
  dev: true,
  hmr: true,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
  ...extra,
})

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, text)
}

const COUNTER = {
  "app/pages/index.ts": `import { Component } from "@angular/core"
import { Counter } from "../components/counter"

@Component({ imports: [Counter], template: \`<h1>Home</h1><app-counter />\` })
export default class Home {}
`,
  "app/components/counter.ts": `import { Component, signal } from "@angular/core"

@Component({ selector: "app-counter", templateUrl: "./counter.html", styleUrl: "./counter.css" })
export class Counter {
  readonly count = signal(0)
}
`,
  "app/components/counter.html": `<p class="version">template v1</p>`,
  "app/components/counter.css": `.version { color: rgb(10, 20, 30); }`,
}

async function app(files: Record<string, string> = COUNTER): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-angular-hmr-"))
  dirs.push(root)
  await symlink(join(FIXTURE, "node_modules"), join(root, "node_modules"))
  for (const [file, text] of Object.entries(files)) await put(join(root, file), text)
  return root
}

async function emitted(step: AdapterTransform, file: string, target: "client" | "server" = "client"): Promise<string> {
  const load: TransformContext = { id: file, loader: "ts", target, dev: true }
  const result = await step.transform(await Bun.file(file).text(), load)
  if (!result || typeof result !== "object") throw new Error(`no emit for ${file}`)
  return result.code
}

/**
 * One app, and so one Angular program, for every test of this file, in this order: a program holds the workspace sources it
 * reaches, and CI's test workers were killed for memory with several alive.
 */
let sharedRoot: Promise<string> | undefined
const shared = () =>
  (sharedRoot ??= app({
    ...COUNTER,
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "angular", app: { baseURL: "/app/" } }))\n`,
  }))

test("_enableHmr emits Angular's initializer in the shape the rewrite reads, and the rewrite points it at the dev channel and app.baseURL", async () => {
  const root = await shared()
  const ctx = context(root)
  const counter = join(root, "app/components/counter.ts")
  setDevBaseURL(ctx.rootDir, ctx.buildDir, "/app/")

  const raw = (await angularDevProgram(ctx).load(realpathSync(counter)))!.code
  expect(raw).toMatch(/const id = "[^"]*%40Counter"/)
  expect(raw).toMatch(/function Counter_HmrLoad\(t\)/)
  expect(raw).toMatch(
    /import\(\/\*\s*@vite-ignore\s*\*\/\s*i0\.ɵɵgetReplaceMetadataURL\(id,\s*t,\s*import\.meta\.url\)\)/,
  )
  expect(raw).toMatch(/ɵɵreplaceMetadata\(Counter,\s*m\.default,/)
  expect(raw).toMatch(/Counter_HmrLoad\(Date\.now\(\)\)/)
  expect(raw).toMatch(/import\.meta\.hot\s*&&\s*import\.meta\.hot\.on\("angular:component-update",/)

  const client = await emitted(compileStep(ctx), counter)
  expect(client).not.toMatch(/import\.meta\.(hot|url)\b/)
  expect(client).toContain(`ɵhamurNgOn("angular:component-update",`)
  expect(client).toMatch(/ɵɵgetReplaceMetadataURL\(id,\s*t,\s*new URL\("\/app\/", location\.href\)\.href\)/)
  expect(client).toContain(`import { onDevEvent as ɵhamurOnDevEvent } from "hamur/app";`)
  expect(client).toContain("Counter_HmrLoad(Date.now())")

  const server = await emitted(compileStep(context(root, { target: "server" })), counter, "server")
  expect(server).not.toContain("Counter_HmrLoad(Date.now())")
  expect(server).not.toContain("hamur/app")

  const core = (await import(Bun.resolveSync("@angular/core", FIXTURE))) as Record<string, unknown>
  const url = core["ɵɵgetReplaceMetadataURL"] as (id: string, timestamp: number, base: string) => string
  expect(url("app%2Fx.ts%40X", 7, "http://localhost/app/")).toBe(
    "http://localhost/app/@ng/component?c=app%2Fx.ts%40X&t=7",
  )
  const replace = core["ɵɵreplaceMetadata"] as (...args: unknown[]) => unknown
  expect(typeof replace).toBe("function")
  expect(replace.length).toBe(4)
}, 120_000)

test("a templateUrl or styleUrl edit changes the version of the component that reads it, lists it as a dependent and gives its update module", async () => {
  const root = await shared()
  const ctx = context(root)
  const step = compileStep(ctx)
  const program = angularDevProgram(ctx)
  const counter = join(root, "app/components/counter.ts")
  const index = join(root, "app/pages/index.ts")
  const html = join(root, "app/components/counter.html")
  const css = join(root, "app/components/counter.css")

  await emitted(step, counter)
  const before = step.version!(counter)
  expect(before).toContain(realpathSync(html))
  expect(before).toContain(realpathSync(css))
  expect(step.version!(index)).toBe("")
  expect(program.dependentsOf(html)).toEqual([realpathSync(counter)])
  expect(program.dependentsOf(index)).toEqual([])

  await Bun.sleep(5)
  await put(html, `<p class="version">template v2</p>`)
  expect(step.version!(counter)).not.toBe(before)
  const template = await program.hotUpdate(html)
  expect(template.reload).toEqual([])
  expect(template.updates).toHaveLength(1)
  expect(template.updates[0]!.id).toMatch(/^[^@]*%40Counter$/)
  expect(template.updates[0]!.code).toContain("template v2")
  expect(template.updates[0]!.code).toContain("Counter_UpdateMetadata")
  expect(await emitted(step, counter)).toContain("template v2")

  await put(css, `.version { color: rgb(200, 100, 50); }`)
  const style = await program.hotUpdate(css)
  expect(style.updates.map((update) => update.id)).toEqual([template.updates[0]!.id])
  expect(style.updates[0]!.code).toContain("rgb(200, 100, 50)")

  expect(await program.hotUpdate(counter)).toEqual({ updates: [], reload: [] })
}, 120_000)

test("a template error in a templateUrl file throws for its component with the template's file, line, column and NG8002, reloads it instead of updating, and the fix reloads it once more", async () => {
  const root = await shared()
  const ctx = context(root)
  const step = compileStep(ctx)
  const program = angularDevProgram(ctx)
  const counter = join(root, "app/components/counter.ts")
  const html = join(root, "app/components/counter.html")
  await emitted(step, counter)

  await put(html, `<p class="version">template v1</p>\n<div [foo]="1"></div>`)
  expect(await program.hotUpdate(html)).toEqual({ updates: [], reload: [realpathSync(counter)] })
  const error = await emitted(step, counter).then(
    () => undefined,
    (thrown: unknown) => thrown,
  )
  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toContain("app/components/counter.html(2,")
  expect((error as Error).message).toContain("error NG8002")
  expect(await emitted(step, join(root, "app/pages/index.ts"))).toContain("Home")

  await put(html, `<p class="version">template fixed</p>`)
  const fixed = await program.hotUpdate(html)
  expect(fixed.reload).toEqual([realpathSync(counter)])
  expect(fixed.updates[0]!.code).toContain("template fixed")
  expect(await emitted(step, counter)).toContain("template fixed")

  await put(html, `<p class="version">template again</p>`)
  expect((await program.hotUpdate(html)).reload).toEqual([])
}, 120_000)

async function devContext(overrides: HamurConfig = {}) {
  const root = await shared()
  const hamur = await createContext({ rootDir: root, dev: true, overrides })
  contexts.add(hamur)
  const sent: string[] = []
  kitState(hamur).devChannel.broadcast = (text) => void sent.push(text)
  const change = (file: string): DevChange => ({
    type: "change",
    file,
    relative: file.slice(root.length + 1),
    reload: false,
    rebuildServer: false,
    dependents: [],
  })
  return { root, hamur, sent, change }
}

test("the adapter's hooks serve /@ng/component and send angular:component-update for a template edit, with the URL under app.baseURL", async () => {
  const { root, hamur, sent, change } = await devContext()
  const step = hamur.adapter.transforms!(adapterContext(hamur, "client"))[0]!
  const entry = kitState(hamur).devHandlers.find((handler) => handler.route === "/@ng/component")
  expect(entry?.adapter).toBe("@hamur/adapter-angular")
  const handler = entry!.handler
  const counter = join(root, "app/components/counter.ts")
  const html = join(root, "app/components/counter.html")
  expect(await emitted(step, counter)).toContain(`new URL("/app/", location.href).href`)

  await put(html, `<p class="version">template v2</p>`)
  const edit = change(html)
  await hamur.hooks.callHook("dev:change", edit)
  expect(edit.dependents).toEqual([])
  expect(sent).toHaveLength(1)
  const message = JSON.parse(sent[0]!) as { type: string; event: string; data: { id: string; timestamp: number } }
  expect(message.type).toBe("custom")
  expect(message.event).toBe("angular:component-update")
  expect(message.data.id).toMatch(/%40Counter$/)
  expect(typeof message.data.timestamp).toBe("number")

  const response = await handler(
    new Request(`http://localhost/app/@ng/component?c=${message.data.id}&t=${message.data.timestamp}`),
  )
  expect(response?.status).toBe(200)
  expect(response?.headers.get("content-type")).toBe("text/javascript")
  expect(response?.headers.get("cache-control")).toBe("no-store")
  expect(await response!.text()).toContain("template v2")

  const none = await handler(new Request("http://localhost/app/@ng/component?c=app%2Fnone.ts%40None&t=1"))
  expect(await none!.text()).toBe("")
  expect(await handler(new Request("http://localhost/app/@ng/component"))).toBeUndefined()
  expect(
    await handler(new Request(`http://localhost/app/@ng/component?c=${message.data.id}`, { method: "POST" })),
  ).toBeUndefined()

  await hamur.hooks.callHook("dev:change", change(counter))
  expect(sent).toHaveLength(1)
}, 120_000)

test("with devServer.hmr off the hooks add no handler, send nothing, list the component of an edited template as a dependent and drop the program on close", async () => {
  const { root, hamur, sent, change } = await devContext({ devServer: { hmr: false } })
  const step = hamur.adapter.transforms!(adapterContext(hamur, "client"))[0]!
  expect(kitState(hamur).devHandlers.some((handler) => handler.route === "/@ng/component")).toBe(false)
  const counter = join(root, "app/components/counter.ts")
  const html = join(root, "app/components/counter.html")
  await emitted(step, counter)

  await put(html, `<p class="version">template off</p>`)
  const edit = change(html)
  await hamur.hooks.callHook("dev:change", edit)
  expect(edit.dependents).toEqual([realpathSync(counter)])
  expect(sent).toEqual([])
  expect(await emitted(step, counter)).toContain("template off")

  await close(hamur)
  await put(html, `<p class="version">template closed</p>`)
  const closed = change(html)
  await hamur.hooks.callHook("dev:change", closed)
  expect(closed.dependents).toEqual([])
}, 120_000)

test("in an app of another library the hooks add no handler, and an edited template of an Angular island lists its component as a dependent and sends nothing", async () => {
  const root = await shared()
  const plain = join(root, "plain-adapter.ts")
  await put(
    plain,
    `export default { name: "plain", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "", serverEntry: "", peers: [] }\n`,
  )
  const note = join(root, "app/islands/angular/Note.ts")
  const html = join(root, "app/islands/angular/note.html")
  await put(html, `<p>island v1</p>`)
  await put(
    note,
    `import { Component } from "@angular/core"

@Component({ templateUrl: "./note.html" })
export default class Note {}
`,
  )
  const { hamur, sent, change } = await devContext({
    framework: "plain",
    use: [defineModule({ meta: { name: "plain" }, setup: () => addAdapter({ name: "plain", from: plain }) })()],
    experimental: { islandLibraries: ["angular"] },
  })
  expect(hamur.adapter.name).toBe("plain")
  expect(kitState(hamur).devHandlers.some((handler) => handler.route === "/@ng/component")).toBe(false)
  const angular = hamur.islandLibraries![0]!
  const step = angular.transforms!(adapterContext(hamur, "client", true, angular))[0]!
  expect(await emitted(step, note)).toContain("island v1")

  await put(html, `<p>island v2</p>`)
  const edit = change(html)
  await hamur.hooks.callHook("dev:change", edit)
  expect(edit.dependents).toEqual([realpathSync(note)])
  expect(sent).toEqual([])
  expect(await emitted(step, note)).toContain("island v2")
}, 120_000)

test("ɵresetCompiledComponents forgets the component ids, so a class evaluated again before a reload does not warn NG0912", async () => {
  const core = (await import(Bun.resolveSync("@angular/core", FIXTURE))) as Record<string, unknown>
  const reset = core["ɵresetCompiledComponents"] as () => void
  expect(typeof reset).toBe("function")
  expect(reset.length).toBe(0)
})
