/** The column beside an article: its contents, its links, the sponsors. */
import { TableOfContents } from '@hamur/ui-react/table-of-contents'
import type { ReactNode } from 'react'
import sponsorsData from '../../../../scripts/ui/reports/sponsors.json'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { CI_URL, X_URL } from '../lib/urls'
import { NamespaceLogo } from './NamespaceLogo'

/** An entry of "On this page". `depth: 1` indents it under the one before. */
export interface TocItem {
  /** The section's id, without `#`. */
  id: string
  label: string
  depth?: 0 | 1
}

/** A link under the contents. */
export interface RailLink {
  href: string
  label: string
}

const ORG = GITHUB_URL.replace('https://github.com/', '').split('/')[0]
const DEFAULT_LINKS: RailLink[] = [{ href: GITHUB_URL, label: 'Source on GitHub' }]

interface Sponsor {
  login: string
  name: string
  image: string
  url: string
}
const { sponsors, page: SPONSOR_PAGE } = sponsorsData as { sponsors: Sponsor[]; page: string }

export function Rail({
  toc = [],
  links = DEFAULT_LINKS,
  children,
}: {
  toc?: TocItem[]
  /** `DEFAULT_LINKS` when left out. */
  links?: RailLink[]
  /** More of the rail, between the links and the sponsors. */
  children?: ReactNode
}) {
  return (
    <aside className="ds-rail" aria-label="Page tools">
      <div className="ds-rail-in">
        {toc.length > 0 && <Toc items={toc} />}
        <ul className="ds-rail-links">
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} rel={link.href.startsWith('http') ? 'noreferrer' : undefined}>
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <a href={DISCORD_URL} rel="noreferrer">
              Chat on Discord
            </a>
          </li>
          <li>
            <a href={X_URL} rel="noreferrer">
              Follow on X
            </a>
          </li>
        </ul>
        {children}
        <section aria-labelledby="ds-sponsors-title">
          <h2 id="ds-sponsors-title">Sponsors</h2>
          <ul className="ds-sponsors">
            {sponsors.map((s) => (
              <li key={s.login}>
                <a href={s.url} rel="noreferrer" title={s.name}>
                  <img src={s.image} alt={s.name} width="36" height="36" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
          <a
            className="ds-become"
            href={SPONSOR_PAGE || `https://github.com/sponsors/${ORG}`}
            rel="noreferrer"
          >
            Become a sponsor
          </a>
        </section>
        <section aria-labelledby="ds-ci-title">
          <h2 id="ds-ci-title">CI sponsor</h2>
          <a href={CI_URL} className="ds-ci" aria-label="Namespace">
            <NamespaceLogo width={120} />
          </a>
        </section>
      </div>
    </aside>
  )
}

function Toc({ items }: { items: TocItem[] }) {
  return (
    <TableOfContents.Root
      className="ds-toc"
      aria-labelledby="ds-toc-title"
      defaultValue={items[0]?.id ?? null}
    >
      <h2 id="ds-toc-title">On this page</h2>
      <TableOfContents.List>
        {items.map((item) => (
          <TableOfContents.Item key={item.id}>
            <TableOfContents.Link href={`#${item.id}`} data-depth={item.depth || undefined}>
              {item.label}
            </TableOfContents.Link>
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents.Root>
  )
}
