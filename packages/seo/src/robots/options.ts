import type { RobotsConfig, RobotsGroup } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6403 } from "../diagnostics/HAMUR_E6403.ts"

export interface ResolvedRobots {
  groups: RobotsGroup[]
  blockAiBots: boolean
  fromRules: boolean
}

export const DEFAULT_GROUPS: RobotsGroup[] = [{ userAgent: "*", allow: ["/"] }]

const KEYS = ["groups", "blockAiBots", "fromRules"]
const GROUP_KEYS = ["userAgent", "allow", "disallow", "crawlDelay"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6403, { text: message })
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function checkLine(path: string, value: string): void {
  if (/[\r\n]/.test(value)) fail(`${path} cannot contain a line break`)
}

function checkPaths(path: string, value: unknown): void {
  if (!Array.isArray(value)) fail(`${path} must be an array of paths (got ${show(value)})`)
  value.forEach((entry, index) => {
    const at = `${path}[${index}]`
    if (typeof entry !== "string") fail(`${at} must be a string (got ${show(entry)})`)
    checkLine(at, entry)
    if (!entry.startsWith("/") && !entry.startsWith("*"))
      fail(`${at} ${show(entry)} must be a path starting with "/" or "*"`)
  })
}

function checkGroup(group: unknown, index: number): void {
  const path = `seo.robots.groups[${index}]`
  if (!isObject(group)) fail(`${path} must be an object (got ${show(group)})`)
  for (const key of Object.keys(group)) if (!GROUP_KEYS.includes(key)) fail(`${path}.${key} is not an option`)
  const agent = group.userAgent
  const agents = Array.isArray(agent) ? agent : [agent]
  if (!agents.length || agents.some((name) => typeof name !== "string" || name === ""))
    fail(`${path}.userAgent must be a non-empty string or an array of them (got ${show(agent)})`)
  for (const name of agents as string[]) checkLine(`${path}.userAgent`, name)
  if (group.allow !== undefined) checkPaths(`${path}.allow`, group.allow)
  if (group.disallow !== undefined) checkPaths(`${path}.disallow`, group.disallow)
  const delay = group.crawlDelay
  if (delay !== undefined && (typeof delay !== "number" || !Number.isFinite(delay) || delay <= 0))
    fail(`${path}.crawlDelay must be a positive number (got ${show(delay)})`)
}

/** `seo.robots` with its defaults, `undefined` when it is `false`; the first wrong value throws. */
export function resolveRobots(input: unknown): ResolvedRobots | undefined {
  if (input === undefined || input === true) return { groups: DEFAULT_GROUPS, blockAiBots: false, fromRules: true }
  if (input === false) return undefined
  if (!isObject(input)) fail(`seo.robots must be a boolean or an object (got ${show(input)})`)
  for (const key of Object.keys(input)) if (!KEYS.includes(key)) fail(`seo.robots.${key} is not an option`)
  for (const key of ["blockAiBots", "fromRules"] as const) {
    if (input[key] !== undefined && typeof input[key] !== "boolean")
      fail(`seo.robots.${key} must be a boolean (got ${show(input[key])})`)
  }
  const { groups } = input as RobotsConfig
  if (groups !== undefined) {
    if (!Array.isArray(groups)) fail(`seo.robots.groups must be an array of groups (got ${show(groups)})`)
    groups.forEach(checkGroup)
  }
  return {
    groups: groups?.length ? groups : DEFAULT_GROUPS,
    blockAiBots: input.blockAiBots === true,
    fromRules: input.fromRules !== false,
  }
}
