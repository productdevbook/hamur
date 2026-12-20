import {
  DiagnosticError,
  addAppPlugin,
  addServer,
  addTemplate,
  createResolver,
  hasModule,
  runtimeName,
  type HamurContext,
} from "hamur/kit"
import type { ContentConfig, ContentEntry, ContentOptions } from "../types.ts"
import { chunkFile, publicIn, signedIn } from "./access.ts"
import { resolveApi, setupRest } from "./api.ts"
import { DEV_ROUTE } from "./dev-route.ts"
import { setupGraphQL } from "./graphql.ts"
import { resolveRaw } from "./raw.ts"
import { HAMUR_E5332 } from "../diagnostics/HAMUR_E5332.ts"
import { HAMUR_E5333 } from "../diagnostics/HAMUR_E5333.ts"
import { HAMUR_E5393 } from "../diagnostics/HAMUR_E5393.ts"
import { buildsRows, dbCollections, runTimeMixed, runTimeRows } from "./db.ts"
import { closedCollections } from "./read.ts"
import { isOpen } from "../runtime/grant.ts"

const SERVER = "@hamur/content/server"

/** `content.clientQuery`, `"local"` by default on a static preset, which serves no endpoint. */
export function resolveClientQuery(value: unknown, preset: string): "api" | "local" {
  if (value === undefined) return runtimeName(preset) === "static" ? "local" : "api"
  if (value !== "api" && value !== "local") throw new DiagnosticError(HAMUR_E5332, { value: JSON.stringify(value) })
  if (value === "api" && runtimeName(preset) === "static") throw new DiagnosticError(HAMUR_E5333, {})
  return value
}

/**
 * `#hamur/content/client`: every collection's name, type, exposure and order; under `"local"` an exposed one imports its chunk, or in
 * `hamur dev` fetches it from `devLoad`'s module. Bun drops the import from the server build, which reads the store. A collection of
 * `asked` has no chunk: the browser asks the endpoint. One of `signed` is marked `basicAuth`: the browser does not query it.
 * One whose `read` is not `"everyone"` is marked `closed` and has no chunk either; with `login` the module holds `auth.redirect.login`.
 */
export function clientModule(
  config: ContentConfig,
  mode: "api" | "local",
  devLoad?: string,
  raw?: string,
  asked?: ReadonlySet<string>,
  signed?: ReadonlySet<string>,
  login = false,
): string {
  const collections = Object.entries(config.collections).map(([name, { type, expose = true, order, read }]) => {
    const closed = !isOpen({ read })
    const meta = JSON.stringify({
      type,
      expose,
      ...(order ? { order } : {}),
      ...(signed?.has(name) ? { basicAuth: true } : {}),
      ...(closed ? { closed } : {}),
    })
    const loader = devLoad
      ? `devLoad(${JSON.stringify(`${DEV_ROUTE}/chunks/${name}.json`)})`
      : `() => import.meta.server ? undefined : import(${JSON.stringify(`#hamur/content/chunks/${name}.json`)})`
    const load = mode === "local" && expose && !closed && !asked?.has(name) ? `, load: ${loader} }` : ""
    return `    ${JSON.stringify(name)}: ${load ? `${meta.slice(0, -1)}${load}` : meta},`
  })
  const imports = [
    ...(devLoad && mode === "local" ? [`import { devLoad } from ${JSON.stringify(devLoad)};`] : []),
    ...(login ? [`import { redirect } from "#hamur/auth/guards";`] : []),
  ]
  return [
    ...imports,
    ...(imports.length ? [""] : []),
    `export default {`,
    `  mode: ${JSON.stringify(mode)},`,
    ...(raw === undefined ? [] : [`  raw: ${JSON.stringify(raw)},`]),
    ...(login ? ["  login: redirect.login,"] : []),
    "  collections: {",
    ...collections,
    "  },",
    "};",
    "",
  ].join("\n")
}

/**
 * The module's one door: `POST /_hamur/content/query` except on a static preset, and in `hamur dev` the refresh route. Under
 * `hamur dev` a static preset keeps the endpoint when `rows`, the rows of a collection, are read at run time.
 */
export function doorOf(preset: string, dev: boolean, rows = false): string {
  const isStatic = runtimeName(preset) === "static"
  if (dev) return isStatic && !rows ? "../server/door-dev-static.ts" : "../server/door-dev.ts"
  return isStatic ? "../server/door-static.ts" : "../server/door.ts"
}

/** The door with `POST /_hamur/content/query` (none on a static preset), the store handed to `queryCollection`, and `#hamur/content/client`; with `content.api.rest` the door is generated, and `content.api.graphql` adds the collections' schema. */
export function setupQuery(
  options: ContentOptions,
  config: ContentConfig,
  entries: () => Promise<Record<string, ContentEntry[]>>,
  hamur: HamurContext,
): void {
  const { preset } = hamur.options
  const mode = resolveClientQuery(options.clientQuery, preset)
  const served = mode === "local" && !buildsRows(hamur)
  const [local] = served ? dbCollections(config).filter(([, { expose = true }]) => expose) : []
  if (local) throw new DiagnosticError(HAMUR_E5393, { name: local[0] })
  const client = (hamur.options.build.importProtection.client ??= {})
  ;(client.deny ??= []).push(SERVER)
  const api = resolveApi(options.api, preset, hamur.options.server.graphql !== false)
  if (api.graphql) setupGraphQL(config, hamur)
  const rows = new Set([...runTimeRows(config, hamur), ...runTimeMixed(config, hamur)])
  if (api.rest) setupRest(config, hamur)
  else addServer(createResolver(import.meta.url).resolve(doorOf(preset, hamur.options.dev, rows.size > 0)))
  const devLoad = hamur.options.dev ? createResolver(import.meta.url).resolve("../runtime/dev-client.ts") : undefined
  const r = createResolver(import.meta.url)
  addAppPlugin({
    src: r.resolve("../runtime/page-plugin.ts"),
    mode: "all",
    islands: { files: [r.resolve("../runtime/page-source.ts")] },
  })
  let login = false
  hamur.hooks.hook(
    "modules:done",
    () => void (login = closedCollections(config).length > 0 && hasModule("@hamur/auth")),
  )
  addTemplate({
    filename: "content/client",
    getContents: async () => {
      const raw = resolveRaw(options.raw) ? hamur.options.app.baseURL : undefined
      if (runtimeName(preset) === "static") return clientModule(config, mode, devLoad, raw, rows)
      const all = Object.entries(await entries())
      const names = (test: (entry: ContentEntry) => boolean) =>
        new Set(all.filter(([, list]) => list.some(test)).map(([name]) => name))
      const signed = names(signedIn(hamur))
      if (mode === "api") return clientModule(config, mode, devLoad, raw, undefined, signed, login)
      const isPublic = publicIn(hamur)
      const file = chunkFile(hamur)
      return clientModule(
        config,
        mode,
        devLoad,
        raw,
        names((entry) => !isPublic(entry, file)),
        signed,
        login,
      )
    },
  })
}
