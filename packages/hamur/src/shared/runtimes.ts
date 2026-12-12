import { DiagnosticError } from "./diagnostics/index.ts"

export const MIN_BUN = "1.4.4"
export const MIN_NODE = "24.0.0"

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
  return atLeast(version, MIN_BUN)
    ? undefined
    : new DiagnosticError("HAMUR_E0251", `Hamur needs Bun ${MIN_BUN} or newer; this is Bun ${version}. Run bun upgrade`)
}

/** The coded refusal of a Node older than `MIN_NODE`, or `undefined` when `version` is new enough. */
export function nodeRefusal(version: string): DiagnosticError | undefined {
  const major = MIN_NODE.split(".")[0]
  return atLeast(version, MIN_NODE)
    ? undefined
    : new DiagnosticError("HAMUR_E2086", `This server needs Node ${major} or newer; this is Node ${version}`)
}
