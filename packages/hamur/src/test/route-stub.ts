import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { resolve } from "node:path"
import type { LoadContext } from "../app/client-loader.ts"
import { createRouteTable, type LazyRoute, type PageModule } from "../app/routes.ts"
import { testRoot } from "./render-store.ts"

export interface RouteStubRecord {
  /** The route's full path: `"/"`, `"/posts/:id"`. */
  path: string
  /** A module path relative to `rootDir` or a component value. */
  component: unknown
  load?: (ctx: LoadContext) => unknown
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

function lazyRoutes(
  records: readonly RouteStubRecord[],
  component: (record: RouteStubRecord) => () => Promise<PageModule>,
  file: string | undefined,
): LazyRoute[] {
  return records.map((record) => ({
    name: `${NAME}${record.path}`,
    path: record.path,
    ...(file === undefined ? {} : { file }),
    component: component(record),
    ...(record.load ? { loader: async () => ({ load: record.load as never }) } : {}),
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
      return { default: value, meta: META }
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

/** The source of the stub's route array for the browser bundle: each module path imported once, and the records as `LazyRoute`s that fetch their data from the server (`hasLoader`). */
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
    `[${records.map((record) => `{ name: ${q(`${NAME}${record.path}`)}, path: ${q(record.path)}, component: async () => ({ default: ${nameOf(record.component as string)}, meta: ${q(META)} }), ${record.load ? "hasLoader: true, " : ""}children: ${write(record.children ?? [])} }`).join(", ")}]`
  return { routes: write(stub.routes), imports }
}

export function stubComponents(records: readonly RouteStubRecord[]): string[] {
  return records.flatMap((record) => [record.component as string, ...stubComponents(record.children ?? [])])
}
