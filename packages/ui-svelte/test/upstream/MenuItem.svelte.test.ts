import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Menu } from '../../src/menu'
import { describeConformance } from './describeConformance'
import {
  act,
  defineComponent,
  fireEvent,
  Fragment,
  h,
  isJSDOM,
  render,
  screen,
  waitFor,
} from './helpers'

async function resetBrowserPointer() {
  if (!isJSDOM) {
    const { userEvent } = await import('vitest/browser')
    await userEvent.unhover(document.body)
  }
}

const keyDown = (element: Element, key: string) =>
  fireEvent(element, new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const keyUp = (element: Element, key: string) =>
  fireEvent(element, new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }))
const mouseDown = (element: Element) =>
  fireEvent(element, new MouseEvent('mousedown', { bubbles: true, cancelable: true }))

// Upstream wraps the suite in `clock.withFakeTimers()` (shouldAdvanceTime); Svelte tests run on real timers.

describe('<Menu.Item />', () => {
  describeConformance(
    (props) => h(Menu.Root, { open: true }, () => h(Menu.Item, props)),
    () => ({
      refInstanceof: window.HTMLDivElement,
      button: true,
    }),
  )

  it('throws when rendered outside Menu.Root', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expect(render(() => h(Menu.Item))).rejects.toThrow(
        'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('calls the onClick handler when clicked', async () => {
    const onClick = vi.fn()
    const { user } = await render(() =>
      h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () => h(Menu.Item, { onclick: onClick, id: 'item' }, () => 'Item')),
          ),
        ),
      ),
    )

    const item = screen.getByRole('menuitem')
    await user.click(item)

    expect(onClick.mock.calls.length).toBe(1)
  })

  it.skipIf(isJSDOM).each([
    { name: 'default', nativeButton: false },
    { name: 'native button', nativeButton: true },
  ])(
    'native press focuses a $name item before mouseup and click without hover focus',
    async ({ nativeButton }) => {
      // Testing Library's `user.click` calls `focus()` itself, so it can't verify browser focus.
      onTestFinished(resetBrowserPointer)
      const { userEvent } = await import('vitest/browser')
      let focusedAtMouseUp: Element | null = null
      let focusedAtClick: Element | null = null
      await render(() =>
        h(Menu.Root, { open: true, highlightItemOnHover: false }, () =>
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h('input', { 'aria-label': 'Start' }),
                h(
                  Menu.Item,
                  {
                    closeOnClick: false,
                    nativeButton,
                    render: nativeButton
                      ? (props: any) => h('button', { ...props, type: 'button' })
                      : undefined,
                    onmouseup: (event: MouseEvent) => {
                      focusedAtMouseUp = (event.currentTarget as Element).ownerDocument
                        .activeElement
                    },
                    onclick: (event: MouseEvent) => {
                      focusedAtClick = (event.currentTarget as Element).ownerDocument.activeElement
                    },
                  },
                  () => 'Item',
                ),
              ]),
            ),
          ),
        ),
      )

      const input = screen.getByRole('textbox', { name: 'Start' })
      const item = screen.getByRole('menuitem', { name: 'Item' })
      await userEvent.click(input)
      expect(input).toHaveFocus()

      await userEvent.click(item)

      expect(focusedAtMouseUp).toBe(item)
      expect(focusedAtClick).toBe(item)
    },
  )

  it.each([{ press: 'mouse' }, { press: 'Enter' }])(
    'preserves focus moved by onClick after $press activation',
    async ({ press }) => {
      const { user } = await render(() =>
        h(Fragment, null, [
          h(Menu.Root, null, () => [
            h(Menu.Trigger, null, () => 'Open'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, { finalFocus: false }, () =>
                  h(
                    Menu.Item,
                    { onclick: () => screen.getByRole('textbox').focus() },
                    () => 'Focus editor',
                  ),
                ),
              ),
            ),
          ]),
          h('textarea', { 'aria-label': 'Editor' }),
        ]),
      )

      await user.click(screen.getByRole('button', { name: 'Open' }))
      const item = screen.getByRole('menuitem')
      expect(screen.getByRole('textbox')).not.toHaveFocus()

      if (press === 'Enter') {
        await act(() => item.focus())
        await user.keyboard('{Enter}')
      } else {
        await user.click(item)
      }

      expect(screen.queryByRole('menuitem')).toBe(null)
      expect(screen.getByRole('textbox')).toHaveFocus()
    },
  )

  it('does not close the menu when onClick prevents Base UI handler', async () => {
    const onClick = vi.fn((event) => event.preventBaseUIHandler())
    const { user } = await render(() =>
      h(Menu.Root, null, () => [
        h(Menu.Trigger, null, () => 'Open'),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () => h(Menu.Item, { onclick: onClick }, () => 'Item')),
          ),
        ),
      ]),
    )

    const trigger = screen.getByRole('button', { name: 'Open' })
    await user.click(trigger)

    const item = screen.getByRole('menuitem')
    await user.click(item)

    expect(onClick.mock.calls.length).toBe(1)
    expect(screen.queryByRole('menu')).not.toBe(null)
  })

  it('allows onMousedown to call preventBaseUIHandler', async () => {
    await render(() =>
      h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () =>
              h(
                Menu.Item,
                { onmousedown: (event: any) => event.preventBaseUIHandler() },
                () => 'Item',
              ),
            ),
          ),
        ),
      ),
    )

    const item = screen.getByRole('menuitem')

    await expect(mouseDown(item)).resolves.toBeTypeOf('boolean')
  })

  it('perf: does not rerender menu items unnecessarily', async ({ skip }) => {
    if (isJSDOM) {
      skip()
    }

    const renderItem1Spy = vi.fn()
    const renderItem2Spy = vi.fn()
    const renderItem3Spy = vi.fn()
    const renderItem4Spy = vi.fn()

    // React: a `LoggingRoot` component whose body counts renders. Svelte: the `render` snippet is
    // the unit that re-runs when the item's props or state change, so the spy lives in it.
    const loggingRender = (renderSpy: () => void) => (props: any) => {
      renderSpy()
      return h('li', props)
    }

    const { user } = await render(() =>
      h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () => [
              h(
                Menu.Item,
                {
                  render: loggingRender(renderItem1Spy),
                  id: 'item-1',
                },
                () => '1',
              ),
              h(
                Menu.Item,
                {
                  render: loggingRender(renderItem2Spy),
                  id: 'item-2',
                },
                () => '2',
              ),
              h(
                Menu.Item,
                {
                  render: loggingRender(renderItem3Spy),
                  id: 'item-3',
                },
                () => '3',
              ),
              h(
                Menu.Item,
                {
                  render: loggingRender(renderItem4Spy),
                  id: 'item-4',
                },
                () => '4',
              ),
            ]),
          ),
        ),
      ),
    )

    const menuItems = screen.getAllByRole('menuitem')
    await act(async () => {
      menuItems[0].focus()
    })

    renderItem1Spy.mockClear()
    renderItem2Spy.mockClear()
    renderItem3Spy.mockClear()
    renderItem4Spy.mockClear()

    expect(renderItem1Spy.mock.calls.length).toBe(0)

    await user.keyboard('{ArrowDown}') // highlights '2'

    // React renders twice in strict mode, so upstream expects 2 calls per render; Svelte renders once,
    // so the expected count is 1.

    await waitFor(
      () => {
        expect(renderItem1Spy.mock.calls.length).toBe(1) // '1' rerenders as it loses highlight
      },
      { timeout: 1000 },
    )
    await waitFor(
      () => {
        expect(renderItem2Spy.mock.calls.length).toBe(1) // '2' rerenders as it receives highlight
      },
      { timeout: 1000 },
    )

    // neither the highlighted nor the selected state of these options changed,
    // so they don't need to rerender:
    expect(renderItem3Spy.mock.calls.length).toBe(0)
    expect(renderItem4Spy.mock.calls.length).toBe(0)
  })

  describe('prop: closeOnClick', () => {
    it('closes the menu when the item is clicked by default', async () => {
      const { user } = await render(() =>
        h(Menu.Root, null, () => [
          h(Menu.Trigger, null, () => 'Open'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item')),
            ),
          ),
        ]),
      )

      const trigger = screen.getByRole('button', { name: 'Open' })
      await user.click(trigger)

      const item = screen.getByRole('menuitem')
      await user.click(item)

      expect(screen.queryByRole('menu')).toBe(null)
    })

    it('when `closeOnClick=false` does not close the menu when the item is clicked', async () => {
      const { user } = await render(() =>
        h(Menu.Root, null, () => [
          h(Menu.Trigger, null, () => 'Open'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => h(Menu.Item, { closeOnClick: false }, () => 'Item')),
            ),
          ),
        ]),
      )

      const trigger = screen.getByRole('button', { name: 'Open' })
      await user.click(trigger)

      const item = screen.getByRole('menuitem')
      await user.click(item)

      expect(screen.queryByRole('menu')).not.toBe(null)
    })
  })

  describe('disabled state', () => {
    it('can be focused but not interacted with when disabled', async () => {
      const handleClick = vi.fn()
      const handleKeyDown = vi.fn()
      const handleKeyUp = vi.fn()

      await render(() =>
        h(Menu.Root, { open: true }, () =>
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () =>
                h(
                  Menu.Item,
                  {
                    disabled: true,
                    onclick: handleClick,
                    onkeydown: handleKeyDown,
                    onkeyup: handleKeyUp,
                  },
                  () => 'Item',
                ),
              ),
            ),
          ),
        ),
      )

      const item = screen.getByRole('menuitem')
      await act(() => item.focus())
      expect(item).toHaveFocus()

      await keyDown(item, 'Enter')
      expect(handleKeyDown.mock.calls.length).toBe(0)
      expect(handleClick.mock.calls.length).toBe(0)

      await keyUp(item, 'Space')
      expect(handleKeyUp.mock.calls.length).toBe(0)
      expect(handleClick.mock.calls.length).toBe(0)

      await fireEvent.click(item)
      expect(handleKeyDown.mock.calls.length).toBe(0)
      expect(handleKeyUp.mock.calls.length).toBe(0)
      expect(handleClick.mock.calls.length).toBe(0)
    })

    it('skips a natively disabled item during keyboard navigation', async () => {
      const { user } = await render(() =>
        h(Menu.Root, { open: true }, () =>
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h(Menu.Item, null, () => '1'),
                h(
                  Menu.Item,
                  {
                    nativeButton: true,
                    render: (props: any) =>
                      h('button', { ...props, type: 'button', disabled: true }),
                  },
                  () => '2',
                ),
                h(Menu.Item, null, () => '3'),
              ]),
            ),
          ),
        ),
      )

      const [firstItem, , lastItem] = screen.getAllByRole('menuitem')
      await act(async () => {
        firstItem.focus()
      })

      await user.keyboard('{ArrowDown}')
      await waitFor(() => {
        expect(lastItem).toHaveFocus()
      })

      await user.keyboard('{ArrowUp}')
      await waitFor(() => {
        expect(firstItem).toHaveFocus()
      })
    })
  })
})
