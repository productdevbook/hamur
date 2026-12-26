import { logClient } from "./client-log.ts"
import type { AppContext } from "./app.ts"
import { createError } from "./error.ts"
import type { ResolvedRoute } from "../adapter/types.ts"
import type { JsonSchema, ToolDefinition } from "./tool.ts"
import type { ToolAnnotations } from "../shared/tool-annotations.ts"

export interface ToolRecord {
  name: string
  load: () => Promise<{ default: ToolDefinition<any, any> }>
}

interface ModelContext {
  registerTool?: (
    tool: Record<string, unknown>,
    options: { signal: AbortSignal; exposedTo?: string[] },
  ) => Promise<unknown>
  getTools?: () => Promise<Array<Record<string, unknown>>>
  executeTool?: (tool: Record<string, unknown>, input: object) => Promise<unknown>
  addEventListener?: (type: "toolchange", listener: () => void, options: { signal: AbortSignal }) => void
}

/**
 * What `getTools()` tells about one tool.
 * @experimental experimental.webmcp
 */
export interface ToolInfo {
  name: string
  title?: string
  description: string
  inputSchema?: JsonSchema
  annotations?: ToolAnnotations
}

let current: AppContext | undefined

const modelContextOf = (): ModelContext | undefined =>
  typeof document === "undefined"
    ? undefined
    : ((document as { modelContext?: ModelContext }).modelContext ??
      (navigator as { modelContext?: ModelContext }).modelContext)

const unavailable = () => new Error("WebMCP is not available in this browser")

/**
 * The browser's tools over the draft's `getTools()` and `executeTool()`; with no model context `list()` is `[]` and `execute` rejects.
 * @experimental experimental.webmcp
 */
export function useTools(): { list(): Promise<ToolInfo[]>; execute(name: string, input: object): Promise<unknown> } {
  const available = (): ModelContext | undefined => {
    const modelContext = current && modelContextOf()
    if (!modelContext || typeof modelContext.getTools !== "function" || typeof modelContext.executeTool !== "function")
      return undefined
    return modelContext
  }
  return {
    async list() {
      const tools = await available()?.getTools?.()
      return (tools ?? []).map(({ name, title, description, inputSchema, annotations }) => {
        const info: Record<string, unknown> = { name, description }
        if (title != null) info.title = title
        if (inputSchema != null) info.inputSchema = inputSchema
        if (annotations != null) info.annotations = annotations
        return info as unknown as ToolInfo
      })
    },
    async execute(name, input) {
      const modelContext = available()
      if (!modelContext) throw unavailable()
      const tool = (await modelContext.getTools!()).find((entry) => entry.name === name)
      if (!tool) throw createError({ status: 404, message: `WebMCP tool "${name}" is not registered` })
      return modelContext.executeTool!(tool, input)
    },
  }
}

const reasonMessage = (reason: unknown): string => (reason instanceof Error ? reason.message : String(reason))

function registerOne(
  modelContext: ModelContext,
  app: AppContext,
  signal: AbortSignal,
  name: string,
  tool: ToolDefinition<any, any>,
  page = false,
): void {
  const definition: Record<string, unknown> = { name }
  if (tool.title !== undefined) definition.title = tool.title
  definition.description = tool.description
  if (tool.inputSchema !== undefined) definition.inputSchema = tool.inputSchema
  if (tool.annotations !== undefined) definition.annotations = tool.annotations
  definition.execute = async (input: Record<string, unknown>, options?: { signal?: AbortSignal }) => {
    const call = page ? (options?.signal ? AbortSignal.any([signal, options.signal]) : signal) : options?.signal
    signal.throwIfAborted()
    call?.throwIfAborted()
    try {
      const result = await tool.execute(input, { signal: call, app })
      signal.throwIfAborted()
      call?.throwIfAborted()
      return result
    } catch (error) {
      if (!call?.aborted && !signal.aborted) logClient("error", error)
      throw error
    }
  }
  const report = (reason: unknown) => {
    if (signal.aborted) return
    logClient("error", new Error(`WebMCP tool "${name}" was not registered: ${reasonMessage(reason)}`))
  }
  try {
    if (
      document.dispatchEvent?.(new CustomEvent("hamur:webmcp-register", { cancelable: true, detail: name })) === false
    ) {
      return report("name conflicts with the UI bridge. All three UI tools were withdrawn")
    }
    Promise.resolve(
      modelContext.registerTool!.call(
        modelContext,
        definition,
        tool.exposedTo ? { signal, exposedTo: tool.exposedTo } : { signal },
      ),
    ).catch(report)
  } catch (reason) {
    report(reason)
  }
}

/** Registers `tools` with the browser's model context after the first `app:mounted`; the returned function unregisters them. */
export function installTools(
  app: AppContext,
  tools: ToolRecord[],
  { mounted = false }: { mounted?: boolean } = {},
): () => void {
  const modelContext: ModelContext | undefined =
    (document as { modelContext?: ModelContext }).modelContext ??
    (navigator as { modelContext?: ModelContext }).modelContext
  const register = modelContext?.registerTool
  if (!modelContext || typeof register !== "function") return () => {}
  const controller = new AbortController()
  const { signal } = controller
  current = app
  if (typeof modelContext.addEventListener === "function") {
    modelContext.addEventListener(
      "toolchange",
      () => void app.hooks.callHook("tools:change").catch((error) => logClient("error", error)),
      { signal },
    )
  }

  const run = async () => {
    const loaded = await Promise.all(
      tools.map(async ({ name, load }) => {
        try {
          return { name, tool: (await load()).default }
        } catch (error) {
          logClient("error", error)
          return undefined
        }
      }),
    )
    if (signal.aborted) return
    for (const entry of loaded) if (entry) registerOne(modelContext, app, signal, entry.name, entry.tool)
  }

  if (mounted) void run()
  else {
    const off = app.hooks.hookOnce("app:mounted", () => void run())
    signal.addEventListener("abort", off, { once: true })
  }
  return () => {
    controller.abort()
    if (current === app) current = undefined
  }
}

/** `load` of a page module whose `tools` export the build found, by route name. */
export type PageToolModules = Record<string, () => Promise<{ tools?: Array<ToolDefinition<any, any>> }>>

/** Registers the `tools` export of the page on screen on its `page:finish` and unregisters it when a navigation leaves that page; `appNames` are the `app/tools/` names it may not reuse. */
export function registerPageTools(
  app: AppContext,
  appNames: string[],
  pages: PageToolModules,
  { route }: { route?: ResolvedRoute } = {},
): () => void {
  const modelContext = modelContextOf()
  if (!modelContext || typeof modelContext.registerTool !== "function") return () => {}
  let page: string | undefined
  let controller: AbortController | undefined

  const leave = () => {
    controller?.abort()
    controller = page = undefined
  }
  const enter = async ({ name, path }: ResolvedRoute) => {
    if (name === page) return
    leave()
    const load = pages[name]
    if (!load) return
    page = name
    const own = (controller = new AbortController())
    let tools: Array<ToolDefinition<any, any>> | undefined
    try {
      tools = (await load()).tools
    } catch (error) {
      return logClient("error", error)
    }
    if (own.signal.aborted) return
    for (const tool of tools ?? []) {
      if (tool.name === undefined) logClient("error", new Error(`WebMCP page tool on ${path} has no name; skipped`))
      else if (appNames.includes(tool.name))
        logClient("error", new Error(`WebMCP page tool "${tool.name}" on ${path} has the name of an app tool; skipped`))
      else registerOne(modelContext, app, own.signal, tool.name, tool, true)
    }
  }
  const offStart = app.hooks.hook("page:start", (next) => {
    if (next.name !== page) leave()
  })
  const offFinish = app.hooks.hook("page:finish", (next) => enter(next))
  if (route) void enter(route)
  return () => {
    offStart()
    offFinish()
    leave()
  }
}
