import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Fragment, defineComponent, h, onMounted, ref, watch } from 'vue'
import { createEvent, fireEvent as domFireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import type { CDPSession } from '@vitest/browser-playwright'
import { platform } from '@hamur/ui-utils/platform'
import { REASONS, createChangeEventDetails } from '@hamur/ui-core'
import { Menu, useMenuRootContext } from '../../src/menu'
import { Dialog } from '../../src/dialog'
import { DirectionProvider } from '../../src/direction-provider'
import { popupConformanceTests } from './popupConformanceTests'
import { popupListConformanceTests } from './popupListConformanceTests'
import { act, fireEvent, flush, isJSDOM, render, screen, waitFor } from './helpers'

// Segment 1 helpers
async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
  }
  await flush()
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function waitSingleFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
}

/** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
const fire = (name: string, target: Element | Document | Window, init?: object) =>
  fireEvent(target, (createEvent as any)[name](target, init))

async function resetBrowserPointer() {
  if (!isJSDOM) {
    const { userEvent: browserUserEvent } = await import('vitest/browser')
    await browserUserEvent.unhover(document.body)
  }
}

async function enterWithMouse(element: HTMLElement, init?: MouseEventInit) {
  await fire('pointerEnter', element, { pointerType: 'mouse', ...init })
  await fire('mouseEnter', element, init)
  await fire('mouseMove', element, init)
}

async function pressWithScreenReader(element: Element) {
  const pointerInit = { pointerType: 'mouse', width: 1, height: 1, pressure: 0 }
  await fire('pointerDown', element, { ...pointerInit, detail: 0, buttons: 0 })
  await fire('mouseDown', element, { detail: 0 })
  await fire('pointerUp', element, pointerInit)
  await fire('mouseUp', element, { detail: 0 })
  await fireEvent.click(element, { detail: 0 })
}

const TEST_MENU_PROP_NAMES = [
  'rootProps',
  'portalProps',
  'popupProps',
  'triggerProps',
  'submenuProps',
  'submenuTriggerProps',
]

const TestMenuContents = defineComponent({
  name: 'TestMenuContents',
  props: TEST_MENU_PROP_NAMES,
  setup(props: any, { slots }) {
    return () => {
      const { rootProps, portalProps, submenuProps, submenuTriggerProps, popupProps } = props
      const { children: popupChildren, ...popupRest } = popupProps ?? {}
      return h(Menu.Root, rootProps, () => [
        slots.default?.(),
        h(Menu.Portal, portalProps, () =>
          h(Menu.Positioner, { 'data-testid': 'menu-positioner' }, () =>
            h(
              Menu.Popup,
              { 'data-testid': 'menu', ...popupRest },
              () =>
                (typeof popupChildren === 'function' ? popupChildren() : popupChildren) ?? [
                  h(Menu.Item, { 'data-testid': 'item-1' }, () => 'Item 1'),
                  h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                  h(Menu.Item, { 'data-testid': 'item-3', disabled: true }, () => 'Item 3'),
                  h(Menu.SubmenuRoot, submenuProps, () => [
                    h(
                      Menu.SubmenuTrigger,
                      { 'data-testid': 'submenu-trigger', ...submenuTriggerProps },
                      () => 'Item 4',
                    ),
                    h(Menu.Portal, null, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, { 'data-testid': 'submenu' }, () => [
                          h(Menu.Item, { 'data-testid': 'item-4_1' }, () => 'Item 4.1'),
                          h(Menu.Item, { 'data-testid': 'item-4_2' }, () => 'Item 4.2'),
                          h(Menu.SubmenuRoot, submenuProps, () => [
                            h(
                              Menu.SubmenuTrigger,
                              { 'data-testid': 'nested-submenu-trigger', ...submenuTriggerProps },
                              () => 'Item 4.3',
                            ),
                            h(Menu.Portal, null, () =>
                              h(Menu.Positioner, null, () =>
                                h(Menu.Popup, { 'data-testid': 'nested-submenu' }, () => [
                                  h(Menu.Item, { 'data-testid': 'item-4_3_1' }, () => 'Item 4.3.1'),
                                  h(Menu.Item, { 'data-testid': 'item-4_3_2' }, () => 'Item 4.3.2'),
                                ]),
                              ),
                            ),
                          ]),
                        ]),
                      ),
                    ),
                  ]),
                  h(Menu.Item, { 'data-testid': 'item-5' }, () => 'Item 5'),
                ],
            ),
          ),
        ),
      ])
    }
  },
})

const ContainedTriggerMenu = defineComponent({
  name: 'ContainedTriggerMenu',
  props: TEST_MENU_PROP_NAMES,
  setup(props: any, { slots }) {
    return () => {
      const { triggerProps, ...rest } = props
      return h(TestMenuContents, rest, () => [
        h(Menu.Trigger, triggerProps, () => 'Toggle'),
        slots.default?.(),
      ])
    }
  },
})

const DetachedTriggerMenu = defineComponent({
  name: 'DetachedTriggerMenu',
  props: TEST_MENU_PROP_NAMES,
  setup(props: any, { slots }) {
    const menuHandle = new Menu.Handle()
    return () => {
      const { triggerProps, ...rest } = props
      return [
        h(
          TestMenuContents,
          { ...rest, rootProps: { ...rest.rootProps, handle: menuHandle } },
          slots.default,
        ),
        h(Menu.Trigger, { handle: menuHandle, ...triggerProps }, () => 'Toggle'),
      ]
    }
  },
})

function NestedMenuWithModalProp() {
  return h(Menu.Root, { open: true }, () =>
    h(Menu.Portal, null, () =>
      h(Menu.Positioner, null, () =>
        h(Menu.Popup, null, () =>
          h(Menu.SubmenuRoot, { defaultOpen: true, modal: false } as any, () => [
            h(Menu.SubmenuTrigger, null, () => 'More'),
            h(Menu.Portal, null, () => h(Menu.Positioner, null, () => h(Menu.Popup))),
          ]),
        ),
      ),
    ),
  )
}

// Helpers of later upstream ranges live in block scopes, since their local names overlap.

describe('<Menu.Root />', () => {
  beforeEach(resetBrowserPointer)

  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  describe('closing before the popup attaches', () => {
    it('unmounts the popup when a layout effect closes it on mount', async () => {
      const onOpenChangeComplete = vi.fn()

      const App = defineComponent({
        setup() {
          const open = ref(true)
          onMounted(() => {
            open.value = false
          })
          return () =>
            h(
              Menu.Root,
              {
                open: open.value,
                onOpenChange: (value: boolean) => {
                  open.value = value
                },
                onOpenChangeComplete,
              },
              () => [
                h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Apple')),
                  ),
                ),
              ],
            )
        },
      })

      await render(() => h(App))

      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })
      expect(screen.queryByRole('menu', { hidden: true })).toBe(null)
    })

    it('unmounts the popup when a layout effect closes it right after a press opens it', async () => {
      const onOpenChangeComplete = vi.fn()

      const App = defineComponent({
        setup() {
          const open = ref(false)
          watch(
            open,
            (value) => {
              if (value) {
                open.value = false
              }
            },
            { flush: 'post' },
          )
          return () =>
            h(
              Menu.Root,
              {
                open: open.value,
                onOpenChange: (value: boolean) => {
                  open.value = value
                },
                onOpenChangeComplete,
              },
              () => [
                h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Apple')),
                  ),
                ),
              ],
            )
        },
      })

      const { user } = await render(() => h(App))
      await user.click(screen.getByTestId('trigger'))

      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })
      expect(screen.queryByRole('menu', { hidden: true })).toBe(null)
    })
  })

  it('returns focus on Escape after a controlled root ignores a Shift+Tab close', async () => {
    const TestMenu = defineComponent({
      setup() {
        const open = ref(false)

        return () =>
          h(
            Menu.Root,
            {
              modal: false,
              open: open.value,
              onOpenChange: (nextOpen: boolean, details: any) => {
                if (details.reason !== REASONS.focusOut) {
                  open.value = nextOpen
                }
              },
            },
            () => [
              h(Menu.Trigger, null, () => 'Toggle'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item')),
                ),
              ),
            ],
          )
      },
    })

    const { user } = await render(() => h(TestMenu))
    const trigger = screen.getByRole('button', { name: 'Toggle' })
    await user.click(trigger)
    await waitFor(() => {
      expect(screen.getByRole('menu')).toHaveFocus()
    })

    await user.tab({ shift: true })
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    await user.keyboard('{ArrowDown}')
    await waitFor(() => {
      expect(screen.getByRole('menuitem')).toHaveFocus()
    })

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBe(null)
    })
    expect(trigger).toHaveFocus()
  })

  it('keeps focus in the menu when a Shift+Tab close is canceled', async () => {
    const { user } = await render(() =>
      h(
        Menu.Root,
        {
          defaultOpen: true,
          onOpenChange: (open: boolean, details: any) => {
            if (!open) {
              details.cancel()
            }
          },
        },
        () => [
          h(Menu.Trigger, null, () => 'Toggle'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item')),
            ),
          ),
        ],
      ),
    )

    const menu = screen.getByRole('menu')
    await waitFor(() => {
      expect(menu).toHaveFocus()
    })

    await user.tab({ shift: true })

    expect(menu).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Toggle' })).toHaveAttribute('aria-expanded', 'true')
  })

  popupConformanceTests({
    createComponent: (props) =>
      h(Menu.Root, props.root as any, () => [
        h(Menu.Trigger, props.trigger as any, () => 'Open menu'),
        h(Menu.Portal, props.portal as any, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, props.popup as any, () => h(Menu.Item, null, () => 'Item')),
          ),
        ),
      ]),
    render,
    triggerMouseAction: 'click',
    expectedPopupRole: 'menu',
  } as any)

  describe.skipIf(isJSDOM)('hover opening', () => {
    it('stays open while the pointer crosses the gap from the trigger to the popup', async () => {
      await render(() =>
        h(Menu.Root, { modal: false }, () => [
          h(Menu.Trigger, { 'data-testid': 'trigger', openOnHover: true, delay: 0 }, () => 'Open'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, { sideOffset: 24 }, () =>
              h(Menu.Popup, { 'data-testid': 'popup' }, () =>
                h(Menu.Item, { 'data-testid': 'item' }, () => 'One'),
              ),
            ),
          ),
        ]),
      )

      const trigger = screen.getByTestId('trigger')
      await enterWithMouse(trigger)
      await waitFor(() => {
        expect(trigger).toHaveAttribute('aria-expanded', 'true')
      })
      await act(async () => {
        await waitSingleFrame()
        await waitSingleFrame()
      })

      const triggerRect = trigger.getBoundingClientRect()
      const item = screen.getByTestId('item')
      const itemRect = item.getBoundingClientRect()
      expect(itemRect.top - triggerRect.bottom).toBeGreaterThanOrEqual(20)
      const x = Math.min(triggerRect.right, itemRect.right) - 5

      await fire('mouseLeave', trigger, {
        clientX: x,
        clientY: triggerRect.bottom + 1,
        relatedTarget: document.body,
      })
      for (let y = triggerRect.bottom + 4; y < itemRect.top; y += 4) {
        await fire('mouseMove', document.body, { clientX: x, clientY: y })
      }
      await enterWithMouse(item, { clientX: x, clientY: itemRect.top + 2 })
      await act(async () => {
        await waitSingleFrame()
        await waitSingleFrame()
      })

      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByTestId('popup')).toBeVisible()
    })
  })

  describe('opening', () => {
    const TestMenu = defineComponent({
      setup(_, { slots }) {
        return () =>
          h(Menu.Root, null, () => [
            h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(
                  Menu.Popup,
                  null,
                  () =>
                    slots.default?.() ?? [
                      h(Menu.Item, null, () => 'One'),
                      h(Menu.Item, null, () => 'Two'),
                    ],
                ),
              ),
            ),
          ])
      },
    })

    it('highlights the first item when the items render a microtask after a keyboard opening', async () => {
      const RenderNextMicrotask = defineComponent({
        setup(_, { slots }) {
          const ready = ref(false)
          onMounted(() => {
            queueMicrotask(() => {
              ready.value = true
            })
          })
          return () => (ready.value ? slots.default?.() : null)
        },
      })

      const { user } = await render(() =>
        h(TestMenu, null, () =>
          h(RenderNextMicrotask, null, () => [
            h(Menu.Item, null, () => 'One'),
            h(Menu.Item, null, () => 'Two'),
          ]),
        ),
      )

      await act(async () => {
        screen.getByTestId('trigger').focus()
      })
      await user.keyboard('{ArrowDown}')

      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus()
      })
    })

    it.skipIf(isJSDOM).each([
      { name: 'a zero-size press', init: { width: 0, height: 0 } },
      { name: "Chrome's 1x1 pressureless press", init: { width: 1, height: 1, pressure: 0 } },
    ])('moves focus to the first item after a screen reader $name', async ({ init }) => {
      await render(() => h(TestMenu))
      const trigger = screen.getByTestId('trigger')

      // Screen readers synthesize the press; the click itself can still report `detail: 1`.
      await fire('pointerDown', trigger, { pointerType: 'mouse', buttons: 0, ...init })
      await fire('mouseDown', trigger, { detail: 1 })
      await fire('pointerUp', trigger, { pointerType: 'mouse', ...init })
      await fire('mouseUp', trigger, { detail: 1 })
      await fireEvent.click(trigger, { detail: 1 })

      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus()
      })
    })

    // Skipped: AlertDialog is not ported to the Vue adapter.
    it.skip('returns focus to the trigger from an alert dialog opened by an item after a screen reader press', async () => {})

    it.skipIf(isJSDOM)(
      'keeps focus in the popup when a screen reader press moves it to another trigger',
      async () => {
        const handle = Menu.createHandle()
        await render(() => [
          h(Menu.Root, { handle }, () =>
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () => h(Menu.Item, null, () => 'One')),
              ),
            ),
          ),
          h(Menu.Trigger, { handle }, () => 'Trigger A'),
          h(Menu.Trigger, { handle }, () => 'Trigger B'),
        ])

        await pressWithScreenReader(screen.getByRole('button', { name: 'Trigger A' }))
        const item = await screen.findByRole('menuitem', { name: 'One' })
        await waitFor(() => {
          expect(item).toHaveFocus()
        })

        const triggerB = screen.getByRole('button', { name: 'Trigger B' })
        await pressWithScreenReader(triggerB)
        expect(triggerB).toHaveAttribute('aria-expanded', 'true')

        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus()
        })
      },
    )
  })

  popupListConformanceTests({
    createComponent: ({ root, items, disabledItems, scrollerStyle, itemStyle, onItemClick }: any) =>
      h(Menu.Root, root, () => [
        h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open menu'),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, { 'data-testid': 'popup' }, () =>
              h(Menu.List, { 'data-testid': 'scroller', style: scrollerStyle }, () =>
                items.map((item: string) =>
                  h(
                    Menu.Item,
                    {
                      key: item,
                      disabled: disabledItems.includes(item),
                      style: itemStyle,
                      onClick: onItemClick,
                    },
                    () => h('span', null, item),
                  ),
                ),
              ),
            ),
          ),
        ),
      ]),
    render,
    itemRole: 'menuitem',
    listEnd: 'wrap',
  } as any)

  it('warns that nested menus ignore the modal prop', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await render(() => h(NestedMenuWithModalProp))

    expect(warnSpy).toHaveBeenCalledWith(
      'Base UI: The `modal` prop is not supported on nested menus. It will be ignored.',
    )
  })

  it.skipIf(!isJSDOM)('does not emit the nested modal warning in production', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const originalNodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'

    try {
      await render(() => h(NestedMenuWithModalProp))
      expect(warnSpy).not.toHaveBeenCalled()
    } finally {
      process.env.NODE_ENV = originalNodeEnv
    }
  })

  // All these tests run for contained and detached triggers.
  // The rendered menu has the same structure in most cases.
  describe.for([
    { name: 'contained triggers', Component: ContainedTriggerMenu },
    { name: 'detached triggers', Component: DetachedTriggerMenu },
  ])('when using $name', ({ Component: TestMenu }) => {
    it('sets aria-orientation on a horizontal popup', async () => {
      await render(() =>
        h(TestMenu, { rootProps: { defaultOpen: true, orientation: 'horizontal' } }),
      )

      expect(screen.getByRole('menu')).toHaveAttribute('aria-orientation', 'horizontal')
    })

    it('does not render aria-orientation on a vertical popup', async () => {
      await render(() => h(TestMenu, { rootProps: { defaultOpen: true } }))

      // `menu` is implicitly vertical.
      expect(screen.getByRole('menu')).not.toHaveAttribute('aria-orientation')
    })

    describe('keyboard navigation', () => {
      it('changes the highlighted item using the arrow keys', async () => {
        await render(() => h(TestMenu))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })

        await userEvent.keyboard('[Enter]')

        const item1 = screen.getByTestId('item-1')
        const item2 = screen.getByTestId('item-2')
        const item3 = screen.getByTestId('item-3')

        await waitFor(() => {
          expect(item1).toHaveFocus()
        })

        await userEvent.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(item2).toHaveFocus()
        })

        await userEvent.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(item3).toHaveFocus()
        })

        await userEvent.keyboard('{ArrowUp}')
        await waitFor(() => {
          expect(item2).toHaveFocus()
        })
      })

      it.skipIf(isJSDOM)('navigates across grouped items with arrow keys and text', async () => {
        const { user } = await render(() =>
          h(TestMenu, {
            popupProps: {
              children: [
                h(Menu.Group, null, () => [
                  h(Menu.Item, null, () => 'Apple'),
                  h(Menu.Item, null, () => 'Banana'),
                ]),
                h(Menu.Group, null, () => [h(Menu.Item, null, () => 'Cherry')]),
              ],
            },
          }),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })
        await user.keyboard('[Enter]')

        const apple = screen.getByRole('menuitem', { name: 'Apple' })
        const banana = screen.getByRole('menuitem', { name: 'Banana' })
        const cherry = screen.getByRole('menuitem', { name: 'Cherry' })

        await waitFor(() => {
          expect(apple).toHaveFocus()
        })
        await user.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(banana).toHaveFocus()
        })
        await user.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(cherry).toHaveFocus()
        })

        await act(async () => {
          apple.focus()
        })
        await user.keyboard('c')
        await waitFor(() => {
          expect(cherry).toHaveFocus()
        })
      })

      it('closes with a `detail === 0` click event on keyboard item activation', async () => {
        const openChangeSpy = vi.fn()

        await render(() => h(TestMenu, { rootProps: { onOpenChange: openChangeSpy } }))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })

        await userEvent.keyboard('[Enter]')

        const item1 = screen.getByTestId('item-1')
        await waitFor(() => {
          expect(item1).toHaveFocus()
        })

        await userEvent.keyboard('[Enter]')

        await waitFor(() => {
          expect(openChangeSpy.mock.lastCall?.[0]).toBe(false)
        })

        expect(openChangeSpy.mock.lastCall?.[1].reason).toBe(REASONS.itemPress)
        // Keyboard activation clicks carry `detail === 0`, which MenuRoot classifies
        // as a keyboard (instant) activation.
        const keyboardEvent = openChangeSpy.mock.lastCall?.[1].event as MouseEvent
        expect(keyboardEvent.detail).toBe(0)
      })

      it('changes the highlighted item using the Home and End keys', async () => {
        await render(() => h(TestMenu))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })

        await userEvent.keyboard('[Enter]')
        const item1 = screen.getByTestId('item-1')
        const item5 = screen.getByTestId('item-5')

        await waitFor(() => {
          expect(item1).toHaveFocus()
        })

        await userEvent.keyboard('{End}')
        await waitFor(() => {
          expect(item5).toHaveFocus()
        })

        await userEvent.keyboard('{Home}')
        await waitFor(() => {
          expect(item1).toHaveFocus()
        })
      })

      it('includes disabled items during keyboard navigation', async () => {
        await render(() => h(TestMenu))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })

        await userEvent.keyboard('[Enter]')

        const item1 = screen.getByTestId('item-1')
        const item2 = screen.getByTestId('item-2')
        const disabledItem3 = screen.getByTestId('item-3')

        await waitFor(() => {
          expect(item1).toHaveFocus()
        })

        await userEvent.keyboard('{ArrowDown}')

        await waitFor(() => {
          expect(item2).toHaveFocus()
        })

        await userEvent.keyboard('{ArrowDown}')

        await waitFor(() => {
          expect(disabledItem3).toHaveFocus()
        })

        expect(disabledItem3).toHaveAttribute('aria-disabled', 'true')
      })

      it.skipIf(isJSDOM)('skips items hidden with CSS during keyboard navigation', async () => {
        await render(() =>
          h(TestMenu, {
            popupProps: {
              children: [
                h(
                  Menu.Item,
                  { 'data-testid': 'item-1', style: { display: 'none' } },
                  () => 'Item 1',
                ),
                h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                h(Menu.Item, { 'data-testid': 'item-3' }, () => 'Item 3'),
              ],
            },
          }),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })

        await userEvent.keyboard('[Enter]')

        const hiddenItem = screen.getByTestId('item-1')
        const item2 = screen.getByTestId('item-2')
        const item3 = screen.getByTestId('item-3')

        await waitFor(() => {
          expect(item2).toHaveFocus()
        })
        expect(hiddenItem).toHaveAttribute('tabindex', '-1')

        await userEvent.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(item3).toHaveFocus()
        })

        await userEvent.keyboard('{ArrowUp}')
        await waitFor(() => {
          expect(item2).toHaveFocus()
        })
      })

      describe('text navigation', () => {
        it.skipIf(isJSDOM)('changes the highlighted item', async () => {
          const itemElements = [
            h(Menu.Item, { key: 'aa' }, () => 'Aa'),
            h(Menu.Item, { key: 'ba' }, () => 'Ba'),
            h(Menu.Item, { key: 'bb' }, () => 'Bb'),
            h(Menu.Item, { key: 'ca' }, () => 'Ca'),
            h(Menu.Item, { key: 'cb' }, () => 'Cb'),
            h(Menu.Item, { key: 'cd' }, () => 'Cd'),
          ]

          const { user } = await render(() =>
            h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
          )

          const items = screen.getAllByRole('menuitem')

          await act(async () => {
            items[0].focus()
          })

          await user.keyboard('c')
          await waitFor(() => {
            expect(screen.getByText('Ca')).toHaveFocus()
          })

          expect(screen.getByText('Ca')).toHaveAttribute('tabindex', '0')

          await user.keyboard('d')
          await waitFor(() => {
            expect(screen.getByText('Cd')).toHaveFocus()
          })

          expect(screen.getByText('Cd')).toHaveAttribute('tabindex', '0')
        })

        it.skipIf(isJSDOM)('skips items hidden with CSS in text navigation', async () => {
          const itemElements = [
            h(
              Menu.Item,
              { key: 'hidden', 'data-testid': 'item-hidden', style: { display: 'none' } },
              () => 'Apple',
            ),
            h(Menu.Item, { key: 'apricot', 'data-testid': 'item-apricot' }, () => 'Apricot'),
            h(Menu.Item, { key: 'banana', 'data-testid': 'item-banana' }, () => 'Banana'),
          ]

          const { user } = await render(() =>
            h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
          )

          const hiddenItem = screen.getByTestId('item-hidden')
          const apricotItem = screen.getByTestId('item-apricot')
          const bananaItem = screen.getByTestId('item-banana')

          await act(async () => {
            bananaItem.focus()
          })

          await user.keyboard('a')
          await waitFor(() => {
            expect(apricotItem).toHaveFocus()
          })

          expect(hiddenItem).toHaveAttribute('tabindex', '-1')
        })

        it.skipIf(isJSDOM)('skips natively disabled items in text navigation', async () => {
          const itemElements = [
            h(Menu.Item, { key: 'apple' }, () => 'Apple'),
            h(
              Menu.Item,
              {
                key: 'banana',
                'data-testid': 'item-banana',
                nativeButton: true,
                render: h('button', { type: 'button', disabled: true }),
              },
              () => 'Banana',
            ),
            h(Menu.Item, { key: 'blueberry', 'data-testid': 'item-blueberry' }, () => 'Blueberry'),
          ]

          const { user } = await render(() =>
            h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
          )

          const appleItem = screen.getByText('Apple')
          const bananaItem = screen.getByTestId('item-banana')
          const blueberryItem = screen.getByTestId('item-blueberry')

          await act(async () => {
            appleItem.focus()
          })

          await user.keyboard('b')
          await waitFor(() => {
            expect(blueberryItem).toHaveFocus()
          })

          expect(bananaItem).toHaveAttribute('tabindex', '-1')
          expect(bananaItem).not.toHaveAttribute('data-highlighted')
        })

        it.skipIf(!isJSDOM)(
          'changes the highlighted item using text navigation on label prop',
          async () => {
            const itemElements = [
              h(Menu.Item, { key: '1', label: 'Aa' }, () => '1'),
              h(Menu.Item, { key: '2', label: 'Ba' }, () => '2'),
              h(Menu.Item, { key: '3', label: 'Bb' }, () => '3'),
              h(Menu.Item, { key: '4', label: 'Ca' }, () => '4'),
            ]

            const { user } = await render(() =>
              h(TestMenu, { popupProps: { children: itemElements } }),
            )

            const trigger = screen.getByRole('button', { name: 'Toggle' })
            await user.click(trigger)
            const items = screen.getAllByRole('menuitem')
            await flushMicrotasks()

            await user.keyboard('b')
            await waitFor(() => {
              expect(items[1]).toHaveFocus()
            })

            await waitFor(() => {
              expect(items[1]).toHaveAttribute('tabindex', '0')
            })

            await user.keyboard('b')
            await waitFor(() => {
              expect(items[2]).toHaveFocus()
            })

            await waitFor(() => {
              expect(items[2]).toHaveAttribute('tabindex', '0')
            })

            await user.keyboard('b')
            await waitFor(() => {
              expect(items[2]).toHaveFocus()
            })

            await waitFor(() => {
              expect(items[2]).toHaveAttribute('tabindex', '0')
            })
          },
        )

        it.skipIf(isJSDOM)('skips the non-stringifiable items', async () => {
          const itemElements = [
            h(Menu.Item, { key: 'aa' }, () => 'Aa'),
            h(Menu.Item, { key: 'ba' }, () => 'Ba'),
            h(Menu.Item, { key: 'empty' }),
            h(Menu.Item, { key: 'nested' }, () => h('div', null, 'Nested Content')),
            h(Menu.Item, { key: 'undefined' }, () => undefined),
            h(Menu.Item, { key: 'null' }, () => null),
            h(Menu.Item, { key: 'bc' }, () => 'Bc'),
          ]

          const { user } = await render(() =>
            h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
          )

          const items = screen.getAllByRole('menuitem')

          await act(async () => {
            items[0].focus()
          })

          await user.keyboard('b')
          await waitFor(() => {
            expect(screen.getByText('Ba')).toHaveFocus()
          })
          expect(screen.getByText('Ba')).toHaveAttribute('tabindex', '0')

          await user.keyboard('c')
          await waitFor(() => {
            expect(screen.getByText('Bc')).toHaveFocus()
          })
          expect(screen.getByText('Bc')).toHaveAttribute('tabindex', '0')
        })

        it.skipIf(isJSDOM)('navigate to options with diacritic characters', async () => {
          const itemElements = [
            h(Menu.Item, { key: 'aa' }, () => 'Aa'),
            h(Menu.Item, { key: 'ba' }, () => 'Ba'),
            h(Menu.Item, { key: 'bb' }, () => 'Bb'),
            h(Menu.Item, { key: 'bą' }, () => 'Bą'),
          ]

          const { user } = await render(() =>
            h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
          )

          const items = screen.getAllByRole('menuitem')

          await act(async () => {
            items[0].focus()
          })

          await user.keyboard('b')
          await waitFor(() => {
            expect(screen.getByText('Ba')).toHaveFocus()
          })
          expect(screen.getByText('Ba')).toHaveAttribute('tabindex', '0')

          await user.keyboard('ą')
          await waitFor(() => {
            expect(screen.getByText('Bą')).toHaveFocus()
          })
          expect(screen.getByText('Bą')).toHaveAttribute('tabindex', '0')
        })

        it.skipIf(isJSDOM)(
          'navigate to next options that begin with diacritic characters',
          async () => {
            const itemElements = [
              h(Menu.Item, { key: 'aa' }, () => 'Aa'),
              h(Menu.Item, { key: 'ąa' }, () => 'ąa'),
              h(Menu.Item, { key: 'ąb' }, () => 'ąb'),
              h(Menu.Item, { key: 'ąc' }, () => 'ąc'),
            ]

            const { user } = await render(() =>
              h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
            )

            const items = screen.getAllByRole('menuitem')

            await act(async () => {
              items[0].focus()
            })

            await user.keyboard('ą')
            await waitFor(() => {
              expect(screen.getByText('ąa')).toHaveFocus()
            })
            expect(screen.getByText('ąa')).toHaveAttribute('tabindex', '0')
          },
        )

        it.skipIf(isJSDOM)(
          'does not trigger the onClick event when Space is pressed during text navigation',
          async () => {
            const handleClick = vi.fn()

            const itemElements = [
              h(Menu.Item, { key: 'one', onClick: () => handleClick() }, () => 'Item One'),
              h(Menu.Item, { key: 'two', onClick: () => handleClick() }, () => 'Item Two'),
              h(Menu.Item, { key: 'three', onClick: () => handleClick() }, () => 'Item Three'),
            ]

            const { user } = await render(() =>
              h(TestMenu, { rootProps: { open: true }, popupProps: { children: itemElements } }),
            )

            const items = screen.getAllByRole('menuitem')

            await act(async () => {
              items[0].focus()
            })

            await user.keyboard('Item T')

            expect(handleClick.mock.calls.length > 0).toBe(false)

            await waitFor(() => {
              expect(items[1]).toHaveFocus()
            })
          },
        )

        it.skipIf(isJSDOM)(
          'does not open a submenu when pressing Space during a typeahead session',
          async () => {
            const { user } = await render(() =>
              h(TestMenu, {
                rootProps: { open: true },
                popupProps: {
                  children: h(Menu.SubmenuRoot, null, () => [
                    h(
                      Menu.SubmenuTrigger,
                      { 'data-testid': 'submenu-trigger' },
                      () => 'Add to Playlist',
                    ),
                    h(Menu.Portal, null, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                          h(Menu.Item, null, () => 'Add now'),
                        ),
                      ),
                    ),
                  ]),
                },
              }),
            )

            const submenuTrigger = screen.getByTestId('submenu-trigger')

            await act(async () => {
              submenuTrigger.focus()
            })

            await user.keyboard('Add to p')

            await waitFor(() => {
              expect(submenuTrigger).toHaveFocus()
            })

            await user.keyboard('[Space]')
            expect(screen.queryByTestId('submenu')).toBe(null)

            await user.keyboard('[Space]')
            expect(screen.queryByTestId('submenu')).toBe(null)
          },
        )

        it('opens a focused submenu trigger with Space when not typing', async () => {
          const { user } = await render(() => h(TestMenu, { rootProps: { open: true } }))

          const submenuTrigger = screen.getByTestId('submenu-trigger')

          await act(async () => {
            submenuTrigger.focus()
          })

          await user.keyboard('[Space]')
          expect(screen.queryByTestId('submenu')).not.toBe(null)
        })

        it.skipIf(isJSDOM)(
          'matches "Item 2" after "Item " currently matches "Item 1"',
          async () => {
            const { user } = await render(() =>
              h(TestMenu, {
                rootProps: { open: true },
                popupProps: {
                  children: [
                    h(Menu.Item, null, () => 'Item 1'),
                    h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                    h(Menu.Item, null, () => 'Item 3'),
                  ],
                },
              }),
            )

            const item1 = screen.getByRole('menuitem', { name: 'Item 1' })
            const item2 = screen.getByTestId('item-2')

            await act(async () => {
              item1.focus()
            })

            await user.keyboard('Item 2')
            expect(item2).toHaveFocus()
          },
        )

        it.skipIf(isJSDOM)(
          'matches a submenu trigger label after a space + numeric suffix',
          async () => {
            const { user } = await render(() =>
              h(TestMenu, {
                rootProps: { open: true },
                popupProps: {
                  children: [
                    h(Menu.Item, null, () => 'Item 1'),
                    h(Menu.SubmenuRoot, null, () => [
                      h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'Item 2'),
                      h(Menu.Portal, null, () =>
                        h(Menu.Positioner, null, () =>
                          h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                            h(Menu.Item, null, () => 'Nested 2.1'),
                          ),
                        ),
                      ),
                    ]),
                    h(Menu.Item, null, () => 'Item 3'),
                  ],
                },
              }),
            )

            const item1 = screen.getByRole('menuitem', { name: 'Item 1' })
            const submenuTrigger = screen.getByTestId('submenu-trigger')

            await act(async () => {
              item1.focus()
            })

            await user.keyboard('Item 2')
            expect(submenuTrigger).toHaveFocus()
            expect(screen.queryByTestId('submenu')).toBe(null)
          },
        )
      })
    })

    describe('nested menus', () => {
      it.skipIf(isJSDOM).each([
        { orientation: 'vertical', direction: 'ltr', openKey: 'ArrowRight', closeKey: 'ArrowLeft' },
        { orientation: 'vertical', direction: 'rtl', openKey: 'ArrowLeft', closeKey: 'ArrowRight' },
        { orientation: 'horizontal', direction: 'ltr', openKey: 'ArrowDown', closeKey: 'ArrowUp' },
        { orientation: 'horizontal', direction: 'rtl', openKey: 'ArrowDown', closeKey: 'ArrowUp' },
      ] as const)(
        'opens a nested menu of a $orientation $direction menu with $openKey key and closes it with $closeKey',
        async ({ orientation, direction, openKey, closeKey }) => {
          const { user } = await render(() =>
            h(DirectionProvider, { direction }, () =>
              h(TestMenu, {
                rootProps: { open: true, orientation },
                submenuProps: { orientation },
              }),
            ),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')

          await act(async () => {
            submenuTrigger.focus()
          })

          // This check fails in JSDOM
          await waitFor(() => {
            expect(submenuTrigger).toHaveFocus()
          })

          await user.keyboard(`[${openKey}]`)

          await screen.findByTestId('submenu')

          const submenuItem1 = screen.getByTestId('item-4_1')
          await waitFor(() => {
            expect(submenuItem1).toHaveFocus()
          })

          await user.keyboard(`[${closeKey}]`)

          expect(screen.queryByTestId('submenu')).toBe(null)
          expect(submenuTrigger).toHaveFocus()
        },
      )

      it('opens submenu on click when openOnHover is false', async () => {
        const { user } = await render(() =>
          h(TestMenu, { submenuTriggerProps: { openOnHover: false } }),
        )

        const mainTrigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(mainTrigger)

        const menu = await screen.findByTestId('menu')
        expect(screen.queryByTestId('submenu')).toBe(null)

        const submenuTrigger = await screen.findByTestId('submenu-trigger')
        await user.click(submenuTrigger)

        expect(menu).not.toBe(null)
        expect(await screen.findByTestId('item-4_1')).toHaveTextContent('Item 4.1')
      })

      it('renders root menu portal ownership without an accessibility role', async () => {
        const { user } = await render(() => h(TestMenu))

        const mainTrigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(mainTrigger)

        const menu = await screen.findByTestId('menu')
        const menuPortal = menu.closest('[data-base-ui-portal]')
        const menuPortalId = menuPortal?.id ?? ''
        const owner = menu.ownerDocument.querySelector('span[aria-owns]')

        expect(menuPortalId).not.toBe('')
        expect(owner).toHaveAttribute('aria-owns', menuPortalId)
        expect(owner).not.toHaveAttribute('role')
      })

      it('renders submenu portal ownership as an allowed menu child', async () => {
        const { user } = await render(() =>
          h(TestMenu, { submenuTriggerProps: { openOnHover: false } }),
        )

        const mainTrigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(mainTrigger)

        const menu = await screen.findByTestId('menu')
        const submenuTrigger = await screen.findByTestId('submenu-trigger')
        await user.click(submenuTrigger)

        const submenu = await screen.findByTestId('submenu')
        const submenuPortal = submenu.closest('[data-base-ui-portal]')
        const submenuPortalId = submenuPortal?.id ?? ''
        const owner = menu.querySelector('span[aria-owns]')

        expect(submenuPortalId).not.toBe('')
        expect(owner).toHaveAttribute('role', 'group')
        expect(owner).toHaveAttribute('aria-owns', submenuPortalId)
        expect(submenuTrigger).not.toHaveAttribute('aria-owns')
      })

      it('keeps the root menu open when a submenu opens and the trigger `render` element has a custom id', async () => {
        const onOpenChange = vi.fn()
        const { user } = await render(() =>
          h(TestMenu, {
            rootProps: { onOpenChange },
            triggerProps: { render: h('button', { id: 'custom-trigger' }) },
            submenuTriggerProps: { openOnHover: false },
          }),
        )

        const mainTrigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(mainTrigger)

        await screen.findByTestId('menu')

        const submenuTrigger = await screen.findByTestId('submenu-trigger')
        await user.click(submenuTrigger)

        await screen.findByTestId('submenu')

        expect(screen.getByTestId('menu')).not.toBe(null)
        expect(onOpenChange).not.toHaveBeenCalledWith(
          false,
          expect.objectContaining({ reason: REASONS.siblingOpen }),
        )
      })

      it('closes submenus when focus is lost by shift-tabbing from a nested menu', async () => {
        const { user } = await render(() => h(TestMenu))

        const mainTrigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(mainTrigger)

        await screen.findByTestId('menu')
        expect(screen.queryByTestId('submenu')).toBe(null)

        const submenuTrigger = await screen.findByTestId('submenu-trigger')
        await user.hover(submenuTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('submenu')).not.toBe(null)
        })

        const submenuItem = await screen.findByTestId('item-4_1')
        await act(async () => {
          submenuItem.focus()
        })

        await waitFor(() => {
          expect(submenuItem).toHaveFocus()
        })

        // Shift+Tab should close the submenu and focus should return to the submenu trigger
        await user.keyboard('{Shift>}{Tab}{/Shift}')

        await waitFor(() => {
          expect(screen.queryByTestId('submenu')).toBe(null)
        })

        expect(submenuTrigger).toHaveFocus()
        expect(screen.getByTestId('menu')).not.toBe(null)
      })

      it('closes the entire tree when clicking outside the deepest submenu', async () => {
        const { user } = await render(() =>
          h('div', null, [h(TestMenu), h('button', { 'data-testid': 'outside' }, 'Outside')]),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(trigger)

        const menu = await screen.findByTestId('menu')
        // The menu focuses itself a frame after opening; keys sent earlier go to the trigger.
        await waitFor(() => {
          expect(menu).toHaveFocus()
        })

        await user.keyboard('[ArrowDown]')
        await user.keyboard('[ArrowDown]')
        await user.keyboard('[ArrowDown]')
        await user.keyboard('[ArrowDown]')

        const submenuTrigger1 = await screen.findByTestId('submenu-trigger')
        await waitFor(() => {
          expect(submenuTrigger1).toHaveFocus()
        })

        await user.keyboard('[ArrowRight]')
        await screen.findByTestId('submenu')
        await waitFor(() => {
          expect(screen.getByTestId('item-4_1')).toHaveFocus()
        })

        await user.keyboard('[ArrowDown]')
        await user.keyboard('[ArrowDown]')

        const submenuTrigger2 = await screen.findByTestId('nested-submenu-trigger')
        await waitFor(() => {
          expect(submenuTrigger2).toHaveFocus()
        })

        await user.keyboard('[ArrowRight]')
        await screen.findByTestId('nested-submenu')

        const outside = screen.getByTestId('outside')
        await user.click(outside)

        await waitFor(() => {
          expect(screen.queryByTestId('menu')).toBe(null)
        })
        expect(screen.queryByTestId('submenu')).toBe(null)
        expect(screen.queryByTestId('nested-submenu')).toBe(null)
      })

      it.skipIf(isJSDOM)(
        'calls onOpenChange with false exactly once per menu when a submenu item is clicked',
        async () => {
          const rootOnOpenChange = vi.fn()
          const submenuOnOpenChange = vi.fn()

          const { user } = await render(() =>
            h(TestMenu, {
              rootProps: { onOpenChange: rootOnOpenChange },
              submenuProps: { onOpenChange: submenuOnOpenChange },
              submenuTriggerProps: { delay: 0, closeDelay: 50 },
            }),
          )

          await user.click(screen.getByRole('button', { name: 'Toggle' }))
          await screen.findByTestId('menu')

          const submenuTrigger = await screen.findByTestId('submenu-trigger')
          await user.hover(submenuTrigger)

          await waitFor(() => {
            expect(screen.queryByTestId('submenu')).not.toBe(null)
          })

          // Schedule a delayed hover close, then click the item before it fires.
          await fire('mouseLeave', submenuTrigger)
          await fireEvent.click(screen.getByTestId('item-4_1'))

          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })

          // Wait out pending hover close timers; they must not refire a close.
          await wait(100)

          const rootCloseCalls = rootOnOpenChange.mock.calls.filter((args) => args[0] === false)
          const submenuCloseCalls = submenuOnOpenChange.mock.calls.filter(
            (args) => args[0] === false,
          )
          const staleHoverCloseCalls = submenuCloseCalls.filter(
            (args) => args[1].reason === REASONS.triggerHover,
          )
          expect(rootCloseCalls.length).toBe(1)
          expect(submenuCloseCalls.length).toBe(1)
          expect(staleHoverCloseCalls.length).toBe(0)
        },
      )

      it.skipIf(isJSDOM)(
        'returns focus to submenu triggers when closing nested menus',
        async () => {
          const { user } = await render(() => h(TestMenu))

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await user.click(trigger)

          const menu = await screen.findByTestId('menu')
          // The menu focuses itself a frame after opening; keys sent earlier go to the trigger.
          await waitFor(() => {
            expect(menu).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')

          const submenuTrigger = await screen.findByTestId('submenu-trigger')
          await waitFor(() => {
            expect(submenuTrigger).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')

          const nestedSubmenuTrigger = await screen.findByTestId('nested-submenu-trigger')
          await waitFor(() => {
            expect(screen.getByTestId('item-4_1')).toHaveFocus()
          })
          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')

          await waitFor(() => {
            expect(nestedSubmenuTrigger).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')
          await screen.findByTestId('nested-submenu')
          await waitFor(() => {
            expect(screen.getByTestId('item-4_3_1')).toHaveFocus()
          })

          await user.keyboard('[ArrowLeft]')

          await waitFor(() => {
            expect(screen.queryByTestId('nested-submenu')).toBe(null)
          })
          expect(nestedSubmenuTrigger).toHaveFocus()

          await user.keyboard('[ArrowLeft]')

          await waitFor(() => {
            expect(screen.queryByTestId('submenu')).toBe(null)
          })
          expect(submenuTrigger).toHaveFocus()
        },
      )
    })

    describe('nested popups', () => {
      it('keeps the menu and dialog open when pressing Shift+Tab inside a nested dialog', async () => {
        function MenuWithNestedDialog() {
          return h(Menu.Root, null, () => [
            h(Menu.Trigger, { 'data-testid': 'menu-trigger' }, () => 'Open Menu'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, { 'data-testid': 'menu-popup' }, () => [
                  h(Menu.Item, null, () => 'Item 1'),
                  h(Dialog.Root, null, () => [
                    h(
                      Menu.Item,
                      {
                        render: h(Dialog.Trigger),
                        closeOnClick: false,
                        nativeButton: true,
                        'data-testid': 'dialog-trigger',
                      },
                      () => 'Open Dialog',
                    ),
                    h(Dialog.Portal, null, () =>
                      h(Dialog.Popup, { 'data-testid': 'dialog-popup' }, () =>
                        h(
                          'button',
                          { type: 'button', 'data-testid': 'dialog-button' },
                          'Dialog Button',
                        ),
                      ),
                    ),
                  ]),
                  h(Menu.Item, null, () => 'Item 2'),
                ]),
              ),
            ),
          ])
        }

        const { user } = await render(() => h(MenuWithNestedDialog))

        const menuTrigger = screen.getByTestId('menu-trigger')
        await user.click(menuTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('menu-popup')).not.toBe(null)
        })

        const dialogTrigger = screen.getByTestId('dialog-trigger')
        await user.click(dialogTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('dialog-popup')).not.toBe(null)
        })

        const dialogButton = screen.getByTestId('dialog-button')
        await act(async () => {
          dialogButton.focus()
        })

        await waitFor(() => {
          expect(dialogButton).toHaveFocus()
        })

        // Shift+Tab inside the dialog should NOT close the menu or the dialog
        await user.keyboard('{Shift>}{Tab}{/Shift}')

        await flushMicrotasks()

        // Both menu and dialog should still be open
        expect(screen.getByTestId('menu-popup')).toBeInTheDocument()
        expect(screen.getByTestId('dialog-popup')).toBeInTheDocument()
      })

      // Skipped: AlertDialog is not ported to the Vue adapter.
      it.skip('keeps focus in a nested alert dialog popup when the pointer leaves the triggering menu item', async () => {})

      it.skipIf(isJSDOM)(
        'keeps pending focus in a nested dialog when the pointer leaves the triggering menu item',
        async () => {
          function MenuWithNestedDialog() {
            return h(Menu.Root, null, () => [
              h(Menu.Trigger, { 'data-testid': 'menu-trigger' }, () => 'Open Menu'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, { 'data-testid': 'menu-popup' }, () => [
                    h(Menu.Item, null, () => 'Item 1'),
                    h(Dialog.Root, null, () => [
                      h(
                        Menu.Item,
                        {
                          render: h(Dialog.Trigger, { render: h('div'), nativeButton: false }),
                          closeOnClick: false,
                          'data-testid': 'dialog-trigger',
                        },
                        () => 'Open Dialog',
                      ),
                      h(Dialog.Portal, null, () =>
                        h(Dialog.Popup, { 'data-testid': 'dialog-popup' }, () =>
                          h(Dialog.Close, { 'data-testid': 'dialog-close' }, () => 'Close'),
                        ),
                      ),
                    ]),
                    h(Menu.Item, null, () => 'Item 2'),
                  ]),
                ),
              ),
            ])
          }

          const { user } = await render(() => h(MenuWithNestedDialog))

          await user.click(screen.getByTestId('menu-trigger'))

          const frameCallbacks = new Map<number, FrameRequestCallback>()
          let frameId = 0
          const requestAnimationFrameSpy = vi
            .spyOn(window, 'requestAnimationFrame')
            .mockImplementation((callback) => {
              frameId += 1
              frameCallbacks.set(frameId, callback)
              return frameId
            })
          const cancelAnimationFrameSpy = vi
            .spyOn(window, 'cancelAnimationFrame')
            .mockImplementation((id) => {
              frameCallbacks.delete(id)
            })

          try {
            const dialogTrigger = await screen.findByTestId('dialog-trigger')
            await fireEvent.click(dialogTrigger)
            await flushMicrotasks()
            await fire('pointerLeave', dialogTrigger, {
              pointerType: 'mouse',
              relatedTarget: document.body,
            })

            const dialogClose = await screen.findByTestId('dialog-close')

            await waitFor(() => {
              expect(frameCallbacks.size).toBeGreaterThan(0)
            })

            await act(async () => {
              const callbacks = Array.from(frameCallbacks.values())
              frameCallbacks.clear()
              callbacks.forEach((callback) => callback(performance.now()))
            })

            await waitFor(() => {
              expect(dialogClose).toHaveFocus()
            })

            expect(screen.getByTestId('menu-popup').contains(document.activeElement)).toBe(false)
          } finally {
            requestAnimationFrameSpy.mockRestore()
            cancelAnimationFrameSpy.mockRestore()
          }
        },
      )
    })
    {
      async function flushMicrotasks() {
        for (let i = 0; i < 10; i += 1) {
          await Promise.resolve()
        }
        await flush()
      }

      const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

      // `PATIENT_CLICK_THRESHOLD` of the React internals.
      const PATIENT_CLICK_THRESHOLD = 500

      // React-only: `ignoreActWarnings` silences React `act` warnings; Vue has none.
      const ignoreActWarnings = () => {}

      async function dispatch(name: string, target: Element | Document | Window, init?: object) {
        const result = (domFireEvent as any)[name](target, init)
        await flush()
        return result as boolean
      }

      /**
       * `fireEvent` of @testing-library/react (which `@mui/internal-test-utils` re-exports): the
       * `*Enter`/`*Leave` events also fire their bubbling `*Over`/`*Out` counterparts. Every call flushes
       * Vue afterwards, the analogue of the wrapping `act`.
       */
      const fireRTL = {
        mouseEnter: async (target: Element, init?: object) => {
          const result = await dispatch('mouseEnter', target, init)
          await dispatch('mouseOver', target, init)
          return result
        },
        mouseLeave: async (target: Element, init?: object) => {
          const result = await dispatch('mouseLeave', target, init)
          await dispatch('mouseOut', target, init)
          return result
        },
        pointerEnter: async (target: Element, init?: object) => {
          const result = await dispatch('pointerEnter', target, init)
          await dispatch('pointerOver', target, init)
          return result
        },
        pointerLeave: async (target: Element, init?: object) => {
          const result = await dispatch('pointerLeave', target, init)
          await dispatch('pointerOut', target, init)
          return result
        },
        mouseMove: (target: Element, init?: object) => dispatch('mouseMove', target, init),
        mouseOut: (target: Element, init?: object) => dispatch('mouseOut', target, init),
        mouseDown: (target: Element, init?: object) => dispatch('mouseDown', target, init),
        mouseUp: (target: Element, init?: object) => dispatch('mouseUp', target, init),
        pointerDown: (target: Element, init?: object) => dispatch('pointerDown', target, init),
      }

      async function enterWithMouse(element: HTMLElement, init?: MouseEventInit) {
        await fireRTL.pointerEnter(element, { pointerType: 'mouse', ...init })
        await fireRTL.mouseEnter(element, init)
        await fireRTL.mouseMove(element, init)
      }

      async function moveMouse(from: HTMLElement, to: HTMLElement) {
        await fireRTL.pointerLeave(from, { pointerType: 'mouse', relatedTarget: to })
        await fireRTL.mouseLeave(from, { relatedTarget: to })
        await fireRTL.pointerEnter(to, { pointerType: 'mouse', relatedTarget: from })
        await fireRTL.mouseEnter(to, { relatedTarget: from })
        await fireRTL.mouseMove(to)
      }

      function isScrollLocked(doc: Document = document) {
        return (
          doc.documentElement.style.overflow === 'hidden' ||
          doc.documentElement.hasAttribute('data-base-ui-scroll-locked') ||
          doc.body.style.overflow === 'hidden'
        )
      }

      // The shared renderer waits on a real timer, so fake timers are installed after mounting
      // (the analogue of `createRenderer().clock.withFakeTimers()`). Callers restore real timers in an
      // `afterEach`.
      async function renderFakeTimers(factory: () => any) {
        const result = await render(factory)
        vi.useFakeTimers()
        return result
      }

      const clock = {
        async tick(ms: number) {
          vi.advanceTimersByTime(ms)
          await flush()
        },
      }

      type TestMenuProps = {
        rootProps?: Record<string, any>
        portalProps?: Record<string, any>
        popupProps?: Record<string, any>
        triggerProps?: Record<string, any>
        submenuProps?: Record<string, any>
        submenuTriggerProps?: Record<string, any>
      }

      const testMenuPropsDefinition = {
        rootProps: Object,
        portalProps: Object,
        popupProps: Object,
        triggerProps: Object,
        submenuProps: Object,
        submenuTriggerProps: Object,
      } as const

      const ContainedTriggerMenu = defineComponent({
        name: 'ContainedTriggerMenu',
        props: testMenuPropsDefinition,
        setup(props) {
          return () => {
            const { triggerProps, ...rest } = props
            return h(TestMenuContents, rest as TestMenuProps, () =>
              h(Menu.Trigger, triggerProps as any, () => 'Toggle'),
            )
          }
        },
      })

      const TestMenuContents = defineComponent({
        name: 'TestMenuContents',
        props: testMenuPropsDefinition,
        setup(props, { slots }) {
          return () => {
            const { rootProps, portalProps, submenuProps, submenuTriggerProps, popupProps } = props
            const { children: popupChildren, ...popupRest } = (popupProps ?? {}) as Record<
              string,
              any
            >
            return h(Menu.Root, rootProps as any, () => [
              slots.default?.(),
              h(Menu.Portal, portalProps as any, () =>
                h(Menu.Positioner, { 'data-testid': 'menu-positioner' }, () =>
                  h(Menu.Popup, { 'data-testid': 'menu', ...popupRest }, () =>
                    popupChildren != null
                      ? typeof popupChildren === 'function'
                        ? popupChildren()
                        : popupChildren
                      : h(Fragment, [
                          h(Menu.Item, { 'data-testid': 'item-1' }, () => 'Item 1'),
                          h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                          h(Menu.Item, { 'data-testid': 'item-3', disabled: true }, () => 'Item 3'),
                          h(Menu.SubmenuRoot, submenuProps as any, () => [
                            h(
                              Menu.SubmenuTrigger,
                              { 'data-testid': 'submenu-trigger', ...submenuTriggerProps },
                              () => 'Item 4',
                            ),
                            h(Menu.Portal, null, () =>
                              h(Menu.Positioner, null, () =>
                                h(Menu.Popup, { 'data-testid': 'submenu' }, () => [
                                  h(Menu.Item, { 'data-testid': 'item-4_1' }, () => 'Item 4.1'),
                                  h(Menu.Item, { 'data-testid': 'item-4_2' }, () => 'Item 4.2'),
                                  h(Menu.SubmenuRoot, submenuProps as any, () => [
                                    h(
                                      Menu.SubmenuTrigger,
                                      {
                                        'data-testid': 'nested-submenu-trigger',
                                        ...submenuTriggerProps,
                                      },
                                      () => 'Item 4.3',
                                    ),
                                    h(Menu.Portal, null, () =>
                                      h(Menu.Positioner, null, () =>
                                        h(Menu.Popup, { 'data-testid': 'nested-submenu' }, () => [
                                          h(
                                            Menu.Item,
                                            { 'data-testid': 'item-4_3_1' },
                                            () => 'Item 4.3.1',
                                          ),
                                          h(
                                            Menu.Item,
                                            { 'data-testid': 'item-4_3_2' },
                                            () => 'Item 4.3.2',
                                          ),
                                        ]),
                                      ),
                                    ),
                                  ]),
                                ]),
                              ),
                            ),
                          ]),
                          h(Menu.Item, { 'data-testid': 'item-5' }, () => 'Item 5'),
                        ]),
                  ),
                ),
              ),
            ])
          }
        },
      })

      describe('focus management', () => {
        it('focuses the first item after the menu is opened by keyboard', async () => {
          await render(() => h(TestMenu))

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(async () => {
            trigger.focus()
          })

          await userEvent.keyboard('[Enter]')

          const [firstItem, ...otherItems] = screen.getAllByRole('menuitem')
          await waitFor(() => {
            expect(firstItem.tabIndex).toBe(0)
          })
          otherItems.forEach((item) => {
            expect(item.tabIndex).toBe(-1)
          })
        })

        it('focuses the first item when down arrow key opens the menu', async () => {
          const { user } = await render(() => h(TestMenu))

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(async () => {
            trigger.focus()
          })

          await user.keyboard('[ArrowDown]')

          const [firstItem, ...otherItems] = screen.getAllByRole('menuitem')
          await waitFor(() => expect(firstItem).toHaveFocus())
          expect(firstItem.tabIndex).toBe(0)
          otherItems.forEach((item) => {
            expect(item.tabIndex).toBe(-1)
          })
        })

        it('focuses the last item when up arrow key opens the menu', async () => {
          const { user } = await render(() => h(TestMenu))

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await act(async () => {
            trigger.focus()
          })

          await user.keyboard('[ArrowUp]')

          const items = screen.getAllByRole('menuitem')
          await waitFor(() => {
            expect(items[4]).toHaveFocus()
          })

          expect(items[4].tabIndex).toBe(0)
          ;[items[0], items[1], items[2], items[3]].forEach((item) => {
            expect(item.tabIndex).toBe(-1)
          })
        })

        it('focuses the trigger after the menu is closed', async () => {
          const { user } = await render(() =>
            h('div', null, [
              h('input', { type: 'text' }),
              h(TestMenu),
              h('input', { type: 'text' }),
            ]),
          )

          const button = screen.getByRole('button', { name: 'Toggle' })
          await user.click(button)

          const menuItem = await screen.findAllByRole('menuitem')
          await user.click(menuItem[0])

          expect(button).toHaveFocus()
        })

        it.skipIf(isJSDOM)(
          'focuses the trigger after Escape when the closing menu receives mouseleave',
          async () => {
            ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

            const { user } = await render(() => [
              h(
                'style',
                `
                    .transition-test-indicator {
                      transition:
                        transform 100ms ease-out,
                        opacity 100ms ease-out;
                    }

                    .transition-test-indicator[data-ending-style] {
                      opacity: 0;
                      transform: scale(0.98);
                    }
                  `,
              ),
              h(TestMenu, { popupProps: { class: 'transition-test-indicator' } }),
            ])

            const button = screen.getByRole('button', { name: 'Toggle' })
            await user.click(button)

            const firstItem = await screen.findByTestId('item-1')
            await user.hover(firstItem)

            await waitFor(() => {
              expect(firstItem).toHaveFocus()
            })

            await user.keyboard('[Escape]')

            // During an exit transition, the positioner can receive a mouseleave after Escape
            // when pointer-events change while the pointer rests over the popup.
            await fireRTL.mouseLeave(screen.getByTestId('menu-positioner'), {
              relatedTarget: document.body,
            })

            await waitFor(() => {
              expect(screen.queryByRole('menu')).toBe(null)
            })
            expect(button).toHaveFocus()
          },
        )

        it.skipIf(isJSDOM)(
          'focuses the trigger after the menu is closed but not unmounted',
          async () => {
            const { user } = await render(() =>
              h('div', null, [
                h('input', { type: 'text' }),
                h(TestMenu, { portalProps: { keepMounted: true } }),
                h('input', { type: 'text' }),
              ]),
            )

            const button = screen.getByRole('button', { name: 'Toggle' })
            await user.click(button)

            const menuItem = await screen.findAllByRole('menuitem')
            await user.click(menuItem[0])

            await waitFor(() => {
              expect(button).toHaveFocus()
            })
          },
        )
      })

      describe('focus guards', () => {
        it('closes the menu and moves focus to the next element when tabbing forward from the open menu', async () => {
          const { user } = await render(() =>
            h('div', null, [
              h('input'),
              h(TestMenu, { rootProps: { modal: false } }),
              h('input', { 'data-testid': 'after' }),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await user.click(trigger)

          await screen.findByTestId('menu')

          const menuItem = screen.getByTestId('item-1')
          await act(async () => {
            menuItem.focus()
          })

          await user.tab()

          expect(screen.getByTestId('after')).toHaveFocus()
          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })
        })

        it('closes the menu and moves focus to the trigger when shift-tabbing from the open menu', async () => {
          const { user } = await render(() =>
            h('div', null, [h('input', { 'data-testid': 'before' }), h(TestMenu), h('input')]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await user.click(trigger)

          await screen.findByTestId('menu')

          const menuItem = screen.getByTestId('item-1')
          await act(async () => {
            menuItem.focus()
          })

          await user.keyboard('{Shift>}{Tab}{/Shift}')

          await waitFor(() => {
            expect(trigger).toHaveFocus()
          })

          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })
        })
      })

      describe('prop: closeParentOnEsc', () => {
        it('does not close the parent menu when the Escape key is pressed by default', async () => {
          const { user } = await render(() => h(TestMenu))

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(async () => {
            trigger.focus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-1')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-2')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-3')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('submenu-trigger')).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')
          await waitFor(() => {
            expect(screen.getByTestId('item-4_1')).toHaveFocus()
          })

          await user.keyboard('[Escape]')

          const menus = screen.queryAllByRole('menu', { hidden: false })
          await waitFor(() => {
            expect(menus.length).toBe(1)
          })

          expect(menus[0].dataset.testid).toBe('menu')
        })

        it('does not close the parent menu when the Escape key is pressed while focus is outside the menus', async () => {
          const { user } = await render(() => h(TestMenu))

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(async () => {
            trigger.focus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-1')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('submenu-trigger')).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')
          await waitFor(() => {
            expect(screen.getByTestId('item-4_1')).toHaveFocus()
          })

          await act(async () => {
            screen.getByTestId('item-4_1').blur()
          })
          expect(document.activeElement).toBe(document.body)

          await user.keyboard('[Escape]')

          await waitFor(() => {
            expect(screen.queryByTestId('submenu')).toBe(null)
          })
          expect(screen.getByTestId('menu')).not.toBe(null)
        })

        it('closes the parent menu when the Escape key is pressed  if `closeParentOnEsc=true`', async () => {
          const { user } = await render(() =>
            h(TestMenu, { submenuProps: { closeParentOnEsc: true } }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(async () => {
            trigger.focus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-1')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-2')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('item-3')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByTestId('submenu-trigger')).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')
          await waitFor(() => {
            expect(screen.getByRole('menuitem', { name: 'Item 4.1' })).toHaveFocus()
          })

          await user.keyboard('[Escape]')
          await flushMicrotasks()

          expect(screen.queryByRole('menu', { hidden: false })).toBe(null)
        })
      })

      describe('prop: modal', () => {
        it('should render an internal backdrop when `true`', async () => {
          const { user } = await render(() =>
            h('div', null, [
              h(TestMenu, { rootProps: { modal: true } }),
              h('button', null, 'Outside'),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await user.click(trigger)

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          const positioner = screen.getByTestId('menu-positioner')

          expect(positioner.previousElementSibling).toHaveAttribute('role', 'presentation')
        })

        it('should not render an internal backdrop when `false`', async () => {
          const { user } = await render(() =>
            h('div', null, [
              h(TestMenu, { rootProps: { modal: false } }),
              h('button', null, 'Outside'),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await user.click(trigger)

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          const positioner = screen.getByTestId('menu-positioner')

          expect(positioner.previousElementSibling).toBe(null)
        })
      })

      describe('hover close', () => {
        it('does not close after hovering out of a popup opened without trigger hover', async () => {
          await render(() => h(TestMenu, { rootProps: { defaultOpen: true } }))

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          const positioner = screen.getByTestId('menu-positioner')

          await fireRTL.mouseEnter(positioner)
          await fireRTL.mouseLeave(positioner)

          expect(screen.queryByRole('menu')).not.toBe(null)
        })
      })

      describe('controlled open interactions', () => {
        it('returns focus to the opener when a menu is opened programmatically', async () => {
          const Test = defineComponent({
            setup() {
              const open = ref(false)

              return () => [
                h(
                  'button',
                  { type: 'button', onClick: () => (open.value = true) },
                  'Open menu programmatically',
                ),
                h(
                  Menu.Root,
                  {
                    open: open.value,
                    triggerId: 'menu-trigger',
                    onOpenChange: (nextOpen: boolean) => (open.value = nextOpen),
                  },
                  () => [
                    h(Menu.Trigger, { id: 'menu-trigger' }, () => 'Menu trigger'),
                    h(Menu.Portal, null, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Close menu')),
                      ),
                    ),
                  ],
                ),
              ]
            },
          })

          const { user } = await render(() => h(Test))

          const opener = screen.getByRole('button', { name: 'Open menu programmatically' })
          await user.click(opener)

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          await user.click(screen.getByRole('menuitem', { name: 'Close menu' }))

          await waitFor(() => {
            expect(screen.queryByRole('menu')).toBe(null)
          })
          expect(opener).toHaveFocus()
        })

        it('does not close after hovering out of a popup opened externally', async () => {
          const App = defineComponent({
            setup() {
              const open = ref(false)

              return () => [
                h('button', { type: 'button', onClick: () => (open.value = true) }, 'Show'),
                h(TestMenu, {
                  rootProps: {
                    open: open.value,
                    onOpenChange: (nextOpen: boolean) => (open.value = nextOpen),
                  },
                }),
              ]
            },
          })

          const { user } = await render(() => h(App))

          await user.click(screen.getByRole('button', { name: 'Show' }))

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          const positioner = screen.getByTestId('menu-positioner')

          await fireRTL.mouseEnter(positioner)
          await fireRTL.mouseLeave(positioner)

          expect(screen.queryByRole('menu')).not.toBe(null)
        })

        it('closes after hovering out of a popup opened by its trigger', async () => {
          const App = defineComponent({
            setup() {
              const open = ref(false)

              return () =>
                h(TestMenu, {
                  rootProps: {
                    open: open.value,
                    onOpenChange: (nextOpen: boolean) => (open.value = nextOpen),
                    modal: false,
                  },
                  triggerProps: { openOnHover: true, delay: 0 },
                })
            },
          })

          await render(() => h(App))

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await fireRTL.mouseEnter(trigger)
          await fireRTL.mouseMove(trigger)

          expect(screen.queryByRole('menu')).not.toBe(null)

          const positioner = screen.getByTestId('menu-positioner')

          await fireRTL.mouseEnter(positioner)
          await fireRTL.mouseLeave(positioner)

          expect(screen.queryByRole('menu')).toBe(null)
        })

        it('keeps the trigger that reopens the menu before its exit animation completes', async () => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

          let finishExit!: () => void
          const exitFinished = new Promise<void>((resolve) => {
            finishExit = resolve
          })
          let setOpenExternal!: (open: boolean) => void
          // Lets the test hold a controlled reopen back, the way React 18 can commit it only after
          // the exit animation's completion callback has run.
          let deferOpenChange = false
          let deferredOpen: boolean | null = null

          const App = defineComponent({
            setup() {
              const open = ref(false)
              setOpenExternal = (next) => {
                open.value = next
              }

              return () =>
                h(
                  Menu.Root,
                  {
                    open: open.value,
                    onOpenChange: (nextOpen: boolean) => {
                      if (deferOpenChange) {
                        deferredOpen = nextOpen
                      } else {
                        open.value = nextOpen
                      }
                    },
                  },
                  () => [
                    h(Menu.Trigger, null, () => 'Trigger 1'),
                    h(Menu.Trigger, null, () => 'Trigger 2'),
                    h(Menu.Portal, { keepMounted: true }, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, { 'data-testid': 'popup' }, () =>
                          h(Menu.Item, null, () => 'Item'),
                        ),
                      ),
                    ),
                  ],
                )
            },
          })

          const { user } = await render(() => h(App))
          const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
          const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
          const popup = screen.getByTestId('popup')

          await user.click(trigger1)
          await waitFor(() => {
            expect(trigger1).toHaveAttribute('aria-expanded', 'true')
          })

          Object.defineProperty(popup, 'getAnimations', {
            value: () => [{ finished: exitFinished }],
            configurable: true,
          })

          await act(async () => setOpenExternal(false))
          expect(popup).toHaveAttribute('data-ending-style')

          deferOpenChange = true
          await user.click(trigger2)
          await waitFor(() => {
            expect(deferredOpen).toBe(true)
          })

          await act(async () => {
            finishExit()
          })
          await act(async () => setOpenExternal(true))

          expect(trigger2).toHaveAttribute('aria-expanded', 'true')
          expect(trigger1).toHaveAttribute('aria-expanded', 'false')
        })

        it('clears the active trigger when a controlled close completes without a reopen', async () => {
          let setOpenExternal!: (open: boolean) => void

          const App = defineComponent({
            setup() {
              const open = ref(false)
              setOpenExternal = (next) => {
                open.value = next
              }

              return () =>
                h(
                  Menu.Root,
                  {
                    open: open.value,
                    onOpenChange: (nextOpen: boolean) => (open.value = nextOpen),
                  },
                  () => [
                    h(Menu.Trigger, null, () => 'Trigger 1'),
                    h(Menu.Trigger, null, () => 'Trigger 2'),
                    h(Menu.Portal, null, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, { 'data-testid': 'popup' }, () =>
                          h(Menu.Item, null, () => 'Item'),
                        ),
                      ),
                    ),
                  ],
                )
            },
          })

          const { user } = await render(() => h(App))
          const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })

          await user.click(trigger1)
          await waitFor(() => {
            expect(trigger1).toHaveAttribute('aria-expanded', 'true')
          })

          await act(async () => setOpenExternal(false))
          await waitFor(() => {
            expect(screen.queryByTestId('popup')).toBe(null)
          })

          await act(async () => setOpenExternal(true))
          await waitFor(() => {
            expect(screen.queryByTestId('popup')).not.toBe(null)
          })

          expect(trigger1).toHaveAttribute('aria-expanded', 'false')
        })
      })

      describe.skipIf(isJSDOM)('scroll locking', () => {
        describe('interaction type tracking (openMethod)', () => {
          it('should not apply scroll lock when opened via touch', async () => {
            await render(() => h(TestMenu, { rootProps: { modal: true } }))

            const trigger = screen.getByRole('button', { name: 'Toggle' })

            await fireRTL.pointerDown(trigger, { pointerType: 'touch' })
            await fireRTL.mouseDown(trigger)

            const menu = await screen.findByRole('menu')

            const doc = menu.ownerDocument

            expect(isScrollLocked(doc)).toBe(false)
          })

          it('should apply scroll lock when opened via mouse', async () => {
            const { user } = await render(() => h(TestMenu, { rootProps: { modal: true } }))

            const trigger = screen.getByRole('button', { name: 'Toggle' })
            const doc = trigger.ownerDocument

            await user.click(trigger)
            await screen.findByRole('menu')

            expect(isScrollLocked(doc)).toBe(true)
          })
        })

        describe('touch scroll lock', () => {
          it.each([
            { name: 'unmounted while closed', keepMounted: false },
            { name: 'kept mounted while closed', keepMounted: true },
          ])(
            'should apply scroll lock when a touch-opened popup $name covers the viewport width',
            async ({ keepMounted }) => {
              await render(() =>
                h(Menu.Root, { modal: true }, () => [
                  h(Menu.Trigger, null, () => 'Open'),
                  h(Menu.Portal, { keepMounted }, () =>
                    h(
                      Menu.Positioner,
                      { 'data-testid': 'positioner', style: { width: 'calc(100vw - 10px)' } },
                      () => h(Menu.Popup, null, () => h(Menu.Item, null, () => '1')),
                    ),
                  ),
                ]),
              )

              const trigger = screen.getByRole('button', { name: 'Open' })

              await fireRTL.pointerDown(trigger, { pointerType: 'touch' })
              await fireRTL.mouseDown(trigger)

              const menu = await screen.findByRole('menu')
              const doc = menu.ownerDocument

              await waitFor(() => {
                expect(isScrollLocked(doc)).toBe(true)
              })
            },
          )

          it.each([
            { name: 'unmounted while closed', keepMounted: false },
            { name: 'kept mounted while closed', keepMounted: true },
          ])(
            'should not apply scroll lock when a touch-opened popup $name is narrower than the viewport',
            async ({ keepMounted }) => {
              await render(() =>
                h(Menu.Root, { modal: true }, () => [
                  h(Menu.Trigger, null, () => 'Open'),
                  h(Menu.Portal, { keepMounted }, () =>
                    h(
                      Menu.Positioner,
                      { 'data-testid': 'positioner', style: { width: '240px' } },
                      () => h(Menu.Popup, null, () => h(Menu.Item, null, () => '1')),
                    ),
                  ),
                ]),
              )

              const trigger = screen.getByRole('button', { name: 'Open' })

              await fireRTL.pointerDown(trigger, { pointerType: 'touch' })
              await fireRTL.mouseDown(trigger)

              const menu = await screen.findByRole('menu')
              const doc = menu.ownerDocument

              await act(async () => {
                await new Promise<void>((resolve) => {
                  requestAnimationFrame(() => resolve())
                })
              })

              expect(isScrollLocked(doc)).toBe(false)
            },
          )
        })
      })

      describe('prop: actionsRef', () => {
        it('unmounts the menu when the `unmount` method is called', async () => {
          const actionsRef = {
            current: {
              unmount: vi.fn(),
              close: vi.fn(),
            },
          }

          const { user } = await render(() =>
            h(TestMenu, {
              rootProps: {
                actionsRef,
                onOpenChange: (open: boolean, details: any) => {
                  details.preventUnmountOnClose()
                },
              },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(() => {
            trigger.focus()
          })

          await user.keyboard('{Enter}')

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          await user.click(trigger)

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          await act(async () => {
            await new Promise((resolve) => {
              requestAnimationFrame(resolve)
            })

            actionsRef.current.unmount()
          })

          await waitFor(() => {
            expect(screen.queryByRole('menu')).toBe(null)
          })
        })
      })

      describe('prop: openOnHover', () => {
        it('opens when the trigger is hovered and closes when it is no longer hovered', async () => {
          await render(() => h(TestMenu, { triggerProps: { openOnHover: true, delay: 0 } }))

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await act(async () => {
            trigger.focus()
          })

          await enterWithMouse(trigger)

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          await moveMouse(trigger, document.body)

          await waitFor(() => {
            expect(screen.queryByRole('menu')).toBe(null)
          })
        })

        it('cancels a pending hover open when the `close` action is called', async () => {
          const handleOpenChange = vi.fn()
          const actionsRef: { current: { close(): void; unmount(): void } | null } = {
            current: null,
          }
          await render(() =>
            h(TestMenu, {
              rootProps: { actionsRef, onOpenChange: handleOpenChange },
              triggerProps: { openOnHover: true, delay: 100 },
            }),
          )

          await enterWithMouse(screen.getByRole('button', { name: 'Toggle' }))
          await act(async () => {
            actionsRef.current!.close()
            await wait(200)
          })

          expect(handleOpenChange).not.toHaveBeenCalled()
          expect(screen.queryByRole('menu')).toBe(null)
        })

        it('opens the submenu on hover with zero delay', async () => {
          await render(() =>
            h(ContainedTriggerMenu, {
              rootProps: { defaultOpen: true },
              submenuTriggerProps: { delay: 0 },
            }),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')

          await userEvent.hover(submenuTrigger)

          await waitFor(() => {
            expect(screen.queryByTestId('submenu')).not.toBe(null)
          })
        })

        it('does not clear body pointer-events styles when closing a scoped submenu', async () => {
          await render(() =>
            h(TestMenu, {
              rootProps: { defaultOpen: true },
              submenuTriggerProps: { delay: 0, closeDelay: 0 },
            }),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')
          await userEvent.hover(submenuTrigger)

          await waitFor(() => {
            expect(screen.queryByTestId('submenu')).not.toBe(null)
          })

          const previousBodyPointerEvents = document.body.style.pointerEvents
          try {
            document.body.style.pointerEvents = 'none'

            const sibling = screen.getByTestId('item-2')
            // Use fireEvent to bypass pointer-events checks during safe-polygon pointer events mutation
            await fireRTL.mouseMove(sibling)

            await waitFor(() => {
              expect(screen.queryByTestId('submenu')).toBe(null)
            })

            expect(document.body.style.pointerEvents).toBe('none')
          } finally {
            document.body.style.pointerEvents = previousBodyPointerEvents
          }
        })

        it('scopes submenu safePolygon pointer events to the parent menu with keepMounted portal', async () => {
          await render(() =>
            h(TestMenu, {
              rootProps: { defaultOpen: true },
              popupProps: {
                children: () => [
                  h(Menu.Item, { 'data-testid': 'item-1' }, () => 'Item 1'),
                  h(Menu.SubmenuRoot, null, () => [
                    h(
                      Menu.SubmenuTrigger,
                      { 'data-testid': 'submenu-trigger', delay: 0 },
                      () => 'Item 2',
                    ),
                    h(Menu.Portal, { keepMounted: true }, () =>
                      h(Menu.Positioner, { 'data-testid': 'submenu-positioner' }, () =>
                        h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                          h(Menu.Item, null, () => 'Item 2.1'),
                        ),
                      ),
                    ),
                  ]),
                  h(Menu.Item, { 'data-testid': 'item-3' }, () => 'Item 3'),
                ],
              },
            }),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')
          await userEvent.hover(submenuTrigger)

          await waitFor(() => {
            expect(screen.getByTestId('submenu')).not.toBe(null)
          })

          const menu = screen.getByTestId('menu')
          const submenuPositioner = screen.getByTestId('submenu-positioner')

          expect(menu.style.pointerEvents).toBe('none')
          expect(submenuPositioner.style.pointerEvents).toBe('auto')
          expect(screen.getByTestId('item-3').style.pointerEvents).toBe('')
        })

        it('should not close when submenu is hovered after root menu is hovered', async () => {
          await render(() =>
            h(TestMenu, {
              triggerProps: { openOnHover: true, delay: 0 },
              submenuTriggerProps: { delay: 0 },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await act(async () => {
            trigger.focus()
          })

          await userEvent.hover(trigger)

          await waitFor(() => {
            expect(screen.getByTestId('menu')).not.toBe(null)
          })

          const menu = screen.getByTestId('menu')

          await userEvent.hover(menu)

          const submenuTrigger = screen.getByRole('menuitem', { name: 'Item 4' })

          await userEvent.hover(submenuTrigger)

          await waitFor(() => {
            expect(screen.getByTestId('menu')).not.toBe(null)
          })
          await waitFor(() => {
            expect(screen.getByTestId('submenu')).not.toBe(null)
          })

          const submenu = screen.getByTestId('submenu')

          // Use fireEvent to bypass pointer-events checks during safe-polygon pointer events mutation
          await fireRTL.mouseMove(menu)
          await fireRTL.mouseLeave(menu)
          await userEvent.hover(submenu)

          await waitFor(() => {
            expect(screen.getByTestId('menu')).not.toBe(null)
          })
          await waitFor(() => {
            expect(screen.getByTestId('submenu')).not.toBe(null)
          })
        })

        it('keeps the parent submenu open after a third-level submenu closes due to sibling hover', async () => {
          await render(() =>
            h(ContainedTriggerMenu, {
              triggerProps: { openOnHover: true, delay: 0 },
              submenuTriggerProps: { delay: 0 },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await act(async () => {
            trigger.focus()
          })

          await userEvent.hover(trigger)

          await waitFor(() => {
            expect(screen.getByTestId('menu')).not.toBe(null)
          })

          // Open first-level submenu
          const level1Trigger = screen.getByRole('menuitem', { name: 'Item 4' })
          await userEvent.hover(level1Trigger)

          await waitFor(() => {
            expect(screen.getByTestId('submenu')).not.toBe(null)
          })

          // Open second-level submenu
          const level2Trigger = screen.getByRole('menuitem', { name: 'Item 4.3' })
          await userEvent.hover(level2Trigger)

          await waitFor(() => {
            expect(screen.getByTestId('nested-submenu')).not.toBe(null)
          })

          // Hover a sibling item in the parent submenu to close the second-level submenu
          const parentSibling = screen.getByRole('menuitem', { name: 'Item 4.2' })
          // Use fireEvent to bypass pointer-events checks during safe-polygon pointer events mutation
          await fireRTL.mouseMove(parentSibling)

          await waitFor(() => {
            expect(screen.queryByTestId('nested-submenu')).toBe(null)
          })

          // Now unhover the parent submenu container; it should remain open
          const submenu1 = screen.getByTestId('submenu')
          await fireRTL.mouseLeave(submenu1)

          // Parent submenu should still be open
          await waitFor(() => {
            expect(screen.getByTestId('submenu')).not.toBe(null)
          })
        })

        describe('modal behavior', () => {
          afterEach(() => {
            vi.useRealTimers()
          })

          it('reopens on hover after an impatient click closes via item press', async () => {
            await renderFakeTimers(() =>
              h(TestMenu, { triggerProps: { openOnHover: true, delay: 100 } }),
            )

            const trigger = screen.getByRole('button', { name: 'Toggle' })

            await fireRTL.pointerEnter(trigger, { pointerType: 'mouse' })
            await fireRTL.mouseEnter(trigger)
            await fireRTL.mouseMove(trigger, { movementX: 10, movementY: 0 })

            await clock.tick(100)
            await flushMicrotasks()

            expect(screen.queryByRole('menu')).not.toBe(null)

            await clock.tick(PATIENT_CLICK_THRESHOLD - 1)
            await fireEvent.click(trigger)

            await flushMicrotasks()

            await fireEvent.click(screen.getByTestId('item-1'))

            await flushMicrotasks()

            expect(screen.queryByRole('menu')).toBe(null)

            // Re-enter with mouse events only. A fresh pointerenter can be
            // missed after the click-driven close, but hover should still work.
            await fireRTL.mouseEnter(trigger)
            await fireRTL.mouseMove(trigger, { movementX: 10, movementY: 0 })

            await clock.tick(100)
            await flushMicrotasks()

            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          it('treats hover-opened menus as modal after a click', async () => {
            await renderFakeTimers(() =>
              h(Menu.Root, null, () => [
                h(Menu.Trigger, { openOnHover: true, delay: 0 }, () => 'Toggle'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'positioner' }, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item 1')),
                  ),
                ),
              ]),
            )

            const trigger = screen.getByRole('button', { name: 'Toggle' })

            await fireRTL.mouseEnter(trigger)
            await fireRTL.mouseMove(trigger)

            await flushMicrotasks()
            expect(screen.queryByRole('menu')).not.toBe(null)

            const positioner = screen.getByTestId('positioner')
            expect(positioner.previousElementSibling).toBe(null)

            await clock.tick(PATIENT_CLICK_THRESHOLD - 1)
            await fireEvent.click(trigger)

            await flushMicrotasks()
            expect(positioner.previousElementSibling).toHaveAttribute('role', 'presentation')
          })
        })
      })

      describe('prop: closeDelay', () => {
        afterEach(() => {
          vi.useRealTimers()
        })

        it('should close after delay', async () => {
          await renderFakeTimers(() =>
            h(TestMenu, { triggerProps: { openOnHover: true, delay: 0, closeDelay: 100 } }),
          )

          const anchor = screen.getByRole('button')

          await fireRTL.mouseEnter(anchor)
          await fireRTL.mouseMove(anchor)

          await flushMicrotasks()

          expect(screen.getByText('Item 1')).not.toBe(null)

          await fireRTL.mouseLeave(anchor)

          await clock.tick(50)

          expect(screen.getByText('Item 1')).not.toBe(null)

          await clock.tick(50)

          expect(screen.queryByText('Item 1')).toBe(null)
        })

        it('should close submenu after delay when hovering a sibling item', async () => {
          await renderFakeTimers(() =>
            h(TestMenu, {
              triggerProps: { openOnHover: true, delay: 0 },
              submenuTriggerProps: { delay: 0, closeDelay: 100 },
            }),
          )

          const trigger = screen.getByRole('button')

          await fireRTL.mouseEnter(trigger)
          await fireRTL.mouseMove(trigger)

          await flushMicrotasks()

          // Open the submenu by hovering its trigger
          const submenuTrigger = screen.getByRole('menuitem', { name: 'Item 4' })
          await fireRTL.mouseEnter(submenuTrigger)
          await fireRTL.mouseMove(submenuTrigger)

          await flushMicrotasks()

          expect(screen.queryByTestId('submenu')).not.toBe(null)

          // Dispatched without a flush, as upstream: the submenu focus-out close is a microtask, so no step before the final tick awaits.
          // Hover a sibling item in the parent menu
          const siblingItem = screen.getByRole('menuitem', { name: 'Item 1' })
          domFireEvent.mouseMove(siblingItem)

          // Submenu should still be open after partial delay
          vi.advanceTimersByTime(50)
          expect(screen.queryByTestId('submenu')).not.toBe(null)

          // Submenu should close after the full delay
          await clock.tick(50)
          expect(screen.queryByTestId('submenu')).toBe(null)
        })

        it('should not restart closeDelay on repeated mousemove over sibling items', async () => {
          await renderFakeTimers(() =>
            h(TestMenu, {
              triggerProps: { openOnHover: true, delay: 0 },
              submenuTriggerProps: { delay: 0, closeDelay: 100 },
            }),
          )

          const trigger = screen.getByRole('button')

          await fireRTL.mouseEnter(trigger)
          await fireRTL.mouseMove(trigger)

          await flushMicrotasks()

          // Open the submenu by hovering its trigger
          const submenuTrigger = screen.getByRole('menuitem', { name: 'Item 4' })
          await fireRTL.mouseEnter(submenuTrigger)
          await fireRTL.mouseMove(submenuTrigger)

          await flushMicrotasks()

          expect(screen.queryByTestId('submenu')).not.toBe(null)

          // Dispatched without a flush, as upstream: the submenu focus-out close is a microtask, so no step before the final tick awaits.
          // Hover a sibling item in the parent menu
          const siblingItem = screen.getByRole('menuitem', { name: 'Item 1' })
          domFireEvent.mouseMove(siblingItem)

          // Wait 80ms (most of the delay), then move again over the sibling
          vi.advanceTimersByTime(80)
          expect(screen.queryByTestId('submenu')).not.toBe(null)

          // Move again - this should NOT restart the timer
          domFireEvent.mouseMove(siblingItem)

          // After 20 more ms (100ms total from first move), the submenu should close
          await clock.tick(20)
          expect(screen.queryByTestId('submenu')).toBe(null)
        })
      })

      describe('submenu hover open', () => {
        afterEach(() => {
          vi.useRealTimers()
        })

        it('opens a submenu after a plain delay without waiting for the pointer to rest', async () => {
          // The menu is opened programmatically, so `allowMouseEnter` starts
          // `false`. Hovering the submenu trigger as the first item must still
          // open it after a plain delay rather than collapsing to a rest-only
          // path that requires the cursor to stop moving.
          await renderFakeTimers(() =>
            h(TestMenu, { rootProps: { open: true }, submenuTriggerProps: { delay: 100 } }),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')

          await fireRTL.mouseEnter(submenuTrigger)
          await fireRTL.mouseMove(submenuTrigger, { movementX: 10 })

          // Keep the pointer moving past the open delay so it never comes to rest.
          await clock.tick(40)
          await fireRTL.mouseMove(submenuTrigger, { movementX: 10 })
          await clock.tick(40)
          await fireRTL.mouseMove(submenuTrigger, { movementX: 10 })
          await clock.tick(40)

          await flushMicrotasks()

          expect(screen.queryByTestId('submenu')).not.toBe(null)
        })

        it('cancels a pending submenu hover-open when the pointer leaves via mouseout', async () => {
          // Chrome can drop a submenu trigger's non-bubbling `mouseleave` during a
          // fast pointer sweep across adjacent triggers, but the bubbling
          // `mouseout` still fires. The pending delayed open must be cancelled from
          // that `mouseout`, otherwise a stale submenu opens for a trigger the
          // pointer has already left (stranding the parent at
          // `pointer-events: none`). See #5152.
          await renderFakeTimers(() =>
            h(TestMenu, { rootProps: { open: true }, submenuTriggerProps: { delay: 100 } }),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')
          const otherItem = screen.getByTestId('item-1')

          // Arm the submenu's delayed open, then leave the trigger via `mouseout`
          // (with `relatedTarget` outside it) but without delivering `mouseleave`.
          await fireRTL.mouseMove(submenuTrigger, { movementX: 10 })
          await fireRTL.mouseEnter(submenuTrigger)
          await fireRTL.mouseOut(submenuTrigger, { relatedTarget: otherItem })

          // Let the open delay elapse.
          await clock.tick(200)
          await flushMicrotasks()

          expect(screen.queryByTestId('submenu')).toBe(null)
        })

        it('keeps a pending submenu hover-open when mouseout stays within the trigger', async () => {
          // `mouseout` bubbles and fires as the pointer moves between elements
          // inside the trigger's own subtree. Those crossings (where
          // `relatedTarget` is still inside the trigger) must not cancel the
          // pending open, otherwise a plain hover would never open the submenu.
          // See #5152.
          await renderFakeTimers(() =>
            h(TestMenu, { rootProps: { open: true }, submenuTriggerProps: { delay: 100 } }),
          )

          const submenuTrigger = screen.getByTestId('submenu-trigger')

          // Arm the submenu's delayed open, then fire a `mouseout` whose
          // `relatedTarget` is still inside the trigger (the trigger itself).
          await fireRTL.mouseMove(submenuTrigger, { movementX: 10 })
          await fireRTL.mouseEnter(submenuTrigger)
          await fireRTL.mouseOut(submenuTrigger, { relatedTarget: submenuTrigger })

          // Let the open delay elapse.
          await clock.tick(200)
          await flushMicrotasks()

          expect(screen.queryByTestId('submenu')).not.toBe(null)
        })
      })

      describe.skipIf(isJSDOM)('mouse interaction', () => {
        // The React original also cleans up `vitest-browser-react` renders here; the shared `render`
        // unmounts itself after each test.

        it('triggers a menu item and closes the menu on click, drag, release', async () => {
          ignoreActWarnings()
          const openChangeSpy = vi.fn()
          const clickSpy = vi.fn()

          const items = () => [
            h(Menu.Item, { key: '1', 'data-testid': 'item-1' }, () => '1'),
            h(Menu.Item, { key: '2', 'data-testid': 'item-2', onClick: clickSpy }, () => '2'),
            h(Menu.Item, { key: '3', 'data-testid': 'item-3' }, () => '3'),
          ]

          await render(() =>
            h('div', null, [
              h(TestMenu, {
                rootProps: { onOpenChange: openChangeSpy },
                popupProps: { children: items },
              }),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await fireRTL.mouseDown(trigger)

          await waitFor(() => {
            expect(screen.queryByTestId('menu')).not.toBe(null)
          })

          await wait(200)

          const item2 = screen.getByTestId('item-2')
          await fireRTL.mouseUp(item2)

          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })

          expect(clickSpy.mock.calls.length).toBe(1)

          expect(openChangeSpy.mock.calls.length).toBe(2)
          expect(openChangeSpy.mock.calls[0][0]).toBe(true)
          expect(openChangeSpy.mock.lastCall?.[0]).toBe(false)
          expect(openChangeSpy.mock.lastCall?.[1].reason).toBe(REASONS.itemPress)
          // The synthesized drag-release click must carry `detail: 1` so MenuRoot does
          // not classify it as a keyboard (`detail === 0`) activation.
          const releaseEvent = openChangeSpy.mock.lastCall?.[1].event as MouseEvent
          expect(releaseEvent.detail).toBe(1)
        })

        it('continues arrow navigation from a checkbox item selected by drag release', async () => {
          ignoreActWarnings()
          const { user } = await render(() =>
            h(Menu.Root, null, () => [
              h(Menu.Trigger, null, () => 'Toggle'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, () => 'One'),
                    h(Menu.CheckboxItem, null, () => 'Two'),
                    h(Menu.Item, null, () => 'Three'),
                  ]),
                ),
              ),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await fireRTL.mouseDown(trigger)

          const firstItem = await screen.findByRole('menuitem', { name: 'One' })
          const checkboxItem = screen.getByRole('menuitemcheckbox', { name: 'Two' })
          const thirdItem = screen.getByRole('menuitem', { name: 'Three' })
          await waitFor(() => {
            expect(firstItem).toHaveFocus()
          })

          await wait(200)

          await fireRTL.mouseUp(checkboxItem)

          await waitFor(() => {
            expect(checkboxItem).toHaveAttribute('aria-checked', 'true')
          })
          expect(checkboxItem).toHaveFocus()
          expect(screen.getByRole('menu')).toBeInTheDocument()

          await user.keyboard('{ArrowDown}')
          await waitFor(() => {
            expect(thirdItem).toHaveFocus()
          })
        })

        it('focuses a disabled item on drag release without activating it', async () => {
          ignoreActWarnings()
          const onClick = vi.fn()
          await render(() =>
            h(Menu.Root, { highlightItemOnHover: false }, () => [
              h(Menu.Trigger, null, () => 'Toggle'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, () => 'One'),
                    h(Menu.Item, { disabled: true, onClick }, () => 'Two'),
                  ]),
                ),
              ),
            ]),
          )

          await fireRTL.mouseDown(screen.getByRole('button', { name: 'Toggle' }))

          const firstItem = await screen.findByRole('menuitem', { name: 'One' })
          const disabledItem = screen.getByRole('menuitem', { name: 'Two' })
          await waitFor(() => {
            expect(firstItem).toHaveFocus()
          })

          await wait(200)
          await fireRTL.mouseUp(disabledItem)
          await flushMicrotasks()

          expect(disabledItem).toHaveFocus()
          expect(onClick).not.toHaveBeenCalled()
          expect(screen.getByRole('menu')).toBeInTheDocument()
        })

        it('closes the menu on click, drag outside, release', async () => {
          const { userEvent: user, page } = await import('vitest/browser')

          const openChangeSpy = vi.fn()

          const items = () => [
            h(Menu.Item, { key: '1', 'data-testid': 'item-1' }, () => '1'),
            h(Menu.Item, { key: '2', 'data-testid': 'item-2' }, () => '2'),
            h(Menu.Item, { key: '3', 'data-testid': 'item-3' }, () => '3'),
          ]

          await render(() =>
            h('div', null, [
              h(TestMenu, {
                rootProps: { onOpenChange: openChangeSpy },
                popupProps: { children: items },
              }),
              h('div', { 'data-testid': 'outside' }, 'Outside'),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })
          const backdrop = page.getByRole('presentation').first()

          await user.dragAndDrop(trigger, backdrop)

          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })

          expect(openChangeSpy.mock.calls.length).toBe(2)
          expect(openChangeSpy.mock.calls[0][0]).toBe(true)
          expect(openChangeSpy.mock.lastCall?.[0]).toBe(false)
          expect(openChangeSpy.mock.lastCall?.[1].reason).toBe(REASONS.cancelOpen)
        })
      })

      describe('BaseUIChangeEventDetails', () => {
        it('unmounts on a later normal close after a preventUnmountOnClose cycle and reopen', async () => {
          let preventNextUnmount = true
          const { user } = await render(() =>
            h(TestMenu, {
              rootProps: {
                onOpenChange: (open: boolean, details: any) => {
                  if (!open && preventNextUnmount) {
                    preventNextUnmount = false
                    details.preventUnmountOnClose()
                  }
                },
              },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await user.click(trigger)
          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          await user.click(trigger)
          await waitFor(() => {
            expect(trigger).not.toHaveAttribute('data-popup-open')
          })
          expect(screen.queryByRole('menu')).not.toBe(null)

          await user.click(trigger)
          await waitFor(() => {
            expect(trigger).toHaveAttribute('data-popup-open')
          })

          await user.click(trigger)
          await waitFor(() => {
            expect(screen.queryByRole('menu')).toBe(null)
          })
        })
      })
    }
  })

  {
    async function flushMicrotasks() {
      for (let i = 0; i < 10; i += 1) {
        await Promise.resolve()
      }
      await flush()
    }

    const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

    /** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
    const fire = (name: string, target: Element | Document | Window, init?: object) =>
      fireEvent(target, (createEvent as any)[name](target, init))

    async function enterWithMouse(element: HTMLElement, init?: MouseEventInit) {
      await fire('pointerEnter', element, { pointerType: 'mouse', ...init })
      await fire('mouseEnter', element, init)
      await fire('mouseMove', element, init)
    }

    async function moveMouse(from: HTMLElement, to: HTMLElement) {
      await fire('pointerLeave', from, {
        pointerType: 'mouse',
        relatedTarget: to,
      })
      await fire('mouseLeave', from, { relatedTarget: to })
      await fire('pointerEnter', to, {
        pointerType: 'mouse',
        relatedTarget: from,
      })
      await fire('mouseEnter', to, { relatedTarget: from })
      await fire('mouseMove', to)
    }

    const TEST_MENU_PROP_NAMES = [
      'rootProps',
      'portalProps',
      'popupProps',
      'triggerProps',
      'submenuProps',
      'submenuTriggerProps',
    ]

    type TestMenuProps = {
      rootProps?: Record<string, any>
      portalProps?: Record<string, any>
      popupProps?: Record<string, any>
      triggerProps?: Record<string, any>
      submenuProps?: Record<string, any>
      submenuTriggerProps?: Record<string, any>
    }

    const DetachedTriggerMenu = defineComponent({
      name: 'DetachedTriggerMenu',
      props: TEST_MENU_PROP_NAMES,
      setup(props: TestMenuProps) {
        const menuHandle = new Menu.Handle()

        return () => {
          const { triggerProps, ...rest } = props
          return h(Fragment, [
            h(TestMenuContents, {
              ...rest,
              rootProps: { ...rest.rootProps, handle: menuHandle },
            }),
            h(Menu.Trigger, { handle: menuHandle, ...triggerProps }, () => 'Toggle'),
          ])
        }
      },
    })

    const TestMenuContents: any = defineComponent({
      name: 'TestMenuContents',
      props: TEST_MENU_PROP_NAMES,
      setup(props: TestMenuProps, { slots }) {
        return () => {
          const { rootProps, portalProps, submenuProps, submenuTriggerProps, popupProps } = props
          const { children: popupChildren, ...popupRest } = popupProps ?? {}
          return h(Menu.Root, { ...rootProps }, () => [
            slots.default?.(),
            h(Menu.Portal, { ...portalProps }, () =>
              h(Menu.Positioner, { 'data-testid': 'menu-positioner' }, () =>
                h(
                  Menu.Popup,
                  { 'data-testid': 'menu', ...popupRest },
                  () =>
                    popupChildren ??
                    h(Fragment, [
                      h(Menu.Item, { 'data-testid': 'item-1' }, () => 'Item 1'),
                      h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                      h(Menu.Item, { 'data-testid': 'item-3', disabled: true }, () => 'Item 3'),
                      h(Menu.SubmenuRoot, { ...submenuProps }, () => [
                        h(
                          Menu.SubmenuTrigger,
                          { 'data-testid': 'submenu-trigger', ...submenuTriggerProps },
                          () => 'Item 4',
                        ),
                        h(Menu.Portal, null, () =>
                          h(Menu.Positioner, null, () =>
                            h(Menu.Popup, { 'data-testid': 'submenu' }, () => [
                              h(Menu.Item, { 'data-testid': 'item-4_1' }, () => 'Item 4.1'),
                              h(Menu.Item, { 'data-testid': 'item-4_2' }, () => 'Item 4.2'),
                              h(Menu.SubmenuRoot, { ...submenuProps }, () => [
                                h(
                                  Menu.SubmenuTrigger,
                                  {
                                    'data-testid': 'nested-submenu-trigger',
                                    ...submenuTriggerProps,
                                  },
                                  () => 'Item 4.3',
                                ),
                                h(Menu.Portal, null, () =>
                                  h(Menu.Positioner, null, () =>
                                    h(Menu.Popup, { 'data-testid': 'nested-submenu' }, () => [
                                      h(
                                        Menu.Item,
                                        { 'data-testid': 'item-4_3_1' },
                                        () => 'Item 4.3.1',
                                      ),
                                      h(
                                        Menu.Item,
                                        { 'data-testid': 'item-4_3_2' },
                                        () => 'Item 4.3.2',
                                      ),
                                    ]),
                                  ),
                                ),
                              ]),
                            ]),
                          ),
                        ),
                      ]),
                      h(Menu.Item, { 'data-testid': 'item-5' }, () => 'Item 5'),
                    ]),
                ),
              ),
            ),
          ])
        }
      },
    })

    it('does not leave a tabbable item after tabbing out of a keepMounted menu before close', async () => {
      const actionsRef = {
        current: {
          unmount: vi.fn(),
          close: vi.fn(),
        },
      }

      const { user } = await render(() =>
        h('div', [
          h('input'),
          h(DetachedTriggerMenu, {
            rootProps: { modal: false, actionsRef },
            portalProps: { keepMounted: true },
          }),
          h('input', { 'data-testid': 'after' }),
        ]),
      )

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      await act(async () => {
        trigger.focus()
      })
      await user.keyboard('[Enter]')

      const menuItem = await screen.findByTestId('item-1')
      await waitFor(() => {
        expect(menuItem).toHaveFocus()
      })
      expect(menuItem).toHaveAttribute('tabindex', '0')

      await user.tab()

      await waitFor(() => {
        expect(screen.getByTestId('after')).toHaveFocus()
      })

      await act(async () => {
        actionsRef.current.close()
      })

      await waitFor(() => {
        expect(screen.getByTestId('menu')).not.toHaveAttribute('data-open')
      })
      expect(menuItem).toHaveAttribute('tabindex', '-1')
    })

    // Both menus stay mounted so they can open in one update, where the submenu's effects run
    // before its root's. Blurring the focused submenu trigger lets Escape reach the document.
    describe('when a submenu opens in the same update as its root', () => {
      it('requests the submenu dismissal on Escape from the body', async () => {
        const onSubmenuOpenChange = vi.fn()

        const Test = defineComponent({
          props: { open: { type: Boolean, required: true } },
          setup(props) {
            return () =>
              h(Menu.Root, { open: props.open }, () => [
                h(Menu.Trigger, null, () => 'Menu'),
                h(Menu.Portal, { keepMounted: true }, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () =>
                      h(
                        Menu.SubmenuRoot,
                        { open: props.open, onOpenChange: onSubmenuOpenChange },
                        () => [
                          h(
                            Menu.SubmenuTrigger,
                            { 'data-testid': 'submenu-trigger' },
                            () => 'More',
                          ),
                          h(Menu.Portal, { keepMounted: true }, () =>
                            h(Menu.Positioner, null, () =>
                              h(Menu.Popup, { 'data-testid': 'submenu' }),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ])
          },
        })

        const { setProps, user } = await render(
          (props: { open: boolean }) => h(Test, { open: props.open }),
          { open: false },
        )
        await setProps({ open: true })
        await waitFor(() => {
          expect(screen.getByTestId('submenu')).toHaveAttribute('data-open')
        })
        await waitFor(() => {
          expect(screen.getByTestId('submenu-trigger')).toHaveFocus()
        })
        await act(async () => {
          screen.getByTestId('submenu-trigger').blur()
        })
        expect(document.activeElement).toBe(document.body)

        await user.keyboard('[Escape]')

        expect(onSubmenuOpenChange.mock.calls.length).toBe(1)
        expect(onSubmenuOpenChange.mock.calls[0][0]).toBe(false)
        expect(onSubmenuOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey)
      })

      it('closes the submenu on Escape from the body when the root cancels its dismissal', async () => {
        const Test = defineComponent({
          props: { open: { type: Boolean, required: true } },
          setup(props) {
            const submenuClosed = ref(false)

            return () =>
              h(
                Menu.Root,
                {
                  open: props.open,
                  onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                    if (eventDetails.reason === REASONS.escapeKey) {
                      eventDetails.cancel()
                    }
                  },
                },
                () => [
                  h(Menu.Trigger, null, () => 'Menu'),
                  h(Menu.Portal, { keepMounted: true }, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, { 'data-testid': 'menu' }, () =>
                        h(
                          Menu.SubmenuRoot,
                          {
                            open: props.open && !submenuClosed.value,
                            onOpenChange: (nextOpen: boolean) => {
                              submenuClosed.value = !nextOpen
                            },
                          },
                          () => [
                            h(
                              Menu.SubmenuTrigger,
                              { 'data-testid': 'submenu-trigger' },
                              () => 'More',
                            ),
                            h(Menu.Portal, { keepMounted: true }, () =>
                              h(Menu.Positioner, null, () =>
                                h(Menu.Popup, { 'data-testid': 'submenu' }),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              )
          },
        })

        const { setProps, user } = await render(
          (props: { open: boolean }) => h(Test, { open: props.open }),
          { open: false },
        )
        await setProps({ open: true })
        await waitFor(() => {
          expect(screen.getByTestId('submenu')).toHaveAttribute('data-open')
        })
        await waitFor(() => {
          expect(screen.getByTestId('submenu-trigger')).toHaveFocus()
        })
        await act(async () => {
          screen.getByTestId('submenu-trigger').blur()
        })
        expect(document.activeElement).toBe(document.body)

        await user.keyboard('[Escape]')
        await flushMicrotasks()

        expect(screen.getByTestId('submenu')).not.toHaveAttribute('data-open')
        expect(screen.getByTestId('menu')).toHaveAttribute('data-open')
      })
    })

    describe.skipIf(isJSDOM || !platform.engine.blink)('opening a dialog from an item', () => {
      it('keeps the dialog open after a press-drag-release activation', async () => {
        const { cdp } = await import('vitest/browser')
        const dialogOpenChangeSpy = vi.fn()
        const documentClicks: MouseEvent[] = []

        const App = defineComponent({
          setup() {
            const dialogOpen = ref(false)

            return () =>
              h(Fragment, [
                h(Menu.Root, null, () => [
                  h(Menu.Trigger, null, () => 'Open menu'),
                  // `keepMounted` keeps the released item connected, like a real
                  // closing transition does: the browser only synthesizes the
                  // gesture's click on the common ancestor when the release
                  // target is still in the DOM.
                  h(Menu.Portal, { keepMounted: true }, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, null, () =>
                        h(
                          Menu.Item,
                          {
                            onClick: () => {
                              dialogOpen.value = true
                            },
                          },
                          () => 'Open dialog',
                        ),
                      ),
                    ),
                  ),
                ]),
                h(
                  Dialog.Root,
                  {
                    open: dialogOpen.value,
                    onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                      dialogOpenChangeSpy(nextOpen, eventDetails.reason)
                      dialogOpen.value = nextOpen
                    },
                  },
                  () =>
                    h(Dialog.Portal, null, () => [
                      h(Dialog.Backdrop, { style: { position: 'fixed', inset: 0 } }),
                      h(Dialog.Popup, { 'data-testid': 'dialog-popup' }, () => 'Dialog'),
                    ]),
                ),
              ])
          },
        })

        await render(() => h(App))

        const trigger = screen.getByRole('button', { name: 'Open menu' })
        const frame = window.frameElement as HTMLIFrameElement | null
        const frameRect = frame?.getBoundingClientRect()
        const frameOffset = {
          x: (frameRect?.left ?? 0) + (frame?.clientLeft ?? 0),
          y: (frameRect?.top ?? 0) + (frame?.clientTop ?? 0),
        }

        function centerOf(element: Element) {
          const rect = element.getBoundingClientRect()
          return {
            x: frameOffset.x + rect.left + rect.width / 2,
            y: frameOffset.y + rect.top + rect.height / 2,
          }
        }

        const session = cdp() as CDPSession

        function recordClick(event: MouseEvent) {
          documentClicks.push(event)
        }

        document.addEventListener('click', recordClick, true)

        try {
          const triggerCenter = centerOf(trigger)
          await act(async () => {
            await session.send('Input.dispatchMouseEvent', {
              type: 'mouseMoved',
              ...triggerCenter,
            })
            await session.send('Input.dispatchMouseEvent', {
              type: 'mousePressed',
              ...triggerCenter,
              button: 'left',
              buttons: 1,
              clickCount: 1,
            })
          })

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null)
          })

          // Exceed the impatient-click threshold so releasing over the item
          // activates it instead of being treated as part of a quick click.
          await wait(200)

          const item = screen.getByRole('menuitem', { name: 'Open dialog' })
          const itemCenter = centerOf(item)
          await act(async () => {
            await session.send('Input.dispatchMouseEvent', {
              type: 'mouseMoved',
              ...itemCenter,
              buttons: 1,
            })
            await session.send('Input.dispatchMouseEvent', {
              type: 'mouseReleased',
              ...itemCenter,
              button: 'left',
              buttons: 0,
              clickCount: 1,
            })
          })

          // The item activates on release: the menu closes and the dialog opens.
          await waitFor(() => {
            expect(screen.queryByRole('menu')).toBe(null)
          })
          await waitFor(() => {
            expect(screen.queryByTestId('dialog-popup')).not.toBe(null)
          })

          // The browser fires the gesture's native click on the common ancestor
          // of the press and release targets after the dialog is open. It must
          // not be treated as an intentional outside press on the dialog.
          await waitFor(() => {
            expect(documentClicks.some((event) => event.isTrusted)).toBe(true)
          })

          expect(screen.queryByTestId('dialog-popup')).not.toBe(null)
          expect(dialogOpenChangeSpy).not.toHaveBeenCalledWith(false, REASONS.outsidePress)
        } finally {
          document.removeEventListener('click', recordClick, true)
        }
      })
    })

    describe('prop: highlightItemOnHover', () => {
      it('highlights an item on mouse move by default', async () => {
        const onItemHighlighted = vi.fn()
        await render(() =>
          h(Menu.Root, { open: true, onItemHighlighted }, () =>
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () => [
                  h(Menu.Item, { 'data-testid': 'item-1' }, () => 'Item 1'),
                  h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                  h(Menu.Item, { 'data-testid': 'item-3' }, () => 'Item 3'),
                ]),
              ),
            ),
          ),
        )

        const item2 = screen.getByTestId('item-2')
        await fire('mouseMove', item2)

        await waitFor(() => {
          expect(item2).toHaveFocus()
        })
        expect(onItemHighlighted).toHaveBeenLastCalledWith(item2, {
          reason: REASONS.pointer,
          label: 'Item 2',
          event: expect.any(Event),
        })
      })

      it('does not highlight items from mouse movement when disabled', async () => {
        await render(() =>
          h(Menu.Root, { open: true, highlightItemOnHover: false }, () =>
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () => [
                  h(Menu.Item, { 'data-testid': 'item-1' }, () => 'Item 1'),
                  h(Menu.Item, { 'data-testid': 'item-2' }, () => 'Item 2'),
                  h(Menu.Item, { 'data-testid': 'item-3' }, () => 'Item 3'),
                ]),
              ),
            ),
          ),
        )

        const item2 = screen.getByTestId('item-2')
        await fire('mouseMove', item2)

        await flushMicrotasks()

        expect(item2).not.toHaveFocus()
      })

      it('does not highlight submenu triggers from mouse enter when disabled', async () => {
        await render(() =>
          h(TestMenuContents, {
            rootProps: { open: true, highlightItemOnHover: false },
            popupProps: {
              children: h(Menu.SubmenuRoot, null, () => [
                h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, () => 'Submenu'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Nested item')),
                  ),
                ),
              ]),
            },
          }),
        )

        const submenuTrigger = screen.getByTestId('submenu-trigger')
        await fire('mouseEnter', submenuTrigger)

        await flushMicrotasks()

        expect(submenuTrigger).not.toHaveAttribute('data-highlighted')
        expect(submenuTrigger).not.toHaveFocus()
      })
    })

    describe('prop: onOpenChangeComplete', () => {
      it('completes initial opening once when a later update replaces the container ref', async () => {
        const completed = vi.fn()

        const TestMenu = defineComponent({
          setup() {
            const container: { current: HTMLDivElement | null } = { current: null }
            const step = ref(0)

            // Layout effect upstream: runs after each commit that changed `step`.
            onMounted(() => {
              if (step.value < 2) {
                step.value += 1
              }
            })
            watch(
              step,
              (value) => {
                if (value < 2) {
                  step.value = value + 1
                }
              },
              { flush: 'post' },
            )

            return () => {
              const containerId = step.value < 2 ? 'first' : 'second'
              return h(Fragment, [
                h(Menu.Root, { defaultOpen: true, onOpenChangeComplete: completed }, () => [
                  h(Menu.Trigger, null, () => 'Toggle'),
                  h(Menu.Portal, { container }, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item')),
                    ),
                  ),
                ]),
                h('div', {
                  key: containerId,
                  ref: (element: any) => {
                    container.current = element
                  },
                  'data-testid': containerId,
                }),
              ])
            }
          },
        })

        await render(() => h(TestMenu))

        expect(screen.getByTestId('second')).toContainElement(screen.getByRole('menu'))
        expect(completed).toHaveBeenCalledExactlyOnceWith(true)
      })
    })

    describe('prop: disabled', () => {
      it('marks items as disabled when controlled open', async () => {
        await render(() =>
          h(TestMenuContents, {
            rootProps: { open: true, disabled: true },
            popupProps: {
              children: h(Fragment, [
                h(Menu.Item, { 'data-testid': 'item' }, () => 'Item'),
                h(Menu.CheckboxItem, { 'data-testid': 'checkbox-item' }, () => 'Checkbox item'),
                h(Menu.RadioGroup, null, () =>
                  h(
                    Menu.RadioItem,
                    { 'data-testid': 'radio-item', value: 'radio' },
                    () => 'Radio item',
                  ),
                ),
              ]),
            },
          }),
        )

        expect(screen.getByTestId('item')).toHaveAttribute('data-disabled')
        expect(screen.getByTestId('checkbox-item')).toHaveAttribute('data-disabled')
        expect(screen.getByTestId('radio-item')).toHaveAttribute('data-disabled')
      })

      it('does not highlight items with text navigation when controlled open', async () => {
        const { user } = await render(() =>
          h(TestMenuContents, {
            rootProps: { open: true, disabled: true },
            popupProps: {
              children: h(Fragment, [
                h(Menu.Item, { 'data-testid': 'alpha' }, () => 'Alpha'),
                h(Menu.Item, { 'data-testid': 'beta' }, () => 'Beta'),
              ]),
            },
          }),
        )

        const alpha = screen.getByTestId('alpha')
        const beta = screen.getByTestId('beta')

        await act(async () => {
          alpha.focus()
        })

        await user.keyboard('b')
        await flushMicrotasks()

        expect(beta).not.toHaveAttribute('data-highlighted')
        expect(beta).not.toHaveFocus()
      })

      it('does not close or activate items when controlled open', async () => {
        const handleOpenChange = vi.fn()
        const handleClick = vi.fn()
        const { user } = await render(() =>
          h(TestMenuContents, {
            rootProps: { open: true, disabled: true, onOpenChange: handleOpenChange },
            popupProps: {
              children: h(Menu.Item, { 'data-testid': 'item', onClick: handleClick }, () => 'Item'),
            },
          }),
        )

        await user.click(screen.getByTestId('item'))

        expect(handleClick).not.toHaveBeenCalled()
        expect(handleOpenChange).not.toHaveBeenCalled()
      })

      it('disables submenu triggers when controlled open', async () => {
        const { user } = await render(() =>
          h(TestMenuContents, {
            rootProps: { open: true, disabled: true },
            popupProps: {
              children: h(Menu.SubmenuRoot, null, () => [
                h(
                  Menu.SubmenuTrigger,
                  { 'data-testid': 'submenu-trigger', openOnHover: false },
                  () => 'Submenu',
                ),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () =>
                      h(Menu.Item, null, () => 'Nested item'),
                    ),
                  ),
                ),
              ]),
            },
          }),
        )

        const submenuTrigger = screen.getByTestId('submenu-trigger')

        expect(submenuTrigger).toHaveAttribute('data-disabled')

        await user.click(submenuTrigger)

        expect(screen.queryByTestId('submenu-popup')).toBe(null)
      })
    })

    describe('dynamic items', () => {
      const renderFakeTimers = render

      beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
      })

      afterEach(() => {
        vi.useRealTimers()
      })

      it('skips null items when navigating', async () => {
        const DynamicMenu = defineComponent({
          setup() {
            const itemsFiltered = ref(false)

            return () =>
              h(
                Menu.Root,
                {
                  onOpenChange: (newOpen: boolean) => {
                    if (newOpen) {
                      setTimeout(() => {
                        itemsFiltered.value = true
                      }, 0)
                    }
                  },
                  onOpenChangeComplete: (newOpen: boolean) => {
                    if (!newOpen) {
                      itemsFiltered.value = false
                    }
                  },
                },
                () => [
                  h(Menu.Trigger, null, () => 'Toggle'),
                  h(Menu.Portal, null, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, null, () => [
                        h(Menu.Item, null, () => 'Add to Library'),
                        !itemsFiltered.value &&
                          h(Fragment, [
                            h(Menu.Item, null, () => 'Add to Playlist'),
                            h(Menu.Item, null, () => 'Play Next'),
                            h(Menu.Item, null, () => 'Play Last'),
                          ]),
                        h(Menu.Item, null, () => 'Favorite'),
                        h(Menu.Item, null, () => 'Share'),
                      ]),
                    ),
                  ),
                ],
              )
          },
        })

        const { user } = await renderFakeTimers(() => h(DynamicMenu))

        const trigger = screen.getByText('Toggle')

        await act(async () => {
          trigger.focus()
        })

        await user.keyboard('{ArrowDown}')

        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })

        await user.keyboard('{ArrowDown}')
        await user.keyboard('{ArrowDown}') // Share
        await user.keyboard('{ArrowDown}') // loops back to Add to Library

        expect(screen.queryByRole('menuitem', { name: 'Add to Library' })).toHaveFocus()
      })
    })

    describe('trigger render cost', () => {
      it('does not re-render the trigger while navigating the list', async () => {
        let triggerRenders = 0

        const { user } = await render(() =>
          h(Menu.Root, null, () => [
            h(
              Menu.Trigger,
              {
                render: (props: any) => {
                  triggerRenders += 1
                  return h('button', { type: 'button', ...props })
                },
              },
              () => 'Toggle',
            ),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () =>
                  Array.from({ length: 10 }, (_, index) =>
                    h(Menu.Item, { key: index }, () => `Item ${index}`),
                  ),
                ),
              ),
            ),
          ]),
        )

        await user.click(screen.getByRole('button', { name: 'Toggle' }))
        await screen.findByRole('menu')
        await flushMicrotasks()

        triggerRenders = 0
        await user.keyboard('[ArrowDown][ArrowDown][ArrowDown]')
        await flushMicrotasks()

        // The trigger's props do not depend on which item is highlighted. Keeping this at zero is
        // what stops `useListNavigation` from rebuilding them on every key, which re-rendered every
        // trigger of every menu and select in the library.
        expect(triggerRenders).toBe(0)
      })
    })

    describe('prop: onItemHighlighted', () => {
      const HighlightMenu = defineComponent({
        props: { onItemHighlighted: { type: Function as any, default: undefined } },
        setup(props: any) {
          return () =>
            h(Menu.Root, { onItemHighlighted: props.onItemHighlighted }, () => [
              h(Menu.Trigger, null, () => 'Toggle'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, () => 'One'),
                    h(Menu.Item, null, () => 'Two'),
                    h(Menu.SubmenuRoot, null, () => [
                      h(Menu.SubmenuTrigger, null, () => 'Three'),
                      h(Menu.Portal, null, () =>
                        h(Menu.Positioner, null, () =>
                          h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Nested')),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ),
            ])
        },
      })

      it('passes the keydown event for keyboard highlights', async () => {
        const onItemHighlighted = vi.fn()
        const { user } = await render(() => h(HighlightMenu, { onItemHighlighted }))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })
        await user.keyboard('[Enter]')
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus()
        })

        await user.keyboard('{ArrowDown}')
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus()
        })

        const details = onItemHighlighted.mock.lastCall?.[1]
        expect(details.reason).toBe(REASONS.keyboard)
        expect(details.event).toBeInstanceOf(KeyboardEvent)
        expect(details.event.key).toBe('ArrowDown')
      })

      it('passes the keydown event for typeahead highlights', async () => {
        const onItemHighlighted = vi.fn()
        const { user } = await render(() => h(HighlightMenu, { onItemHighlighted }))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await act(async () => {
          trigger.focus()
        })
        await user.keyboard('[Enter]')
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus()
        })

        await user.keyboard('t')
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus()
        })

        const details = onItemHighlighted.mock.lastCall?.[1]
        expect(details.reason).toBe(REASONS.keyboard)
        expect(details.event).toBeInstanceOf(KeyboardEvent)
        expect(details.event.key).toBe('t')
      })

      it('passes the native mouse event for a pointer highlight', async () => {
        const onItemHighlighted = vi.fn()
        await render(() => h(HighlightMenu, { onItemHighlighted }))

        await fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
        const item = await screen.findByRole('menuitem', { name: 'Two' })
        const hoverEvent = new MouseEvent('mousemove', { bubbles: true })
        await fireEvent(item, hoverEvent)
        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(item, expect.anything())
        })

        const details = onItemHighlighted.mock.lastCall?.[1]
        expect(details.reason).toBe(REASONS.pointer)
        expect(details.event).toBeInstanceOf(MouseEvent)
        expect(details.event).toBe(hoverEvent)
        expect(details.event).not.toBeInstanceOf(PointerEvent)
      })

      // Decision 99: hover-out ends on `pointerout`, as React's `onPointerLeave` (React builds it
      // from `pointerout`). A browser sends `pointerout` and then `pointerleave`.
      it('ends a pointer highlight on the pointerout a browser sends before pointerleave', async () => {
        const onItemHighlighted = vi.fn()
        await render(() => h(HighlightMenu, { onItemHighlighted }))

        await fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
        const item = await screen.findByRole('menuitem', { name: 'Two' })
        await fireEvent(item, new MouseEvent('mousemove', { bubbles: true }))
        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(item, expect.anything())
        })
        expect(item).toHaveAttribute('data-highlighted')

        const outEvent = new PointerEvent('pointerout', {
          bubbles: true,
          pointerType: 'mouse',
          relatedTarget: document.body,
        })
        await fireEvent(item, outEvent)
        await fireEvent(
          item,
          new PointerEvent('pointerleave', { bubbles: false, pointerType: 'mouse' }),
        )
        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(
            undefined,
            expect.objectContaining({ reason: 'pointer', event: outEvent }),
          )
        })
        expect(item).not.toHaveAttribute('data-highlighted')
      })

      it('passes the mouse event when a submenu trigger is hovered', async () => {
        const onItemHighlighted = vi.fn()
        await render(() => h(HighlightMenu, { onItemHighlighted }))

        await fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
        const submenuTrigger = await screen.findByRole('menuitem', { name: 'Three' })
        await fire('mouseEnter', submenuTrigger)
        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(submenuTrigger, expect.anything())
        })

        const details = onItemHighlighted.mock.lastCall?.[1]
        expect(details.reason).toBe(REASONS.pointer)
        expect(details.event).toBeInstanceOf(MouseEvent)
      })

      describe('reporting after the callback or the list changes', () => {
        const ReportingMenu = defineComponent({
          props: {
            onItemHighlighted: { type: Function as any, default: undefined },
            inserted: { type: Boolean, default: undefined },
          },
          setup(props: any) {
            return () =>
              h(Menu.Root, { onItemHighlighted: props.onItemHighlighted }, () => [
                h(Menu.Trigger, null, () => 'Toggle'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => [
                      props.inserted && h(Menu.Item, null, () => 'Archive'),
                      h(Menu.Item, null, () => 'One'),
                      h(Menu.Item, null, () => 'Two'),
                    ]),
                  ),
                ),
              ])
          },
        })

        async function openWithKeyboard(user: { keyboard: (text: string) => Promise<void> }) {
          const trigger = screen.getByRole('button', { name: 'Toggle' })
          await act(async () => {
            trigger.focus()
          })
          await user.keyboard('[Enter]')
          await waitFor(() => {
            expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus()
          })
        }

        it('does not report a stale highlight reason for a later list change', async () => {
          const onItemHighlighted = vi.fn()
          const { setProps, user } = await render(
            (props: { onItemHighlighted?: any; inserted?: boolean }) =>
              h(ReportingMenu, {
                onItemHighlighted: props.onItemHighlighted,
                inserted: props.inserted,
              }),
            { onItemHighlighted, inserted: false },
          )

          await openWithKeyboard(user)
          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus()
          })
          expect(onItemHighlighted.mock.lastCall?.[1].reason).toBe(REASONS.keyboard)

          onItemHighlighted.mockClear()
          await setProps({ inserted: true })

          await waitFor(() => {
            expect(onItemHighlighted).toHaveBeenCalled()
          })
          expect(onItemHighlighted.mock.lastCall?.[1].reason).toBe(REASONS.none)
        })

        it('reports highlights correctly after onItemHighlighted is removed and added back', async () => {
          const onItemHighlighted = vi.fn()
          const { setProps, user } = await render(
            (props: { onItemHighlighted?: any; inserted?: boolean }) =>
              h(ReportingMenu, {
                onItemHighlighted: props.onItemHighlighted,
                inserted: props.inserted,
              }),
            { onItemHighlighted, inserted: undefined },
          )

          await openWithKeyboard(user)
          const one = screen.getByRole('menuitem', { name: 'One' })
          const two = screen.getByRole('menuitem', { name: 'Two' })

          // Moving while unobserved, then back once observed again, reports the keyboard move.
          await setProps({ onItemHighlighted: undefined })
          await user.keyboard('[ArrowDown]')
          await waitFor(() => {
            expect(two).toHaveFocus()
          })
          await setProps({ onItemHighlighted })
          onItemHighlighted.mockClear()
          await user.keyboard('[ArrowUp]')
          await waitFor(() => {
            expect(onItemHighlighted).toHaveBeenLastCalledWith(
              one,
              expect.objectContaining({ reason: REASONS.keyboard }),
            )
          })
        })

        it('reports clearing a highlight made before onItemHighlighted was added', async () => {
          const onItemHighlighted = vi.fn()
          const { setProps, user } = await render(
            (props: { onItemHighlighted?: any; inserted?: boolean }) =>
              h(ReportingMenu, {
                onItemHighlighted: props.onItemHighlighted,
                inserted: props.inserted,
              }),
            { onItemHighlighted: undefined, inserted: undefined },
          )

          await user.click(screen.getByRole('button', { name: 'Toggle' }))
          const one = await screen.findByRole('menuitem', { name: 'One' })
          await user.hover(one)
          await waitFor(() => {
            expect(one).toHaveAttribute('data-highlighted')
          })

          await setProps({ onItemHighlighted })
          await user.unhover(one)
          await waitFor(() => {
            expect(onItemHighlighted).toHaveBeenLastCalledWith(
              undefined,
              expect.objectContaining({ reason: REASONS.pointer }),
            )
          })
        })
      })
    })

    // Decision 99: upstream read the parent's store through a private provide key. The submenu's
    // own `useMenuRootContext().store.state.parent` hands the same store over, and the subscriptions
    // the submenu adds to it are counted as upstream counted them.
    describe('submenu parent store subscription', () => {
      let active = 0
      const counted = new WeakSet<object>()
      const SubscriptionProbe = defineComponent({
        setup() {
          const parentStore = useMenuRootContext().store.state.parent.store
          if (!counted.has(parentStore)) {
            counted.add(parentStore)
            const subscribe = parentStore.subscribe
            parentStore.subscribe = (listener: any) => {
              const unsubscribe = subscribe(listener)
              active += 1
              let subscribed = true
              return () => {
                if (subscribed) {
                  subscribed = false
                  active -= 1
                }
                unsubscribe()
              }
            }
          }
          return () => null
        },
      })

      it('releases the subscriptions a submenu adds to its parent store when it unmounts', async () => {
        active = 0
        const { setProps } = await render(
          (props: { showSubmenu: boolean }) =>
            h(Menu.Root, { open: true }, () =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () =>
                    props.showSubmenu
                      ? h(Menu.SubmenuRoot, null, () => [
                          h(SubscriptionProbe),
                          h(Menu.SubmenuTrigger, null, () => 'More'),
                        ])
                      : null,
                  ),
                ),
              ),
            ),
          { showSubmenu: false },
        )
        expect(active).toBe(0)

        await setProps({ showSubmenu: true })
        expect(active).toBeGreaterThan(0)

        await setProps({ showSubmenu: false })
        expect(active).toBe(0)
      })

      // React.StrictMode double-invocation has no Vue equivalent.
      it.skip('releases them under StrictMode', async () => {})

      // React.StrictMode double-invocation has no Vue equivalent.
      it.skip('notifies submenu subscribers when shared parent state changes under StrictMode', async () => {})
    })

    describe('sibling submenus', () => {
      it('keeps a pending hover open on a closed, kept-mounted submenu when a sibling opens', async () => {
        const handleSecondOpenChange = vi.fn()
        const openFirstRef: { current: (() => void) | null } = { current: null }

        const App = defineComponent({
          setup() {
            const firstOpen = ref(false)
            openFirstRef.current = () => {
              firstOpen.value = true
            }
            return () =>
              h(Menu.Root, { defaultOpen: true }, () => [
                h(Menu.Trigger, null, () => 'Toggle'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => [
                      h(
                        Menu.SubmenuRoot,
                        {
                          open: firstOpen.value,
                          onOpenChange: (value: boolean) => {
                            firstOpen.value = value
                          },
                        },
                        () => [
                          h(Menu.SubmenuTrigger, null, () => 'First'),
                          h(Menu.Portal, null, () =>
                            h(Menu.Positioner, null, () =>
                              h(Menu.Popup, { 'data-testid': 'first-popup' }, () =>
                                h(Menu.Item, null, () => 'First item'),
                              ),
                            ),
                          ),
                        ],
                      ),
                      h(Menu.SubmenuRoot, { onOpenChange: handleSecondOpenChange }, () => [
                        h(Menu.SubmenuTrigger, { delay: 100 }, () => 'Second'),
                        h(Menu.Portal, { keepMounted: true }, () =>
                          h(Menu.Positioner, null, () =>
                            h(Menu.Popup, { 'data-testid': 'second-popup' }, () =>
                              h(Menu.Item, null, () => 'Second item'),
                            ),
                          ),
                        ),
                      ]),
                    ]),
                  ),
                ),
              ])
          },
        })

        await render(() => h(App))
        expect(screen.getByTestId('second-popup')).not.toHaveAttribute('data-open')
        expect(screen.queryByTestId('first-popup')).toBe(null)

        // Fake timers keep the second submenu's open delay from ending before the first one opens.
        vi.useFakeTimers()
        try {
          await enterWithMouse(screen.getByRole('menuitem', { name: 'Second' }))
          await act(async () => {
            openFirstRef.current!()
          })
          expect(screen.getByTestId('first-popup')).not.toBe(null)
          expect(handleSecondOpenChange).not.toHaveBeenCalled()

          await act(async () => {
            vi.advanceTimersByTime(200)
          })
        } finally {
          vi.useRealTimers()
        }

        expect(handleSecondOpenChange).toHaveBeenCalledWith(true, expect.anything())
        expect(screen.getByTestId('second-popup')).toHaveAttribute('data-open')
      })
    })

    describe('open change requests', () => {
      const popupParts = () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item')),
          ),
        )

      it('reports a close after the parent declined a hover open without canceling it', async () => {
        const handleOpenChange = vi.fn()
        const App = defineComponent({
          setup() {
            const open = ref(false)
            return () =>
              h(
                Menu.Root,
                {
                  open: open.value,
                  onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                    handleOpenChange(nextOpen, eventDetails.reason)
                    if (eventDetails.reason !== REASONS.triggerHover) {
                      open.value = nextOpen
                    }
                  },
                },
                () => [
                  h(Menu.Trigger, { openOnHover: true, delay: 0 }, () => 'Toggle'),
                  popupParts(),
                ],
              )
          },
        })
        await render(() => h(App))
        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await enterWithMouse(trigger)
        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenCalledWith(true, REASONS.triggerHover)
        })
        expect(screen.queryByRole('menu')).toBe(null)
        await moveMouse(trigger, document.body)

        // The store can't tell a declined open from one the parent applies later, so the close is
        // reported.
        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenLastCalledWith(false, REASONS.triggerHover)
        })
      })

      it('does not report a close after the parent canceled a hover open', async () => {
        const handleOpenChange = vi.fn()
        const App = defineComponent({
          setup() {
            const open = ref(false)
            return () =>
              h(
                Menu.Root,
                {
                  open: open.value,
                  onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                    handleOpenChange(nextOpen, eventDetails.reason)
                    if (eventDetails.reason === REASONS.triggerHover) {
                      eventDetails.cancel()
                    } else {
                      open.value = nextOpen
                    }
                  },
                },
                () => [
                  h(Menu.Trigger, { openOnHover: true, delay: 0 }, () => 'Toggle'),
                  popupParts(),
                ],
              )
          },
        })
        await render(() => h(App))
        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await enterWithMouse(trigger)
        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenCalledWith(true, REASONS.triggerHover)
        })
        await moveMouse(trigger, document.body)
        await act(async () => {
          await wait(100)
        })

        expect(handleOpenChange.mock.calls).toEqual([[true, REASONS.triggerHover]])
      })

      it('reports two identical requests made in one tick twice', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()
        const { user } = await render(() => [
          h(Menu.Root, { handle, onOpenChange }, () => popupParts()),
          h(Menu.Trigger, { handle, id: 'trigger-a' }, () => 'Trigger A'),
          h(Menu.Trigger, { handle, id: 'trigger-b' }, () => 'Trigger B'),
        ])

        await user.click(screen.getByRole('button', { name: 'Trigger A' }))
        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })
        onOpenChange.mockClear()

        await act(async () => {
          handle.open('trigger-b')
          handle.open('trigger-b')
        })

        expect(onOpenChange).toHaveBeenCalledTimes(2)
        expect(screen.getByRole('button', { name: 'Trigger B' })).toHaveAttribute(
          'aria-expanded',
          'true',
        )
      })

      it('ignores a request made before the root has mounted', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()

        const OpenOnMount = defineComponent({
          setup() {
            onMounted(() => {
              handle.open('trigger')
            })
            return () => null
          },
        })

        await render(() => [
          h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
          h(Menu.Root, { handle, onOpenChange }, () => [h(OpenOnMount), popupParts()]),
        ])

        expect(onOpenChange).not.toHaveBeenCalled()
        expect(screen.queryByRole('menu')).toBe(null)
      })

      it('accepts a request made after the root has mounted in the same commit', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()

        const OpenOnMount = defineComponent({
          setup() {
            onMounted(() => {
              handle.open('trigger')
            })
            return () => null
          },
        })

        await render(() => [
          h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
          h(Menu.Root, { handle, onOpenChange }, () => popupParts()),
          h(OpenOnMount),
        ])

        expect(onOpenChange.mock.calls[0][0]).toBe(true)
        expect(screen.queryByRole('menu')).not.toBe(null)
      })

      it('ignores a request identical to the open state the root committed', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()
        await render(() => [
          h(Menu.Root, { handle, onOpenChange }, () => popupParts()),
          h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
        ])

        await act(async () => {
          handle.open('trigger')
        })
        expect(screen.queryByRole('menu')).not.toBe(null)
        expect(onOpenChange).toHaveBeenCalledTimes(1)

        await act(async () => {
          handle.open('trigger')
        })

        expect(onOpenChange).toHaveBeenCalledTimes(1)
      })

      it('ignores a close request while the menu is already closed', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()
        await render(() => [
          h(Menu.Root, { handle, onOpenChange }, () => popupParts()),
          h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
        ])
        expect(screen.queryByRole('menu')).toBe(null)

        await act(async () => {
          handle.close()
        })

        expect(onOpenChange).not.toHaveBeenCalled()
      })

      it('drops a request made after the root unmounts', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()

        const Fixture = defineComponent({
          props: { showRoot: { type: Boolean, required: true } },
          setup(props) {
            return () =>
              h(Fragment, [
                props.showRoot && h(Menu.Root, { handle, onOpenChange }, () => popupParts()),
                h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
              ])
          },
        })

        const { setProps } = await render(
          (props: { showRoot: boolean }) => h(Fixture, { showRoot: props.showRoot }),
          { showRoot: true },
        )
        const store = handle.store
        await setProps({ showRoot: false })

        await act(async () => {
          store.setOpen(true, createChangeEventDetails(REASONS.imperativeAction))
        })

        expect(onOpenChange).not.toHaveBeenCalled()
      })

      it('reports the committed active trigger for a close that carries no trigger', async () => {
        const handle = Menu.createHandle()
        const onOpenChange = vi.fn()
        const { user } = await render(() => [
          h(Menu.Root, { handle, onOpenChange }, () => popupParts()),
          h(Menu.Trigger, { handle, id: 'trigger-a' }, () => 'Trigger A'),
          h(Menu.Trigger, { handle, id: 'trigger-b' }, () => 'Trigger B'),
        ])

        await user.click(screen.getByRole('button', { name: 'Trigger B' }))
        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })
        onOpenChange.mockClear()

        await act(async () => {
          handle.close()
        })

        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange.mock.calls[0][1].trigger).toBe(
          screen.getByRole('button', { name: 'Trigger B' }),
        )
      })

      it('resets allowMouseEnter once the menu unmounts after closing', async () => {
        const handle = Menu.createHandle()
        await render(() => [
          h(Menu.Root, { handle }, () => popupParts()),
          h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
        ])

        await act(async () => {
          handle.open('trigger')
        })
        await act(async () => {
          handle.store.set('allowMouseEnter', true)
        })
        expect(handle.store.state.allowMouseEnter).toBe(true)

        await act(async () => {
          handle.close()
        })
        await waitFor(() => {
          expect(screen.queryByRole('menu')).toBe(null)
        })

        expect(handle.store.state.allowMouseEnter).toBe(false)
      })

      it('marks a close without a reason as a dismissal', async () => {
        const handle = Menu.createHandle()
        await render(() => [
          h(Menu.Root, { handle }, () =>
            h(Menu.Portal, { keepMounted: true }, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, { 'data-testid': 'popup' }, () => h(Menu.Item, null, () => 'Item')),
              ),
            ),
          ),
          h(Menu.Trigger, { handle, id: 'trigger' }, () => 'Trigger'),
        ])

        await act(async () => {
          handle.open('trigger')
        })
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open')

        await act(async () => {
          handle.store.setOpen(
            false,
            createChangeEventDetails(undefined as unknown as typeof REASONS.none),
          )
        })

        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open')
        expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss')
      })

      it('commits a hover open after the hover event has been dispatched', async () => {
        const menuPresentDuringEvent: boolean[] = []
        await render(() =>
          h(Menu.Root, null, () => [
            h(Menu.Trigger, { openOnHover: true, delay: 0 }, () => 'Trigger'),
            popupParts(),
          ]),
        )
        const trigger = screen.getByRole('button', { name: 'Trigger' })

        function recordMenu() {
          menuPresentDuringEvent.push(screen.queryByRole('menu') !== null)
        }

        // The trigger opens from a native `mouseenter` listener. One added after it runs once the
        // menu has handled the event.
        trigger.addEventListener('mouseenter', recordMenu)
        try {
          trigger.dispatchEvent(new MouseEvent('mouseenter'))
        } finally {
          trigger.removeEventListener('mouseenter', recordMenu)
        }

        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })
        expect(menuPresentDuringEvent).toEqual([false])
      })

      it.skipIf(isJSDOM)(
        'reopens immediately when re-hovering the trigger during its close transition',
        async () => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

          // Long enough that a slow run can't finish the close before the re-enter.
          const closeTransitionMs = 10_000
          const style = `
            @keyframes menu-reopen-during-close {
              from {
                opacity: 1;
              }
              to {
                opacity: 0.01;
              }
            }

            [data-testid="popup"][data-ending-style] {
              animation: menu-reopen-during-close ${closeTransitionMs}ms linear forwards;
            }
          `

          const { user } = await render(() => [
            h('style', style),
            h(Menu.Root, null, () => [
              h(Menu.Trigger, { openOnHover: true, delay: 500 }, () => 'Trigger'),
              h(Menu.Portal, { keepMounted: true }, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, { 'data-testid': 'popup' }, () => h(Menu.Item, null, () => 'Item')),
                ),
              ),
            ]),
          ])

          const trigger = screen.getByRole('button', { name: 'Trigger' })

          await user.hover(trigger)
          await waitFor(() => {
            expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
          })

          await user.unhover(trigger)
          await waitFor(() => {
            expect(screen.getByTestId('popup')).toHaveAttribute('data-ending-style')
          })

          await user.hover(trigger)

          // Well under the open delay, so only the close-transition fast path can reopen it.
          await waitFor(
            () => {
              expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
            },
            { timeout: 200 },
          )
          expect(screen.getByTestId('popup')).not.toHaveAttribute('data-closed')
        },
      )

      it.skipIf(isJSDOM)(
        'leaves focus outside the menu when a keepMounted submenu reopens on hover',
        async () => {
          await render(() => [
            h('button', { type: 'button' }, 'Outside'),
            h(Menu.Root, { open: true, modal: false, highlightItemOnHover: false }, () => [
              h(Menu.Trigger, null, () => 'Trigger'),
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, () => 'Item'),
                    h(Menu.SubmenuRoot, null, () => [
                      h(Menu.SubmenuTrigger, { delay: 0 }, () => 'More'),
                      h(Menu.Portal, { keepMounted: true }, () =>
                        h(Menu.Positioner, null, () =>
                          h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Submenu item')),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ),
            ]),
          ])

          const outside = screen.getByRole('button', { name: 'Outside' })
          const submenuTrigger = screen.getByRole('menuitem', { name: 'More' })

          // Open and close the submenu by pressing its trigger, then move focus out of the menu.
          await fire('mouseDown', submenuTrigger)
          await waitFor(() => {
            expect(submenuTrigger).toHaveAttribute('aria-expanded', 'true')
          })
          await fire('mouseDown', submenuTrigger)
          await waitFor(() => {
            expect(submenuTrigger).toHaveAttribute('aria-expanded', 'false')
          })
          await act(async () => {
            outside.focus()
          })

          await enterWithMouse(submenuTrigger)
          await waitFor(() => {
            expect(submenuTrigger).toHaveAttribute('aria-expanded', 'true')
          })

          expect(outside).toHaveFocus()
        },
      )
    })
  }
})
