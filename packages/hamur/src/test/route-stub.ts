import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { resolve } from "node:path"
import { isHamurError } from "../app/error.ts"
import type { Read, ReadContext, Reads } from "../app/read.ts"
import { isRedirect, redirectFlags } from "../app/redirect.ts"
import { createRouteTable, type LazyRoute, type PageModule } from "../app/routes.ts"
import type { ReadRecord } from "../shared/page-reads.ts"
import { testRoot } from "./render-store.ts"

export interface RouteStubRecord {
  /** The route's full path: `"/"`, `"/posts/:id"`. */
  path: string
  /** A module path relative to `rootDir` or a component value. */
  component: unknown
  /** What the page of the route exports as `reads`; they run in the test process. */
  reads?: Reads
  children?: RouteStubRecord[]
}

/** A route table and a start URL, nothing else. */
export interface RouteStub {
  readonly id: string
  readonly routes: readonly RouteStubRecord[]
  readonly initialURL: string
}

const KEY = Symbol.for("hamur.test.routeStubs")
const shared = globalThis as typeof globalThis & { [KEY]?: Map<string, RouteStub> }
const stubs = (shared[KEY] ??= new Map<string, RouteStub>())
const ORIGIN = "http://localhost"
const NAME = "hamur-test:stub:"
const META = { layout: false, appRoot: false } as const
let count = 0

const shown = (value: unknown) => (typeof value === "string" ? JSON.stringify(value) : String(value))

export function isRouteStub(value: unknown): value is RouteStub {
  return typeof value === "object" && value !== null && stubs.get((value as RouteStub).id) === value
}

const isRead = (value: unknown): value is Read<unknown, boolean> => {
  const { fn, lazy } = (value ?? {}) as { fn?: unknown; lazy?: unknown }
  return typeof fn === "function" && typeof lazy === "boolean" && Object.hasOwn(value as object, "input")
}

function check(records: readonly RouteStubRecord[], seen: Set<string>): void {
  for (const record of records) {
    if (typeof record?.path !== "string" || !record.path.startsWith("/"))
      throw new DiagnosticError(
        "HAMUR_E1342",
        diagnostic("HAMUR_E1342", {
          subject: "createRouteStub route path",
          rule: 'start with "/"',
          value: shown(record?.path),
        }),
      )
    if (seen.has(record.path))
      throw new DiagnosticError(
        "HAMUR_E1343",
        diagnostic("HAMUR_E1343", { problem: `has the path ${JSON.stringify(record.path)} twice` }),
      )
    seen.add(record.path)
    if (record.component === undefined || record.component === null)
      throw new DiagnosticError(
        "HAMUR_E1343",
        diagnostic("HAMUR_E1343", { problem: `route ${JSON.stringify(record.path)} needs a component` }),
      )
    for (const [name, read] of Object.entries(record.reads ?? {}))
      if (!isRead(read))
        throw new DiagnosticError(
          "HAMUR_E1343",
          diagnostic("HAMUR_E1343", {
            problem: `route ${JSON.stringify(record.path)} has reads.${name}, which read() did not make`,
          }),
        )
    check(record.children ?? [], seen)
  }
}

/** A stub of `routes`, shown at `initialURL`; `renderComponent` and `mountSuspended` take it as `component`. */
export function createRouteStub(routes: RouteStubRecord[], options: { initialURL?: string } = {}): RouteStub {
  check(routes, new Set())
  const initialURL = options.initialURL ?? "/"
  const table = createRouteTable(lazyRoutes(routes, () => async () => ({}), undefined))
  if (!table.match(new URL(initialURL, ORIGIN).pathname))
    throw new DiagnosticError(
      "HAMUR_E1343",
      diagnostic("HAMUR_E1343", { problem: `initialURL ${JSON.stringify(initialURL)} matches no route` }),
    )
  const stub: RouteStub = { id: `stub-${++count}`, routes, initialURL }
  stubs.set(stub.id, stub)
  return stub
}

/** The id of the handler a read calls; a function of `app/` has none. */
const handlerId = ({ fn }: Read<unknown, boolean>): string | undefined => (fn as { id?: string }).id || undefined

/** `reads` as the build writes them in the route table. */
function readRecords(reads: Reads): Record<string, ReadRecord> {
  return Object.fromEntries(
    Object.entries(reads).map(([name, read]): [string, ReadRecord] => {
      const h = handlerId(read)
      return [
        name,
        {
          ...(h === undefined ? { code: true } : { h }),
          ...(read.input === undefined ? {} : { i: read.input }),
          ...(read.lazy ? { lazy: true } : {}),
        },
      ]
    }),
  )
}

/** What the server answers with reads: their records and, by name, the handlers they call. */
const serverReads = (reads: Reads): Pick<LazyRoute, "reads" | "readHandlers"> => ({
  reads: readRecords(reads),
  readHandlers: Object.fromEntries(
    Object.entries(reads).flatMap(([name, read]) =>
      handlerId(read) === undefined ? [] : [[name, async () => read.fn] as const],
    ),
  ),
})

function lazyRoutes(
  records: readonly RouteStubRecord[],
  component: (record: RouteStubRecord) => () => Promise<PageModule>,
  file: string | undefined,
): LazyRoute[] {
  return records.map((record) => ({
    name: `${NAME}${record.path}`,
    path: record.path,
    // One file per route: a function read is named by the file that declares it.
    ...(file === undefined ? {} : { file: `${file}${record.path}` }),
    component: component(record),
    ...(record.reads ? serverReads(record.reads) : {}),
    children: lazyRoutes(record.children ?? [], component, file),
  }))
}

/** The stub's route table as the server entry reads it; the component of a module path is imported from `rootDir` when the page renders. */
export function stubRoutes(id: string, file: string): LazyRoute[] {
  const stub = stubs.get(id)
  if (!stub)
    throw new DiagnosticError(
      "HAMUR_E1343",
      diagnostic("HAMUR_E1343", { problem: `${id} is not known to this process` }),
    )
  return lazyRoutes(
    stub.routes,
    (record) => async () => {
      const value =
        typeof record.component === "string"
          ? ((await import(resolve(testRoot(), record.component))) as { default?: unknown }).default
          : record.component
      return { default: value, meta: META, ...(record.reads ? { reads: record.reads } : {}) }
    },
    file,
  )
}

/** The path of the first record whose component is a value, not a module path; the browser cannot take one. */
export function firstValue(records: readonly RouteStubRecord[]): string | undefined {
  for (const record of records) {
    if (typeof record.component !== "string") return record.path
    const found = firstValue(record.children ?? [])
    if (found !== undefined) return found
  }
  return undefined
}

/** The source of the stub's route array for the browser bundle: each module path imported once, and the records as `LazyRoute`s whose reads the server runs. */
export function stubClientSource(
  stub: RouteStub,
  fileOf: (path: string) => string,
): { imports: string[]; routes: string } {
  const imports: string[] = []
  const names = new Map<string, string>()
  const q = JSON.stringify
  const nameOf = (path: string) => {
    const file = fileOf(path)
    let name = names.get(file)
    if (!name) {
      name = `__hamurTestStub${names.size}`
      names.set(file, name)
      imports.push(`import ${name} from ${q(file)};`)
    }
    return name
  }
  const write = (records: readonly RouteStubRecord[]): string =>
    `[${records.map((record) => `{ name: ${q(`${NAME}${record.path}`)}, path: ${q(record.path)}, component: async () => ({ default: ${nameOf(record.component as string)}, meta: ${q(META)} }), ${record.reads ? `reads: ${q(readRecords(record.reads))}, ` : ""}children: ${write(record.children ?? [])} }`).join(", ")}]`
  return { routes: write(stub.routes), imports }
}

export function stubComponents(records: readonly RouteStubRecord[]): string[] {
  return records.flatMap((record) => [record.component as string, ...stubComponents(record.children ?? [])])
}

const recordAt = (records: readonly RouteStubRecord[], path: string): RouteStubRecord | undefined => {
  for (const record of records) {
    const found = record.path === path ? record : recordAt(record.children ?? [], path)
    if (found) return found
  }
  return undefined
}

/** One call of a read the browser makes itself, when the page's payload has no value for it. */
export interface StubReadCall {
  path: string
  name: string
  input: unknown
  runtimeConfig: ReadContext["runtimeConfig"]
}

/** What `call` came to: its value, or the redirect or the error it threw. */
export async function runStubRead(
  id: string,
  { path, name, input, runtimeConfig }: StubReadCall,
  signal: AbortSignal,
): Promise<{ value: unknown } | { redirect: object } | { error: object }> {
  const read = recordAt(stubs.get(id)?.routes ?? [], path)?.reads?.[name]
  if (!read) return { error: { status: 404 } }
  let given: unknown
  try {
    given = await (read.fn as (input: unknown, ctx: ReadContext) => unknown)(input, { signal, runtimeConfig })
  } catch (error) {
    if (!isRedirect(error))
      return { error: isHamurError(error) ? error.toJSON() : { status: 500, message: String(error) } }
    given = error
  }
  if (!isRedirect(given)) return { value: given }
  const { to, location, status, external } = given
  return { redirect: { to: location ?? to, options: { status, external, ...redirectFlags(given) } } }
}
