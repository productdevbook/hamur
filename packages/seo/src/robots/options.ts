import type { RobotsConfig, RobotsGroup } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6403 } from "../diagnostics/HAMUR_E6403.ts"
import { HAMUR_E6425 } from "../diagnostics/HAMUR_E6425.ts"
import { HAMUR_E6426 } from "../diagnostics/HAMUR_E6426.ts"
import { HAMUR_E6427 } from "../diagnostics/HAMUR_E6427.ts"

export interface ResolvedRobots {
  groups: RobotsGroup[]
  blockAiBots: boolean
  fromRules: boolean
}

export const DEFAULT_GROUPS: RobotsGroup[] = [{ userAgent: "*", allow: ["/"] }]

const KEYS = ["groups", "blockAiBots", "fromRules"]
const GROUP_KEYS = ["userAgent", "allow", "disallow", "crawlDelay"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function checkLine(path: string, value: string): void {
  if (/[\r\n]/.test(value)) throw new DiagnosticError(HAMUR_E6426, { path })
}

function checkPaths(path: string, value: unknown): void {
  if (!Array.isArray(value))
    throw new DiagnosticError(HAMUR_E6403, { subject: path, expected: "an array of paths", shown: show(value) })
  value.forEach((entry, index) => {
    const at = `${path}[${index}]`
    if (typeof entry !== "string")
      throw new DiagnosticError(HAMUR_E6403, { subject: at, expected: "a string", shown: show(entry) })
    checkLine(at, entry)
    if (!entry.startsWith("/") && !entry.startsWith("*"))
      throw new DiagnosticError(HAMUR_E6427, {
        subject: at,
        value: show(entry),
        expected: 'a path starting with "/" or "*"',
      })
  })
}

function checkGroup(group: unknown, index: number): void {
  const path = `seo.robots.groups[${index}]`
  if (!isObject(group))
    throw new DiagnosticError(HAMUR_E6403, { subject: path, expected: "an object", shown: show(group) })
  for (const key of Object.keys(group))
    if (!GROUP_KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6425, { subject: `${path}.${key}` })
  const agent = group.userAgent
  const agents = Array.isArray(agent) ? agent : [agent]
  if (!agents.length || agents.some((name) => typeof name !== "string" || name === ""))
    throw new DiagnosticError(HAMUR_E6403, {
      subject: `${path}.userAgent`,
      expected: "a non-empty string or an array of them",
      shown: show(agent),
    })
  for (const name of agents as string[]) checkLine(`${path}.userAgent`, name)
  if (group.allow !== undefined) checkPaths(`${path}.allow`, group.allow)
  if (group.disallow !== undefined) checkPaths(`${path}.disallow`, group.disallow)
  const delay = group.crawlDelay
  if (delay !== undefined && (typeof delay !== "number" || !Number.isFinite(delay) || delay <= 0))
    throw new DiagnosticError(HAMUR_E6403, {
      subject: `${path}.crawlDelay`,
      expected: "a positive number",
      shown: show(delay),
    })
}

/** `seo.robots` with its defaults, `undefined` when it is `false`; the first wrong value throws. */
export function resolveRobots(input: unknown): ResolvedRobots | undefined {
  if (input === undefined || input === true) return { groups: DEFAULT_GROUPS, blockAiBots: false, fromRules: true }
  if (input === false) return undefined
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6403, {
      subject: "seo.robots",
      expected: "a boolean or an object",
      shown: show(input),
    })
  for (const key of Object.keys(input))
    if (!KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6425, { subject: `seo.robots.${key}` })
  for (const key of ["blockAiBots", "fromRules"] as const) {
    if (input[key] !== undefined && typeof input[key] !== "boolean")
      throw new DiagnosticError(HAMUR_E6403, {
        subject: `seo.robots.${key}`,
        expected: "a boolean",
        shown: show(input[key]),
      })
  }
  const { groups } = input as RobotsConfig
  if (groups !== undefined) {
    if (!Array.isArray(groups))
      throw new DiagnosticError(HAMUR_E6403, {
        subject: "seo.robots.groups",
        expected: "an array of groups",
        shown: show(groups),
      })
    groups.forEach(checkGroup)
  }
  return {
    groups: groups?.length ? groups : DEFAULT_GROUPS,
    blockAiBots: input.blockAiBots === true,
    fromRules: input.fromRules !== false,
  }
}
