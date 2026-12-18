import registry from "../data/modules.json" with { type: "json" }
import { escapeHtml } from "./html.ts"

export interface RegistryEntry {
  name: string
  npm: string
  description: string
  category: string
  frameworks: string[] | "all"
  repo: string
  firstParty: boolean
}

const frameworksOf = (entry: RegistryEntry): string =>
  entry.frameworks === "all" ? "all" : entry.frameworks.join(", ")

function row(entry: RegistryEntry): string {
  const search = `${entry.name} ${entry.npm} ${entry.description}`.toLowerCase()
  const badge = entry.firstParty ? ` <span class="ds-ml-badge">first-party</span>` : ""
  return `<tr data-module data-search="${escapeHtml(search)}" data-category="${escapeHtml(entry.category)}"><td><a href="${escapeHtml(entry.repo)}" rel="noreferrer"><code>${escapeHtml(entry.npm)}</code></a>${badge}</td><td>${escapeHtml(entry.description)}</td><td>${escapeHtml(entry.category)}</td><td>${escapeHtml(frameworksOf(entry))}</td></tr>`
}

/** The sentence that names the first-party modules, for the description of `llms.txt`. */
export function firstPartySentence(entries: RegistryEntry[] = registry as RegistryEntry[]): string {
  const names = entries.filter((entry) => entry.firstParty).map((entry) => `\`${entry.npm}\``)
  const list = names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
  return `Its first-party modules are ${list}; use one before you add a package for the same job.`
}

/** The module registry as a filterable table; every value is escaped text. */
export function moduleList(entries: RegistryEntry[] = registry as RegistryEntry[]): string {
  const categories = [...new Set(entries.map((entry) => entry.category))].sort()
  const options = categories
    .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
    .join("")
  return `<div class="ds-ml" data-module-list>
<div class="ds-ml-filter"><input type="search" class="ds-ml-input" data-module-filter placeholder="Filter by name" aria-label="Filter modules by name"><select class="ds-ml-input" data-module-category aria-label="Filter modules by category"><option value="">All categories</option>${options}</select></div>
<div class="ds-table" tabindex="0"><table><thead><tr><th>Module</th><th>Description</th><th>Category</th><th>Libraries</th></tr></thead><tbody>${entries.map(row).join("")}</tbody></table></div>
<p class="ds-p" data-module-empty hidden>No module matches.</p>
</div>`
}
