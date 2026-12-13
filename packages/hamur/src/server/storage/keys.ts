import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2228 } from "../../shared/diagnostics/server/HAMUR_E2228.ts"
import { HAMUR_E2229 } from "../../shared/diagnostics/server/HAMUR_E2229.ts"
import { HAMUR_E2235 } from "../../shared/diagnostics/server/HAMUR_E2235.ts"
import { HAMUR_E2236 } from "../../shared/diagnostics/server/HAMUR_E2236.ts"
import { HAMUR_E2238 } from "../../shared/diagnostics/server/HAMUR_E2238.ts"
import { HAMUR_E2239 } from "../../shared/diagnostics/server/HAMUR_E2239.ts"
import { HAMUR_E2237 } from "../../shared/diagnostics/server/HAMUR_E2237.ts"

const REFUSED_KEY = new Set<string>([
  HAMUR_E2235.code,
  HAMUR_E2236.code,
  HAMUR_E2237.code,
  HAMUR_E2238.code,
  HAMUR_E2239.code,
  HAMUR_E2228.code,
  HAMUR_E2229.code,
])

/** The text of the error that a refused key or prefix throws; `undefined` for any other error. */
export function refusedKeyText(error: unknown): string | undefined {
  return error instanceof DiagnosticError && REFUSED_KEY.has(error.code) ? error.text : undefined
}

/** `a/b:c` → `a:b:c`; refuses `.`, `..` and NUL in a segment, so no driver can be walked out of its base. */
export function normalizeKey(key: string, allowEmpty = false): string {
  if (typeof key !== "string") throw new DiagnosticError(HAMUR_E2235, {})
  const segments = key.split(/[:/\\]+/).filter(Boolean)
  for (const segment of segments) {
    if (segment === "." || segment === ".." || segment.includes("\0"))
      throw new DiagnosticError(HAMUR_E2236, { key: JSON.stringify(key) })
  }
  const normalized = segments.join(":")
  if (!normalized && !allowEmpty) throw new DiagnosticError(HAMUR_E2237, {})
  return normalized
}

/** True when `key` is `prefix` or below it; a prefix ending in `:` (`clear` of a view) matches only keys below it, never the key named like it. */
export function underPrefix(key: string, prefix: string): boolean {
  if (prefix.endsWith(":")) return key.startsWith(prefix)
  return prefix === "" || key === prefix || key.startsWith(`${prefix}:`)
}
