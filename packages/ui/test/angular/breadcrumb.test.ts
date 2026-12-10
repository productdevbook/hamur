import { afterEach, describe, expect, it } from 'vitest'
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../../angular/breadcrumb/breadcrumb.ts'
import * as styles from '../../styles/breadcrumb.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Breadcrumb', () => {
  itRendersParts([
    {
      name: 'Breadcrumb',
      imports: [Breadcrumb],
      template: `<nav uiBreadcrumb class="mt-7"></nav>`,
      slot: 'breadcrumb',
      tag: 'nav',
      className: '',
    },
    {
      name: 'BreadcrumbList',
      imports: [BreadcrumbList],
      template: `<ol uiBreadcrumbList class="mt-7"></ol>`,
      slot: 'breadcrumb-list',
      tag: 'ol',
      className: styles.breadcrumbListClassName,
    },
    {
      name: 'BreadcrumbItem',
      imports: [BreadcrumbItem],
      template: `<li uiBreadcrumbItem class="mt-7"></li>`,
      slot: 'breadcrumb-item',
      tag: 'li',
      className: styles.breadcrumbItemClassName,
    },
    {
      name: 'BreadcrumbLink',
      imports: [BreadcrumbLink],
      template: `<a uiBreadcrumbLink href="#" class="mt-7">Home</a>`,
      slot: 'breadcrumb-link',
      tag: 'a',
      className: styles.breadcrumbLinkClassName,
    },
    {
      name: 'BreadcrumbPage',
      imports: [BreadcrumbPage],
      template: `<span uiBreadcrumbPage class="mt-7"></span>`,
      slot: 'breadcrumb-page',
      tag: 'span',
      className: styles.breadcrumbPageClassName,
    },
    {
      name: 'BreadcrumbSeparator',
      imports: [BreadcrumbSeparator],
      template: `<li uiBreadcrumbSeparator class="mt-7"></li>`,
      slot: 'breadcrumb-separator',
      tag: 'li',
      className: styles.breadcrumbSeparatorClassName,
    },
    {
      name: 'BreadcrumbEllipsis',
      imports: [BreadcrumbEllipsis],
      template: `<span uiBreadcrumbEllipsis class="mt-7"></span>`,
      slot: 'breadcrumb-ellipsis',
      tag: 'span',
      className: styles.breadcrumbEllipsisClassName,
    },
  ])

  it('labels the nav "breadcrumb" and marks the page as the current one, as text with no link role', async () => {
    await renderTemplate(
      [Breadcrumb, BreadcrumbPage],
      `<nav uiBreadcrumb><span uiBreadcrumbPage>Settings</span></nav>`,
    )
    expect(slot('breadcrumb')!.getAttribute('aria-label')).toBe('breadcrumb')
    const page = slot('breadcrumb-page')!
    expect(page.getAttribute('aria-current')).toBe('page')
    expect(page.hasAttribute('aria-disabled')).toBe(false)
    expect(page.hasAttribute('role')).toBe(false)
  })

  it('gets the link slot from useRender on the element the template writes', async () => {
    await renderTemplate([BreadcrumbLink], `<button uiBreadcrumbLink type="button">Home</button>`)
    const link = slot('breadcrumb-link')!
    expect(link.tagName).toBe('BUTTON')
    expect(link.classList).toContain('hover:text-foreground')
  })

  it('shows a hidden chevron unless the separator has content', async () => {
    await renderTemplate(
      [BreadcrumbSeparator],
      `<ol>
        <li uiBreadcrumbSeparator></li>
        <li uiBreadcrumbSeparator data-testid="custom">/</li>
      </ol>`,
    )
    const separator = slot('breadcrumb-separator')!
    expect(separator.getAttribute('aria-hidden')).toBe('true')
    expect(separator.getAttribute('role')).toBe('presentation')
    const icon = separator.querySelector('svg')!
    expect(icon.namespaceURI).toBe('http://www.w3.org/2000/svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.breadcrumbSeparatorIconClassName)
    expect(icon.querySelector('path')!.getAttribute('d')).toBe('m9 18 6-6-6-6')
    const custom = document.querySelector('[data-testid="custom"]')!
    expect(custom.querySelector('svg')).toBe(null)
    expect(custom.textContent!.trim()).toBe('/')
  })

  it('gives the ellipsis a hidden icon and a visually hidden "More"', async () => {
    await renderTemplate([BreadcrumbEllipsis], `<span uiBreadcrumbEllipsis></span>`)
    const ellipsis = slot('breadcrumb-ellipsis')!
    expect(ellipsis.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    const label = ellipsis.querySelector('span')!
    expect(label.className).toBe(styles.breadcrumbEllipsisLabelClassName)
    expect(label.textContent).toBe('More')
  })
})
