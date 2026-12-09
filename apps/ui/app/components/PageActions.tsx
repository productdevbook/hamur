/**
 * A component page's actions on its title row (owner, 2026-11-06: previous and next, copy as
 * Markdown, open on GitHub), for `/docs/:component` and `/ui/components/:name`: Copy page joined to
 * a menu (View as Markdown, Open on GitHub), then the previous and next component. The bottom pager
 * stays; this is the same pair, at the top.
 */
import { Button } from '@hamur/ui-react/button'
import { Menu } from '@hamur/ui-react/menu'
import type { ReactNode } from 'react'
import { Icon } from './icons'
import { useCopyText } from './LivePreview'
import '../lib/page-actions.css'

export interface PageLink {
  href: string
  label: string
}

const arrow = (d: string) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
)

/** Opens the text in a new tab as plain text (the old View as Markdown). */
function openAsText(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function PageTitle({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="pa-title">
      <h1 className="u-h1">{title}</h1>
      {children}
    </div>
  )
}

export function PageActions({
  markdown,
  github,
  prev,
  next,
}: {
  /** The page as Markdown in the page's framework, built when asked. */
  markdown: () => string
  /** The page's source on GitHub, in the page's framework. */
  github: string
  prev: PageLink
  next: PageLink
}) {
  const copy = useCopyText()
  return (
    <div className="u-row pa-actions" data-page-actions="">
      <div className="pa-split">
        <Button
          className="u-btn pa-btn"
          data-page-copy=""
          onClick={() => void copy(markdown(), 'Page copied as Markdown')}
        >
          Copy page
        </Button>
        <Menu.Root>
          <Menu.Trigger className="u-btn pa-btn pa-more" aria-label="More page actions">
            <Icon name="chevron" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="ds-layer" align="end" sideOffset={6}>
              <Menu.Popup className="ds-menu pa-menu">
                <Menu.Item className="ds-menu-item" onClick={() => openAsText(markdown())}>
                  View as Markdown
                </Menu.Item>
                <Menu.LinkItem
                  className="ds-menu-item"
                  href={github}
                  target="_blank"
                  rel="noreferrer"
                  data-page-github=""
                >
                  Open on GitHub
                </Menu.LinkItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <a
        className="u-btn pa-btn pa-icon"
        href={prev.href}
        rel="prev"
        aria-label={`Previous: ${prev.label}`}
        title={prev.label}
      >
        {arrow('M15 6l-6 6 6 6')}
      </a>
      <a
        className="u-btn pa-btn pa-icon"
        href={next.href}
        rel="next"
        aria-label={`Next: ${next.label}`}
        title={next.label}
      >
        {arrow('M9 6l6 6-6 6')}
      </a>
    </div>
  )
}
