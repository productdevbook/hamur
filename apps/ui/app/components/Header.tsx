/** The site's header, and the menu that takes its place on a phone. */
import { Dialog } from '@hamur/ui-react/dialog'
import { Menu } from '@hamur/ui-react/menu'
import { Toggle } from '@hamur/ui-react/toggle'
import { Link, useRoute } from '@hamur/adapter-react'
import { useEffect, useState, type ReactNode } from 'react'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/shared'
import type { Chrome } from '../home/chrome'
import { inLang, langOf, LANGS } from '../home/lang'
import type { DocPage } from '../lib/pages'
import type { Area } from '../lib/nav'
import { UI_ON } from '../lib/nav'
import { useTheme } from '../lib/theme'
import { SERVER_URL } from '../lib/urls'
import { webFramework, type DocsFramework } from '../lib/web'
import { Icon } from './icons'
import { AHEAD } from './links'
import { Logo } from './Logo'
import { Search } from './Search'
import { useSectionLinks } from './Sections'

export interface HeaderProps {
  t: Chrome
  area: Area
  /** The page's address without its language, when it is translated. */
  path?: string
  framework: DocsFramework
  onFramework: (id: string) => void
  /** The component this page is about: the search's current item. */
  page: DocPage | null
  /** This page in the other of the two sections, parts and styled. */
  counterpart: string | null
  /** The sidebar's groups, repeated in the phone's menu. */
  side: ReactNode
}

interface MainLink {
  id: Area
  href: string
  label: string
  /** The section it opens, for the links that keep the reader's place. */
  section?: 'docs' | 'ui'
}

function useMainLinks({ t, area, framework, counterpart }: HeaderProps): MainLink[] {
  const to = useSectionLinks(area, framework.id, counterpart)
  return [
    { id: 'docs', href: to.docs, label: t.nav.docs, section: 'docs' },
    { id: 'components', href: to.components, label: t.nav.components },
    ...(UI_ON
      ? [{ id: 'styled', href: to.styled, label: t.nav.styled, section: 'ui' } as const]
      : []),
    { id: 'changelog', href: inLang(t.lang, '/changelog'), label: t.nav.changelog },
    { id: 'benchmarks', href: inLang(t.lang, '/benchmarks'), label: t.nav.benchmarks },
    { id: 'blog', href: inLang(t.lang, '/blog'), label: t.nav.blog },
  ]
}

export function Header(props: HeaderProps) {
  const { t, area, framework, onFramework } = props
  const [theme, toggleTheme] = useTheme()
  const links = useMainLinks(props)
  return (
    <header className="ds-head" data-on={area === 'home' ? '' : undefined}>
      <Logo href={inLang(t.lang, '/')} label={t.home} />
      <nav className="ds-seg" aria-label={t.nav.product}>
        <a href={inLang(t.lang, '/')} aria-current="true">
          UI
        </a>
        <a href={SERVER_URL}>Server</a>
      </nav>
      <nav className="ds-main-nav" aria-label={t.nav.label}>
        {links.map((link) => (
          <Link
            key={link.id}
            to={link.href}
            prefetchOn={AHEAD}
            data-area={link.id}
            data-section={link.section}
            aria-current={link.id === area ? 'page' : undefined}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <span className="ds-grow" />
      <Search current={props.page} fw={framework.id} label={t.nav.search} />
      <FrameworkMenu label={t.nav.framework} framework={framework} onChange={onFramework} />
      <Languages t={t} path={props.path} />
      <a href={GITHUB_URL} className="ds-icon ds-ext" aria-label="GitHub" rel="noreferrer">
        <Icon name="github" />
      </a>
      <a href={DISCORD_URL} className="ds-icon ds-ext" aria-label="Discord" rel="noreferrer">
        <Icon name="discord" />
      </a>
      <Toggle
        className="ds-icon"
        pressed={theme === 'dark'}
        onPressedChange={toggleTheme}
        aria-label={t.nav.theme}
      >
        <Icon name="theme" />
      </Toggle>
      <PhoneMenu {...props} links={links} />
    </header>
  )
}

function FrameworkMenu({
  label,
  framework,
  onChange,
}: {
  label: string
  framework: DocsFramework
  onChange: (id: string) => void
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="ds-fw" aria-label={`${label}: ${framework.label}`}>
        {framework.label}
        <Icon name="chevron" size={16} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="ds-layer" align="end" sideOffset={6} collisionPadding={12}>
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
                    <Icon name="check" size={16} />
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

/** Where a language goes: this page in it, or its home page from a page that is only in English. */
const languageHref = (code: (typeof LANGS)[number]['code'], path: string | undefined) =>
  inLang(code, path ?? '/')

const ENGLISH_ONLY = 'This page is in English only. A language opens its home page.'

function Languages({ t, path }: { t: Chrome; path?: string }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="ds-lang" data-k="languages">
        <span className="sr">
          {t.nav.language}: {langOf(t.lang).name}{' '}
        </span>
        {t.lang.toUpperCase()}
        <Icon name="chevron" size={16} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="ds-layer" align="end" sideOffset={6} collisionPadding={12}>
          <Menu.Popup className="ds-menu ds-langs">
            {LANGS.map(({ code, tag, name }) => (
              <Menu.LinkItem
                key={code}
                href={path === undefined && code === t.lang ? '' : languageHref(code, path)}
                lang={tag}
                hrefLang={tag}
                closeOnClick
                aria-current={code === t.lang ? 'true' : undefined}
                className="ds-menu-item"
              >
                {name}
              </Menu.LinkItem>
            ))}
            {path === undefined && <p className="ds-menu-note">{ENGLISH_ONLY}</p>}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function PhoneMenu({ t, area, path, side, links }: HeaderProps & { links: MainLink[] }) {
  const [open, setOpen] = useState(false)
  const route = useRoute()
  useEffect(() => setOpen(false), [route.fullPath])
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="ds-icon ds-narrow" data-k="menu" aria-label={t.nav.menu}>
        <Icon name="menu" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="ds-scrim" />
        <Dialog.Popup className="ds ds-sheet" aria-label="Navigation">
          <div className="ds-sheet-head">
            <Logo href={inLang(t.lang, '/')} label={t.home} />
            <Dialog.Close className="ds-icon" aria-label={t.nav.close}>
              <Icon name="close" />
            </Dialog.Close>
          </div>
          <div
            className="ds-nav"
            onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}
          >
            <nav aria-label={t.nav.label}>
              <h2>hamur</h2>
              <ul>
                {links.map((link) => (
                  <li key={link.id}>
                    <Link
                      to={link.href}
                      prefetchOn={AHEAD}
                      aria-current={link.id === area ? 'page' : undefined}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a href={SERVER_URL}>Hamur Server</a>
                </li>
                <li>
                  <a href={GITHUB_URL}>GitHub</a>
                </li>
                <li>
                  <a href={DISCORD_URL}>Discord</a>
                </li>
              </ul>
            </nav>
            {side}
            <nav aria-label={t.nav.language}>
              <h2>{t.nav.language}</h2>
              {path === undefined && <p className="ds-menu-note">{ENGLISH_ONLY}</p>}
              <ul>
                {LANGS.map(({ code, tag, name }) => (
                  <li key={code}>
                    <a
                      href={languageHref(code, path)}
                      lang={tag}
                      hrefLang={tag}
                      aria-current={code === t.lang ? 'true' : undefined}
                    >
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
