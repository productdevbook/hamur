import { expect, test } from "bun:test"
import { keepImports, keepsImports } from "../shared/memo-import.ts"
import type { ResolvedRoute } from "../adapter/types.ts"
import { createAppContext, type AppContext } from "./app.ts"
import { createHead } from "./head.ts"
import {
  definePlugin,
  pluginsRan,
  runAppPlugins,
  type AppPluginObject,
  type AppPluginRecord,
  type ProvidesOf,
} from "./plugin.ts"
import { createState } from "./state.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const app = () =>
  createAppContext({
    state: createState(),
    config: { public: { api: "/api", theme: "dark" } },
    head: createHead(),
  })
type Provided = AppContext & Record<string, unknown>
const record = (name: string, plugin: unknown, file?: string): AppPluginRecord => ({
  name,
  ...(file ? { file } : {}),
  load: async () => ({ default: plugin }),
})
const modulePlugin = (name: string, plugin: unknown, file: string): AppPluginRecord => ({
  ...record(name, plugin, file),
  module: true,
})
const route: ResolvedRoute = {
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

test("plugins run one after another in list order, async ones awaited, and app:created comes last", async () => {
  const calls: string[] = []
  const context = app()
  context.hooks.hook("app:created", () => void calls.push("app:created"))
  await runAppPlugins(
    [
      record(
        "slow",
        definePlugin(async () => {
          await Bun.sleep(5)
          calls.push("slow")
        }),
      ),
      record(
        "fast",
        definePlugin(() => void calls.push("fast")),
      ),
    ],
    context,
  )
  expect(calls).toEqual(["slow", "fast", "app:created"])
})

test("no plugins: app:created is called once and no plugin is listed as run", async () => {
  const calls: unknown[] = []
  const context = app()
  context.hooks.hook("app:created", (created) => void calls.push(created))
  await runAppPlugins([], context)
  await runAppPlugins([], context, false)
  expect(calls).toEqual([context])
  expect(pluginsRan(context)).toEqual([])
})

test("a plugin gets the app context with state, config, head and hooks", async () => {
  let seen: AppContext | undefined
  const context = app()
  await runAppPlugins([record("look", (value: AppContext) => void (seen = value))], context)
  expect(seen).toBe(context)
  expect(Object.keys(context).sort()).toEqual(["asyncData", "config", "head", "hooks", "modulePayload", "state"])
  expect(context.config).toEqual({ public: { api: "/api", theme: "dark" } })
})

test("provide puts values on the app context, and a later plugin sees them", async () => {
  const context = app()
  const track = () => "tracked"
  let later: unknown
  await runAppPlugins(
    [
      record("a", () => ({ provide: { track } })),
      record("b", (value: AppContext) => void (later = (value as Provided).track)),
    ],
    context,
  )
  expect((context as Provided).track).toBe(track)
  expect(later).toBe(track)
})

test("a provide key the app context already has is an error naming the plugin", async () => {
  await expect(runAppPlugins([record("bad", () => ({ provide: { state: 1 } }))], app())).rejects.toThrow(
    diagnostic("HAMUR_E3053", 'App plugin "bad" provides "state", which the app context already has'),
  )
})

test("a default export that is neither a function nor an object is an error naming the plugin", async () => {
  await expect(runAppPlugins([record("empty", undefined)], app())).rejects.toThrow(
    diagnostic("HAMUR_E3049", 'The default export of app plugin "empty" is not a plugin; wrap it in definePlugin()'),
  )
})

test("two parallel plugins run at the same time, and app:created waits for both", async () => {
  const events: string[] = []
  const context = app()
  context.hooks.hook("app:created", () => void events.push("app:created"))
  const slow = (name: string) =>
    definePlugin({
      name,
      parallel: true,
      async setup() {
        events.push(`${name}:start`)
        await Bun.sleep(10)
        events.push(`${name}:end`)
      },
    })
  await runAppPlugins([record("a", slow("a")), record("b", slow("b"))], context)
  expect(events.slice(0, 2).sort()).toEqual(["a:start", "b:start"])
  expect(events.slice(2, 4).sort()).toEqual(["a:end", "b:end"])
  expect(events[4]).toBe("app:created")
})

test("dependsOn waits for a parallel plugin, wherever the dependent sits in the list", async () => {
  const calls: string[] = []
  await runAppPlugins(
    [
      record("b", definePlugin({ dependsOn: ["a"], setup: () => void calls.push("b") })),
      record(
        "a",
        definePlugin({
          parallel: true,
          async setup() {
            await Bun.sleep(20)
            calls.push("a")
          },
        }),
      ),
      record(
        "c",
        definePlugin(() => void calls.push("c")),
      ),
    ],
    app(),
  )
  expect(calls).toEqual(["a", "b", "c"])
})

test("an order: -10 module plugin runs before the app's first plugin; equal orders keep the list order", async () => {
  const calls: string[] = []
  const push = (name: string) => () => void calls.push(name)
  await runAppPlugins(
    [
      record("module", push("module")),
      record("app-a", push("app-a")),
      record("app-b", push("app-b")),
      record("early", definePlugin({ order: -10, setup: push("early") })),
    ],
    app(),
  )
  expect(calls).toEqual(["early", "module", "app-a", "app-b"])
})

test("a plugin that depends on another runs after it, whatever order their names sort in", async () => {
  const calls: string[] = []
  const push = (name: string) => () => void calls.push(name)
  await runAppPlugins(
    [
      record("analytics", definePlugin({ dependsOn: ["auth"], setup: push("analytics") })),
      record("auth", definePlugin({ setup: push("auth") })),
    ],
    app(),
  )
  expect(calls).toEqual(["auth", "analytics"])
})

test("every hooks object is registered before the first setup, so a hooks plugin gets the first page:finish", async () => {
  const seen: string[] = []
  await runAppPlugins(
    [
      record(
        "first",
        definePlugin(async (context) => void (await context.hooks.callHook("page:finish", route))),
      ),
      record("later", definePlugin({ hooks: { "page:finish": (to) => void seen.push(to.path) } })),
    ],
    app(),
  )
  expect(seen).toEqual(["/"])
})

test("a plugin object's setup provides like the function form", async () => {
  const context = app()
  await runAppPlugins(
    [record("a", definePlugin({ name: "tracker", setup: () => ({ provide: { track: 1 } }) }))],
    context,
  )
  expect((context as Provided).track).toBe(1)
})

test("a dependsOn name no plugin has fails at start", async () => {
  await expect(runAppPlugins([record("b", definePlugin({ dependsOn: ["x"] }))], app())).rejects.toThrow(
    diagnostic("HAMUR_E3051", 'App plugin "b" depends on "x", which is not registered'),
  )
})

test("plugins that depend on each other fail at start, naming the cycle", async () => {
  const plugins = [record("a", definePlugin({ dependsOn: ["b"] })), record("b", definePlugin({ dependsOn: ["a"] }))]
  await expect(runAppPlugins(plugins, app())).rejects.toThrow(
    diagnostic("HAMUR_E3052", "App plugins depend on each other: a → b → a"),
  )
})

test("two plugins of one name fail at start, naming both files", async () => {
  const plugins = [
    record(
      "a",
      definePlugin(() => {}),
      "app/plugins/a.ts",
    ),
    record("other", definePlugin({ name: "a" }), "layers/base/app/plugins/other.ts"),
  ]
  await expect(runAppPlugins(plugins, app())).rejects.toThrow(
    diagnostic("HAMUR_E3050", 'Two app plugins are named "a": app/plugins/a.ts and layers/base/app/plugins/other.ts'),
  )
})

test("two module plugins with one file name and no name set run, as long as nothing depends on that name", async () => {
  const calls: string[] = []
  await runAppPlugins(
    [
      modulePlugin("plugin", () => void calls.push("i18n"), "i18n/plugin.ts"),
      modulePlugin("plugin", () => void calls.push("auth"), "auth/plugin.ts"),
    ],
    app(),
  )
  expect(calls).toEqual(["i18n", "auth"])
})

test("two app plugins of one file name fail at start even without a name set", async () => {
  const plugins = [
    record("auth", () => {}, "app/plugins/auth.ts"),
    record("auth", () => {}, "app/plugins/auth.client.ts"),
  ]
  await expect(runAppPlugins(plugins, app())).rejects.toThrow(
    diagnostic("HAMUR_E3050", 'Two app plugins are named "auth": app/plugins/auth.ts and app/plugins/auth.client.ts'),
  )
})

test("a dependsOn name of a plugin that runs only on the other side is skipped on this side", async () => {
  const calls: string[] = []
  await runAppPlugins(
    [
      { name: "consent" },
      record("analytics", definePlugin({ dependsOn: ["consent"], setup: () => void calls.push("analytics") })),
    ],
    app(),
  )
  expect(calls).toEqual(["analytics"])
})

test("a later plugin's duplicate provide key is blamed on the later plugin, whichever finishes first", async () => {
  const plugins = [
    record(
      "slow",
      definePlugin({
        parallel: true,
        async setup() {
          await Bun.sleep(20)
          return { provide: { track: 1 } }
        },
      }),
    ),
    record("fast", definePlugin({ parallel: true, setup: () => ({ provide: { track: 2 } }) })),
  ]
  await expect(runAppPlugins(plugins, app())).rejects.toThrow(
    diagnostic("HAMUR_E3053", 'App plugin "fast" provides "track", which the app context already has'),
  )
})

test("plugins that fail together are thrown as one AggregateError", async () => {
  const one = new Error("one")
  const two = new Error("two")
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const failing = (error: Error) =>
    definePlugin({
      parallel: true,
      async setup() {
        await gate
        throw error
      },
    })
  const plugins = [
    record("a", failing(one)),
    record("b", failing(two)),
    record(
      "c",
      definePlugin(() => (release(), Bun.sleep(30))),
    ),
  ]
  const error = await runAppPlugins(plugins, app()).then(
    () => undefined,
    (raw: unknown) => raw,
  )
  expect(error).toBeInstanceOf(AggregateError)
  expect((error as AggregateError).errors).toEqual([one, two])
})

test("a rejected parallel plugin fails start, and no plugin starts after it", async () => {
  const calls: string[] = []
  const context = app()
  context.hooks.hook("app:created", () => void calls.push("app:created"))
  const plugins = [
    record("broken", definePlugin({ parallel: true, setup: () => Promise.reject(new Error("tracker down")) })),
    record(
      "slow",
      definePlugin(async () => {
        await Bun.sleep(10)
        calls.push("slow")
      }),
    ),
    record(
      "after",
      definePlugin(() => void calls.push("after")),
    ),
    record("needs", definePlugin({ dependsOn: ["broken"], setup: () => void calls.push("needs") })),
  ]
  await expect(runAppPlugins(plugins, context)).rejects.toThrow("tracker down")
  expect(calls).toEqual([])
})

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <_T extends true>() => {}

test("an untyped plugin provides nothing, so it leaves the app context alone", () => {
  const untyped = () => {}
  const empty = definePlugin(() => {})
  const object = { setup() {} }
  const typed = definePlugin(() => ({ provide: { track: (event: string) => event } }))
  same<Equal<ProvidesOf<typeof untyped>, {}>>()
  same<Equal<ProvidesOf<typeof empty>, {}>>()
  same<Equal<ProvidesOf<typeof object>, {}>>()
  same<Equal<ProvidesOf<typeof typed>, { track: (event: string) => string }>>()
  interface Merged extends ProvidesOf<typeof untyped>, ProvidesOf<typeof typed> {}
  const merged = {} as AppContext & Merged
  same<Equal<typeof merged.state, AppContext["state"]>>()
  expect(typeof merged).toBe("object")
})

test("a prepared plugin reads hooks once for each app", async () => {
  const prior = keepsImports()
  let reads = 0
  const created: number[] = []
  const scheduled: number[] = []
  const plugin: AppPluginObject = {
    get parallel() {
      scheduled.push(created.length)
      return false
    },
    get hooks() {
      const current = ++reads
      return { "app:created": () => void created.push(current) }
    },
  }
  const records = [record("live", plugin)]
  keepImports(true)
  try {
    await runAppPlugins(records, app())
    plugin.setup = () => void created.push(0)
    await runAppPlugins(records, app())
    expect(reads).toBe(2)
    expect(created).toEqual([1, 0, 2])
    expect(scheduled).toEqual([0, 1])
  } finally {
    keepImports(prior)
  }
})
