import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import { configure, screen, waitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import MenuDetachedFixture from './fixtures/MenuDetachedFixture.svelte'
import MenuFixture from './fixtures/MenuFixture.svelte'
import MenuOpenSubmenuFixture from './fixtures/MenuOpenSubmenuFixture.svelte'
import MenuViewportFixture from './fixtures/MenuViewportFixture.svelte'

// The first test of a cold worker pays for module evaluation.
configure({ asyncUtilTimeout: 4000 })

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render<Props extends Record<string, any>>(
  component: Component<Props>,
  props: Props = {} as Props,
) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  await tick()
  return { container }
}

const byId = (id: string) => screen.getByTestId(id)
const queryById = (id: string) => screen.queryByTestId(id)
const attr = (id: string, name: string) => byId(id).getAttribute(name)
const has = (id: string, name: string) => byId(id).hasAttribute(name)
const focused = (id: string) => () => expect(document.activeElement).toBe(byId(id))
const gone = (id: string) => () => expect(queryById(id)).toBe(null)

describe('Svelte Menu', () => {
  it('opens with a pointer press and closes on Escape', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    await render(MenuFixture, { root: { onOpenChange } })
    const trigger = byId('trigger')
    expect(queryById('popup')).toBe(null)
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await user.click(trigger)
    const popup = await screen.findByTestId('popup')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup.getAttribute('role')).toBe('menu')
    expect(popup.getAttribute('aria-labelledby')).toBe(trigger.id)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(attr('Apple', 'role')).toBe('menuitem')
    await waitFor(() => expect(document.activeElement).toBe(popup))

    await user.keyboard('{Escape}')
    await waitFor(gone('popup'))
    expect(onOpenChange.mock.calls[1][0]).toBe(false)
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
    await waitFor(focused('trigger'))
  })

  it('mounts the items with the popup, with no enter styles of their own', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    const styled: string[] = []
    const watch = new MutationObserver((records) => {
      for (const record of records) {
        const target = record.target as HTMLElement
        if (target.getAttribute('role') === 'menuitem') styled.push(record.attributeName!)
      }
    })
    watch.observe(document.body, {
      subtree: true,
      attributeFilter: ['data-starting-style', 'data-ending-style'],
    })
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    watch.disconnect()
    expect(byId('Apple').getAttribute('role')).toBe('menuitem')
    expect(styled).toEqual([])
  })

  it('opens with the keyboard and highlights the first item', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await screen.findByTestId('popup')
    await waitFor(focused('Apple'))
    expect(has('Apple', 'data-highlighted')).toBe(true)
    expect(attr('Apple', 'tabindex')).toBe('0')
    expect(attr('Banana', 'tabindex')).toBe('-1')
  })

  it('opens with ArrowDown on the trigger', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    byId('trigger').focus()
    await user.keyboard('{ArrowDown}')
    await screen.findByTestId('popup')
    await waitFor(focused('Apple'))
  })

  it('navigates the items with the arrow keys and loops', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('Apple'))
    for (const [key, next] of [
      ['{ArrowDown}', 'Banana'],
      ['{ArrowDown}', 'Cherry'],
      ['{ArrowDown}', 'Apple'],
      ['{ArrowUp}', 'Cherry'],
      ['{Home}', 'Apple'],
      ['{End}', 'Cherry'],
    ]) {
      await user.keyboard(key)
      await waitFor(focused(next))
    }
  })

  it('moves to the item that matches the typed text', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('Apple'))
    await user.keyboard('c')
    await waitFor(focused('Cherry'))
    await user.keyboard('{Escape}')
    await waitFor(gone('popup'))
  })

  it('closes when an item is clicked, and reports it', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onclick = vi.fn()
    await render(MenuFixture, {
      root: { onOpenChange },
      first: { onclick },
      second: { closeOnClick: false },
    })
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')

    await user.click(byId('Banana'))
    expect(queryById('popup')).not.toBe(null)

    await user.click(byId('Apple'))
    expect(onclick).toHaveBeenCalledTimes(1)
    await waitFor(gone('popup'))
    const closeCall = onOpenChange.mock.calls.at(-1)!
    expect(closeCall[0]).toBe(false)
    expect(closeCall[1].reason).toBe('item-press')
  })

  it('does not activate a disabled item', async () => {
    const user = userEvent.setup()
    const onclick = vi.fn()
    await render(MenuFixture, { first: { disabled: true, onclick } })
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')
    expect(has('Apple', 'data-disabled')).toBe(true)
    await user.click(byId('Apple'))
    expect(onclick).not.toHaveBeenCalled()
    expect(queryById('popup')).not.toBe(null)
  })

  it('closes on an outside press', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')
    await user.click(document.body)
    await waitFor(gone('popup'))
  })

  it('follows a controlled open prop', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const props = $state({ root: { open: false, onOpenChange } as Record<string, any> })
    await render(MenuFixture, props)
    await user.click(byId('trigger'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1))
    await tick()
    expect(queryById('popup')).toBe(null)

    props.root = { open: true, onOpenChange }
    await screen.findByTestId('popup')
    props.root = { open: false, onOpenChange }
    await waitFor(gone('popup'))
  })

  it('opens a submenu with ArrowRight and closes it with ArrowLeft', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'submenu' })
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('Apple'))
    await user.keyboard('{ArrowDown}')
    await waitFor(focused('submenu-trigger'))
    expect(attr('submenu-trigger', 'aria-haspopup')).toBe('menu')
    expect(attr('submenu-trigger', 'aria-expanded')).toBe('false')

    await user.keyboard('{ArrowRight}')
    const submenu = await screen.findByTestId('submenu-popup')
    expect(has('submenu-trigger', 'data-popup-open')).toBe(true)
    expect(submenu.getAttribute('role')).toBe('menu')
    await waitFor(focused('Nested one'))
    expect(queryById('popup')).not.toBe(null)

    await user.keyboard('{ArrowDown}')
    await waitFor(focused('Nested two'))

    await user.keyboard('{ArrowLeft}')
    await waitFor(gone('submenu-popup'))
    await waitFor(focused('submenu-trigger'))
    expect(queryById('popup')).not.toBe(null)
  })

  it('toggles a checkbox item and shows its indicator', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()
    await render(MenuFixture, { variant: 'checkbox', checkbox: { onCheckedChange } })
    await user.click(byId('trigger'))
    const check = await screen.findByTestId('check')
    expect(check.getAttribute('role')).toBe('menuitemcheckbox')
    expect(check.getAttribute('aria-checked')).toBe('false')
    expect(check.hasAttribute('data-unchecked')).toBe(true)
    expect(queryById('indicator')).toBe(null)

    await user.click(check)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(onCheckedChange.mock.calls[0][1].reason).toBe('item-press')
    expect(check.getAttribute('aria-checked')).toBe('true')
    expect(check.hasAttribute('data-checked')).toBe(true)
    expect(await screen.findByTestId('indicator')).not.toBe(null)
    // A checkbox item keeps the menu open.
    expect(queryById('popup')).not.toBe(null)

    await user.click(check)
    expect(check.getAttribute('aria-checked')).toBe('false')
    await waitFor(gone('indicator'))
  })

  it('keeps a canceled checkbox change unchecked', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn((_checked: boolean, details: { cancel(): void }) =>
      details.cancel(),
    )
    await render(MenuFixture, { variant: 'checkbox', checkbox: { onCheckedChange } })
    await user.click(byId('trigger'))
    const check = await screen.findByTestId('check')
    await user.click(check)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(check.getAttribute('aria-checked')).toBe('false')
  })

  it('selects a radio item in a group', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    await render(MenuFixture, { variant: 'radio', radioGroup: { onValueChange } })
    await user.click(byId('trigger'))
    const a = await screen.findByTestId('radio-a')
    const b = byId('radio-b')
    expect(a.getAttribute('role')).toBe('menuitemradio')
    expect(a.getAttribute('aria-checked')).toBe('true')
    expect(b.getAttribute('aria-checked')).toBe('false')
    expect(queryById('radio-indicator')).not.toBe(null)

    await user.click(b)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(a.getAttribute('aria-checked')).toBe('false')
    expect(b.getAttribute('aria-checked')).toBe('true')
    await waitFor(gone('radio-indicator'))
  })

  it('labels a group with its label', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'group' })
    await user.click(byId('trigger'))
    const group = await screen.findByTestId('group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe(byId('group-label').id)
  })

  it('opens from a detached trigger through a handle', async () => {
    const user = userEvent.setup()
    let handle: any
    await render(MenuDetachedFixture, { exposeHandle: (value: any) => (handle = value) })
    await user.click(byId('one'))
    await screen.findByTestId('popup')
    expect(queryById('Item first')).not.toBe(null)
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(gone('popup'))
  })

  it('switches between detached triggers and keeps the payload in sync', async () => {
    const user = userEvent.setup()
    await render(MenuDetachedFixture, { two: true })
    await user.click(byId('one'))
    await screen.findByTestId('Item first')
    expect(has('one', 'data-popup-open')).toBe(true)

    await user.click(byId('two'))
    await screen.findByTestId('Item second')
    expect(has('two', 'data-popup-open')).toBe(true)
    expect(has('one', 'data-popup-open')).toBe(false)
  })

  it('positions the popup against the trigger and renders the arrow', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'arrow', positioner: { sideOffset: 8 } })
    await user.click(byId('trigger'))
    const positioner = await screen.findByTestId('positioner')
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('center')
    expect(positioner.getAttribute('role')).toBe('presentation')
    expect(attr('popup', 'data-side')).toBe('bottom')
    expect(attr('arrow', 'aria-hidden')).toBe('true')
    expect(attr('arrow', 'data-side')).toBe('bottom')
    // The positioner leaves the initial fixed placement once positioned.
    await waitFor(() => expect(positioner.style.transform).toMatch(/translate\(/))
    expect(positioner.style.position).toBe('absolute')
  })

  it('opens a submenu on hover', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'submenu-only', submenuTrigger: { delay: 0 } })
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')
    await user.hover(byId('submenu-trigger'))
    await screen.findByTestId('submenu-popup')
    expect(has('submenu-trigger', 'data-popup-open')).toBe(true)
  })

  it('renders a link item that keeps the menu open by default', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'link' })
    await user.click(byId('trigger'))
    const link = await screen.findByTestId('link')
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('role')).toBe('menuitem')
    await user.click(link)
    expect(queryById('popup')).not.toBe(null)
  })

  it('renders the backdrop of a modal menu and the list role', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'list' })
    await user.click(byId('trigger'))
    const backdrop = await screen.findByTestId('backdrop')
    expect(backdrop.getAttribute('role')).toBe('presentation')
    expect(backdrop.hasAttribute('data-open')).toBe(true)
    // The list takes the `menu` role and the popup becomes presentational.
    await waitFor(() => expect(attr('popup', 'role')).toBe('presentation'))
    expect(attr('list', 'role')).toBe('menu')
    expect(attr('trigger', 'aria-controls')).toBe(byId('list').id)
  })

  it('renders the viewport content in the current container', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'viewport' })
    await user.click(byId('trigger'))
    const viewport = await screen.findByTestId('viewport')
    expect(viewport.querySelector('[data-current]')!.contains(byId('Apple'))).toBe(true)
  })

  it('morphs the viewport content when the active trigger switches', async () => {
    const user = userEvent.setup()
    await render(MenuViewportFixture)
    await user.click(byId('one'))
    const viewport = await screen.findByTestId('viewport')
    await screen.findByTestId('Item first')
    expect(viewport.querySelector('[data-previous]')).toBe(null)
    expect(viewport.hasAttribute('data-transitioning')).toBe(false)

    // The previous container only exists while the morph runs, so record what it held.
    const previousContent: string[] = []
    const observer = new MutationObserver(() => {
      const previous = viewport.querySelector('[data-previous]')
      if (previous?.textContent) {
        previousContent.push(previous.textContent.trim())
      }
    })
    observer.observe(viewport, { childList: true, subtree: true, attributes: true })
    cleanups.push(() => observer.disconnect())

    await user.click(byId('two'))
    await screen.findByTestId('Item second')
    expect(viewport.querySelector('[data-current]')!.contains(byId('Item second'))).toBe(true)
    expect(has('two', 'data-popup-open')).toBe(true)
    await waitFor(() => expect(viewport.querySelector('[data-previous]')).toBe(null))
    await waitFor(() => expect(viewport.hasAttribute('data-transitioning')).toBe(false))
    expect(previousContent).toContain('Item first')
    expect(viewport.querySelectorAll('[data-current]')).toHaveLength(1)
    expect(viewport.querySelector('[data-current]')!.textContent).toContain('Item second')
  })

  it('keeps the popup mounted but hidden with keepMounted', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { portal: { keepMounted: true } })
    expect((await screen.findByTestId('positioner')).hasAttribute('hidden')).toBe(true)
    await user.click(byId('trigger'))
    await waitFor(() => expect(has('positioner', 'hidden')).toBe(false))
    expect(has('popup', 'data-open')).toBe(true)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(has('positioner', 'hidden')).toBe(true))
    expect(has('popup', 'data-closed')).toBe(true)
  })

  it('reports highlighted items with their reason and label', async () => {
    const user = userEvent.setup()
    const onItemHighlighted = vi.fn()
    await render(MenuFixture, { root: { onItemHighlighted }, first: { label: 'An apple' } })
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('Apple'))
    await waitFor(() => expect(onItemHighlighted).toHaveBeenCalled())
    const [highlighted, details] = onItemHighlighted.mock.calls.at(-1)!
    expect(highlighted).toBe(byId('Apple'))
    expect(details.label).toBe('An apple')

    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(onItemHighlighted.mock.calls.at(-1)![0]).toBe(byId('Banana')))
    expect(onItemHighlighted.mock.calls.at(-1)![1].reason).toBe('keyboard')
  })

  it('highlights an item on hover', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')
    await user.hover(byId('Banana'))
    await waitFor(() => expect(has('Banana', 'data-highlighted')).toBe(true))
    expect(has('Apple', 'data-highlighted')).toBe(false)
  })

  it('does not loop with loopFocus disabled', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { root: { loopFocus: false } })
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('Apple'))
    await user.keyboard('{End}')
    await waitFor(focused('Cherry'))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(byId('Cherry'))
  })

  it('ignores interaction when disabled', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { root: { disabled: true } })
    expect(has('trigger', 'data-disabled')).toBe(true)
    await user.click(byId('trigger'))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(queryById('popup')).toBe(null)
  })

  it('closes only the submenu on Escape', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'submenu-only' })
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('submenu-trigger'))
    await user.keyboard('{ArrowRight}')
    await waitFor(focused('Nested one'))
    await user.keyboard('{Escape}')
    await waitFor(gone('submenu-popup'))
    expect(queryById('popup')).not.toBe(null)
  })

  it('closes the whole menu on Escape in a submenu with closeParentOnEsc', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, {
      variant: 'submenu-only',
      submenuRoot: { closeParentOnEsc: true },
    })
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('submenu-trigger'))
    await user.keyboard('{ArrowRight}')
    await waitFor(focused('Nested one'))
    await user.keyboard('{Escape}')
    await waitFor(gone('popup'))
    expect(queryById('submenu-popup')).toBe(null)
  })

  it('opens on hover when openOnHover is set and the delay passed', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    await render(MenuFixture, {
      root: { onOpenChange },
      trigger: { openOnHover: true, delay: 0 },
    })
    await user.hover(byId('trigger'))
    await screen.findByTestId('popup')
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-hover')
  })

  it('toggles closed when the trigger is pressed again', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    const trigger = byId('trigger')
    await user.click(trigger)
    await screen.findByTestId('popup')
    await waitFor(focused('popup'))
    await user.click(trigger)
    await waitFor(gone('popup'))
  })

  it('opens a submenu with ArrowLeft in RTL', async () => {
    const user = userEvent.setup()
    await render(MenuFixture, { variant: 'submenu-only', rtl: true })
    byId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(focused('submenu-trigger'))
    await user.keyboard('{ArrowRight}')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(queryById('submenu-popup')).toBe(null)
    await user.keyboard('{ArrowLeft}')
    await screen.findByTestId('submenu-popup')
  })

  it('does not compute the props of an unhighlighted item again when the menu opens or closes', async () => {
    const user = userEvent.setup()
    let computed = 0
    // A class function runs each time the item's props are computed.
    const countComputed = () => {
      computed += 1
      return ''
    }
    // Kept mounted, the item stays after the menu closes, which would show a second computation.
    await render(MenuFixture, {
      portal: { keepMounted: true },
      second: { class: countComputed },
    })
    const settle = () => new Promise((resolve) => setTimeout(resolve, 100))
    await settle()
    const initial = computed
    await user.click(byId('trigger'))
    await waitFor(() => expect(has('positioner', 'hidden')).toBe(false))
    await settle()
    expect(computed).toBe(initial)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(has('positioner', 'hidden')).toBe(true))
    await settle()
    expect(computed).toBe(initial)
    const closed = computed
    await user.click(byId('trigger'))
    await waitFor(() => expect(has('positioner', 'hidden')).toBe(false))
    await settle()
    expect(computed).toBe(closed)
    const reopened = computed
    // The count follows the item's own state: highlighting it computes the props again.
    await user.hover(byId('Banana'))
    await waitFor(() => expect(has('Banana', 'data-highlighted')).toBe(true))
    expect(computed).toBeGreaterThan(reopened)
  })

  it('removes the portal node when the menu unmounts', async () => {
    const user = userEvent.setup()
    await render(MenuFixture)
    await user.click(byId('trigger'))
    await screen.findByTestId('popup')
    expect(document.querySelectorAll('[data-base-ui-portal]').length).toBe(1)
    cleanups.splice(0).forEach((cleanup) => cleanup())
    expect(document.querySelectorAll('[data-base-ui-portal]').length).toBe(0)
  })

  // With no animations the submenu's exit completes at once. Its unmount must wait for the parent
  // menu to move focus to the hovered item, or its return focus takes focus back to its trigger
  // (or the menu's trigger) and the highlight moves off the hovered item.
  it.each([{ kind: 'menu' }, { kind: 'context-menu' }, { kind: 'menubar' }] as const)(
    'highlights a hovered parent item at once while a $kind submenu is open',
    async ({ kind }) => {
      await render(MenuOpenSubmenuFixture, { kind })
      const trigger = byId('trigger')
      if (kind === 'context-menu') {
        trigger.dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: 10,
            clientY: 10,
          }),
        )
      } else {
        await userEvent.setup().click(trigger)
      }
      // Hovered right away, while focus is still on its way into the menu.
      await screen.findByTestId('submenu-popup')
      const back = byId('Back')
      expect(back.hasAttribute('data-highlighted')).toBe(false)

      back.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 20, clientY: 20 }))
      flushSync()
      // Past the microtasks and frames that follow the closing submenu's unmount.
      await new Promise((resolve) => setTimeout(resolve, 20))
      flushSync()
      expect(queryById('submenu-popup')).toBe(null)
      expect(back.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(back)
    },
  )
})
