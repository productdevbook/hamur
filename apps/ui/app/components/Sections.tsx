/**
 * The site's two halves of a component: its headless part (`/docs/*`) and its styled layer
 * (`/ui/*`), where the build has the second one. The header's links between them keep the reader's
 * place: a page with a counterpart (Dialog in both) goes to it, any other goes to the other half's
 * last page in this tab (`sessionStorage`), else to its index. The framework goes along as
 * `?framework=`: the docs keep it there, and a /ui page (`lib/ui-framework.ts`) remembers it and
 * takes it out of the address.
 */
import { Link, useMatches, useRoute } from '@hamur/adapter-react'
import { useEffect, useState } from 'react'
import { UI_ON, type Area, type UiNavItem } from '../lib/nav'

type Section = 'docs' | 'ui'

const INDEX: Record<Section, string> = { docs: '/docs', ui: '/ui' }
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
    // Without storage the link opens the section's index.
  }
}

/** An address with the framework set, so the other half opens in it. */
export function withFramework(href: string, fw: string) {
  const url = new URL(href, 'http://site')
  url.searchParams.set('framework', fw)
  return url.pathname + url.search + url.hash
}

/** Where the header's Docs, Components and Styled go from this page. */
export function useSectionLinks(area: Area, fw: string, counterpart: string | null) {
  const { path, fullPath } = useRoute()
  const here: Section | null =
    area === 'styled' ? 'ui' : area === 'docs' || area === 'components' ? 'docs' : null
  // The last page is known only after hydration: the prerendered HTML links the index.
  const [last, setLast] = useState<string | null>(null)
  useEffect(() => {
    if (!UI_ON || !here) return
    rememberPage(here, fullPath.replace(/#.*/, ''))
    setLast(lastPage(here === 'ui' ? 'docs' : 'ui'))
  }, [here, path, fullPath])
  return {
    docs: withFramework((here === 'ui' && last) || INDEX.docs, fw),
    components: withFramework((here === 'ui' && counterpart) || '/components', fw),
    styled: withFramework((here === 'docs' && (counterpart ?? last)) || INDEX.ui, fw),
  }
}

/** The `/ui` sidebar's items, from the section's layout route; empty outside it. */
export function useUiNav(): UiNavItem[] {
  for (const match of useMatches()) {
    const nav = (match.data as { nav?: UiNavItem[] } | undefined)?.nav
    if (nav) return nav
  }
  return []
}

/** A component page's line to its other half. */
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
  const toUi = href.startsWith('/ui/')
  return (
    <p data-cross={toUi ? 'ui' : 'docs'}>
      {toUi ? 'Want it styled?' : `Built on the headless ${label}.`}{' '}
      <Link to={withFramework(href, fw)}>
        {toUi ? `Open ${label} in the styled layer` : 'See its API in Docs'}
      </Link>
    </p>
  )
}
