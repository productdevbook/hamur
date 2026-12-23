import { createError, defineHandler } from 'hamur/server'
import { partTitle } from '../app/lib/data'
import { pageMarkdown } from '../app/lib/export'
import { named } from '../app/lib/live'
import { shownSource } from '../app/lib/source'
import { forCopy, frameworkById } from '../../ui-showcase/src/shared'
import { BUG_FIELDS, formatBugReport, MAX_TEXT, MAX_TITLE, type BugReport } from './bug-report.ts'
import { schema } from './mcp-schema.ts'
import { entries, findPage, matches, originOf, pageUrl, searchInput, withLibrary, wordsOf, type Entry } from './mcp-site.ts'

interface Section {
  title: string
  anchor: string
  text: string
}

/** The parts of a page a search can point at, each with its anchor on the page. */
function sectionsOf({ page, data, content }: Entry): Section[] {
  const part = (name: string) => content?.sections.get(name) ?? ''
  return [
    { title: page.label, anchor: '', text: [page.label, page.group, page.blurb, page.more, part('Intro'), part('Pattern')].join('\n') },
    { title: 'Keyboard and accessibility', anchor: 'keyboard', text: [part('Keyboard'), part('Accessibility'), part('Focus order')].join('\n') },
    { title: 'Coming from @base-ui/react', anchor: 'coming', text: part('Coming from @base-ui/react') },
    ...(data?.parts ?? []).map((p) => ({
      title: `API: ${partTitle(data!.component, p.name, 'react')}`,
      anchor: `api-${p.name}`,
      text: [p.name, p.description, ...p.props.map((prop) => `${prop.name} ${prop.description}`), ...p.dataAttributes.map((a) => a.name), ...p.cssVariables.map((a) => a.name)].join('\n'),
    })),
    ...(data && !data.parts.length
      ? [{ title: 'API', anchor: 'api', text: data.otherExports.map((f) => `${f.name} ${f.description}`).join('\n') }]
      : []),
  ].filter((section) => section.text.trim() !== '')
}

export const searchDocs = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Search the docs',
    description:
      'Searches the component pages of hamur.dev (intro, keyboard and accessibility, the API of each part) and returns the best matching sections, best first, each with its page path and URL',
  },
  input: searchInput('Words to look for, such as a component, a part, a prop or a key'),
  async handler({ query, limit }, { event }) {
    const words = wordsOf(query)
    const exact = query.trim().toLowerCase()
    const hits = (await entries()).flatMap((entry) => {
      const title = entry.page.label.toLowerCase()
      const bonus = title === exact || entry.page.id === exact ? 2 : 0
      return sectionsOf(entry).map((section) => ({
        entry,
        section,
        score: matches(words, section.text) / words.length + matches(words, section.title) / words.length + bonus,
      }))
    })
    return hits
      .filter((hit) => hit.score > 0)
      .toSorted((a, b) => b.score - a.score || a.entry.page.label.localeCompare(b.entry.page.label, 'en'))
      .slice(0, limit)
      .map(({ entry, section, score }) => ({
        path: `/docs/${entry.page.id}`,
        title: entry.page.label,
        section: section.title,
        url: pageUrl(event, entry.page.id, 'react', section.anchor ? `#${section.anchor}` : ''),
        score: Math.round(score * 100) / 100,
      }))
  },
})

export const getPage = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Get a docs page',
    description:
      "Returns one component page as Markdown in one library, as the page's Copy page action gives it: intro, usage, keyboard, accessibility and the API",
  },
  input: withLibrary('path', 'The page path, such as "/docs/dialog", or the component id'),
  async handler({ name, library }) {
    const { id, page, data } = await findPage(name)
    const path = `/docs/${id}`
    const raw = data.source[library] ?? ''
    if (library === 'web') {
      if (!raw) throw createError({ status: 404, message: `${page.label} has no web page yet; call get_component for its web API` })
      return { path, title: page.label, library, markdown: named(`# ${page.label} (Web)\n\n## Usage\n\n\`\`\`html\n${forCopy(raw).trimEnd()}\n\`\`\`\n`) }
    }
    const fw = frameworkById(library)!
    const markdown = named(
      pageMarkdown({
        label: page.label,
        fw: library,
        fwLabel: fw.label,
        lang: fw.lang,
        data: data.data,
        content: data.content,
        order: data.order,
        source: shownSource(raw, library, data.data?.component ?? '', {}).code,
      }),
    )
    return { path, title: page.label, library, markdown }
  },
})

export const listApi = defineHandler({
  method: 'GET',
  meta: {
    summary: 'List API symbols',
    description:
      "Lists the symbols the API reference documents (each component's parts, such as Dialog.Root, and the functions of a component without parts), each with its page and anchor; give a symbol or a component name to find them",
  },
  input: schema<{ symbol?: string }>(
    { symbol: { type: 'string', description: 'A symbol such as "Dialog.Root" or a component such as "Dialog"; leave out for every symbol' } },
    [],
    ({ symbol }) =>
      symbol === undefined || typeof symbol === 'string'
        ? { value: symbol === undefined ? {} : { symbol } }
        : { issues: [{ message: 'Expected a string', path: ['symbol'] }] },
  ),
  async handler({ symbol }, { event }) {
    const wanted = symbol?.trim().toLowerCase()
    const origin = originOf(event)
    return (await entries()).flatMap(({ page, data }) => {
      if (!data) return []
      const symbols = data.parts.length
        ? data.parts.map((part) => ({ symbol: partTitle(data.component, part.name, 'react'), anchor: `api-${part.name}` }))
        : data.otherExports.map((f) => ({ symbol: f.name, anchor: 'api' }))
      return symbols
        .filter((s) => wanted === undefined || s.symbol.toLowerCase() === wanted || data.component.toLowerCase() === wanted)
        .map((s) => ({ ...s, component: data.component, path: `/docs/${page.id}`, url: `${origin}/docs/${page.id}#${s.anchor}` }))
    })
  },
})

const bugInput = schema<BugReport>(
  {
    title: { type: 'string', minLength: 1, maxLength: MAX_TITLE, description: 'What is wrong, in one line' },
    component: { type: 'string', minLength: 1, description: 'The component\'s page: "https://hamur.dev/docs/dialog"' },
    library: {
      type: 'string',
      minLength: 1,
      description: 'react, vue, svelte, solid, angular or web, with the version of its package: "vue 0.1.0"',
    },
    browser: { type: 'string', minLength: 1, description: 'The browser and its version, and the operating system' },
    reproduction: {
      type: 'string',
      minLength: 1,
      description:
        "The smallest code and the steps that show the bug, what you expected and what happened; nothing of the user's project",
    },
  },
  ['title', ...Object.keys(BUG_FIELDS)],
  (given) => {
    const issues = ['title', ...Object.keys(BUG_FIELDS)]
      .filter((name) => typeof given[name] !== 'string' || given[name].trim() === '')
      .map((name) => ({ message: 'Expected a text that is not empty', path: [name] }))
    if (issues.length) return { issues }
    const report = given as BugReport
    if (report.title.length > MAX_TITLE)
      return { issues: [{ message: `Expected at most ${MAX_TITLE} characters`, path: ['title'] }] }
    const { length } = formatBugReport(report).text
    return length > MAX_TEXT
      ? { issues: [{ message: `The report has ${length} characters and GitHub takes ${MAX_TEXT}; make it smaller` }] }
      : { value: report }
  },
)

export const formatBug = defineHandler({
  method: 'GET',
  meta: {
    summary: 'Format a bug report',
    description:
      "Formats a report of a bug in a hamur UI component: returns the text and a link that opens the GitHub issue form filled in. It sends and stores nothing. The report becomes public: put nothing of the user's project in it, and call this after the user said yes to the exact text",
  },
  input: bugInput,
  handler: (report) => formatBugReport(report),
})
