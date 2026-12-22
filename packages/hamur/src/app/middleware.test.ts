import { expect, test } from "bun:test"
import type { ResolvedRoute } from "../adapter/types.ts"
import { createAppContext } from "./app.ts"
import { createDocumentCookieJar, useCookie } from "./cookie.ts"
import { createServerCookieJar } from "../runtime/cookie.ts"
import { createEvent } from "../server/event.ts"
import { decided } from "./deciding.ts"
import { createError, isHamurError } from "./error.ts"
import {
  abortNavigation,
  addRouteMiddleware,
  defineRouteMiddleware,
  hasRouteMiddleware,
  middlewareAdditions,
  runMiddleware,
  type Middleware,
  type MiddlewareContext,
  type MiddlewareRecord,
} from "./middleware.ts"
import { isRewrite, redirect, rewrite } from "./redirect.ts"
import { boundaryCatch, loadModules, type LazyRoute, type PageModule } from "./routes.ts"
import { createState } from "./state.ts"
import { createRouteContextValues } from "./route-context.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const to = {
  name: "x",
  path: "/x",
  fullPath: "/x",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
} satisfies ResolvedRoute
const context = (
  cookies?: ReturnType<typeof createServerCookieJar>,
  event?: ReturnType<typeof createEvent>,
): MiddlewareContext => {
  const state = createState()
  return {
    state,
    app: createAppContext({ state, config: {} as never, head: {} as never, ...(cookies ? { cookies } : {}) }),
    ...(event ? { event } : {}),
    context: createRouteContextValues(),
  }
}
const record = (name: string, fn: Middleware): MiddlewareRecord => ({ name, load: async () => ({ default: fn }) })

async function failure(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run()
  } catch (caught) {
    return caught
  }
  return undefined
}

test("module middleware run in order, then each page's meta.middleware parent first, each array in the order written", async () => {
  const calls: string[] = []
  const log = (name: string) => defineRouteMiddleware(() => void calls.push(name))
  const records = [record("modules/a.ts", log("module-a")), record("modules/b.ts", log("module-b"))]
  const modules = [{ meta: { middleware: [log("auth")] } }, {}, { meta: { middleware: [log("inline"), log("admin")] } }]
  expect(await runMiddleware(records, modules, to, undefined, context())).toBeUndefined()
  expect(calls).toEqual(["module-a", "module-b", "auth", "inline", "admin"])
})

test("a page with [a, b] under a folder config with [c] runs c, a, b", async () => {
  const calls: string[] = []
  const log = (name: string) => defineRouteMiddleware(() => void calls.push(name))
  const route: LazyRoute = {
    name: "admin",
    path: "/admin",
    children: [],
    component: async () => ({ default: "admin", meta: { middleware: [log("a"), log("b")] } }),
    folderConfig: [async () => ({ meta: { middleware: [log("c")] } })],
  }
  expect(await runMiddleware([], await loadModules([route]), to, undefined, context())).toBeUndefined()
  expect(calls).toEqual(["c", "a", "b"])
})

test("app/pages/_meta.ts middleware runs for every chain under it, a not-found page's parent chain included", async () => {
  const calls: string[] = []
  const root = defineRouteMiddleware((target) => void calls.push(`root ${target.path}`))
  const rootConfig = async () => ({ meta: { middleware: [root] } })
  const page = (name: string): LazyRoute => ({
    name,
    path: `/${name}`,
    children: [],
    component: async () => ({ default: name }),
    folderConfig: [rootConfig],
  })
  for (const name of ["about", "docs"]) {
    const route = { ...to, path: `/${name}/missing` }
    await runMiddleware([], await loadModules([page(name)]), route, undefined, context())
  }
  expect(calls).toEqual(["root /about/missing", "root /docs/missing"])
})

test("a returned or thrown redirect stops the chain", async () => {
  const calls: string[] = []
  const never = () => void calls.push("never")
  expect(
    await runMiddleware(
      [],
      [{ meta: { middleware: [() => redirect("/login", 307), never] } }],
      to,
      undefined,
      context(),
    ),
  ).toMatchObject({ to: "/login", status: 307 })
  const thrown = () => {
    throw redirect("/elsewhere")
  }
  expect(await runMiddleware([], [{ meta: { middleware: [thrown, never] } }], to, undefined, context())).toMatchObject({
    to: "/elsewhere",
    status: 302,
  })
  expect(calls).toEqual([])
})

test("middleware get to, from and ctx.state; a thrown error propagates", async () => {
  const state = createState({ user: "ada" })
  const from = { ...to, name: "prev", path: "/prev" }
  let seen: unknown[] = []
  await runMiddleware(
    [record("m", (t, f, ctx) => void (seen = [t.path, f?.path, ctx.state.get("user")]))],
    [],
    to,
    from,
    { ...context(), state },
  )
  expect(seen).toEqual(["/x", "/prev", "ada"])
  const failing = runMiddleware(
    [
      record("m", () => {
        throw createError({ status: 403 })
      }),
    ],
    [],
    to,
    undefined,
    { ...context(), state },
  )
  await expect(failing).rejects.toMatchObject({ status: 403 })
})

test("meta.middleware takes one function or an array of them, parent first", async () => {
  const calls: string[] = []
  const log = (name: string) => defineRouteMiddleware(() => void calls.push(name))
  const run = async (modules: PageModule[]) => {
    calls.length = 0
    expect(await runMiddleware([], modules, to, undefined, context())).toBeUndefined()
    return [...calls]
  }
  expect(await run([{ meta: { middleware: log("fn") } }])).toEqual(["fn"])
  expect(await run([{ meta: { middleware: [log("a"), log("fn")] } }])).toEqual(["a", "fn"])
  expect(await run([{ meta: { middleware: log("a") } }, { meta: { middleware: [log("auth")] } }])).toEqual([
    "a",
    "auth",
  ])
  expect(await run([{ meta: { middleware: undefined } }, {}])).toEqual([])
})

const chainOf = (meta: Record<string, unknown>): LazyRoute[] => [
  {
    name: "admin",
    path: "/admin",
    file: "/home/me/shop/app/pages/admin/index.tsx",
    component: async () => ({ default: "X", meta: meta as never }),
    children: [],
  },
]

test("a name in meta.middleware is a 500 naming the page and the name, before anything runs", async () => {
  const calls: string[] = []
  const records = [record("modules/g.ts", () => void calls.push("g"))]
  for (const value of ["auth", ["auth"], [() => void calls.push("fn"), "auth"]]) {
    const error = await failure(async () =>
      runMiddleware(records, await loadModules(chainOf({ middleware: value })), to, undefined, context()),
    )
    expect(isHamurError(error) && error.status).toBe(500)
    expect((error as Error).message).toBe(
      'meta.middleware of app/pages/admin/index.tsx is the name "auth"; import the middleware and pass the function',
    )
  }
  expect(calls).toEqual([])
})

test("a name in a folder config's middleware names the _meta.ts file, a root one's included", async () => {
  const named = async () => ({ meta: { middleware: ["auth"] as never } })
  const route: LazyRoute = {
    ...chainOf({})[0]!,
    folderConfig: [named],
    folderConfigFiles: ["app/pages/admin/_meta.ts"],
  }
  const message = (file: string) =>
    `meta.middleware of ${file} is the name "auth"; import the middleware and pass the function`
  const error = await failure(async () => runMiddleware([], await loadModules([route]), to, undefined, context()))
  expect((error as Error).message).toBe(message("app/pages/admin/_meta.ts"))
  const root: MiddlewareRecord = { name: "app/pages/_meta.ts", meta: true, load: named }
  const rootError = await failure(async () =>
    runMiddleware([root], await loadModules(chainOf({})), to, undefined, context()),
  )
  expect((rootError as Error).message).toBe(message("app/pages/_meta.ts"))
})

test("a root _meta.ts runs on every route, a route without folder configs included, after the module and run-time steps and once", async () => {
  const calls: string[] = []
  const log = (name: string) => defineRouteMiddleware((target) => void calls.push(`${name} ${target.path}`))
  const rootConfig = async () => ({ meta: { middleware: [log("root")] } })
  const records: MiddlewareRecord[] = [
    { name: "app/pages/_meta.ts", meta: true, load: rootConfig },
    { name: "layers/base/app/pages/_meta.ts", meta: true, load: async () => ({ meta: { middleware: log("layer") } }) },
    record("modules/track.ts", log("module")),
  ]
  const scanned: LazyRoute = {
    name: "admin",
    path: "/admin",
    children: [],
    component: async () => ({ default: "admin", meta: { middleware: [log("page")] } }),
    folderConfig: [rootConfig, async () => ({ meta: { middleware: [log("admin")] } })],
    folderConfigFiles: ["app/pages/_meta.ts", "app/pages/admin/_meta.ts"],
  }
  const listed: LazyRoute = { name: "home", path: "/", children: [], component: async () => ({ default: "home" }) }
  const ctx = context()
  addRouteMiddleware(log("added"), { app: ctx.app })
  await runMiddleware(records, await loadModules([scanned]), { ...to, path: "/admin" }, undefined, ctx)
  await runMiddleware(records, await loadModules([listed]), { ...to, path: "/" }, undefined, ctx)
  expect(calls).toEqual([
    "module /admin",
    "added /admin",
    "root /admin",
    "layer /admin",
    "admin /admin",
    "page /admin",
    "module /",
    "added /",
    "root /",
    "layer /",
  ])
})

test("a root _meta.ts step runs when the top route's boundary took a failure, as a module step does", async () => {
  const calls: string[] = []
  const log = (name: string) => defineRouteMiddleware(() => void calls.push(name))
  const chain: LazyRoute[] = [
    {
      name: "dash",
      path: "/dash",
      children: [],
      component: async () => ({ default: "dash", meta: { middleware: [log("page")] } }),
      error: async () => ({ default: "E" }),
    },
  ]
  const caught = boundaryCatch(chain)
  expect(caught.take(0, createError({ status: 404 }))).toBe(true)
  const root: MiddlewareRecord = {
    name: "app/pages/_meta.ts",
    meta: true,
    load: async () => ({ meta: { middleware: [log("root")] } }),
  }
  expect(
    await runMiddleware([root, record("g", log("module"))], await loadModules(chain), to, undefined, context(), caught),
  ).toBeUndefined()
  expect(calls).toEqual(["module", "root"])
})

test("any other meta.middleware is a 500 naming the page before anything runs", async () => {
  const calls: string[] = []
  const records = [record("modules/g.ts", () => void calls.push("g"))]
  for (const value of [3, {}, [() => {}, 3], null]) {
    const error = await failure(async () =>
      runMiddleware(records, await loadModules(chainOf({ middleware: value })), to, undefined, context()),
    )
    expect(isHamurError(error) && error.status).toBe(500)
    expect((error as Error).message).toBe(
      "Invalid meta.middleware in app/pages/admin/index.tsx: expected a function or an array of functions",
    )
  }
  expect(calls).toEqual([])
})

test("a module middleware without a default function fails with its file", async () => {
  const records: MiddlewareRecord[] = [{ name: "@acme/mod/src/guard.ts", load: async () => ({}) }]
  await expect(runMiddleware(records, [], to, undefined, context())).rejects.toThrow(
    diagnostic("HAMUR_E3041", "The default export of @acme/mod/src/guard.ts is not a middleware function"),
  )
})

test("ctx.app and ctx.event let a middleware read the request cookie on the server", async () => {
  const event = createEvent(new Request("http://localhost/", { headers: { cookie: "session=abc", "x-test": "yes" } }))
  let seen: unknown[] = []
  const m = record(
    "m",
    (_t, _f, ctx) =>
      void (seen = [useCookie("session", { app: ctx.app }).get(), ctx.event?.request.headers.get("x-test")]),
  )
  await runMiddleware([m], [], to, undefined, context(createServerCookieJar(event), event))
  expect(seen).toEqual(["abc", "yes"])
})

test("a thenable a middleware returns runs its query once on the server, and its answer counts", async () => {
  const event = createEvent(new Request("http://localhost/"))
  let queries = 0
  const query = Object.defineProperty({}, "then", {
    value(done: (answer: unknown) => void) {
      queries++
      done(false)
    },
  })
  const m = record("m", () => query as never)
  expect(await runMiddleware([m], [], to, undefined, context(createServerCookieJar(event), event))).toBe(false)
  expect(queries).toBe(1)
})

test("on the client ctx.app reads document.cookie and ctx.event is undefined", async () => {
  const doc = { cookie: "session=def" }
  let seen: unknown[] = []
  const m = record("m", (_t, _f, ctx) => void (seen = [useCookie("session", { app: ctx.app }).get(), ctx.event]))
  await runMiddleware([m], [], to, undefined, context(createDocumentCookieJar(doc)))
  expect(seen).toEqual(["def", undefined])
})

test("return false and return abortNavigation() stop the chain; true continues", async () => {
  for (const cancel of [() => false, () => abortNavigation()]) {
    const calls: string[] = []
    const records = [
      record("yes", () => (calls.push("yes"), true)),
      record("cancel", cancel),
      record("never", () => void calls.push("never")),
    ]
    expect(await runMiddleware(records, [], to, undefined, context())).toBe(false)
    expect(calls).toEqual(["yes"])
  }
})

test("abortNavigation with an argument throws a HamurError", () => {
  expect(abortNavigation()).toBe(false)
  let error: unknown
  try {
    abortNavigation("No")
  } catch (caught) {
    error = caught
  }
  expect(isHamurError(error) && error.message).toBe("No")
  expect(() => abortNavigation({ status: 403, message: "Denied" })).toThrow("Denied")
})

test("a throw a route boundary takes is the failing route's; the module steps and the steps of the routes above still run, the ones below do not", async () => {
  const calls: string[] = []
  const log = (name: string) => defineRouteMiddleware(() => void calls.push(name))
  const failure = createError({ status: 403 })
  const broken = () => {
    throw failure
  }
  const chain: LazyRoute[] = ["dash", "dash-broken", "dash-broken-x"].map((name) => ({
    name,
    path: `/${name}`,
    children: [],
    component: async () => ({}),
    error: async () => ({ default: "E" }),
  }))
  const modules = [
    { meta: { middleware: [log("parent")] } },
    { meta: { middleware: [broken, log("below")] } },
    { meta: { middleware: [log("below")] } },
  ]
  const caught = boundaryCatch(chain)
  expect(await runMiddleware([record("g", log("global"))], modules, to, undefined, context(), caught)).toBeUndefined()
  expect(caught.failure).toEqual({ index: 1, error: failure })
  expect(calls).toEqual(["global", "parent"])
})

test("a module middleware's throw is the leaf's, and a redirect after a caught throw still wins", async () => {
  const calls: string[] = []
  const chain: LazyRoute[] = ["dash", "dash-broken"].map((name) => ({
    name,
    path: `/${name}`,
    children: [],
    component: async () => ({}),
    error: async () => ({ default: "E" }),
  }))
  const records = [
    record("g", () => {
      throw new Error("global")
    }),
  ]
  const auth = () => (calls.push("auth"), redirect("/login"))
  const caught = boundaryCatch(chain)
  expect(
    await runMiddleware(records, [{ meta: { middleware: [auth] } }, {}], to, undefined, context(), caught),
  ).toMatchObject({ to: "/login" })
  expect(caught.failure?.index).toBe(1)
  expect(calls).toEqual(["auth"])
  const uncovered = boundaryCatch(chain.map(({ error: _error, ...rest }) => rest))
  await expect(runMiddleware(records, [{}, {}], to, undefined, context(), uncovered)).rejects.toThrow("global")
})

test("a middleware added in a plugin runs after the modules' on every run of its app and stops after its remover", async () => {
  const calls: string[] = []
  const ctx = context()
  const records = [record("modules/file.ts", () => void calls.push("file"))]
  const remove = addRouteMiddleware(() => void calls.push("track"), { app: ctx.app })
  addRouteMiddleware(() => void calls.push("anonymous"), { app: ctx.app })
  await runMiddleware(records, [{ meta: { middleware: [() => void calls.push("page")] } }], to, undefined, ctx)
  await runMiddleware(records, [], to, to, ctx)
  expect(calls).toEqual(["file", "track", "anonymous", "page", "file", "track", "anonymous"])
  calls.length = 0
  remove()
  remove()
  await runMiddleware(records, [], to, to, ctx)
  expect(calls).toEqual(["file", "anonymous"])
})

test("readsWait: false is of the function it returns, not of the one given, and another call takes it back", async () => {
  const app = context().app
  const login = () => redirect("/login")
  const free = defineRouteMiddleware(login, { readsWait: false })
  expect(free).not.toBe(login)
  expect(free.name).toBe("login")
  expect(defineRouteMiddleware(login)).toBe(login)
  expect(defineRouteMiddleware(login, { readsWait: true })).toBe(login)
  expect(defineRouteMiddleware(free, { readsWait: false })).toBe(free)
  const added = middlewareAdditions()
  addRouteMiddleware(free, { app })
  expect([hasRouteMiddleware([], app), middlewareAdditions()]).toEqual([false, added])
  expect(await runMiddleware([], [], to, undefined, { ...context(), app })).toMatchObject({ to: "/login" })
  for (const waiting of [login, defineRouteMiddleware(free), defineRouteMiddleware(free, { readsWait: true })]) {
    const other = context().app
    addRouteMiddleware(waiting, { app: other })
    expect(hasRouteMiddleware([], other)).toBe(true)
  }
  expect(middlewareAdditions()).toBe(added + 3)
})

test("the reads wait for a module's middleware unless its record says they need not", () => {
  const module = record("m", () => {})
  expect(hasRouteMiddleware([module])).toBe(true)
  expect(hasRouteMiddleware([{ ...module, readsWait: false }])).toBe(false)
  expect(hasRouteMiddleware([{ ...module, readsWait: false }, module])).toBe(true)
})

test("what was fetched ahead is of before a middleware, unless that says readsWait: false, whatever its record says", async () => {
  const before = decided()
  const run = async () => void (await Promise.resolve())
  await runMiddleware([record("m", defineRouteMiddleware(run, { readsWait: false }))], [], to, undefined, context())
  expect(decided()).toBe(before)
  await runMiddleware([{ ...record("m", run), readsWait: false }], [], to, undefined, context())
  expect(decided()).toBe(before + 2)
})

test("a request's additions never reach another request's app, and one may be a redirect", async () => {
  const calls: string[] = []
  const first = context()
  const second = context()
  addRouteMiddleware(() => void calls.push("first"), { app: first.app })
  await runMiddleware([], [], to, undefined, second)
  expect(calls).toEqual([])
  await runMiddleware([], [], to, undefined, first)
  expect(calls).toEqual(["first"])
  addRouteMiddleware(() => redirect("/login"), { app: second.app })
  expect(await runMiddleware([], [], to, undefined, second)).toMatchObject({ to: "/login" })
})

test("the errors of addRouteMiddleware", () => {
  const ctx = context()
  expect(() => addRouteMiddleware(() => {})).toThrow(
    diagnostic("HAMUR_E3019", "addRouteMiddleware() needs the app context on the server"),
  )
  expect(() => addRouteMiddleware("track" as never, { app: ctx.app })).toThrow(
    diagnostic("HAMUR_E3041", "The argument of addRouteMiddleware() is not a middleware function"),
  )
})

test("a returned or thrown rewrite stops the chain, as a redirect does", async () => {
  const calls: string[] = []
  const never = () => void calls.push("never")
  const returned = await runMiddleware(
    [],
    [{ meta: { middleware: [() => rewrite("/login", { status: 401 }), never] } }],
    to,
    undefined,
    context(),
  )
  expect(isRewrite(returned)).toBe(true)
  expect(returned).toMatchObject({ to: "/login", status: 401 })
  const thrown = () => {
    throw rewrite("/elsewhere")
  }
  expect(await runMiddleware([], [{ meta: { middleware: [thrown] } }], to, undefined, context())).toMatchObject({
    to: "/elsewhere",
  })
  expect(calls).toEqual([])
})
