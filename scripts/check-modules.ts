import { readFileSync } from "node:fs"
import { join } from "node:path"
import { FIRST_PARTY_MODULES } from "../packages/hamur/src/cli/modules.ts"
import type { FirstPartyModule } from "../packages/hamur/src/cli/modules.ts"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

export const REGISTRY = "apps/web/data/modules.json"
export const missingRoots = (root: string): string[] => rootProblems("check-modules.ts", root, [REGISTRY])

const LIST = "packages/hamur/src/cli/modules.ts"
const FRAMEWORKS = ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"]
// "all" is the six adapters the modules ship entries for until the `./angular` and `./qwik` entries land
const ALL_FRAMEWORKS = FRAMEWORKS.filter((id) => id !== "angular" && id !== "qwik")

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== ""
const names = (frameworks: readonly string[]) => [...frameworks].sort().join(", ")

function lineOfName(text: string, name: string): number {
  const index = text.indexOf(`"name": ${JSON.stringify(name)}`)
  return index === -1 ? 1 : text.slice(0, index).split("\n").length
}

/** The module registry against its own rules and against the first-party module list. */
export function checkModules(root: string, firstParty: readonly FirstPartyModule[] = FIRST_PARTY_MODULES): Violation[] {
  const text = readFileSync(join(root, REGISTRY), "utf8")
  const violations: Violation[] = []
  const fail = (line: number, detail: string) => violations.push({ file: REGISTRY, line, detail })
  let entries: unknown
  try {
    entries = JSON.parse(text)
  } catch (error) {
    fail(1, `modules.json is not valid JSON: ${(error as Error).message}`)
    return violations
  }
  if (!Array.isArray(entries)) {
    fail(1, "modules.json must be an array of entries")
    return violations
  }
  const seen = new Set<string>()
  const registered = new Map<string, string[]>()
  entries.forEach((entry: unknown, at) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry))
      return fail(1, `modules.json entry #${at + 1} is not an object`)
    const item = entry as Record<string, unknown>
    if (!isText(item.name)) return fail(1, `modules.json entry #${at + 1} has no name`)
    const name = item.name
    const line = lineOfName(text, name)
    const label = `modules.json entry "${name}"`
    if (seen.has(name)) fail(line, `${label} is listed twice`)
    seen.add(name)
    if (!isText(item.npm)) fail(line, `${label} has no npm name`)
    for (const key of ["description", "category", "repo"]) if (!isText(item[key])) fail(line, `${label} has no ${key}`)
    if (typeof item.firstParty !== "boolean") fail(line, `${label} must set firstParty to true or false`)
    let frameworks: string[] | undefined
    if (item.frameworks === "all") frameworks = ALL_FRAMEWORKS
    else if (
      Array.isArray(item.frameworks) &&
      item.frameworks.length > 0 &&
      item.frameworks.every((id) => typeof id === "string")
    ) {
      frameworks = item.frameworks as string[]
      for (const id of frameworks)
        if (!FRAMEWORKS.includes(id)) fail(line, `${label} has unknown framework "${id}"; use ${FRAMEWORKS.join(", ")}`)
    } else fail(line, `${label} must set frameworks to "all" or a list of framework ids`)
    if (item.firstParty === true && isText(item.npm)) {
      if (!item.npm.startsWith("@hamur/"))
        fail(line, `${label} is first-party but its npm name "${item.npm}" is not in @hamur/`)
      else if (frameworks) registered.set(item.npm, frameworks)
      const listed = firstParty.find((module) => module.package === item.npm)
      if (listed && frameworks && names(frameworks) !== names(listed.libraries)) {
        fail(line, `${label} lists frameworks ${names(frameworks)}; ${LIST} lists ${names(listed.libraries)}`)
      }
    }
  })
  for (const module of firstParty) {
    if (!registered.has(module.package))
      fail(1, `modules.json lacks the first-party module "${module.package}" of ${LIST}`)
  }
  return violations
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const violations = checkModules(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
