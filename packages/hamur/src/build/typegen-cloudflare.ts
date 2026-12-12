import { buildLogger } from "../log/index.ts"
import { appWranglerConfig, durableBinding, selectEnvironment } from "../presets/cloudflare-output.ts"
import type { HamurContext } from "./context.ts"
import { doorTable, serverExports } from "./functions.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const INTERFACES = `interface HamurKVNamespace {
  get(key: string, type?: "text" | { type?: "text"; cacheTtl?: number }): Promise<string | null>;
  get<T = unknown>(key: string, type: "json" | { type: "json"; cacheTtl?: number }): Promise<T | null>;
  get(key: string, type: "arrayBuffer" | { type: "arrayBuffer"; cacheTtl?: number }): Promise<ArrayBuffer | null>;
  get(key: string, type: "stream" | { type: "stream"; cacheTtl?: number }): Promise<ReadableStream | null>;
  getWithMetadata<T = unknown, M = unknown>(key: string, type?: "text" | "json" | "arrayBuffer" | "stream" | { type?: "text" | "json" | "arrayBuffer" | "stream"; cacheTtl?: number }): Promise<{ value: T | null; metadata: M | null; cacheStatus: string | null }>;
  put(key: string, value: string | ArrayBuffer | ArrayBufferView | ReadableStream, options?: { expiration?: number; expirationTtl?: number; metadata?: unknown }): Promise<void>;
  delete(key: string): Promise<void>;
  list<M = unknown>(options?: { prefix?: string | null; limit?: number; cursor?: string | null }): Promise<{ keys: Array<{ name: string; expiration?: number; metadata?: M }>; list_complete: boolean; cursor?: string; cacheStatus: string | null }>;
}

interface HamurD1Meta {
  duration: number;
  size_after: number;
  rows_read: number;
  rows_written: number;
  last_row_id: number;
  changed_db: boolean;
  changes: number;
  [key: string]: unknown;
}

interface HamurD1Result<T = unknown> {
  success: true;
  results: T[];
  meta: HamurD1Meta;
}

interface HamurD1PreparedStatement {
  bind(...values: unknown[]): HamurD1PreparedStatement;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<HamurD1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<HamurD1Result<T>>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]>;
}

interface HamurD1Session {
  prepare(query: string): HamurD1PreparedStatement;
  batch<T = unknown>(statements: HamurD1PreparedStatement[]): Promise<HamurD1Result<T>[]>;
  getBookmark(): string | null;
}

interface HamurD1Database {
  prepare(query: string): HamurD1PreparedStatement;
  batch<T = unknown>(statements: HamurD1PreparedStatement[]): Promise<HamurD1Result<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
  withSession(constraintOrBookmark?: string): HamurD1Session;
}

interface HamurR2Object {
  readonly key: string;
  readonly version: string;
  readonly size: number;
  readonly etag: string;
  readonly httpEtag: string;
  readonly uploaded: Date;
  readonly httpMetadata?: Record<string, unknown>;
  readonly customMetadata?: Record<string, string>;
  writeHttpMetadata(headers: Headers): void;
}

interface HamurR2ObjectBody extends HamurR2Object {
  readonly body: ReadableStream;
  readonly bodyUsed: boolean;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
  blob(): Promise<Blob>;
}

interface HamurR2Bucket {
  head(key: string): Promise<HamurR2Object | null>;
  get(key: string, options?: Record<string, unknown>): Promise<HamurR2ObjectBody | null>;
  put(key: string, value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob, options?: Record<string, unknown>): Promise<HamurR2Object>;
  delete(keys: string | string[]): Promise<void>;
  list(options?: { limit?: number; prefix?: string; cursor?: string; delimiter?: string; startAfter?: string; include?: string[] }): Promise<{ objects: HamurR2Object[]; truncated: boolean; cursor?: string; delimitedPrefixes: string[] }>;
}

interface HamurDurableObjectId {
  toString(): string;
  equals(other: HamurDurableObjectId): boolean;
  readonly name?: string;
}

interface HamurFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface HamurDurableObjectStub extends HamurFetcher {
  readonly id: HamurDurableObjectId;
  readonly name?: string;
}

interface HamurDurableObjectNamespace {
  newUniqueId(options?: { jurisdiction?: string }): HamurDurableObjectId;
  idFromName(name: string): HamurDurableObjectId;
  idFromString(id: string): HamurDurableObjectId;
  get(id: HamurDurableObjectId, options?: { locationHint?: string }): HamurDurableObjectStub;
  getByName(name: string, options?: { locationHint?: string }): HamurDurableObjectStub;
  jurisdiction(jurisdiction: "eu" | "fedramp" | "fedramp-high" | "us"): HamurDurableObjectNamespace;
}

interface HamurQueue {
  send(message: unknown, options?: { contentType?: "text" | "bytes" | "json" | "v8"; delaySeconds?: number }): Promise<unknown>;
  sendBatch(messages: Iterable<{ body: unknown; contentType?: "text" | "bytes" | "json" | "v8"; delaySeconds?: number }>, options?: { delaySeconds?: number }): Promise<unknown>;
}

interface HamurAi {
  run(model: string, inputs: unknown, options?: Record<string, unknown>): Promise<unknown>;
}

interface HamurVectorizeVector {
  id: string;
  values: number[] | Float32Array | Float64Array;
  namespace?: string;
  metadata?: Record<string, unknown>;
}

interface HamurVectorizeMatches {
  matches: Array<{ id: string; score: number; values?: number[]; namespace?: string; metadata?: Record<string, unknown> }>;
  count: number;
}

interface HamurVectorize {
  describe(): Promise<Record<string, unknown>>;
  query(vector: number[] | Float32Array | Float64Array, options?: Record<string, unknown>): Promise<HamurVectorizeMatches>;
  queryById(vectorId: string, options?: Record<string, unknown>): Promise<HamurVectorizeMatches>;
  insert(vectors: HamurVectorizeVector[]): Promise<unknown>;
  upsert(vectors: HamurVectorizeVector[]): Promise<unknown>;
  deleteByIds(ids: string[]): Promise<unknown>;
  getByIds(ids: string[]): Promise<HamurVectorizeVector[]>;
}

interface HamurHyperdrive {
  readonly connectionString: string;
  readonly host: string;
  readonly ip: string;
  readonly port: number;
  readonly user: string;
  readonly password: string;
  readonly database: string;
  connect(): unknown;
}`

const LISTED: Record<string, string> = {
  kv_namespaces: "HamurKVNamespace",
  d1_databases: "HamurD1Database",
  r2_buckets: "HamurR2Bucket",
  services: "HamurFetcher",
  vectorize: "HamurVectorize",
  hyperdrive: "HamurHyperdrive",
}
const SINGLE: Record<string, string> = { ai: "HamurAi" }
const UNTYPED_LISTED = [
  "analytics_engine_datasets",
  "dispatch_namespaces",
  "mtls_certificates",
  "pipelines",
  "workflows",
  "secrets_store_secrets",
]
const UNTYPED_SINGLE = ["browser", "images", "version_metadata"]

function names(entries: unknown, key: string): string[] {
  return Array.isArray(entries)
    ? entries.flatMap((entry) => (isRecord(entry) && typeof entry[key] === "string" ? [entry[key]] : []))
    : []
}

/** The type of a `vars` value as written, with its primitives widened: the value can differ per environment. */
function varType(value: unknown): string {
  if (typeof value === "string") return "string"
  if (typeof value === "number" || typeof value === "boolean") return typeof value
  if (Array.isArray(value)) return value.length ? `Array<${[...new Set(value.map(varType))].join(" | ")}>` : "unknown[]"
  if (isRecord(value))
    return `{ ${Object.entries(value)
      .map(([key, item]) => `${JSON.stringify(key)}: ${varType(item)}`)
      .join("; ")} }`
  return "unknown"
}

export function unknownKindWarning(kind: string): string {
  return `the wrangler config binds "${kind}", which Hamur does not type; its bindings are typed unknown on event.runtime.env`
}

/** Binding name → type of the app's wrangler config (already narrowed to `cloudflare.env`), and each kind Hamur does not type. */
export function cloudflareBindings(
  scope: Record<string, unknown>,
  durableClasses: readonly string[] = [],
): { bindings: Map<string, string>; unknownKinds: string[] } {
  const bindings = new Map<string, string>()
  const unknownKinds: string[] = []
  if (isRecord(scope.vars)) for (const [name, value] of Object.entries(scope.vars)) bindings.set(name, varType(value))
  for (const [key, type] of Object.entries(LISTED))
    for (const name of names(scope[key], "binding")) bindings.set(name, type)
  for (const [key, type] of Object.entries(SINGLE))
    if (isRecord(scope[key]) && typeof scope[key].binding === "string") bindings.set(scope[key].binding, type)
  for (const name of names(isRecord(scope.queues) ? scope.queues.producers : undefined, "binding"))
    bindings.set(name, "HamurQueue")
  const objects =
    isRecord(scope.durable_objects) && Array.isArray(scope.durable_objects.bindings)
      ? scope.durable_objects.bindings
      : []
  for (const name of names(objects, "name")) bindings.set(name, "HamurDurableObjectNamespace")
  for (const name of durableClasses) {
    if (!objects.some((entry) => isRecord(entry) && entry.class_name === name && entry.script_name === undefined))
      bindings.set(durableBinding(name), "HamurDurableObjectNamespace")
  }
  const untyped = (kind: string, found: string[]) => {
    if (!found.length) return
    unknownKinds.push(kind)
    for (const name of found) bindings.set(name, "unknown")
  }
  for (const kind of UNTYPED_LISTED) untyped(kind, names(scope[kind], "binding"))
  for (const kind of UNTYPED_SINGLE)
    untyped(kind, isRecord(scope[kind]) && typeof scope[kind].binding === "string" ? [scope[kind].binding] : [])
  untyped("send_email", names(scope.send_email, "name"))
  return { bindings, unknownKinds }
}

export function cloudflareDts(bindings: ReadonlyMap<string, string>): string {
  const lines = [...bindings].map(([name, type]) => `    ${JSON.stringify(name)}: ${type};`)
  return [
    "export {};",
    "",
    `declare module "hamur/server" {`,
    "  interface HamurRuntimeEnv {",
    ...lines,
    "  }",
    "}",
    "",
    INTERFACES,
    "",
  ].join("\n")
}

/** `.hamur/types/cloudflare.d.ts`: `HamurRuntimeEnv` with one property per binding of the app's wrangler config on the cloudflare preset. */
export function cloudflareTypes(hamur: HamurContext): string {
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const durable = serverExports(doorTable(hamur))
    .filter(({ durable }) => durable)
    .map(({ name }) => name)
  const { bindings, unknownKinds } = cloudflareBindings(own, durable)
  for (const kind of unknownKinds) buildLogger("hamur").warn(diagnostic("HAMUR_W1237", unknownKindWarning(kind)))
  return bindings.size ? cloudflareDts(bindings) : "export {};\n"
}
