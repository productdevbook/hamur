import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2200 } from "../../shared/diagnostics/server/HAMUR_E2200.ts"
import { HAMUR_E2201 } from "../../shared/diagnostics/server/HAMUR_E2201.ts"
import { HAMUR_E2207 } from "../../shared/diagnostics/server/HAMUR_E2207.ts"
import { HAMUR_E2208 } from "../../shared/diagnostics/server/HAMUR_E2208.ts"
import { HAMUR_E2210 } from "../../shared/diagnostics/server/HAMUR_E2210.ts"
import { HAMUR_E2211 } from "../../shared/diagnostics/server/HAMUR_E2211.ts"
import { HAMUR_E2209 } from "../../shared/diagnostics/server/HAMUR_E2209.ts"

const REFUSED_KEY = new Set<string>([
  HAMUR_E2207.code,
  HAMUR_E2208.code,
  HAMUR_E2209.code,
  HAMUR_E2210.code,
  HAMUR_E2211.code,
  HAMUR_E2200.code,
  HAMUR_E2201.code,
])

/** The text of the error that a refused key or prefix throws; `undefined` for any other error. */
export function refusedKeyText(error: unknown): string | undefined {
  return error instanceof DiagnosticError && REFUSED_KEY.has(error.code) ? error.text : undefined
}

/** `a/b:c` → `a:b:c`; refuses `.`, `..` and NUL in a segment, so no driver can be walked out of its base. */
export function normalizeKey(key: string, allowEmpty = false): string {
  if (typeof key !== "string") throw new DiagnosticError(HAMUR_E2207, {})
  const segments = key.split(/[:/\\]+/).filter(Boolean)
  for (const segment of segments) {
    if (segment === "." || segment === ".." || segment.includes("\0"))
      throw new DiagnosticError(HAMUR_E2208, { key: JSON.stringify(key) })
  }
  const normalized = segments.join(":")
  if (!normalized && !allowEmpty) throw new DiagnosticError(HAMUR_E2209, {})
  return normalized
}

/** True when `key` is `prefix` or below it; a prefix ending in `:` (`clear` of a view) matches only keys below it, never the key named like it. */
export function underPrefix(key: string, prefix: string): boolean {
  if (prefix.endsWith(":")) return key.startsWith(prefix)
  return prefix === "" || key === prefix || key.startsWith(`${prefix}:`)
}
