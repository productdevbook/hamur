// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SECTION_NAV_ACTIVE_WARNING,
  SECTION_NAV_HREF_WARNING,
  SECTION_NAV_LINK_NAME_WARNING,
  SECTION_NAV_ROOT_NAME_WARNING,
} from '@hamur/ui-core'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { createNavs, tick } from './section-nav-fixture'

const press = (name: string, init: KeyboardEventInit = {}) =>
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )
const focusText = () => document.activeElement?.textContent

const SECTIONS = [
  { text: 'Code', active: true },
  { text: 'Issues' },
  { text: 'Pulls' },
  { text: 'Settings' },
]

let navs: ReturnType<typeof createNavs>
let warnings: string[]

beforeEach(() => {
  navs = createNavs()
  warnings = []
  resetWarnings()
  vi.spyOn(console, 'warn').mockImplementation((message: string) => {
    warnings.push(message)
  })
})
afterEach(() => {
  navs.unmountAll()
  vi.restoreAllMocks()
})

const hasWarning = (message: string) => warnings.some((each) => each.includes(message))

describe('the active Link', () => {
  it('marks the Link and its Item, and no other', () => {
    const { links } = navs.nav(SECTIONS)
    expect(links[0].anchor.getAttribute('aria-current')).toBe('page')
    expect(links[0].anchor.hasAttribute('data-active')).toBe(true)
    expect(links[0].item.hasAttribute('data-active')).toBe(true)
    expect(links[1].anchor.hasAttribute('aria-current')).toBe(false)
    expect(links[1].anchor.hasAttribute('data-active')).toBe(false)
    expect(links[1].item.hasAttribute('data-active')).toBe(false)
  })

  it('follows a change', () => {
    const { links } = navs.nav(SECTIONS)
    links[0].setActive(false)
    links[2].setActive(true)
    expect(links[0].anchor.hasAttribute('aria-current')).toBe(false)
    expect(links[0].item.hasAttribute('data-active')).toBe(false)
    expect(links[2].anchor.getAttribute('aria-current')).toBe('page')
    expect(links[2].item.hasAttribute('data-active')).toBe(true)
  })

  it.each([
    { given: 'location', expected: 'location' },
    { given: true, expected: 'true' },
    { given: undefined, expected: 'page' },
  ])('gives way to an aria-current of $given', ({ given, expected }) => {
    const { links } = navs.nav([{ active: true, 'aria-current': given as string }])
    expect(links[0].anchor.getAttribute('aria-current')).toBe(expected)
    expect(links[0].anchor.hasAttribute('data-active')).toBe(true)
  })
})

describe('the Indicator', () => {
  it('is hidden from assistive technology, and from view until it is measured', () => {
    const { bar } = navs.nav(SECTIONS)
    expect(bar.getAttribute('role')).toBe('presentation')
    expect(bar.getAttribute('aria-hidden')).toBe('true')
    expect(bar.hasAttribute('hidden')).toBe(true)
  })
})

describe('the keys', () => {
  it('moves along the Links with no wrap and leaves each a tab stop', () => {
    const { links } = navs.nav(SECTIONS)
    links[0].anchor.focus()
    expect(press('ArrowRight')).toBe(false)
    expect(focusText()).toBe('Issues')
    press('End')
    expect(focusText()).toBe('Settings')
    press('ArrowRight')
    expect(focusText()).toBe('Settings')
    press('ArrowLeft')
    expect(focusText()).toBe('Pulls')
    press('Home')
    expect(focusText()).toBe('Code')
    expect(links.map(({ anchor }) => anchor.tabIndex)).toEqual([0, 0, 0, 0])
  })

  it('swaps Left and Right from right to left', () => {
    const { root, links } = navs.nav(SECTIONS)
    root.style.direction = 'rtl'
    links[1].anchor.focus()
    press('ArrowLeft')
    expect(focusText()).toBe('Pulls')
    press('ArrowRight')
    expect(focusText()).toBe('Issues')
  })

  it.each([
    { key: 'ArrowRight', init: { ctrlKey: true } },
    { key: 'ArrowRight', init: { metaKey: true } },
    { key: 'ArrowRight', init: { altKey: true } },
    { key: 'End', init: { shiftKey: true } },
    { key: 'ArrowDown', init: {} },
    { key: ' ', init: {} },
  ])('leaves "$key" with $init to the page', ({ key, init }) => {
    const { links } = navs.nav(SECTIONS)
    links[1].anchor.focus()
    expect(press(key, init)).toBe(true)
    expect(focusText()).toBe('Issues')
  })

  it('does nothing with navigationKeys off', () => {
    const { links } = navs.nav(SECTIONS, { options: { navigationKeys: false } })
    links[0].anchor.focus()
    expect(press('ArrowRight')).toBe(true)
    expect(focusText()).toBe('Code')
  })

  it('skips hidden Items and reaches the trigger of the others', () => {
    const { links, list, bar } = navs.nav(SECTIONS)
    const more = document.createElement('li')
    more.innerHTML = '<button type="button">More</button>'
    list.insertBefore(more, bar)
    links[2].item.hidden = true
    links[3].item.hidden = true
    links[1].anchor.focus()
    press('ArrowRight')
    expect(focusText()).toBe('More')
    press('ArrowLeft')
    expect(focusText()).toBe('Issues')
  })

  it('finds the Items inside an element that wraps them', () => {
    const { links, list } = navs.nav(SECTIONS)
    const wrapper = document.createElement('div')
    wrapper.append(...links.map(({ item }) => item))
    list.prepend(wrapper)
    links[0].anchor.focus()
    press('ArrowRight')
    expect(focusText()).toBe('Issues')
    press('End')
    expect(focusText()).toBe('Settings')
  })
})

describe('the development warnings', () => {
  it('has none for a named nav with one active Link', async () => {
    navs.nav(SECTIONS)
    await tick()
    expect(warnings).toEqual([])
  })

  it('warns about a second active Link, also a later one', async () => {
    const { links } = navs.nav(SECTIONS)
    await tick()
    expect(hasWarning(SECTION_NAV_ACTIVE_WARNING)).toBe(false)
    links[1].setActive(true)
    await tick()
    expect(hasWarning(SECTION_NAV_ACTIVE_WARNING)).toBe(true)
  })

  it('does not count the active Link of another nav', async () => {
    navs.nav(SECTIONS)
    navs.nav(SECTIONS)
    await tick()
    expect(hasWarning(SECTION_NAV_ACTIVE_WARNING)).toBe(false)
  })

  it('warns about a Root with no name', async () => {
    navs.nav(SECTIONS, { named: false })
    await tick()
    expect(hasWarning(SECTION_NAV_ROOT_NAME_WARNING)).toBe(true)
  })

  it('warns about an anchor with no href', async () => {
    navs.nav([{ href: null }])
    await tick()
    expect(hasWarning(SECTION_NAV_HREF_WARNING)).toBe(true)
  })

  it('warns about a Link with neither text nor a label', async () => {
    navs.nav([{ text: '', 'aria-label': 'Code' }])
    await tick()
    expect(hasWarning(SECTION_NAV_LINK_NAME_WARNING)).toBe(false)
    navs.nav([{ text: '' }])
    await tick()
    expect(hasWarning(SECTION_NAV_LINK_NAME_WARNING)).toBe(true)
  })
})
