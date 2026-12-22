import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E0251 } from "./diagnostics/config/HAMUR_E0251.ts"
import { HAMUR_E2086 } from "./diagnostics/server/HAMUR_E2086.ts"

export const MIN_BUN = "1.5.0"
export const MIN_NODE = "26.0.0"
/** The major of `MIN_NODE`, as messages name it. */
export const MIN_NODE_MAJOR = Number(MIN_NODE.split(".")[0])

function parts(version: string): number[] {
  return version.split(/[.+-]/, 3).map((part) => Number(part) || 0)
}

/** Whether `version` is `minimum` or newer, by major, minor and patch; a prerelease tag counts as its release. */
export function atLeast(version: string, minimum: string): boolean {
  const have = parts(version)
  const need = parts(minimum)
  for (let i = 0; i < 3; i++) {
    const a = have[i] ?? 0
    const b = need[i] ?? 0
    if (a !== b) return a > b
  }
  return true
}

/** The coded refusal of a Bun older than `MIN_BUN`, or `undefined` when `version` is new enough. */
export function bunRefusal(version: string): DiagnosticError | undefined {
  return atLeast(version, MIN_BUN) ? undefined : new DiagnosticError(HAMUR_E0251, { minimum: MIN_BUN, version })
}

/** The coded refusal of a Node older than `MIN_NODE`, or `undefined` when `version` is new enough. */
export function nodeRefusal(version: string): DiagnosticError | undefined {
  return atLeast(version, MIN_NODE) ? undefined : new DiagnosticError(HAMUR_E2086, { major: MIN_NODE_MAJOR, version })
}

/** Throws the refusal of an older Node as a function's module loads, so the platform's log names it. */
export function requireNode(version = globalThis.process?.versions?.node): void {
  const refusal = version === undefined ? undefined : nodeRefusal(version)
  if (refusal) throw refusal
}
