import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from '../src/pagination'
import { flush, render, screen } from './helpers'

const sequence = () =>
  Array.from(document.querySelectorAll('[data-entry]'))
    .map((entry) => entry.textContent)
    .join(' ')

describe('Pagination smoke', () => {
  it('renders the range from the Collection template and moves with Next', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Pagination],
      template: `<nav
        hamurPaginationRoot
        [totalPages]="10"
        [defaultValue]="5"
        (valueChange)="onValueChange($event)"
      >
        <button hamurPaginationPrevious></button>
        <ng-template hamurPaginationCollection let-entry>
          @if (entry.type === 'page') {
            <button hamurPaginationItem [value]="entry.value" data-entry>{{ entry.value }}</button>
          } @else {
            <span hamurPaginationEllipsis data-entry></span>
          }
        </ng-template>
        <button hamurPaginationNext></button>
        <span hamurPaginationValue data-testid="value"></span>
      </nav>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    expect(screen.getByRole('navigation', { name: 'Pagination' })).not.toBe(null)
    expect(sequence()).toBe('1 … 4 5 6 … 10')
    const ellipses = Array.from(document.querySelectorAll('span[data-entry]'))
    expect(ellipses.map((ellipsis) => ellipsis.getAttribute('data-position'))).toEqual([
      'start',
      'end',
    ])
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page')

    const six = screen.getByRole('button', { name: 'Page 6' })
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe(6)
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('next-press')
    expect(sequence()).toBe('1 … 5 6 7 … 10')
    expect(screen.getByRole('button', { name: 'Page 6' })).toBe(six)
    expect(six).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('value').textContent).toBe('Page 6 of 10')
  })

  it('renders links with getPageHref', async () => {
    @Component({
      imports: [Pagination],
      template: `<nav hamurPaginationRoot [totalPages]="3" [getPageHref]="href">
        <a hamurPaginationPrevious></a>
        <ng-template hamurPaginationCollection let-entry>
          @if (entry.type === 'page') {
            <a hamurPaginationItem [value]="entry.value">{{ entry.value }}</a>
          }
        </ng-template>
        <a hamurPaginationNext></a>
      </nav>`,
    })
    class Host {
      href = (page: number) => `?page=${page}`
    }
    await render(Host)
    expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute('href', '?page=2')
    expect(screen.getByRole('link', { name: 'Next page' })).toHaveAttribute('rel', 'next')
    const previous = screen.getByRole('link', { name: 'Previous page' })
    expect(previous).not.toHaveAttribute('href')
    expect(previous).toHaveAttribute('aria-disabled', 'true')
  })
})
