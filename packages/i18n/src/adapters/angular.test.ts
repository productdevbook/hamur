import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { createAppContext, createHead, createState } from "hamur/adapter"
import type { AdapterBuildContext, RenderContext } from "hamur/adapter"
import { withBase, type AppContext } from "hamur/app"
import { compileStep, linkStep } from "../../../adapter-angular/src/compile.ts"
import { i18n, routes } from "./test/runtime.ts"

const ADAPTER = resolve(import.meta.dir, "../../../adapter-angular")
const PACKAGE = resolve(import.meta.dir, "../..")

const HOSTS = `import { ApplicationRef, ChangeDetectorRef, Component, ElementRef, PendingTasks, inject } from "@angular/core"
import { TPipe } from "@hamur/i18n/angular"

export const seen: string[] = []

@Component({
  imports: [TPipe],
  template: \`<p id="case">{{ "home.hello" | t: args }}</p>\`,
})
export class MutatedArgsHost {
  readonly args = { name: "Ada" }

  constructor() {
    const done = inject(PendingTasks).add()
    const appRef = inject(ApplicationRef)
    const view = inject(ChangeDetectorRef)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    void (async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
      seen.push(host.textContent ?? "")
      this.args.name = "Grace"
      view.markForCheck()
      appRef.tick()
      seen.push(host.textContent ?? "")
    })().finally(done)
  }
}
`

const root = await mkdtemp(join(tmpdir(), "hamur-i18n-angular-"))
afterAll(() => rm(root, { recursive: true, force: true }))
await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
for (const entry of await readdir(join(ADAPTER, "node_modules")))
  if (!entry.startsWith(".")) await symlink(join(ADAPTER, "node_modules", entry), join(root, "node_modules", entry))
await symlink(PACKAGE, join(root, "node_modules/@hamur/i18n"))
await mkdir(join(root, "app"))
await writeFile(join(root, "app/hosts.ts"), HOSTS)

const build: AdapterBuildContext = {
  target: "server",
  dev: false,
  hmr: false,
  rootDir: root,
  buildDir: join(root, ".hamur"),
}
const compile = compileStep(build)
const link = linkStep(build)
const OWN =
  /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$|[\\/]i18n[\\/]src[\\/]adapters[\\/]angular(?!.*\.test\.ts$)[^\\/]*\.ts$|[\\/]hamur-i18n-angular-[^\\/]+[\\/]app[\\/].+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

Bun.plugin({
  name: "hamur-i18n-angular-test",
  setup(builder) {
    builder.onLoad({ filter: OWN }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await compile.transform(code, { id: path, loader: "ts", target: "server", dev: false })
      return out && typeof out === "object" ? { contents: out.code, loader: "js" } : { contents: code, loader: "ts" }
    })
    builder.onLoad({ filter: ANGULAR }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await link.transform(code, { id: path, loader: "js", target: "server", dev: false })
      return { contents: typeof out === "string" ? out : code, loader: "js" }
    })
  },
})

const { render } = await import("../../../adapter-angular/src/runtime/server.ts")
const hosts = (await import(join(root, "app/hosts.ts"))) as { MutatedArgsHost: unknown; seen: string[] }

async function rendered(component: unknown): Promise<string> {
  const app = Object.assign(
    createAppContext({ state: createState(), config: { public: {} } as AppContext["config"], head: createHead() }),
    { i18n },
  )
  const context = {
    url: new URL("http://localhost/fr"),
    route: { ...routes.fr, search: {} },
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: createHead(),
    app,
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = String((await render(context)).body)
  const inner = /<p id="case"[^>]*>([\s\S]*?)<\/p>/.exec(body)?.[1]
  if (inner === undefined) throw new Error(`the host did not render: ${body}`)
  return inner.replace(/<!--[\s\S]*?-->/g, "").trim()
}

test("the pipe t translates again when a field of its arguments object changes in place", async () => {
  expect(await rendered(hosts.MutatedArgsHost)).toBe("Bonjour Grace")
  expect(hosts.seen).toEqual(["Bonjour Ada", "Bonjour Grace"])
}, 60_000)
