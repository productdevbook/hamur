import { createError, defineHandler } from 'hamur/server'
import { describe, elementOf, partTitle, propName, SHARED_PROPS, type ComponentData } from '../app/lib/data'
import { NAMED_SCOPE } from '../app/lib/live'
import { ownProps } from '../app/lib/sections'
import { shownSource } from '../app/lib/source'
import { fileOf, frameworkById } from '../../ui-showcase/src/site'
import { entries, findPage, librariesOf, matches, pageUrl, searchInput, withLibrary, wordsOf, type McpLibrary } from './mcp-site.ts'

const packageOf = (library: McpLibrary): string => `${NAMED_SCOPE}/ui-${library}`

/** What `import` brings a component in with: its namespace, or its functions when it has no parts. */
function importOf(library: McpLibrary, id: string, data: ComponentData | null, label: string): string {
  const from = `${packageOf(library)}/${id}`
  if (library === 'web') return `import '${from}'`
  const names = data && !data.parts.length ? data.otherExports.map((f) => f.name) : [data?.component ?? label.replace(/\s+/g, '')]
  return `import { ${names.join(', ')} } from '${from}'`
}

export const searchComponents = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Search the components',
    description:
      'Finds components by name, group, description or part, best first: each with its id, its parts, the libraries it has an example in and its page',
  },
  input: searchInput('A component, a part or what it is for, such as "dialog", "Trigger" or "date input"'),
  async handler({ query, limit }, { event }) {
    const words = wordsOf(query)
    const exact = query.trim().toLowerCase()
    return (await entries())
      .map(({ page, row, data }) => {
        const label = page.label.toLowerCase()
        const parts = data?.parts.map((p) => p.name) ?? page.parts
        const score =
          (label === exact || page.id === exact ? 4 : 0) +
          2 * matches(words, `${label} ${page.id}`) +
          matches(words, `${page.group} ${page.blurb} ${page.more}`) +
          matches(words, parts.join(' '))
        return { page, row, data, parts, score }
      })
      .filter((hit) => hit.score > 0)
      .toSorted((a, b) => b.score - a.score || a.page.label.localeCompare(b.page.label, 'en'))
      .slice(0, limit)
      .map(({ page, row, data, parts }) => ({
        id: page.id,
        name: data?.component ?? page.label.replace(/\s+/g, ''),
        title: page.label,
        group: page.group,
        description: `${page.blurb} ${page.more}`.trim(),
        parts,
        libraries: librariesOf(page, row),
        path: `/docs/${page.id}`,
        url: pageUrl(event, page.id, 'react'),
      }))
  },
})

export const getComponent = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Get a component',
    description:
      "Returns a component's API in one library, as its page's API reference lists it: each part with the element it renders, its props and events under the library's names, its data attributes and CSS variables",
  },
  input: withLibrary('component', 'The component id or name, such as "dialog" or "Alert Dialog"'),
  async handler({ name, library }, { event }) {
    const { id, page, data: pageData } = await findPage(name)
    const data = pageData.data
    if (!data) throw createError({ status: 404, message: `${page.label} has no API reference yet` })
    const field = (prop: ComponentData['parts'][number]['props'][number]) => ({
      name: propName(prop, library),
      type: prop.type,
      ...(prop.default !== null ? { default: prop.default } : {}),
      ...(prop.required ? { required: true } : {}),
      description: prop.description,
    })
    return {
      id,
      name: data.component,
      title: page.label,
      description: `${page.blurb} ${page.more}`.trim(),
      library,
      import: importOf(library, id, data, page.label),
      url: pageUrl(event, id, library, '#api'),
      parts: data.parts.map((part) => {
        const own = ownProps(part, library)
        return {
          name: partTitle(data.component, part.name, library, part.element),
          part: part.name,
          description: describe(part),
          renders: elementOf(part),
          props: own.filter((prop) => prop.kind === 'prop').map(field),
          events: own.filter((prop) => prop.kind === 'event').map(field),
          dataAttributes: part.dataAttributes,
          cssVariables: part.cssVariables,
          ...(part.frameworkOnly[library]?.length ? { only: part.frameworkOnly[library] } : {}),
        }
      }),
      ...(data.parts.length ? { sharedProps: SHARED_PROPS.filter((prop) => data.parts.some((part) => part.props.some((p) => p.name === prop))) } : {}),
      ...(data.otherExports.length ? { functions: data.otherExports } : {}),
    }
  },
})

export const getExample = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Get an example',
    description:
      "Returns the source of a component's example in one library, as its page shows it; an example that lives on another component's page (such as filterable-menu) is found by its own id",
  },
  input: withLibrary('component', 'The component or example id, such as "dialog"'),
  async handler({ name, library }, { event }) {
    const { id, page, data, example } = await findPage(name)
    const extra = example ? data.extras.find((entry) => entry.id === example) : undefined
    const raw = (extra ? extra.source[library] : data.source[library]) ?? ''
    const label = extra?.label ?? page.label
    if (!raw) throw createError({ status: 404, message: `${label} has no ${library} example` })
    const info = library === 'web' ? { ext: 'html', lang: 'html' } : frameworkById(library)!
    return {
      id: example ?? id,
      library,
      file: `${extra?.file ?? page.file ?? fileOf(page)}.${info.ext}`,
      language: info.lang,
      code: library === 'web' ? raw : shownSource(raw, library, data.data?.component ?? '', {}).code,
      url: pageUrl(event, id, library, extra ? `#ex-${extra.id}` : ''),
    }
  },
})

export const getInstall = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Get the install command',
    description:
      "Returns the command that installs a library's hamur UI package and, for a component, the import that brings it in",
  },
  input: withLibrary('component', 'A component id or name, for its import; leave out for the package only', false),
  async handler({ name, library }) {
    const install = { library, package: packageOf(library), command: `npm i ${packageOf(library)}` }
    if (!name) return install
    const { id, page, data } = await findPage(name)
    return { ...install, component: id, import: importOf(library, id, data.data, page.label) }
  },
})
