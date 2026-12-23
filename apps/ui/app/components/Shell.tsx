/**
 * The site's one shell: the header, the sidebar where the page's area has one, the page and the
 * footer. The area gives the wall's color (`data-wall` on <html>, so what opens out of the page
 * has it too), the header's current link and the sidebar's groups.
 *
 *   <Shell area="docs">
 *     <Wall title="…" lead="…" />
 *     <Article toc={[…]}>…</Article>
 *   </Shell>
 */
import { useHead } from '@hamur/adapter-react'
import type { ReactNode } from 'react'
import { CHROME, type Chrome } from '../home/chrome'
import { langOf } from '../home/lang'
import { WALLS, docsNav, styledNav, type Area } from '../lib/nav'
import type { DocPage } from '../lib/pages'
import type { DocsFramework } from '../lib/web'
import { Ci } from './Ci'
import { Footer } from './Footer'
import { Header } from './Header'
import { useFrameworkParam, useInAppLinks } from './links'
import { Rail, type RailLink, type TocItem } from './Rail'
import { useUiNav } from './Sections'
import { Side, SideGroups } from './Side'

export type { RailLink, TocItem } from './Rail'

export function Shell({
  area,
  framework,
  page = null,
  counterpart = null,
  t = CHROME,
  path,
  side = true,
  children,
}: {
  area: Area
  /** The page's framework and its setter; the address's `?framework=` without it. */
  framework?: readonly [DocsFramework, (id: string) => void]
  /** The component this page is about: the search's current item. */
  page?: DocPage | null
  /**
   * This page in the other half (`/ui/components/dialog` on the docs' Dialog, and back), where the
   * header's links go.
   */
  counterpart?: string | null
  /** The language's header and footer, on a translated page. */
  t?: Chrome
  /** The page's address without its language, on a translated page. */
  path?: string
  /** Whether the area's sidebar shows. */
  side?: boolean
  children: ReactNode
}) {
  const address = useFrameworkParam()
  const [fw, setFramework] = framework ?? address
  const onClick = useInAppLinks()
  const uiNav = useUiNav()
  const lang = langOf(t.lang)
  useHead({
    htmlAttrs: { lang: lang.tag, 'data-wall': WALLS[area] },
    meta: [{ property: 'og:locale', content: lang.locale }],
  })
  const groups =
    area === 'styled'
      ? styledNav(uiNav)
      : area === 'docs' || area === 'components'
        ? docsNav(fw.id)
        : []
  const nav = <SideGroups groups={groups} />
  return (
    <div className="ds" data-hamur-prefetch="hover tap" onClick={onClick}>
      <a href="#main" className="ds-skip">
        {t.skip}
      </a>
      <Header
        t={t}
        area={area}
        path={path}
        framework={fw}
        onFramework={setFramework}
        page={page}
        counterpart={counterpart}
        side={nav}
      />
      <div className="ds-frame" data-side={(side && groups.length > 0) || undefined}>
        {side && groups.length > 0 && <Side>{nav}</Side>}
        <main id="main" tabIndex={-1} className="ds-main">
          {children}
        </main>
      </div>
      <Ci lang={t.lang} words={t.ci} />
      <Footer t={t} />
    </div>
  )
}

/** A page's text at a reading measure, with the rail beside it (under it on a narrow window). */
export function Article({
  toc,
  links,
  rail,
  children,
}: {
  toc?: TocItem[]
  links?: RailLink[]
  /** More of the rail, between the links and the sponsors. */
  rail?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="ds-article">
      <div className="u-prose">{children}</div>
      <Rail toc={toc} links={links}>
        {rail}
      </Rail>
    </div>
  )
}
