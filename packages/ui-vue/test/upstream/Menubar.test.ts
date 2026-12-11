// Issue numbers in this file are mui/base-ui's: the test titles are upstream's.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import type { VNodeChild } from 'vue'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { Menubar, useMenubarContext } from '../../src/menubar'
import { Menu } from '../../src/menu'
import { DirectionProvider } from '../../src/direction-provider'
import { describeConformance } from './describeConformance'
import { act, flush, isJSDOM, render, screen, waitFor } from './helpers'

async function resetBrowserPointer() {
  if (!isJSDOM) {
    const { userEvent } = await import('vitest/browser')
    await userEvent.unhover(document.body)
  }
}

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

/** A touch `pointerdown` followed by the compatibility `mousedown`, as upstream's helper. */
async function pressWithTouch(element: HTMLElement) {
  domFireEvent.pointerDown(element, { pointerType: 'touch' })
  domFireEvent.mouseDown(element)
  await flush()
}

function isScrollLocked(doc: Document = document) {
  return (
    doc.documentElement.style.overflow === 'hidden' ||
    doc.documentElement.hasAttribute('data-base-ui-scroll-locked') ||
    doc.body.style.overflow === 'hidden'
  )
}

const touchClick = () =>
  new PointerEvent('click', { bubbles: true, cancelable: true, pointerType: 'touch' })

/** The browser's own user events, as upstream's `vitest-browser-react` tests use. */
async function browserUser() {
  const { userEvent } = await import('vitest/browser')
  return userEvent
}

type MenubarProps = Record<string, any>

// `Date` stays real: Vue skips a listener attached in the same millisecond as the event reaching
// an earlier listener on its path, and a frozen clock puts a popup mounted on focus in that window.
const FAKE_TIMERS = {
  toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] as const,
}

describe('<Menubar />', () => {
  beforeEach(async () => {
    await resetBrowserPointer()
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  describeConformance(
    (props) => h(Menubar, props),
    () => ({ refInstanceof: window.HTMLDivElement }),
  )

  it('throws when the menubar context is missing', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const ContextConsumer = defineComponent({
      setup() {
        useMenubarContext()
        return () => null
      },
    })

    try {
      await expect(render(() => h(ContextConsumer))).rejects.toThrow(
        'Base UI: MenubarContext is missing. Menubar parts must be placed within <Menubar>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('ignores a delayed touch click immediately after focus opens another menu', async () => {
    const { user } = await render(() => ContainedTriggerMenubar())

    await user.click(screen.getByTestId('file-trigger'))
    await screen.findByTestId('file-menu')

    const editTrigger = screen.getByTestId('edit-trigger')

    // The focus-open below starts a 300ms wall-clock cooldown during which touch clicks are
    // ignored. Freeze timers so the cooldown cannot expire before the first click.
    vi.useFakeTimers(FAKE_TIMERS)
    try {
      await act(async () => {
        editTrigger.focus()
      })
      screen.getByTestId('edit-menu')

      domFireEvent(editTrigger, touchClick())
      await flush()
      expect(screen.queryByTestId('edit-menu')).not.toBe(null)

      await act(async () => {
        vi.advanceTimersByTime(310)
      })
    } finally {
      vi.useRealTimers()
    }

    domFireEvent(editTrigger, touchClick())
    await flush()

    await waitFor(() => {
      expect(screen.queryByTestId('edit-menu')).toBe(null)
    })
  })

  it('keeps a controlled menu open on a delayed touch click it ignores, until the cooldown ends', async () => {
    const onEditOpenChange = vi.fn()

    const ControlledEditMenubar = defineComponent({
      setup() {
        const editOpen = shallowRef(false)
        return () =>
          h(Menubar, null, () => [
            h(Menu.Root, null, () => [
              h(Menu.Trigger, { 'data-testid': 'file-trigger' }, () => 'File'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'file-menu' }, () =>
                  h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Open')),
                ),
              ),
            ]),
            h(
              Menu.Root,
              {
                open: editOpen.value,
                onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                  onEditOpenChange(nextOpen, eventDetails.reason)
                  editOpen.value = nextOpen
                },
              },
              () => [
                h(Menu.Trigger, { 'data-testid': 'edit-trigger' }, () => 'Edit'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'edit-menu' }, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Copy')),
                  ),
                ),
              ],
            ),
          ])
      },
    })

    const { user } = await render(() => h(ControlledEditMenubar))

    await user.click(screen.getByTestId('file-trigger'))
    await screen.findByTestId('file-menu')

    const editTrigger = screen.getByTestId('edit-trigger')

    vi.useFakeTimers(FAKE_TIMERS)
    try {
      await act(async () => {
        editTrigger.focus()
      })
      screen.getByTestId('edit-menu')
      expect(onEditOpenChange).toHaveBeenLastCalledWith(true, 'trigger-focus')

      domFireEvent(editTrigger, touchClick())
      await flush()
      expect(onEditOpenChange).toHaveBeenLastCalledWith(true, 'trigger-focus')
      expect(editTrigger).toHaveAttribute('data-popup-open')

      await act(async () => {
        vi.advanceTimersByTime(310)
      })
    } finally {
      vi.useRealTimers()
    }

    // Once the cooldown ends, a touch click closes the menu again.
    domFireEvent(editTrigger, touchClick())
    await flush()

    expect(onEditOpenChange).toHaveBeenLastCalledWith(false, 'trigger-press')
    await waitFor(() => {
      expect(screen.queryByTestId('edit-menu')).toBe(null)
    })
  })

  it('closes on a touch item click immediately after focus opens another menu', async () => {
    const { user } = await render(() => ContainedTriggerMenubar())

    await user.click(screen.getByTestId('file-trigger'))
    await screen.findByTestId('file-menu')

    vi.useFakeTimers(FAKE_TIMERS)
    try {
      await act(async () => {
        screen.getByTestId('edit-trigger').focus()
      })

      domFireEvent(screen.getByTestId('edit-item-1'), touchClick())
      await flush()
    } finally {
      vi.useRealTimers()
    }

    await waitFor(() => {
      expect(screen.queryByTestId('edit-menu')).toBe(null)
    })
  })

  it('keeps focus on an outside target when a triggerless menubar menu closes', async () => {
    const TestComponent = defineComponent({
      setup() {
        const open = shallowRef(true)
        return () => [
          h('button', { 'data-testid': 'outside', type: 'button' }, 'Outside'),
          h(Menubar, null, () =>
            h(
              Menu.Root,
              {
                open: open.value,
                onOpenChange: (next: boolean) => {
                  open.value = next
                },
              },
              () =>
                h(Menu.Portal, { keepMounted: true }, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, { 'data-testid': 'triggerless-menu' }, () =>
                      h(Menu.Item, null, () => 'Item'),
                    ),
                  ),
                ),
            ),
          ),
        ]
      },
    })

    const { user } = await render(() => h(TestComponent))
    const outside = screen.getByTestId('outside')

    await user.click(outside)

    await waitFor(() => {
      expect(screen.getByTestId('triggerless-menu')).not.toHaveAttribute('data-open')
    })
    expect(outside).toHaveFocus()
  })

  // All these tests run for contained, detached and multiple contained triggers.
  describe.for([
    { name: 'contained triggers', TestMenubar: ContainedTriggerMenubar },
    { name: 'detached triggers', TestMenubar: DetachedTriggerMenubar },
    { name: 'multiple contained triggers', TestMenubar: MultipleContainedTriggersMenubar },
  ])('when using $name', ({ TestMenubar }) => {
    describe.skipIf(isJSDOM)('click interactions', () => {
      it('should open the menu after clicking on its trigger and close it when clicking again', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        const fileTrigger = screen.getByTestId('file-trigger')

        await user.click(fileTrigger, { delay: 30 } as any)
        await screen.findByTestId('file-menu')

        await user.click(fileTrigger, { delay: 30 } as any)
        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).toBe(null)
        })
      })
    })

    describe.skipIf(isJSDOM)('hover behavior', () => {
      it('should not open submenus on hover when no submenu is already open', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        await user.hover(screen.getByTestId('file-trigger'))

        expect(screen.queryByTestId('file-menu')).toBe(null)
      })

      it('should open submenus on hover when another submenu is already open', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        await user.click(screen.getByTestId('file-trigger'))

        await screen.findByTestId('file-menu')
        await waitFor(() => {
          expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')
        })

        const editTrigger = screen.queryByTestId('edit-trigger')
        expect(editTrigger).not.toBe(null)

        await user.hover(editTrigger!)

        await waitFor(() => {
          expect(screen.queryByTestId('edit-menu')).not.toBe(null)
        })

        expect(screen.queryByTestId('file-menu')).toBe(null)

        await user.hover(screen.getByTestId('view-trigger'))

        await waitFor(() => {
          expect(screen.queryByTestId('view-menu')).not.toBe(null)
        })

        expect(screen.queryByTestId('edit-menu')).toBe(null)
      })

      it('should open nested submenus on hover when parent menu is open', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        await user.click(screen.getByTestId('file-trigger'))

        await waitFor(() => {
          expect(screen.getByTestId('file-menu')).not.toBe(null)
        })
        await waitFor(() => {
          expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')
        })

        await wait(50)

        const shareTrigger = await screen.findByTestId('share-trigger')
        await user.hover(shareTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('share-menu')).not.toBe(null)
        })
      })

      it('should open another menu on hover when a nested submenu is open', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        await user.click(screen.getByTestId('file-trigger'))

        await waitFor(() => {
          expect(screen.getByTestId('file-menu')).not.toBe(null)
        })
        await waitFor(() => {
          expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')
        })

        const shareTrigger = await screen.findByTestId('share-trigger')
        await user.hover(shareTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('share-menu')).not.toBe(null)
        })

        await user.hover(screen.getByTestId('share-item-1'))

        await user.hover(screen.getByTestId('edit-trigger'))

        await waitFor(() => {
          expect(screen.queryByTestId('edit-menu')).not.toBe(null)
        })

        expect(screen.queryByTestId('file-menu')).toBe(null)
        expect(screen.queryByTestId('share-menu')).toBe(null)
      })
    })

    describe('focus behavior', () => {
      it('focuses a menubar item without immediately opening the menu', async () => {
        const { user } = await render(() => TestMenubar())

        await user.tab()

        const fileTrigger = screen.getByTestId('file-trigger')
        await waitFor(() => {
          expect(fileTrigger).toHaveFocus()
        })
        expect(screen.queryByTestId('file-menu')).toBe(null)

        await wait(50)

        await user.keyboard('{Enter}')
        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })
      })
    })

    describe.skipIf(isJSDOM)('closeOnClick on nested items behavior', () => {
      it('should respect closeOnClick on nested items when the menu was opened on click', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        await user.click(screen.getByTestId('view-trigger'), { delay: 30 } as any)
        await screen.findByTestId('view-menu')

        await user.hover(screen.getByTestId('layout-trigger'))

        await screen.findByTestId('layout-menu')

        await user.click(screen.getByTestId('layout-item-2'), { delay: 30 } as any)

        // The layout menu should not close after clicking an item
        await waitFor(() => {
          expect(screen.queryByTestId('layout-menu')).not.toBe(null)
        })
      })

      // https://github.com/mui/base-ui/issues/2092
      it('should respect closeOnClick on nested items when the menu was opened on hover', async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        await user.click(screen.getByTestId('file-trigger'), { delay: 30 } as any)
        await screen.findByTestId('file-menu')

        await user.hover(screen.getByTestId('view-trigger'))
        await screen.findByTestId('view-menu')

        await user.hover(screen.getByTestId('layout-trigger'))

        await screen.findByTestId('layout-menu')

        await user.click(screen.getByTestId('layout-item-2'), { delay: 30 } as any)

        await waitFor(() => {
          expect(screen.queryByTestId('layout-menu')).not.toBe(null)
        })
      })
    })

    describe('keyboard interactions', () => {
      it('should navigate between menubar items with arrow keys', async () => {
        const { user } = await render(() => TestMenubar())

        const fileTrigger = screen.getByTestId('file-trigger')
        const editTrigger = screen.getByTestId('edit-trigger')

        await act(async () => {
          fileTrigger.focus()
        })

        await waitFor(() => {
          expect(fileTrigger).toHaveFocus()
        })

        await user.keyboard('{ArrowRight}')

        await waitFor(() => {
          expect(editTrigger).toHaveFocus()
        })
      })

      it('moves focus to the first and last triggers with Home and End', async () => {
        const { user } = await render(() => TestMenubar())

        const fileTrigger = screen.getByTestId('file-trigger')
        const viewTrigger = screen.getByTestId('view-trigger')

        await act(async () => {
          fileTrigger.focus()
        })

        await user.keyboard('{End}')
        await waitFor(() => {
          expect(viewTrigger).toHaveFocus()
        })

        await user.keyboard('{Home}')
        await waitFor(() => {
          expect(fileTrigger).toHaveFocus()
        })
      })

      it('should open the menu with Space key', async () => {
        const { user } = await render(() => TestMenubar())
        const fileTrigger = screen.getByTestId('file-trigger')

        await act(async () => {
          fileTrigger.focus()
        })

        await user.keyboard(' ')

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })
      })

      it('should navigate within the menu using arrow keys', async () => {
        const { user } = await render(() => TestMenubar())
        const fileTrigger = screen.getByTestId('file-trigger')

        await act(async () => {
          fileTrigger.focus()
        })
        await user.keyboard('{Enter}')

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })

        const firstItem = screen.getByTestId('file-item-1')
        await waitFor(() => {
          expect(firstItem).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        const secondItem = screen.getByTestId('file-item-2')
        await waitFor(() => {
          expect(secondItem).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        const shareTrigger = screen.getByTestId('share-trigger')
        await waitFor(() => {
          expect(shareTrigger).toHaveFocus()
        })
      })

      it('should open the submenu with right arrow key', async () => {
        const { user } = await render(() => TestMenubar())
        const fileTrigger = screen.getByTestId('file-trigger')

        await act(async () => {
          fileTrigger.focus()
        })
        await user.keyboard('{Enter}')
        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })

        await waitFor(() => {
          expect(screen.getByTestId('file-item-1')).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(screen.getByTestId('file-item-2')).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(screen.getByTestId('share-trigger')).toHaveFocus()
        })

        await user.keyboard('{ArrowRight}')

        await waitFor(() => {
          expect(screen.queryByTestId('share-menu')).not.toBe(null)
        })

        const submenuItem = screen.getByTestId('share-item-1')
        await waitFor(() => {
          expect(submenuItem).toHaveFocus()
        })
      })

      it.skipIf(isJSDOM)('should close the menu with Escape key', async () => {
        const { user } = await render(() => TestMenubar())
        const fileTrigger = screen.getByTestId('file-trigger')

        await act(async () => {
          fileTrigger.focus()
        })

        await user.keyboard('{Enter}')

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })

        await user.keyboard('{Escape}')

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).toBe(null)
        })
      })

      it('should close submenu with left arrow key and return focus to submenu trigger', async () => {
        const { user } = await render(() => TestMenubar())
        const fileTrigger = screen.getByTestId('file-trigger')

        await act(async () => {
          fileTrigger.focus()
        })
        await user.keyboard('{Enter}')
        await waitFor(() => {
          expect(screen.getByTestId('file-item-1')).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(screen.getByTestId('file-item-2')).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')

        const shareTrigger = screen.getByTestId('share-trigger')
        await waitFor(() => {
          expect(shareTrigger).toHaveFocus()
        })

        await user.keyboard('{ArrowRight}')
        await waitFor(() => {
          expect(screen.queryByTestId('share-menu')).not.toBe(null)
        })
        // The submenu focuses its first item a frame after opening.
        await waitFor(() => {
          expect(screen.getByTestId('share-item-1')).toHaveFocus()
        })

        await user.keyboard('{ArrowLeft}')

        await waitFor(() => {
          expect(screen.queryByTestId('share-menu')).toBe(null)
        })

        expect(shareTrigger).toHaveFocus()
      })

      it.skipIf(!isJSDOM)(
        'closes open submenus when navigating to the next menubar item with ArrowRight',
        async () => {
          const rootOnOpenChange = vi.fn()
          const submenuOnOpenChange = vi.fn()
          const nextOnOpenChange = vi.fn()

          const { user } = await render(() =>
            h(Menubar, null, () => [
              h(Menu.Root, { onOpenChange: rootOnOpenChange }, () => [
                h(Menu.Trigger, { 'data-testid': 'menubar-file-trigger' }, () => 'File'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'menubar-file-menu' }, () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, { 'data-testid': 'menubar-file-item' }, () => 'Item 1'),
                      h(Menu.SubmenuRoot, { onOpenChange: submenuOnOpenChange }, () => [
                        h(
                          Menu.SubmenuTrigger,
                          { 'data-testid': 'menubar-submenu-trigger' },
                          () => 'Share',
                        ),
                        h(Menu.Portal, null, () =>
                          h(Menu.Positioner, { 'data-testid': 'menubar-submenu-menu' }, () =>
                            h(Menu.Popup, null, () =>
                              h(
                                Menu.Item,
                                { 'data-testid': 'menubar-submenu-item' },
                                () => 'Email',
                              ),
                            ),
                          ),
                        ),
                      ]),
                    ]),
                  ),
                ),
              ]),
              h(Menu.Root, { onOpenChange: nextOnOpenChange }, () => [
                h(Menu.Trigger, { 'data-testid': 'menubar-next-trigger' }, () => 'Edit'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'menubar-next-menu' }, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Edit Item')),
                  ),
                ),
              ]),
            ]),
          )
          const fileTrigger = screen.getByTestId('menubar-file-trigger')

          await act(async () => {
            fileTrigger.focus()
          })
          await user.keyboard('{Enter}')
          await screen.findByTestId('menubar-file-menu')

          await waitFor(() => {
            expect(screen.getByTestId('menubar-file-item')).toHaveFocus()
          })

          await user.keyboard('{ArrowDown}')
          const submenuTrigger = screen.getByTestId('menubar-submenu-trigger')
          await waitFor(() => {
            expect(submenuTrigger).toHaveFocus()
          })

          await user.keyboard('{ArrowRight}')
          await screen.findByTestId('menubar-submenu-menu')

          await waitFor(() => {
            expect(screen.getByTestId('menubar-submenu-item')).toHaveFocus()
          })

          await user.keyboard('{ArrowRight}')

          await screen.findByTestId('menubar-next-menu')

          await waitFor(() => {
            expect(screen.queryByTestId('menubar-submenu-menu')).toBe(null)
          })

          await waitFor(() => {
            expect(screen.queryByTestId('menubar-file-menu')).toBe(null)
          })

          expect(submenuOnOpenChange.mock.lastCall?.[0]).toBe(false)
          expect(rootOnOpenChange.mock.lastCall?.[0]).toBe(false)
          expect(nextOnOpenChange.mock.lastCall?.[0]).toBe(true)
        },
      )

      // Doesn't work in headless mode.
      it.skipIf(!isJSDOM)(
        'should navigate between menus using left/right arrow keys when menus are open',
        async () => {
          const { user } = await render(() => TestMenubar())
          const fileTrigger = screen.getByTestId('file-trigger')

          await act(async () => {
            fileTrigger.focus()
          })
          await user.keyboard('{Enter}')

          await waitFor(() => {
            expect(screen.queryByTestId('file-menu')).not.toBe(null)
          })

          await user.keyboard('{ArrowRight}')

          await waitFor(() => {
            expect(screen.queryByTestId('file-menu')).toBe(null)
          })
          await waitFor(() => {
            expect(screen.queryByTestId('edit-menu')).not.toBe(null)
          })
        },
      )
    })

    describe.skipIf(!isJSDOM)('mixed mouse and keyboard interactions', () => {
      it('should allow keyboard navigation after opening a menu with mouse click', async () => {
        const { user } = await render(() => TestMenubar())

        await user.click(screen.getByTestId('file-trigger'))

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })

        await user.keyboard('{ArrowDown}')
        const firstItem = screen.getByTestId('file-item-1')
        await waitFor(() => {
          expect(firstItem).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        const secondItem = screen.getByTestId('file-item-2')
        await waitFor(() => {
          expect(secondItem).toHaveFocus()
        })
      })

      it('should allow clicking a menu trigger then navigating to another menu with keyboard', async () => {
        const { user } = await render(() => TestMenubar())

        await user.click(screen.getByTestId('file-trigger'))

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })

        await user.keyboard('{ArrowRight}')

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).toBe(null)
        })
        await waitFor(() => {
          expect(screen.queryByTestId('edit-menu')).not.toBe(null)
        })
      })
    })

    describe.skipIf(!isJSDOM)('touch interactions', () => {
      it('closes the entire tree on a single outside press after opening a submenu', async () => {
        await render(() =>
          h('div', null, [TestMenubar(), h('button', { 'data-testid': 'outside' }, 'Outside')]),
        )

        await pressWithTouch(screen.getByTestId('file-trigger'))

        await screen.findByTestId('file-menu')

        const shareTrigger = await screen.findByTestId('share-trigger')
        await pressWithTouch(shareTrigger)

        await screen.findByTestId('share-menu')

        await pressWithTouch(screen.getByTestId('outside'))

        // The submenu lives inside the file menu, so it is gone once the file menu closes.
        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).toBe(null)
        })
        expect(screen.queryByTestId('share-menu')).toBe(null)
      })
    })

    describe.skipIf(isJSDOM)('scroll locking', () => {
      it.each([
        { name: 'unmounted while closed', keepMounted: false },
        { name: 'kept mounted while closed', keepMounted: true },
      ])(
        'applies scroll lock when a touch-opened submenu $name covers the viewport width',
        async ({ keepMounted }) => {
          await render(() =>
            h(Menubar, { modal: true, style: { display: 'flex' } }, () =>
              h(Menu.Root, null, () => [
                h(Menu.Trigger, { 'data-testid': 'file-trigger' }, () => 'File'),
                h(Menu.Portal, { keepMounted }, () =>
                  h(
                    Menu.Positioner,
                    { 'data-testid': 'file-menu', style: { width: 'calc(100vw - 10px)' } },
                    () => h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Open')),
                  ),
                ),
              ]),
            ),
          )

          await pressWithTouch(screen.getByTestId('file-trigger'))

          const menu = await screen.findByRole('menu')
          const doc = menu.ownerDocument

          await waitFor(() => {
            expect(isScrollLocked(doc)).toBe(true)
          })
        },
      )

      it('does not apply scroll lock when a touch-opened submenu is narrower than the viewport', async () => {
        await render(() =>
          h(Menubar, { modal: true, style: { display: 'flex' } }, () =>
            h(Menu.Root, null, () => [
              h(Menu.Trigger, { 'data-testid': 'file-trigger' }, () => 'File'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'file-menu', style: { width: '240px' } }, () =>
                  h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Open')),
                ),
              ),
            ]),
          ),
        )

        await pressWithTouch(screen.getByTestId('file-trigger'))

        const menu = await screen.findByRole('menu')
        const doc = menu.ownerDocument

        expect(isScrollLocked(doc)).toBe(false)
      })

      it('updates scroll lock when handing off between top-level touch-opened menus', async () => {
        await render(() =>
          h(Menubar, { modal: true, style: { display: 'flex' } }, () => [
            h(Menu.Root, null, () => [
              h(Menu.Trigger, { 'data-testid': 'file-trigger' }, () => 'File'),
              h(Menu.Portal, null, () =>
                h(
                  Menu.Positioner,
                  { 'data-testid': 'file-menu', style: { width: 'calc(100vw - 10px)' } },
                  () => h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Open')),
                ),
              ),
            ]),
            h(Menu.Root, null, () => [
              h(Menu.Trigger, { 'data-testid': 'edit-trigger' }, () => 'Edit'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'edit-menu', style: { width: '240px' } }, () =>
                  h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Copy')),
                ),
              ),
            ]),
          ]),
        )

        const fileTrigger = screen.getByTestId('file-trigger')
        const editTrigger = screen.getByTestId('edit-trigger')
        const doc = fileTrigger.ownerDocument

        await pressWithTouch(fileTrigger)

        await screen.findByTestId('file-menu')

        await waitFor(() => {
          expect(isScrollLocked(doc)).toBe(true)
        })

        await pressWithTouch(editTrigger)

        await screen.findByTestId('edit-menu')

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).toBe(null)
        })

        await waitFor(() => {
          expect(isScrollLocked(doc)).toBe(false)
        })
      })
    })

    describe.skipIf(!isJSDOM)('prop: loopFocus', () => {
      describe('when loopFocus == true', () => {
        it('should loop around to the first item after the last one', async () => {
          const { user } = await render(() => TestMenubar({ loopFocus: true }))

          const firstItem = screen.getByTestId('file-trigger')
          await act(async () => {
            firstItem.focus()
          })

          await user.keyboard('{ArrowRight}')
          await user.keyboard('{ArrowRight}')

          const lastItem = screen.getByTestId('view-trigger')
          expect(lastItem).toHaveFocus()

          await user.keyboard('{ArrowRight}')
          expect(firstItem).toHaveFocus()
        })

        it('should loop around to the last item after the first one', async () => {
          const { user } = await render(() => TestMenubar({ loopFocus: true }))

          const fileTrigger = screen.getByTestId('file-trigger')
          await act(async () => {
            fileTrigger.focus()
          })

          await waitFor(() => {
            expect(fileTrigger).toHaveFocus()
          })

          await user.keyboard('{ArrowLeft}')
          const lastItem = screen.getByTestId('view-trigger')
          await waitFor(() => {
            expect(lastItem).toHaveFocus()
          })
        })
      })

      describe('when loopFocus == false', () => {
        it('should stay on the last item when navigating beyond it', async () => {
          const { user } = await render(() => TestMenubar({ loopFocus: false }))

          const fileTrigger = screen.getByTestId('file-trigger')
          await act(async () => {
            fileTrigger.focus()
          })

          await user.keyboard('{ArrowRight}')
          await waitFor(() => {
            expect(screen.queryByTestId('edit-trigger')).not.toBe(null)
          })

          await user.keyboard('{ArrowRight}')

          const lastItem = screen.getByTestId('view-trigger')
          await waitFor(() => {
            expect(lastItem).toHaveFocus()
          })

          await user.keyboard('{ArrowRight}')
          await waitFor(() => {
            expect(lastItem).toHaveFocus()
          })
        })

        it('should stay on the first item when navigating before it', async () => {
          const { user } = await render(() => TestMenubar({ loopFocus: false }))

          const firstItem = screen.getByTestId('file-trigger')
          await act(async () => {
            firstItem.focus()
          })

          await user.keyboard('{ArrowLeft}')
          expect(firstItem).toHaveFocus()
        })
      })
    })

    describe('prop: disabled', () => {
      it('disables child menus when menubar is disabled', async () => {
        const { user } = await render(() => TestMenubar({ disabled: true }))

        const fileTrigger = screen.getByTestId('file-trigger')

        expect(fileTrigger).toHaveAttribute('disabled')

        await user.tab()
        expect(fileTrigger).not.toHaveFocus()
        expect(document.body).toHaveFocus()

        await user.click(fileTrigger)
        expect(screen.queryByTestId('file-menu')).toBe(null)
      })
    })

    it.skipIf(isJSDOM)(
      'correctly opens new menu on hover after clicking on its trigger and entering from hover (#2222)',
      async () => {
        const user = await browserUser()
        await render(() => TestMenubar())

        const fileTrigger = screen.getByTestId('file-trigger')
        const editTrigger = screen.getByTestId('edit-trigger')
        await user.click(fileTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })
        await waitFor(() => {
          expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')
        })

        await user.hover(editTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('edit-menu')).not.toBe(null)
        })

        await user.click(editTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('edit-menu')).toBe(null)
        })
        await waitFor(() => {
          expect(screen.getByRole('menubar')).not.toHaveAttribute('data-has-submenu-open')
        })

        await user.click(fileTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('file-menu')).not.toBe(null)
        })
        await waitFor(() => {
          expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')
        })

        await user.hover(editTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('edit-menu')).not.toBe(null)
        })
      },
    )

    describe('role', () => {
      it('sets role="menubar" on the root element', async () => {
        await render(() => TestMenubar())
        expect(screen.queryByRole('menubar')).not.toBe(null)
      })

      it('sets aria-orientation on the root element', async () => {
        await render(() => h(Menubar, { orientation: 'vertical' }))
        expect(screen.getByRole('menubar')).toHaveAttribute('aria-orientation', 'vertical')
      })

      it('moves between triggers with the main-axis arrow keys when vertical', async () => {
        const { user } = await render(() =>
          h(Menubar, { orientation: 'vertical' }, () => [
            SimpleMenu('first-trigger', 'File', 'New'),
            SimpleMenu('second-trigger', 'Edit', 'Undo'),
          ]),
        )

        const firstTrigger = screen.getByTestId('first-trigger')
        await act(async () => {
          firstTrigger.focus()
        })

        await user.keyboard('[ArrowDown]')

        expect(screen.getByTestId('second-trigger')).toHaveFocus()
        expect(screen.queryByRole('menu')).toBe(null)
      })

      it.each([
        { direction: 'ltr', openKey: 'ArrowRight', oppositeKey: 'ArrowLeft' },
        { direction: 'rtl', openKey: 'ArrowLeft', oppositeKey: 'ArrowRight' },
      ] as const)(
        'opens a menu of a vertical $direction menubar with $openKey',
        async ({ direction, openKey, oppositeKey }) => {
          const { user } = await render(() =>
            h(DirectionProvider, { direction }, () =>
              h(Menubar, { orientation: 'vertical' }, () =>
                SimpleMenu('first-trigger', 'File', 'New'),
              ),
            ),
          )

          const firstTrigger = screen.getByTestId('first-trigger')
          await act(async () => {
            firstTrigger.focus()
          })

          await user.keyboard(`[${oppositeKey}]`)
          expect(screen.queryByRole('menu')).toBe(null)

          await user.keyboard(`[${openKey}]`)

          await screen.findByRole('menu')
        },
      )

      it('sets role="menuitem" on menu triggers', async () => {
        await render(() => TestMenubar())
        const menuItems = screen.getAllByRole('menuitem')
        expect(menuItems).toHaveLength(3)
      })
    })
  })

  it('renders contained top-level portal ownership as an allowed menubar child', async () => {
    const { user } = await render(() => ContainedTriggerMenubar())

    await user.click(screen.getByTestId('file-trigger'))

    const fileMenu = await screen.findByTestId('file-menu')
    const fileMenuPortal = fileMenu.closest('[data-base-ui-portal]')
    const fileMenuPortalId = fileMenuPortal?.id ?? ''
    const owner = screen.getByRole('menubar').querySelector('span[aria-owns]')

    expect(fileMenuPortalId).not.toBe('')
    expect(owner).toHaveAttribute('role', 'group')
    expect(owner).not.toHaveAttribute('aria-hidden')
    expect(owner).toHaveAttribute('aria-owns', fileMenuPortalId)
  })

  it('renders detached top-level portal ownership without an accessibility role', async () => {
    const { user } = await render(() => DetachedTriggerMenubar())

    await user.click(screen.getByTestId('file-trigger'))

    const fileMenu = await screen.findByTestId('file-menu')
    const fileMenuPortal = fileMenu.closest('[data-base-ui-portal]')
    const fileMenuPortalId = fileMenuPortal?.id ?? ''
    const owner = fileMenu.ownerDocument.querySelector('span[aria-owns]')

    expect(fileMenuPortalId).not.toBe('')
    expect(owner).toHaveAttribute('aria-owns', fileMenuPortalId)
    // The portal renders outside the menubar, so the `group` workaround would only add a stray
    // accessible group.
    expect(screen.getByRole('menubar')).not.toContainElement(owner as HTMLElement | null)
    expect(owner).not.toHaveAttribute('role')
  })

  describe('disabled state', () => {
    it('keeps the menubar reachable when the first trigger is disabled', async () => {
      const { user } = await render(() =>
        h(Menubar, { style: { display: 'flex' } }, () => [
          h(Menu.Root, null, () => [
            h(Menu.Trigger, { disabled: true, 'data-testid': 'file-trigger' }, () => 'File'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Open')),
              ),
            ),
          ]),
          SimpleMenu('edit-trigger', 'Edit', 'Copy'),
        ]),
      )

      const fileTrigger = screen.getByTestId('file-trigger')
      const editTrigger = screen.getByTestId('edit-trigger')

      expect(fileTrigger).toHaveAttribute('disabled')
      expect(fileTrigger).toHaveAttribute('tabindex', '-1')
      expect(editTrigger).toHaveAttribute('tabindex', '0')

      // The disabled first trigger must not swallow the only tab stop.
      await user.tab()
      expect(editTrigger).toHaveFocus()
    })

    it('disables menu items while the menubar is disabled', async () => {
      const handleClick = vi.fn()
      const { user } = await render(() =>
        h(Menubar, { disabled: true }, () =>
          h(Menu.Root, { open: true }, () => [
            h(Menu.Trigger, { 'data-testid': 'file-trigger' }, () => 'File'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () =>
                  h(Menu.Item, { 'data-testid': 'file-item', onClick: handleClick }, () => 'Open'),
                ),
              ),
            ),
          ]),
        ),
      )

      const item = screen.getByTestId('file-item')
      expect(item).toHaveAttribute('aria-disabled', 'true')

      await user.click(item)
      expect(handleClick).not.toHaveBeenCalled()
    })
  })
})

function SimpleMenu(testId: string, label: string, itemLabel: string) {
  return h(Menu.Root, null, () => [
    h(Menu.Trigger, { 'data-testid': testId }, () => label),
    h(Menu.Portal, null, () =>
      h(Menu.Positioner, null, () =>
        h(Menu.Popup, null, () => h(Menu.Item, null, () => itemLabel)),
      ),
    ),
  ])
}

function ContainedTriggerMenubar(props: MenubarProps = {}) {
  return h(Menubar, { ...props, style: { maxWidth: '25vw', display: 'flex' } }, () => [
    h(Menu.Root, null, () => [
      h(Menu.Trigger, { 'data-testid': 'file-trigger' }, () => 'File'),
      h(Menu.Portal, null, () =>
        h(Menu.Positioner, { 'data-testid': 'file-menu' }, () =>
          h(Menu.Popup, null, () => [
            h(Menu.Item, { 'data-testid': 'file-item-1' }, () => 'Open'),
            h(Menu.Item, { 'data-testid': 'file-item-2' }, () => 'Save'),
            h(Menu.SubmenuRoot, null, () => [
              h(Menu.SubmenuTrigger, { 'data-testid': 'share-trigger' }, () => 'Share'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'share-menu' }, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, { 'data-testid': 'share-item-1' }, () => 'Email'),
                    h(Menu.Item, { 'data-testid': 'share-item-2' }, () => 'Print'),
                  ]),
                ),
              ),
            ]),
          ]),
        ),
      ),
    ]),
    h(Menu.Root, null, () => [
      h(Menu.Trigger, { 'data-testid': 'edit-trigger' }, () => 'Edit'),
      h(Menu.Portal, null, () =>
        h(Menu.Positioner, { 'data-testid': 'edit-menu' }, () =>
          h(Menu.Popup, null, () => [
            h(Menu.Item, { 'data-testid': 'edit-item-1' }, () => 'Copy'),
            h(Menu.Item, { 'data-testid': 'edit-item-2' }, () => 'Paste'),
          ]),
        ),
      ),
    ]),
    h(Menu.Root, null, () => [
      h(Menu.Trigger, { 'data-testid': 'view-trigger' }, () => 'View'),
      h(Menu.Portal, null, () =>
        h(Menu.Positioner, { 'data-testid': 'view-menu' }, () =>
          h(Menu.Popup, null, () => [
            h(Menu.Item, { 'data-testid': 'view-item-1' }, () => 'Zoom In'),
            h(Menu.Item, { 'data-testid': 'view-item-2' }, () => 'Zoom Out'),
            h(Menu.SubmenuRoot, null, () => [
              h(Menu.SubmenuTrigger, { 'data-testid': 'layout-trigger' }, () => 'Layout'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'layout-menu' }, () =>
                  h(Menu.Popup, null, () =>
                    h(Menu.RadioGroup, { defaultValue: 'single' }, () => [
                      h(
                        Menu.RadioItem,
                        { value: 'single', 'data-testid': 'layout-item-1' },
                        () => 'Single column',
                      ),
                      h(
                        Menu.RadioItem,
                        { value: 'two', 'data-testid': 'layout-item-2' },
                        () => 'Two columns',
                      ),
                    ]),
                  ),
                ),
              ),
            ]),
          ]),
        ),
      ),
    ]),
  ])
}

type RadioItem = {
  type: 'radioItem'
  label: string
  value: string
  testId?: string
  disabled?: boolean
}

type ContentItem =
  | { type: 'item'; label: string; testId?: string; disabled?: boolean }
  | {
      type: 'submenu'
      label: string
      testId?: string
      menuTestId?: string
      items: ContentItem[]
    }
  | { type: 'radioGroup'; defaultValue?: string; items: RadioItem[] }
  | RadioItem

type MenuDefinition = {
  label: string
  triggerTestId?: string
  menuTestId?: string
  items: ContentItem[]
}

function renderMenuContentItem(item: ContentItem, key: string): VNodeChild {
  switch (item.type) {
    case 'item':
      return h(
        Menu.Item,
        { disabled: item.disabled, 'data-testid': item.testId, key },
        () => item.label,
      )
    case 'submenu':
      return h(Menu.SubmenuRoot, { key }, () => [
        h(Menu.SubmenuTrigger, { 'data-testid': item.testId }, () => item.label),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, { 'data-testid': item.menuTestId }, () =>
            h(Menu.Popup, null, () =>
              item.items.map((subItem, subIndex) =>
                renderMenuContentItem(subItem, `${key}.${subIndex}`),
              ),
            ),
          ),
        ),
      ])
    case 'radioGroup':
      return h(Menu.RadioGroup, { defaultValue: item.defaultValue, key }, () =>
        item.items.map((radioItem, radioIndex) =>
          renderMenuContentItem(radioItem, `${key}.${radioIndex}`),
        ),
      )
    case 'radioItem':
      return h(
        Menu.RadioItem,
        { value: item.value, 'data-testid': item.testId, disabled: item.disabled, key },
        () => item.label,
      )
    default:
      return null
  }
}

const menuContents: Record<string, MenuDefinition> = {
  file: {
    label: 'File',
    triggerTestId: 'file-trigger',
    menuTestId: 'file-menu',
    items: [
      { type: 'item', label: 'Open', testId: 'file-item-1' },
      { type: 'item', label: 'Save', testId: 'file-item-2' },
      {
        type: 'submenu',
        label: 'Share',
        testId: 'share-trigger',
        menuTestId: 'share-menu',
        items: [
          { type: 'item', label: 'Email', testId: 'share-item-1' },
          { type: 'item', label: 'Print', testId: 'share-item-2' },
        ],
      },
    ],
  },
  edit: {
    label: 'Edit',
    triggerTestId: 'edit-trigger',
    menuTestId: 'edit-menu',
    items: [
      { type: 'item', label: 'Copy', testId: 'edit-item-1' },
      { type: 'item', label: 'Paste', testId: 'edit-item-2' },
    ],
  },
  view: {
    label: 'View',
    triggerTestId: 'view-trigger',
    menuTestId: 'view-menu',
    items: [
      { type: 'item', label: 'Zoom In', testId: 'view-item-1' },
      { type: 'item', label: 'Zoom Out', testId: 'view-item-2' },
      {
        type: 'submenu',
        label: 'Layout',
        testId: 'layout-trigger',
        menuTestId: 'layout-menu',
        items: [
          {
            type: 'radioGroup',
            defaultValue: 'single',
            items: [
              {
                type: 'radioItem',
                value: 'single',
                label: 'Single column',
                testId: 'layout-item-1',
              },
              { type: 'radioItem', value: 'two', label: 'Two columns', testId: 'layout-item-2' },
            ],
          },
        ],
      },
    ],
  },
}

/** A Menu.Root whose content comes from the payload of the trigger that opened it. */
function DynamicMenu(props: { handle?: any; children?: () => VNodeChild }) {
  return h(
    Menu.Root,
    { handle: props.handle },
    ({ payload: menu }: { payload?: MenuDefinition }) => [
      props.children?.(),
      h(Menu.Portal, null, () =>
        h(Menu.Positioner, { 'data-testid': menu?.menuTestId }, () =>
          h(Menu.Popup, null, () =>
            (menu?.items ?? []).map((item, index) => renderMenuContentItem(item, `item-${index}`)),
          ),
        ),
      ),
    ],
  )
}

function menuTriggers(handle?: any) {
  return Object.entries(menuContents).map(([key, menuDef]) =>
    h(
      Menu.Trigger,
      { handle, payload: menuDef, key, 'data-testid': menuDef.triggerTestId },
      () => menuDef.label,
    ),
  )
}

const DetachedTriggerMenubarComponent = defineComponent({
  props: { menubarProps: { type: Object, default: () => ({}) } },
  setup(props) {
    const testMenuHandle = new Menu.Handle<MenuDefinition>()
    return () => [
      h(Menubar, { ...props.menubarProps, style: { maxWidth: '25vw', display: 'flex' } }, () =>
        menuTriggers(testMenuHandle),
      ),
      DynamicMenu({ handle: testMenuHandle }),
    ]
  },
})

function DetachedTriggerMenubar(props: MenubarProps = {}) {
  return h(DetachedTriggerMenubarComponent, { menubarProps: props })
}

function MultipleContainedTriggersMenubar(props: MenubarProps = {}) {
  return h(Menubar, { ...props, style: { maxWidth: '25vw', display: 'flex' } }, () =>
    DynamicMenu({ children: () => menuTriggers() }),
  )
}

describe('filterable menubar menus', () => {
  beforeEach(async () => {
    await resetBrowserPointer()
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  it.each(['horizontal', 'vertical'] as const)(
    'preserves %s trigger navigation',
    async (orientation) => {
      const { user } = await render(() =>
        h(Menubar, { orientation }, () => [
          h(Menu.FilterProvider, null, () =>
            h(Menu.Root, null, () => [
              h(Menu.Trigger, null, () => 'File'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Input, { 'aria-label': 'Filter file actions' }),
                    h(Menu.List, null, () => [
                      h(Menu.Item, null, () => 'New file'),
                      h(Menu.Item, null, () => 'Open file'),
                    ]),
                  ]),
                ),
              ),
            ]),
          ),
          SimpleMenu('edit-trigger', 'Edit', 'Copy'),
        ]),
      )
      const file = screen.getByRole('menuitem', { name: 'File' })
      const edit = screen.getByRole('menuitem', { name: 'Edit' })
      const nextKey = orientation === 'vertical' ? '[ArrowDown]' : '[ArrowRight]'
      const openKey = orientation === 'vertical' ? '[ArrowRight]' : '[ArrowDown]'
      await act(async () => file.focus())
      await user.keyboard(nextKey)
      await waitFor(() => expect(edit).toHaveFocus())
      expect(screen.queryByRole('searchbox')).toBe(null)

      await act(async () => file.focus())
      await user.keyboard(openKey)
      const input = await screen.findByRole('searchbox')
      await waitFor(() => expect(input).toHaveFocus())
      expect(screen.getByRole('menuitem', { name: 'New file' })).toHaveAttribute('data-highlighted')
    },
  )
})
