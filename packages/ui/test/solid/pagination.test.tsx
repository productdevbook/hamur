import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../../solid/pagination.tsx'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function links() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="pagination-link"]')]
}

describe('Pagination', () => {
  itRendersParts([
    {
      name: 'Pagination',
      Component: Pagination,
      slot: 'pagination',
      tag: 'nav',
      className: styles.paginationClassName,
    },
    {
      name: 'PaginationContent',
      Component: PaginationContent,
      slot: 'pagination-content',
      tag: 'ul',
      className: styles.paginationContentClassName,
    },
    {
      name: 'PaginationEllipsis',
      Component: PaginationEllipsis,
      slot: 'pagination-ellipsis',
      tag: 'span',
      className: styles.paginationEllipsisClassName,
    },
  ])

  it('labels the navigation "pagination" and renders items as <li>', async () => {
    await render(() => (
      <Pagination>
        <PaginationContent>
          <PaginationItem />
        </PaginationContent>
      </Pagination>
    ))
    expect(slot('pagination')!.getAttribute('aria-label')).toBe('pagination')
    expect(slot('pagination')!.getAttribute('role')).toBe('navigation')
    expect(slot('pagination-item')!.tagName).toBe('LI')
  })

  it.each([
    { isActive: false, variant: 'ghost' as const, current: null },
    { isActive: true, variant: 'outline' as const, current: 'page' },
  ])(
    'isActive=$isActive renders an <a> styled as a $variant icon Button',
    async ({ isActive, variant, current }) => {
      await render(() => (
        <PaginationLink href="#2" isActive={isActive} class="mt-7">
          2
        </PaginationLink>
      ))
      const [link] = links()
      expect(link.tagName).toBe('A')
      expect(link.getAttribute('href')).toBe('#2')
      expect(link.textContent).toBe('2')
      expect(link.getAttribute('aria-current')).toBe(current)
      expect(link.className).toBe(cn(buttonVariants({ variant, size: 'icon', className: 'mt-7' })))
      // Set by the Base UI Button on a non-native button (`nativeButton={false}`), as in shadcn.
      expect(link.getAttribute('role')).toBe('button')
    },
  )

  it('marks the active link with data-active', async () => {
    await render(() => (
      <>
        <PaginationLink href="#1" />
        <PaginationLink href="#2" isActive />
        <PaginationLink href="#3" isActive={false} />
      </>
    ))
    const [unset, active, inactive] = links()
    expect(unset.hasAttribute('data-active')).toBe(false)
    // As React writes a boolean data attribute.
    expect(active.getAttribute('data-active')).toBe('true')
    expect(inactive.getAttribute('data-active')).toBe('false')
  })

  it("calls the link's onClick, which the Base UI Button chains with its own", async () => {
    const onClick = vi.fn()
    await render(() => <PaginationLink href="#3" onClick={onClick} />)
    await interact(() => links()[0].click())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each([
    {
      name: 'PaginationPrevious',
      Component: PaginationPrevious,
      label: 'Go to previous page',
      text: 'Previous',
      icon: 'inline-start',
      className: styles.paginationPreviousClassName,
    },
    {
      name: 'PaginationNext',
      Component: PaginationNext,
      label: 'Go to next page',
      text: 'Next',
      icon: 'inline-end',
      className: styles.paginationNextClassName,
    },
  ])(
    '$name is a default-size link named "$label" with its text and chevron',
    async ({ Component, label, text, icon, className }) => {
      await render(() => <Component href="#" />)
      const [link] = links()
      expect(link.getAttribute('aria-label')).toBe(label)
      expect(link.className).toBe(
        cn(buttonVariants({ variant: 'ghost', size: 'default' }), className),
      )
      expect(link.querySelector('span')!.textContent).toBe(text)
      expect(link.querySelector('span')!.className).toBe(styles.paginationLabelClassName)
      const svg = link.querySelector('svg')!
      expect(svg.getAttribute('data-icon')).toBe(icon)
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('class')).toBe(styles.paginationIconClassName)
    },
  )

  it('lets PaginationPrevious take another text', async () => {
    await render(() => <PaginationPrevious href="#" text="Back" />)
    expect(links()[0].textContent).toBe('Back')
  })

  it('hides the ellipsis and names it "More pages" for screen readers', async () => {
    await render(() => <PaginationEllipsis />)
    const ellipsis = slot('pagination-ellipsis')!
    expect(ellipsis.getAttribute('aria-hidden')).toBe('true')
    expect(ellipsis.querySelector('.sr-only')!.textContent).toBe('More pages')
  })
})
