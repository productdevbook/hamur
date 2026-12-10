import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, shallowRef } from 'vue'
import { configure, screen, waitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { ContextMenu } from '../src/context-menu'
import { DirectionProvider } from '../src/direction-provider'
import { Menu } from '../src/menu'

// The first test of a cold worker pays for module evaluation.
configure({ asyncUtilTimeout: 4000 })

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(render: () => any) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
}

const item = (name: string, props: Record<string, unknown> = {}) =>
  h(Menu.Item, { 'data-testid': name, ...props }, () => name)

function menu(
  rootProps: Record<string, unknown> = {},
  content?: () => any[],
  popupProps: Record<string, unknown> = {},
) {
  return h(Menu.Root, rootProps, () => [
    h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    h(Menu.Portal, null, () => [
      h(Menu.Positioner, { 'data-testid': 'positioner' }, () => [
        h(Menu.Popup, { 'data-testid': 'popup', ...popupProps }, () =>
          content ? content() : [item('Apple'), item('Banana'), item('Cherry')],
        ),
      ]),
    ]),
  ])
}

describe('Vue Menu', () => {
  it('opens with a pointer press and closes on Escape', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mount(() => menu({ onOpenChange }))
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)
    const popup = await screen.findByTestId('popup')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup).toHaveAttribute('role', 'menu')
    expect(popup).toHaveAttribute('aria-labelledby', trigger.id)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('Apple')).toHaveAttribute('role', 'menuitem')
    // Focus moves into the popup on a later frame; closing before then has nothing to restore.
    await waitFor(() => expect(popup).toHaveFocus())

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange.mock.calls[1][0]).toBe(false)
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('opens with the keyboard and highlights the first item', async () => {
    const user = userEvent.setup()
    mount(() => menu())
    const trigger = screen.getByTestId('trigger')
    trigger.focus()
    await user.keyboard('{Enter}')
    await screen.findByTestId('popup')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
    expect(screen.getByTestId('Apple')).toHaveAttribute('data-highlighted')
    expect(screen.getByTestId('Apple')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('Banana')).toHaveAttribute('tabindex', '-1')
  })

  it('opens with ArrowDown on the trigger', async () => {
    const user = userEvent.setup()
    mount(() => menu())
    screen.getByTestId('trigger').focus()
    await user.keyboard('{ArrowDown}')
    await screen.findByTestId('popup')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
  })

  it('navigates the items with the arrow keys and loops', async () => {
    const user = userEvent.setup()
    mount(() => menu())
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())

    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('Banana')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('Cherry')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
    await user.keyboard('{ArrowUp}')
    await waitFor(() => expect(screen.getByTestId('Cherry')).toHaveFocus())
    await user.keyboard('{Home}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
    await user.keyboard('{End}')
    await waitFor(() => expect(screen.getByTestId('Cherry')).toHaveFocus())
  })

  it('moves to the item that matches the typed text', async () => {
    const user = userEvent.setup()
    mount(() => menu())
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())

    await user.keyboard('c')
    await waitFor(() => expect(screen.getByTestId('Cherry')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('closes when an item is clicked, and reports it', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onClick = vi.fn()
    mount(() =>
      menu({ onOpenChange }, () => [
        item('Apple', { onClick }),
        item('Banana', { closeOnClick: false }),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')

    await user.click(screen.getByTestId('Banana'))
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    await user.click(screen.getByTestId('Apple'))
    expect(onClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    const closeCall = onOpenChange.mock.calls.at(-1)!
    expect(closeCall[0]).toBe(false)
    expect(closeCall[1].reason).toBe('item-press')
  })

  it('does not activate a disabled item', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    mount(() => menu({}, () => [item('Apple', { disabled: true, onClick }), item('Banana')]))
    await user.click(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    expect(screen.getByTestId('Apple')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('Apple'))
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('closes on an outside press', async () => {
    const user = userEvent.setup()
    mount(() => h('div', [h('button', { 'data-testid': 'outside' }, 'outside'), menu()]))
    await user.click(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    await user.click(document.body)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('follows a controlled open prop', async () => {
    const open = shallowRef(false)
    const onOpenChange = vi.fn()
    mount(() => menu({ open: open.value, onOpenChange }))
    const user = userEvent.setup()
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1))
    await nextTick()
    expect(screen.queryByTestId('popup')).toBe(null)

    open.value = true
    await screen.findByTestId('popup')
    open.value = false
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens a submenu with ArrowRight and closes it with ArrowLeft', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [
        item('Apple'),
        h(Menu.SubmenuRoot, null, () => [
          h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'More'),
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, null, () => [
              h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [
                item('Nested one'),
                item('Nested two'),
              ]),
            ]),
          ]),
        ]),
      ]),
    )
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    const submenuTrigger = screen.getByTestId('submenu-trigger')
    await waitFor(() => expect(submenuTrigger).toHaveFocus())
    expect(submenuTrigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(submenuTrigger).toHaveAttribute('aria-expanded', 'false')

    await user.keyboard('{ArrowRight}')
    const submenu = await screen.findByTestId('submenu-popup')
    // VoiceOver announces the state change instead of the first item, so a keyboard-opened
    // submenu trigger drops `aria-expanded` on Apple platforms.
    expect(submenuTrigger).toHaveAttribute('data-popup-open')
    expect(submenu).toHaveAttribute('role', 'menu')
    await waitFor(() => expect(screen.getByTestId('Nested one')).toHaveFocus())
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('Nested two')).toHaveFocus())

    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(screen.queryByTestId('submenu-popup')).toBe(null))
    await waitFor(() => expect(submenuTrigger).toHaveFocus())
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('toggles a checkbox item and shows its indicator', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()
    mount(() =>
      menu({}, () => [
        h(Menu.CheckboxItem, { 'data-testid': 'check', onCheckedChange }, () => [
          'Show',
          h(Menu.CheckboxItemIndicator, { 'data-testid': 'indicator' }, () => 'x'),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    const check = await screen.findByTestId('check')
    expect(check).toHaveAttribute('role', 'menuitemcheckbox')
    expect(check).toHaveAttribute('aria-checked', 'false')
    expect(check).toHaveAttribute('data-unchecked')
    expect(screen.queryByTestId('indicator')).toBe(null)

    await user.click(check)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(onCheckedChange.mock.calls[0][1].reason).toBe('item-press')
    expect(check).toHaveAttribute('aria-checked', 'true')
    expect(check).toHaveAttribute('data-checked')
    expect(await screen.findByTestId('indicator')).toBeInTheDocument()
    // A checkbox item keeps the menu open.
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    await user.click(check)
    expect(check).toHaveAttribute('aria-checked', 'false')
    await waitFor(() => expect(screen.queryByTestId('indicator')).toBe(null))
  })

  it('selects a radio item in a group', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    mount(() =>
      menu({}, () => [
        h(Menu.RadioGroup, { defaultValue: 'a', onValueChange }, () => [
          h(Menu.RadioItem, { value: 'a', 'data-testid': 'radio-a' }, () => 'A'),
          h(Menu.RadioItem, { value: 'b', 'data-testid': 'radio-b' }, () => 'B'),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    const a = await screen.findByTestId('radio-a')
    const b = screen.getByTestId('radio-b')
    expect(a).toHaveAttribute('role', 'menuitemradio')
    expect(a).toHaveAttribute('aria-checked', 'true')
    expect(b).toHaveAttribute('aria-checked', 'false')

    await user.click(b)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(a).toHaveAttribute('aria-checked', 'false')
    expect(b).toHaveAttribute('aria-checked', 'true')
  })

  it('labels a group with its label', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [
        h(Menu.Group, { 'data-testid': 'group' }, () => [
          h(Menu.GroupLabel, { 'data-testid': 'group-label' }, () => 'Fruit'),
          item('Apple'),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    const group = await screen.findByTestId('group')
    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('aria-labelledby', screen.getByTestId('group-label').id)
  })

  it('opens from a detached trigger through a handle', async () => {
    const user = userEvent.setup()
    const handle = Menu.createHandle<string>()
    mount(() =>
      h('div', [
        h(
          Menu.Trigger,
          { handle, id: 'detached', payload: 'hello', 'data-testid': 'trigger' },
          () => 'Open',
        ),
        h(Menu.Root, { handle }, ({ payload }: { payload?: string }) => [
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, null, () => [
              h(Menu.Popup, { 'data-testid': 'popup' }, () => [item(`Item ${payload}`)]),
            ]),
          ]),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    expect(screen.getByTestId('Item hello')).toBeInTheDocument()
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('positions the popup against the trigger and renders the arrow', async () => {
    const user = userEvent.setup()
    mount(() =>
      h('div', { style: 'padding: 100px' }, [
        h(Menu.Root, null, () => [
          h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, { 'data-testid': 'positioner', sideOffset: 8 }, () => [
              h(Menu.Popup, { 'data-testid': 'popup' }, () => [
                h(Menu.Arrow, { 'data-testid': 'arrow' }),
                item('Apple'),
              ]),
            ]),
          ]),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    const positioner = await screen.findByTestId('positioner')
    expect(positioner).toHaveAttribute('data-side', 'bottom')
    expect(positioner).toHaveAttribute('data-align', 'center')
    expect(positioner).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-side', 'bottom')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('arrow')).toHaveAttribute('data-side', 'bottom')
    // The positioner leaves the initial fixed placement once positioned.
    await waitFor(() => expect(positioner.style.transform).toMatch(/translate\(/))
    expect(positioner.style.position).toBe('absolute')
  })

  it('opens a submenu on hover', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [
        h(Menu.SubmenuRoot, null, () => [
          h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'More'),
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, null, () => [
              h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [item('Nested')]),
            ]),
          ]),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    await user.hover(screen.getByTestId('submenu-trigger'))
    await screen.findByTestId('submenu-popup')
    expect(screen.getByTestId('submenu-trigger')).toHaveAttribute('data-popup-open')
  })

  it('renders a link item that keeps the menu open by default', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [h(Menu.LinkItem, { href: '#link', 'data-testid': 'link' }, () => 'Docs')]),
    )
    await user.click(screen.getByTestId('trigger'))
    const link = await screen.findByTestId('link')
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('role', 'menuitem')
    await user.click(link)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('renders the backdrop of a modal menu and the list role', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Menu.Root, null, () => [
        h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
        h(Menu.Portal, null, () => [
          h(Menu.Backdrop, { 'data-testid': 'backdrop' }),
          h(Menu.Positioner, null, () => [
            h(Menu.Popup, { 'data-testid': 'popup' }, () => [
              h(Menu.List, { 'data-testid': 'list' }, () => [item('Apple')]),
            ]),
          ]),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    const backdrop = await screen.findByTestId('backdrop')
    expect(backdrop).toHaveAttribute('role', 'presentation')
    expect(backdrop).toHaveAttribute('data-open')
    // The list takes the `menu` role and the popup becomes presentational.
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('role', 'presentation'))
    expect(screen.getByTestId('list')).toHaveAttribute('role', 'menu')
    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-controls',
      screen.getByTestId('list').id,
    )
  })

  it('renders the viewport content in the current container', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [h(Menu.Viewport, { 'data-testid': 'viewport' }, () => [item('Apple')])]),
    )
    await user.click(screen.getByTestId('trigger'))
    const viewport = await screen.findByTestId('viewport')
    expect(viewport.querySelector('[data-current]')).toContainElement(screen.getByTestId('Apple'))
  })

  it('switches between detached triggers and keeps the payload in sync', async () => {
    const user = userEvent.setup()
    const handle = Menu.createHandle<string>()
    mount(() =>
      h('div', [
        h(Menu.Trigger, { handle, id: 'one', payload: 'first', 'data-testid': 'one' }, () => 'One'),
        h(
          Menu.Trigger,
          { handle, id: 'two', payload: 'second', 'data-testid': 'two' },
          () => 'Two',
        ),
        h(Menu.Root, { handle }, ({ payload }: { payload?: string }) => [
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, null, () => [
              h(Menu.Popup, { 'data-testid': 'popup' }, () => [item(`Item ${payload}`)]),
            ]),
          ]),
        ]),
      ]),
    )
    await user.click(screen.getByTestId('one'))
    await screen.findByTestId('Item first')
    expect(screen.getByTestId('one')).toHaveAttribute('data-popup-open')

    await user.click(screen.getByTestId('two'))
    await screen.findByTestId('Item second')
    expect(screen.getByTestId('two')).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('one')).not.toHaveAttribute('data-popup-open')
  })

  it('keeps the popup mounted but hidden with keepMounted', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Menu.Root, null, () => [
        h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
        h(Menu.Portal, { keepMounted: true }, () => [
          h(Menu.Positioner, { 'data-testid': 'positioner' }, () => [
            h(Menu.Popup, { 'data-testid': 'popup' }, () => [item('Apple')]),
          ]),
        ]),
      ]),
    )
    expect(await screen.findByTestId('positioner')).toHaveAttribute('hidden')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('positioner')).not.toHaveAttribute('hidden'))
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.getByTestId('positioner')).toHaveAttribute('hidden'))
    expect(screen.getByTestId('popup')).toHaveAttribute('data-closed')
  })

  it('reports highlighted items with their reason and label', async () => {
    const user = userEvent.setup()
    const onItemHighlighted = vi.fn()
    mount(() =>
      menu({ onItemHighlighted }, () => [item('Apple', { label: 'An apple' }), item('Banana')]),
    )
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
    await waitFor(() => expect(onItemHighlighted).toHaveBeenCalled())
    const [highlighted, details] = onItemHighlighted.mock.calls.at(-1)!
    expect(highlighted).toBe(screen.getByTestId('Apple'))
    expect(details.label).toBe('An apple')

    await user.keyboard('{ArrowDown}')
    await waitFor(() =>
      expect(onItemHighlighted.mock.calls.at(-1)![0]).toBe(screen.getByTestId('Banana')),
    )
    expect(onItemHighlighted.mock.calls.at(-1)![1].reason).toBe('keyboard')
  })

  it('highlights an item on hover', async () => {
    const user = userEvent.setup()
    mount(() => menu())
    await user.click(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    await user.hover(screen.getByTestId('Banana'))
    await waitFor(() => expect(screen.getByTestId('Banana')).toHaveAttribute('data-highlighted'))
    expect(screen.getByTestId('Apple')).not.toHaveAttribute('data-highlighted')
  })

  it('does not loop with loopFocus disabled', async () => {
    const user = userEvent.setup()
    mount(() => menu({ loopFocus: false }))
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('Apple')).toHaveFocus())
    await user.keyboard('{End}')
    await waitFor(() => expect(screen.getByTestId('Cherry')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('Cherry')).toHaveFocus()
  })

  it('ignores interaction when disabled', async () => {
    const user = userEvent.setup()
    mount(() => menu({ disabled: true }))
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('data-disabled')
    await user.click(trigger)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByTestId('popup')).toBe(null)
  })

  it('closes only the submenu on Escape, or everything with closeParentOnEsc', async () => {
    const user = userEvent.setup()
    const submenu = (closeParentOnEsc: boolean) =>
      menu({}, () => [
        h(Menu.SubmenuRoot, { closeParentOnEsc }, () => [
          h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'More'),
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, null, () => [
              h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [item('Nested')]),
            ]),
          ]),
        ]),
      ])
    const open = async () => {
      screen.getByTestId('trigger').focus()
      await user.keyboard('{Enter}')
      await waitFor(() => expect(screen.getByTestId('submenu-trigger')).toHaveFocus())
      await user.keyboard('{ArrowRight}')
      await waitFor(() => expect(screen.getByTestId('Nested')).toHaveFocus())
    }

    mount(() => submenu(false))
    await open()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('submenu-popup')).toBe(null))
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('closes the whole menu on Escape in a submenu with closeParentOnEsc', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [
        h(Menu.SubmenuRoot, { closeParentOnEsc: true }, () => [
          h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'More'),
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, null, () => [
              h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [item('Nested')]),
            ]),
          ]),
        ]),
      ]),
    )
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('submenu-trigger')).toHaveFocus())
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(screen.getByTestId('Nested')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(screen.queryByTestId('submenu-popup')).toBe(null)
  })

  it('opens on hover when openOnHover is set and the delay passed', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mount(() =>
      h(Menu.Root, { onOpenChange }, () => [
        h(Menu.Trigger, { 'data-testid': 'trigger', openOnHover: true }, () => 'Open'),
        h(Menu.Portal, null, () => [
          h(Menu.Positioner, null, () => [
            h(Menu.Popup, { 'data-testid': 'popup' }, () => [item('Apple')]),
          ]),
        ]),
      ]),
    )
    await user.hover(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-hover')
  })

  it('toggles closed when the trigger is pressed again', async () => {
    const user = userEvent.setup()
    mount(() => menu())
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    await screen.findByTestId('popup')
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveFocus())
    await user.click(trigger)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens a submenu with ArrowLeft in RTL', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(DirectionProvider, { direction: 'rtl' }, () =>
        menu({}, () => [
          h(Menu.SubmenuRoot, null, () => [
            h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'More'),
            h(Menu.Portal, null, () => [
              h(Menu.Positioner, null, () => [
                h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [item('Nested')]),
              ]),
            ]),
          ]),
        ]),
      ),
    )
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('submenu-trigger')).toHaveFocus())
    await user.keyboard('{ArrowRight}')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByTestId('submenu-popup')).toBe(null)
    await user.keyboard('{ArrowLeft}')
    await screen.findByTestId('submenu-popup')
  })
})

describe('Vue Menu with an arrow', () => {
  it('opens with the keyboard without an endless re-render', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    let arrowRenders = 0
    mount(() =>
      menu({ onOpenChange }, () => [
        h(Menu.Arrow, {
          'data-testid': 'arrow',
          // Fails the test instead of hanging the worker when the arrow keeps re-rendering.
          render: (props: Record<string, any>) => {
            arrowRenders += 1
            if (arrowRenders > 50) {
              throw new Error('The arrow re-renders endlessly')
            }
            return h('div', props)
          },
        }),
        item('Apple'),
        item('Banana'),
      ]),
    )
    await user.tab()
    expect(screen.getByTestId('trigger')).toHaveFocus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(screen.getByTestId('arrow')).toBeInTheDocument()
    expect(arrowRenders).toBeLessThan(20)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
  })
})

describe('Vue Menu submenu opened by hover', () => {
  it('blocks pointer events of the parent popup while the pointer travels to the submenu', async () => {
    const user = userEvent.setup()
    mount(() =>
      menu({}, () => [
        item('Apple'),
        h(Menu.SubmenuRoot, null, () => [
          h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'More'),
          h(Menu.Portal, null, () => [
            h(Menu.Positioner, { 'data-testid': 'submenu-positioner' }, () => [
              h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [item('Nested one')]),
            ]),
          ]),
        ]),
      ]),
    )
    screen.getByTestId('trigger').focus()
    await user.keyboard('{Enter}')
    const popup = await screen.findByTestId('popup')
    const submenuTrigger = screen.getByTestId('submenu-trigger')
    expect(popup.style.pointerEvents).toBe('')

    await user.hover(submenuTrigger)
    const positioner = await screen.findByTestId('submenu-positioner')
    // Without the mouse event the hover logic does not read the open as a hover and never blocks.
    await waitFor(() => expect(popup.style.pointerEvents).toBe('none'))
    expect(submenuTrigger.style.pointerEvents).toBe('auto')
    expect(positioner.style.pointerEvents).toBe('auto')
  })
})

describe('Vue Menu API', () => {
  it('declares the emits of a checkbox item and a radio group, also in a context menu', () => {
    for (const parts of [Menu, ContextMenu]) {
      expect(Object.keys(parts.CheckboxItem.emits!)).toEqual(['update:checked', 'checkedChange'])
      expect(Object.keys(parts.RadioGroup.emits!)).toEqual(['update:value', 'valueChange'])
    }
  })

  it('declares none of the props that upstream leaves out of a part', () => {
    expect(Menu.Popup.props).not.toHaveProperty('initialFocus')
    expect(Menu.SubmenuTrigger.props).not.toHaveProperty('filterItemProps')
    for (const name of ['modal', 'handle', 'triggerId', 'defaultTriggerId']) {
      expect(Menu.SubmenuRoot.props).not.toHaveProperty(name)
      expect(ContextMenu.Root.props).not.toHaveProperty(name)
    }
    expect(ContextMenu.Root.props).not.toHaveProperty('closeParentOnEsc')
    expect(Object.keys(ContextMenu.Root.props)).toEqual(
      expect.arrayContaining([
        'open',
        'defaultOpen',
        'disabled',
        'loopFocus',
        'highlightItemOnHover',
        'orientation',
        'actionsRef',
        'onItemHighlighted',
      ]),
    )
  })

  it('updates v-model:checked of a checkbox item and v-model:value of a radio group', async () => {
    const user = userEvent.setup()
    const checked = shallowRef(false)
    const value = shallowRef('a')
    mount(() =>
      menu({}, () => [
        h(
          Menu.CheckboxItem,
          {
            'data-testid': 'check',
            checked: checked.value,
            'onUpdate:checked': (next: boolean) => {
              checked.value = next
            },
          },
          () => 'Show',
        ),
        h(
          Menu.RadioGroup,
          {
            value: value.value,
            'onUpdate:value': (next: string) => {
              value.value = next
            },
          },
          () => [
            h(Menu.RadioItem, { value: 'a', 'data-testid': 'radio-a' }, () => 'A'),
            h(Menu.RadioItem, { value: 'b', 'data-testid': 'radio-b' }, () => 'B'),
          ],
        ),
      ]),
    )
    await user.click(screen.getByTestId('trigger'))
    const check = await screen.findByTestId('check')
    expect(check).toHaveAttribute('aria-checked', 'false')

    await user.click(check)
    expect(checked.value).toBe(true)
    expect(check).toHaveAttribute('aria-checked', 'true')

    expect(screen.getByTestId('radio-b')).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByTestId('radio-b'))
    expect(value.value).toBe('b')
    expect(screen.getByTestId('radio-b')).toHaveAttribute('aria-checked', 'true')
  })
})

describe('Vue ContextMenu.Root', () => {
  it('follows a controlled open prop and emits openChange', async () => {
    const user = userEvent.setup()
    const open = shallowRef(true)
    const onOpenChange = vi.fn()
    mount(() =>
      h(
        ContextMenu.Root,
        {
          open: open.value,
          onOpenChange,
          'onUpdate:open': (next: boolean) => {
            open.value = next
          },
        },
        () => [
          h(ContextMenu.Trigger, { 'data-testid': 'area' }, () => 'Area'),
          h(ContextMenu.Portal, null, () =>
            h(ContextMenu.Positioner, null, () =>
              h(ContextMenu.Popup, { 'data-testid': 'popup' }, () => [
                h(ContextMenu.Item, null, () => 'Copy'),
              ]),
            ),
          ),
        ],
      ),
    )
    expect(await screen.findByTestId('popup')).toBeInTheDocument()

    await user.keyboard('[Escape]')
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(open.value).toBe(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })
})
