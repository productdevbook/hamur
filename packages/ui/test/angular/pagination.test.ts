import { afterEach, describe, expect, it } from 'vitest'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../../angular/pagination/pagination.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

function links() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="pagination-link"]')]
}

describe('Pagination', () => {
  itRendersParts([
    {
      name: 'Pagination',
      imports: [Pagination],
      template: `<nav uiPagination class="mt-7"></nav>`,
      slot: 'pagination',
      tag: 'nav',
      className: styles.paginationClassName,
    },
    {
      name: 'PaginationContent',
      imports: [PaginationContent],
      template: `<ul uiPaginationContent class="mt-7"></ul>`,
      slot: 'pagination-content',
      tag: 'ul',
      className: styles.paginationContentClassName,
    },
    {
      name: 'PaginationEllipsis',
      imports: [PaginationEllipsis],
      template: `<span uiPaginationEllipsis class="mt-7"></span>`,
      slot: 'pagination-ellipsis',
      tag: 'span',
      className: styles.paginationEllipsisClassName,
    },
  ])

  it('labels the navigation "pagination" and renders items as <li>', async () => {
    await renderTemplate(
      [Pagination, PaginationContent, PaginationItem],
      `<nav uiPagination><ul uiPaginationContent><li uiPaginationItem></li></ul></nav>`,
    )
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
      await renderTemplate(
        [PaginationLink],
        `<a uiPaginationLink href="#2" [isActive]="${isActive}" class="mt-7">2</a>`,
      )
      const [link] = links()
      expect(link.tagName).toBe('A')
      expect(link.getAttribute('href')).toBe('#2')
      expect(link.getAttribute('aria-current')).toBe(current)
      expect(classes(link)).toEqual(
        classesOf(cn(buttonVariants({ variant, size: 'icon', className: 'mt-7' }))),
      )
      // Set by the Base UI Button on a non-native button (`nativeButton` false), as in shadcn.
      expect(link.getAttribute('role')).toBe('button')
    },
  )

  it('marks the active link with data-active', async () => {
    await renderTemplate(
      [PaginationLink],
      `<a uiPaginationLink href="#1"></a><a uiPaginationLink href="#2" isActive></a>`,
    )
    const [inactive, active] = links()
    expect(inactive.hasAttribute('data-active')).toBe(false)
    expect(active.getAttribute('data-active')).toBe('true')
  })

  it.each([
    {
      name: 'PaginationPrevious',
      part: PaginationPrevious,
      selector: 'uiPaginationPrevious',
      label: 'Go to previous page',
      text: 'Previous',
      icon: 'inline-start',
      className: styles.paginationPreviousClassName,
    },
    {
      name: 'PaginationNext',
      part: PaginationNext,
      selector: 'uiPaginationNext',
      label: 'Go to next page',
      text: 'Next',
      icon: 'inline-end',
      className: styles.paginationNextClassName,
    },
  ])(
    '$name is a default-size link named "$label" with its text and chevron',
    async ({ part, selector, label, text, icon, className }) => {
      await renderTemplate([part], `<a ${selector} href="#"></a>`)
      const [link] = links()
      expect(link.getAttribute('aria-label')).toBe(label)
      expect(link.getAttribute('role')).toBe('button')
      expect(classes(link)).toEqual(
        classesOf(cn(buttonVariants({ variant: 'ghost', size: 'default' }), className)),
      )
      expect(link.querySelector('span')!.textContent).toBe(text)
      expect(link.querySelector('span')!.className).toBe(styles.paginationLabelClassName)
      const svg = link.querySelector('svg')!
      expect(svg.getAttribute('data-icon')).toBe(icon)
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('class')).toBe(styles.paginationIconClassName)
    },
  )

  it('lets PaginationPrevious take another text and label', async () => {
    await renderTemplate(
      [PaginationPrevious],
      `<a uiPaginationPrevious href="#" text="Back" aria-label="Back a page"></a>`,
    )
    const [link] = links()
    expect(link.textContent!.trim()).toBe('Back')
    expect(link.getAttribute('aria-label')).toBe('Back a page')
  })

  it('hides the ellipsis and names it "More pages" for screen readers', async () => {
    await renderTemplate([PaginationEllipsis], `<span uiPaginationEllipsis></span>`)
    const ellipsis = slot('pagination-ellipsis')!
    expect(ellipsis.getAttribute('aria-hidden')).toBe('true')
    expect(ellipsis.querySelector('.sr-only')!.textContent).toBe('More pages')
  })
})
