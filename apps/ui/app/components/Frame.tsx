/**
 * What every site of hamur has around its pages: the bar, the phone's menu and the footer. A site
 * gives its links and its own controls; `Header` and `Footer` are the ones of this site.
 */
import { Dialog } from '@hamur/ui-react/dialog'
import { Toggle } from '@hamur/ui-react/toggle'
import { Link, useRoute } from '@hamur/adapter-react'
import { useEffect, useState, type ReactNode } from 'react'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { useTheme } from '../lib/theme'
import { X_URL } from '../lib/urls'
import { Icon } from './icons'
import { Logo, LogoArt } from './Logo'
import { AHEAD, NavLink } from './NavLink'

/** The logo's link: where it goes, and what it is called. */
export interface HomeLink {
  href: string
  label: string
  brand?: string
}

export interface BarLink {
  href: string
  label: string
  current?: boolean
  /** `data-area` and `data-section` of the link. */
  area?: string
  section?: string
}

export function Bar({
  on,
  home,
  products,
  links,
  labels,
  children,
  menu,
}: {
  /** The bar has the wall's color, over a page that starts with it. */
  on?: boolean
  home: HomeLink
  products: BarLink[]
  links: BarLink[]
  labels: { product: string; main: string; theme: string }
  /** The search and the menus. */
  children: ReactNode
  /** The phone's menu. */
  menu: ReactNode
}) {
  const [theme, toggleTheme] = useTheme()
  return (
    <header className="ds-head" data-on={on ? '' : undefined}>
      <Logo {...home} />
      <nav className="ds-seg" aria-label={labels.product}>
        {products.map((product) => (
          <a
            key={product.href}
            href={product.href}
            aria-current={product.current ? 'true' : undefined}
          >
            {product.label}
          </a>
        ))}
      </nav>
      <nav className="ds-main-nav" aria-label={labels.main}>
        {links.map((link) => {
          const props = {
            'data-area': link.area,
            'data-section': link.section,
            'aria-current': link.current ? ('page' as const) : undefined,
          }
          // `Link` marks the link of the page on screen, and a part of it is not the page.
          return link.href.includes('#') ? (
            <a key={link.href} href={link.href} {...props}>
              {link.label}
            </a>
          ) : (
            <Link key={link.area ?? link.href} to={link.href} prefetchOn={AHEAD} {...props}>
              {link.label}
            </Link>
          )
        })}
      </nav>
      <span className="ds-grow" />
      {children}
      <a href={GITHUB_URL} className="ds-icon ds-ext" aria-label="GitHub" rel="noreferrer">
        <Icon name="github" />
      </a>
      <a href={DISCORD_URL} className="ds-icon ds-ext" aria-label="Discord" rel="noreferrer">
        <Icon name="discord" />
      </a>
      <a href={X_URL} className="ds-icon ds-ext" aria-label="X" rel="noreferrer">
        <Icon name="x" />
      </a>
      <Toggle
        className="ds-icon"
        pressed={theme === 'dark'}
        onPressedChange={toggleTheme}
        aria-label={labels.theme}
      >
        <Icon name="theme" />
      </Toggle>
      {menu}
    </header>
  )
}

/** The menu that takes the bar's place on a phone: it closes when a link of it is followed. */
export function PhoneSheet({
  home,
  labels,
  children,
}: {
  home: HomeLink
  labels: { menu: string; close: string }
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const route = useRoute()
  useEffect(() => setOpen(false), [route.fullPath])
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="ds-icon ds-narrow" data-k="menu" aria-label={labels.menu}>
        <Icon name="menu" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="ds-scrim" />
        <Dialog.Popup className="ds ds-sheet" aria-label="Navigation">
          <div className="ds-sheet-head">
            <Logo {...home} />
            <Dialog.Close className="ds-icon" aria-label={labels.close}>
              <Icon name="close" />
            </Dialog.Close>
          </div>
          <div
            className="ds-nav"
            onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}
          >
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export type FootColumn = [title: string, links: [href: string, label: string][]]

export function Foot({
  about,
  columns,
  children,
}: {
  about: string
  columns: FootColumn[]
  /** More under the text, beside the columns. */
  children?: ReactNode
}) {
  return (
    <footer className="ds-foot">
      <div className="ds-foot-cols">
        <div>
          <LogoArt height={30} />
          <p>{about}</p>
          {children}
        </div>
        {columns.map(([title, links]) => (
          <div key={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(([href, label]) => (
                <li key={href}>
                  {/^https?:|\.\w+$/.test(href) ? (
                    <a href={href}>{label}</a>
                  ) : (
                    <NavLink to={href}>{label}</NavLink>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  )
}
