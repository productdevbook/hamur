/**
 * The `/ui` pages the shell's search lists beside the docs pages (BN-369): Getting started, then
 * every built item, the Typography page and the pointer pages (Sonner). The root loader gives them
 * to every page; a build without the section (`UI_PREVIEW=0`) gives none.
 */
import { DOCS_ONLY, POINTERS, titleOf } from './ui-plan'
import { uiItems } from './ui-registry.server'

export interface UiSearchEntry {
  label: string
  href: string
  group: 'Getting started' | 'Components'
}

const GUIDES: UiSearchEntry[] = [
  ['Introduction', '/ui/introduction'],
  ['Installation', '/ui/installation'],
  ['Theming', '/ui/theming'],
  ['Dark mode', '/ui/dark-mode'],
  ['CLI', '/ui/cli'],
  ['Themes', '/ui/themes'],
  ['Components', '/ui/components'],
].map(([label, href]) => ({ label, href, group: 'Getting started' }))

export function uiSearchEntries(): UiSearchEntry[] {
  if (typeof __UI_PREVIEW__ === 'undefined' || !__UI_PREVIEW__) return []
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
