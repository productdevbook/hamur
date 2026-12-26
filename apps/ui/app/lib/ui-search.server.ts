/**
 * The `/ui` pages the shell's search lists beside the docs pages: Getting started, then every
 * built item, the Typography page and the pointer pages (Sonner). `ui-vite.ts` turns them into
 * the module `virtual:ui/search`.
 */
import { DOCS_ONLY, POINTERS, titleOf } from './ui-plan.ts'
import { uiItems } from './ui-registry.server.ts'
import type { UiSearchEntry } from './ui-code.ts'

const GUIDES: UiSearchEntry[] = [
  ['Introduction', '/ui'],
  ['Installation', '/ui/installation'],
  ['Theming', '/ui/theming'],
  ['Dark mode', '/ui/dark-mode'],
  ['Agents', '/ui/agents'],
  ['CLI', '/ui/cli'],
  ['Themes', '/ui/themes'],
  ['Create', '/ui/create'],
  ['Components', '/ui/components'],
].map(([label, href]) => ({ label, href, group: 'Getting started' }))

export function uiSearchEntries(): UiSearchEntry[] {
  const built = [
    ...uiItems().map(({ name, title }) => ({ name, title })),
    ...[...Object.keys(POINTERS), ...DOCS_ONLY].map((name) => ({ name, title: titleOf(name) })),
  ].toSorted((a, b) => a.title.localeCompare(b.title, 'en'))
  return [
    ...GUIDES,
    ...built.map(
      ({ name, title }): UiSearchEntry => ({
        label: title,
        href: `/ui/components/${name}`,
        group: 'Components',
      }),
    ),
  ]
}
