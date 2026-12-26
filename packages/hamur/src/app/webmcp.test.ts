import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { AppContext } from "./app.ts"
import type { AppHooks } from "./hooks.ts"
import type { ResolvedRoute } from "../adapter/types.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../server/standard-schema.ts"
import { defineTool, type ToolDefinition, type ToolInputSchema } from "./tool.ts"
import { installTools, registerPageTools, useTools, type PageToolModules, type ToolRecord } from "./webmcp.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

export type Registered = { tool: Record<string, any>; signal: AbortSignal; options: Record<string, any> }
export type FakeModelContext = EventTarget & {
  registerTool(tool: Record<string, any>, options: { signal: AbortSignal; exposedTo?: string[] }): Promise<void>
  getTools(): Promise<Array<Record<string, any>>>
  executeTool(tool: Record<string, any>, input: object): Promise<string>
}

const globals = globalThis as Record<string, any>
let registered: Registered[]
let rejectWith: Map<string, Error>
let errors: ReturnType<typeof spyOn>

function modelContext(): FakeModelContext {
  const target = new EventTarget()
  return Object.assign(target, {
    getTools: async () =>
      registered.map((entry) => ({
        name: entry.tool.name,
        description: entry.tool.description,
        title: entry.tool.title ?? null,
        annotations: entry.tool.annotations ?? null,
      })),
    executeTool: async (tool: Record<string, any>, input: object) => JSON.stringify({ ran: tool.name, input }),
    registerTool(tool: Record<string, any>, options: { signal: AbortSignal; exposedTo?: string[] }) {
      registered.push({ tool, signal: options.signal, options })
      target.dispatchEvent(new Event("toolchange"))
      const reason = rejectWith.get(tool.name)
      return reason ? Promise.reject(reason) : Promise.resolve()
    },
  })
}

const makeApp = () => ({ hooks: createHooks<AppHooks>() }) as unknown as AppContext
const mount = (app: AppContext) => app.hooks.callHook("app:mounted", app)
const record = (name: string, tool: Partial<ToolDefinition<any, any>> = {}): ToolRecord => ({
  name,
  load: async () => ({ default: { description: `${name} description`, execute: () => name, ...tool } }),
})
const flush = () => new Promise((done) => setTimeout(done, 0))

beforeEach(() => {
  registered = []
  rejectWith = new Map()
  globals.document = {}
  errors = spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => {
  delete globals.document
  delete (globals.navigator as Record<string, unknown>).modelContext
  errors.mockRestore()
})

test("without a model context nothing is loaded and no hook is added", async () => {
  const app = makeApp()
  let loads = 0
  const hook = spyOn(app.hooks, "hookOnce")
  const off = installTools(app, [
    { name: "a", load: async () => (loads++, { default: { description: "d", execute: () => 1 } }) },
  ])
  globals.document.modelContext = {}
  await mount(app)
  await flush()
  expect([loads, hook.mock.calls.length, registered.length]).toEqual([0, 0, 0])
  expect(off()).toBeUndefined()
})

test("navigator.modelContext is used when document has none; nothing registers before the first app:mounted or after a second", async () => {
  Object.defineProperty(globals.navigator, "modelContext", { value: modelContext(), configurable: true })
  const app = makeApp()
  installTools(app, [record("a"), record("b")])
  await flush()
  expect(registered).toHaveLength(0)
  await mount(app)
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["a", "b"])
  await mount(app)
  await flush()
  expect(registered).toHaveLength(2)
})

test("document.modelContext wins over navigator.modelContext", async () => {
  Object.defineProperty(globals.navigator, "modelContext", {
    value: { registerTool: () => Promise.reject(new Error("wrong one")) },
    configurable: true,
  })
  globals.document.modelContext = modelContext()
  const app = makeApp()
  installTools(app, [record("a")])
  await mount(app)
  await flush()
  expect(registered).toHaveLength(1)
  expect(errors).not.toHaveBeenCalled()
})

test("a tool is registered with its name, title, description and inputSchema as written, plus a signal", async () => {
  globals.document.modelContext = modelContext()
  const schema: ToolInputSchema = { type: "object", properties: { q: { type: "string" } }, required: ["q"] }
  const app = makeApp()
  installTools(app, [record("with", { title: "With", inputSchema: schema }), record("without")])
  await mount(app)
  await flush()
  const [first, second] = registered
  expect(first!.tool).toMatchObject({
    name: "with",
    title: "With",
    description: "with description",
    inputSchema: schema,
  })
  expect(Object.keys(second!.tool).sort()).toEqual(["description", "execute", "name"])
  expect(first!.signal).toBeInstanceOf(AbortSignal)
  expect(first!.signal).toBe(second!.signal)
})

test("execute receives (input, { signal, app }) and its result is returned unchanged", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  const seen: unknown[] = []
  const result = { nested: [1, 2] }
  installTools(app, [record("a", { execute: (input, context) => (seen.push(input, context), result) })])
  await mount(app)
  await flush()
  const signal = new AbortController().signal
  const input = { q: "x" }
  expect(await registered[0]!.tool.execute(input, { signal })).toBe(result)
  expect(seen[0]).toBe(input)
  expect(seen[1]).toEqual({ signal, app })
  expect((seen[1] as { app: AppContext }).app).toBe(app)
  await registered[0]!.tool.execute(input, undefined)
  expect((seen[3] as { signal?: AbortSignal }).signal).toBeUndefined()
})

test("an execute that throws logs once and the rejection reaches the caller", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  const boom = new Error("boom")
  installTools(app, [
    record("a", {
      execute: async () => {
        throw boom
      },
    }),
  ])
  await mount(app)
  await flush()
  await expect(registered[0]!.tool.execute({}, {})).rejects.toBe(boom)
  expect(errors.mock.calls).toEqual([[boom]])
})

test("a registerTool rejected with InvalidStateError is logged and the other tools are still registered", async () => {
  globals.document.modelContext = modelContext()
  const invalid = new Error("a tool named x is already registered")
  invalid.name = "InvalidStateError"
  rejectWith.set("x", invalid)
  const app = makeApp()
  installTools(app, [record("x"), record("y")])
  await mount(app)
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["x", "y"])
  expect(errors).toHaveBeenCalledTimes(1)
  expect((errors.mock.calls[0]![0] as Error).message).toBe(
    'WebMCP tool "x" was not registered: a tool named x is already registered',
  )
})

test("a registerTool that throws synchronously is logged the same way", async () => {
  globals.document.modelContext = {
    registerTool(tool: { name: string }) {
      if (tool.name === "x") throw new Error("bad schema")
      registered.push({ tool, signal: undefined as never, options: {} })
    },
  }
  const app = makeApp()
  installTools(app, [record("x"), record("y")])
  await mount(app)
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["y"])
  expect((errors.mock.calls[0]![0] as Error).message).toBe('WebMCP tool "x" was not registered: bad schema')
})

test("a tool whose load rejects is logged and skipped", async () => {
  globals.document.modelContext = modelContext()
  const failure = new Error("chunk failed")
  const app = makeApp()
  installTools(app, [{ name: "bad", load: () => Promise.reject(failure) }, record("good")])
  await mount(app)
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["good"])
  expect(errors.mock.calls).toEqual([[failure]])
})

test("the disposer aborts the signal, and rejections caused by that abort are not logged", async () => {
  const pending: Array<(error: Error) => void> = []
  globals.document.modelContext = {
    registerTool(tool: Record<string, any>, options: { signal: AbortSignal }) {
      registered.push({ tool, signal: options.signal, options })
      return new Promise((_resolve, reject) => pending.push(reject))
    },
  }
  const app = makeApp()
  const off = installTools(app, [record("a"), record("b")])
  await mount(app)
  await flush()
  expect(registered[0]!.signal.aborted).toBe(false)
  off()
  expect(registered[0]!.signal.aborted).toBe(true)
  for (const reject of pending) reject(new DOMException("aborted", "AbortError"))
  await flush()
  expect(errors).not.toHaveBeenCalled()
})

test("the disposer before the first app:mounted registers nothing; mounted: true registers at once", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  installTools(app, [record("a")])()
  await mount(app)
  await flush()
  expect(registered).toHaveLength(0)
  installTools(app, [record("b")], { mounted: true })
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["b"])
})

test("annotations go inside the tool and exposedTo inside the options, verbatim; neither key is there when unset", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  const annotations = { readOnlyHint: true, title: "T" }
  const exposedTo = ["https://agent.example"]
  installTools(app, [record("with", { annotations, exposedTo }), record("without")])
  await mount(app)
  await flush()
  const [first, second] = registered
  expect(first!.tool.annotations).toBe(annotations)
  expect(first!.options.exposedTo).toBe(exposedTo)
  expect("annotations" in second!.tool).toBe(false)
  expect(Object.keys(second!.options)).toEqual(["signal"])
})

test("a model context that knows neither member registers the tool and nothing throws", async () => {
  const seen: Array<[Record<string, any>, Record<string, any>]> = []
  globals.document.modelContext = {
    registerTool: (tool: Record<string, any>, options: Record<string, any>) => (
      seen.push([tool, options]),
      Promise.resolve()
    ),
  }
  const app = makeApp()
  installTools(app, [record("a", { annotations: { readOnlyHint: true }, exposedTo: ["https://agent.example"] })])
  await mount(app)
  await flush()
  expect(seen).toHaveLength(1)
  expect(errors).not.toHaveBeenCalled()
})

test("tools:change fires once per register and per unregister, from one listener", async () => {
  const context = modelContext()
  globals.document.modelContext = context
  const app = makeApp()
  let calls = 0
  app.hooks.hook("tools:change", () => void calls++)
  const off = installTools(app, [record("a")])
  await mount(app)
  await flush()
  expect(calls).toBe(1)
  useTools()
  useTools()
  context.dispatchEvent(new Event("toolchange"))
  await flush()
  expect(calls).toBe(2)
  off()
  context.dispatchEvent(new Event("toolchange"))
  await flush()
  expect(calls).toBe(2)
})

test("useTools lists the browser's tools and executes one by name", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  const off = installTools(app, [record("a", { title: "A", annotations: { readOnlyHint: true } }), record("b")])
  await mount(app)
  await flush()
  const tools = useTools()
  expect(await tools.list()).toEqual([
    { name: "a", title: "A", description: "a description", annotations: { readOnlyHint: true } },
    { name: "b", description: "b description" },
  ])
  expect(await tools.execute("b", { q: 1 })).toBe('{"ran":"b","input":{"q":1}}')
  await expect(tools.execute("zzz", {})).rejects.toThrow('WebMCP tool "zzz" is not registered')
  off()
})

test("without a model context, on the server or before installTools, list resolves [] and execute rejects", async () => {
  const message = "WebMCP is not available in this browser"
  expect(await useTools().list()).toEqual([])
  await expect(useTools().execute("a", {})).rejects.toThrow(message)
  globals.document.modelContext = modelContext()
  expect(await useTools().list()).toEqual([])
  delete globals.document
  expect(await useTools().list()).toEqual([])
  await expect(useTools().execute("a", {})).rejects.toThrow(message)
})

const route = (name: string, path = `/${name}`) => ({ name, path }) as ResolvedRoute
const visit = async (app: AppContext, next: ResolvedRoute) => {
  await app.hooks.callHook("page:start", next)
  await app.hooks.callHook("page:finish", next)
  await flush()
}
const pageTool = (name: string, extra: Partial<ToolDefinition<any, any>> = {}): ToolDefinition<any, any> => ({
  name,
  description: `${name} description`,
  execute: () => name,
  ...extra,
})
const pageModules = (tools: Record<string, Array<ToolDefinition<any, any>>>): PageToolModules =>
  Object.fromEntries(Object.entries(tools).map(([name, list]) => [name, async () => ({ tools: list })]))

test("leaving a page cancels pending tool work and rejects calls to the old registration", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  let calls = 0
  const tool = pageTool("edit", {
    async execute(_, { signal }) {
      calls++
      await flush()
      signal?.throwIfAborted()
      return "edited"
    },
  })
  registerPageTools(app, [], pageModules({ a: [tool] }))
  await visit(app, route("a"))
  const edit = registered[0]!.tool.execute
  const pending = edit({}, { signal: new AbortController().signal })
  await app.hooks.callHook("page:start", route("b"))
  await expect(pending).rejects.toMatchObject({ name: "AbortError" })
  await expect(edit({})).rejects.toMatchObject({ name: "AbortError" })
  expect(calls).toBe(1)
})

test("a page tool that leaves its page still returns its result", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  const tool = pageTool("open", {
    async execute() {
      await app.hooks.callHook("page:start", route("b"))
      return "opened"
    },
  })
  registerPageTools(app, [], pageModules({ a: [tool] }))
  await visit(app, route("a"))
  expect(await registered[0]!.tool.execute({})).toBe("opened")
})

test("page tools: /a to /b unregisters a's tools and registers b's, a navigation within one page keeps them", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  registerPageTools(app, [], pageModules({ a: [pageTool("a-one"), pageTool("a-two")], b: [pageTool("b-one")] }))
  await visit(app, route("a", "/a"))
  expect(registered.map((entry) => entry.tool.name)).toEqual(["a-one", "a-two"])
  await visit(app, route("a", "/a?page=2"))
  expect(registered).toHaveLength(2)
  expect(registered.map((entry) => entry.signal.aborted)).toEqual([false, false])
  await app.hooks.callHook("page:start", route("b"))
  expect(registered.map((entry) => entry.signal.aborted)).toEqual([true, true])
  await app.hooks.callHook("page:finish", route("b"))
  await flush()
  expect(registered.map((entry) => [entry.tool.name, entry.signal.aborted])).toEqual([
    ["a-one", true],
    ["a-two", true],
    ["b-one", false],
  ])
  expect(errors).not.toHaveBeenCalled()
})

test("page tools: a page without tools registers nothing and the dispose function unregisters the page on screen", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  const off = registerPageTools(app, [], pageModules({ a: [pageTool("a-one")] }))
  await visit(app, route("plain"))
  expect(registered).toHaveLength(0)
  await visit(app, route("a"))
  off()
  expect(registered[0]!.signal.aborted).toBe(true)
  await visit(app, route("a", "/a"))
  expect(registered).toHaveLength(1)
})

test("page tools: a name of an app tool is skipped with one logged error and the other tools register", async () => {
  globals.document.modelContext = modelContext()
  const app = makeApp()
  registerPageTools(app, ["search"], pageModules({ posts: [pageTool("search"), pageTool("summarize")] }))
  await visit(app, route("posts", "/posts/1"))
  expect(registered.map((entry) => entry.tool.name)).toEqual(["summarize"])
  expect(errors).toHaveBeenCalledTimes(1)
  expect((errors.mock.calls[0]![0] as Error).message).toBe(
    'WebMCP page tool "search" on /posts/1 has the name of an app tool; skipped',
  )
})

test("page tools: with an initial route they register at once", async () => {
  globals.document.modelContext = modelContext()
  registerPageTools(makeApp(), [], pageModules({ a: [pageTool("a-one")] }), { route: route("a") })
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["a-one"])
})

test("page tools: without a model context nothing is hooked", async () => {
  const app = makeApp()
  const hook = spyOn(app.hooks, "hook")
  registerPageTools(app, [], pageModules({ a: [pageTool("a-one")] }))
  await visit(app, route("a"))
  expect(hook).not.toHaveBeenCalled()
})

const fakeSchema = <Output extends object>(
  json: Record<string, unknown>,
  validate?: (value: unknown) => StandardSchemaV1.Result<Output>,
): StandardJSONSchemaV1<unknown, Output> & StandardSchemaV1<unknown, Output> => ({
  "~standard": {
    version: 1,
    vendor: "fake",
    jsonSchema: { input: (options) => ({ ...json, target: options.target }), output: () => json },
    ...(validate ? { validate } : {}),
  } as StandardJSONSchemaV1.Props<unknown, Output> & StandardSchemaV1.Props<unknown, Output>,
})

test("a Standard JSON Schema gives the browser its draft-2020-12 input schema, once", async () => {
  globals.document.modelContext = modelContext()
  const input = spyOn({ input: (options: { target: string }) => ({ type: "object", target: options.target }) }, "input")
  const schema = {
    "~standard": { version: 1, vendor: "fake", jsonSchema: { input, output: () => ({}) } },
  } as StandardJSONSchemaV1
  const tool = defineTool({ name: "t", description: "d", inputSchema: schema, execute: () => 1 })
  const app = makeApp()
  registerPageTools(app, [], pageModules({ a: [tool] }))
  await visit(app, route("a"))
  expect(registered[0]!.tool.inputSchema).toEqual({ type: "object", target: "draft-2020-12" })
  expect(input).toHaveBeenCalledTimes(1)
  await registered[0]!.tool.execute({ any: 1 }, {})
})

test("a schema with ~standard.validate validates first: execute gets the output, a failure rejects without calling it", async () => {
  globals.document.modelContext = modelContext()
  const seen: unknown[] = []
  const schema = fakeSchema<{ length: "short" | "long" }>({ type: "object" }, (value) => {
    const length = (value as { length?: unknown }).length
    return length === "short" || length === "long"
      ? { value: { length } }
      : { issues: [{ message: "Invalid option", path: ["length"] }, { message: "second" }] }
  })
  const tool = defineTool({
    name: "summarize-post",
    description: "d",
    inputSchema: schema,
    execute: ({ length }) => (seen.push(length), `done ${length}`),
  })
  const app = makeApp()
  registerPageTools(app, [], pageModules({ a: [tool] }))
  await visit(app, route("a"))
  expect(await registered[0]!.tool.execute({ length: "long" }, {})).toBe("done long")
  await expect(registered[0]!.tool.execute({ length: "huge" }, {})).rejects.toThrow(
    'Invalid input for WebMCP tool "summarize-post": Invalid option at length',
  )
  expect(seen).toEqual(["long"])
})

test("a schema without ~standard.jsonSchema fails defineTool, and an issue without a path has no `at`", async () => {
  expect(() =>
    defineTool({
      name: "x",
      description: "d",
      inputSchema: { "~standard": { version: 1, vendor: "fake" } } as unknown as StandardJSONSchemaV1,
      execute: () => 1,
    }),
  ).toThrow(diagnostic("HAMUR_E3074", 'WebMCP tool "x": inputSchema has no ~standard.jsonSchema'))
  const tool = defineTool({
    name: "y",
    description: "d",
    inputSchema: fakeSchema<{ a: 1 }>({}, () => ({ issues: [{ message: "bad" }] })),
    execute: () => 1,
  })
  await expect(tool.execute({} as never, {} as never)).rejects.toThrow('Invalid input for WebMCP tool "y": bad')
})

test("reports a UI name conflict at registration and keeps unrelated tools", async () => {
  globals.document = Object.assign(new EventTarget(), { modelContext: modelContext() })
  document.addEventListener("hamur:webmcp-register", (event) => {
    if ((event as CustomEvent).detail === "ui.act") event.preventDefault()
  })
  const app = makeApp()
  const off = installTools(app, [record("ui.act"), record("search")])
  await mount(app)
  await flush()
  expect(registered.map((entry) => entry.tool.name)).toEqual(["search"])
  expect(errors.mock.calls.flat().map(String).join(" ")).toContain("All three UI tools were withdrawn")
  off()
})
