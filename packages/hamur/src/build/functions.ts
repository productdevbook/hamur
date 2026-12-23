import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { suggest } from "../shared/suggest.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { functionURL } from "../shared/function-url.ts"
import { HAMUR_E1171 } from "../shared/diagnostics/build/HAMUR_E1171.ts"
import { HAMUR_E2095 } from "../shared/diagnostics/server/HAMUR_E2095.ts"
import { HAMUR_E2100 } from "../shared/diagnostics/server/HAMUR_E2100.ts"
import { ScanError } from "../scan/pages.ts"
import { toServerRouteRecords, type HandlerImport, type ServerRouteRecord } from "../scan/server.ts"
import { kitState } from "../kit/context.ts"
import type { HamurContext } from "./context.ts"
import { layerName } from "../config/layers.ts"
import { mapImport } from "./imports.ts"
import { importPath } from "./paths.ts"
import {
  DEFINE,
  readDoor,
  readFiles,
  readRoot,
  type DoorEntry,
  type DoorReader,
  type MiddlewareRef,
  type ServerExport,
  type ServerRoot,
  pathFile,
} from "./door.ts"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import {
  findCalls,
  closing,
  identifiers,
  jsxOf,
  mask,
  members,
  parseImports,
  type CallSite,
  type ImportBinding,
} from "./source-scan.ts"
import type { McpResourceMetadata } from "../server/mcp/protocol.ts"
import { isDynamicRoute, metadataRouteError, parseUriTemplate, resourceMetadataError } from "../server/mcp/rules.ts"

export type FunctionMethod = "GET" | "POST"

/** What `method` may say; all but `GET` and `POST` go with a `route`. */
export type RouteMethod = FunctionMethod | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS" | "QUERY" | "*"

export interface ServerFunctionExport {
  /** The export's name. */
  export: string
  /** The `const` of the definition, when the file exports it under another name. */
  local?: string
  /** The wire method: `GET` or `POST`. */
  method: FunctionMethod
  /** The route's method, when it is not the wire's. */
  verb?: RouteMethod
  /** The status of a successful answer. */
  status?: number
  /** 16 hex of SHA-256 over `<root-relative file>#<export>`, or over `<door>#<name>` for a door's handler. */
  id: string
  /** `cart.addItem` */
  name: string
  /** `cart.ts#addItem` */
  label: string
  /** The `middleware` expression as written. */
  middleware?: string
  batch?: true
  prerender?: true
  route?: string
  raw?: true
  /** Always with `raw`: a socket has no stub and no id endpoint either. */
  websocket?: true
  /** Always with `raw`: a JSON-RPC route has no stub and no id endpoint. */
  jsonRpc?: true
  /** Always with `raw`: an MCP endpoint has no stub and no id endpoint. */
  mcp?: true
  /** The names the endpoint's tool, resource and prompt values are written as, for `metaWithoutRoute`. */
  mcpTools?: string[]
  /** The endpoint's `resourceMetadata`, read from its literal. */
  mcpMetadata?: McpResourceMetadata
  /** The definition has `meta`. */
  meta?: true
  /** A `GET` whose stub returns the shared `LiveQuery`. */
  live?: true
  /** The `handlerMiddleware` it runs: each door that re-exports it, then its owner's. */
  chain?: MiddlewareRef[]
  /** The named import whose one call is the `handler`. */
  handlerImport?: HandlerImport
  /** What the build reads of the handler's check. */
  authorize?: AuthorizeLiteral
  /** `<root-relative file>#<export>` of a handler with `authorize`; none for a file outside the root. */
  source?: string
}

export interface ServerFunctionFile {
  file: string
  exports: ServerFunctionExport[]
  /** The import statements the `middleware` expressions need, for the client stub. */
  imports: string[]
}

const STUB = join(import.meta.dir, "../app/server-function-call.ts")
const ENTRIES_STUB = join(import.meta.dir, "../app/entries-stub.ts")
const LIVE_STUB = join(import.meta.dir, "../app/server-function-live.ts")
const NAMING = join(import.meta.dir, "../runtime/function.ts")
const IGNORED = /\.(test|spec)\.[^/]+$|\.d\.ts$/
const q = JSON.stringify
const scanner = new Bun.Transpiler({ loader: "ts" })
const posix = (path: string) => path.split(sep).join("/")
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export const isFile = (path: string) => existsSync(path) && statSync(path).isFile()

/** The app, a layer or a module, each with its door. */
export interface DoorRoot {
  /** `#server` for the app, `#server/<name>` for a layer or a module: the door specifier, and what its ids start from. */
  specifier: string
  kind: "app" | "layer" | "module"
  name: string
  /** The folder whose files read this door as `#server`. */
  root: string
  door: string
  /** What a label's path is relative to. */
  base: string
  /** `door` as messages name it. */
  shown: string
}

/** The app's door, each layer's in priority order, then the modules'; two doors of one name fail. */
export function doorRoots(hamur: HamurContext): DoorRoot[] {
  const { options } = hamur
  const entry = (kind: DoorRoot["kind"], name: string, root: string, door: string, base: string): DoorRoot => ({
    specifier: kind === "app" ? "#server" : `#server/${name}`,
    kind,
    name,
    root,
    door,
    base,
    shown: shownPath(options.rootDir, door),
  })
  const roots = [
    entry("app", "", options.rootDir, join(options.serverDir, "index.ts"), options.serverDir),
    ...options.layers.map((layer) =>
      entry("layer", layerName(layer), layer.rootDir, join(layer.serverDir, "index.ts"), layer.serverDir),
    ),
    ...kitState(hamur).serverDoors.map(({ name, root, file }) => entry("module", name, root, file, dirname(file))),
  ]
  const named = new Map<string, DoorRoot>()
  for (const root of roots.filter((candidate) => isFile(candidate.door) && candidate.kind !== "app")) {
    const other = named.get(root.name)
    if (other?.kind === "layer" && root.kind === "layer")
      throw new ScanError(
        "HAMUR_E1168",
        diagnostic("HAMUR_E1168", {
          name: q(root.name),
          first: shownPath(options.rootDir, other.root),
          second: shownPath(options.rootDir, root.root),
        }),
      )
    if (other) throw new ScanError("HAMUR_E1169", diagnostic("HAMUR_E1169", { name: q(root.name) }))
    named.set(root.name, root)
  }
  return roots
}

/** The door `#server` means in `importer`: its root, longest first; any other file takes the app's. */
export function doorOf(roots: DoorRoot[], importer: string | undefined): DoorRoot {
  const within =
    importer === undefined ? [] : roots.filter(({ root }) => importer === root || importer.startsWith(`${root}${sep}`))
  return within.sort((a, b) => b.root.length - a.root.length)[0] ?? roots[0]!
}

/** One name of a door with the handler it reaches. */
export interface DoorExport extends Pick<DoorEntry, "name" | "file" | "exported"> {
  handler: ServerFunctionExport
}

export interface DoorTable {
  roots: DoorRoot[]
  /** Door file → what it exports. */
  doors: Map<string, DoorExport[]>
  /** Definition file → its handlers. */
  files: Map<string, ServerFunctionFile>
  /** Door file → what its `defineServer` says. */
  servers: Map<string, ServerRoot>
  /** Handler id → its `handlerMiddleware`. */
  chains: Map<string, MiddlewareRef[]>
  /** The files `handlerMiddleware` lists; the guard lets exactly these through. */
  listed: Set<string>
  /** Every file the table was read from, each door's path whether or not it exists, and the folders a specifier was looked up in. */
  inputs: Set<string>
}

/** Every door followed to its definitions, with no user code run. One definition has one id, its owner's, whichever doors export it. */
export function doorTable(hamur: HamurContext): DoorTable {
  const roots = doorRoots(hamur)
  const { rootDir } = hamur.options
  const shown = (file: string) => shownPath(rootDir, file)
  const read = new Map<string, DoorEntry[]>()
  const readers = new Map<string, DoorReader>()
  const searched = new Set<string>()
  const readerOf = (root: DoorRoot): DoorReader => {
    let reader = readers.get(root.door)
    if (!reader) {
      const foreign = (specifier: string) => {
        const other = roots.find((candidate) => candidate.specifier === specifier)
        return other && (isFile(other.door) ? entriesOf(other) : [])
      }
      readers.set(
        root.door,
        (reader = {
          owner: root.specifier,
          shown,
          foreign,
          file: (name, door) => rootFile(hamur, name, door, searched),
        }),
      )
    }
    return reader
  }
  const entriesOf = (root: DoorRoot): DoorEntry[] => {
    const known = read.get(root.door)
    if (known) return known
    read.set(root.door, [])
    const entries = readDoor(root.door, readerOf(root))
    read.set(root.door, entries)
    return entries
  }
  const opened = roots.filter(({ door }) => isFile(door))
  const owners = new Map<string, DoorEntry>()
  const key = ({ file, local }: DoorEntry) => `${file}#${local}`
  for (const root of opened) {
    for (const entry of entriesOf(root)) if (!owners.has(key(entry))) owners.set(key(entry), entry)
  }
  const byFile = new Map<string, DoorEntry[]>()
  for (const entry of owners.values()) byFile.set(entry.file, [...(byFile.get(entry.file) ?? []), entry])
  const files = new Map<string, ServerFunctionFile>()
  const handlers = new Map<string, ServerFunctionExport>()
  for (const [file, entries] of byFile) {
    const code = readFileSync(file, "utf8")
    const parsed = parseDefinitions(
      code,
      shown(file),
      entries.map(({ local }) => local),
      hamur.options.experimental.mcp,
    )
    const rows = entries.map((entry, index): ServerFunctionExport => {
      const owner = roots.find(({ specifier }) => specifier === entry.owner)!
      const prefix = owner.kind === "app" ? "" : `${owner.name}/`
      const { export: local, method, ...options } = parsed[index]!
      const handler: ServerFunctionExport = {
        export: entry.exported,
        ...(local === entry.exported ? {} : { local }),
        method,
        id: functionId(entry.owner, entry.ownerName),
        name: owner.kind === "app" ? entry.ownerName : `${owner.name}.${entry.ownerName}`,
        label: `${prefix}${posix(relative(owner.base, file))}#${local}`,
        ...options,
        ...(options.authorize && !isAbsolute(shown(file)) ? { source: `${shown(file)}#${local}` } : {}),
      }
      handlers.set(key(entry), handler)
      return handler
    })
    files.set(file, { file, exports: rows, imports: middlewareImports(code, shown(file), parsed) })
  }
  const doors = new Map(
    opened.map((root) => [
      root.door,
      entriesOf(root).flatMap(({ name, file, exported, local }) => {
        const handler = handlers.get(`${file}#${local}`)
        return handler ? [{ name, file, exported, handler }] : []
      }),
    ]),
  )
  const servers = new Map(
    opened.flatMap((root) => {
      const server = readRoot(root.door, readerOf(root))
      return server ? [[root.door, server] as const] : []
    }),
  )
  const chains = new Map<string, MiddlewareRef[]>()
  for (const [definition, owner] of owners) {
    const handler = handlers.get(definition)
    if (!handler) continue
    const reaching = opened.filter((root) => entriesOf(root).some((entry) => key(entry) === definition))
    const ownerRoot = reaching.find((root) => root.specifier === owner.owner)
    const chain = [...reaching.filter((root) => root !== ownerRoot), ...(ownerRoot ? [ownerRoot] : [])].flatMap(
      ({ door }) => servers.get(door)?.handlerMiddleware ?? [],
    )
    if (chain.length) chains.set(handler.id, chain)
  }
  for (const found of files.values()) found.exports = found.exports.map((row) => withChain(row, chains))
  const listed = new Set(
    [...servers.values()].flatMap(({ handlerMiddleware }) => handlerMiddleware.map(({ file }) => file)),
  )
  const inputs = new Set([
    ...roots.map(({ door }) => door),
    ...[...readers.values()].flatMap(readFiles),
    ...searched,
    ...byFile.keys(),
  ])
  return { roots, doors, files, servers, chains, listed, inputs }
}

const withChain = (row: ServerFunctionExport, chains: DoorTable["chains"]): ServerFunctionExport => {
  const chain = chains.get(row.id)
  return chain ? { ...row, chain } : row
}

/** A virtual module has no directory, so `#hamur/server-root` names each import by the file its door resolves. */
function rootFile(hamur: HamurContext, specifier: string, door: string, searched: Set<string>): string {
  const path = mapImport(specifier, door)
  const local = path.startsWith(".") || isAbsolute(path)
  const base = resolve(dirname(door), path)
  if (local) searched.add(dirname(base))
  try {
    const file = (local ? pathFile(base) : undefined) ?? Bun.resolveSync(path, dirname(door))
    if (local) searched.add(dirname(file))
    return file
  } catch {
    if (!local) return path
    throw new ScanError("HAMUR_E1149", diagnostic("HAMUR_E1149", { direction: "import", specifier: q(specifier) }), {
      at: shownPath(hamur.options.rootDir, door),
    })
  }
}

export function functionId(rootRelative: string, name: string): string {
  return new Bun.CryptoHasher("sha256").update(`${rootRelative}#${name}`).digest("hex").slice(0, 16)
}

/** The `.ts` files below `dir`, not in a dot folder, without tests or declarations. */
function serverFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  return (readdirSync(dir, { recursive: true }) as string[])
    .map(posix)
    .filter(
      (path) =>
        path.endsWith(".ts") &&
        !IGNORED.test(path) &&
        !path.split("/").some((segment) => segment === "node_modules" || segment.startsWith(".")),
    )
    .sort()
    .map((path) => join(dir, path))
}

/**
 * A door export with `meta` and no `route` that no `mcp` endpoint lists as a tool (matched by the name its value is
 * written as): only a route has an OpenAPI operation, so its `meta` reaches nobody, which is most often a forgotten `route`.
 */
export function metaWithoutRoute(hamur: HamurContext): string[] {
  const { rootDir } = hamur.options
  const files = [...doorTable(hamur).files.values()]
  const tools = new Set(files.flatMap((found) => found.exports.flatMap((entry) => entry.mcpTools ?? [])))
  return files.flatMap((found) =>
    found.exports
      .filter(
        (entry) =>
          entry.meta &&
          entry.route === undefined &&
          !tools.has(entry.local ?? entry.export) &&
          !tools.has(entry.export),
      )
      .map((entry) =>
        diagnostic("HAMUR_W1196", {
          file: shownPath(rootDir, found.file),
          name: entry.local ?? entry.export,
        }),
      ),
  )
}

/** A definition with `route` no door exports; its route does not exist, and only a build can say so. */
export function unexportedRoutes(hamur: HamurContext): string[] {
  const { rootDir } = hamur.options
  const table = doorTable(hamur)
  const warnings: string[] = []
  for (const root of table.roots.filter(({ kind, door }) => kind !== "module" && isFile(door))) {
    for (const file of serverFiles(root.base)) {
      if (file === root.door) continue
      const code = readFileSync(file, "utf8")
      if (!code.includes(DEFINE) || !/(?<![\w$])route(?![\w$])/.test(code)) continue
      const exported = new Set(table.files.get(file)?.exports.map((row) => row.local ?? row.export))
      for (const local of definedNames(code, jsxOf(file))) {
        if (exported.has(local)) continue
        const route = parseDefinitions(code, shownPath(rootDir, file), [local], hamur.options.experimental.mcp)[0]
          ?.route
        if (route !== undefined)
          warnings.push(
            diagnostic("HAMUR_W1195", {
              file: shownPath(rootDir, file),
              name: local,
              route: q(route),
              door: root.shown,
            }),
          )
      }
    }
  }
  return warnings
}

const NO_EXPORT = /^No matching export in "(.+)" for import\x20"(.+)"$/

/**
 * A door is a real module to Bun, so a name it lacks fails the build in every language, importer and line
 * included, and no client file is read to know it. This rewrites that message; `undefined` for any other.
 */
export function missingDoorExport(
  hamur: HamurContext,
  message: string,
  importer: string | undefined,
): string | undefined {
  const [, path, name] = NO_EXPORT.exec(message) ?? []
  if (path === undefined || name === undefined) return undefined
  const { rootDir } = hamur.options
  const table = doorTable(hamur)
  const door = table.roots.find(
    (root) => root.door === path || root.door === resolve(rootDir, path) || root.door === resolve(path),
  )
  if (!door) return undefined
  const from = importer === undefined ? "A file" : shownPath(rootDir, importer)
  const closed = table.doors.get(door.door)?.find((entry) => entry.name === name && entry.handler.raw)?.handler
  if (closed)
    return `${from} imports ${name} from "#server", but it is ${closed.mcp ? "an MCP endpoint" : closed.jsonRpc ? "a JSON-RPC route" : closed.websocket ? "a websocket" : "raw"}: it answers a URL, not a call`
  const other = table.roots.find(
    (root) => root.kind !== "app" && root !== door && table.doors.get(root.door)?.some((entry) => entry.name === name),
  )
  const defined = serverFiles(door.base).find((file) => {
    const code = readFileSync(file, "utf8")
    return code.includes(DEFINE) && definedNames(code, jsxOf(file)).includes(name)
  })
  const hint = other?.specifier ?? (defined ? `./${posix(relative(door.base, defined))}` : "./<file>.ts")
  return `${from} imports ${name} from "#server", which ${door.shown} does not export; add it: export { ${name} } from ${q(hint)}`
}

const CONTINUES = /^(?:[.?([`+\-*/%&|^<>=!,:]|(?:as|satisfies|in|instanceof)(?![\w$]))/

function endsDeclaration(after: string): boolean {
  const rest = after.replace(/^\s+/, "")
  return rest === "" || rest.startsWith(";") || (/^[ \t]*\r?\n/.test(after) && !CONTINUES.test(rest))
}

export interface ParsedFunction {
  export: string
  method: FunctionMethod
  verb?: RouteMethod
  status?: number
  middleware?: string
  batch?: true
  prerender?: true
  route?: string
  raw?: true
  websocket?: true
  jsonRpc?: true
  mcp?: true
  mcpTools?: string[]
  mcpMetadata?: McpResourceMetadata
  meta?: true
  live?: true
  handlerImport?: HandlerImport
  authorize?: AuthorizeLiteral
}

/** What the build reads of a handler's `authorize` key. */
export interface AuthorizeLiteral {
  action: string
  denyStatus?: 403 | 404
}

const definedNames = (source: string, jsx: boolean) =>
  [
    ...mask(source, { jsx }).matchAll(
      new RegExp(`(?<![\\w$.])const\\s+([\\w$]+)\\s*(?::[^=]+)?=\\s*(?=${DEFINE}(?![\\w$]))`, "g"),
    ),
  ].map((match) => match[1]!)

/** The definitions `names` of a file, read as `parseFunctionExports` reads an export; the rest of the file is ordinary code. `mcp` is `experimental.mcp`. */
export function parseDefinitions(source: string, shown: string, names: string[], mcp = false): ParsedFunction[] {
  const masked = mask(source, { jsx: jsxOf(shown) })
  const calls = findCalls(masked, [DEFINE])
  return names.map((name) =>
    readDefinition(
      source,
      masked,
      calls,
      name,
      new RegExp(`(?<![\\w$.])(?:export\\s+)?const\\s+${escape(name)}\\s*(?::[^=]+)?=\\s*(?=${DEFINE}(?![\\w$]))`),
      shown,
      mcp,
    ),
  )
}

/**
 * Every runtime export is `export const <name> = defineHandler(<object literal>)`; anything else throws
 * `<shown>: export "<name>" is not defined with defineHandler`. Type exports are not runtime exports.
 */
export function parseFunctionExports(source: string, shown: string): ParsedFunction[] {
  const masked = mask(source, { jsx: jsxOf(shown) })
  const fail = (problem: string): never => {
    throw new ScanError("HAMUR_E1170", diagnostic("HAMUR_E1170", { name: "*", problem }), { at: shown })
  }
  if (/(?<![\w$.])export\s*\*/.test(masked)) fail("it is not defined with defineHandler")
  let names: string[]
  try {
    names = [...new Set(scanner.scan(source).exports)]
  } catch (error) {
    throw new ScanError("HAMUR_E1170", error instanceof Error ? error.message : String(error), { at: shown })
  }
  const calls = findCalls(masked, [DEFINE])
  return names.map((name) =>
    readDefinition(
      source,
      masked,
      calls,
      name,
      new RegExp(`(?<![\\w$.])export\\s+const\\s+${escape(name)}\\s*=\\s*(?=${DEFINE}(?![\\w$]))`),
      shown,
    ),
  )
}

function readDefinition(
  source: string,
  masked: string,
  calls: CallSite[],
  name: string,
  declared: RegExp,
  shown: string,
  mcpOn = false,
): ParsedFunction {
  const fail = (problem: string): never => {
    throw new ScanError("HAMUR_E1170", diagnostic("HAMUR_E1170", { name, problem }), { at: shown })
  }
  const declaration = declared.exec(masked)
  const call = declaration && calls.find((found) => found.start === declaration.index + declaration[0].length)
  if (!call || !endsDeclaration(masked.slice(call.close + 1))) return fail("it is not defined with defineHandler")
  const inside = masked.slice(call.open + 1, call.close)
  const at = inside.search(/\S/)
  const open = call.open + 1 + at
  const close = at === -1 || inside[at] !== "{" ? -1 : closing(masked, open)
  if (close === -1 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close)))
    return fail("defineHandler needs an object literal")
  let written: RouteMethod | undefined
  let middleware: string | undefined
  let cache = false
  let batch = false
  let prerender = false
  let route: string | undefined
  let raw = false
  let status: number | undefined
  let output = false
  let events = false
  let input = false
  let websocket = false
  let jsonRpc = false
  let mcp = false
  let mcpTools: string[] = []
  let mcpMetadata: McpResourceMetadata | undefined
  let meta = false
  let live = false
  let form = false
  let generator: boolean | undefined
  let handler = false
  let handlerImport: HandlerImport | undefined
  let authorize: AuthorizeLiteral | undefined
  for (const part of members(masked, open, close)) {
    const code = masked.slice(part.start, part.end)
    if (/^\s*\.\.\./.test(code)) return fail("the options of defineHandler are written out, not spread")
    const from = part.start + code.search(/\S/)
    const keyed = MEMBER_KEY.exec(source.slice(from, part.end))
    if (keyed && (keyed[1] ?? keyed[2] ?? keyed[3]) === "authorize") {
      authorize = readAuthorizeLiteral(source, masked, from + keyed[0].length, part.end, (message) => fail(message))
      continue
    }
    const listed = /^\s*(?:middleware|(["'])middleware\1)\s*(?=[:(,]|$)/.exec(code)
    if (listed) {
      const rest = source.slice(part.start + listed[0].length, part.end)
      middleware = rest.trim() === "" ? "middleware" : /^\s*:/.test(rest) ? rest.replace(/^\s*:/, "").trim() : undefined
      if (middleware === undefined) return fail("middleware must be a list")
      continue
    }
    if (/^\s*(?:cache|(["'])cache\1)\s*(?=[:(,]|$)/.test(source.slice(part.start, part.end))) {
      cache = true
      continue
    }
    const flag = /^\s*(?:batch|(["'])batch\1)\s*(?=[:(,]|$)/.exec(source.slice(part.start, part.end))
    if (flag) {
      const value = /^\s*:\s*(true|false)\s*$/.exec(source.slice(part.start + flag[0].length, part.end))
      if (!value) return fail("batch must be true or false")
      batch = value[1] === "true"
      continue
    }
    const prerenderKey = /^\s*(?:prerender|(["'])prerender\1)\s*(?=[:(,]|$)/.exec(source.slice(part.start, part.end))
    if (prerenderKey) {
      const value = source.slice(part.start + prerenderKey[0].length, part.end)
      if (!/^\s*:\s*(?:true|false|\{[\s\S]*\})\s*$/.test(value))
        return fail("prerender must be true or an object with inputs")
      prerender = !/^\s*:\s*false\s*$/.test(value)
      continue
    }
    const text = source.slice(part.start, part.end)
    if (/^\s*(?:output|(["'])output\1)\s*(?=[:(,]|$)/.test(text)) {
      output = true
      continue
    }
    if (/^\s*(?:events|(["'])events\1)\s*(?=[:(,]|$)/.test(text)) {
      events = true
      continue
    }
    if (/^\s*(?:input|(["'])input\1)\s*(?=[:(,]|$)/.test(text)) {
      input = true
      continue
    }
    if (/^\s*(?:websocket|(["'])websocket\1)\s*(?=[:(,]|$)/.test(text)) {
      websocket = true
      continue
    }
    if (/^\s*(?:jsonRpc|(["'])jsonRpc\1)\s*(?=[:(,]|$)/.test(text)) {
      jsonRpc = true
      continue
    }
    const mcpKey = /^\s*(?:mcp|(["'])mcp\1)\s*(?=[:(,]|$)/.exec(text)
    if (mcpKey) {
      if (!mcpOn)
        throw new ScanError(
          HAMUR_E1171,
          {},
          {
            at: `${shown}#${name}`,
          },
        )
      mcp = true
      ;({ named: mcpTools, metadata: mcpMetadata } = readMcpLiteral(
        source,
        masked,
        part.start + mcpKey[0].length,
        part.end,
        `${shown}#${name}`,
      ))
      continue
    }
    if (/^\s*(?:meta|(["'])meta\1)\s*(?=[:(,]|$)/.test(text)) {
      meta = true
      continue
    }
    const liveKey = /^\s*(?:live|(["'])live\1)\s*(?=[:(,]|$)/.exec(text)
    if (liveKey) {
      const value = /^\s*:\s*(true|false)\s*$/.exec(text.slice(liveKey[0].length))
      if (!value) return fail("live must be true or false")
      live = value[1] === "true"
      continue
    }
    if (/^\s*(?:form|(["'])form\1)\s*(?=[:(,]|$)/.test(text)) {
      form = true
      continue
    }
    if (/^\s*async\s*\*\s*(?:handler|(["'])handler\1)\s*\(/.test(code)) {
      handler = true
      generator = true
      continue
    }
    const handlerKey = /^\s*(?:async\s+)?(?:handler|(["'])handler\1)\s*(?=[:(,]|$)/.exec(text)
    if (handlerKey) {
      handler = true
      const rest = code.slice(handlerKey[0].length)
      generator = /^\s*:\s*async\s+function\s*\*/.test(rest)
        ? true
        : /^\s*(?:\(|:\s*(?:async\s+)?(?:function\b|\(|[\w$]+\s*=>))/.test(rest)
          ? false
          : undefined
      handlerImport = importedCall(source, masked, part.start + handlerKey[0].length, part.end)
      continue
    }
    const routeKey = /^\s*(?:route|(["'])route\1)\s*(?=[:(,]|$)/.exec(text)
    if (routeKey) {
      const value = /^\s*:\s*(["'])([^"'\n]*)\1\s*$/.exec(text.slice(routeKey[0].length))
      if (!value) return fail("route must be a string literal")
      route = value[2]
      continue
    }
    const rawKey = /^\s*(?:raw|(["'])raw\1)\s*(?=[:(,]|$)/.exec(text)
    if (rawKey) {
      const value = /^\s*:\s*(true|false)\s*$/.exec(text.slice(rawKey[0].length))
      if (!value) return fail("raw must be true or false")
      raw = value[1] === "true"
      continue
    }
    const statusKey = /^\s*(?:status|(["'])status\1)\s*(?=[:(,]|$)/.exec(text)
    if (statusKey) {
      const value = /^\s*:\s*(\d+)\s*$/.exec(text.slice(statusKey[0].length))
      status = value ? Number(value[1]) : Number.NaN
      if (!Number.isInteger(status) || status < 200 || status > 299) return fail(HAMUR_E2095.message)
      continue
    }
    const key = /^\s*(?:method|(["'])\s*method\s*\1)\s*(?=[:(,]|$)/.exec(code)
    if (!key) continue
    const value = /^\s*:\s*(["'])(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|QUERY|\*)\1\s*$/.exec(
      text.slice(key[0].length),
    )
    if (!value) return fail(`method must be "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "QUERY" or "*"`)
    written = value[2] as RouteMethod
  }
  if (mcp) {
    if (route === undefined) return fail("mcp needs a route")
    if (
      handler ||
      input ||
      output ||
      raw ||
      status !== undefined ||
      events ||
      cache ||
      prerender ||
      batch ||
      live ||
      jsonRpc ||
      websocket
    )
      return fail(
        `mcp cannot be used with handler, input, output, raw, status, events, cache, prerender, batch, live, jsonRpc or websocket: its tools answer`,
      )
    if (written !== undefined && written !== "POST") return fail(`mcp needs method "POST"`)
    if (mcpMetadata && isDynamicRoute(route)) return fail(metadataRouteError(route))
  }
  if (jsonRpc) {
    if (route === undefined) return fail("jsonRpc needs a route")
    if (handler || input || output || raw || status !== undefined || events || cache || prerender || batch || live)
      return fail(
        `jsonRpc cannot be used with handler, input, output, raw, status, events, cache, prerender, batch or live: its methods answer`,
      )
    if (!websocket && written !== undefined && written !== "POST") return fail(`jsonRpc needs method "POST"`)
  }
  if (live) {
    if (generator === false) return fail(HAMUR_E2100.message)
    if (written !== undefined && written !== "GET") return fail(`live needs method "GET"`)
    if (route !== undefined || raw || websocket || batch || cache || prerender || output || form)
      return fail(
        `live cannot be used with route, raw, websocket, jsonRpc, batch, cache, prerender, output or form: a live handler answers its own stream`,
      )
  }
  if (websocket) {
    if (route === undefined) return fail("websocket needs a route")
    if (input || output || events || raw || status !== undefined)
      return fail(
        `websocket cannot be used with input, output, events, raw or status: a socket has hooks, not an answer`,
      )
    if (handler) return fail("websocket cannot be used with handler: a socket has hooks, not an answer")
    if (written !== undefined && written !== "GET") return fail(`websocket needs method "GET"`)
  }
  const method: RouteMethod = written ?? (websocket || live ? "GET" : "POST")
  if (route === undefined && method !== "GET" && method !== "POST")
    return fail(`method ${q(method)} needs a route; without one a handler is called with GET or POST`)
  if (method === "*" && !raw) return fail(`method "*" needs raw: true; a typed handler has one method`)
  if (raw && route === undefined) return fail("raw needs a route")
  if (raw && output) return fail("raw cannot be used with output: a raw answer is not read")
  if (raw && cache) return fail("raw cannot be used with cache: a raw answer is not stored")
  if (route !== undefined && batch) return fail("route cannot be used with batch: a route answers one call")
  if (route === undefined && status !== undefined) return fail("status needs route")
  if (route === undefined && events) return fail("events needs route")
  if (events && output) return fail("events cannot be used with output: a route has one success body")
  if (route !== undefined) {
    if (/(?:^|\/)\*\*\/*$/.test(route))
      return fail(
        `route ${q(route)} has an unnamed catch-all; name it (${q(`${route.replace(/\/*$/, "")}:rest`)}) so input can hold it`,
      )
    try {
      toServerRouteRecords({ route }, () => `route`)
    } catch (error) {
      return fail((error as ScanError).text)
    }
  }
  if (cache && method !== "GET") return fail(`cache needs method "GET"`)
  if (batch && method !== "POST") return fail(`batch needs method "POST"`)
  if (prerender && method !== "GET") return fail(`prerender needs method "GET"`)
  if (authorize && (cache || prerender))
    return fail("authorize cannot be used with cache or prerender: a stored answer is not checked")
  if (middleware && (cache || prerender) && listsAccessToken(source, masked, middleware, jsxOf(shown)))
    return fail(`requireAccessToken cannot be used with cache or prerender: a stored answer is not checked`)
  const wire: FunctionMethod = method === "GET" ? "GET" : "POST"
  return {
    export: name,
    method: wire,
    ...(method !== wire ? { verb: method } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(middleware !== undefined ? { middleware } : {}),
    ...(batch ? { batch: true as const } : {}),
    ...(prerender ? { prerender: true as const } : {}),
    ...(route !== undefined ? { route } : {}),
    ...(raw || websocket || jsonRpc || mcp ? { raw: true as const } : {}),
    ...(websocket ? { websocket: true as const } : {}),
    ...(jsonRpc ? { jsonRpc: true as const } : {}),
    ...(mcp ? { mcp: true as const, mcpTools, ...(mcpMetadata ? { mcpMetadata } : {}) } : {}),
    ...(meta ? { meta: true as const } : {}),
    ...(live ? { live: true as const } : {}),
    ...(handlerImport ? { handlerImport } : {}),
    ...(authorize ? { authorize } : {}),
  }
}

/** Whether the `middleware` expression names the `requireAccessToken` of `@hamur/auth`, under any local name. */
function listsAccessToken(source: string, masked: string, middleware: string, jsx: boolean): boolean {
  const used = identifiers(mask(middleware, { jsx }))
  return parseImports(source, masked).some(
    ({ specifier, bindings }) =>
      specifier === "@hamur/auth/middleware" &&
      bindings.some(({ imported, local }) => imported === "requireAccessToken" && used.has(local)),
  )
}

const AUTHORIZE_KEYS = ["action", "resource", "context", "denyStatus"]
const AUTHORIZE_LITERAL = "authorize must be an object literal; the build reads its action"

/** The action and `denyStatus` of `authorize`, read from the literal between `start` (after the key) and `end`. */
function readAuthorizeLiteral(
  source: string,
  masked: string,
  start: number,
  end: number,
  fail: (message: string) => never,
): AuthorizeLiteral {
  const literal = literalAt(masked, start, end) ?? fail(AUTHORIZE_LITERAL)
  let action: string | undefined
  let denyStatus: 403 | 404 | undefined
  for (const part of members(masked, literal.open, literal.close)) {
    const code = masked.slice(part.start, part.end)
    const from = part.start + /^\s*(?:async\s+(?=[\w$"']))?/.exec(code)![0].length
    const key = MEMBER_KEY.exec(source.slice(from, part.end))
    if (!key) return fail(AUTHORIZE_LITERAL)
    const name = (key[1] ?? key[2] ?? key[3])!
    const at = from + key[0].length
    if (!AUTHORIZE_KEYS.includes(name)) fail(`authorize has no ${q(name)} (it takes: ${AUTHORIZE_KEYS.join(", ")})`)
    if (name === "action") action = stringAt(source, at, part.end)
    if (name === "denyStatus") {
      const value = /^\s*:\s*(403|404)\s*$/.exec(masked.slice(at, part.end))
      if (!value) return fail("authorize.denyStatus must be 403 or 404")
      denyStatus = Number(value[1]) as 403 | 404
    }
  }
  if (action === undefined) return fail("authorize.action must be a string literal")
  return { action, ...(denyStatus ? { denyStatus } : {}) }
}

const MCP_LITERAL = "mcp must be an object literal; the build reads its names"
const LISTS = new Set(["tools", "resources", "prompts"])
const METADATA_LITERAL = "mcp.resourceMetadata must be an object literal of string array literals; the build reads it"
const STRING_LITERAL = /^\s*(?:"([^"\\\n]*)"|'([^'\\\n]*)')\s*$/
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/
const MEMBER_KEY = /^(?:([A-Za-z_$][\w$]*)|"([^"\\\n]*)"|'([^'\\\n]*)')\s*(?=[:(,]|$)/

/** The object literal that is the whole value between `start` (after the key) and `end`: its braces in masked code. */
function literalAt(masked: string, start: number, end: number): { open: number; close: number } | undefined {
  const value = /^\s*:\s*\{/.exec(masked.slice(start, end))
  if (!value) return undefined
  const open = start + value[0].length - 1
  const close = closing(masked, open)
  return close !== -1 && close < end && masked.slice(close + 1, end).trim() === "" ? { open, close } : undefined
}

const IDENTIFIER = /^\s*:\s*([A-Za-z_$][\w$]*)\s*$/
const HANDLER_KEY = /^\s*handler\s*(?::\s*([A-Za-z_$][\w$]*))?\s*$/

/** The identifier a tool value names: `name`, `name: fn` or `name: { handler: fn, … }`; `undefined` for any other expression. */
function toolIdentifier(masked: string, key: string, start: number, end: number): string | undefined {
  const rest = masked.slice(start, end)
  if (rest.trim() === "") return key
  const named = IDENTIFIER.exec(rest)
  if (named) return named[1]
  const wrapped = literalAt(masked, start, end)
  if (!wrapped) return undefined
  for (const part of members(masked, wrapped.open, wrapped.close)) {
    const handler = HANDLER_KEY.exec(masked.slice(part.start, part.end))
    if (handler) return handler[1] ?? "handler"
  }
  return undefined
}

/** The string literal that is the whole value between `start` (after the key) and `end`; `undefined` for any other expression. */
function stringAt(source: string, start: number, end: number): string | undefined {
  const value = /^\s*:/.exec(source.slice(start, end))
  if (!value) return undefined
  const found = STRING_LITERAL.exec(source.slice(start + value[0].length, end))
  return found ? (found[1] ?? found[2]) : undefined
}

/** The members of the object literal that is the value between `start` and `end`, each with its literal key; `undefined` when one is not. */
function keyedMembers(
  source: string,
  masked: string,
  start: number,
  end: number,
): Array<{ key: string; start: number; end: number }> | undefined {
  const literal = literalAt(masked, start, end)
  if (!literal) return undefined
  const found: Array<{ key: string; start: number; end: number }> = []
  for (const part of members(masked, literal.open, literal.close)) {
    const from = part.start + masked.slice(part.start, part.end).search(/\S/)
    const key = MEMBER_KEY.exec(source.slice(from, part.end))
    if (!key) return undefined
    found.push({ key: key[1] ?? key[2] ?? key[3]!, start: from + key[0].length, end: part.end })
  }
  return found
}

/** `resourceMetadata` is an object literal of string array literals, checked as at definition. */
function readMetadataLiteral(
  source: string,
  masked: string,
  start: number,
  end: number,
  fail: (message: string) => never,
): McpResourceMetadata {
  const keys = keyedMembers(source, masked, start, end) ?? fail(METADATA_LITERAL)
  const value: Record<string, string[]> = {}
  for (const { key, start: at, end: to } of keys) {
    const list = /^\s*:\s*\[/.exec(masked.slice(at, to))
    if (!list) return fail(METADATA_LITERAL)
    const open = at + list[0].length - 1
    const close = closing(masked, open)
    if (close === -1 || close >= to || masked.slice(close + 1, to).trim() !== "") return fail(METADATA_LITERAL)
    value[key] = members(masked, open, close).map(
      (item) =>
        STRING_LITERAL.exec(source.slice(item.start, item.end))
          ?.slice(1)
          .find((text) => text !== undefined) ?? fail(METADATA_LITERAL),
    )
  }
  const wrong = resourceMetadataError(value)
  if (wrong) return fail(wrong)
  return value as unknown as McpResourceMetadata
}

/** A resource is an object literal whose `uri` or `uriTemplate` is a string literal, checked as at definition. */
function readResourceLiteral(
  source: string,
  masked: string,
  name: string,
  start: number,
  end: number,
  owners: Map<string, string>,
  fail: (message: string) => never,
): void {
  const label = `mcp resource ${q(name)}`
  const shape = `${label}: uri and uriTemplate must be string literals; the build reads them`
  const keys = keyedMembers(source, masked, start, end) ?? fail(shape)
  const uri = keys.find(({ key }) => key === "uri")
  const template = keys.find(({ key }) => key === "uriTemplate")
  if (!uri === !template) return fail(diagnostic("HAMUR_E2334", { label }))
  const found = (uri ?? template)!
  const written = stringAt(source, found.start, found.end) ?? fail(shape)
  const parsed = found.key === "uriTemplate" ? parseUriTemplate(written) : undefined
  if (typeof parsed === "string") return fail(`${label}: ${parsed}`)
  const owner = owners.get(`${found.key} ${written}`)
  if (owner !== undefined)
    return fail(diagnostic("HAMUR_E2337", { label, key: found.key, written: q(written), owner: q(owner) }))
  owners.set(`${found.key} ${written}`, name)
}

/**
 * `mcp` and its `tools`, `resources` and `prompts` are object literals with literal keys, each tool name the rule of
 * A value is any expression, except a resource's `uri` or `uriTemplate` and `resourceMetadata`. Returns the names the
 * values are written as and the metadata.
 */
function readMcpLiteral(
  source: string,
  masked: string,
  start: number,
  end: number,
  label: string,
): { named: string[]; metadata?: McpResourceMetadata } {
  const fail = (message: string): never => {
    throw new ScanError("HAMUR_E1172", message, { at: label })
  }
  const keys = keyedMembers(source, masked, start, end) ?? fail(MCP_LITERAL)
  const named: string[] = []
  let metadata: McpResourceMetadata | undefined
  const owners = new Map<string, string>()
  for (const { key, start: at, end: to } of keys) {
    if (key === "resourceMetadata") metadata = readMetadataLiteral(source, masked, at, to, fail)
    if (!LISTS.has(key)) continue
    const entries =
      keyedMembers(source, masked, at, to) ?? fail(`mcp.${key} must be an object literal; the build reads its names`)
    for (const entry of entries) {
      if (key === "tools" && !TOOL_NAME.test(entry.key))
        return fail(diagnostic("HAMUR_E1084", { name: q(entry.key).slice(1, -1) }))
      if (key === "resources") readResourceLiteral(source, masked, entry.key, entry.start, entry.end, owners, fail)
      const identifier = toolIdentifier(masked, entry.key, entry.start, entry.end)
      if (identifier !== undefined) named.push(identifier)
    }
  }
  return { named, ...(metadata ? { metadata } : {}) }
}

/** `<id>(…)` and nothing else between `start` (after the key) and `end`, where `<id>` is a named value import of the file. */
function importedCall(source: string, masked: string, start: number, end: number): HandlerImport | undefined {
  const callee = /^\s*:\s*([A-Za-z_$][\w$]*)\s*(?:<[^()<>]*(?:<[^()<>]*>[^()<>]*)*>)?\s*\(/.exec(
    masked.slice(start, end),
  )
  if (!callee) return undefined
  const open = start + callee[0].length - 1
  const close = closing(masked, open)
  if (close === -1 || close >= end || masked.slice(close + 1, end).trim() !== "") return undefined
  for (const statement of parseImports(source, masked)) {
    if (statement.typeOnly) continue
    const binding = statement.bindings.find((found) => found.local === callee[1])
    if (binding)
      return binding.kind === "named" && !binding.typeOnly
        ? { from: statement.specifier, name: binding.imported }
        : undefined
  }
  return undefined
}

const DECLARED = /(?<![\w$.])(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g

/**
 * The imports the `middleware` expressions name, for the client stub (`defineMiddleware` of
 * `hamur/server` comes from `hamur/app` there). A name declared in the file itself fails: middleware the client runs
 * is declared where the client may import it.
 */
function middlewareImports(
  source: string,
  shown: string,
  parsed: Array<{ export: string; middleware?: string }>,
): string[] {
  const jsx = jsxOf(shown)
  const used = new Set<string>()
  for (const entry of parsed)
    if (entry.middleware) for (const name of identifiers(mask(entry.middleware, { jsx }))) used.add(name)
  if (!used.size) return []
  const masked = mask(source, { jsx })
  const topLevel: boolean[] = []
  let depth = 0
  for (let i = 0; i < masked.length; i++) {
    const char = masked[i]
    topLevel.push(depth === 0)
    if (char === "(" || char === "[" || char === "{") depth++
    else if (char === ")" || char === "]" || char === "}") depth--
  }
  for (const declared of masked.matchAll(DECLARED)) {
    if (!topLevel[declared.index]) continue
    const owner = parsed.find(
      (entry) => entry.middleware && identifiers(mask(entry.middleware, { jsx })).has(declared[1]!),
    )
    if (owner)
      throw new ScanError("HAMUR_E1173", diagnostic("HAMUR_E1173", { owner: owner.export, declared: declared[1]! }), {
        at: shown,
      })
  }
  const lines: string[] = []
  for (const statement of parseImports(source, masked)) {
    if (statement.typeOnly || !statement.bindings.length) continue
    const kept = statement.bindings.filter((binding) => !binding.typeOnly && used.has(binding.local))
    if (!kept.length) continue
    const specifier = (binding: ImportBinding) =>
      statement.specifier === "hamur/server" && binding.imported === "defineMiddleware"
        ? "hamur/app"
        : statement.specifier
    for (const binding of kept) {
      const clause =
        binding.kind === "default"
          ? binding.local
          : binding.kind === "namespace"
            ? `* as ${binding.local}`
            : `{ ${binding.imported === binding.local ? binding.local : `${binding.imported} as ${binding.local}`} }`
      lines.push(`import ${clause} from ${q(specifier(binding))};`)
    }
  }
  return lines
}

/**
 * A file the client may import for its middleware holds only imports and
 * `export const <name> = defineMiddleware(…);`. Returns `false` for a file that does not use
 * `defineMiddleware`, `true` for one that keeps the rule, or the offset of the first code that breaks it.
 */
export function middlewareFileCheck(source: string, jsx: boolean): boolean | number {
  if (!/(?<![\w$])defineMiddleware(?![\w$])/.test(source)) return false
  const masked = mask(source, { jsx })
  const kept: Array<{ start: number; end: number }> = parseImports(source, masked).map(({ start, end }) => ({
    start,
    end,
  }))
  const calls = findCalls(masked, ["defineMiddleware"])
  const callAt = (offset: number) => calls.find((call) => call.start === offset)
  for (const declaration of masked.matchAll(
    /(?<![\w$.])export\s+const\s+[\w$]+\s*=\s*(?=defineMiddleware(?![\w$]))/g,
  )) {
    const call = callAt(declaration.index + declaration[0].length)
    if (call && endsDeclaration(masked.slice(call.close + 1)))
      kept.push({ start: declaration.index, end: call.close + 1 })
  }
  const rest = masked.split("")
  for (const { start, end } of kept) rest.fill(" ", start, end)
  const offending = rest.findIndex((char) => !/[\s;]/.test(char))
  return offending === -1 ? true : offending
}

/** The files of every door's definitions; two handlers with one id throw. */
export function doorFiles(hamur: HamurContext): ServerFunctionFile[] {
  const files = [...doorTable(hamur).files.values()]
  const byId = new Map<string, string>()
  const shown = (file: string) => posix(relative(hamur.options.rootDir, file))
  for (const found of files) {
    for (const entry of found.exports) {
      const twin = byId.get(entry.id)
      if (twin)
        throw new ScanError(
          "HAMUR_E1174",
          diagnostic("HAMUR_E1174", { id: entry.id, twin, file: shown(found.file), export: entry.export }),
        )
      byId.set(entry.id, `${shown(found.file)}#${entry.export}`)
      checkAction(hamur, entry, shown(found.file))
    }
  }
  return files
}

/** The action of `authorize` is one of the schema's. */
function checkAction(hamur: HamurContext, { authorize, local, export: exported }: ServerFunctionExport, at: string) {
  if (!authorize) return
  const fail = (problem: string) =>
    new ScanError("HAMUR_E1170", diagnostic("HAMUR_E1170", { name: local ?? exported, problem }), { at })
  if (!hamur.authz) throw fail("authorize needs an authorization schema; write server/policies/schema.cedarschema")
  const { actions } = hamur.authz
  if (Object.hasOwn(actions, authorize.action)) return
  const hint = suggest(authorize.action, Object.keys(actions))
  throw fail(
    `authorize.action ${q(authorize.action)} is not an action of the authorization schema${hint ? ` (did you mean ${q(hint)}?)` : ""}`,
  )
}

/** Definition file → the `handlerMiddleware` of its handlers and the page whose `entries` one is, as text; the client stub of a file embeds it, so a changed value means a stale stub. */
export async function chainSignatures(hamur: HamurContext): Promise<Map<string, string>> {
  const entries = entriesHandlers(hamur)
  return new Map(
    doorFiles(hamur).map((found) => [
      found.file,
      JSON.stringify(found.exports.map(({ id, chain }) => [id, chain ?? [], entries.get(id)])),
    ]),
  )
}

/** A record per handler with `route`, read from the definition with nothing imported; `"*"` gives a method-less record. */
export function handlerRouteRecords(hamur: HamurContext): ServerRouteRecord[] {
  const records: ServerRouteRecord[] = []
  for (const found of doorFiles(hamur)) {
    for (const {
      export: name,
      id,
      name: fnName,
      route,
      raw,
      status,
      verb,
      method,
      websocket,
      jsonRpc,
      mcp,
      handlerImport,
      authorize,
      middleware,
      chain,
    } of found.exports) {
      if (route === undefined) continue
      const answering = verb ?? method
      const made = toServerRouteRecords({ route, ...(answering === "*" ? {} : { method: answering }) }, () => `route`)
      records.push(
        ...made.map((record) => ({
          ...record,
          file: found.file,
          fn: {
            id,
            name: fnName,
            file: found.file,
            export: name,
            raw: raw === true,
            ...(status !== undefined ? { status } : {}),
            ...(websocket ? { websocket } : {}),
            ...(jsonRpc ? { jsonRpc } : {}),
            ...(mcp ? { mcp } : {}),
            ...(handlerImport ? { handlerImport } : {}),
            ...(authorize ? { authorize: { action: authorize.action } } : {}),
            ...(middleware !== undefined || chain ? { middleware: true as const } : {}),
          },
        })),
      )
    }
  }
  return records
}

/** A resolved file relative to `from`; a bare specifier no file answered stays as written, for a plugin to resolve. */
const specifierFrom = (from: string, file: string) => (isAbsolute(file) ? importPath(from, file) : file)

/** The client stub module of a server function file; it holds the ids and none of the file's code. A handler of `entries` has no id in it. */
export function clientStubModule(
  found: ServerFunctionFile,
  baseURL: string,
  entries: ReadonlyMap<string, EntriesHandler> = new Map(),
): string {
  const stubbed = found.exports.filter(({ id, raw }) => !raw && !entries.has(id))
  const uncalled = found.exports.filter(({ id }) => entries.has(id))
  const refs = [
    ...new Map(stubbed.flatMap(({ chain }) => chain ?? []).map((ref) => [`${ref.file}#${ref.exported}`, ref])).values(),
  ]
  const refName = (ref: MiddlewareRef) =>
    `__hamurChain${refs.findIndex((other) => other.file === ref.file && other.exported === ref.exported)}`
  const list = (middleware: string | undefined, chain: MiddlewareRef[] = []) =>
    chain.length
      ? `[${[...chain.map(refName), ...(middleware !== undefined ? [`...(${middleware})`] : [])].join(", ")}]`
      : middleware
  const hasLive = stubbed.some(({ live }) => live)
  return [
    ...((!hasLive && !uncalled.length) || stubbed.some(({ live }) => !live)
      ? [`import { serverFunctionStub as __hamurFunction } from ${q(importPath(found.file, STUB))};`]
      : []),
    ...(hasLive ? [`import { serverLiveStub as __hamurLive } from ${q(importPath(found.file, LIVE_STUB))};`] : []),
    ...(uncalled.length
      ? [`import { entriesStub as __hamurEntries } from ${q(importPath(found.file, ENTRIES_STUB))};`]
      : []),
    ...refs.map(
      (ref) => `import { ${ref.exported} as ${refName(ref)} } from ${q(specifierFrom(found.file, ref.file))};`,
    ),
    ...(uncalled.length && !stubbed.some(({ middleware }) => middleware !== undefined) ? [] : found.imports),
    ...uncalled.map(({ export: exported, local, id }) => {
      const { name, path } = entries.get(id)!
      return `export const ${local ?? exported} = /* @__PURE__ */ __hamurEntries(${q(name)}, ${q(path)});`
    }),
    ...stubbed.map(({ export: exported, local, id, method, label, middleware, chain, batch, prerender, live }) => {
      const name = local ?? exported
      const options = q({
        method,
        url: functionURL(baseURL, id),
        label,
        ...(batch ? { batch } : {}),
        ...(prerender ? { prerender } : {}),
        ...(live ? { live } : {}),
      })
      const stubList = list(middleware, chain)
      return `export const ${name} = /* @__PURE__ */ ${live ? "__hamurLive" : "__hamurFunction"}(${q(id)}, ${stubList === undefined ? options : `{ ...${options}, middleware: ${stubList} }`});`
    }),
    "",
  ].join("\n")
}

/** Lines the server build appends to a server function file, so each export knows its id, label and URL. */
export function serverNaming(
  found: ServerFunctionFile,
  baseURL: string,
  entries: ReadonlyMap<string, EntriesHandler> = new Map(),
): string {
  const loader = (chain: MiddlewareRef[] = []) =>
    chain.length
      ? `() => Promise.all([${chain.map(({ file, exported }) => `import(${q(specifierFrom(found.file, file))}).then((module) => [module[${q(exported)}]])`).join(", ")}]).then((lists) => lists.flat())`
      : undefined
  return [
    "",
    `import { nameServerFunction as __hamurName } from ${q(importPath(found.file, NAMING))};`,
    ...found.exports.map(({ export: exported, local, id, label, source, chain }) => {
      const name = local ?? exported
      const meta = q({
        id,
        label,
        url: functionURL(baseURL, id),
        ...(source ? { source } : {}),
        ...(entries.has(id) ? { entries: entries.get(id) } : {}),
      })
      const load = loader(chain)
      return `__hamurName(${name}, ${load ? `{ ...${meta}, shared: ${load} }` : meta});`
    }),
    "",
  ].join("\n")
}

/** The ids of the door handlers with no `route`, which need a client stub to have an endpoint. */
export const routelessHandlers = (hamur: HamurContext): Set<string> =>
  new Set(
    [...doorTable(hamur).files.values()]
      .flatMap((found) => found.exports)
      .filter(({ route }) => route === undefined)
      .map(({ id }) => id),
  )

/**
 * A door's handler has an endpoint only when its id is in the client output, code that is not in it names the handler
 * (`Manifest.handlers`), or it has a `route`. The
 * output is exact by construction: a call needs a stub, a stub carries its id, and Bun already compiled every language.
 * A script-free app has no client to read, and its forms post to every door export.
 */
export async function closeUnreachedHandlers(hamur: HamurContext, clientDir: string): Promise<void> {
  if (!hamur.options.app.scripts) return
  const closed = routelessHandlers(hamur)
  for (const id of hamur.manifest.handlers ?? []) closed.delete(id)
  if (closed.size)
    for await (const file of new Bun.Glob("**/*.js").scan({ cwd: clientDir })) {
      const text = await Bun.file(join(clientDir, file)).text()
      for (const id of closed) if (text.includes(id)) closed.delete(id)
      if (!closed.size) break
    }
  for (const id of entriesHandlers(hamur).keys()) closed.delete(id)
  hamur.closedHandlers = closed
}

/** A handler some page names in `entries`, as an error shows it. */
export interface EntriesHandler {
  /** The name the page imports it by. */
  name: string
  /** The path of that page. */
  path: string
}

const uncalled = new WeakMap<HamurContext, ReadonlyMap<string, EntriesHandler>>()

/** The handlers the `entries` of the pages name, by id: none has an address, whatever the client output holds. */
export const entriesHandlers = (hamur: HamurContext): ReadonlyMap<string, EntriesHandler> =>
  uncalled.get(hamur) ?? new Map()

export const nameEntriesHandlers = (hamur: HamurContext, handlers: ReadonlyMap<string, EntriesHandler>): void => {
  uncalled.set(hamur, handlers)
}

/** The ids of the handlers no request reaches: each that some page names in `entries`, whatever the client output holds, and those `closeUnreachedHandlers` closed. */
export const withoutAddress = (hamur: HamurContext): Set<string> =>
  new Set([...entriesHandlers(hamur).keys(), ...(hamur.closedHandlers ?? [])])

/** The warning of the app's door; a layer's unused export is normal. */
export function unreachedWarning(hamur: HamurContext): string | undefined {
  const { roots, doors } = doorTable(hamur)
  const app = roots[0]!
  const names = (doors.get(app.door) ?? [])
    .filter(({ handler }) => hamur.closedHandlers?.has(handler.id))
    .map(({ name }) => name)
  if (!names.length) return undefined
  return diagnostic("HAMUR_W1186", {
    file: app.shown,
    names: names.join(", "),
    verb: names.length === 1 ? "has" : "have",
    pronoun: names.length === 1 ? "it" : "they",
  })
}

const HANDLER_NAME = "__hamurHandler_"
const HANDLER_LINE = new RegExp(`^(?:const|var|let) ${HANDLER_NAME}.*$`, "gm")
const LINKED = /^(?:import|export) ?\{[^}]*\}.*$/gm
const NAMED = new RegExp(`\\b${HANDLER_NAME}([0-9a-f]{16})\\d*\\b(?! *\\()`, "g")

/**
 * The ids of the handlers a chunk of a server build, its whitespace kept, hands on as a value, to a form or to a function that reads
 * its address. A call runs in process and needs none.
 */
export const handedHandlers = (chunk: string): string[] =>
  [...chunk.replace(LINKED, "").replace(HANDLER_LINE, "").matchAll(NAMED)].map(([, id]) => id!)

/** What `#server` is on each side: stubs through each definition file on the client, lazy references on the server, so no definition runs before its first call. */
export function doorModule(
  door: string,
  exported: DoorExport[],
  target: "client" | "server",
  baseURL: string,
  closed?: ReadonlySet<string>,
  entries: ReadonlyMap<string, EntriesHandler> = new Map(),
): string {
  if (target === "client")
    return [
      ...exported
        .filter(({ handler }) => !handler.raw)
        .map(
          ({ name, file, exported: bound, handler }) =>
            `export { ${handler.local ?? bound} as ${name} } from ${q(importPath(door, file))};`,
        ),
      "export {};",
      "",
    ].join("\n")
  const once = new Set<string>()
  const first = (id: string) => !once.has(id) && once.add(id)
  return [
    `import { lazyFunction as __hamurLazy } from ${q(importPath(door, NAMING))};`,
    ...exported.flatMap(({ name, file, exported: bound, handler: { id, method, label, live } }) => [
      first(id) &&
        `const ${HANDLER_NAME}${id} = /* @__PURE__ */ __hamurLazy(${q({ id, method, label, url: functionURL(baseURL, id), ...(closed?.has(id) ? { closed: true } : {}), ...(entries.has(id) ? { entries: entries.get(id) } : {}), ...(live ? { live } : {}) })}, () => import(${q(importPath(door, file))}).then((module) => module[${q(bound)}]));`,
      `export { ${HANDLER_NAME}${id} as ${name} };`,
    ]),
    "export {};",
    "",
  ].join("\n")
}

/** Each door's lists run in this order: modules, layers from low priority to high, then the app. */
export function serverRootOrder(table: DoorTable): Array<{ door: DoorRoot; root: ServerRoot }> {
  const ordered = [
    ...table.roots.filter(({ kind }) => kind === "module"),
    ...table.roots.filter(({ kind }) => kind === "layer").reverse(),
    ...table.roots.filter(({ kind }) => kind === "app"),
  ]
  return ordered.flatMap((door) => {
    const root = table.servers.get(door.door)
    return root ? [{ door, root }] : []
  })
}

/** Every door's `exports` in their fixed order, what `.output/server/index.mjs` re-exports; one name in two doors fails. */
export function serverExports(table: DoorTable): Array<ServerExport & { door: DoorRoot }> {
  const label = (door: DoorRoot) => (door.kind === "app" ? door.shown : `${door.kind} ${q(door.name)}`)
  const owners = new Map<string, DoorRoot>()
  const listed: Array<ServerExport & { door: DoorRoot }> = []
  for (const { door, root } of serverRootOrder(table)) {
    for (const entry of root.exports) {
      const other = owners.get(entry.name)
      if (other && other !== door) {
        const [first, second] = [other, door].sort((a, b) => table.roots.indexOf(a) - table.roots.indexOf(b))
        throw new ScanError(
          "HAMUR_E1175",
          diagnostic("HAMUR_E1175", { name: q(entry.name), first: label(first!), second: label(second!) }),
        )
      }
      if (other) continue
      owners.set(entry.name, door)
      listed.push({ ...entry, door })
    }
  }
  return listed
}

/** `#hamur/server-handlers` on the server: id → name, label, method and a loader of the export. */
export function functionTableModule(files: ServerFunctionFile[], closed?: ReadonlySet<string>): string {
  const entries = files.flatMap((found) =>
    found.exports
      .filter(({ id, raw }) => !raw && !closed?.has(id))
      .map(
        ({ export: name, id, name: fnName, label, method }) =>
          `  [${q(id)}, { name: ${q(fnName)}, label: ${q(label)}, method: ${q(method)}, load: () => import(${q(found.file)}).then((module) => module[${q(name)}]) }],`,
      ),
  )
  return entries.length ? `export default new Map([\n${entries.join("\n")}\n]);\n` : "export default new Map();\n"
}
