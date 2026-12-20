/**
 * The docs shell (Home and Main3 boards of 2026-11-05), on every page that adopts it: a 1440px
 * frame with the sidebar (240px), the page and the right rail (260px). The page scrolls with the
 * window; the sidebar and the rail stay in view and scroll on their own. Under
 * 1060px the rail gives way and its controls move into the sidebar. Under 820px the sidebar gives
 * way too: a top bar holds the controls, and its menu button opens the sidebar as a Dialog.
 *
 * A route renders it with its framework state and its own content:
 *
 *   const [fw, setFramework] = useFrameworkParam()
 *   <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={[…]}>…</DocsLayout>
 *
 * Where the /ui section is built, the sidebar starts with the Docs/UI switch and shows the
 * section's own groups (`Sections.tsx`); the URL decides which.
 */
import { ContextMenu } from '@hamur/ui-react/context-menu'
import { Dialog } from '@hamur/ui-react/dialog'
import { Menu } from '@hamur/ui-react/menu'
import { Toggle } from '@hamur/ui-react/toggle'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type UIEvent,
} from 'react'
import { Link, useRoute } from '@hamur/adapter-react'
import sponsorsData from '../../../../scripts/ui/reports/sponsors.json'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks, newComponents } from '../../../ui-showcase/src/site'
import { MARK, brandSvg, copyPng, copyText, pageGround } from '../lib/brand'
import { HANDBOOK, handbookHref, type HandbookPage } from '../lib/handbook'
import { pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import { useTheme } from '../lib/theme'
import { webFramework, type DocsFramework } from '../lib/web'
import { Search, useSearch, type SearchState } from './Search'
import { SectionSwitch, UI_ON, sectionOf, useUiNav, type Section, type UiNavItem } from './Sections'
import { useInAppLinks } from './links'

export { useFrameworkParam } from './links'

/** An entry of the rail's "On this page". `depth: 1` indents it under the one before. */
export interface TocItem {
  /** The section's id, without `#`. */
  id: string
  label: string
  depth?: 0 | 1
}

/** A link under the table of contents. */
export interface RailLink {
  href: string
  label: string
  icon?: 'code' | 'list' | 'star' | 'chart' | 'info' | 'edit' | 'issue' | 'link' | 'chat'
}

interface DocsLayoutProps {
  /** The page's framework (`useFrameworkParam()`, or the docs page's own). */
  framework: DocsFramework
  onFrameworkChange: (id: string) => void
  /** The component this page is about: the search button's current item. */
  page?: DocPage | null
  /**
   * This page in the other section (`/ui/components/dialog` on the docs' Dialog, and back), where
   * the section switch goes; without one it goes to that section's last page or its index.
   */
  counterpart?: string | null
  /** The rail's "On this page"; the entry whose section is at the top is marked. */
  toc?: TocItem[]
  /** The links under the table of contents; `DEFAULT_LINKS` when left out. */
  links?: RailLink[]
  /** More of the rail, between the links and the sponsors. */
  rail?: ReactNode
  /** The footer at the end of the page (default true). */
  footer?: boolean
  /** The page, inside `<main>`. */
  children: ReactNode
}

export const SERVER_URL = 'https://server.hamur.dev'

const ORG = GITHUB_URL.replace('https://github.com/', '').split('/')[0]

const DEFAULT_LINKS: RailLink[] = [{ href: GITHUB_URL, label: 'Source on GitHub', icon: 'code' }]

/** The sidebar's groups. An entry with no `href` has no page yet: it shows, but is no link. */
interface NavEntry {
  label: string
  href?: string
  /** A component in `newComponents`: a "new" mark, as the search shows it. */
  isNew?: boolean
}
const guides = (fw: string, group: HandbookPage['group']): NavEntry[] =>
  HANDBOOK.filter((page) => page.group === group).map((page) => ({
    label: page.label,
    href: handbookHref(fw, page.slug),
  }))
const overview = (fw: string): NavEntry[] => [
  { label: 'Home', href: '/' },
  { label: 'Components', href: `/components?framework=${fw}` },
  ...guides(fw, 'overview'),
  { label: 'Nuxt', href: '/nuxt' },
  { label: 'Compare', href: '/compare' },
  { label: 'Blog', href: `/blog?framework=${fw}` },
  { label: 'MCP', href: '/mcp' },
  { label: 'Changelog', href: `/changelog?framework=${fw}` },
]
/**
 * The /ui section's own pages: its sidebar's first group. Empty in a build without the section,
 * so it names no `/ui` address (the define is read here, where the minifier folds it).
 */
const UI_NAV: NavEntry[] = !(typeof __UI_PREVIEW__ !== 'undefined' && __UI_PREVIEW__)
  ? []
  : [
      { label: 'Introduction', href: '/ui/introduction' },
      { label: 'Installation', href: '/ui/installation' },
      { label: 'Theming', href: '/ui/theming' },
      { label: 'Dark mode', href: '/ui/dark-mode' },
      { label: 'CLI', href: '/ui/cli' },
      { label: 'Themes', href: '/ui/themes' },
      { label: 'Create', href: '/ui/create' },
      { label: 'Components', href: '/ui/components' },
    ]

interface Sponsor {
  login: string
  name: string
  image: string
  url: string
}
const { sponsors, page: SPONSOR_PAGE } = sponsorsData as { sponsors: Sponsor[]; page: string }

const NARROW = '(max-width: 819.98px)'

/** Whether a media query matches; false in the prerendered HTML. */
function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Each page renders its own layout, so the sidebar's position outlives the element here. */
let sideTop = 0

/** Keeps the sidebar's position from page to page, with the current page's link in view; the rail starts at its top. */
function useColumnScroll(path: string) {
  const side = useRef<HTMLElement>(null)
  const rail = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (rail.current) rail.current.scrollTop = 0
    const box = side.current
    if (!box) return
    if (sideTop) box.scrollTop = sideTop
    const link = box.querySelector('.ds-nav [aria-current="page"]')?.getBoundingClientRect()
    if (!link) return
    const { top, bottom, height } = box.getBoundingClientRect()
    if (link.top < top || link.bottom > bottom) {
      box.scrollTop += link.top - top - (height - link.height) / 2
    }
  }, [path])
  const onSideScroll = (e: UIEvent<HTMLElement>) => {
    sideTop = e.currentTarget.scrollTop
  }
  return { side, rail, onSideScroll }
}

export function DocsLayout({
  framework: fw,
  onFrameworkChange,
  page = null,
  counterpart = null,
  toc,
  links = DEFAULT_LINKS,
  rail,
  footer = true,
  children,
}: DocsLayoutProps) {
  const [theme, toggleTheme] = useTheme()
  const searchState = useSearch()
  const narrow = useMedia(NARROW)
  const [navOpen, setNavOpen] = useState(false)
  const onClick = useInAppLinks(() => setNavOpen(false))
  const route = useRoute()
  // A link in the dialog navigates: the dialog closes.
  useEffect(() => setNavOpen(false), [route.fullPath])
  const { side, rail: railRef, onSideScroll } = useColumnScroll(route.path)
  const section = sectionOf(route.path)
  const uiNav = useUiNav()
  // The section switch, where the /ui section is built (lib/ui-gate.ts).
  const sectionSwitch = UI_ON && <SectionSwitch fw={fw.id} counterpart={counterpart} />
  const nav = <SideNav fw={fw.id} section={section} uiNav={uiNav} />

  const search = <SearchButton state={searchState} fw={fw.id} page={page} compact={narrow} />
  const controls = (
    <>
      <FrameworkMenu framework={fw} onChange={onFrameworkChange} />
      <span className="ds-grow" />
      <a href={DISCORD_URL} className="ds-icon" aria-label="Discord" rel="noreferrer">
        {DISCORD_ICON}
      </a>
      <a href={GITHUB_URL} className="ds-icon" aria-label="GitHub" rel="noreferrer">
        {GITHUB_ICON}
      </a>
      <ThemeToggle dark={theme === 'dark'} onToggle={toggleTheme} />
    </>
  )

  return (
    <div className="ds" style={{ '--accent': fw.color } as CSSProperties} onClick={onClick}>
      <a href="#main" className="ds-skip">
        Skip to content
      </a>
      <div className="ds-accent" aria-hidden="true" />
      <div className="ds-topbar">
        <Dialog.Root open={navOpen} onOpenChange={setNavOpen}>
          <Dialog.Trigger className="ds-icon ds-narrow" aria-label="Open navigation">
            {MENU_ICON}
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="ds-scrim" />
            <Dialog.Popup
              className="ds-sheet"
              aria-label="Navigation"
              style={{ '--accent': fw.color } as CSSProperties}
            >
              <div className="ds-sheet-head">
                <Logo />
                <Dialog.Close className="ds-icon" aria-label="Close navigation">
                  {CLOSE_ICON}
                </Dialog.Close>
              </div>
              <ProductSwitch />
              {sectionSwitch}
              {nav}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <span className="ds-narrow">
          <Logo />
        </span>
        {narrow && search}
        {controls}
      </div>

      <div className="ds-frame">
        <aside ref={side} onScroll={onSideScroll} className="ds-side" aria-label="Site">
          <Logo />
          <ProductSwitch />
          {sectionSwitch}
          {!narrow && search}
          {/* Tablet widths: the rail is gone, so its controls sit here instead of in a top bar. */}
          <div className="ds-side-controls">{controls}</div>
          {nav}
        </aside>

        <main id="main" tabIndex={-1} className="ds-main">
          {children}
          {footer && <DocsFooter />}
        </main>

        <aside ref={railRef} className="ds-rail" aria-label="Page tools">
          <div className="ds-rail-row">{controls}</div>
          {toc && toc.length > 0 && <Toc items={toc} />}
          {links.length > 0 && (
            <ul className="ds-rail-links ds-rail-sec">
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} rel={l.href.startsWith('http') ? 'noreferrer' : undefined}>
                    {l.icon && LINK_ICONS[l.icon]}
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <a href={DISCORD_URL} rel="noreferrer">
                  {LINK_ICONS.chat}
                  Chat on Discord
                </a>
              </li>
            </ul>
          )}
          {rail}
          <Sponsors />
          <CiSponsor />
        </aside>
      </div>
    </div>
  )
}

/** The mark, then `hamur` in Paper Mono. A right click offers the logo's files (`lib/brand.ts`). */
function Logo() {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 1800)
    return () => window.clearTimeout(timer)
  }, [status])
  const copy = (run: () => Promise<void>, done: string) => {
    run().then(
      () => setStatus(done),
      () => setStatus('Could not copy'),
    )
  }
  return (
    <span className="ds-logo-wrap">
      <ContextMenu.Root>
        <ContextMenu.Trigger
          render={<NavLink to="/" className="ds-logo" aria-label="hamur home" />}
        >
          <svg
            width="26"
            height="19"
            viewBox={`0 0 ${MARK.width} ${MARK.height}`}
            aria-hidden="true"
          >
            <path
              d={MARK.body}
              fill="var(--loaf)"
              stroke="currentColor"
              strokeWidth={MARK.bodyStroke}
              strokeLinejoin="round"
            />
            <path
              d={MARK.fold}
              fill="none"
              stroke="currentColor"
              strokeWidth={MARK.foldStroke}
              strokeLinecap="round"
            />
          </svg>
          <span aria-hidden="true">hamur</span>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner className="ds-layer">
            <ContextMenu.Popup className="ds-menu">
              <ContextMenu.Item
                className="ds-menu-item"
                onClick={() =>
                  copy(() => copyText(brandSvg('logo', pageGround())), 'Logo copied as SVG')
                }
              >
                Copy logo as SVG
              </ContextMenu.Item>
              <ContextMenu.Item
                className="ds-menu-item"
                onClick={() => copy(() => copyPng('logo', pageGround()), 'Logo copied as PNG')}
              >
                Copy logo as PNG
              </ContextMenu.Item>
              <ContextMenu.Item
                className="ds-menu-item"
                onClick={() =>
                  copy(() => copyText(brandSvg('mark', pageGround())), 'Mark copied as SVG')
                }
              >
                Copy mark as SVG
              </ContextMenu.Item>
              <ContextMenu.Separator className="ds-menu-sep" />
              <ContextMenu.LinkItem
                className="ds-menu-item"
                closeOnClick
                render={<a href="/brand" />}
              >
                Brand assets
              </ContextMenu.LinkItem>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      <span role="status" className="ds-logo-status">
        {status}
      </span>
    </span>
  )
}

/** The search button (⌘K): the sidebar's field, or an icon at narrow widths. */
function SearchButton({
  state,
  fw,
  page,
  compact,
}: {
  state: SearchState
  fw: string
  page: DocPage | null
  compact: boolean
}) {
  return (
    <Search
      current={page}
      fw={fw}
      state={state}
      label="Search the docs"
      triggerClassName={compact ? 'ds-icon' : 'ds-search'}
      trigger={
        <>
          {SEARCH_ICON}
          {!compact && (
            <>
              <span className="ds-search-label">Search</span>
              <kbd className="ds-kbd" aria-hidden="true">
                ⌘K
              </kbd>
            </>
          )}
        </>
      }
    />
  )
}

/** The sidebar's body: the section's own groups. */
function SideNav({ fw, section, uiNav }: { fw: string; section: Section; uiNav: UiNavItem[] }) {
  return (
    <nav className="ds-nav" aria-label={section === 'ui' ? 'UI' : 'Docs'}>
      {typeof __UI_PREVIEW__ !== 'undefined' && __UI_PREVIEW__ && section === 'ui' ? (
        <>
          <NavGroup title="Getting started" entries={UI_NAV} />
          <NavGroup
            title="Components"
            entries={uiNav.map((item) => ({
              label: item.title,
              href: item.soon ? undefined : `/ui/components/${item.name}`,
            }))}
          />
        </>
      ) : (
        <>
          <NavGroup title="Overview" entries={overview(fw)} />
          <NavGroup title="Handbook" entries={guides(fw, 'handbook')} />
          <NavGroup
            title="Components"
            entries={pages.map((p) => ({
              label: p.label,
              href: hrefOf(fw, p.id),
              isNew: newComponents.has(p.id),
            }))}
          />
        </>
      )}
    </nav>
  )
}

const SPARKLE_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" />
  </svg>
)

function NavGroup({ title, entries }: { title: string; entries: NavEntry[] }) {
  return (
    <div className="ds-group">
      <h2 className="ds-group-title">{title}</h2>
      <ul>
        {entries.map((e) => (
          <li key={e.label}>
            {e.href ? (
              <NavLink to={e.href} className="ds-link">
                {e.label}
                {e.isNew && (
                  <span className="ds-mark ds-new" title="New">
                    {SPARKLE_ICON}
                    <span className="sr">New</span>
                  </span>
                )}
              </NavLink>
            ) : (
              <span className="ds-link" aria-disabled="true">
                {e.label} <span className="ds-soon">soon</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The framework menu: radio items with each framework's color. */
function FrameworkMenu({
  framework,
  onChange,
}: {
  framework: DocsFramework
  onChange: (id: string) => void
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className="ds-fw" aria-label={`Framework: ${framework.label}`}>
        <span className="ds-dot" style={{ background: framework.color }} aria-hidden="true" />
        {framework.label}
        {CHEVRON_ICON}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="ds-layer" align="start" sideOffset={6}>
          <Menu.Popup className="ds-menu">
            <Menu.RadioGroup
              value={framework.id}
              onValueChange={(v) => v !== framework.id && onChange(String(v))}
            >
              {[...frameworks, webFramework].map((f) => (
                <Menu.RadioItem key={f.id} value={f.id} closeOnClick className="ds-menu-item">
                  <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
                  <span className="ds-grow">{f.label}</span>
                  <Menu.RadioItemIndicator className="ds-menu-check">
                    {CHECK_ICON}
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function ThemeToggle({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  return (
    <Toggle className="ds-icon" pressed={dark} onPressedChange={onToggle} aria-label="Dark mode">
      {dark ? SUN_ICON : MOON_ICON}
    </Toggle>
  )
}

/** The id of the section at the top of the window: the last one whose heading has passed 120px. */
function useActiveSection(ids: string[]) {
  const key = ids.join(' ')
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  useEffect(() => {
    const list = key.split(' ').filter(Boolean)
    if (!list.length) return
    let frame = 0
    const update = () => {
      frame = 0
      let current = list[0]
      for (const id of list) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= 120) current = id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [key])
  return active
}

function Toc({ items }: { items: TocItem[] }) {
  const active = useActiveSection(items.map((i) => i.id))
  return (
    <nav className="ds-toc" aria-labelledby="ds-toc-title">
      <h2 id="ds-toc-title" className="ds-group-title">
        On this page
      </h2>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              data-depth={i.depth || undefined}
              aria-current={i.id === active ? 'location' : undefined}
            >
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Sponsors() {
  return (
    <section className="ds-rail-sec" aria-labelledby="ds-sponsors-title">
      <h2 id="ds-sponsors-title" className="ds-group-title">
        Sponsors
      </h2>
      <ul className="ds-sponsors">
        {sponsors.map((s) => (
          <li key={s.login}>
            <a href={s.url} rel="noreferrer" className="ds-sponsor" title={s.name}>
              <img src={s.image} alt="" width="20" height="20" loading="lazy" />
              <span>{s.name}</span>
            </a>
          </li>
        ))}
      </ul>
      <a
        href={SPONSOR_PAGE || `https://github.com/sponsors/${ORG}`}
        className="ds-become"
        rel="noreferrer"
      >
        {HEART_ICON}
        Become a sponsor
      </a>
    </section>
  )
}

export const CI_URL = 'https://namespace.so/?utm_source=oss&utm_campaign=hamur'

export function NamespaceLogo({ width }: { width: number }) {
  const mask = useId()
  return (
    <svg viewBox="0 0 665 158" width={width} fill="none" role="img" aria-label="Namespace">
      <path
        d="M196.844 54.1541H206.811V61.3885C210.419 55.774 215.922 53.0149 222.466 53.0149C233.385 53.0149 239.641 60.1532 239.641 72.5213V101.733H229.202V74.3262C229.202 66.8107 225.594 62.72 218.859 62.72C211.171 62.72 207.091 68.4307 207.091 79.2749V101.733H196.844V54.1541Z"
        fill="currentColor"
      />
      <path
        d="M268.664 53.0074C281.951 53.0074 288.495 59.1915 288.495 71.5596V101.725H278.248V95.1566C275.024 100.009 269.704 102.865 263.161 102.865C253.577 102.865 247.122 96.6805 247.122 87.9222C247.122 79.7409 252.913 74.0302 262.305 73.1722L275.496 71.8407C277.488 71.6483 278.248 70.9826 278.248 69.6511V68.6007C278.248 64.6062 274.832 62.2243 268.856 62.2243C262.312 62.2243 257.945 64.9835 256.809 69.6511L248.553 64.4213C251.017 56.9945 258.041 53 268.672 53L268.664 53.0074ZM264.584 81.457C260.217 81.9304 257.745 84.2162 257.745 87.6411C257.745 91.4432 260.689 93.8251 265.529 93.8251C272.744 93.8251 278.248 88.7802 278.248 82.5V79.7409L264.584 81.4496V81.457Z"
        fill="currentColor"
      />
      <path
        d="M354.052 53.0073C365.435 53.0073 372.178 60.0495 372.178 73.5641V101.725H361.835V74.3187C361.835 66.7069 358.419 62.7124 351.964 62.7124C343.709 62.7124 339.725 68.4231 339.725 79.2674V101.725H329.477V74.3187C329.477 66.7069 325.966 62.7124 319.51 62.7124C311.343 62.7124 307.359 68.4231 307.359 79.2674V101.725H297.112V54.1539H307.079V61.5733C310.023 56.055 314.951 53.0073 321.982 53.0073C329.013 53.0073 334.413 56.055 337.165 62.1429C340.868 56.1511 346.372 53.0073 354.059 53.0073H354.052Z"
        fill="currentColor"
      />
      <path
        d="M402.515 53.0073C417.218 53.0073 425.57 63.4744 425.57 78.1282V81.0797H389.125V81.1759C390.076 89.2684 396.524 93.2629 403.363 93.2629C409.627 93.2629 414.275 90.5037 417.594 87.0788L422.434 95.3563C418.546 99.1658 412.371 102.872 403.452 102.872C388.269 102.872 378.685 92.7895 378.685 78.1282C378.685 63.467 387.892 53.0073 402.507 53.0073H402.515ZM402.323 62.1429C394.827 62.1429 390.46 66.3297 389.228 73.2756H414.378C413.714 66.7069 409.73 62.1429 402.323 62.1429Z"
        fill="currentColor"
      />
      <path
        d="M449.561 53.0073C458.104 53.0073 464.272 56.055 468.352 61.7656L461.424 68.3269C458.864 64.4286 454.121 62.4314 448.801 62.4314C444.058 62.4314 441.114 64.1475 441.114 67.1878C441.114 70.4203 444.25 71.1822 452.313 73.0833C461.808 75.3691 468.448 78.1282 468.448 87.7372C468.448 97.3461 461.424 102.864 449.185 102.864C439.506 102.864 431.818 99.3434 428.115 93.2555L435.138 86.5018C437.89 90.7848 442.826 93.544 449.938 93.544C454.969 93.544 458.009 91.8352 458.009 88.3142C458.009 84.7931 455.065 84.0312 447.474 82.3224C439.314 80.5175 430.675 77.6622 430.675 67.5724C430.675 58.533 437.89 53.0147 449.554 53.0147L449.561 53.0073Z"
        fill="currentColor"
      />
      <path
        d="M474.217 54.1539H484.464V60.9075C488.256 55.7665 493.952 53.0073 500.791 53.0073C513.886 53.0073 522.997 63.1859 522.997 77.9359C522.997 92.6859 513.886 102.864 500.887 102.864C494.151 102.864 488.552 100.105 484.472 94.8755V124.827H474.224V54.1539H474.217ZM512.462 77.9433C512.462 68.9039 506.767 62.816 498.231 62.816C489.695 62.816 484 68.8077 484 77.9433C484 87.0788 489.695 93.0706 498.231 93.0706C506.767 93.0706 512.462 86.9827 512.462 77.9433Z"
        fill="currentColor"
      />
      <path
        d="M548.509 53.0074C561.796 53.0074 568.34 59.1915 568.34 71.5596V101.725H558.092V95.1566C554.868 100.009 549.549 102.865 543.005 102.865C533.422 102.865 526.966 96.6805 526.966 87.9222C526.966 79.7409 532.758 74.0302 542.149 73.1722L555.34 71.8407C557.332 71.6483 558.092 70.9826 558.092 69.6511V68.6007C558.092 64.6062 554.676 62.2243 548.701 62.2243C542.157 62.2243 537.789 64.9835 536.653 69.6511L528.398 64.4213C530.862 56.9945 537.885 53 548.516 53L548.509 53.0074ZM544.429 81.457C540.061 81.9304 537.59 84.2162 537.59 87.6411C537.59 91.4432 540.534 93.8251 545.373 93.8251C552.588 93.8251 558.092 88.7802 558.092 82.5V79.7409L544.429 81.4496V81.457Z"
        fill="currentColor"
      />
      <path
        d="M598.787 53.0073C605.803 53.0073 611.786 55.3892 616.338 59.9533L610.17 68.0384C606.563 64.7097 602.77 62.9935 598.499 62.9935C589.956 62.9935 584.172 69.0814 584.172 77.9359C584.172 86.7903 590.059 92.8782 598.403 92.8782C602.866 92.8782 607.042 91.0733 610.65 87.6484L616.537 95.8297C611.978 100.394 605.618 102.872 598.41 102.872C583.707 102.872 573.644 92.7895 573.644 78.0394C573.644 63.2894 583.987 53.0147 598.794 53.0147L598.787 53.0073Z"
        fill="currentColor"
      />
      <path
        d="M641.945 53.0073C656.649 53.0073 665 63.4744 665 78.1282V81.0797H628.555V81.1759C629.507 89.2684 635.955 93.2629 642.794 93.2629C649.057 93.2629 653.705 90.5037 657.025 87.0788L661.864 95.3563C657.977 99.1658 651.802 102.872 642.882 102.872C627.699 102.872 618.116 92.7895 618.116 78.1282C618.116 63.467 627.323 53.0073 641.938 53.0073H641.945ZM641.753 62.1429C634.258 62.1429 629.89 66.3297 628.658 73.2756H653.808C653.144 66.7069 649.16 62.1429 641.753 62.1429Z"
        fill="currentColor"
      />
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="665" height="158">
        <rect width="665" height="158" fill="white" />
        <path d="M120.148 122.806V110.969H80.4884V122.806H120.148Z" fill="black" />
        <path
          d="M90.2708 102.533H80.5597L52.6669 63.193V102.533H40.8293V43.4873H52.3834L78.4332 80.8076V43.4873H90.2708V102.533Z"
          fill="black"
        />
      </mask>
      <path
        d="M79 158C122.63 158 158 122.63 158 79C158 35.3695 122.63 0 79 0C35.3695 0 0 35.3695 0 79C0 122.63 35.3695 158 79 158Z"
        fill="currentColor"
        mask={`url(#${mask})`}
      />
    </svg>
  )
}

export function CiSponsor() {
  return (
    <section className="ds-rail-sec" aria-labelledby="ds-ci-title">
      <h2 id="ds-ci-title" className="ds-group-title">
        CI sponsor
      </h2>
      <a href={CI_URL} rel="noreferrer" className="ds-ci" aria-label="Namespace">
        <NamespaceLogo width={120} />
      </a>
      <p className="ds-ci-note">CI runs on Namespace.</p>
    </section>
  )
}

/** A site link marked `aria-current="page"` while its page is on screen, whatever the query. */
function NavLink({ to, ...rest }: { to: string; className?: string; children?: ReactNode } & Record<string, unknown>) {
  const { path } = useRoute()
  const active = path.replace(/\/+$/, '') === to.split(/[?#]/)[0].replace(/\/+$/, '')
  return <Link to={to} {...rest} aria-current={active ? 'page' : undefined} />
}

/** hamur's two products, as the section switch draws them: the components here, the server framework on its own site. */
function ProductSwitch() {
  return (
    <nav className="ds-switch" aria-label="Product">
      <Link to="/" className="ds-switch-tab" aria-current="true">
        <span className="ds-switch-label">Components</span>
        <span className="ds-switch-sub">Headless UI</span>
      </Link>
      <a href={SERVER_URL} className="ds-switch-tab">
        <span className="ds-switch-label">Server</span>
        <span className="ds-switch-sub">server.hamur.dev</span>
      </a>
    </nav>
  )
}

function DocsFooter() {
  return (
    <footer className="ds-footer">
      <span>MIT licensed. Built on Base UI.</span>
      <span className="ds-footer-links">
        <a href={SERVER_URL}>Server</a>
        <a href={GITHUB_URL}>GitHub</a>
        <a href={DISCORD_URL}>Discord</a>
        <a href="https://x.com/productdevbook">X</a>
        <a href="https://bsky.app/profile/productdevbook.com">Bluesky</a>
        <NavLink to="/privacy">Privacy</NavLink>
        <NavLink to="/brand">Brand</NavLink>
        <a href="/fonts/PaperMono-OFL.txt">Fonts</a>
      </span>
    </footer>
  )
}

/* Icons, from the boards. */

const SEARCH_ICON = (
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
const CHEVRON_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M3 4.5l3 3 3-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
const CHECK_ICON = (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M3.5 8.5l3 3 6-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
const DISCORD_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19.3 5.3A17 17 0 0 0 15 4l-.5 1.1a15.6 15.6 0 0 0-5 0L9 4a17 17 0 0 0-4.3 1.3C2 9.4 1.2 13.4 1.6 17.3A17.2 17.2 0 0 0 6.9 20l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 10.6 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8a17.1 17.1 0 0 0 5.3-2.7c.5-4.5-.8-8.5-3.1-12Zm-11 9.6c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm7.4 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z" fill="currentColor" />
  </svg>
)
const GITHUB_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
const MOON_ICON = (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
  </svg>
)
const SUN_ICON = (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7" />
    <path
      d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
)
const MENU_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M4 7h16M4 12h16M4 17h16"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
)
const CLOSE_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)
const HEART_ICON = (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M8 13.5S2.5 10.2 2.5 6.3A2.8 2.8 0 0 1 8 5a2.8 2.8 0 0 1 5.5 1.3C13.5 10.2 8 13.5 8 13.5z"
      fill="none"
      stroke="var(--accent)"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
)
/** A circle with a mark: Report an issue, Report a difference (the boards draw both the same). */
const ISSUE_DRAWING = (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path d="M8 5.5v3M8 10.5v.01" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
)
const LINK_ICONS: Record<NonNullable<RailLink['icon']>, ReactNode> = {
  chat: (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.3 5.3A17 17 0 0 0 15 4l-.5 1.1a15.6 15.6 0 0 0-5 0L9 4a17 17 0 0 0-4.3 1.3C2 9.4 1.2 13.4 1.6 17.3A17.2 17.2 0 0 0 6.9 20l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 10.6 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8a17.1 17.1 0 0 0 5.3-2.7c.5-4.5-.8-8.5-3.1-12Zm-11 9.6c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm7.4 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z" fill="currentColor" />
    </svg>
  ),
  code: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  list: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 4h10M3 8h10M3 12h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  star: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M8 2.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7L8 10.6l-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  ),
  chart: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 13V3M3 13h10M6 10V7M9 10V5M12 10V8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  info: ISSUE_DRAWING,
  issue: ISSUE_DRAWING,
  edit: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M11 2.5l2.5 2.5L6 12.5H3.5V10z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  ),
  link: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M6.5 9.5l3-3M7 4.5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1M9 11.5l-1 1A2.5 2.5 0 0 1 4.5 9l1-1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
}
