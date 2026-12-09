import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/breadcrumb.ts'
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../../svelte/breadcrumb'
import RenderFixture from './fixtures/RenderFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { content, itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

describe('Breadcrumb', () => {
  itRendersParts([
    { name: 'Breadcrumb', Component: Breadcrumb, slot: 'breadcrumb', tag: 'nav', className: '' },
    {
      name: 'BreadcrumbList',
      Component: BreadcrumbList,
      slot: 'breadcrumb-list',
      tag: 'ol',
      className: styles.breadcrumbListClassName,
    },
    {
      name: 'BreadcrumbItem',
      Component: BreadcrumbItem,
      slot: 'breadcrumb-item',
      tag: 'li',
      className: styles.breadcrumbItemClassName,
    },
    {
      name: 'BreadcrumbLink',
      Component: BreadcrumbLink,
      slot: 'breadcrumb-link',
      tag: 'a',
      className: styles.breadcrumbLinkClassName,
    },
    {
      name: 'BreadcrumbPage',
      Component: BreadcrumbPage,
      slot: 'breadcrumb-page',
      tag: 'span',
      className: styles.breadcrumbPageClassName,
    },
    {
      name: 'BreadcrumbSeparator',
      Component: BreadcrumbSeparator,
      slot: 'breadcrumb-separator',
      tag: 'li',
      className: styles.breadcrumbSeparatorClassName,
    },
    {
      name: 'BreadcrumbEllipsis',
      Component: BreadcrumbEllipsis,
      slot: 'breadcrumb-ellipsis',
      tag: 'span',
      className: styles.breadcrumbEllipsisClassName,
    },
  ])

  it('labels the nav "breadcrumb" and marks the page as the current one, as text with no link role', async () => {
    await mount(Breadcrumb)
    await mount(BreadcrumbPage, { children: content('Settings') })
    expect(slot('breadcrumb')!.getAttribute('aria-label')).toBe('breadcrumb')
    const page = slot('breadcrumb-page')!
    expect(page.getAttribute('aria-current')).toBe('page')
    expect(page.hasAttribute('aria-disabled')).toBe(false)
    expect(page.hasAttribute('role')).toBe(false)
  })

  it('renders BreadcrumbLink through useRender: render replaces the <a> and keeps the slot', async () => {
    await mount(RenderFixture, { part: 'breadcrumb-link' })
    const link = slot('breadcrumb-link')!
    expect(link.tagName).toBe('BUTTON')
    expect(link.classList).toContain('hover:text-foreground')
    expect(link.textContent!.trim()).toBe('Home')
  })

  it('shows a hidden chevron that flips in RTL unless children are given', async () => {
    await mount(BreadcrumbSeparator)
    await mount(BreadcrumbSeparator, { 'data-testid': 'custom', children: content('/') })
    const separator = slot('breadcrumb-separator')!
    expect(separator.getAttribute('aria-hidden')).toBe('true')
    expect(separator.getAttribute('role')).toBe('presentation')
    const icon = separator.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.breadcrumbSeparatorIconClassName)
    const custom = document.querySelector('[data-testid="custom"]')!
    expect(custom.querySelector('svg')).toBe(null)
    expect(custom.textContent).toBe('/')
  })

  it('gives the ellipsis a hidden icon and a visually hidden "More"', async () => {
    await mount(BreadcrumbEllipsis)
    const ellipsis = slot('breadcrumb-ellipsis')!
    expect(ellipsis.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    const label = ellipsis.querySelector('span')!
    expect(label.className).toBe(styles.breadcrumbEllipsisLabelClassName)
    expect(label.textContent).toBe('More')
  })
})
