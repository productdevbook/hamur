import {
  DiagnosticError,
  addServer,
  addTemplate,
  createResolver,
  diagnostic,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import { PRIVACY_FLAGS, type ResolvedScriptsOptions } from "../options.ts"
import { checkEntryInput } from "../runtime/input-schema.ts"
import type { ProxyVendor } from "../server/proxy.ts"
import type { PrivacyFlags, ScriptProxy, ScriptRegistryEntry } from "../types.ts"

/** The presets whose output is files only; listed because the kit exposes `presetFeatures`, not a preset's `runtime`. */
export const STATIC_PRESETS = new Set([
  "static",
  "vercel-static",
  "netlify-static",
  "cloudflare-pages-static",
  "cloudflare-static",
  "zeabur-static",
  "github-pages",
  "gitlab-pages",
])

export const isServerPreset = (hamur: HamurContext): boolean => !STATIC_PRESETS.has(hamur.options.preset)

/** One `scripts.registry` entry with `proxy`. */
export interface ProxiedEntry {
  name: string
  entry: ScriptRegistryEntry & { proxy: ScriptProxy }
  privacy: Required<PrivacyFlags>
}

/** The entry's tier, then each flag `scripts.privacy` gives, then each the entry's `[input, { privacy }]` gives; a flag none gives is off. */
export function resolvePrivacy(
  tier: PrivacyFlags,
  global: PrivacyFlags,
  own: PrivacyFlags = {},
): Required<PrivacyFlags> {
  return Object.fromEntries(
    PRIVACY_FLAGS.map((flag) => [flag, own[flag] ?? global[flag] ?? tier[flag] ?? false]),
  ) as Required<PrivacyFlags>
}

/** The entries `scripts.registry` names that have `proxy`, in config order; two of them on one vendor fail. */
export function proxiedEntries(
  options: Pick<ResolvedScriptsOptions, "registry" | "privacy">,
  entries: Record<string, ScriptRegistryEntry>,
): ProxiedEntry[] {
  const found: ProxiedEntry[] = []
  const vendors = new Map<string, string>()
  for (const [name, configured] of Object.entries(options.registry)) {
    const entry = Object.hasOwn(entries, name) ? entries[name] : undefined
    if (!entry?.proxy) continue
    const { vendor, upstream } = entry.proxy
    if (!/^[a-z0-9][a-z0-9-]*$/.test(vendor))
      throw new DiagnosticError(
        "HAMUR_E6307",
        `scripts: ${name}.proxy.vendor ${JSON.stringify(vendor)} must match /^[a-z0-9][a-z0-9-]*$/`,
      )
    if (!upstream.length || !upstream.every((origin) => URL.canParse(origin) && new URL(origin).protocol === "https:"))
      throw new DiagnosticError("HAMUR_E6307", `scripts: ${name}.proxy.upstream must be a list of https URLs`)
    const other = vendors.get(vendor)
    if (other !== undefined)
      throw new DiagnosticError(
        "HAMUR_E6308",
        `scripts: ${other} and ${name} both proxy "${vendor}"; a vendor is one entry`,
      )
    vendors.set(vendor, name)
    found.push({
      name,
      entry: entry as ProxiedEntry["entry"],
      privacy: resolvePrivacy(entry.proxy.privacy, options.privacy, configured.privacy),
    })
  }
  return found
}

/** `#hamur/scripts/proxy`'s vendors: every request of a vendor goes to its first upstream. */
export const proxyVendors = (proxied: readonly ProxiedEntry[]): Record<string, ProxyVendor> =>
  Object.fromEntries(
    proxied.map(({ name, entry, privacy }) => [
      entry.proxy.vendor,
      { name, upstream: entry.proxy.upstream[0]!, privacy, params: entry.proxy.params },
    ]),
  )

/** By each proxied entry's script URL, its `rewrite` pairs (default: each upstream to the route), a target starting with `/` placed under `baseURL`. */
export function proxyRewrites(
  options: Pick<ResolvedScriptsOptions, "registry">,
  proxied: readonly ProxiedEntry[],
  baseURL: string,
): Record<string, Array<[string, string]>> {
  const base = baseURL.endsWith("/") ? baseURL : `${baseURL}/`
  const rewrites: Record<string, Array<[string, string]>> = {}
  for (const { name, entry } of proxied) {
    const { src } = entry.script(checkEntryInput(entry, options.registry[name]!.input, `scripts.registry.${name}`))
    const pairs =
      entry.proxy.rewrite ??
      entry.proxy.upstream.map((origin): [string, string] => [origin, `/_hamur/scripts/p/${entry.proxy.vendor}`])
    rewrites[src] = pairs.map(([from, to]): [string, string] => [
      from,
      to.startsWith("/") ? `${base}${to.slice(1)}` : to,
    ])
  }
  return rewrites
}

/**
 * The door is registered in `setup`, where the kit knows the module; a module has one, so on a server preset with
 * `scripts.registry` set it is `door-proxy.ts` (the route and the globals check), else `door.ts` for `scripts.globals`. Which entries are
 * proxied is known in `modules:done`, after `scripts:registry`: that fills `#hamur/scripts/proxy` (a vendor not in it is the 404) and what
 * `setupBundle` rewrites; on a static preset the build says the proxy needs a server preset. Returns what `setupBundle` rewrites.
 */
export function setupProxy(
  options: ResolvedScriptsOptions,
  hamur: HamurContext,
  entries: Record<string, ScriptRegistryEntry>,
): () => Record<string, Array<[string, string]>> {
  const resolver = createResolver(import.meta.url)
  const server = isServerPreset(hamur)
  const door = server && Object.keys(options.registry).length > 0
  let vendors: Record<string, ProxyVendor> = {}
  let rewrites: Record<string, Array<[string, string]>> = {}
  if (door)
    addTemplate({ filename: "scripts/proxy", getContents: () => `export default ${JSON.stringify({ vendors })};\n` })
  if (door || Object.keys(options.globals).length)
    addServer(resolver.resolve(door ? "../server/door-proxy.ts" : "../server/door.ts"))
  hamur.hooks.hook("modules:done", () => {
    const proxied = proxiedEntries(options, entries)
    if (!proxied.length) return
    if (!server) {
      useLogger("scripts").warn(diagnostic("HAMUR_W6312", "the collection proxy needs a server preset"))
      return
    }
    vendors = proxyVendors(proxied)
    rewrites = proxyRewrites(options, proxied, hamur.options.app.baseURL)
  })
  return () => rewrites
}
