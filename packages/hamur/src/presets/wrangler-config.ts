import { readFileSync } from "node:fs"
import { basename } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { wranglerConfigPath } from "../dev/bindings.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { isRecord } from "./output.ts"

/** The app's `wrangler.json`, `wrangler.jsonc` or `wrangler.toml`, `{}` when it has none. */
export function appWranglerConfig(rootDir: string): Record<string, unknown> {
  const file = wranglerConfigPath(rootDir)
  if (!file) return {}
  const name = basename(file)
  let value: unknown
  try {
    const text = readFileSync(file, "utf8")
    value = name.endsWith(".toml") ? Bun.TOML.parse(text) : Bun.JSONC.parse(text)
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1180",
      diagnostic("HAMUR_E1180", { name, reason: error instanceof Error ? error.message : String(error) }),
    )
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new DiagnosticError(
      "HAMUR_E1181",
      diagnostic("HAMUR_E1181", { name, kind: name.endsWith(".toml") ? "table" : "JSON object" }),
    )
  return value as Record<string, unknown>
}

export function selectEnvironment(own: Record<string, unknown>, name: string | undefined): Record<string, unknown> {
  if (name === undefined) return own
  const { env, ...top } = own
  const envs = typeof env === "object" && env !== null && !Array.isArray(env) ? (env as Record<string, unknown>) : {}
  const chosen = envs[name]
  if (!Object.hasOwn(envs, name) || typeof chosen !== "object" || chosen === null || Array.isArray(chosen)) {
    throw new DiagnosticError(
      "HAMUR_E1182",
      diagnostic("HAMUR_E1182", { name: JSON.stringify(name), envs: Object.keys(envs).sort().join(", ") || "none" }),
    )
  }
  return { ...top, ...(chosen as Record<string, unknown>) }
}

/** True when the app's wrangler config (the `cloudflare.env` environment) has a `kv_namespaces` entry with `binding`. */
export function declaresKvNamespace(hamur: HamurContext, binding: string): boolean {
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  return (
    Array.isArray(own.kv_namespaces) && own.kv_namespaces.some((entry) => isRecord(entry) && entry.binding === binding)
  )
}
