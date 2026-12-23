import { createError, useSiteConfig, type HamurEvent } from 'hamur/server'
import { loadAllComponents, loadContent, type ComponentData, type IndexRow } from '../app/lib/data'
import type { MdFile } from '../app/lib/md'
import { loadPage, redirectOf, type PageData } from '../app/lib/model'
import { pageOf, pages, type DocPage } from '../app/lib/pages'
import { hasWebExample } from '../app/lib/web'
import { components, type ComponentInfo } from '../../ui-showcase/src/site'
import { schema, isIssue, text } from './mcp-schema.ts'

/** The libraries a component has an example and an API in: the five frameworks and the custom elements. */
export const LIBRARIES = ['react', 'vue', 'svelte', 'solid', 'angular', 'web'] as const
export type McpLibrary = (typeof LIBRARIES)[number]

export const DEFAULT_LIMIT = 8
export const MAX_LIMIT = 20

export const originOf = (event: HamurEvent): string => useSiteConfig(event).url ?? event.url.origin

/** A component's page on the site, in a library. */
export const pageUrl = (event: HamurEvent, id: string, library: McpLibrary, hash = ''): string =>
  `${originOf(event)}/docs/${id}?framework=${library}${hash}`

// The browser's page list omits the extended description and fallback part names.
type SearchPage = DocPage & Pick<ComponentInfo, 'more' | 'parts'>
const showcase = new Map(components.map((component) => [component.id, component]))

function searchPage(page: DocPage): SearchPage {
  const info = showcase.get(page.id)
  return { ...page, more: info?.more ?? '', parts: info?.parts ?? [] }
}

export interface Entry {
  page: SearchPage
  row: IndexRow
  data: ComponentData | null
  content: MdFile | null
}

/** Every component page with its data and its content file. */
export async function entries(): Promise<Entry[]> {
  const all = await loadAllComponents()
  const byId = new Map(all.map((item) => [item.row.id, item]))
  return Promise.all(
    pages.flatMap((page) => {
      const item = byId.get(page.id)
      return item ? [loadContent(page.id).then((content) => ({ page: searchPage(page), row: item.row, data: item.data, content }))] : []
    }),
  )
}

/** The id of a component from a name, an id or a page path: `Alert Dialog`, `alert-dialog`, `/docs/alert-dialog`. */
export const idOf = (given: string): string =>
  given
    .trim()
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/[?#].*$/, '')
    .replace(/^\/?docs\//, '')
    .replace(/\/+$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase()

/** The page of a component, or of the component an example of another page (`filterable-menu`) is on. */
export async function findPage(given: string): Promise<{ id: string; page: SearchPage; data: PageData; example?: string }> {
  const id = idOf(given)
  const host = pageOf(id) ? null : await redirectOf(id)
  const pageId = host ?? id
  const page = pageOf(pageId)
  const data = page ? await loadPage(pageId) : null
  if (!page || !data)
    throw createError({ status: 404, message: `No component "${id}"; call search_components to find its id` })
  return { id: pageId, page: searchPage(page), data, ...(host ? { example: id } : {}) }
}

/** The libraries a page has an example in: React, which the others are ported from, the ported ones and web. */
export const librariesOf = (page: DocPage, row: IndexRow): McpLibrary[] => [
  ...LIBRARIES.filter((library) => library === 'react' || (row.ported as string[]).includes(library)),
  ...(hasWebExample(page.file) ? (['web'] as const) : []),
]

const libraryProperty = {
  type: 'string',
  enum: [...LIBRARIES],
  description: 'react, vue, svelte, solid, angular or web (the custom elements); default react',
}

const searchProperties = (what: string) => ({
  query: { type: 'string', minLength: 1, description: what },
  limit: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, description: `The most results; default ${DEFAULT_LIMIT}` },
})

/** `{ query, limit }`. */
export const searchInput = (what: string) =>
  schema<{ query: string; limit: number }>(searchProperties(what), ['query'], (given) => {
    const query = text(given, 'query')
    if (isIssue(query)) return { issues: [query] }
    const { limit = DEFAULT_LIMIT } = given
    if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT)
      return { issues: [{ message: `Expected an integer from 1 to ${MAX_LIMIT}`, path: ['limit'] }] }
    return { value: { query, limit } }
  })

/** The library of `given`, react when it is left out. */
export function readLibrary(given: Record<string, unknown>): McpLibrary | { message: string; path: PropertyKey[] } {
  const { library = 'react' } = given
  return typeof library === 'string' && (LIBRARIES as readonly string[]).includes(library)
    ? (library as McpLibrary)
    : { message: `Expected one of ${LIBRARIES.join(', ')}`, path: ['library'] }
}

/** `{ <key>, library }`: a text and an optional library. */
export const withLibrary = (key: string, what: string, required = true) =>
  schema<{ name: string; library: McpLibrary }>(
    { [key]: { type: 'string', minLength: 1, description: what }, library: libraryProperty },
    required ? [key] : [],
    (given) => {
      const issues = []
      const name = required || given[key] !== undefined ? text(given, key) : ''
      if (isIssue(name)) issues.push(name)
      const library = readLibrary(given)
      if (isIssue(library)) issues.push(library)
      return issues.length ? { issues } : { value: { name: name as string, library: library as McpLibrary } }
    },
  )

/** How many of `words` a text holds. */
export const matches = (words: string[], value: string): number => {
  const haystack = value.toLowerCase()
  return words.filter((word) => haystack.includes(word)).length
}

export const wordsOf = (query: string): string[] => [...new Set(query.toLowerCase().split(/[^a-z0-9@.-]+/).filter(Boolean))]
