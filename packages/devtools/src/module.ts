import { join } from "node:path"
import {
  addAppPlugin,
  addDevServerHandler,
  addDevtoolsApp,
  addDevtoolsTab,
  addServer,
  addTemplate,
  cancelDevTaskRun,
  createRedactor,
  createResolver,
  defineModule,
  extendDevtoolsRpc,
  matchDevRoute,
  resetDevRuntimeConfig,
  runDevAnalyze,
  setDevRuntimeConfig,
  useDevChannel,
  useDevHooks,
  useDevRouteTable,
  useDevServerConfig,
  useDevServerRoutes,
  useDevSpans,
  useDevTaskRuns,
  useAppPlugins,
  useDevPublicAssets,
  useDevtoolsRegistry,
  useHamur,
  useInstalledModules,
  useLogger,
  useServerPlugins,
  type DevtoolsRegistry,
} from "hamur/kit"
import { AnalyzeError, createAnalyzer } from "./dev/analyze.ts"
import { hasPolicies, policiesAnswer } from "./dev/authz.ts"
import { assetsAnswer, uploadAsset, type AssetRow } from "./dev/assets.ts"
import { createPanelBundle } from "./dev/bundle.ts"
import { configAnswer, publicEdit, revealAnswer } from "./dev/config.ts"
import { createDevtoolsHandler, json, type DataRoute } from "./dev/handler.ts"
import { LOCATOR_ICON, TAB_ICONS } from "./icons.ts"
import { serverRoutesAnswer } from "./dev/server-routes.ts"
import { spansAnswer, traceOf } from "./dev/timeline.ts"
import { modulesAnswer, pluginsAnswer } from "./dev/modules.ts"
import { overviewAnswer } from "./dev/overview.ts"
import { createProcessesRoute } from "./dev/processes.ts"
import { createTasksRoute, tasksAnswer } from "./dev/tasks.ts"
import { virtualAnswer } from "./dev/virtual.ts"
import { resolveOptions, type DevtoolsOptions } from "./options.ts"

/** `api/tabs`, every tab and app in registration order; module view and app entries stay on the runner. */
export function tabsAnswer(registry: DevtoolsRegistry) {
  return {
    tabs: registry.tabs.map(({ name, title, icon, view, module }) => ({
      name,
      title,
      icon,
      view: view.type === "module" ? { type: "module" as const } : view,
      module,
    })),
    apps: registry.apps.map(({ name, title, icon, module }) => ({ name, title, icon, module })),
  }
}

const NOT_SERVING = "No server process serves yet; the config shows once the server is built"

const readJson = (request: Request): Promise<unknown> =>
  request.json().catch(() => {
    throw new Error("The body of a devtools data route must be JSON")
  })

/** A data route that calls one RPC function; what it throws answers 400 with its message. */
function rpcRoute(
  registry: DevtoolsRegistry,
  method: DataRoute["method"],
  name: string,
  args: (request: Request) => unknown = () => undefined,
): DataRoute {
  return {
    method,
    async answer(request) {
      try {
        return await registry.rpc.get(name)!.call(await args(request))
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : String(error) }, 400)
      }
    },
  }
}

/** The template `devtools/apps`, one lazy import per app for the toolbar. */
export function appsSource(registry: DevtoolsRegistry): string {
  const apps = registry.apps.map(
    ({ name, title, icon, entry }) =>
      `  { name: ${JSON.stringify(name)}, title: ${JSON.stringify(title)}, icon: ${JSON.stringify(icon)}, load: () => import(${JSON.stringify(entry)}) },\n`,
  )
  return `export const apps = [\n${apps.join("")}];\n`
}

export default defineModule<DevtoolsOptions>({
  meta: { name: "devtools", configKey: "devtools" },
  setup(input, hamur) {
    const options = resolveOptions(input)
    if (!hamur.options.dev || !options.enabled) return
    const resolver = createResolver(import.meta.url)
    const registry = useDevtoolsRegistry()
    const context = useHamur()
    addDevtoolsTab({
      name: "overview",
      title: "Overview",
      icon: TAB_ICONS.overview,
      view: { type: "module", entry: resolver.resolve("./tabs/overview.ts") },
    })
    extendDevtoolsRpc("devtools:overview", () => overviewAnswer(context, useServerPlugins()))
    addDevtoolsTab({
      name: "pages",
      title: "Pages",
      icon: TAB_ICONS.pages,
      view: { type: "module", entry: resolver.resolve("./tabs/pages.ts") },
    })
    extendDevtoolsRpc("devtools:routes", () => useDevRouteTable())
    extendDevtoolsRpc("devtools:match", (args: { path?: unknown }) => {
      if (typeof args?.path !== "string") throw new Error("devtools:match needs { path: string }")
      return matchDevRoute(args.path).then((match) => match ?? null)
    })
    addDevtoolsTab({
      name: "payload",
      title: "Payload and state",
      icon: TAB_ICONS.payload,
      view: { type: "module", entry: resolver.resolve("./tabs/payload.ts") },
    })
    addDevtoolsTab({
      name: "config",
      title: "Config",
      icon: TAB_ICONS.config,
      view: { type: "module", entry: resolver.resolve("./tabs/config.ts") },
    })
    addDevtoolsTab({
      name: "server-routes",
      title: "Server routes",
      icon: TAB_ICONS["server-routes"],
      view: { type: "module", entry: resolver.resolve("./tabs/server-routes.ts") },
    })
    extendDevtoolsRpc("devtools:server-routes", async () =>
      serverRoutesAnswer(await useDevRouteTable(), await useDevServerRoutes()),
    )
    addDevtoolsTab({
      name: "storage",
      title: "Storage",
      icon: TAB_ICONS.storage,
      view: { type: "module", entry: resolver.resolve("./tabs/storage.ts") },
    })
    addServer(resolver.resolve("./server/index.ts"))
    addDevtoolsTab({
      name: "assets",
      title: "Assets",
      icon: TAB_ICONS.assets,
      view: { type: "module", entry: resolver.resolve("./tabs/assets.ts") },
    })
    extendDevtoolsRpc("devtools:assets", async () =>
      assetsAnswer(hamur.options.rootDir, hamur.options.app.baseURL, await useDevPublicAssets()),
    )
    addDevtoolsTab({
      name: "tasks",
      title: "Tasks",
      icon: TAB_ICONS.tasks,
      view: { type: "module", entry: resolver.resolve("./tabs/tasks.ts") },
    })
    extendDevtoolsRpc("devtools:tasks", () =>
      tasksAnswer(hamur.tasks, hamur.options.scheduledTasks, hamur.options.rootDir),
    )
    extendDevtoolsRpc("devtools:task-runs", () => useDevTaskRuns())
    extendDevtoolsRpc("devtools:task-cancel", (args: { id?: unknown }) => cancelDevTaskRun(String(args?.id)))
    const policies = hasPolicies(hamur.options)
    if (policies)
      addDevtoolsTab({
        name: "authz",
        title: "Authorization",
        icon: TAB_ICONS.authz,
        view: { type: "module", entry: resolver.resolve("./tabs/authz.ts") },
      })
    const redactor = createRedactor(hamur.options.server.logRedact)
    addDevtoolsTab({
      name: "timeline",
      title: "Timeline",
      icon: TAB_ICONS.timeline,
      view: { type: "module", entry: resolver.resolve("./tabs/timeline.ts") },
    })
    extendDevtoolsRpc("devtools:spans", (args: unknown) => spansAnswer(useDevSpans(traceOf(args)), redactor))
    extendDevtoolsRpc("devtools:hooks", () => useDevHooks())
    addDevtoolsTab({
      name: "plugins",
      title: "Plugins",
      icon: TAB_ICONS.plugins,
      view: { type: "module", entry: resolver.resolve("./tabs/plugins.ts") },
    })
    extendDevtoolsRpc("devtools:plugins", () =>
      pluginsAnswer(useAppPlugins(), useServerPlugins().files, hamur.options.rootDir),
    )
    addDevtoolsTab({
      name: "modules",
      title: "Modules",
      icon: TAB_ICONS.modules,
      view: { type: "module", entry: resolver.resolve("./tabs/modules.ts") },
    })
    extendDevtoolsRpc("devtools:modules", () => modulesAnswer(useInstalledModules(), hamur.options.rootDir, redactor))
    addDevtoolsTab({
      name: "inspect",
      title: "Inspect",
      icon: TAB_ICONS.inspect,
      view: { type: "module", entry: resolver.resolve("./tabs/inspect.ts") },
    })
    extendDevtoolsRpc("devtools:virtual", () => virtualAnswer(hamur))
    addDevtoolsTab({
      name: "analyze",
      title: "Analyze",
      icon: TAB_ICONS.analyze,
      view: { type: "module", entry: resolver.resolve("./tabs/analyze.ts") },
    })
    const analyzer = createAnalyzer({ dir: join(hamur.options.cacheDir, "analyze"), build: () => runDevAnalyze() })
    extendDevtoolsRpc("devtools:analyze", () => analyzer.run())
    const analyzeRoute: DataRoute = {
      method: ["GET", "POST"],
      param: true,
      async answer(request, id) {
        try {
          if (id !== undefined)
            return request.method === "GET"
              ? await analyzer.read(id)
              : json({ error: 'Devtools data route "analyze/<id>" answers GET' }, 405, { allow: "GET" })
          return request.method === "POST"
            ? await (registry.rpc.get("devtools:analyze")!.call(undefined) as Promise<unknown>)
            : await analyzer.list()
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : String(error) },
            error instanceof AnalyzeError ? error.status : 500,
          )
        }
      },
    }
    addDevtoolsTab({
      name: "terminals",
      title: "Terminals and logs",
      icon: TAB_ICONS.terminals,
      view: { type: "module", entry: resolver.resolve("./tabs/terminals.ts") },
    })
    addDevtoolsTab({
      name: "audit",
      title: "Audit",
      icon: TAB_ICONS.audit,
      view: { type: "module", entry: resolver.resolve("./tabs/audit.ts") },
    })
    addDevtoolsTab({
      name: "seo",
      title: "SEO",
      icon: TAB_ICONS.seo,
      view: { type: "module", entry: resolver.resolve("./tabs/seo.ts") },
    })
    const processesRoute = createProcessesRoute(registry.processes)
    const serverConfig = async () => {
      const found = await useDevServerConfig()
      if (!found) throw new Error(NOT_SERVING)
      return found
    }
    extendDevtoolsRpc("devtools:config", async () =>
      configAnswer(hamur.options as unknown as Record<string, unknown>, await serverConfig(), redactor),
    )
    extendDevtoolsRpc("devtools:config-reveal", async (args: { path?: unknown }) =>
      revealAnswer(await serverConfig(), args?.path, redactor),
    )
    extendDevtoolsRpc("devtools:config-runtime", async (args: unknown) => {
      const edit = publicEdit(await serverConfig(), args, redactor)
      await setDevRuntimeConfig(edit.path, edit.value)
      return edit
    })
    extendDevtoolsRpc("devtools:config-reset", async () => {
      await resetDevRuntimeConfig()
      return null
    })
    addDevtoolsApp({
      name: "locator",
      title: "Open component source",
      icon: LOCATOR_ICON,
      entry: resolver.resolve("./apps/locator.ts"),
    })
    const config = { baseURL: hamur.options.app.baseURL, shortcut: options.shortcut, placement: options.placement }
    addTemplate({
      filename: "devtools/config",
      getContents: () =>
        Object.entries(config)
          .map(([key, value]) => `export const ${key} = ${JSON.stringify(value)};\n`)
          .join(""),
    })
    addTemplate({ filename: "devtools/apps", getContents: () => appsSource(registry) })
    addAppPlugin({ src: resolver.resolve("./client.ts"), mode: "client" })
    const views = () =>
      registry.tabs.flatMap(({ name, view }) => (view.type === "module" ? [{ name, entry: view.entry }] : []))
    const bundle = createPanelBundle(resolver.resolve("./panel/index.ts"), views, {
      "import.meta.appId": JSON.stringify(hamur.options.appId),
    })
    const logger = useLogger()
    const assetUpload = {
      rootDir: hamur.options.rootDir,
      publicDir: hamur.options.publicDir,
      baseURL: hamur.options.app.baseURL,
      rows: () => registry.rpc.get("devtools:assets")!.call(undefined) as Promise<AssetRow[]>,
    }
    addDevServerHandler({
      route: "/_hamur/devtools/",
      handler: createDevtoolsHandler({
        config,
        bundle,
        routes: {
          tabs: { method: "GET", answer: () => tabsAnswer(registry) },
          overview: { method: "GET", answer: () => registry.rpc.get("devtools:overview")!.call(undefined) },
          routes: { method: "GET", answer: () => registry.rpc.get("devtools:routes")!.call(undefined) },
          "server-routes": rpcRoute(registry, "GET", "devtools:server-routes"),
          config: rpcRoute(registry, "GET", "devtools:config"),
          "config/reveal": rpcRoute(registry, "GET", "devtools:config-reveal", (request) => ({
            path: new URL(request.url).searchParams.get("path"),
          })),
          "config/runtime": rpcRoute(registry, "POST", "devtools:config-runtime", readJson),
          "config/reset": rpcRoute(registry, "POST", "devtools:config-reset"),
          spans: rpcRoute(registry, "GET", "devtools:spans", (request) => ({
            trace: new URL(request.url).searchParams.get("trace"),
          })),
          hooks: rpcRoute(registry, "GET", "devtools:hooks"),
          plugins: rpcRoute(registry, "GET", "devtools:plugins"),
          modules: rpcRoute(registry, "GET", "devtools:modules"),
          virtual: rpcRoute(registry, "GET", "devtools:virtual"),
          assets: {
            method: ["GET", "POST"],
            answer: (request) =>
              request.method === "POST"
                ? uploadAsset(request, assetUpload)
                : registry.rpc.get("devtools:assets")!.call(undefined),
          },
          analyze: analyzeRoute,
          processes: processesRoute,
          tasks: createTasksRoute(registry.rpc),
          ...(policies ? { "authz/policies": { method: "GET", answer: () => policiesAnswer(hamur.authz) } } : {}),
        },
        rpc: registry.rpc,
        log: (message) => logger.error(message),
      }),
    })
    const channel = useDevChannel()
    hamur.hooks.hook("dev:change", (change) => {
      if (bundle.drop(change.file)) channel.send("devtools:reload", {}, "devtools")
    })
  },
})
