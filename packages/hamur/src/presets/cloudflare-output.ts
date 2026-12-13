import { existsSync, readdirSync, readFileSync, type Dirent } from "node:fs"
import { cp, mkdir, readdir, rename, rm } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { wranglerConfigPath } from "../dev/bindings.ts"
import type { HamurContext } from "../build/context.ts"
import { doorTable, serverExports } from "../build/functions.ts"
import { jsxOf, mask, parseImports } from "../build/source-scan.ts"
import { scheduledTaskTable, platformQueue, queueBinding } from "../build/tasks.ts"
import { parseCron } from "../server/cron.ts"
import { resolveSourcemap } from "../build/sourcemap.ts"
import { buildLogger } from "../log/index.ts"
import { rateLimitInMemory } from "./access-rules.ts"
import { sourceMapLimitWarning } from "./source-map-limit.ts"
import { SOCKET_BINDING, SOCKET_CLASS, SOCKET_MIGRATION } from "./cloudflare.ts"
import { isPlainObject } from "../shared/merge.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { everyRouteRule, routeRuleKeys, ruleSegments } from "../shared/route-rules.ts"
import { routeOfFile } from "../shared/static.ts"
import { pagesRoutes } from "./pages-routes.ts"
import type { RouteRecord } from "../scan/types.ts"
import { builtInName } from "../storage/built-in.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { COMPATIBILITY_DATE, projectName, isRecord, serverBranches, belowBase } from "./output.ts"
import { ruleFiles, ruleFileWarnings, rulesOf, writeRuleFiles } from "./rule-files.ts"

export const WRANGLER_DEPLOY = "wrangler deploy --config .output/wrangler.json"

/** The app's `wrangler.json`, `wrangler.jsonc` or `wrangler.toml`, `{}` when it has none. */
export function appWranglerConfig(rootDir: string): Record<string, unknown> {
  const file = wranglerConfigPath(rootDir)
  if (!file) return {}
  const name = basename(file)
  let value: unknown
  try {
    const text = readFileSync(file, "utf8")
    value = name.endsWith(".toml") ? Bun.TOML.parse(text) : Bun.JSONC.parse(text)
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1180",
      diagnostic("HAMUR_E1180", { name, reason: error instanceof Error ? error.message : String(error) }),
    )
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new DiagnosticError(
      "HAMUR_E1181",
      diagnostic("HAMUR_E1181", { name, kind: name.endsWith(".toml") ? "table" : "JSON object" }),
    )
  return value as Record<string, unknown>
}

export function selectEnvironment(own: Record<string, unknown>, name: string | undefined): Record<string, unknown> {
  if (name === undefined) return own
  const { env, ...top } = own
  const envs = typeof env === "object" && env !== null && !Array.isArray(env) ? (env as Record<string, unknown>) : {}
  const chosen = envs[name]
  if (!Object.hasOwn(envs, name) || typeof chosen !== "object" || chosen === null || Array.isArray(chosen)) {
    throw new DiagnosticError(
      "HAMUR_E1182",
      diagnostic("HAMUR_E1182", { name: JSON.stringify(name), envs: Object.keys(envs).sort().join(", ") || "none" }),
    )
  }
  return { ...top, ...(chosen as Record<string, unknown>) }
}

/** The keys of the wrangler config that name a path, which wrangler resolves against the folder of the config file. */
const CONFIG_PATHS = [
  ["main"],
  ["base_dir"],
  ["tsconfig"],
  ["build", "cwd"],
  ["build", "watch_dir"],
  ["site", "bucket"],
  ["site", "entry-point"],
  ["assets", "directory"],
]

/** The tables whose every value is such a path. */
const CONFIG_PATH_TABLES = ["text_blobs", "data_blobs", "wasm_modules"]

/**
 * `own` with every relative path that wrangler resolves against its config file rewritten to resolve from `.output/wrangler.json`:
 * `main`, `base_dir`, `tsconfig`, `build.cwd`, `build.watch_dir`, `site`, `assets.directory`, the legacy `text_blobs`, `data_blobs` and
 * `wasm_modules`, a database's `migrations_dir` and `migrations_pattern`, and a container's Dockerfile and build context. An absolute
 * path, and a container image that is not a file, stay as they are.
 */

export function relocateWranglerPaths(hamur: HamurContext, own: Record<string, unknown>): Record<string, unknown> {
  const { rootDir, outputDir } = hamur.options
  const move = (value: unknown): unknown =>
    typeof value === "string" && !isAbsolute(value)
      ? relative(outputDir, resolve(rootDir, value)).split(sep).join("/")
      : Array.isArray(value)
        ? value.map(move)
        : value
  const moveFile = (value: unknown): unknown =>
    typeof value === "string" && existsSync(resolve(rootDir, value)) ? move(value) : value
  const at = (node: unknown, path: string[], to: (value: unknown) => unknown = move): unknown => {
    const [key, ...rest] = path
    if (!isRecord(node) || !Object.hasOwn(node, key!)) return node
    return { ...node, [key!]: rest.length ? at(node[key!], rest, to) : to(node[key!]) }
  }
  const moveTable = (value: unknown): unknown =>
    isRecord(value) ? Object.fromEntries(Object.entries(value).map(([name, path]) => [name, move(path)])) : value
  const each = (value: unknown, one: (item: unknown) => unknown): unknown =>
    Array.isArray(value) ? value.map(one) : value
  let config: unknown = { ...own }
  for (const path of CONFIG_PATHS) config = at(config, path)
  for (const key of CONFIG_PATH_TABLES) config = at(config, [key], moveTable)
  config = at(config, ["d1_databases"], (list) =>
    each(list, (entry) => at(at(entry, ["migrations_dir"]), ["migrations_pattern"])),
  )
  const moveImages = (images: unknown): unknown =>
    isRecord(images)
      ? Object.fromEntries(
          Object.entries(images).map(([name, image]) => [
            name,
            at(at(image, ["dockerfile"], moveFile), ["build_context"], moveFile),
          ]),
        )
      : images
  return at(config, ["containers"], (list) =>
    each(list, (container) =>
      at(at(at(container, ["image"], moveFile), ["image_build_context"], moveFile), ["images"], moveImages),
    ),
  ) as Record<string, unknown>
}

export function compatibilityDate(own: Record<string, unknown>): string {
  const given = own.compatibility_date
  if (given === undefined) return COMPATIBILITY_DATE
  if (typeof given !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(given))
    throw new Error(`compatibility_date ${JSON.stringify(given)} in wrangler.json is not a YYYY-MM-DD date`)
  if (given >= COMPATIBILITY_DATE) return given
  buildLogger("hamur").warn(
    diagnostic("HAMUR_W2058", diagnostic("HAMUR_W2058", { given, minimum: COMPATIBILITY_DATE })),
  )
  return COMPATIBILITY_DATE
}

/** The top-level key of the wrangler config that already names `name` as a binding (`binding`, a durable object's `name`, a `vars` key, the preset's `ASSETS`). */
function bindingKey(own: Record<string, unknown>, name: string): string | undefined {
  if (name === "ASSETS") return "assets"
  const names = (value: unknown, inDurableObjects: boolean): boolean => {
    if (Array.isArray(value)) return value.some((item) => names(item, inDurableObjects))
    if (!isRecord(value)) return false
    if (value.binding === name || (inDurableObjects && value.name === name)) return true
    return Object.values(value).some((item) => names(item, inDurableObjects))
  }
  for (const [key, value] of Object.entries(own)) {
    if (key === "env" || key === "assets") continue
    if (key === "vars" ? isRecord(value) && Object.hasOwn(value, name) : names(value, key === "durable_objects"))
      return key
  }
  return undefined
}

/** `queues.producers` gains `{ binding, queue: name }` of `tasks.queue` unless the app's wrangler config declares that binding (for the same queue, else the build fails), and `queues.consumers` gains `{ queue: name }` unless it lists that queue. */
function taskQueue(
  own: Record<string, unknown>,
  queue: { name: string; binding?: string } | undefined,
): { queues?: Record<string, unknown> } {
  if (!queue) return {}
  const queues = isRecord(own.queues) ? own.queues : {}
  const producers = Array.isArray(queues.producers) ? queues.producers : []
  const consumers = Array.isArray(queues.consumers) ? queues.consumers : []
  const binding = queueBinding(queue)
  const declared = producers.find((producer) => isRecord(producer) && producer.binding === binding) as
    Record<string, unknown> | undefined
  const produced = declared !== undefined
  if (declared && declared.queue !== queue.name) {
    throw new Error(
      `tasks.queue.name is ${JSON.stringify(queue.name)}, but the app's wrangler config sends the ${binding} producer to queue ${JSON.stringify(declared.queue)}; set tasks.queue.name to the same queue, or remove that producer`,
    )
  }
  if (!produced) {
    const taken = bindingKey(own, binding)
    if (taken)
      throw new Error(
        `tasks.queue.binding ${JSON.stringify(binding)} is already the ${taken} binding of the app's wrangler config; set tasks.queue.binding to another name`,
      )
  }
  const consumed = consumers.some((consumer) => isRecord(consumer) && consumer.queue === queue.name)
  return {
    queues: {
      ...queues,
      producers: produced ? producers : [...producers, { binding, queue: queue.name }],
      consumers: consumed ? consumers : [...consumers, { queue: queue.name }],
    },
  }
}

/** The binding of a Durable Object class, its name in upper snake case: `ChatRoom` is `CHAT_ROOM`, `HTTPCache` is `HTTP_CACHE`. */
export function durableBinding(name: string): string {
  return name
    .replace(/([a-z\d])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toUpperCase()
}

const listed = (value: unknown, name: string) => Array.isArray(value) && value.includes(name)

const movedTo = (value: unknown, name: string) =>
  Array.isArray(value) && value.some((item) => isRecord(item) && item.to === name)

/** Whether a migration of the app's wrangler config creates, renames or transfers a class to `name`. */
function migrates(own: Record<string, unknown>, name: string): boolean {
  const migrations = Array.isArray(own.migrations) ? own.migrations : []
  return migrations.some(
    (entry) =>
      isRecord(entry) &&
      (listed(entry.new_sqlite_classes, name) ||
        listed(entry.new_classes, name) ||
        movedTo(entry.renamed_classes, name) ||
        movedTo(entry.transferred_classes, name)),
  )
}

/** `durable_objects.bindings` gains a binding for each Durable Object class of `exports` the app's config does not bind; the app's config must migrate each, as Hamur writes no migration. */
export function durableObjects(
  own: Record<string, unknown>,
  classes: string[],
): { durable_objects?: Record<string, unknown> } {
  const section = isRecord(own.durable_objects) ? own.durable_objects : {}
  const bindings = Array.isArray(section.bindings) ? section.bindings : []
  const added: Array<{ name: string; class_name: string }> = []
  for (const name of classes) {
    const bound = bindings.some(
      (entry) => isRecord(entry) && entry.class_name === name && entry.script_name === undefined,
    )
    const binding = durableBinding(name)
    if (!bound && (bindingKey(own, binding) || added.some((entry) => entry.name === binding))) {
      throw new Error(
        `defineServer exports ${JSON.stringify(name)} needs the binding ${binding}, which the app's wrangler config uses for another binding; bind the class in durable_objects yourself`,
      )
    }
    if (!migrates(own, name)) {
      throw new Error(
        `defineServer exports ${JSON.stringify(name)} is a Durable Object with no migration in the app's wrangler config; add { "tag": "<tag>", "new_sqlite_classes": [${JSON.stringify(name)}] } to migrations`,
      )
    }
    if (!bound) added.push({ name: binding, class_name: name })
  }
  return added.length ? { durable_objects: { ...section, bindings: [...bindings, ...added] } } : {}
}

const SCRIPT = /\.(?:[cm]?[jt]s|[jt]sx)$/

const TOPIC_READERS = ["subscribe", "presence"]

/** Whether a file in the server dirs of the app or its layers imports `subscribe` or `presence` of `hamur/server`, whose readers and lists on `"durable"` are in the `HamurWebSocket` object. */
function readsTopics(options: ResolvedConfig): boolean {
  for (const dir of new Set([options.serverDir, ...options.layers.map((layer) => layer.serverDir)])) {
    let entries: Dirent[]
    try {
      entries = readdirSync(dir, { recursive: true, withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isFile() || !SCRIPT.test(entry.name)) continue
      const file = join(entry.parentPath, entry.name)
      if (relative(dir, file).split(sep).includes("node_modules")) continue
      const source = readFileSync(file, "utf8")
      if (!TOPIC_READERS.some((name) => source.includes(name))) continue
      const masked = mask(source, { jsx: jsxOf(file) })
      const imported = parseImports(source, masked).some(
        (statement) =>
          statement.specifier === "hamur/server" &&
          !statement.typeOnly &&
          statement.bindings.some(
            (binding) =>
              !binding.typeOnly &&
              TOPIC_READERS.some(
                (name) =>
                  binding.imported === name ||
                  (binding.kind === "namespace" && masked.includes(`${binding.local}.${name}`)),
              ),
          ),
      )
      if (imported) return true
    }
  }
  return false
}

/** Workerd aborts `request.signal` when the client goes only under this flag, which no compatibility date turns on, so without it a live handler's reader or member leaves only once the stream's heartbeat write fails. */
const REQUEST_SIGNAL_FLAG = "enable_request_signal"

/** The flags the build adds to the app's own: `nodejs_compat`, and the request signal for a `"durable"` app that reads topics or member lists unless the app disabled it. */
function compatibilityFlags(hamur: Pick<HamurContext, "options">, own: string[]): string[] {
  const signal =
    hamur.options.cloudflare.websocket !== "worker" &&
    !own.includes("disable_request_signal") &&
    readsTopics(hamur.options)
  return [...new Set(["nodejs_compat", ...(signal ? [REQUEST_SIGNAL_FLAG] : []), ...own])]
}

/** A cloudflare build in `"durable"` mode with a socket route, `server.syncedState` or a server file that imports `subscribe` or `presence` exports `HamurWebSocket` and binds it. */
export function usesSocketObject(hamur: Pick<HamurContext, "options" | "serverRoutes">): boolean {
  return (
    hamur.options.preset === "cloudflare" &&
    hamur.options.cloudflare.websocket !== "worker" &&
    (Boolean(hamur.options.server?.syncedState) ||
      hamur.serverRoutes.some((route) => route.fn?.websocket) ||
      readsTopics(hamur.options))
  )
}

/**
 * `durable_objects.bindings` gains `HAMUR_WS` after the app's own entries unless the app binds it to `HamurWebSocket`;
 * `migrations` gets `hamur-ws-v1` only when the app's config has none, since an entry placed among the app's could be left unapplied.
 */

export function socketObjectConfig(own: Record<string, unknown>): {
  durable_objects: Record<string, unknown>
  migrations?: unknown[]
} {
  const section = isRecord(own.durable_objects) ? own.durable_objects : {}
  const bindings = Array.isArray(section.bindings) ? section.bindings : []
  const bound = bindings.some(
    (entry) =>
      isRecord(entry) &&
      entry.name === SOCKET_BINDING &&
      entry.class_name === SOCKET_CLASS &&
      entry.script_name === undefined,
  )
  if (!bound && bindingKey(own, SOCKET_BINDING))
    throw new Error(
      `the binding ${SOCKET_BINDING} of the ${SOCKET_CLASS} object is taken by the app's wrangler config; rename the app's binding`,
    )
  const durable_objects = {
    ...section,
    bindings: bound ? bindings : [...bindings, { name: SOCKET_BINDING, class_name: SOCKET_CLASS }],
  }
  if (own.migrations === undefined || (Array.isArray(own.migrations) && !own.migrations.length))
    return { durable_objects, migrations: [{ tag: SOCKET_MIGRATION, new_sqlite_classes: [SOCKET_CLASS] }] }
  if (!migrates(own, SOCKET_CLASS)) {
    throw new Error(
      `the ${SOCKET_CLASS} object has no migration in the app's wrangler config, which declares its own; add { "tag": "${SOCKET_MIGRATION}", "new_sqlite_classes": ["${SOCKET_CLASS}"] } to migrations in its deploy order`,
    )
  }
  return { durable_objects }
}

const STORAGE_RESOURCES = {
  "cloudflare-kv": { key: "kv_namespaces", entry: (binding: string, id: string) => ({ binding, id }) },
  "cloudflare-r2": { key: "r2_buckets", entry: (binding: string, bucket_name: string) => ({ binding, bucket_name }) },
} as const

/** True when the app's wrangler config (the `cloudflare.env` environment) has a `kv_namespaces` entry with `binding`. */
export function declaresKvNamespace(hamur: HamurContext, binding: string): boolean {
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  return (
    Array.isArray(own.kv_namespaces) && own.kv_namespaces.some((entry) => isRecord(entry) && entry.binding === binding)
  )
}

/** `kv_namespaces` and `r2_buckets` entries for the bindings of the storage mounts on `cloudflare-kv` and `cloudflare-r2`; the app's entry wins, and one warning names a binding with no id and no entry. */
function storageResources(hamur: HamurContext, own: Record<string, unknown>): Record<string, unknown[]> {
  const added: Record<string, unknown[]> = {}
  const seen = new Set<string>()
  for (const [mount, config] of Object.entries(hamur.options.storage)) {
    const driver = builtInName(config) ?? ""
    const resource = Object.hasOwn(STORAGE_RESOURCES, driver)
      ? STORAGE_RESOURCES[driver as keyof typeof STORAGE_RESOURCES]
      : undefined
    const binding = isPlainObject(config.options) ? config.options.binding : undefined
    if (!resource || typeof binding !== "string" || !binding || seen.has(binding) || bindingKey(own, binding)) continue
    seen.add(binding)
    const variable = `HAMUR_CF_${binding.toUpperCase().replace(/[^A-Z0-9_]/g, "_")}_ID`
    const id = hamur.options.cloudflare.bindings?.[binding]?.id || process.env[variable]
    if (id) {
      const existing = Array.isArray(own[resource.key]) ? (own[resource.key] as unknown[]) : []
      added[resource.key] = [...(added[resource.key] ?? existing), resource.entry(binding, id)]
    } else {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2059",
          diagnostic("HAMUR_W2059", {
            mount: JSON.stringify(mount),
            driver,
            binding: JSON.stringify(binding),
            name: binding,
            variable,
            resource: resource.key,
          }),
        ),
      )
    }
  }
  return added
}

/** `triggers.crons` gains the Cloudflare form of each `scheduledTasks` expression after the app's own, deduplicated. */
function cronTriggers(hamur: HamurContext, own: Record<string, unknown>): { triggers?: Record<string, unknown> } {
  const forms = scheduledTaskTable(hamur).map((entry) => parseCron(entry.cron).cloudflare)
  if (!forms.length) return {}
  const triggers = isRecord(own.triggers) ? own.triggers : {}
  const crons = Array.isArray(triggers.crons) ? triggers.crons : []
  return { triggers: { ...triggers, crons: [...new Set([...crons, ...forms])] } }
}

/** Cloudflare allows at most this many `assets.run_worker_first` entries. */
const WORKER_FIRST_LIMIT = 100

/** The longest entry Cloudflare takes. */
const WORKER_FIRST_LENGTH = 100

/**
 * A route rule pattern as Cloudflare `run_worker_first` patterns, where `*` also matches `/`; an exact path also as its `/`, `.html` and
 * `/index.html` names, so every `html_handling` mode reaches the worker, each static segment raw, as browsers send it and as Cloudflare
 * writes it. With `files`, for an access rule, an exact path also covers every other file that stands for it (`routeOfFile`): `"names"`
 * lists them, `"globs"` covers them with fewer patterns, which match other files too.
 */

export function workerFirstPatterns(pattern: string, baseURL: string, files?: "globs" | "names"): string[] {
  const patterns = new Set<string>()
  const segments = ruleSegments(pattern)
  for (const encode of [String, encodeURI, encodeURIComponent]) {
    let path = baseURL.replace(/\/+$/, "")
    const exact: string[] = []
    let rest = false
    for (const segment of segments) {
      if (segment.kind === "rest") {
        rest = true
        break
      }
      if (segment.kind === "optional") exact.push(path)
      path += segment.kind === "static" ? `/${encode(segment.text)}` : "/*"
    }
    for (const one of rest ? [path] : [...exact, path]) {
      patterns.add(one || "/")
      if (one.endsWith("*")) continue
      if (files === "names") {
        const named = one ? ["", ".html"] : []
        const below = rest ? [] : ["/index.html", "/_payload.json", "/_search/*/_payload.json"]
        for (const name of [...named, ...below])
          for (const suffix of ["", ".br", ".gz", ".zst"]) if (name || suffix) patterns.add(`${one}${name}${suffix}`)
        if (!rest) patterns.add(`${one}/`).add(`${one}/index`)
        continue
      }
      if (one) patterns.add(`${one}${files ? ".*" : ".html"}`)
      if (rest) continue
      patterns.add(`${one}/`)
      patterns.add(`${one}/index${files ? "*" : ".html"}`)
      if (files) patterns.add(`${one}/_payload.json*`).add(`${one}/_search/*/_payload.json*`)
    }
    if (rest) patterns.add(`${path}/*`)
  }
  if (!files) return [...patterns]
  const last = segments.at(-1)
  // `/docs/:name(.*\.html)` names the file that answers `/docs`
  const home =
    last?.kind === "one" && last.test?.test("index.html") && !last.test.test("index")
      ? pattern.slice(0, pattern.lastIndexOf("/:")) || "/"
      : undefined
  for (const route of [routeOfFile(pattern), home])
    if (route) for (const one of workerFirstPatterns(route, baseURL, files)) patterns.add(one)
  return [...patterns]
}

/** Whether some path matches both globs, `*` standing for any characters. */
export function globsIntersect(a: string, b: string): boolean {
  const seen = new Map<number, boolean>()
  const go = (i: number, j: number): boolean => {
    const key = i * (b.length + 1) + j
    const known = seen.get(key)
    if (known !== undefined) return known
    let found: boolean
    if (i === a.length && j === b.length) found = true
    else if (a[i] === "*") found = go(i + 1, j) || (j < b.length && go(i, j + 1))
    else if (b[j] === "*") found = go(i, j + 1) || (i < a.length && go(i + 1, j))
    else found = i < a.length && j < b.length && a[i] === b[j] && go(i + 1, j + 1)
    seen.set(key, found)
    return found
  }
  return go(0, 0)
}

function ownRuleFile(hamur: HamurContext, name: "headers" | "redirects"): string {
  try {
    return readFileSync(join(hamur.options.publicDir, `_${name}`), "utf8")
  } catch (error) {
    if (["ENOENT", "ENOTDIR", "EISDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return ""
    throw error
  }
}

/** Whether the rule lines plus the app's own `_headers` or `_redirects` pass Cloudflare's limits, past which it drops rules. */
function ruleFilesOverflow(hamur: HamurContext): { headers: boolean; redirects: boolean } {
  const entries = routeRuleKeys(hamur.routeRules).flatMap(({ entries }) => entries)
  if (!entries.some((entry) => entry.headers || entry.noindex || entry.redirect))
    return { headers: false, redirects: false }
  const files = ruleFiles(hamur)
  const warnings = ruleFileWarnings({
    headers: `${ownRuleFile(hamur, "headers")}\n${files.headers}`,
    redirects: `${ownRuleFile(hamur, "redirects")}\n${files.redirects}`,
  })
  return {
    headers: warnings.some((text) => text.startsWith("_headers")),
    redirects: warnings.some((text) => text.startsWith("_redirects")),
  }
}

/** `assets.run_worker_first` from the route rules the assets binding would answer around, `cloudflare.runWorkerFirst` and the app's own entries; `true`, or more than 100 entries, is `true`. `needed`: the paths no exception may leave out. */
export function runWorkerFirst(
  hamur: HamurContext,
  own: Record<string, unknown>,
): { value: string[] | true; needed: string[] | true; warnings: string[] } {
  const configured = hamur.options.cloudflare.runWorkerFirst
  const given = isRecord(own.assets) ? own.assets.run_worker_first : undefined
  if (configured === true || given === true) return { value: true, needed: true, warnings: [] }
  const overflow = ruleFilesOverflow(hamur)
  const securityHeaders = hamur.options.server.securityHeaders
  const patterns = new Set<string>()
  const needed: Array<{
    pattern: string
    paths: string[]
    guards: Array<"basicAuth" | "ipRestriction">
    others: string[]
  }> = []
  const lifts: Array<{ kind: "basicAuth" | "ipRestriction"; paths: string[] }> = []
  for (const { pattern, entries } of routeRuleKeys(hamur.routeRules)) {
    const guarded = entries.some((entry) => entry.basicAuth || entry.ipRestriction)
    const { baseURL } = hamur.options.app
    const paths = workerFirstPatterns(pattern, baseURL, guarded ? "names" : undefined)
    for (const kind of ["basicAuth", "ipRestriction"] as const)
      if (entries.some((entry) => entry[kind] === false)) lifts.push({ kind, paths })
    const guards = (["basicAuth", "ipRestriction"] as const).filter((kind) => entries.some((entry) => entry[kind]))
    const others = ["cors", "proxy"].filter((kind) => entries.some((entry) => entry[kind as "cors" | "proxy"]))
    if (overflow.headers && entries.some((entry) => entry.headers || entry.noindex)) others.push("headers")
    if (overflow.redirects && entries.some((entry) => entry.redirect)) others.push("redirect")
    if (
      entries.some((entry) =>
        Object.entries(entry.headers ?? {}).some(
          ([name, value]) => value === false && !Object.hasOwn(securityHeaders, name.toLowerCase()),
        ),
      )
    )
      others.push("headers")
    if (!guards.length && !others.length) continue
    needed.push({ pattern, paths, guards, others: [...new Set(others)] })
    for (const path of guarded ? workerFirstPatterns(pattern, baseURL, "globs") : paths)
      patterns.add(path.length > WORKER_FIRST_LENGTH ? `${path.slice(0, WORKER_FIRST_LENGTH - 1)}*` : path)
  }
  const written: Array<[string, string]> = [
    ...(configured ?? []).map((path): [string, string] => [path, "cloudflare.runWorkerFirst"]),
    ...(Array.isArray(given) ? given.filter((item): item is string => typeof item === "string") : []).map(
      (path): [string, string] => [path, "assets.run_worker_first"],
    ),
  ]
  const warnings: string[] = []
  for (const [path, source] of written) {
    patterns.add(path)
    if (!path.startsWith("!")) continue
    const negation = path.slice(1)
    for (const { pattern, paths, guards, others } of needed) {
      if (!paths.some((one) => globsIntersect(one, negation))) continue
      const lifted = (kind: "basicAuth" | "ipRestriction") =>
        lifts.some((lift) => lift.kind === kind && lift.paths.some((one) => globsIntersect(one, negation)))
      const open = guards.filter((kind) => !lifted(kind))
      if (open.length) {
        throw new Error(
          `${source} pattern ${JSON.stringify(path)} excludes paths that route rule ${JSON.stringify(pattern)} protects with ${open.join(" and ")}, which Cloudflare would then serve without the worker; narrow the pattern, or set ${open[0]}: false on that path`,
        )
      }
      if (others.length)
        warnings.push(
          `${source} pattern ${JSON.stringify(path)} excludes paths that route rule ${JSON.stringify(pattern)} needs the worker for (${others.join(", ")}); Cloudflare serves them from the assets without it`,
        )
    }
  }
  // wrangler refuses a list in which one entry covers another
  for (const path of patterns)
    if (path.endsWith("*"))
      for (const other of patterns) if (other !== path && other.startsWith(path.slice(0, -1))) patterns.delete(other)
  const paths = [...needed.flatMap((entry) => entry.paths), ...written.map(([path]) => path)]
  if (patterns.size > WORKER_FIRST_LIMIT) {
    return {
      value: true,
      needed: paths,
      warnings: [
        ...warnings,
        `run_worker_first needs ${patterns.size} patterns, past Cloudflare's ${WORKER_FIRST_LIMIT}; using true: every request runs the worker`,
      ],
    }
  }
  return { value: [...patterns], needed: paths, warnings }
}

/** Whether the cloudflare entry takes public files from `env.ASSETS.fetch`, because `run_worker_first` sends requests for them to the worker. */
export function usesAssetsBinding(hamur: HamurContext): boolean {
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const { value } = runWorkerFirst(hamur, own)
  return value === true || value.length > 0
}

/** Cloudflare's `assets.html_handling` that serves a prerendered page at the form `app.trailingSlash` links to. */
export function htmlHandling(
  trailingSlash: ResolvedConfig["app"]["trailingSlash"],
): "drop-trailing-slash" | "force-trailing-slash" {
  return trailingSlash === "always" ? "force-trailing-slash" : "drop-trailing-slash"
}

/** The warning for an app's own `assets.html_handling` that redirects the link or serves no file at it; none for the derived value, nor for `auto-trailing-slash` over `file` pages. */
function keptHtmlHandling(hamur: HamurContext, given: unknown): string | undefined {
  const { trailingSlash } = hamur.options.app
  const derived = htmlHandling(trailingSlash)
  if (typeof given !== "string" || given === derived) return undefined
  const always = trailingSlash === "always"
  const effects: Record<string, string | undefined> = {
    "auto-trailing-slash":
      always || hamur.options.prerender.format === "file" ? undefined : "redirect /about to /about/ (307)",
    "force-trailing-slash": "redirect /about to /about/ (307)",
    "drop-trailing-slash": "redirect /about/ to /about (307)",
    none: "serve no file at /about",
  }
  const effect = Object.hasOwn(effects, given) ? effects[given] : undefined
  if (effect === undefined) return undefined
  return diagnostic("HAMUR_W2060", {
    key: "html_handling",
    value: JSON.stringify(given),
    outcome: `in the app's wrangler config makes Cloudflare ${effect}, while app.trailingSlash ${JSON.stringify(trailingSlash)} links to ${always ? "/about/" : "/about"}; the preset would write ${JSON.stringify(derived)}, so remove the key to get it`,
  })
}

/** Takes `assets.base_path` out of `given` when the output already has the files below `app.baseURL`, and says so. */
function dropBasePath(hamur: HamurContext, given: Record<string, unknown>): string[] {
  const { baseURL } = hamur.options.app
  if (baseURL === "/" || given.base_path === undefined) return []
  const path = JSON.stringify(given.base_path)
  delete given.base_path
  return [
    diagnostic("HAMUR_W2060", {
      key: "base_path",
      value: path,
      outcome: `is left out: the public files are already below app.baseURL ${JSON.stringify(baseURL)}`,
    }),
  ]
}

/** The `assets` key of the `cloudflare-static` `.output/wrangler.json`: the derived `html_handling` and `404-page` under the app's keys, `directory` always `"public"`; no `binding` and no `run_worker_first`, since nothing runs. */
export function cloudflareStaticAssets(
  hamur: HamurContext,
  own: Record<string, unknown>,
): { assets: Record<string, unknown>; warnings: string[] } {
  const given = { ...(isRecord(own.assets) ? own.assets : {}) }
  delete given.binding
  delete given.run_worker_first
  const warnings = dropBasePath(hamur, given)
  const handling = keptHtmlHandling(hamur, given.html_handling)
  if (handling) warnings.push(handling)
  if (given.directory !== undefined && given.directory !== "public")
    warnings.push(
      diagnostic("HAMUR_W2060", {
        key: "directory",
        value: JSON.stringify(given.directory),
        outcome: `in the app's wrangler config is replaced by "public"`,
      }),
    )
  return {
    assets: {
      html_handling: htmlHandling(hamur.options.app.trailingSlash),
      not_found_handling: "404-page",
      ...given,
      directory: "public",
    },
    warnings,
  }
}

/** The `assets` key of `.output/wrangler.json`: the app's keys under the preset's, `not_found_handling` always `"none"`, and `run_worker_first`. */
function cloudflareAssets(
  hamur: HamurContext,
  own: Record<string, unknown>,
): { assets: Record<string, unknown>; warnings: string[] } {
  const given = { ...(isRecord(own.assets) ? own.assets : {}) }
  const { value, warnings: workerWarnings } = runWorkerFirst(hamur, own)
  const warnings = [
    ...workerWarnings.map((warning) => diagnostic("HAMUR_W2061", warning)),
    ...dropBasePath(hamur, given).map((warning) => diagnostic("HAMUR_W2060", warning)),
  ]
  const handling = given.not_found_handling
  if (handling !== undefined && handling !== "none")
    warnings.push(
      diagnostic(
        "HAMUR_W2060",
        diagnostic("HAMUR_W2060", {
          key: "not_found_handling",
          value: JSON.stringify(handling),
          outcome: 'is replaced by "none": Hamur answers a miss itself',
        }),
      ),
    )
  return {
    assets: {
      html_handling: htmlHandling(hamur.options.app.trailingSlash),
      ...given,
      ...(value === true || value.length ? { run_worker_first: value } : {}),
      not_found_handling: "none",
      directory: "public",
      binding: "ASSETS",
    },
    warnings,
  }
}

/** What Cloudflare reads at the root of the public files and never serves. */
const PAGES_META = new Set(["_routes.json", "_headers", "_redirects"])

const CLOUDFLARE_PRESETS = new Set(["cloudflare", "cloudflare-pages", "cloudflare-pages-static", "cloudflare-static"])

/** The folder in which a finished build has the files of `app.baseURL`. */
export const builtPublicDir = (
  preset: string,
  { app, outputDir }: Pick<ResolvedConfig, "app" | "outputDir">,
): string =>
  CLOUDFLARE_PRESETS.has(preset) ? belowBase(join(outputDir, "public"), app.baseURL) : join(outputDir, "public")

/** Moves the files of `.output/public/` below `app.baseURL`, since Cloudflare serves a file at its path in that directory. */
export async function movePublicBelowBase(hamur: HamurContext): Promise<void> {
  const { app, outputDir } = hamur.options
  const publicDir = join(outputDir, "public")
  const below = belowBase(publicDir, app.baseURL)
  if (below === publicDir) return
  const held = join(outputDir, "public-moving")
  await rm(held, { recursive: true, force: true })
  await rename(publicDir, held)
  await mkdir(dirname(below), { recursive: true })
  await rename(held, below)
  for (const name of [...PAGES_META, "_worker.js"])
    if (existsSync(join(below, name))) await rename(join(below, name), join(publicDir, name))
}

/**
 * Adds the `_redirects` line that answers a prerendered home page at `/app/`: `drop-trailing-slash` would redirect it to `/app`,
 * which is outside the cookies and the service worker of `/app/`. A line that already decides the home page stays alone.
 */

export async function keepHomeSlash(hamur: HamurContext, handling: unknown): Promise<void> {
  const home = hamur.options.app.baseURL
  const publicDir = join(hamur.options.outputDir, "public")
  if (home === "/" || handling !== "drop-trailing-slash") return
  if (!existsSync(join(publicDir, decodeURIComponent(home), "index.html"))) return
  const file = Bun.file(join(publicDir, "_redirects"))
  const text = (await file.exists()) ? await file.text() : ""
  const bare = home.slice(0, -1)
  const decided = rulesOf(text).some((line) => {
    const from = line.trim().split(/\s+/)[0]!.replace(/:\w+/g, "*")
    return globsIntersect(from, home) || globsIntersect(from, bare)
  })
  if (!decided) await Bun.write(file, `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${home} ${bare} 200\n`)
}

/** The rule that uploads the server's `.mjs` modules beside `server/index.mjs`. Wrangler's default rules match no JavaScript file, so `find_additional_modules` alone uploads the entry only. */
export const SERVER_MODULE_RULE = { type: "ESModule", globs: ["**/*.mjs"] }

/** The app's `rules`, then `SERVER_MODULE_RULE` unless the app has an `ESModule` rule of its own. */
export function moduleRules(own: unknown): unknown[] {
  const rules = Array.isArray(own) ? own : []
  return rules.some((rule) => isRecord(rule) && rule.type === "ESModule") ? rules : [...rules, SERVER_MODULE_RULE]
}

/** `.output/wrangler.json` for `wrangler deploy`: the app's `wrangler.json`, `.jsonc` or `.toml` with the preset's keys over it, and `.wrangler/deploy/config.json` pointing at it. */
export async function finalizeCloudflare(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "cloudflare")
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const flags = Array.isArray(own.compatibility_flags) ? own.compatibility_flags : []
  const objects = durableObjects(
    own,
    serverExports(doorTable(hamur))
      .filter(({ durable }) => durable)
      .map(({ name }) => name),
  )
  const branched = Object.keys(await serverBranches(hamur)).length > 0
  const { assets, warnings } = cloudflareAssets(hamur, own)
  for (const warning of warnings) buildLogger("hamur").warn(warning)
  const mapWarning =
    own.upload_source_maps === undefined
      ? await sourceMapLimitWarning(
          join(hamur.options.outputDir, "server"),
          resolveSourcemap(hamur.options).serverSources,
          typeof hamur.options.build.sourcemap === "string",
        )
      : undefined
  if (mapWarning) buildLogger("hamur").warn(mapWarning)
  const config = {
    name: await projectName(hamur),
    ...relocateWranglerPaths(hamur, own),
    ...(mapWarning ? { upload_source_maps: false } : {}),
    main: "server/index.mjs",
    compatibility_date: compatibilityDate(own),
    compatibility_flags: compatibilityFlags(hamur, flags),
    no_bundle: true,
    ...(branched ? { find_additional_modules: true, rules: moduleRules(own.rules) } : {}),
    assets,
    ...cronTriggers(hamur, own),
    ...taskQueue(own, platformQueue(hamur)),
    ...storageResources(hamur, own),
    ...objects,
    ...(hamur.options.cloudflare.observability && own.observability === undefined
      ? { observability: { enabled: true } }
      : {}),
    ...(usesSocketObject(hamur) ? socketObjectConfig({ ...own, ...objects }) : {}),
  }
  const output = join(hamur.options.outputDir, "wrangler.json")
  await Bun.write(output, `${JSON.stringify(config, null, 2)}\n`)
  const deployConfig = join(hamur.options.rootDir, ".wrangler/deploy/config.json")
  const configPath = relative(dirname(deployConfig), output).split(sep).join("/")
  await Bun.write(deployConfig, `${JSON.stringify({ configPath }, null, 2)}\n`)
  await movePublicBelowBase(hamur)
  await writeRuleFiles(hamur, join(hamur.options.outputDir, "public"), true)
  await keepHomeSlash(hamur, assets.html_handling)
  buildLogger("hamur").info(`Deploy with: ${WRANGLER_DEPLOY}`)
}

/** A page or handler path as a glob, each param segment (`:id`, `:id?`, `**`, `**:rest`) a `*`. */
export function pathGlob(path: string): string {
  return (
    path
      .split("/")
      .map((segment) => (/[:*[]/.test(segment) ? "*" : segment))
      .join("/") || "/"
  )
}

export function pageGlobs(routes: RouteRecord[]): string[] {
  return routes.flatMap((route) => [
    ...(route.pathless ? [] : [route.path, ...(route.aliases ?? [])].map(pathGlob)),
    ...pageGlobs(route.children),
  ])
}

/** The paths below `app.baseURL` that the worker answers under the build assets directory and beside it: server functions, islands, server components, tasks, and the endpoints of `revalidate`, `clientReports`, `metrics`, `openapi` and `syncedState`. */
export function workerEndpoints(hamur: HamurContext): string[] {
  const { server } = hamur.options
  const paths = [
    "/_hamur/fn/*",
    "/_hamur/islands/*",
    "/_hamur/components/*",
    "/_hamur/tasks/*",
    "/_hamur/revalidate",
    "/_hamur/reports",
    "/_hamur/health",
    "/_hamur/metrics",
    "/_hamur/openapi.json",
    "/_hamur/synced",
    "/_hamur/cron",
    server.revalidate ? server.revalidate.path : undefined,
    server.clientReports ? server.clientReports.path : undefined,
    server.health ? server.health.path : undefined,
    server.metrics && server.metrics.prometheus ? server.metrics.prometheus.path : undefined,
    server.openapi ? server.openapi.path : undefined,
    server.openapi && server.openapi.ui ? server.openapi.ui.path : undefined,
    server.syncedState ? server.syncedState.path : undefined,
  ]
  return paths.filter((path): path is string => typeof path === "string")
}

/** The keys of the app's wrangler config that a Pages project does not take: an entry, assets, triggers and Durable Object migrations. */
const PAGES_UNSUPPORTED = [
  "main",
  "assets",
  "triggers",
  "migrations",
  "no_bundle",
  "find_additional_modules",
  "build",
  "site",
  "env",
]

/** `.output/public/_worker.js/index.js` (the server bundle as a Pages advanced-mode directory), `_routes.json`, `_headers` and `_redirects`; `.output/wrangler.json` for `wrangler pages deploy` when the app's config has bindings. */
export async function finalizeCloudflarePages(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "cloudflare-pages")
  const log = buildLogger("hamur")
  const publicDir = join(hamur.options.outputDir, "public")
  await movePublicBelowBase(hamur)
  await writeRuleFiles(hamur, publicDir, true)
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const { value, needed, warnings: workerWarnings } = runWorkerFirst(hamur, {})
  for (const warning of workerWarnings) log.warn(diagnostic("HAMUR_W2061", warning))
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const files = (await readdir(publicDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
    .filter((path) => !PAGES_META.has(path.slice(1)) && !path.startsWith("/_worker.js/"))
  // Without it Pages answers a path no file has with the home page, status 200
  const notFound = Bun.file(join(publicDir, "404.html"))
  if (!(await notFound.exists())) await Bun.write(notFound, "Not Found")
  const { include, exclude, warnings } = pagesRoutes({
    files,
    home: `${base}/`,
    needed: value,
    kept: needed,
    guarded: everyRouteRule(hamur.routeRules).some(([, rule]) => rule.basicAuth || rule.ipRestriction),
    routes: [
      ...pageGlobs(hamur.routes),
      ...hamur.serverRoutes.map((route) => pathGlob(route.path)),
      ...workerEndpoints(hamur),
    ].map((path) => `${base}${path}`),
    given: hamur.options.cloudflarePages.routes,
  })
  for (const warning of warnings) log.warn(diagnostic("HAMUR_W2062", warning))
  await Bun.write(join(publicDir, "_routes.json"), `${JSON.stringify({ version: 1, include, exclude }, null, 2)}\n`)

  const worker = join(publicDir, "_worker.js")
  await rm(worker, { recursive: true, force: true })
  await cp(join(hamur.options.outputDir, "server"), worker, { recursive: true })
  const entry = join(worker, "index.mjs")
  if (await Bun.file(entry).exists()) {
    await Bun.write(
      join(worker, "index.js"),
      (await Bun.file(entry).text()).replaceAll("index.mjs.map", "index.js.map"),
    )
    await rm(entry)
    const map = Bun.file(`${entry}.map`)
    if (await map.exists()) {
      await Bun.write(join(worker, "index.js.map"), map)
      await rm(`${entry}.map`)
    }
  }

  const resources = storageResources(hamur, own)
  const kept = Object.fromEntries(Object.entries(own).filter(([key]) => !PAGES_UNSUPPORTED.includes(key)))
  if (Object.keys(kept).length || Object.keys(resources).length) {
    const flags = Array.isArray(own.compatibility_flags) ? own.compatibility_flags : []
    const config = {
      name: await projectName(hamur),
      ...relocateWranglerPaths(hamur, kept),
      ...(isRecord(own.queues) ? { queues: { ...own.queues, consumers: undefined } } : {}),
      compatibility_date: compatibilityDate(own),
      compatibility_flags: [...new Set(["nodejs_compat", ...flags])],
      ...resources,
      pages_build_output_dir: "public",
    }
    await Bun.write(join(hamur.options.outputDir, "wrangler.json"), `${JSON.stringify(config, null, 2)}\n`)
  }
  log.info("Deploy with: wrangler pages deploy .output/public")
}

export function cloudflareProblems(hamur: HamurContext): string[] {
  if (hamur.options.server?.syncedState && hamur.options.cloudflare?.websocket === "worker") {
    return [
      `server.syncedState needs cloudflare.websocket: "durable": with "worker" each isolate would keep its own values`,
    ]
  }
  return []
}

export function cloudflarePagesProblems(hamur: HamurContext): string[] {
  if (!platformQueue(hamur)) return []
  return [
    'tasks.queue is not supported on the "cloudflare-pages" preset: a Pages Function cannot consume a queue; use the cloudflare preset',
  ]
}
