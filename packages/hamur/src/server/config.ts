import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2457 } from "../shared/diagnostics/texts/server.ts"
import type { HamurRuntimeConfig } from "../app/registry.ts"
import { isPrerender } from "../shared/prerender.ts"
import { resolveSite, siteBase, siteOfConfig, type SiteConfig } from "../shared/site.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { setRuntimePreset } from "./runtime-env.ts"
import { ownRequestURL, requestTenant } from "./utils.ts"

export type ServerRuntimeConfig = HamurRuntimeConfig & Record<string, unknown>

const server: { config?: ServerRuntimeConfig; preset?: string } = {}

/** Called by the app handler: the resolved config on bun, node and dev at start, else the preset name so the error before the first request can say it. */
export function setServerRuntimeConfig(config: ServerRuntimeConfig | undefined, preset?: string): void {
  server.config = config
  server.preset = preset
  setRuntimePreset(preset)
}

/** The preset the app handler runs on, once one was made. */
export function serverPreset(): string | undefined {
  return server.preset
}

/** Freezes the config and everything nested in it, so a plugin cannot change what the server reads. */
export function freezeRuntimeConfig<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) freezeRuntimeConfig(child)
  }
  return value
}

/** The full runtime config, public and private, with every `env("NAME")` resolved at server start. Server only: the payload carries `public` alone. Without an event it is the process's config. */
export function useRuntimeConfig(event?: HamurEvent): ServerRuntimeConfig {
  if (event) return (eventInternals(event).settings.runtimeConfig ?? { public: {} }) as ServerRuntimeConfig
  if (server.config) return server.config
  throw new DiagnosticError(HAMUR_E2457, { preset: server.preset ?? "this" })
}

const NO_SITE = resolveSite(siteBase(undefined, "production"), {}, "")

/** The host `site.tenants` is matched against: the request's own, before a public origin replaces it, without a trailing dot; none for a prerender request, whose host is a placeholder. */
export function tenantRequestHost(event: HamurEvent): string | undefined {
  if (isPrerender(event.request)) return undefined
  return ownRequestURL(event).hostname.replace(/\.$/, "")
}

/** The resolved `site`, frozen, or the request's tenant (`site.tenants` or the tenant source); without an event it is the process's base site, with the same rule as `useRuntimeConfig()` before the first request. */
export function useSiteConfig(event?: HamurEvent): SiteConfig {
  const config = useRuntimeConfig(event)
  return (event && requestTenant(event, config)) ?? siteOfConfig(config) ?? NO_SITE
}
