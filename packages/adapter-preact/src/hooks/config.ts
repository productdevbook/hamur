import { runtimeConfigOf, siteConfigOf } from "hamur/adapter"
import type { ClientRuntimeConfig, SiteConfig } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

export function useRuntimeConfig(): ClientRuntimeConfig {
  return runtimeConfigOf(useHeldApp())
}

export function useSiteConfig(): SiteConfig {
  return siteConfigOf(useHeldApp())
}
