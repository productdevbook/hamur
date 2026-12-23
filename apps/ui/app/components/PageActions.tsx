/**
 * A page's actions beside its title: Copy page with its menu (View as Markdown, Open on GitHub),
 * the page's own links, then the previous and next component on a component's page.
 */
import { Menu } from '@hamur/ui-react/menu'
import type { ReactNode } from 'react'
import { Icon } from './icons'
import { CopyButton } from './parts'

export interface PageLink {
  href: string
  label: string
}

/** Opens the text in a new tab as plain text (the old View as Markdown). */
function openAsText(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function PageActions({
  markdown,
  github,
  prev,
  next,
  children,
}: {
  /** The page as Markdown in the page's framework, built when asked. */
  markdown: () => string
  /** The page's source on GitHub, in the page's framework. */
  github?: string
  prev?: PageLink
  next?: PageLink
  /** The page's own links (`u-act`), before the previous and next. */
  children?: ReactNode
}) {
  return (
    <div className="u-acts" data-page-actions="">
      <span className="u-act-split">
        <CopyButton
          className="u-act"
          data-page-copy=""
          text={markdown}
          said="Page copied as Markdown"
        >
          Copy page
        </CopyButton>
        <Menu.Root modal={false}>
          <Menu.Trigger className="u-act" data-square="" aria-label="More page actions">
            <Icon name="chevron" size={18} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="ds-layer" align="end" sideOffset={6}>
              <Menu.Popup className="ds-menu">
                <Menu.Item className="ds-menu-item" onClick={() => openAsText(markdown())}>
                  View as Markdown
                </Menu.Item>
                {github && (
                  <Menu.LinkItem
                    className="ds-menu-item"
                    href={github}
                    target="_blank"
                    rel="noreferrer"
                    data-page-github=""
                  >
                    Open on GitHub
                  </Menu.LinkItem>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </span>
      {children}
      {prev && (
        <a
          className="u-act"
          data-square=""
          href={prev.href}
          rel="prev"
          aria-label={`Previous: ${prev.label}`}
          title={prev.label}
        >
          <Icon name="left" size={18} />
        </a>
      )}
      {next && (
        <a
          className="u-act"
          data-square=""
          href={next.href}
          rel="next"
          aria-label={`Next: ${next.label}`}
          title={next.label}
        >
          <Icon name="right" size={18} />
        </a>
      )}
    </div>
  )
}
