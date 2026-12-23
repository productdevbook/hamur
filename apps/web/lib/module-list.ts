import registry from "../data/modules.json" with { type: "json" }
import type { ModulePage } from "./article.ts"
import { MODULE_FACTS } from "./module-facts.ts"
import type { Setup } from "./module-setup.ts"

export interface RegistryEntry {
  name: string
  npm: string
  description: string
  category: string
  frameworks: string[] | "all"
  repo: string
  firstParty: boolean
}

export const MODULES = registry as RegistryEntry[]

/** The first-party modules, A to Z. */
export const MODULE_NAMES = Object.keys(MODULE_FACTS)

/** A module as its command and its config need it. */
export const setupOf = ({
  name,
  kind,
  options,
  libraries,
}: Pick<ModulePage, "name" | "kind" | "options" | "libraries">): Setup => ({
  name,
  kind,
  options,
  needs: Object.keys(MODULE_FACTS[name]?.needs ?? {}),
  ...(libraries.includes("react") ? {} : { only: libraries[0]! }),
})

/** The sentence that names the first-party modules, for the description of `llms.txt`. */
export function firstPartySentence(entries: RegistryEntry[] = MODULES): string {
  const names = entries.filter((entry) => entry.firstParty).map((entry) => `\`${entry.npm}\``)
  const list = names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
  return `Its first-party modules are ${list}; use one before you add a package for the same job.`
}
