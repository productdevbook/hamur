import { mkdir, readdir, rm } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path"
import { kitState, type KitState, type TypeContext } from "../kit/context.ts"
import { runtimeName } from "../presets/index.ts"
import { expandOptional, fillMixed, parsePattern, type Segment } from "../router/pattern.ts"
import { pluginName } from "../scan/plugins.ts"
import type { FieldNode, SelectionSetNode } from "../server/graphql/ast.ts"
import {
  loadSchema,
  type CompactField,
  type CompactInputValue,
  type CompactSchema,
  type CompactType,
  type GraphQLSchema,
  type NamedType,
  type ObjectType,
  type TypeRef,
} from "../server/graphql/schema.ts"
import { typeRefFromNode } from "../server/graphql/values.ts"
import { operationBinding, type GraphQLOperation } from "./graphql-operations.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext, TsConfigFile } from "./context.ts"
import { ASSET_EXTENSIONS } from "./assets.ts"
import { clientPaths, pagePatterns, scanPublicFiles } from "./client-paths.ts"
import { doorFiles, doorOf, doorRoots, doorTable, isFile, type DoorRoot } from "./functions.ts"
import { realPath, typeImportPath } from "./paths.ts"
import { envExample, envNamesDts, envVarsDts } from "./env.ts"
import { jsxOf, mask } from "./source-scan.ts"
import { readTransportFiles } from "./transport.ts"
import { isEnvRef } from "../shared/env-ref.ts"
import { entryParents, paramsOf } from "./entries.ts"
import { entryQueryNames } from "./page-reads.ts"
import { layerName } from "../config/layers.ts"
import { publicDirs } from "./layers.ts"
import { paramsType, writePageTypes } from "./typegen-pages.ts"
import { cloudflareTypes } from "./typegen-cloudflare.ts"
import { authzDts } from "./authz.ts"
import { SERVICE_WORKER_DECLARATION } from "./service-worker-types.ts"
import { serviceWorkerEntry } from "../scan/service-worker.ts"
import { buildLogger } from "../log/index.ts"
import { existsSync } from "node:fs"
import { sourcePackages } from "../adapter/source-packages.ts"
import { mask } from "./source-scan.ts"
import type { Adapter } from "../adapter/types.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { srcImportsKey } from "./island-imports.ts"
import { adapterRoots } from "./island-plugins.ts"
import { writeIslandReferences } from "./islands.ts"
import { findWasmFiles, readWasmFile, wasmDeclarations } from "./wasm.ts"
import { readSocketKeys, socketFraming } from "../presets/socket-routes.ts"
import { isMarkdownPage, isMdxPage } from "../scan/markdown-pages.ts"
import { SCRIPT_FILE } from "../scan/pages.ts"
import { openApiTypes, readOpenApiDocuments } from "./typegen-openapi.ts"

const q = JSON.stringify
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

interface TypeFile {
  filename: string
  /** undefined keeps the file as it is. */
  getContents(hamur: HamurContext): string | undefined | Promise<string | undefined>
}

function key(name: string): string {
  return IDENTIFIER.test(name) ? name : q(name)
}

/** The TypeScript type of a JSON-like config value. */
export function literalType(value: unknown, indent = ""): string {
  if (value === null) return "null"
  if (isEnvRef(value)) return `import("hamur").EnvValue<${q(value["~env"])}>`
  if (Array.isArray(value)) {
    const items = [...new Set(value.map((item) => literalType(item, indent)))]
    return items.length ? `Array<${items.join(" | ")}>` : "unknown[]"
  }
  switch (typeof value) {
    case "string":
      return "string"
    case "number":
      return "number"
    case "boolean":
      return "boolean"
    case "object": {
      const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined)
      if (!entries.length) return "{}"
      const inner = `${indent}  `
      return `{\n${entries.map(([name, item]) => `${inner}${key(name)}: ${literalType(item, inner)};`).join("\n")}\n${indent}}`
    }
    default:
      return "unknown"
  }
}

function flatten(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [route, ...flatten(route.children)])
}

/** With the pages and intercepting routes of each slot, which have `reads` and a `search` but no URL of their own to link to. */
function withSlots(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [
    route,
    ...withSlots(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...withSlots(slot.routes), ...withSlots(slot.intercepts)]),
  ])
}

async function routesDts(hamur: HamurContext): Promise<string> {
  const lines = flatten(hamur.routes)
    .filter((route) => !route.pathless)
    .map((route) => `    ${q(route.name)}: ${paramsType(route.path)};`)
  return [
    "export {};",
    `declare module "hamur/app" {`,
    "  interface HamurRoutes {",
    ...lines,
    "  }",
    ...(hamur.options.typescript.typedPaths ? await routePathsDts(hamur) : []),
    ...metaNamesDts(hamur),
    "}",
    "",
  ].join("\n")
}

/** The layout names; an empty list writes no interface. */
function metaNamesDts(hamur: HamurContext): string[] {
  const names = [...new Set(hamur.layouts.map((layout) => layout.name))]
  return names.length ? ["  interface HamurLayouts {", ...names.map((name) => `    ${q(name)}: true;`), "  }"] : []
}

/**
 * The path of each page by route name and, from the client path list, of each `GET` server route,
 * `public/` file and `proxy`, `redirect` or `rewrite` route-rule pattern by `"<list> <path>"`; and the link schemes.
 */
async function routePathsDts(hamur: HamurContext): Promise<string[]> {
  const union = (patterns: string[]) => patterns.map((pattern) => `\`${pattern}\``).join(" | ")
  const pages = flatten(hamur.routes)
    .filter((route) => !route.pathless)
    .map(
      (route) =>
        `    ${q(route.name)}: ${union([route.path, ...(route.aliases ?? [])].flatMap(expandOptional).flatMap((path) => urlPaths(path)))};`,
    )
  const {
    server,
    public: files,
    proxy,
    redirect,
    rewrite = [],
  } = clientPaths(
    hamur.serverRoutes,
    await scanPublicFiles(publicDirs(hamur.options)),
    hamur.routeRules,
    hamur.options.app.caseSensitive,
    undefined,
    false,
    pagePatterns(hamur.routes),
  )
  const listed = (list: string, paths: string[], patterns: (path: string) => string[]) =>
    paths.map((path) => `    ${q(`${list} ${path}`)}: ${union(patterns(path))};`)
  const schemes = hamur.options.app.linkProtocols.map((scheme) => `    ${q(scheme)}: true;`)
  return [
    "  interface HamurRoutePaths {",
    ...pages,
    ...listed("server", server, (path) => urlPaths(path, false)),
    ...listed("public", files, rulePatterns),
    ...listed("proxy", proxy, rulePatterns),
    ...listed("redirect", redirect, rulePatterns),
    ...listed(
      "rewrite",
      rewrite.map(([pattern]) => pattern),
      rulePatterns,
    ),
    "  }",
    "  interface HamurLinkProtocols {",
    ...schemes,
    "  }",
  ]
}

/** A route-rule pattern or a `public/` path as template literal types: `*` and `:name` are one segment, a last `**` or `**:name` any rest, none included, a last `:name?` one segment or none. */
function rulePatterns(pattern: string): string[] {
  const segments = pattern
    .split("/")
    .filter(Boolean)
    .map((segment) =>
      segment === "*" || /^:[A-Za-z_]\w*(?:\(.*\))?$/.test(segment)
        ? "${string}"
        : segment === "**" || segment.startsWith("**:")
          ? "**"
          : /^:[A-Za-z_]\w*\?$/.test(segment)
            ? "?"
            : segment.replace(/[`\\]|\$\{/g, (match) => `\\${match}`),
    )
  const last = segments.at(-1)
  const head = last === "**" || last === "?" ? segments.slice(0, -1) : undefined
  if (!head) return [`/${segments.join("/")}`]
  const prefix = head.map((segment) => `/${segment}`).join("")
  return [prefix || "/", `${prefix}/\${string}`]
}

/** A page of a root with its own door type-checks in that root's program; a `typeof import` here would check it under the app's `#server`. */
export function inAppProgram(hamur: HamurContext): (file: string) => boolean {
  const roots = doorRoots(hamur)
  return (file) => {
    const root = doorOf(roots, file)
    return root.kind === "app" || !isFile(root.door)
  }
}

/** Each route a location may name, with the files of its page and the pages above it. */
function searchChains(routes: RouteRecord[], above: string[] = []): Array<[name: string, files: string[]]> {
  return routes.flatMap((route) => {
    const files = [...above, route.file]
    return [
      ...(route.pathless ? [] : [[route.name, files] as [string, string[]]]),
      ...searchChains(route.children, files),
    ]
  })
}

function searchDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  const included = inAppProgram(hamur)
  const lines = withSlots(hamur.routes).map((route) => {
    if (!included(route.file) || isMarkdownPage(route.file) || isMdxPage(route.file))
      return `    ${q(route.name)}: Record<string, string | string[]>;`
    const mod = `typeof import(${q(typeImportPath(dir, route.file))})`
    return `    ${q(route.name)}: ${mod} extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;`
  })
  const inputs = searchChains(hamur.routes).map(([name, files]) => {
    const schemas = files
      .filter((file) => included(file) && !isMarkdownPage(file) && !isMdxPage(file))
      .map((file) => `SchemaInput<typeof import(${q(typeImportPath(dir, file))})>`)
    return `    ${q(name)}: ${schemas.length ? `SearchInput<${schemas.join(" & ")}>` : "Record<string, unknown>"};`
  })
  const keys = withSlots(hamur.routes).flatMap((route) => {
    if (!route.entries) return []
    const names = entryQueryNames(hamur, route)
    return [`    ${q(route.name)}: ${names.length ? names.map((key) => q(key)).join(" | ") : "never"};`]
  })
  return [
    `import type { StandardSchemaV1 } from "hamur/server";`,
    // A page with no types (a Svelte page without lang="ts") is `any`, which would make every location `any`.
    "type SchemaInput<Page> = [0] extends [1 & Page] ? unknown : Page extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferInput<S> : unknown;",
    "type SearchInput<Input> = unknown extends Input ? Record<string, unknown> : Input;",
    `declare module "hamur/app" {`,
    "  interface HamurSearch {",
    ...lines,
    "  }",
    "  interface HamurSearchInput {",
    ...inputs,
    "  }",
    ...(keys.length ? ["  interface HamurSearchKeys {", ...keys, "  }"] : []),
    "}",
    "",
  ].join("\n")
}

/** The params of `path` an entry gives itself: none its parent route's `entries` already gave. */
function ownParams(path: string, parent: string | undefined): string[] {
  const inherited = new Set(parent === undefined ? [] : paramsOf(parent).map((info) => info.name))
  return paramsOf(path)
    .map((info) => info.name)
    .filter((name) => !inherited.has(name))
}

/**
 * `.hamur/types/entries.ts`: per page file that exports `entries` a line that checks each entry of its list, or of what its handler gives, against the
 * params of its route, and a second one that fails on a key that is neither a param nor a `searchParam()` of its reads, which an optional key alone
 * would let through. The file of a component format is not read.
 */
function entriesTs(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  const included = inAppProgram(hamur)
  const parents = entryParents(hamur.routes, undefined)
  const lines = [...parents]
    .filter(([route]) => !route.pathless && included(route.file) && SCRIPT_FILE.test(route.file))
    .flatMap(([route, above], index) => {
      const type = `Entries<${q(route.name)}${above ? `, ${q(above.name)}` : ""}>`
      const keys = [...new Set([...ownParams(route.path, above?.path), ...entryQueryNames(hamur, route)])]
      return [
        `import { entries as entries${index} } from ${q(typeImportPath(dir, route.file))};`,
        `(null as unknown as EntryOf<typeof entries${index}>) satisfies EntryOf<${type}>;`,
        `export const entryKeys${index}: [OtherKeys<typeof entries${index}, ${
          keys.map((key) => q(key)).join(" | ") || "never"
        }>] extends [never] ? true : never = true;`,
      ]
    })
  return [
    `import type { Entries } from "hamur/app";`,
    ...(lines.length
      ? [
          "type EntryOf<F> = F extends (...args: never[]) => infer R ? EntryOf<Awaited<R>> : F extends readonly (infer E)[] ? E : never;",
          "type OtherKeys<F, K> = EntryOf<F> extends infer E ? E extends { params: infer P } ? Exclude<keyof P, K> : Exclude<keyof E, K> : never;",
        ]
      : []),
    ...lines,
    "export {};",
    "",
  ].join("\n")
}

interface UrlPattern {
  /** The URL as a template literal type. */
  url: string
  /** Its segments as a tuple type: a literal, `string` for a parameter, `...string[]` for a catch-all. */
  segments: string
  dynamic: boolean
  /** Per segment, the router's order at that segment (`src/router/router.ts` `walk`): static, mixed (longer literal first), param, optional, catch-all, optional catch-all. */
  rank: number[][]
  /** For a path that ends where an optional segment was left out, the router's leaf order at that node: 0 the route itself, 1 an optional parameter, 2 an optional catch-all. */
  leaf: number
}

const urlPaths = (path: string, escapes = true) => urlPatterns(path, escapes).map((pattern) => pattern.url)

interface SegmentOption {
  /** The segment as template literal text. */
  text: string
  type: string
  rank: number[]
  dynamic: boolean
  /** Set when the option leaves the segment out: the router's leaf order at that node. */
  omitted?: number
}

const template = (text: string) => text.replace(/[`\\$]/g, "\\$&")
const ANY = "${string}"

function segmentOptions(segment: Segment): SegmentOption[] {
  switch (segment.kind) {
    case "static":
      return [{ text: template(segment.text), type: JSON.stringify(segment.text), rank: [0, 0], dynamic: false }]
    case "param":
      return [{ text: ANY, type: "string", rank: [2, 0], dynamic: true }]
    case "optional":
      return [
        { text: "", type: "", rank: [], dynamic: false, omitted: 1 },
        { text: ANY, type: "string", rank: [3, 0], dynamic: true },
      ]
    case "catchAll":
      return [{ text: ANY, type: "string, ...string[]", rank: [4, 0], dynamic: true }]
    case "optionalCatchAll":
      return [
        { text: "", type: "", rank: [], dynamic: false, omitted: 2 },
        { text: ANY, type: "...string[]", rank: [5, 0], dynamic: true },
      ]
    case "mixed": {
      const optional = segment.parts.find((part) => typeof part !== "string" && part.optional) as
        { param: string } | undefined
      const textOf = (omit: boolean) =>
        fillMixed(segment.parts, (name) => (omit && optional?.param === name ? undefined : ANY), template)
      const rank = [1, -segment.parts.reduce((sum, part) => sum + (typeof part === "string" ? part.length : 0), 0)]
      const option = (text: string): SegmentOption => ({
        text,
        type: text.includes(ANY) ? `\`${text}\`` : JSON.stringify(fillMixed(segment.parts, () => undefined)),
        rank,
        dynamic: true,
      })
      return optional ? [option(textOf(true)), option(textOf(false))] : [option(textOf(false))]
    }
  }
}

/** URL patterns of a page or server route path; an optional segment gives two. */
function urlPatterns(path: string, escapes = true): UrlPattern[] {
  let patterns: (Omit<UrlPattern, "segments"> & { segments: string[] })[] = [
    { url: "", segments: [], dynamic: false, rank: [], leaf: 0 },
  ]
  for (const segment of parsePattern(path.startsWith("/") ? path : `/${path}`, { escapes })) {
    const options = segmentOptions(segment)
    patterns = patterns.flatMap((pattern) =>
      options.map((option) =>
        option.omitted
          ? { ...pattern, leaf: option.omitted }
          : {
              url: `${pattern.url}/${option.text}`,
              segments: [...pattern.segments, option.type],
              dynamic: pattern.dynamic || option.dynamic,
              rank: [...pattern.rank, option.rank],
              leaf: 0,
            },
      ),
    )
  }
  return patterns.map((pattern) => ({
    url: pattern.url || "/",
    segments: `[${pattern.segments.join(", ")}]`,
    dynamic: pattern.dynamic,
    rank: pattern.rank,
    leaf: pattern.leaf,
  }))
}

function byRouterOrder(a: number[][], b: number[][]): number {
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    const difference = a[index]![0]! - b[index]![0]! || a[index]![1]! - b[index]![1]!
    if (difference) return difference
  }
  return 0
}

const DYNAMIC_CHUNK = 500

/** The helper types and the `static` and `dynamic` members of the route table, `indent` deep, as `server.d.ts` and `fetch-routes.d.ts` both write them. */
function routeTable(
  hamur: HamurContext,
  indent: string,
  external: string[] = [],
): { helpers: string[]; members: string[] } {
  const dir = join(hamur.options.buildDir, "types")
  const exact = new Map<string, { leaf: number; path: string; methods: Map<string, string> }>()
  const dynamicPaths = new Map<string, { segments: string; rank: number[][]; methods: Map<string, string> }>()
  for (const route of hamur.serverRoutes) {
    const handler = `typeof import(${q(typeImportPath(dir, route.file))})[${q(route.fn.export)}]`
    const key = route.fn.raw || !route.method || ["GET", "HEAD", "OPTIONS"].includes(route.method) ? "query" : "body"
    const entry = `{ data: HandlerData<${handler}>; input: RouteFields<HandlerSent<${handler}>, ${q(route.path)}>; key: ${q(key)}; events: HandlerEvents<${handler}> }`
    for (const pattern of urlPatterns(route.path, false)) {
      let methods: Map<string, string>
      if (pattern.dynamic) {
        const key = `${pattern.segments} ${JSON.stringify(pattern.rank)}`
        methods = (
          dynamicPaths.get(key) ??
          dynamicPaths.set(key, { segments: pattern.segments, rank: pattern.rank, methods: new Map() }).get(key)!
        ).methods
      } else {
        const owner = exact.get(pattern.url)
        if (owner && (owner.leaf < pattern.leaf || (owner.leaf === pattern.leaf && owner.path !== route.path))) continue
        if (!owner || owner.leaf > pattern.leaf)
          exact.set(pattern.url, { leaf: pattern.leaf, path: route.path, methods: new Map() })
        methods = exact.get(pattern.url)!.methods
      }
      if (!methods.has(route.method ?? "*")) methods.set(route.method ?? "*", entry)
    }
  }
  const methodsType = (methods: Map<string, string>) =>
    `{ ${[...methods].map(([method, entry]) => `${q(method)}: ${entry}`).join("; ")} }`
  const dynamicEntries = [...dynamicPaths]
    .sort(([, a], [, b]) => byRouterOrder(a.rank, b.rank))
    .map(([, { segments, methods }]) => `{ path: ${segments}; methods: ${methodsType(methods)} }`)
  const chunks: string[][] = []
  for (let start = 0; start < dynamicEntries.length; start += DYNAMIC_CHUNK)
    chunks.push(dynamicEntries.slice(start, start + DYNAMIC_CHUNK))
  const helpers = [
    `import type { Handler, JsonSerialized, RouteParams } from "hamur/server";`,
    "type HandlerData<H> = H extends Handler<any, any, any, infer R> ? JsonSerialized<R> : unknown;",
    "type HandlerSent<H> = H extends Handler<any, any, infer S> ? S : unknown;",
    `type HandlerEvents<H> = H extends { readonly "~events"?: infer E } ? (unknown extends E ? unknown : JsonSerialized<Exclude<E, undefined>>) : unknown;`,
    "type RouteFields<I, R extends string> = unknown extends I ? unknown : I extends readonly unknown[] | string | number | boolean | null | undefined ? I : Omit<I, RouteParams<R>>;",
  ]
  const members = [
    `${indent}static: {`,
    ...[...exact].map(([url, { methods }]) => `${indent}  ${q(url)}: ${methodsType(methods)};`),
    `${indent}}${external.map((file) => ` & import(${q(file)}).Static`).join("")};`,
    `${indent}dynamic: [`,
    ...chunks.flatMap((chunk) => [`${indent}  [`, ...chunk.map((entry) => `${indent}    ${entry},`), `${indent}  ],`]),
    ...external.map((file) => `${indent}  ...import(${q(file)}).Dynamic,`),
    `${indent}];`,
  ]
  return { helpers, members }
}

/** `$fetch` URLs under the `baseURL` of a `typescript.openapi` entry join the table through its `openapi-<name>.d.ts`. */
async function openApiFiles(hamur: HamurContext): Promise<TypeFile[]> {
  const documents = await readOpenApiDocuments(hamur.options)
  return documents.map(([name, document, { baseURL }]) => ({
    filename: `openapi-${name}.d.ts`,
    getContents: () => openApiTypes(name, document, baseURL),
  }))
}

/** `server.d.ts` augments `HamurFetchRoutes` with the app's route table. */
function serverDts(hamur: HamurContext, external: string[]): string {
  const { helpers, members } = routeTable(hamur, "    ", external)
  return [
    ...helpers,
    `declare module "hamur/server" {`,
    "  interface HamurFetchRoutes {",
    ...members,
    "  }",
    "}",
    "",
  ].join("\n")
}

/** `fetch-routes.d.ts` exports the same table as `HamurAppRoutes` and augments nothing, so another app can name it. */
function fetchRoutesDts(hamur: HamurContext): string {
  const { helpers, members } = routeTable(hamur, "  ")
  return [...helpers, "export interface HamurAppRoutes {", ...members, "}", ""].join("\n")
}

/** The client of a socket route whose `websocket` the build cannot read sends and receives raw frames, whatever its type says. */
const RAW_SOCKET = "{ message: string | BufferSource | Blob; send: string | ArrayBuffer }"

/** `.hamur/types/websocket.d.ts`, each socket route's path to what a client sends and receives, matched as `HamurFetchRoutes` is. */
function websocketDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  const exact = new Map<string, { leaf: number; entry: string }>()
  const dynamicPaths = new Map<string, { segments: string; rank: number[][]; entry: string }>()
  for (const route of hamur.serverRoutes) {
    if (!route.fn.websocket) continue
    const entry =
      socketFraming(readSocketKeys(route.fn.file, route.fn.export)) === undefined
        ? RAW_SOCKET
        : `SocketEntry<typeof import(${q(typeImportPath(dir, route.file))})[${q(route.fn.export)}]>`
    for (const pattern of urlPatterns(route.path, false)) {
      if (pattern.dynamic) {
        const key = `${pattern.segments} ${JSON.stringify(pattern.rank)}`
        if (!dynamicPaths.has(key)) dynamicPaths.set(key, { segments: pattern.segments, rank: pattern.rank, entry })
        continue
      }
      const owner = exact.get(pattern.url)
      if (!owner || owner.leaf > pattern.leaf) exact.set(pattern.url, { leaf: pattern.leaf, entry })
    }
  }
  const dynamicEntries = [...dynamicPaths.values()]
    .sort((a, b) => byRouterOrder(a.rank, b.rank))
    .map(({ segments, entry }) => `{ path: ${segments}; entry: ${entry} }`)
  const chunks: string[][] = []
  for (let start = 0; start < dynamicEntries.length; start += DYNAMIC_CHUNK)
    chunks.push(dynamicEntries.slice(start, start + DYNAMIC_CHUNK))
  return [
    "export {};",
    `type SocketEntry<H> = H extends { readonly "~websocket"?: infer E } ? NonNullable<E> : never;`,
    `declare module "hamur/app" {`,
    "  interface HamurWebSocketRoutes {",
    "    static: {",
    ...[...exact].map(([url, { entry }]) => `      ${q(url)}: ${entry};`),
    "    };",
    "    dynamic: [",
    ...chunks.flatMap((chunk) => ["      [", ...chunk.map((entry) => `        ${entry},`), "      ],"]),
    "    ];",
    "  }",
    "}",
    "",
  ].join("\n")
}

/**
 * The id table of every handler, each typed from its source.
 * Not a module: `#server` resolves only in the app's own tsconfig.
 */
function functionsDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  const table: string[] = []
  for (const found of doorFiles(hamur)) {
    const source = q(typeImportPath(dir, found.file))
    for (const { export: name, id, label } of found.exports) {
      const type = `typeof import(${source})[${q(name)}]`
      table.push(
        `  ${q(label)}: { id: ${q(id)}; input: Parameters<${type}>[0]; output: Awaited<ReturnType<${type}>> };`,
      )
    }
  }
  return [table.length ? `interface HamurFunctions {\n${table.join("\n")}\n}` : "interface HamurFunctions {}", ""].join(
    "\n",
  )
}

const doorTypeName = ({ kind, name }: DoorRoot) => (kind === "app" ? "app" : `${kind}s-${name}`)

/** One program has one `#server`, so each root gets its own door types, each export typed from its definition. */
async function writeDoorTypes(hamur: HamurContext): Promise<void> {
  const dir = join(hamur.options.buildDir, "types", "doors")
  const { roots, doors } = doorTable(hamur)
  await rm(dir, { recursive: true, force: true })
  for (const root of roots.filter(({ door }) => isFile(door))) {
    const lines = (doors.get(root.door) ?? []).flatMap(({ name, file, exported }, index) => [
      `declare const handler${index}: typeof import(${q(typeImportPath(dir, file))})[${q(exported)}];`,
      `export { handler${index} as ${name} };`,
    ])
    await Bun.write(join(dir, `${doorTypeName(root)}.d.ts`), [...lines, "export {};", ""].join("\n"))
  }
}

/** Type files that import the app's pages, which must not compile under a layer's `#server`. */
const PAGE_TYPES = ["search.d.ts", "errors.d.ts", "entries.ts"]

/** `.hamur/tsconfig.layers-<name>.json`, which an in-tree layer's `tsconfig.json` extends: the app's, with the layer's `#server` when it has a door. */
async function writeLayerTsconfigs(hamur: HamurContext, app: TsConfigFile): Promise<void> {
  const { buildDir, layers } = hamur.options
  const written = new Set<string>()
  const doors = new Map(
    doorRoots(hamur)
      .filter(({ kind, door }) => kind === "layer" && isFile(door))
      .map((root) => [root.root, root]),
  )
  for (const layer of layers.filter(({ rootDir }) => !rootDir.split(sep).includes("node_modules"))) {
    const door = doors.get(layer.rootDir)
    // tsc reads this file by its real path, so a layer path given another way (a symlinked app, a package layer resolved to its real path) is written real to real.
    const rel = (path: string) =>
      relative(realPath(buildDir), join(realPath(layer.rootDir), relative(layer.rootDir, path))).replace(/\\/g, "/")
    const file = `tsconfig.layers-${layerName(layer)}.json`
    written.add(file)
    const shared = join(layer.rootDir, "shared")
    const config = {
      extends: "./tsconfig.json",
      compilerOptions: {
        paths: {
          ...app.compilerOptions.paths,
          ...islandPaths(hamur, undefined, layer),
          ...(door ? { "#server": [`./types/doors/${doorTypeName(door)}.d.ts`] } : {}),
        },
        ...(relative(hamur.options.rootDir, layer.rootDir).startsWith("..")
          ? { rootDirs: [rel(layer.rootDir), `./types/layers/${layerName(layer)}`] }
          : {}),
      },
      include: [rel(layer.srcDir), rel(layer.serverDir), rel(shared), "./types"],
      exclude: [
        ...["hamur.d.ts", ...PAGE_TYPES, "pages", "layers"].map((name) => `./types/${name}`),
        ...(hamur.islandLibraries ?? []).map(({ name }) => rel(join(layer.srcDir, "islands", name))),
      ],
    }
    await Bun.write(join(buildDir, file), `${JSON.stringify(config, null, 2)}\n`)
  }
  for (const entry of await readdir(buildDir))
    if (/^tsconfig\.layers-.+\.json$/.test(entry) && !written.has(entry))
      await rm(join(buildDir, entry), { force: true })
}

/** `declare module` for each file the build turns into an asset URL, and a shorthand module for CSS. Not a module itself: a wildcard declaration in a module would only augment. */
function assetsDts(hamur: HamurContext): string {
  const component = hamur.adapter.svgComponent?.types
  return [
    ...[...new Set([...ASSET_EXTENSIONS, ...hamur.options.build.assetsInclude])].map(
      (extension) => `declare module "*.${extension}" {\n  const url: string;\n  export default url;\n}`,
    ),
    ...["raw", "url", "inline"].map(
      (query) => `declare module "*?${query}" {\n  const text: string;\n  export default text;\n}`,
    ),
    `declare module "*?script" {\n  const script: import("hamur/app").PageScript;\n  export default script;\n}`,
    `declare module "*?meta" {\n  const meta: import("hamur").ImageMeta;\n  export default meta;\n}`,
    `declare module "*?placeholder" {\n  const url: string;\n  export default url;\n}`,
    `declare module "*?worker" {\n  const W: { new (options?: WorkerOptions): Worker };\n  export default W;\n}`,
    `declare module "*?sharedworker" {\n  const W: { new (options?: string | WorkerOptions): SharedWorker };\n  export default W;\n}`,
    `declare module "*?worker&inline" {\n  const W: { new (options?: WorkerOptions): Worker };\n  export default W;\n}`,
    `declare module "*?sharedworker&inline" {\n  const W: { new (options?: string | WorkerOptions): SharedWorker };\n  export default W;\n}`,
    ...["worker", "sharedworker"].map(
      (query) => `declare module "*?${query}&url" {\n  const url: string;\n  export default url;\n}`,
    ),
    `declare module "*.wasm?init" {\n  const init: (imports?: WebAssembly.Imports) => Promise<WebAssembly.Instance>;\n  export default init;\n}`,
    `declare module "*.wasm?module" {\n  const module: WebAssembly.Module;\n  export default module;\n}`,
    `declare module "*.wasm?url" {\n  const url: string;\n  export default url;\n}`,
    ...(component
      ? [`declare module "*.svg?component" {\n  const component: ${component};\n  export default component;\n}`]
      : []),
    `declare module "*.css";`,
    "",
  ].join("\n")
}

/** What `import post from "./post.md"` gives, and with an adapter that has `mdx`, what `import Intro from "./intro.mdx"` gives. */
const markdownDts = (hamur: HamurContext) =>
  [
    `declare module "*.md" {`,
    `  import type { MarkdownDocument, MdHeading, MdRoot } from "hamur/markdown";`,
    `  const document: MarkdownDocument & { html: string };`,
    `  export default document;`,
    `  export const frontmatter: Record<string, unknown>;`,
    `  export const headings: MdHeading[];`,
    `  export const html: string;`,
    `  export const ast: MdRoot;`,
    `}`,
    ...(hamur.adapter.mdx
      ? [
          `declare module "*.mdx" {`,
          `  import type { MdHeading, TocLink } from "hamur/markdown";`,
          `  const MDXContent: ${hamur.adapter.mdx.componentType};`,
          `  export default MDXContent;`,
          `  export const frontmatter: Record<string, unknown>;`,
          `  export const markdownPage: { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] };`,
          `}`,
        ]
      : []),
    "",
  ].join("\n")

/** The flags of `build.features` as the type of `feature()` in `bun:bundle`, so a misspelt flag is a type error. */
function featuresDts(hamur: HamurContext): string {
  return `declare module "bun:bundle" {\n  interface Registry {\n    features: ${hamur.options.build.features.map((flag) => JSON.stringify(flag)).join(" | ")};\n  }\n}\n`
}

const GRAPHQL_BUILTIN_SCALARS: Record<string, string> = {
  ID: "string",
  String: "string",
  Int: "number",
  Float: "number",
  Boolean: "boolean",
}

type GraphQLPosition = "result" | "model" | "input"

interface GraphQLTypeRef {
  nonNull: boolean
  name?: string
  of?: GraphQLTypeRef
}

function readTypeRef(text: string): GraphQLTypeRef {
  const nonNull = text.endsWith("!")
  const inner = nonNull ? text.slice(0, -1) : text
  return inner.startsWith("[") ? { nonNull, of: readTypeRef(inner.slice(1, -1)) } : { nonNull, name: inner }
}

function graphqlTypeExpression(
  ref: GraphQLTypeRef,
  position: GraphQLPosition,
  types: Map<string, CompactType>,
): string {
  const inner = ref.of
    ? `${position === "input" ? "Array" : "Iterable"}<${graphqlTypeExpression(ref.of, position, types)}>`
    : graphqlNamedType(ref.name!, position, types)
  return ref.nonNull ? inner : `${inner} | null`
}

function graphqlNamedType(name: string, position: GraphQLPosition, types: Map<string, CompactType>): string {
  const builtin = GRAPHQL_BUILTIN_SCALARS[name]
  if (builtin) return builtin
  const type = types.get(name)
  if (!type) return "unknown"
  if (type.k === "S") return `GraphQLScalarInternal<${q(name)}>`
  if (type.k === "E") return type.v.length ? type.v.map((value) => q(value.n)).join(" | ") : "never"
  if (type.k === "N" || position === "model") return `GraphQLSchemaTypes[${q(name)}]`
  return `GraphQLModel<${q(name)}>`
}

function graphqlInputFields(values: CompactInputValue[] | undefined, types: Map<string, CompactType>): string {
  const fields = (values ?? []).map((value) => {
    const optional = !value.t.endsWith("!") && !("dv" in value)
    return `${key(value.n)}${optional ? "?" : ""}: ${graphqlTypeExpression(readTypeRef(value.t), "input", types)}`
  })
  return fields.length ? `{ ${fields.join("; ")} }` : "{}"
}

function graphqlOneOf(values: CompactInputValue[], types: Map<string, CompactType>): string {
  if (!values.length) return "never"
  return values
    .map((value) => {
      const type = graphqlTypeExpression({ ...readTypeRef(value.t), nonNull: true }, "input", types)
      const others = values.filter((other) => other !== value).map((other) => `${key(other.n)}?: never`)
      return `{ ${[`${key(value.n)}: ${type}`, ...others].join("; ")} }`
    })
    .join(" | ")
}

function graphqlPossibleTypes(type: CompactType, compact: CompactSchema): string[] {
  if (type.k === "U") return type.m
  return compact.types.filter((other) => other.k === "O" && other.i?.includes(type.n)).map((other) => other.n)
}

function graphqlModelFields(name: string, fields: CompactField[], types: Map<string, CompactType>): string {
  const entries = fields.map(
    (field) => `${key(field.n)}: ${graphqlTypeExpression(readTypeRef(field.t), "model", types)}`,
  )
  return `{ ${[`__typename?: ${q(name)}`, ...entries].join("; ")} }`
}

/** The schema's types, the fields resolvers implement, and the context of `server/graphql/context.ts`. */
export function graphqlTypes(compact: CompactSchema, contextImport?: string): string {
  const types = new Map(compact.types.map((type) => [type.n, type]))
  const roots = new Set([compact.roots.query, compact.roots.mutation, compact.roots.subscription].filter(Boolean))
  const schemaTypes: string[] = []
  const fields: string[] = []
  for (const type of compact.types) {
    if (type.k === "S") {
      if (GRAPHQL_BUILTIN_SCALARS[type.n]) continue
      fields.push(
        `    ${key(type.n)}: GraphQLScalar<GraphQLScalarInternal<${q(type.n)}>, GraphQLScalarExternal<${q(type.n)}>>;`,
      )
    } else if (type.k === "N") {
      schemaTypes.push(
        `    ${key(type.n)}: ${type.o ? graphqlOneOf(type.f, types) : graphqlInputFields(type.f, types)};`,
      )
    } else if (type.k === "O") {
      const root = roots.has(type.n)
      if (!root) schemaTypes.push(`    ${key(type.n)}: ${graphqlModelFields(type.n, type.f, types)};`)
      const parent = root ? "{}" : `GraphQLModel<${q(type.n)}>`
      const subscription = type.n === compact.roots.subscription ? "; subscription: true" : ""
      fields.push(`    ${key(type.n)}: {`)
      for (const field of type.f) {
        const result = graphqlTypeExpression(readTypeRef(field.t), "result", types)
        fields.push(
          `      ${key(field.n)}: { parent: ${parent}; args: ${graphqlInputFields(field.a, types)}; result: ${result}${subscription} };`,
        )
      }
      fields.push("    };")
    } else if (type.k === "I" || type.k === "U") {
      const possible = graphqlPossibleTypes(type, compact)
      const models = possible.map((name) => `GraphQLSchemaTypes[${q(name)}]`).join(" | ") || "never"
      const names = possible.map((name) => q(name)).join(" | ") || "never"
      schemaTypes.push(`    ${key(type.n)}: ${models};`)
      fields.push(`    ${key(type.n)}: { __resolveType: { parent: GraphQLModel<${q(type.n)}>; result: ${names} } };`)
    }
  }
  const context = contextImport
    ? [`  interface GraphQLContext extends Awaited<ReturnType<typeof import(${q(contextImport)})["default"]>> {}`]
    : []
  return [
    `import type { GraphQLModel, GraphQLScalar, GraphQLScalarExternal, GraphQLScalarInternal } from "hamur/server";`,
    `declare module "hamur/server" {`,
    "  interface GraphQLSchemaTypes {",
    ...schemaTypes,
    "  }",
    "  interface GraphQLFields {",
    ...fields,
    "  }",
    ...context,
    "}",
    "",
  ].join("\n")
}

function referenceType(ref: TypeRef, named: (name: string) => string, nullable = true): string {
  if (ref.kind === "nonNull") return referenceType(ref.of, named, false)
  const inner = ref.kind === "list" ? `Array<${referenceType(ref.of, named)}>` : named(ref.name)
  return nullable ? `${inner} | null` : inner
}

const isConditional = (node: { readonly directives: ReadonlyArray<{ readonly name: { readonly value: string } }> }) =>
  node.directives.some((directive) => directive.name.value === "skip" || directive.name.value === "include")

/** The `Data` and `Variables` of every operation, as the `TypedDocument`s of `#hamur/graphql-operations`. */
export function graphqlOperationTypes(compact: CompactSchema, operations: ReadonlyArray<GraphQLOperation>): string {
  if (!operations.length) return `declare module "#hamur/graphql-operations" {}\n`
  const schema: GraphQLSchema = loadSchema(compact)
  const inputs = new Map<string, string>()

  const leaf = (type: NamedType | undefined, name: string): string => {
    if (GRAPHQL_BUILTIN_SCALARS[name]) return GRAPHQL_BUILTIN_SCALARS[name]!
    if (type?.kind === "scalar") return `GraphQLScalarExternal<${q(name)}>`
    if (type?.kind === "enum")
      return type.values.size ? [...type.values.keys()].map((value) => q(value)).join(" | ") : "never"
    return "unknown"
  }

  const input = (name: string): string => {
    const type = schema.getType(name)
    if (type?.kind !== "input") return leaf(type, name)
    if (!inputs.has(name)) {
      inputs.set(name, "")
      const fields = [...type.fields.values()]
      const body = type.isOneOf
        ? fields.length
          ? fields
              .map(
                (field) =>
                  `{ ${[`${key(field.name)}: ${referenceType(field.type, input, false)}`, ...fields.filter((other) => other !== field).map((other) => `${key(other.name)}?: never`)].join("; ")} }`,
              )
              .join(" | ")
          : "never"
        : `{ ${fields.map((field) => `${key(field.name)}${field.type.kind !== "nonNull" || field.hasDefault ? "?" : ""}: ${referenceType(field.type, input)}`).join("; ")} }`
      inputs.set(name, body)
    }
    return `Inputs[${q(name)}]`
  }

  return [
    `declare module "#hamur/graphql-operations" {`,
    `  import type { TypedDocument } from "hamur/app";`,
    `  import type { GraphQLScalarExternal } from "hamur/server";`,
    ...operations.map((operation) => {
      const fragments = new Map(
        operation.document.definitions.flatMap((definition) =>
          definition.kind === "FragmentDefinition" ? [[definition.name.value, definition] as const] : [],
        ),
      )
      const definition = operation.document.definitions.find((node) => node.kind === "OperationDefinition")!

      const applies = (condition: string | undefined, type: ObjectType): boolean => {
        if (condition === undefined || condition === type.name) return true
        const abstract = schema.getType(condition)
        return (abstract?.kind === "interface" || abstract?.kind === "union") && schema.isSubType(abstract, type)
      }

      /** A selection set of one node of the field, and whether that node is under `@skip` or `@include`. */
      interface Branch {
        set: SelectionSetNode
        conditional: boolean
      }
      /** The nodes of one response key, and the branches that select it without a condition of their own. */
      interface Selected {
        nodes: Array<{ node: FieldNode; conditional: boolean }>
        always: Set<Branch>
      }

      const collect = (
        set: SelectionSetNode,
        branch: Branch,
        type: ObjectType,
        conditional: boolean,
        into: Map<string, Selected>,
        spread: Set<string>,
      ) => {
        for (const selection of set.selections) {
          const optional = conditional || isConditional(selection)
          if (selection.kind === "Field") {
            const responseKey = selection.alias?.value ?? selection.name.value
            const entry = into.get(responseKey) ?? { nodes: [], always: new Set<Branch>() }
            entry.nodes.push({ node: selection, conditional: branch.conditional || optional })
            if (!optional) entry.always.add(branch)
            into.set(responseKey, entry)
          } else if (selection.kind === "InlineFragment") {
            if (applies(selection.typeCondition?.name.value, type))
              collect(selection.selectionSet, branch, type, optional, into, spread)
          } else {
            const fragment = fragments.get(selection.name.value)
            if (fragment && !spread.has(fragment.name.value) && applies(fragment.typeCondition.name.value, type)) {
              const seen = new Set([...spread, fragment.name.value])
              collect(fragment.selectionSet, branch, type, optional, into, seen)
            }
          }
        }
      }

      const selectionType = (branches: readonly Branch[], parent: NamedType | undefined): string => {
        if (parent?.kind !== "object" && parent?.kind !== "interface" && parent?.kind !== "union") return "unknown"
        const concrete = parent.kind === "object" ? [parent] : schema.possibleTypes(parent)
        const shapes = concrete.map((type) => {
          const fields = new Map<string, Selected>()
          // the only node of a field is there whenever the field is, whatever its own condition
          const parts = branches.length === 1 ? [{ set: branches[0]!.set, conditional: false }] : branches
          for (const branch of parts) collect(branch.set, branch, type, false, fields, new Set())
          const entries = [...fields].map(([responseKey, { nodes, always }]) => {
            // present wherever its parent is: a node without a condition selects it, or every node does
            const required = always.size === branches.length || [...always].some((branch) => !branch.conditional)
            const name = nodes[0]!.node.name.value
            let value = "unknown"
            if (name === "__typename") value = q(type.name)
            else {
              const field = type.fields.get(name)
              const children = nodes.flatMap(({ node, conditional }) =>
                node.selectionSet ? [{ set: node.selectionSet, conditional }] : [],
              )
              if (field)
                value = referenceType(field.type, (named) =>
                  children.length ? selectionType(children, schema.getType(named)) : leaf(schema.getType(named), named),
                )
            }
            return `${key(responseKey)}${required ? "" : "?"}: ${value}`
          })
          return entries.length ? `{ ${entries.join("; ")} }` : "Record<never, never>"
        })
        return [...new Set(shapes)].join(" | ") || "never"
      }

      const root = schema.roots[definition.operation]
      const data = selectionType([{ set: definition.selectionSet, conditional: false }], root)
      const variables = definition.variableDefinitions.map((variable) => {
        const ref = typeRefFromNode(variable.type)
        return `${key(variable.variable.name.value)}${ref.kind !== "nonNull" || variable.defaultValue ? "?" : ""}: ${referenceType(ref, input)}`
      })
      const type = `TypedDocument<${data}, ${variables.length ? `{ ${variables.join("; ")} }` : "{}"}>`
      const binding = operationBinding(operation.name)
      return binding === operation.name
        ? `  export const ${binding}: ${type};`
        : `  const ${binding}: ${type};\n  export { ${binding} as ${operation.name} };`
    }),
    ...(inputs.size
      ? ["  interface Inputs {", ...[...inputs].map(([name, body]) => `    ${key(name)}: ${body};`), "  }"]
      : []),
    "}",
    "",
  ].join("\n")
}

async function graphqlOperationsDts(hamur: HamurContext): Promise<string | undefined> {
  const state = hamur.graphql
  if (
    (!state?.operations || state.operationErrors.length) &&
    (await Bun.file(join(hamur.options.buildDir, "types", "graphql-operations.d.ts")).exists())
  )
    return undefined
  return graphqlOperationTypes(
    state?.compact ?? { v: 1, roots: { query: "Query" }, types: [], directives: [] },
    state?.operations ?? [],
  )
}

async function graphqlDts(hamur: HamurContext): Promise<string | undefined> {
  const dir = join(hamur.options.buildDir, "types")
  const state = hamur.graphql
  if (!state?.compact && (await Bun.file(join(dir, "graphql.d.ts")).exists())) return undefined
  const compact = state?.compact ?? { v: 1, roots: { query: "Query" }, types: [], directives: [] }
  return graphqlTypes(compact, state?.files.contextFile ? typeImportPath(dir, state.files.contextFile) : undefined)
}

async function configDts(hamur: HamurContext): Promise<string> {
  const { runtimeConfig, buildDir } = hamur.options
  const { public: publicConfig, ...server } = runtimeConfig
  const transported = (await readTransportFiles(hamur)).map(
    ({ file }) => `TransportedOf<typeof import(${q(typeImportPath(join(buildDir, "types"), file))})["transport"]>`,
  )
  return [
    // The server context reaches hamur/app's registry only by a relative path, and then the augmentation alone does not merge (typescript 7.0.2).
    `import type {} from "hamur/app";`,
    `type PublicRuntimeConfig = ${literalType(publicConfig)};`,
    `type RuntimeConfig = ${literalType(server)} & { public: PublicRuntimeConfig };`,
    // Read from the file's type, so an entry added to app/transport.ts shows without typegen running again.
    ...(transported.length
      ? ["type TransportedOf<T> = { [K in keyof T]: T[K] extends { decode(...args: any[]): infer R } ? R : never };"]
      : []),
    `declare module "hamur/app" {`,
    "  interface HamurPublicRuntimeConfig extends PublicRuntimeConfig {}",
    "  interface HamurRuntimeConfig extends RuntimeConfig {}",
    ...(transported.length ? [`  interface HamurTransported extends ${transported.join(", ")} {}`] : []),
    "}",
    "export {};",
    "",
  ].join("\n")
}

const APP_CONTEXT_KEYS = new Set([
  "state",
  "asyncData",
  "hooks",
  "config",
  "head",
  "cookies",
  "fetch",
  "error",
  "maskError",
  "adapter",
])

/** The top-level keys of every `provide: { … }` object literal in a plugin's source; a computed or spread entry is not seen. */
export function providedKeys(source: string, jsx = false): string[] {
  return literalKeys(mask(source, { jsx, keepStrings: true }), /\bprovide\s*:\s*\{/g)
}

/** The keys of the `export const transport = { … }` literal of an `app/transport.ts`. */
export function transportKeys(source: string): string[] {
  return literalKeys(
    mask(source, { jsx: false, keepStrings: true }),
    /\bexport\s+const\s+transport\s*(?::[^=]*)?=\s*\{/g,
  )
}

function literalKeys(source: string, pattern: RegExp): string[] {
  const keys: string[] = []
  for (const start of source.matchAll(pattern)) {
    let depth = 1
    let expectKey = true
    for (let i = start.index + start[0].length; i < source.length && depth > 0; i++) {
      const char = source[i]!
      if (char === '"' || char === "'" || char === "`") {
        const open = i
        for (i++; i < source.length && source[i] !== char; i++) if (source[i] === "\\") i++
        if (depth === 1 && expectKey && char !== "`") keys.push(source.slice(open + 1, i))
        expectKey = false
      } else if ("{[(".includes(char)) {
        depth++
        expectKey = false
      } else if ("}])".includes(char)) depth--
      else if (depth === 1 && char === ",") expectKey = true
      else if (depth === 1 && expectKey && /[\w$]/.test(char)) {
        const word = /^[\w$]+/.exec(source.slice(i))![0]
        keys.push(word)
        i += word.length - 1
        expectKey = false
      }
    }
  }
  return keys
}

/** The `name` string literal of the plugin object a file exports, `undefined` for a function plugin or a computed name. */
export function declaredPluginName(code: string, jsx = false): string | undefined {
  const source = mask(code, { jsx, keepStrings: true })
  const start = /\bexport\s+default\s+(?:definePlugin\s*(?:<[^()]*>)?\s*\(\s*)?\{/.exec(source)
  if (!start) return undefined
  let depth = 1
  let before = "{"
  for (let i = start.index + start[0].length; i < source.length && depth > 0; i++) {
    const char = source[i]!
    if (char === '"' || char === "'" || char === "`") {
      for (i++; i < source.length && source[i] !== char; i++) if (source[i] === "\\") i++
    } else if ("{[(".includes(char)) depth++
    else if ("}])".includes(char)) depth--
    else if (depth === 1 && (before === "{" || before === ",") && /[a-z]/.test(char)) {
      const found = /^name\s*:\s*(["'])([^"'\\\n]*)\1/.exec(source.slice(i))
      if (found) return found[2]
      i += /^[\w$]+/.exec(source.slice(i))![0].length - 1
    }
    if (!/\s/.test(char)) before = char
  }
  return undefined
}

async function pluginsDts(hamur: HamurContext): Promise<string> {
  const dir = join(hamur.options.buildDir, "types")
  const provides: string[] = []
  const imports: string[] = []
  const names = new Set<string>()
  for (const { src } of hamur.plugins) {
    const file = Bun.file(src)
    const readable = isAbsolute(src) && (await file.exists())
    const text = readable ? await file.text() : ""
    names.add(declaredPluginName(text, jsxOf(src)) ?? pluginName(src))
    if (!readable) continue
    for (const key of providedKeys(text, jsxOf(src))) {
      if (APP_CONTEXT_KEYS.has(key))
        throw new DiagnosticError("HAMUR_E3053", diagnostic("HAMUR_E3053", { name: pluginName(src), key }))
    }
    imports.push(`import type plugin_${provides.length} from ${q(typeImportPath(dir, src))};`)
    provides.push(`ProvidesOf<typeof plugin_${provides.length}>`)
  }
  if (!names.size) return "export {};\n"
  return [
    ...(provides.length ? [`import type { ProvidesOf } from "hamur/app";`, ...imports] : ["export {};"]),
    `declare module "hamur/app" {`,
    ...(provides.length ? [`  interface HamurAppProvides extends ${provides.join(", ")} {}`] : []),
    "  interface HamurPluginNames {",
    ...[...names].map((name) => `    ${q(name)}: true;`),
    "  }",
    "}",
    "",
  ].join("\n")
}

/** `.hamur/types/tasks.d.ts`: `HamurTasks`, task name → the payload and result types of its default export. */
function tasksDts(hamur: HamurContext): string {
  if (!hamur.tasks.length) return "export {};\n"
  const dir = join(hamur.options.buildDir, "types")
  return [
    `import type { ${hamur.tasks.some((task) => task.listener !== undefined) ? "AppEventPayload, " : ""}TaskTypes } from "hamur/server";`,
    `declare module "hamur/server" {`,
    "  interface HamurTasks {",
    ...hamur.tasks.map(({ name, file, listener, core }) =>
      core !== undefined
        ? `    ${q(name)}: { payload: unknown; result: unknown };`
        : listener === undefined
          ? `    ${q(name)}: TaskTypes<typeof import(${q(typeImportPath(dir, file))}).default>;`
          : `    ${q(name)}: { payload: AppEventPayload<${q(listener)}>; result: unknown };`,
    ),
    "  }",
    "}",
    "",
  ].join("\n")
}

/** `.hamur/types/app-events.d.ts`: `HamurAppEvents` and `HamurAppEventInputs`, from each `server/events.ts`. */
function appEventsDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  const maps = (type: string) =>
    hamur.appEvents.files
      .map(({ file }) => `${type}<typeof import(${q(typeImportPath(dir, file))}).default>`)
      .join(", ")
  return [
    `import type { AppEventInputs, AppEventPayloads } from "hamur/server";`,
    `declare module "hamur/server" {`,
    `  interface HamurAppEvents extends ${maps("AppEventPayloads")} {}`,
    `  interface HamurAppEventInputs extends ${maps("AppEventInputs")} {}`,
    "}",
    "",
  ].join("\n")
}

/** `.hamur/types/islands.d.ts`: `HamurIslandDirectives`, each module directive's name → the options its entry's default export takes. */
function islandsDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  return [
    `import type {} from "hamur/adapter";`,
    `declare module "hamur/adapter" {`,
    "  interface HamurIslandDirectives {",
    ...kitState(hamur).islandDirectives.map(
      ({ name, entry }) => `    ${q(name)}: Parameters<typeof import(${q(typeImportPath(dir, entry))}).default>[1];`,
    ),
    "  }",
    "}",
    "",
  ].join("\n")
}

type TsContext = "app" | "server" | "shared" | "node"

interface TsConfigs {
  /** `.hamur/tsconfig.json`, the one program that apps, layers and fixtures extend. */
  root: TsConfigFile
  /** `sw` is there only when the app has a service worker entry. */
  contexts: Record<TsContext, TsConfigFile> & { sw?: TsConfigFile }
}

type TypeTemplate = KitState["typeTemplates"][number]

const sees = (template: TypeTemplate, context: TypeContext) => !template.context || template.context.includes(context)

/** A template the app context does not see lives outside `types/`, which the app tsconfig includes whole. */
const templateDir = (template: TypeTemplate) => (sees(template, "app") ? "types" : "types-templates")

const templateFiles = (hamur: HamurContext, context: TypeContext) =>
  kitState(hamur).typeTemplates.filter((template) => sees(template, context))

/** An angular app's `ngc` options. */
function angular(hamur: HamurContext, rel: (path: string) => string, config: TsConfigFile): TsConfigFile {
  if (hamur.options.framework !== "angular") return config
  return angularProject(hamur, rel, config)
}

/**
 * The `ngc` options of the angular app's project or of the angular island project. An adapter linked from a workspace, a layer's
 * folders and the Angular packages linked in source are outside the app, and Angular emits a reference to a symbol only inside its
 * `rootDir` (`NG3004`): the folder that holds them all, as `compile.ts` of the adapter sets it.
 */
function angularProject(hamur: HamurContext, rel: (path: string) => string, config: TsConfigFile): TsConfigFile {
  const { rootDir } = hamur.options
  const options: TsConfigFile = { ...config, angularCompilerOptions: { strictTemplates: true } }
  const { root } = sourcePackages(rootDir, angularDirs(hamur), "@angular/core")
  if (root === realPath(rootDir)) return options
  return {
    ...options,
    compilerOptions: {
      ...config.compilerOptions,
      rootDir: rel(root),
      ...(config.compilerOptions.rootDirs ? { rootDirs: [...config.compilerOptions.rootDirs, rel(root)] } : {}),
    },
  }
}

/** The folders outside the app that its angular projects hold: the library folders of the layers and an adapter linked from a workspace. */
function angularDirs(hamur: HamurContext): string[] {
  let adapter: string | undefined
  try {
    adapter = dirname(dirname(realPath(Bun.resolveSync("@hamur/adapter-angular/adapter", hamur.options.rootDir))))
  } catch {}
  return [
    ...(adapterRoots(hamur, "angular").roots ?? []),
    ...(adapter === undefined || adapter.split(sep).includes("node_modules") ? [] : [adapter]),
  ]
}

/** `.hamur/tsconfig.json` and the four context files, from one options object so they cannot drift. */
function tsconfigs(hamur: HamurContext, wasm: boolean, imports: Record<string, string[]>): TsConfigs {
  const { buildDir, srcDir, serverDir, rootDir, typescript, build } = hamur.options
  const { adapter } = hamur
  const rel = (path: string) => {
    const value = relative(buildDir, path).replace(/\\/g, "/") || "."
    return value.startsWith(".") ? value : `./${value}`
  }
  const paths: Record<string, string[]> = { "#hamur/*": ["./*"], ...islandPaths(hamur) }
  for (const root of doorRoots(hamur).filter(({ door }) => isFile(door)))
    paths[root.specifier] = [`./types/doors/${doorTypeName(root)}.d.ts`]
  const libraryFolders = (hamur.islandLibraries ?? []).map(({ name }) => rel(join(srcDir, "islands", name)))
  const jsx = adapter.jsx
    ? { jsx: "react-jsx", jsxImportSource: adapter.jsx.importSource }
    : adapter.extensions.some((extension) => extension.endsWith("x"))
      ? { jsx: "preserve" }
      : {}
  const shared = rel(join(rootDir, "shared"))
  const own = structuredClone(typescript.tsConfig ?? {}) as TsConfigFile["compilerOptions"]
  const file = (
    types: string[],
    include: string[],
    options: { rootDirs?: string[]; conditions?: string[]; lib?: string[]; imports?: Record<string, string[]> } = {},
    exclude: string[] = [],
  ): TsConfigFile =>
    withFiles({
      compilerOptions: {
        target: "ESNext",
        module: "ESNext",
        moduleResolution: "bundler",
        // Every context has DOM: hamur ships its .ts sources, and hamur/server and hamur's config types reach its client code.
        lib: ["ESNext", "DOM", "DOM.Iterable"],
        types,
        strict: typescript.strict,
        noEmit: true,
        skipLibCheck: true,
        allowImportingTsExtensions: true,
        verbatimModuleSyntax: true,
        isolatedModules: true,
        ...jsx,
        ...(options.conditions?.length ? { customConditions: [...options.conditions] } : {}),
        ...structuredClone(own),
        ...(options.lib ? { lib: [...options.lib] } : {}),
        paths: { ...structuredClone(options.imports ?? {}), ...structuredClone(paths), ...structuredClone(own.paths) },
        ...(options.rootDirs || own.rootDirs
          ? { rootDirs: [...new Set([...(options.rootDirs ?? []), ...(own.rootDirs ?? [])])] }
          : {}),
      },
      include,
      exclude,
    })
  // `./add.wasm` finds `<path>/add.d.wasm.ts` under `./types/files` through rootDirs.
  const withFiles = (config: TsConfigFile): TsConfigFile => {
    if (!wasm || !config.compilerOptions.rootDirs) return config
    const { rootDirs, ...rest } = config.compilerOptions
    return {
      ...config,
      compilerOptions: {
        allowArbitraryExtensions: true,
        ...rest,
        rootDirs: [...new Set([...(rootDirs as string[]), "./types/files"])],
      },
    }
  }
  const client = build.conditions.client ?? []
  const pages = { rootDirs: [rel(rootDir), "./types/pages"], conditions: client, imports }
  const files = { rootDirs: [rel(rootDir)] }
  const server = build.conditions.server ?? []
  const worker = serviceWorkerEntry(srcDir)
  const workerFiles = worker ? [rel(worker), rel(join(srcDir, "sw"))] : []
  return {
    root: file(
      ["bun"],
      [
        rel(srcDir),
        rel(serverDir),
        shared,
        "./types",
        ...(kitState(hamur).typeTemplates.some((template) => templateDir(template) !== "types")
          ? ["./types-templates"]
          : []),
      ],
      pages,
      ["./types/layers", ...workerFiles, ...libraryFolders],
    ),
    contexts: {
      app: angular(
        hamur,
        rel,
        file(["bun"], [rel(srcDir), shared, "./types"], pages, ["./types/layers", ...workerFiles, ...libraryFolders]),
      ),
      server: file(["bun"], [rel(serverDir), shared, "./types-server"], {
        ...(wasm ? files : {}),
        conditions: server,
        imports,
      }),
      shared: file([], [shared, "./types-shared"], { ...(wasm ? files : {}), imports }),
      node: file(
        ["bun"],
        [
          rel(join(rootDir, "hamur.config.ts")),
          ...(hamur.env?.declarations.length ? ["./types/env-names.d.ts"] : []),
          ...templateFiles(hamur, "node").map((template) => `./${templateDir(template)}/${template.filename}`),
        ],
      ),
      ...(worker ? { sw: file([], [...workerFiles, "./types-sw"], { lib: ["ESNext", "WebWorker"] }) } : {}),
    },
  }
}

/** `"<key>islands/<library>/*": ["./islands/<library>/*"]` for each island library, `<key>` the `imports` key of `srcDir` (`#app/`, or a layer's), so a file outside the folder reads an island as its reference; `but` keeps its own folder's sources. */
function islandPaths(
  hamur: HamurContext,
  but?: string,
  { rootDir, srcDir }: { rootDir: string; srcDir: string } = hamur.options,
): Record<string, string[]> {
  const key = srcImportsKey(rootDir, srcDir)
  if (key === undefined) return {}
  return Object.fromEntries(
    (hamur.islandLibraries ?? [])
      .filter(({ name }) => name !== but)
      .map(({ name }) => [`${key}islands/${name}/*`, [`./islands/${name}/*`]]),
  )
}

/** The JSX options of an island library's project. */
function islandJsx(adapter: Adapter): Record<string, unknown> {
  if (adapter.name === "solid") return { jsx: "preserve", jsxImportSource: "@solidjs/web" }
  if (adapter.jsx) return { jsx: "react-jsx", jsxImportSource: adapter.jsx.importSource }
  return {}
}

/**
 * `paths` of the app, server, shared and island projects for the `*` keys of the `imports` of the app's and each layer's `package.json` that name a folder (`"#app/*": "./app/*"`),
 * so a specifier without an extension (`#app/play`) resolves as Bun resolves it; TypeScript tries no extension for an `imports` target.
 * A key two roots share lists both folders, the app's first.
 */
async function importPaths(hamur: HamurContext, rel: (path: string) => string): Promise<Record<string, string[]>> {
  const paths: Record<string, string[]> = {}
  for (const root of [hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)]) {
    let imports: Record<string, unknown> = {}
    try {
      imports =
        ((await Bun.file(join(root, "package.json")).json()) as { imports?: Record<string, unknown> }).imports ?? {}
    } catch {
      continue
    }
    for (const [key, value] of Object.entries(imports)) {
      const target = typeof value === "string" ? value : (value as { default?: unknown } | null)?.default
      if (!key.endsWith("/*") || typeof target !== "string" || !target.startsWith("./") || !target.endsWith("/*"))
        continue
      const folder = rel(join(root, target))
      if (!paths[key]?.includes(folder)) (paths[key] ??= []).push(folder)
    }
  }
  return paths
}

const buildRel = (hamur: HamurContext) => (path: string) => {
  const value = relative(hamur.options.buildDir, path).replace(/\\/g, "/") || "."
  return value.startsWith(".") ? value : `./${value}`
}

/** `.hamur/tsconfig.islands-<library>.json` of each island library with a folder: its folders, with that library's types and JSX. */
async function writeIslandTsconfigs(hamur: HamurContext, app: TsConfigFile): Promise<string[]> {
  const { buildDir } = hamur.options
  const rel = (path: string) => {
    const value = relative(buildDir, path).replace(/\\/g, "/") || "."
    return value.startsWith(".") ? value : `./${value}`
  }
  const written: string[] = []
  for (const adapter of hamur.islandLibraries ?? []) {
    const roots = adapterRoots(hamur, adapter.name).roots ?? []
    if (!roots.some((dir) => existsSync(dir))) continue
    const file = `tsconfig.islands-${adapter.name}.json`
    written.push(file)
    const { jsx: _jsx, jsxImportSource: _source, ...options } = app.compilerOptions
    const config: TsConfigFile = {
      compilerOptions: {
        ...options,
        ...islandJsx(adapter),
        paths: {
          ...Object.fromEntries(
            Object.entries(app.compilerOptions.paths ?? {}).filter(([key]) => !key.includes("islands/")),
          ),
          ...islandPaths(hamur, adapter.name),
          ...Object.assign({}, ...hamur.options.layers.map((layer) => islandPaths(hamur, adapter.name, layer))),
        },
      },
      include: [
        ...roots.filter((dir) => existsSync(dir)).map(rel),
        rel(join(hamur.options.rootDir, "shared")),
        "./types",
      ],
      exclude: ["hamur.d.ts", ...PAGE_TYPES, "pages", "layers"].map((name) => `./types/${name}`),
    }
    await Bun.write(
      join(buildDir, file),
      tsconfigText(adapter.name === "angular" ? angularProject(hamur, rel, config) : config),
    )
  }
  for (const entry of await readdir(buildDir))
    if (/^tsconfig\.islands-.+\.json$/.test(entry) && !written.includes(entry))
      await rm(join(buildDir, entry), { force: true })
  return written
}

/**
 * `.hamur/tsconfig.packages-angular-<name>.json` of each Angular package linked in source that has a `tsconfig.json`: the
 * package's `src/` checked with that file's options, which `hamur typecheck` runs instead of the app's project for the package's
 * files, as the build compiles them with those options.
 */
async function writeSourcePackageTsconfigs(hamur: HamurContext): Promise<void> {
  const { buildDir, rootDir, framework } = hamur.options
  const written = new Set<string>()
  const islands = (hamur.islandLibraries ?? []).some(
    ({ name }) => name === "angular" && (adapterRoots(hamur, name).roots ?? []).some((dir) => existsSync(dir)),
  )
  if (framework === "angular" || islands) {
    const from = realPath(buildDir)
    const rel = (path: string) => {
      const value = relative(from, path).replace(/\\/g, "/")
      return value.startsWith(".") ? value : `./${value}`
    }
    const { packages, root } = sourcePackages(rootDir, angularDirs(hamur), "@angular/core")
    for (const dir of packages) {
      const src = join(dir, "src")
      if (!existsSync(join(dir, "tsconfig.json")) || !existsSync(src)) continue
      const name = (await Bun.file(join(dir, "package.json"))
        .json()
        .catch(() => ({}))) as { name?: string }
      const file = `tsconfig.packages-angular-${(name.name ?? basename(dir)).replace(/^@/, "").replace(/[^A-Za-z0-9._-]+/g, "-")}.json`
      written.add(file)
      const config = {
        extends: rel(join(dir, "tsconfig.json")),
        compilerOptions: { noEmit: true, rootDir: rel(root) },
        angularCompilerOptions: { strictTemplates: true },
        include: [rel(src)],
        exclude: [`${rel(src)}/**/*.test.ts`, `${rel(src)}/**/*.spec.ts`],
      }
      await Bun.write(join(buildDir, file), `${JSON.stringify(config, null, 2)}\n`)
    }
  }
  for (const entry of await readdir(buildDir))
    if (/^tsconfig\.packages-angular-.+\.json$/.test(entry) && !written.has(entry))
      await rm(join(buildDir, entry), { force: true })
}

const SOLUTION_FILES = /"files"\s*:\s*\[\s*\]/
const OWN_INCLUDE = /"include"\s*:\s*\[\s*[^\]\s]/

/** Whether a `tsconfig.json` text lists no files of its own, the form whose references `tsc -b` checks one by one; a root with files of its own cannot reference a project that is not composite. */
export const isSolutionTsconfig = (text: string): boolean => SOLUTION_FILES.test(text) && !OWN_INCLUDE.test(text)

/** The editor finds a file's project through the references of a solution `tsconfig.json`: one that has references but lacks an island library's project warns. */
async function warnIslandReferences(hamur: HamurContext, written: string[]): Promise<void> {
  const { rootDir, buildDir } = hamur.options
  let text: string
  try {
    text = await Bun.file(join(rootDir, "tsconfig.json")).text()
  } catch {
    return
  }
  if (!/"references"\s*:/.test(text) || !isSolutionTsconfig(text)) return
  for (const file of written) {
    if (text.includes(file)) continue
    const library = file.slice("tsconfig.islands-".length, -".json".length)
    const path = `./${relative(rootDir, join(buildDir, file)).replace(/\\/g, "/")}`
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W1358",
        diagnostic("HAMUR_W1358", {
          file: path.slice(2),
          path: JSON.stringify(path),
          directory: relative(rootDir, join(hamur.options.srcDir, "islands", library)).replace(/\\/g, "/"),
          title: LIBRARY_TITLES[library] ?? library,
        }),
      ),
    )
  }
}

const LIBRARY_TITLES: Record<string, string> = {
  react: "React",
  preact: "Preact",
  vue: "Vue",
  svelte: "Svelte",
  solid: "Solid",
  angular: "Angular",
  html: "HTML",
}

function tsconfigText({ compilerOptions, include, exclude, angularCompilerOptions }: TsConfigFile): string {
  const file = { compilerOptions, ...(angularCompilerOptions ? { angularCompilerOptions } : {}), include }
  return `${JSON.stringify({ ...file, ...(exclude.length ? { exclude } : {}) }, null, 2)}\n`
}

/**
 * `import.meta.client`, `.server`, `.dev`, `.prerender`, `import.meta.glob` and the keys of `import.meta.env`, which both builds `define`.
 * Bun's types declare `ImportMeta.env`; the shared context has none, so its copy declares it (TS2717 next to Bun's).
 */
const envDts = (declareEnv: boolean) => `// @ts-nocheck
export {};
declare global {
  interface ImportMeta {
    readonly client?: boolean;
    readonly server?: boolean;
    readonly dev?: boolean;
    readonly prerender?: boolean;
    readonly worker: boolean;${declareEnv ? "\n    readonly env: ImportMetaEnv;" : ""}
  }
  interface HamurGlobOptions {
    import?: string;
    query?: string;
    base?: string;
    exhaustive?: boolean;
  }
  interface ImportMeta {
    glob<T = unknown>(patterns: string | string[], options: HamurGlobOptions & { eager: true }): Record<string, T>;
    glob<T = unknown>(patterns: string | string[], options?: HamurGlobOptions & { eager?: false }): Record<string, () => Promise<T>>;
  }
  interface ImportMetaEnv {
    readonly MODE: string;
    readonly DEV: boolean;
    readonly PROD: boolean;
    readonly SSR: boolean;
    readonly BASE_URL: string;
  }
}
`

/** `.hamur/types-sw/` for the service worker context, or nothing (and no `tsconfig.sw.json`) when the app has no worker. */
async function writeServiceWorkerTypes(hamur: HamurContext, present: boolean): Promise<void> {
  const { buildDir } = hamur.options
  const dir = join(buildDir, "types-sw")
  if (!present) {
    await rm(dir, { recursive: true, force: true })
    await rm(join(buildDir, "tsconfig.sw.json"), { force: true })
    return
  }
  await mkdir(dir, { recursive: true })
  await Bun.write(join(dir, "service-worker.d.ts"), SERVICE_WORKER_DECLARATION)
  await Bun.write(join(dir, "env.d.ts"), envDts(true))
}

/**
 * Keeps the reference to `.hamur/tsconfig.sw.json` in the app's solution `tsconfig.json`: added to a `references` list that
 * lacks it while the app has a worker, and taken out again without one when it still reads as it was written.
 */
async function referenceServiceWorker(hamur: HamurContext, present: boolean): Promise<void> {
  const { rootDir, buildDir } = hamur.options
  const file = join(rootDir, "tsconfig.json")
  const path = `./${relative(rootDir, join(buildDir, "tsconfig.sw.json")).replace(/\\/g, "/")}`
  let text: string
  try {
    text = await Bun.file(file).text()
  } catch {
    return
  }
  const changed = present ? withReference(text, path) : withoutReference(text, path)
  if (changed === undefined) return
  await Bun.write(file, changed)
  buildLogger("hamur").info(
    present
      ? `added ${path} to the references of tsconfig.json`
      : `removed ${path} from the references of tsconfig.json`,
  )
}

const referenceEntry = (path: string): string => `{ "path": ${JSON.stringify(path)} }`

/** The end of the last thing before `to` that is not a space or a comment. */
const codeEnd = (code: string, to: number): number => code.slice(0, to).trimEnd().length

function withReference(text: string, path: string): string | undefined {
  if (text.includes("tsconfig.sw.json")) return undefined
  const code = mask(text, { jsx: false, keepStrings: true })
  const list = /"references"\s*:\s*\[/.exec(code)
  if (!list) return undefined
  const close = mask(text, { jsx: false }).indexOf("]", list.index + list[0].length)
  if (close === -1) return undefined
  const last = codeEnd(code, close)
  const comma = "[,".includes(code[last - 1]!) ? "" : ","
  const end = text.slice(0, close).trimEnd().length
  return `${text.slice(0, last)}${comma}${text.slice(last, end)}\n    ${referenceEntry(path)}${text.slice(end)}`
}

function withoutReference(text: string, path: string): string | undefined {
  const entry = referenceEntry(path)
  const code = mask(text, { jsx: false, keepStrings: true })
  const at = code.indexOf(entry)
  if (at === -1) return undefined
  const before = codeEnd(code, at)
  const start = text.slice(0, at).trimEnd().length
  let after = at + entry.length
  if (code[before - 1] === ",") return `${text.slice(0, before - 1)}${text.slice(before, start)}${text.slice(after)}`
  const next = after + code.slice(after).search(/\S/)
  if (code[next] === ",") after = next + 1
  return `${text.slice(0, start)}${text.slice(after)}`
}

/** Writes `.hamur/tsconfig.json`, the four context tsconfigs and `.hamur/types/*.d.ts`, `hamur.d.ts` referencing every type file. */
export async function typegen(hamur: HamurContext): Promise<void> {
  const { buildDir } = hamur.options
  const dir = join(buildDir, "types")
  const openapi = await openApiFiles(hamur)
  const files: TypeFile[] = [
    { filename: "routes.d.ts", getContents: routesDts },
    {
      filename: "server.d.ts",
      getContents: (context) =>
        serverDts(
          context,
          openapi.map(({ filename }) => `./${filename.replace(/\.d\.ts$/, "")}`),
        ),
    },
    { filename: "fetch-routes.d.ts", getContents: fetchRoutesDts },
    { filename: "config.d.ts", getContents: configDts },
    { filename: "search.d.ts", getContents: searchDts },
    ...(flatten(hamur.routes).some((route) => route.entries)
      ? [{ filename: "entries.ts", getContents: entriesTs }]
      : []),
    { filename: "errors.d.ts", getContents: () => undefined },
    { filename: "functions.d.ts", getContents: functionsDts },
    { filename: "plugins.d.ts", getContents: pluginsDts },
    { filename: "env.d.ts", getContents: () => envDts(false) },
    { filename: "assets.d.ts", getContents: assetsDts },
    { filename: "markdown.d.ts", getContents: markdownDts },
    ...(hamur.options.build.features.length ? [{ filename: "features.d.ts", getContents: featuresDts }] : []),
    { filename: "tasks.d.ts", getContents: tasksDts },
    ...(hamur.appEvents.files.length ? [{ filename: "app-events.d.ts", getContents: appEventsDts }] : []),
    ...(hamur.authz ? [{ filename: "authz.d.ts", getContents: authzDts }] : []),
    ...(hamur.serverRoutes.some((route) => route.fn.websocket)
      ? [{ filename: "websocket.d.ts", getContents: websocketDts }]
      : []),
    ...(kitState(hamur).islandDirectives.length ? [{ filename: "islands.d.ts", getContents: islandsDts }] : []),
    ...(runtimeName(hamur.options.preset) === "cloudflare"
      ? [{ filename: "cloudflare.d.ts", getContents: cloudflareTypes }]
      : []),
    ...(hamur.env?.declarations.length
      ? [
          { filename: "env-vars.d.ts", getContents: envVarsDts },
          { filename: "env-names.d.ts", getContents: envNamesDts },
        ]
      : []),
    ...(hamur.options.server.graphql !== false
      ? [
          { filename: "graphql.d.ts", getContents: graphqlDts },
          { filename: "graphql-operations.d.ts", getContents: graphqlOperationsDts },
        ]
      : []),
    ...openapi,
    ...templateFiles(hamur, "app"),
  ]
  const elsewhere = kitState(hamur).typeTemplates.filter((template) => !sees(template, "app"))
  await mkdir(dir, { recursive: true })
  const wasm = await writeWasmTypes(hamur)
  const { root, contexts } = tsconfigs(hamur, wasm, await importPaths(hamur, buildRel(hamur)))
  await hamur.hooks.callHook("prepare:types", contexts)
  await Bun.write(join(buildDir, "tsconfig.json"), tsconfigText(root))
  for (const [name, config] of Object.entries(contexts))
    await Bun.write(join(buildDir, `tsconfig.${name}.json`), tsconfigText(config))
  await writeServiceWorkerTypes(hamur, contexts.sw !== undefined)
  await referenceServiceWorker(hamur, contexts.sw !== undefined)
  await writeDoorTypes(hamur)
  await writeLayerTsconfigs(hamur, root)
  writeIslandReferences(hamur)
  await warnIslandReferences(hamur, await writeIslandTsconfigs(hamur, root))
  await writeSourcePackageTsconfigs(hamur)
  const hiddenFromServer = new Set(
    kitState(hamur)
      .typeTemplates.filter((template) => !sees(template, "server"))
      .map(({ filename }) => filename),
  )
  await writeServerTypes(hamur, [
    ...files.map(({ filename }) => filename).filter((filename) => !hiddenFromServer.has(filename)),
    ...elsewhere.filter((template) => sees(template, "server")).map(({ filename }) => `../types-templates/${filename}`),
  ])
  await mkdir(join(buildDir, "types-shared"), { recursive: true })
  await writeSharedTypes(hamur)
  await Bun.write(join(buildDir, "types-shared", "env.d.ts"), envDts(true))
  await writePageTypes(hamur)
  // The manifest reaches build/client.ts, which imports this file back; a static import would close that cycle.
  await (await import("./routes-manifest.ts")).writeRoutesManifest(hamur)
  const declarations = hamur.env?.declarations ?? []
  if (declarations.length) await Bun.write(join(buildDir, ".env.example"), envExample(declarations))
  else await rm(join(buildDir, ".env.example"), { force: true })
  for (const file of files) {
    const contents = await file.getContents(hamur)
    if (contents !== undefined) await Bun.write(join(dir, file.filename), contents)
  }
  await writeTemplatesOutsideTypes(hamur, elsewhere)
  await Bun.write(
    join(dir, "hamur.d.ts"),
    `${files
      .filter(({ filename }) => filename.endsWith(".d.ts"))
      .map(({ filename }) => `/// <reference path="./${filename}" />`)
      .join("\n")}\n`,
  )
  // The tsconfig includes the whole directory, so a file this run no longer writes would keep its types alive.
  const kept = new Set(["hamur.d.ts", ...files.map(({ filename }) => filename)])
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() && !kept.has(entry.name)) await rm(join(dir, entry.name), { force: true })
  }
}

/** `.hamur/types-templates/` holds the type templates whose `context` leaves out `app`; a file no longer added is removed. */
async function writeTemplatesOutsideTypes(hamur: HamurContext, templates: TypeTemplate[]): Promise<void> {
  const dir = join(hamur.options.buildDir, "types-templates")
  await mkdir(dir, { recursive: true })
  for (const template of templates) {
    const contents = await template.getContents(hamur)
    if (contents !== undefined) await Bun.write(join(dir, template.filename), contents)
  }
  const kept = templates.map(({ filename }) => join(dir, filename))
  for (const name of await readdir(dir, { recursive: true })) {
    const path = join(dir, name)
    if (!kept.some((file) => file === path || file.startsWith(`${path}${sep}`)))
      await rm(path, { recursive: true, force: true })
  }
}

/** `.hamur/types-shared/hamur.d.ts` references the type templates that list `shared`. */
async function writeSharedTypes(hamur: HamurContext): Promise<void> {
  const file = join(hamur.options.buildDir, "types-shared", "hamur.d.ts")
  const references = templateFiles(hamur, "shared")
    .filter(({ filename }) => filename.endsWith(".d.ts"))
    .map((template) => `/// <reference path="../${templateDir(template)}/${template.filename}" />`)
  if (references.length) await Bun.write(file, `${references.join("\n")}\n`)
  else await rm(file, { force: true })
}

/** `.hamur/types/files/<path below rootDir>/<name>.d.wasm.ts` per `.wasm` file from its exports; a file no longer found loses its declaration. True when any is written. */
async function writeWasmTypes(hamur: HamurContext): Promise<boolean> {
  const { rootDir, buildDir } = hamur.options
  const dir = join(buildDir, "types", "files")
  const targets = new Map<string, string>()
  for (const file of await findWasmFiles(hamur)) {
    const relativePath = relative(rootDir, file)
    targets.set(
      join(dir, dirname(relativePath), `${basename(relativePath, ".wasm")}.d.wasm.ts`),
      wasmDeclarations(readWasmFile(hamur, file, await Bun.file(file).bytes())),
    )
  }
  const existing = ((await readdir(dir, { recursive: true }).catch(() => [])) as string[])
    .map((name) => join(dir, name))
    .filter((path) => path.endsWith(".d.wasm.ts"))
  for (const path of existing) if (!targets.has(path)) await rm(path, { force: true })
  for (const [path, text] of targets) {
    if (
      (await Bun.file(path)
        .text()
        .catch(() => undefined)) === text
    )
      continue
    await mkdir(dirname(path), { recursive: true })
    await Bun.write(path, text)
  }
  return targets.size > 0
}

/** Type files that import pages, layouts or app plugins: the server program must not compile those files with the server's globals. */
const APP_ONLY_TYPES = new Set([
  "islands.d.ts",
  "routes.d.ts",
  "search.d.ts",
  "errors.d.ts",
  "plugins.d.ts",
  "entries.ts",
])

/** `.hamur/types-server/` for the server context: the type files that import no page. */
async function writeServerTypes(hamur: HamurContext, filenames: string[]): Promise<void> {
  const dir = join(hamur.options.buildDir, "types-server")
  await mkdir(dir, { recursive: true })
  const references = filenames
    .filter((filename) => !APP_ONLY_TYPES.has(filename))
    .map((filename) => `/// <reference path="../types/${filename}" />`)
  await Bun.write(join(dir, "hamur.d.ts"), `${references.join("\n")}\n`)
  // An upgraded app keeps the imports.d.ts of an older Hamur here, whose globals would type-check names no file imports.
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name !== "hamur.d.ts") await rm(join(dir, entry.name), { recursive: true, force: true })
  }
}
