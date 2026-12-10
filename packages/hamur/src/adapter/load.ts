import { ConfigError } from "../config/errors.ts"
import { isAbsolute } from "node:path"
import { isPlainObject } from "../shared/merge.ts"
import { ADAPTER_CONTRACT, type Adapter } from "./types.ts"

/** The adapters Hamur ships as `@hamur/adapter-<name>`, each with the name a text shows for its library; kit `addAdapter` may not take these names, except an unpublished one. */
export const ADAPTER_NAMES = {
  react: "React",
  vue: "Vue",
  preact: "Preact",
  svelte: "Svelte",
  solid: "Solid",
  html: "plain HTML",
  angular: "Angular",
  qwik: "Qwik",
} as const

export const FIRST_PARTY_ADAPTERS = Object.keys(ADAPTER_NAMES) as Array<keyof typeof ADAPTER_NAMES>

/** The first-party adapters whose package is not published yet; until it is, a module may register the name with `addAdapter`. */
export const UNPUBLISHED_ADAPTERS: readonly string[] = ["qwik"]

function canResolve(specifier: string, rootDir: string): boolean {
  try {
    Bun.resolveSync(specifier, rootDir)
    return true
  } catch {
    return false
  }
}

function peerName(specifier: string): string {
  return specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0]!
}

const shownContract = (value: unknown): string => (typeof value === "number" ? String(value) : JSON.stringify(value))

export const shownType = (value: unknown): string =>
  Array.isArray(value) ? "array" : value === null ? "null" : typeof value

/** What is wrong with an adapter's `hooks`, if anything. */
function hooksShapeProblem(hooks: unknown): string | undefined {
  if (hooks === undefined) return undefined
  if (!isPlainObject(hooks)) return `hooks must be an object of hook functions (got ${shownType(hooks)})`
  for (const [name, value] of Object.entries(hooks)) {
    if (name === "config:resolved") return `hooks "config:resolved" runs before the adapter loads; use "modules:done"`
    const valid = typeof value === "function" || (Array.isArray(value) && value.every((fn) => typeof fn === "function"))
    if (!valid)
      return `hooks ${JSON.stringify(name)} must be a function or an array of functions (got ${shownType(value)})`
  }
  return undefined
}

/** How errors name the adapter: its first-party package, else the `from` a module gave `addAdapter`. */
export const adapterLabel = (framework: string, from?: string): string => from ?? `@hamur/adapter-${framework}`

/** The package an app imports the adapter's composables and components from; none for an adapter registered by path. */
export function adapterPackage(framework: string, from?: string): string | undefined {
  if (from === undefined) return `@hamur/adapter-${framework}`
  return isAbsolute(from) ? undefined : peerName(from)
}

export interface LoadAdapterOptions {
  /** The `from` of the `addAdapter` call that registered `framework`. */
  from?: string
  /** The directory of the module that made that call; a package `from` resolves from it first, then from `rootDir`. */
  base?: string
  /** Every name modules registered, listed when `framework` resolves to none. */
  registered?: readonly string[]
}

/** The adapter of `framework`, from `@hamur/adapter-<framework>/adapter` or, when a module registered it with kit `addAdapter`, from `from`. */
export async function loadAdapter(
  rootDir: string,
  framework: string,
  { from, base, registered = [] }: LoadAdapterOptions = {},
): Promise<Adapter> {
  const specifier = from ?? `@hamur/adapter-${framework}/adapter`
  const label = adapterLabel(framework, from)
  let file: string | undefined
  for (const dir of from && base ? [base, rootDir] : [rootDir]) {
    try {
      file = Bun.resolveSync(specifier, dir)
      break
    } catch {}
  }
  if (file === undefined) {
    const others =
      (FIRST_PARTY_ADAPTERS as readonly string[]).includes(framework) || !registered.length
        ? ""
        : `, or set framework to an adapter a module registered with addAdapter: ${registered.map((name) => JSON.stringify(name)).join(", ")}`
    throw new ConfigError(
      "HAMUR_E1302",
      from
        ? `Cannot find the adapter "${specifier}" from ${base ?? rootDir}, which addAdapter registered for framework "${framework}"`
        : `Cannot find the adapter "${specifier}" from ${rootDir}. Install it with: bun add @hamur/adapter-${framework}${others}`,
    )
  }

  const mod = await import(file)
  const adapter = mod.default as Adapter | undefined
  if (adapter && typeof adapter === "object") {
    const shown = typeof adapter.name === "string" ? JSON.stringify(adapter.name) : JSON.stringify(specifier)
    if (adapter.contract === undefined)
      throw new ConfigError(
        "HAMUR_E1303",
        `${specifier} (${file}) sets no contract; this hamur supports adapter contract ${ADAPTER_CONTRACT}`,
      )
    if (adapter.contract !== ADAPTER_CONTRACT)
      throw new ConfigError(
        "HAMUR_E1303",
        `Adapter ${shown} (${file}) implements contract ${shownContract(adapter.contract)}; this hamur supports ${ADAPTER_CONTRACT}`,
      )
  }
  if (
    !adapter ||
    typeof adapter !== "object" ||
    typeof adapter.name !== "string" ||
    !Array.isArray(adapter.extensions)
  ) {
    throw new ConfigError(
      "HAMUR_E1304",
      `${specifier} (${file}) must default-export the object returned by defineAdapter()`,
    )
  }
  const hooksProblem = hooksShapeProblem(adapter.hooks)
  if (hooksProblem) throw new ConfigError("HAMUR_E1304", `${specifier} (${file}) ${hooksProblem}`)
  if (adapter.name !== framework) {
    throw new ConfigError(
      "HAMUR_E1305",
      `${specifier} declares name "${adapter.name}" but the config selects framework "${framework}"`,
    )
  }

  const missing = adapter.peers.filter(
    (peer) => !canResolve(`${peerName(peer)}/package.json`, rootDir) && !canResolve(peer, rootDir),
  )
  if (missing.length > 0) {
    throw new ConfigError(
      "HAMUR_E1306",
      `${label} needs packages that are not installed in ${rootDir}: ${missing.join(", ")}. Install them with: bun add ${missing.join(" ")}`,
    )
  }
  return adapter
}

/**
 * The adapters of `experimental.islands.libraries`, each loaded and peer-checked as the app's own; a library whose adapter is
 * not installed, one without `islandEntry`, and two that compile one extension are load errors.
 */
export async function loadIslandLibraries(rootDir: string, libraries: readonly string[]): Promise<Adapter[]> {
  const adapters: Adapter[] = []
  for (const library of libraries) {
    if (library === "angular")
      throw new ConfigError(
        "HAMUR_E1307",
        'experimental.islands.libraries lists angular: Angular islands need framework "angular"',
      )
    if (!canResolve(`@hamur/adapter-${library}/adapter`, rootDir))
      throw new ConfigError(
        "HAMUR_E1307",
        `@hamur/adapter-${library} is not installed; experimental.islands.libraries lists ${library}`,
      )
    const adapter = await loadAdapter(rootDir, library)
    if (!adapter.islandEntry)
      throw new ConfigError(
        "HAMUR_E1307",
        `experimental.islands.libraries lists ${library}, whose adapter renders no islands`,
      )
    for (const earlier of adapters) {
      const shared = earlier.extensions.find((extension) => adapter.extensions.includes(extension))
      if (shared)
        throw new ConfigError(
          "HAMUR_E1308",
          `experimental.islands.libraries lists ${earlier.name} and ${library}, which both compile ${shared}; an island file could be either`,
        )
    }
    adapters.push(adapter)
  }
  return adapters
}
