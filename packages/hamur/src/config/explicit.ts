import type { ResolvedConfig, HamurConfig } from "./types.ts"

/** The keys whose default depends on something other than the config (the preset, the CLI, a module), so a reader asks if the user set them. */
export type ExplicitKey =
  | "islands"
  | "experimental.islands"
  | "prerender.crawl"
  | "prerender.errorPages"
  | "devServer.port"
  | "server.tracing"
  | "site.env"
  | "site.indexable"

const KEYS: readonly ExplicitKey[] = [
  "islands",
  "experimental.islands",
  "prerender.crawl",
  "prerender.errorPages",
  "devServer.port",
  "server.tracing",
  "site.env",
  "site.indexable",
]

const recorded = new WeakMap<object, Set<ExplicitKey>>()

function isSet(source: HamurConfig, key: ExplicitKey): boolean {
  const [section, name] = key.split(".") as [string, string?]
  const value = (source as Record<string, unknown>)[section]
  if (name === undefined) return value !== undefined
  return typeof value === "object" && value !== null && (value as Record<string, unknown>)[name] !== undefined
}

/** Remembers which tracked keys one of `sources` (a config file, a layer or the overrides) set, for `wasSet` on `config`. */
export function recordExplicit(config: ResolvedConfig, sources: readonly (HamurConfig | undefined)[]): void {
  const defined = sources.filter((source): source is HamurConfig => source !== undefined)
  recorded.set(config, new Set(KEYS.filter((key) => defined.some((source) => isSet(source, key)))))
}

/** True when a config file, a layer or an override set `key`, `false` included; false for a config that was not loaded. */
export function wasSet(config: ResolvedConfig, key: ExplicitKey): boolean {
  return recorded.get(config)?.has(key) ?? false
}
