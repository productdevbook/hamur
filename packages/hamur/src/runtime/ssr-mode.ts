import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2118 } from "../shared/diagnostics/server/HAMUR_E2118.ts"
import { type LazyRoute, metaOf, pageNameOf, type PageModule, shellModules } from "../app/routes.ts"

/** How a page renders on the server; `true` < `"data-only"` < `false` in how much it leaves to the browser. */
export type SsrMode = boolean | "data-only"

/** What the function form of `meta.ssr` gets. */
export interface SsrInput {
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
}

export interface ChainSsr {
  mode: SsrMode
  /** With `mode` `"data-only"` and a chain: the index of the first page that is not rendered on the server. */
  at?: number
  /** The `hamur dev` line of each page whose `meta.ssr` was raised to a parent's. */
  warnings: string[]
}

const rank = (mode: SsrMode) => (mode === true ? 0 : mode === "data-only" ? 1 : 2)
const shown = (mode: SsrMode) => (mode === "data-only" ? '"data-only"' : String(mode))
const isMode = (value: unknown): value is SsrMode => value === true || value === false || value === "data-only"
const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

function got(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value)
  if (value === null) return "null"
  return isThenable(value) ? "a Promise" : typeof value
}

function ownMode(value: unknown, page: string, input: SsrInput): SsrMode | undefined {
  if (value === undefined) return undefined
  if (typeof value !== "function") {
    if (!isMode(value))
      throw new DiagnosticError(HAMUR_E2118, {
        page,
        rule: 'be true, false, "data-only" or a function',
        value: got(value),
      })
    return value
  }
  const result: unknown = value({ params: input.params, query: input.query })
  if (isMode(result)) return result
  if (isThenable(result)) Promise.resolve(result).catch(() => {})
  throw new DiagnosticError(HAMUR_E2118, { page, rule: 'return true, false or "data-only"', value: got(result) })
}

/** What stands for the chain's modules when `base` or a literal `meta.ssr` makes the document a shell; `undefined` when only the modules can say or another mode holds. */
export function knownShell(base: SsrMode, chain: LazyRoute[]): PageModule[] | undefined {
  const modules = shellModules(chain)
  return modules && chainSsr(base, modules, { params: {}, query: {} }).mode === false ? modules : undefined
}

/**
 * The mode of a matched chain under `base` (config `ssr`, or the route rule's): each page's `meta.ssr`, a function
 * run with this request's params and query, is raised to the strictest value of its parent pages, and the chain renders as
 * the strictest of `base` and its pages.
 */
export function chainSsr(base: SsrMode, modules: PageModule[], input: SsrInput): ChainSsr {
  const warnings: string[] = []
  let mode = base
  let at = base === "data-only" && modules.length ? 0 : undefined
  let strictest: { mode: SsrMode; page: string } | undefined
  modules.forEach((module, index) => {
    const page = pageNameOf(module) ?? "module"
    let own = ownMode(metaOf(module).ssr, page, input)
    if (own === undefined) return
    if (strictest && rank(own) < rank(strictest.mode)) {
      warnings.push(
        `meta.ssr of ${page} is ${shown(own)} under ${shown(strictest.mode)} in ${strictest.page}; it renders as ${shown(strictest.mode)}`,
      )
      own = strictest.mode
    }
    if (!strictest || rank(own) > rank(strictest.mode)) strictest = { mode: own, page }
    if (rank(own) <= rank(mode)) return
    mode = own
    if (mode === "data-only") at = index
  })
  return { mode, ...(mode === "data-only" && at !== undefined ? { at } : {}), warnings }
}
