import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { createAppContext, createHead, createState } from "hamur/adapter"
import type { AdapterBuildContext, RenderContext } from "hamur/adapter"
import { withBase, type AppContext } from "hamur/app"
import { compileStep, linkStep } from "../../../adapter-angular/src/compile.ts"
import type { PublicUserSession } from "../index.ts"
import { authStore } from "../runtime/store.ts"

const ADAPTER = resolve(import.meta.dir, "../../../adapter-angular")
const PACKAGE = resolve(import.meta.dir, "../..")

const HOSTS = `import { Component } from "@angular/core"
import { AuthState, injectUserSession } from "@hamur/auth/angular"

const nameOf = (user: unknown): string => (user as { name?: string } | null)?.name ?? "nobody"

@Component({
  template: \`<p id="case">{{ session.ready() }} {{ session.loggedIn() }} {{ nameOf(session.user()) }}</p>\`,
})
export class SessionHost {
  readonly session = injectUserSession()
  readonly nameOf = nameOf
}

@Component({
  imports: [AuthState],
  template: \`<div id="case"><hamur-auth-state #auth><span placeholder>Loading</span>@if (auth.loggedIn()) {<b>{{ nameOf(auth.user()) }}</b>} @else {<i>Signed out</i>}</hamur-auth-state></div>\`,
})
export class AuthStateHost {
  readonly nameOf = nameOf
}
`

const root = await mkdtemp(join(tmpdir(), "hamur-auth-angular-"))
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
  /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$|[\\/]auth[\\/]src[\\/]adapters[\\/]angular(?!.*\.test\.ts$)[^\\/]*\.ts$|[\\/]hamur-auth-angular-[^\\/]+[\\/]app[\\/].+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

Bun.plugin({
  name: "hamur-auth-angular-test",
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
const hosts = (await import(join(root, "app/hosts.ts"))) as { SessionHost: unknown; AuthStateHost: unknown }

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

/** An app context whose module payload holds `session` under `auth`; `undefined` leaves the entry out, as when the server did not read it. */
function appWith(session: PublicUserSession | null | undefined): AppContext {
  return createAppContext({
    state: createState(),
    config: { public: {} } as AppContext["config"],
    head: createHead(),
    modulePayload: session === undefined ? {} : { auth: { session } },
  })
}

async function rendered(component: unknown, app: AppContext): Promise<string> {
  const context = {
    url: new URL("http://localhost/"),
    route: ROUTE,
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: createHead(),
    app,
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = String((await render(context)).body)
  const inner = /<(p|div) id="case"[^>]*>([\s\S]*?)<\/\1>/.exec(body)?.[2]
  if (inner === undefined) throw new Error(`the host did not render: ${body}`)
  return inner
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/ (?:ngh|_ng(?:host|content)-[\w-]+)(?:="[^"]*")?/g, "")
    .trim()
}

test("injectUserSession reads the session the server render put in the payload", async () => {
  expect(await rendered(hosts.SessionHost, appWith({ user: { name: "ada" } } as PublicUserSession))).toBe(
    "true true ada",
  )
  expect(await rendered(hosts.SessionHost, appWith(null))).toBe("true false nobody")
  expect(await rendered(hosts.SessionHost, appWith(undefined))).toBe("false false nobody")
}, 60_000)

test("the listener is added with the component and removed when the application is destroyed", async () => {
  const app = appWith({ user: { name: "ada" } } as PublicUserSession)
  const store = authStore(app)
  const subscribe = store.subscribe
  let listeners = 0
  let most = 0
  store.subscribe = (listener) => {
    most = Math.max(most, ++listeners)
    const stop = subscribe(listener)
    return () => {
      listeners--
      stop()
    }
  }
  await rendered(hosts.SessionHost, app)
  expect(most).toBe(1)
  expect(listeners).toBe(0)
}, 60_000)

test("each render reads its own request's session, nothing is kept from the render before", async () => {
  const ada = appWith({ user: { name: "ada" } } as PublicUserSession)
  const lines: string[] = []
  for (const app of [
    ada,
    appWith(null),
    appWith({ user: { name: "grace" } } as PublicUserSession),
    appWith(undefined),
    ada,
  ])
    lines.push(await rendered(hosts.SessionHost, app))
  expect(lines).toEqual([
    "true true ada",
    "true false nobody",
    "true true grace",
    "false false nobody",
    "true true ada",
  ])
}, 60_000)

test("AuthState shows the placeholder until the session is read, then its content over loggedIn", async () => {
  const user = await rendered(hosts.AuthStateHost, appWith({ user: { name: "ada" } } as PublicUserSession))
  expect(user).toContain("<b>ada</b>")
  expect(user).not.toContain("Loading")
  expect(user).not.toContain("Signed out")

  const out = await rendered(hosts.AuthStateHost, appWith(null))
  expect(out).toContain("<i>Signed out</i>")
  expect(out).not.toContain("Loading")
  expect(out).not.toContain("<b>")

  const unread = await rendered(hosts.AuthStateHost, appWith(undefined))
  expect(unread).toContain("Loading")
  expect(unread).not.toContain("Signed out")
  expect(unread).not.toContain("<b>")
}, 60_000)
