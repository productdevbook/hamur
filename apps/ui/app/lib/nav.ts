/**
 * The site's own pages as the header, the sidebar, the phone menu, the footer and the search list
 * them. A new page is added here once.
 */
import type {} from './ui-gate'
import { newComponents } from '../../../ui-showcase/src/shared'
import { HANDBOOK, handbookHref } from './handbook'
import { INTEGRATION_PAGES } from './integration-pages'
import { installationHref, viteApp } from './integrations'
import { groups, pages } from './pages'
import { hrefOf } from './sections'

/** Whether the /ui section is built (`__UI_PREVIEW__`, a define of lib/ui-vite.ts). */
export const UI_ON = typeof __UI_PREVIEW__ !== 'undefined' && __UI_PREVIEW__

/** What a page is about: its wall and the header's current link follow from it. */
export type Area =
  | 'home'
  | 'components'
  | 'docs'
  | 'styled'
  | 'changelog'
  | 'benchmarks'
  | 'blog'
  | 'site'

export type Wall = 'pink' | 'green' | 'blue' | 'orange' | 'grey'

export const WALLS: Record<Area, Wall> = {
  home: 'pink',
  components: 'pink',
  docs: 'green',
  styled: 'blue',
  changelog: 'orange',
  benchmarks: 'orange',
  blog: 'orange',
  site: 'grey',
}

const AREAS: [start: RegExp, area: Area][] = [
  [/^\/(?:components|compare|docs\/.)/, 'components'],
  [/^\/(?:docs|handbook|integrations|mcp)/, 'docs'],
  [/^\/ui(?:\/|$)/, 'styled'],
  [/^\/changelog/, 'changelog'],
  [/^\/benchmarks/, 'benchmarks'],
  [/^\/blog/, 'blog'],
]

/** The area of a page that is not here yet, from its path. */
export const areaOf = (path: string): Area =>
  AREAS.find(([start]) =>
    start.test(path.replace(/^\/[a-z]{2}(?=\/(?:blog|changelog|benchmarks))/, '')),
  )?.[1] ?? 'site'

export interface NavEntry {
  label: string
  /** An entry with no `href` has no page yet: it shows, but is no link. */
  href?: string
  tag?: string
  /** How many the page lists. */
  count?: number
}

export interface NavGroup {
  title: string
  entries: NavEntry[]
  /** Groups that open and close under the entries. */
  sets?: { name: string; entries: NavEntry[] }[]
}

/** One item of the `/ui` sidebar's components, from `uiNav()` (lib/ui-data.ts). */
export interface UiNavItem {
  name: string
  title: string
  group: string
  /** Planned, not built yet: listed without a link. */
  soon?: boolean
  /** A page of its own that is no item of the registry: Typography, the one on toasts. */
  pointer?: boolean
}

export const START: NavEntry[] = [
  { label: 'Docs home', href: '/docs' },
  { label: 'Quick start', href: '/handbook/quick-start' },
  { label: 'MCP server', href: '/mcp' },
  { label: 'Compare', href: '/compare' },
]

/** Where the components run: the pages here, then the apps the styled layer has steps for. */
const integrations = (fw: string): NavEntry[] => [
  ...INTEGRATION_PAGES.map((page) => ({ label: page.label, href: `${page.path}?framework=${fw}` })),
  ...(typeof __UI_PREVIEW__ !== 'undefined' && __UI_PREVIEW__
    ? [
        {
          label: 'Vite',
          href: installationHref(`vite-${viteApp(fw)}`, viteApp(fw)),
          tag: 'styled',
        },
        { label: 'SvelteKit', href: installationHref('sveltekit', 'svelte'), tag: 'styled' },
        { label: 'Angular', href: installationHref('angular', 'angular'), tag: 'styled' },
      ]
    : []),
]

/** The /ui section's own pages; empty in a build without the section, so it names no `/ui` address. */
export const STYLED: NavEntry[] = !(typeof __UI_PREVIEW__ !== 'undefined' && __UI_PREVIEW__)
  ? []
  : [
      { label: 'Introduction', href: '/ui' },
      { label: 'Installation', href: '/ui/installation' },
      { label: 'Theming', href: '/ui/theming' },
      { label: 'Dark mode', href: '/ui/dark-mode' },
      { label: 'Agents', href: '/ui/agents' },
      { label: 'CLI', href: '/ui/cli' },
      { label: 'Themes', href: '/ui/themes' },
      { label: 'Create', href: '/ui/create' },
      { label: 'Components', href: '/ui/components' },
    ]

const guides = HANDBOOK.filter((page) => page.slug !== 'quick-start')

export const docsNav = (fw: string): NavGroup[] => [
  {
    title: 'Start',
    entries: START.map((entry) => ({ ...entry, href: `${entry.href}?framework=${fw}` })),
  },
  { title: 'Integrations', entries: integrations(fw) },
  {
    title: 'Handbook',
    entries: guides.map((page) => ({ label: page.label, href: handbookHref(fw, page.slug) })),
  },
  {
    title: 'Components',
    entries: [
      { label: 'All components', href: `/components?framework=${fw}`, tag: String(pages.length) },
    ],
    sets: groups.map((group) => ({
      name: group.name,
      entries: group.pages.map((page) => ({
        label: page.label,
        href: hrefOf(fw, page.id),
        tag: newComponents.has(page.id) ? 'new' : undefined,
      })),
    })),
  },
]

export const styledNav = (items: UiNavItem[]): NavGroup[] => [
  {
    title: 'Styled layer',
    entries: STYLED.map((entry) =>
      entry.href === '/ui/components'
        ? { ...entry, count: items.filter((item) => !item.soon && !item.pointer).length }
        : entry,
    ),
  },
  {
    title: 'Components',
    entries: [],
    sets: [...new Set(items.map((item) => item.group))].map((name) => ({
      name,
      entries: items
        .filter((item) => item.group === name)
        .map((item) =>
          item.soon
            ? { label: item.title, tag: 'soon' }
            : { label: item.title, href: `/ui/components/${item.name}` },
        ),
    })),
  },
]
