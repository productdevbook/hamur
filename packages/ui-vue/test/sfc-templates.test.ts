// Parts used from compiled single-file component templates (`test/sfc/*.vue`), not `h()`: the
// compiler wraps every slot in `withCtx`, whose function declares no parameters, and a template ref
// on a component holds the component's instance, not its element.
import { createApp } from 'vue'
import type { Component } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'

import ComboboxListItemSlot from './sfc/ComboboxListItemSlot.vue'
import ComboboxListContentSlot from './sfc/ComboboxListContentSlot.vue'
import ComboboxChipsAnchor from './sfc/ComboboxChipsAnchor.vue'
import PopoverInstanceAnchor from './sfc/PopoverInstanceAnchor.vue'
import PortalInstanceContainer from './sfc/PortalInstanceContainer.vue'
import PopoverInstanceFocus from './sfc/PopoverInstanceFocus.vue'
import TreegridNested from './sfc/TreegridNested.vue'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
  vi.restoreAllMocks()
})

function mount(root: Component) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(root)
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

/** jsdom has no layout: gives the elements with this test id a 123px-wide box. */
function sizeByTestId(testId: string) {
  const original = HTMLElement.prototype.getBoundingClientRect
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.getAttribute('data-testid') === testId) {
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 123,
        bottom: 20,
        width: 123,
        height: 20,
      } as DOMRect
    }
    return original.call(this)
  })
}

describe('Combobox.List in a template', () => {
  it('renders the `item` slot once for each item, as the function child', async () => {
    mount(ComboboxListItemSlot)
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Apple',
      'Banana',
      'Cherry',
    ])
  })

  it('renders the default slot once, as children', async () => {
    mount(ComboboxListContentSlot)
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Apple',
      'Banana',
      'Cherry',
    ])
  })
})

describe('a component instance where an element is accepted', () => {
  it("positions a Popover against the instance's element", async () => {
    sizeByTestId('anchor-box')
    mount(PopoverInstanceAnchor)
    const positioner = await screen.findByTestId('positioner')
    await waitFor(() => expect(positioner.style.getPropertyValue('--anchor-width')).toBe('123px'))
  })

  it('positions a Combobox against the chips part held by a template ref', async () => {
    sizeByTestId('chips')
    mount(ComboboxChipsAnchor)
    const positioner = await screen.findByTestId('positioner')
    await waitFor(() => expect(positioner.style.getPropertyValue('--anchor-width')).toBe('123px'))
  })

  it("portals into the instance's element", async () => {
    mount(PortalInstanceContainer)
    const popup = await screen.findByTestId('popup')
    await waitFor(() => expect(screen.getByTestId('anchor-box')).toContainElement(popup))
  })

  it("focuses the instance's element that initialFocus returns", async () => {
    mount(PopoverInstanceFocus)
    const trigger = screen.getByTestId('trigger')
    expect(document.activeElement).not.toBe(screen.queryByTestId('focus-target'))
    trigger.click()
    const target = await screen.findByTestId('focus-target')
    await waitFor(() => expect(document.activeElement).toBe(target))
  })
})

const rowIds = (host: HTMLElement) =>
  [...host.querySelectorAll('tbody > tr[data-testid^="row-"]')].map((row) =>
    row.getAttribute('data-testid'),
  )
const treegridRow = (value: string) => screen.getByTestId(`row-${value}`)

describe('Treegrid body slot', () => {
  it('renders the visible rows with their level and expansion from the template', async () => {
    const host = mount(TreegridNested)
    await waitFor(() => expect(rowIds(host)).toEqual(['row-src', 'row-app', 'row-lib', 'row-docs']))
    expect(treegridRow('src')).toHaveAttribute('aria-level', '1')
    expect(treegridRow('app')).toHaveAttribute('aria-level', '2')
    expect(treegridRow('lib')).toHaveAttribute('aria-level', '2')
    expect(treegridRow('src')).toHaveAttribute('aria-expanded', 'true')
    expect(treegridRow('lib')).toHaveAttribute('aria-expanded', 'false')
    expect(treegridRow('app')).not.toHaveAttribute('aria-expanded')
    expect(treegridRow('docs')).not.toHaveAttribute('aria-expanded')
    expect(treegridRow('lib')).toHaveAttribute('data-index', '2')
  })

  it('shows the children of a row after its toggle is pressed', async () => {
    const host = mount(TreegridNested)
    await waitFor(() => expect(rowIds(host)).toHaveLength(4))
    screen.getByTestId('toggle-lib').click()
    await waitFor(() =>
      expect(rowIds(host)).toEqual(['row-src', 'row-app', 'row-lib', 'row-util', 'row-docs']),
    )
    expect(treegridRow('util')).toHaveAttribute('aria-level', '3')
    expect(screen.getByTestId('row-lib')).toHaveAttribute('aria-expanded', 'true')
  })
})
