import { afterAll, afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { createAppContext, createHead, createState } from "hamur/adapter"
import type { AdapterBuildContext, RenderContext } from "hamur/adapter"
import { withBase, type AppContext } from "hamur/app"
import { compileStep, linkStep } from "../../../adapter-angular/src/compile.ts"

const ADAPTER = resolve(import.meta.dir, "../../../adapter-angular")
const PACKAGE = resolve(import.meta.dir, "../..")

const HOSTS = `import { Component } from "@angular/core"
import { injectWebAuthn } from "@hamur/auth/angular"

@Component({ template: \`<p id="case">{{ keys }} {{ webAuthn.isSupported() }}</p>\` })
export class WebAuthnHost {
  readonly webAuthn = injectWebAuthn({ registerEndpoint: "/r", authenticateEndpoint: "/a" })
  readonly keys = Object.keys(this.webAuthn).sort().join(",")
}
`

const root = await mkdtemp(join(tmpdir(), "hamur-auth-webauthn-angular-"))
afterAll(() => rm(root, { recursive: true, force: true }))
await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
for (const entry of await readdir(join(ADAPTER, "node_modules")))
  if (!entry.startsWith(".")) await symlink(join(ADAPTER, "node_modules", entry), join(root, "node_modules", entry))
await symlink(PACKAGE, join(root, "node_modules/@hamur/auth"))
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
  /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$|[\\/]auth[\\/]src[\\/]adapters[\\/]angular(?!.*\.test\.ts$)[^\\/]*\.ts$|[\\/]hamur-auth-webauthn-angular-[^\\/]+[\\/]app[\\/].+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

Bun.plugin({
  name: "hamur-auth-webauthn-angular-test",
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
const { WebAuthnHost } = (await import(join(root, "app/hosts.ts"))) as { WebAuthnHost: unknown }

const host = globalThis as unknown as Record<string, unknown>

afterEach(() => {
  delete host.window
  delete host.PublicKeyCredential
})

const ROUTE = {
  name: "index",
  path: "/",
  fullPath: "/",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
}

async function html(): Promise<string> {
  const context = {
    url: new URL("http://localhost/"),
    route: ROUTE,
    tree: { components: [{ id: "page", component: WebAuthnHost }] },
    payload: {},
    head: createHead(),
    app: createAppContext({ state: createState(), config: { public: {} } as AppContext["config"], head: createHead() }),
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = String((await render(context)).body)
  const inner = /<p id="case"[^>]*>([\s\S]*?)<\/p>/.exec(body)?.[1]
  if (inner === undefined) throw new Error(`the host did not render: ${body}`)
  return inner.replace(/<!--[\s\S]*?-->/g, "").trim()
}

test("injectWebAuthn gives the three members and isSupported is false in the server render, so hydration agrees", async () => {
  expect(await html()).toBe("authenticate,isSupported,register false")
  host.window = { isSecureContext: true }
  host.PublicKeyCredential = function PublicKeyCredential() {}
  expect(await html()).toBe("authenticate,isSupported,register false")
}, 60_000)
