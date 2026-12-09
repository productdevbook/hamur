import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Breadcrumb } from '../src/breadcrumb'
import { flush, render, screen } from './helpers'

const LEVELS = [
  { label: 'Home', href: '/' },
  { label: 'Docs', href: '/docs' },
  { label: 'Components', href: '/docs/components' },
  { label: 'Navigation', href: '/docs/components/navigation' },
  { label: 'Breadcrumb', href: '/docs/components/navigation/breadcrumb' },
]

const sequence = () =>
  Array.from(document.querySelectorAll('[data-entry]')).map((entry) => entry.textContent?.trim())

describe('Breadcrumb smoke', () => {
  it('names the landmark, marks the current page and hides the separators', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList data-testid="list">
          <li hamurBreadcrumbItem><a hamurBreadcrumbLink href="/">Home</a></li>
          <li hamurBreadcrumbSeparator data-testid="separator"></li>
          <li hamurBreadcrumbItem>
            <a hamurBreadcrumbLink href="/docs" [active]="true">Docs</a>
          </li>
          <li hamurBreadcrumbSeparator>›</li>
          <li hamurBreadcrumbItem><span hamurBreadcrumbPage data-testid="page">Props</span></li>
        </ol>
      </nav>`,
    })
    class Host {}
    await render(Host)

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).tagName).toBe('NAV')
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    const separator = screen.getByTestId('separator')
    expect(separator).toHaveAttribute('aria-hidden', 'true')
    expect(separator.textContent).toBe('/')
    expect(screen.getByText('›')).toHaveAttribute('aria-hidden', 'true')
    const docs = screen.getByRole('link', { name: 'Docs' })
    expect(docs).toHaveAttribute('aria-current', 'page')
    expect(docs).toHaveAttribute('data-active')
    expect(docs).toHaveAttribute('href', '/docs')
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
    const page = screen.getByTestId('page')
    expect(page).toHaveAttribute('aria-current', 'page')
    expect(page).not.toHaveAttribute('role')
    expect(page).not.toHaveAttribute('tabindex')
  })

  it('renders the Collection template per entry and follows maxItems and labels', async () => {
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot aria-label="Trail" [labels]="labels()">
        <ol hamurBreadcrumbList data-testid="list">
          <ng-template hamurBreadcrumbCollection [items]="levels" [maxItems]="maxItems()" let-entry>
            @if (entry.type === 'ellipsis' ? entry.start !== 0 : !entry.first) {
              <li hamurBreadcrumbSeparator></li>
            }
            @if (entry.type === 'item') {
              <li hamurBreadcrumbItem [attr.data-entry]="entry.key">
                @if (entry.last) {
                  <span hamurBreadcrumbPage>{{ entry.item.label }}</span>
                } @else {
                  <a hamurBreadcrumbLink [href]="entry.item.href">{{ entry.item.label }}</a>
                }
              </li>
            } @else {
              <li hamurBreadcrumbItem data-entry="ellipsis">
                <button type="button" [attr.aria-label]="entry.label">
                  <span hamurBreadcrumbEllipsis></span>
                </button>
              </li>
            }
          </ng-template>
        </ol>
      </nav>`,
    })
    class Host {
      levels = LEVELS
      maxItems = signal<number | undefined>(3)
      labels = signal<{ ellipsis?: string }>({})
    }
    const { component } = await render(Host)

    expect(screen.getByRole('navigation', { name: 'Trail' })).not.toHaveAttribute(
      'aria-label',
      'Breadcrumb',
    )
    expect(sequence()).toEqual(['Home', '…', 'Breadcrumb'])
    const children = Array.from(screen.getByTestId('list').children)
    expect(children.every((child) => child.tagName === 'LI')).toBe(true)
    expect(children.filter((child) => child.getAttribute('aria-hidden') === 'true')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Show hidden levels' })).not.toBe(null)
    expect(screen.getByText('Breadcrumb')).toHaveAttribute('aria-current', 'page')

    component.labels.set({ ellipsis: '{count} more' })
    await flush()
    expect(screen.getByRole('button', { name: '3 more' })).not.toBe(null)

    component.maxItems.set(undefined)
    await flush()
    expect(sequence()).toEqual(LEVELS.map((level) => level.label))
    expect(screen.queryByRole('button')).toBe(null)
  })

  it('warns once after render for a Separator li inside an Item, not for a span', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList>
          <li hamurBreadcrumbItem>
            <a hamurBreadcrumbLink href="/">Home</a>
            <span hamurBreadcrumbSeparator data-testid="span-separator"></span>
          </li>
          <li hamurBreadcrumbItem><span hamurBreadcrumbPage>Docs</span></li>
        </ol>
      </nav>`,
    })
    class SpanHost {}
    await render(SpanHost)
    expect(screen.getByTestId('span-separator')).toHaveAttribute('aria-hidden', 'true')
    expect(warn).not.toHaveBeenCalled()

    @Component({
      imports: [Breadcrumb],
      template: `<nav hamurBreadcrumbRoot>
        <ol hamurBreadcrumbList>
          <li hamurBreadcrumbItem>
            <a hamurBreadcrumbLink href="/">Home</a>
            <div><li hamurBreadcrumbSeparator></li></div>
          </li>
        </ol>
      </nav>`,
    })
    class LiHost {}
    await render(LiHost)
    await flush()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('Breadcrumb.Separator')
    warn.mockRestore()
  })
})
