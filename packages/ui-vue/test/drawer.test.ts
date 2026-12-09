import { afterEach, describe, expect, it, vi } from 'vitest'
import { Fragment, createApp, h, nextTick, shallowRef } from 'vue'
import { configure, screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { Drawer } from '../src/drawer'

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
  return host
}

const flush = async () => {
  await nextTick()
  await nextTick()
}

function drawer(
  rootProps: Record<string, unknown> = {},
  popupChildren: () => any = () => 'Drawer',
) {
  return () =>
    h(Drawer.Root, rootProps, () => [
      h(Drawer.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
      h(Drawer.Portal, null, () => [
        h(Drawer.Backdrop, { 'data-testid': 'backdrop' }),
        h(Drawer.Viewport, { 'data-testid': 'viewport' }, () =>
          h(Drawer.Popup, { 'data-testid': 'popup' }, popupChildren),
        ),
      ]),
    ])
}

describe('Vue Drawer', () => {
  it('opens from its trigger and renders the popup as a dialog with the swipe variables', async () => {
    mount(drawer())
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBeNull()

    trigger.click()
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())

    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('data-open')
    expect(popup).toHaveAttribute('data-swipe-direction', 'down')
    expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')
    expect(popup.style.getPropertyValue('--nested-drawers')).toBe('0')
    expect(trigger).toHaveAttribute('data-popup-open')
  })

  it('reads live state when two clicks arrive in one task', async () => {
    const onOpenChange = vi.fn()
    mount(drawer({ onOpenChange }))
    const trigger = screen.getByTestId('trigger')

    // No awaiting in between: the second handler must see the open the first requested.
    trigger.click()
    trigger.click()
    await flush()

    expect(onOpenChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
      [true, 'trigger-press'],
      [false, 'trigger-press'],
    ])
    await waitFor(() => expect(screen.queryByTestId('popup')).toBeNull())
  })

  it('emits the snap point change and keeps a controlled snap point until the model changes', async () => {
    const onSnapPointChange = vi.fn()
    const snapPoint = shallowRef<number | string | null>('100px')
    mount(() =>
      h(
        Drawer.Root,
        {
          open: true,
          snapPoints: ['100px', '300px'],
          snapPoint: snapPoint.value,
          onSnapPointChange,
          'onUpdate:snapPoint': (value: number | string | null) => {
            snapPoint.value = value
          },
        },
        () => [
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () =>
              h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'Drawer'),
            ),
          ),
        ],
      ),
    )
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(screen.getByTestId('popup')).not.toHaveAttribute('data-expanded')

    snapPoint.value = 1
    await flush()
    expect(screen.getByTestId('popup')).toHaveAttribute('data-expanded')
    expect(onSnapPointChange).not.toHaveBeenCalled()
  })

  it('keeps composite navigation keys inside the popup and lets other keys out', async () => {
    const onKeyDown = vi.fn()
    const container = document.createElement('div')
    container.addEventListener('keydown', onKeyDown)
    document.body.append(container)
    cleanups.push(() => container.remove())

    mount(() =>
      h(Drawer.Root, { open: true, modal: false }, () =>
        h(Drawer.Portal, { container }, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, null, () => h('input', { 'aria-label': 'Field' })),
          ),
        ),
      ),
    )
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Field' })).toBeInTheDocument())
    const field = screen.getByRole('textbox', { name: 'Field' })

    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(onKeyDown).not.toHaveBeenCalled()

    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('marks the indent while any drawer of the provider is open and releases it on unmount', async () => {
    const shown = shallowRef(true)
    mount(() =>
      h(Drawer.Provider, null, () => [
        h(Drawer.IndentBackground, { 'data-testid': 'background' }),
        h(Drawer.Indent, { 'data-testid': 'indent' }),
        shown.value ? h(Drawer.Root, { defaultOpen: true, modal: false }) : null,
      ]),
    )
    await flush()
    expect(screen.getByTestId('background')).toHaveAttribute('data-active')
    expect(screen.getByTestId('indent')).toHaveAttribute('data-active')

    shown.value = false
    await flush()
    expect(screen.getByTestId('background')).toHaveAttribute('data-inactive')
    expect(screen.getByTestId('indent')).toHaveAttribute('data-inactive')
  })

  it('counts a nested drawer as a nested drawer of its parent, not a dialog', async () => {
    mount(() =>
      h(Drawer.Root, { defaultOpen: true }, () =>
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, { 'data-testid': 'outer' }, () => [
              'Outer',
              h(Drawer.Root, { defaultOpen: true }, () =>
                h(Drawer.Portal, null, () =>
                  h(Drawer.Viewport, null, () =>
                    h(Drawer.Popup, { 'data-testid': 'inner' }, () => 'Inner'),
                  ),
                ),
              ),
            ]),
          ),
        ),
      ),
    )
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())

    const outer = screen.getByTestId('outer')
    await waitFor(() => expect(outer).toHaveAttribute('data-nested-drawer-open'))
    expect(outer.style.getPropertyValue('--nested-drawers')).toBe('1')
    expect(screen.getByTestId('inner')).not.toHaveAttribute('data-nested-drawer-open')
  })

  it('renders the swipe area closed, facing the direction opposite to the dismiss direction', async () => {
    const onOpenChange = vi.fn()
    mount(() =>
      h(Fragment, [
        h(Drawer.Root, { onOpenChange, swipeDirection: 'down' }, () => [
          h(Drawer.SwipeArea, { 'data-testid': 'area' }),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ]),
      ]),
    )
    const area = screen.getByTestId('area')
    expect(area).toHaveAttribute('data-closed')
    expect(area).toHaveAttribute('data-swipe-direction', 'up')
    expect(area.style.touchAction).not.toBe('')
  })
})
