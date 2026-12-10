/**
 * The site's two sections (Sidebar board, variant A, 2026-11-06): Docs (the headless parts) and
 * UI (the styled layer, `/ui/*`). The URL decides the section; nothing else does.
 *
 * - `SectionSwitch`: the sidebar's two links under the logo, styled as a segmented control. Links,
 *   not a tablist: each one navigates to another page, and there is no panel on this page for a
 *   tab to control. The current one has `aria-current="true"`.
 * - Switching keeps the place: a page with a counterpart (Dialog in both) goes to it; any other
 *   page goes to the other section's last page in this tab (`sessionStorage`), else its index.
 *   The framework goes along as `?framework=`: the Docs section keeps it there, and a /ui page
 *   (`lib/ui-framework.ts`) remembers it and takes it out of the address.
 * - `CrossLink`: the component page's "Open Dialog in UI →" or "See its API in Docs →".
 *
 * The section exists only where the build has `/ui` (`__UI_PREVIEW__`); without it nothing here
 * renders and nothing links to `/ui`.
 */
import { Link, useMatches, useRoute } from '@hamur/adapter-react'
import { useEffect, useState } from 'react'

export type Section = 'docs' | 'ui'

/** Whether the /ui section is built (`__UI_PREVIEW__`, a define of lib/ui-vite.ts). */
export const UI_ON = typeof __UI_PREVIEW__ !== 'undefined' && __UI_PREVIEW__

export const sectionOf = (pathname: string): Section =>
  UI_ON && /^\/ui(?:\/|$)/.test(pathname) ? 'ui' : 'docs'

const INDEX: Record<Section, string> = { docs: '/', ui: '/ui' }
const KEY = (section: Section) => `section-last-${section}`

function lastPage(section: Section) {
  try {
    return sessionStorage.getItem(KEY(section))
  } catch {
    return null
  }
}

function rememberPage(section: Section, href: string) {
  try {
    sessionStorage.setItem(KEY(section), href)
  } catch {
    // Without storage the switch opens the section's index.
  }
}

/** An address with the framework set, so the other section opens in it. */
export function withFramework(href: string, fw: string) {
  const url = new URL(href, 'http://site')
  url.searchParams.set('framework', fw)
  return url.pathname + url.search + url.hash
}

/** One item of the `/ui` sidebar's Components group (`routes/ui/layout.tsx`). */
export interface UiNavItem {
  name: string
  title: string
  /** Planned, not built yet: listed without a link. */
  soon?: boolean
}

/** The `/ui` sidebar's items, from the section's layout route; empty outside it. */
export function useUiNav(): UiNavItem[] {
  for (const match of useMatches()) {
    const nav = (match.data as { nav?: UiNavItem[] } | undefined)?.nav
    if (nav) return nav
  }
  return []
}

/**
 * The sidebar's switch. `counterpart` is this page in the other section (a component page's
 * other half), without the framework.
 */
export function SectionSwitch({ fw, counterpart }: { fw: string; counterpart?: string | null }) {
  const route = useRoute()
  const pathname = route.path
  const search = route.fullPath.slice(route.path.length).replace(/#.*/, '')
  const current = sectionOf(pathname)
  const other: Section = current === 'ui' ? 'docs' : 'ui'
  // The last page of the other section is known only after hydration: the prerendered HTML and
  // the first render link the index.
  const [last, setLast] = useState<string | null>(null)
  useEffect(() => {
    rememberPage(current, pathname + search)
    setLast(lastPage(other))
  }, [current, other, pathname, search])
  const target = withFramework(counterpart ?? last ?? INDEX[other], fw)
  const tabs: { id: Section; label: string; sub: string }[] = [
    { id: 'docs', label: 'Docs', sub: 'Headless' },
    { id: 'ui', label: 'UI', sub: 'Styled' },
  ]
  return (
    <nav className="ds-switch" aria-label="Section">
      {tabs.map((t) =>
        t.id === current ? (
          <Link
            key={t.id}
            to={pathname + search}
            className="ds-switch-tab"
            aria-current="true"
            data-section={t.id}
          >
            <span className="ds-switch-label">{t.label}</span>
            <span className="ds-switch-sub">{t.sub}</span>
          </Link>
        ) : (
          <Link key={t.id} to={target} className="ds-switch-tab" data-section={t.id}>
            <span className="ds-switch-label">{t.label}</span>
            <span className="ds-switch-sub">{t.sub}</span>
          </Link>
        ),
      )}
    </nav>
  )
}

/**
 * The line under a component page's title that goes to its other half: "Want it styled? Open
 * Dialog in UI →" on a docs page, "Built on the headless Dialog. See its API in Docs →" on a /ui
 * page.
 */
export function CrossLink({
  href,
  fw,
  label,
}: {
  /** The other half's address, without the framework. */
  href: string
  fw: string
  /** The headless component's name (Dialog for Sheet too). */
  label: string
}) {
  const toUi = sectionOf(href) === 'ui'
  return (
    <p className="ds-cross" data-cross={toUi ? 'ui' : 'docs'}>
      <span>{toUi ? 'Want it styled?' : `Built on the headless ${label}.`}</span>
      <Link to={withFramework(href, fw)}>
        {toUi ? `Open ${label} in UI` : 'See its API in Docs'} <span aria-hidden="true">→</span>
      </Link>
    </p>
  )
}
