import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2359 } from "./diagnostics/server/HAMUR_E2359.ts"
import { HAMUR_E2360 } from "./diagnostics/server/HAMUR_E2360.ts"
import { HAMUR_E2361 } from "./diagnostics/server/HAMUR_E2361.ts"
import { HAMUR_E2362 } from "./diagnostics/server/HAMUR_E2362.ts"
import { HAMUR_E2363 } from "./diagnostics/server/HAMUR_E2363.ts"
import { HAMUR_E2364 } from "./diagnostics/server/HAMUR_E2364.ts"

export type OpenAPIUIProvider = "scalar" | "swagger"

/** The resolved form of `server.openapi.ui`. */
export interface OpenAPIUIOptions {
  provider: OpenAPIUIProvider
  path: string
}

export interface OpenAPIConfig {
  path?: string
  /** Serve an API reference page at `path` (default `/_hamur/api-docs`) pointed at the document; default `false`. */
  ui?: false | OpenAPIUIProvider | { provider: OpenAPIUIProvider; path?: string }
  /** The build writes the document as `_hamur/openapi.json` in `public/`, served below `baseURL`; default `false`. */
  prerender?: boolean
  info?: { title: string; version: string; summary?: string; description?: string; [key: string]: unknown }
  servers?: Array<{ url: string; description?: string; [key: string]: unknown }>
  [key: string]: unknown
}

const DEFAULT_PATH = "/_hamur/openapi.json"
const DEFAULT_UI_PATH = "/_hamur/api-docs"
const RESERVED_KEYS = ["openapi", "paths", "jsonSchemaDialect"]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const checkPath = (key: string, path: unknown) => {
  if (typeof path !== "string" || !path.startsWith("/") || /[?#]/.test(path)) {
    throw new DiagnosticError(HAMUR_E2359, { key, path: JSON.stringify(path) })
  }
}

function resolveUI(config: OpenAPIConfig, path: string): false | OpenAPIUIOptions {
  const { ui = false } = config
  if (ui === false) return false
  const given = typeof ui === "string" ? { provider: ui } : ui
  const provider = isObject(given) ? given.provider : undefined
  if ((typeof ui !== "string" && !isObject(ui)) || (provider !== "scalar" && provider !== "swagger")) {
    throw new DiagnosticError(HAMUR_E2360, { ui: JSON.stringify(ui) })
  }
  const uiPath = (given as { path?: unknown }).path ?? DEFAULT_UI_PATH
  checkPath("ui.path", uiPath)
  if (uiPath === path) throw new DiagnosticError(HAMUR_E2361, {})
  return { provider, path: uiPath as string }
}

/** Checks `server.openapi` and resolves the path of the document and of its reference page. */
export function openAPIPaths(config: OpenAPIConfig): { path: string; ui: false | OpenAPIUIOptions } {
  if (!isObject(config)) throw new DiagnosticError(HAMUR_E2362, {})
  for (const key of RESERVED_KEYS) {
    if (Object.hasOwn(config, key)) throw new DiagnosticError(HAMUR_E2363, { key })
  }
  const path = config.path ?? DEFAULT_PATH
  checkPath("path", path)
  if (config.prerender !== undefined && typeof config.prerender !== "boolean") {
    throw new DiagnosticError(HAMUR_E2364, { value: JSON.stringify(config.prerender) })
  }
  return { path, ui: resolveUI(config, path) }
}
