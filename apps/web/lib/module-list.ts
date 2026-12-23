import registry from "../data/modules.json" with { type: "json" }
import { count, escapeHtml } from "./html.ts"
import { link } from "./nav.ts"
import { moduleObject } from "./objects.ts"
import { choices } from "./page.ts"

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

const librariesOf = ({ frameworks }: RegistryEntry): string =>
  frameworks === "all"
    ? "all libraries"
    : frameworks.length > 2
      ? `${frameworks.length} libraries`
      : frameworks.join(", ")

const NEEDS: Record<string, string[]> = { cms: ["content", "db", "auth", "blob"] }

/** Adds the module after those it works on, which the CLI does not add by itself. */
export const addCommand = (name: string): string => `hamur module add ${[...(NEEDS[name] ?? []), name].join(" ")}`

/** `page` is the module's own page in the docs; a module without one links to its source. */
function card(entry: RegistryEntry, page: string | undefined): string {
  const body = `${moduleObject(entry.name)}<b>${escapeHtml(entry.npm)}</b><span>${escapeHtml(entry.description)}</span>`
  const facts = [entry.category, librariesOf(entry), ...(entry.firstParty ? ["first-party"] : [])]
  return `<li data-kind="${escapeHtml(entry.category)}" data-text="${escapeHtml(`${entry.name} ${entry.npm} ${entry.description}`.toLowerCase())}">${page ? link(page, body) : `<a href="${escapeHtml(entry.repo)}" rel="noreferrer">${body}</a>`}<p>${facts.map((fact) => `<span>${escapeHtml(fact)}</span>`).join("")}</p><button type="button" data-copy-text="${escapeHtml(addCommand(entry.name))}" aria-label="Copy the command that adds ${escapeHtml(entry.name)}">Copy add command</button></li>`
}

/** The sentence that names the first-party modules, for the description of `llms.txt`. */
export function firstPartySentence(entries: RegistryEntry[] = MODULES): string {
  const names = entries.filter((entry) => entry.firstParty).map((entry) => `\`${entry.npm}\``)
  const list = names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
  return `Its first-party modules are ${list}; use one before you add a package for the same job.`
}

/** The module registry as cards that `list-filter.ts` filters; every value is escaped text. */
export function moduleList(pages: Record<string, string> = {}, entries: RegistryEntry[] = MODULES): string {
  const categories = [...new Set(entries.map((entry) => entry.category))].sort()
  return `<div class="board" data-list="module">${choices("category", "Category", [
    { value: "", label: "All", count: entries.length },
    ...categories.map((category) => ({
      value: category,
      label: category,
      count: entries.filter((entry) => entry.category === category).length,
    })),
  ])}<p class="count" data-count aria-live="polite">${count(entries.length, "module")}</p><ul class="cards">${entries.map((entry) => card(entry, pages[entry.name])).join("")}</ul><p class="none" data-none hidden>No module matches.</p></div>`
}
