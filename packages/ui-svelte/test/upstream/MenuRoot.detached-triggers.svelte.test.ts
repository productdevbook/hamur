import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Menu } from '../../src/menu'
import { detachedTriggersConformanceTests } from './detachedTriggersConformanceTests.svelte'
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

const text = (value: string) => () => value

/** Waits for the specified number of milliseconds. */
async function wait(ms: number) {
  await new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

describe('<MenuRoot />', () => {
  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  detachedTriggersConformanceTests({
    createHandle: Menu.createHandle,
    Root: Menu.Root,
    Trigger: Menu.Trigger,
    Portal: Menu.Portal,
    Positioner: Menu.Positioner,
    Popup: Menu.Popup,
    Viewport: Menu.Viewport,
    openInteractions: ['click'],
    ariaExpanded: true,
    throwOnMissingTrigger: true,
  })

  describe.skipIf(isJSDOM)('multiple detached triggers', () => {
    type NumberPayload = { payload: number | undefined }

    /**
     * Mirrors the Popover detached-trigger hover fixture: two detached hover
     * triggers with a real position transition on the positioner and a real exit
     * transition on the popup, handed off from trigger 1 to trigger 2 so
     * `instant` is `trigger-change`.
     */
    async function renderHoverDetachedTriggers({
      settleTriggerChange = true,
    }: {
      /**
       * Set to `false` to return while the positioner is still animating to the
       * new trigger, so the delayed `trigger-change` restoration is still pending.
       */
      settleTriggerChange?: boolean
    } = {}) {
      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

      const testMenu = Menu.createHandle<number>()
      const instantsWhileEnding: (string | undefined)[] = []

      const utils = await render(() =>
        h('div', { style: { position: 'relative', width: '400px', height: '200px' } }, [
          h(
            'style',
            null,
            `
              .positioner {
                transition:
                  top 120ms linear,
                  left 120ms linear,
                  transform 120ms linear;
              }

              .popup {
                opacity: 1;
                transition: opacity 250ms linear;
              }

              .popup[data-ending-style] {
                opacity: 0;
              }

              .positioner[data-instant],
              .popup[data-instant] {
                transition: none;
              }
            `,
          ),

          h(
            Menu.Trigger,
            {
              handle: testMenu,
              payload: 1,
              openOnHover: true,
              delay: 0,
              style: { position: 'absolute', top: '20px', left: '20px' },
            },
            text('Trigger 1'),
          ),
          h(
            Menu.Trigger,
            {
              handle: testMenu,
              payload: 2,
              openOnHover: true,
              delay: 0,
              style: { position: 'absolute', top: '20px', left: '220px' },
            },
            text('Trigger 2'),
          ),

          // Svelte passes the render function as the function-valued `children` prop.
          h(Menu.Root, {
            handle: testMenu,
            children: ({ payload }: NumberPayload) =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'positioner', class: 'positioner' }, () =>
                  h(
                    Menu.Popup,
                    {
                      'data-testid': 'popup',
                      class: 'popup',
                      render: (props: any, state: any) => {
                        if (state.transitionStatus === 'ending') {
                          instantsWhileEnding.push(state.instant)
                        }
                        return h('div', props)
                      },
                    },
                    () => h(Menu.Item, { 'data-testid': 'content' }, text(String(payload))),
                  ),
                ),
              ),
          } as any),
        ]),
      )

      const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
      const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })

      await utils.user.hover(trigger1)
      await waitFor(() => {
        expect(screen.getByTestId('content').textContent).toBe('1')
      })

      await utils.user.hover(trigger2)
      await waitFor(() => {
        expect(screen.getByTestId('content').textContent).toBe('2')
      })

      if (settleTriggerChange) {
        await waitFor(() => {
          expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'trigger-change')
        })
      }

      // The handoff itself legitimately renders `trigger-change` while closing
      // the previous trigger's popup. Only the close that follows matters.
      instantsWhileEnding.length = 0

      return {
        ...utils,
        trigger1,
        trigger2,
        instantsWhileEnding,
        popup: screen.getByTestId('popup'),
      }
    }

    it('does not apply the trigger-change instant to a hover close after switching triggers', async () => {
      const { user, trigger2, popup, instantsWhileEnding } = await renderHoverDetachedTriggers()

      await user.unhover(trigger2)
      await waitFor(() => {
        expect(popup).toHaveAttribute('data-ending-style')
      })

      expect(instantsWhileEnding).not.toContain('trigger-change')
    })

    it('does not restore the trigger-change instant when a controlled close commits late', async () => {
      // A controlled consumer can accept the close but commit `open={false}`
      // later. That commit goes straight through the prop without passing back
      // through `setOpen`, so a `trigger-change` restored in the meantime would
      // never be cleared and would collapse the exit transition.
      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

      const instantsWhileEnding: (string | undefined)[] = []
      // Renders between the close request and its late commit. The restoration
      // has to land in this window, or the test isn't exercising the race.
      const instantsWhileClosePending: (string | undefined)[] = []
      const openedTriggerIds: (string | undefined)[] = []
      let closeRequested = false
      const switchDuration = 200
      const commitDelay = 400

      const Test = defineComponent(() => {
        let open = $state(false)
        let activeTrigger = $state<string | null>(null)

        return () =>
          h('div', { style: { position: 'relative', width: '400px', height: '200px' } }, [
            h(
              'style',
              null,
              `
                .positioner {
                  transition:
                    top ${switchDuration}ms linear,
                    left ${switchDuration}ms linear,
                    transform ${switchDuration}ms linear;
                }

                .popup {
                  opacity: 1;
                  transition: opacity 250ms linear;
                }

                .popup[data-ending-style] {
                  opacity: 0;
                }

                .positioner[data-instant],
                .popup[data-instant] {
                  transition: none;
                }
              `,
            ),

            h(
              Menu.Root,
              {
                open: open,
                triggerId: activeTrigger,
                onOpenChange: (nextOpen: boolean, details: any) => {
                  if (nextOpen) {
                    openedTriggerIds.push(details.trigger?.id)
                    activeTrigger = details.trigger?.id ?? null
                    open = true
                    return
                  }

                  closeRequested = true
                  setTimeout(() => (open = false), commitDelay)
                },
              },
              () => [
                h(
                  Menu.Trigger,
                  {
                    id: 'trigger-1',
                    openOnHover: true,
                    delay: 0,
                    style: { position: 'absolute', top: '20px', left: '20px' },
                  },
                  text('Trigger 1'),
                ),
                h(
                  Menu.Trigger,
                  {
                    id: 'trigger-2',
                    openOnHover: true,
                    delay: 0,
                    style: { position: 'absolute', top: '20px', left: '220px' },
                  },
                  text('Trigger 2'),
                ),

                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'positioner', class: 'positioner' }, () =>
                    h(
                      Menu.Popup,
                      {
                        'data-testid': 'popup',
                        class: 'popup',
                        render: (props: any, state: any) => {
                          if (state.transitionStatus === 'ending') {
                            instantsWhileEnding.push(state.instant)
                          } else if (closeRequested) {
                            instantsWhileClosePending.push(state.instant)
                          }
                          return h('div', props)
                        },
                      },
                      () => h(Menu.Item, null, text('Item')),
                    ),
                  ),
                ),
              ],
            ),
          ])
      })

      const { user } = await render(() => h(Test))

      const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
      const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })

      await user.hover(trigger1)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })

      // Let the first open settle so moving to trigger 2 is a real switch.
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 100)
        })
      })

      await user.hover(trigger2)
      // Request the close while the switch is still animating.
      await user.unhover(trigger2)

      await waitFor(
        () => {
          expect(instantsWhileEnding.length).toBeGreaterThan(0)
        },
        { timeout: 2000 },
      )

      expect(openedTriggerIds).toEqual(['trigger-1', 'trigger-2'])
      expect(instantsWhileClosePending).toContain('trigger-change')
      expect(instantsWhileEnding).not.toContain('trigger-change')
    })

    it('does not restore the trigger-change instant after a hover close has started', async () => {
      const { user, trigger2, popup } = await renderHoverDetachedTriggers({
        settleTriggerChange: false,
      })

      const positioner = screen.getByTestId('positioner')
      await waitFor(() => {
        expect(positioner.getAnimations().length).toBeGreaterThan(0)
      })
      const switchAnimations = positioner.getAnimations()

      await user.unhover(trigger2)
      await waitFor(() => {
        expect(popup).toHaveAttribute('data-ending-style')
      })

      await act(async () => {
        await Promise.all(switchAnimations.map((animation) => animation.finished))
      })

      // Still mid-exit: the stale callback must not have marked it instant and
      // collapsed the transition.
      expect(screen.getByTestId('popup')).toBe(popup)
      expect(popup).toHaveAttribute('data-ending-style')
      expect(popup).not.toHaveAttribute('data-instant')
    })
  })

  describe.skipIf(isJSDOM)('nested menus', () => {
    describe.each([{ mode: 'contained' as const }, { mode: 'detached' as const }])(
      'with $mode triggers',
      ({ mode }) => {
        /**
         * Renders two triggers for one menu: as Root children (`contained`) or outside the Root,
         * connected with a handle (`detached`).
         */
        const TwoTriggerMenu = defineComponent((props) => {
          const handle = Menu.createHandle()

          return () => {
            if (mode === 'contained') {
              return h(Menu.Root, null, () => [
                h(Menu.Trigger, null, text('Trigger 1')),
                h(Menu.Trigger, null, text('Trigger 2')),
                props.children,
              ])
            }

            return h(Fragment, null, [
              h(Menu.Trigger, { handle }, text('Trigger 1')),
              h(Menu.Trigger, { handle }, text('Trigger 2')),
              h(Menu.Root, { handle }, () => props.children),
            ])
          }
        })

        it('supports keyboard navigation regardless of which trigger opened the menu', async () => {
          const { user } = await render(() =>
            h(TwoTriggerMenu, null, () =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'menu' }, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, text('Standalone')),
                    h(Menu.SubmenuRoot, null, () => [
                      h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, text('More')),
                      h(Menu.Portal, null, () =>
                        h(Menu.Positioner, { 'data-testid': 'submenu' }, () =>
                          h(Menu.Popup, null, () =>
                            h(Menu.Item, { 'data-testid': 'submenu-item' }, text('Nested')),
                          ),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ),
            ),
          )

          const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
          const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })

          await user.click(trigger1)
          await screen.findByTestId('menu')
          // The menu focuses itself a frame after opening; keys sent earlier go to the trigger.
          await waitFor(() => {
            expect(screen.getByRole('menu')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')

          const submenuTrigger = await screen.findByTestId('submenu-trigger')
          await waitFor(() => {
            expect(submenuTrigger).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')

          const submenuItem = await screen.findByTestId('submenu-item')
          await waitFor(() => {
            expect(submenuItem).toHaveFocus()
          })

          await user.keyboard('[ArrowLeft]')
          await waitFor(() => {
            expect(screen.queryByTestId('submenu')).toBe(null)
          })
          expect(submenuTrigger).toHaveFocus()

          await user.keyboard('[Escape]')
          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })

          await user.click(trigger2)
          await screen.findByTestId('menu')
        })

        it('opens a submenu on click when hover is disabled', async () => {
          const { user } = await render(() =>
            h(TwoTriggerMenu, null, () =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'menu' }, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, text('Standalone')),
                    h(Menu.SubmenuRoot, null, () => [
                      h(
                        Menu.SubmenuTrigger,
                        { 'data-testid': 'submenu-trigger', openOnHover: false },
                        text('More'),
                      ),
                      h(Menu.Portal, null, () =>
                        h(Menu.Positioner, { 'data-testid': 'submenu' }, () =>
                          h(Menu.Popup, null, () =>
                            h(Menu.Item, { 'data-testid': 'submenu-item' }, text('Nested')),
                          ),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ),
            ),
          )

          const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
          const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })

          await user.click(trigger1)
          await screen.findByTestId('menu')
          expect(screen.queryByTestId('submenu')).toBe(null)

          const submenuTrigger = screen.getByTestId('submenu-trigger')
          await user.click(submenuTrigger)

          const submenuItem = await screen.findByTestId('submenu-item')
          expect(submenuItem.textContent).toBe('Nested')

          await user.click(submenuItem)
          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })

          await user.click(trigger2)
          await screen.findByTestId('menu')
          expect(screen.queryByTestId('submenu')).toBe(null)
        })

        it('closes every level when clicking outside the deepest submenu', async () => {
          const { user } = await render(() =>
            h('div', null, [
              h(TwoTriggerMenu, null, () =>
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'level-1' }, () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, text('Item 1')),
                      h(Menu.SubmenuRoot, null, () => [
                        h(
                          Menu.SubmenuTrigger,
                          { 'data-testid': 'submenu-trigger-1' },
                          text('Level 2'),
                        ),
                        h(Menu.Portal, null, () =>
                          h(Menu.Positioner, { 'data-testid': 'level-2' }, () =>
                            h(Menu.Popup, null, () => [
                              h(Menu.Item, null, text('Item 2')),
                              h(Menu.SubmenuRoot, null, () => [
                                h(
                                  Menu.SubmenuTrigger,
                                  { 'data-testid': 'submenu-trigger-2' },
                                  text('Level 3'),
                                ),
                                h(Menu.Portal, null, () =>
                                  h(Menu.Positioner, { 'data-testid': 'level-3' }, () =>
                                    h(Menu.Popup, null, () =>
                                      h(Menu.Item, null, text('Deep Item')),
                                    ),
                                  ),
                                ),
                              ]),
                            ]),
                          ),
                        ),
                      ]),
                    ]),
                  ),
                ),
              ),
              h('button', { 'data-testid': 'outside' }, 'Outside'),
            ]),
          )

          const trigger = screen.getByRole('button', { name: 'Trigger 1' })
          await user.click(trigger)
          await screen.findByTestId('level-1')
          // The menu focuses itself a frame after opening; keys sent earlier go to the trigger.
          await waitFor(() => {
            expect(screen.getByRole('menu')).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          await user.keyboard('[ArrowDown]')

          const submenuTrigger1 = await screen.findByTestId('submenu-trigger-1')
          await waitFor(() => {
            expect(submenuTrigger1).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')
          await screen.findByTestId('level-2')
          await waitFor(() => {
            expect(screen.getByRole('menuitem', { name: 'Item 2' })).toHaveFocus()
          })

          await user.keyboard('[ArrowDown]')
          const submenuTrigger2 = await screen.findByTestId('submenu-trigger-2')
          await waitFor(() => {
            expect(submenuTrigger2).toHaveFocus()
          })

          await user.keyboard('[ArrowRight]')
          await screen.findByTestId('level-3')

          await user.click(screen.getByTestId('outside'))
          await waitFor(() => {
            expect(screen.queryByTestId('level-1')).toBe(null)
          })
          expect(screen.queryByTestId('level-2')).toBe(null)
          expect(screen.queryByTestId('level-3')).toBe(null)
        })

        it('selects nested items with click, drag, release', async () => {
          // React's `ignoreActWarnings()` has no Svelte equivalent.
          const clickSpy = vi.fn()
          const { user } = await render(() =>
            h(TwoTriggerMenu, null, () =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, { 'data-testid': 'menu' }, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.Item, null, text('Item 1')),
                    h(Menu.SubmenuRoot, null, () => [
                      h(Menu.SubmenuTrigger, { 'data-testid': 'submenu-trigger' }, text('More')),
                      h(Menu.Portal, null, () =>
                        h(Menu.Positioner, { 'data-testid': 'submenu' }, () =>
                          h(Menu.Popup, null, () =>
                            h(
                              Menu.Item,
                              { 'data-testid': 'submenu-item', onclick: clickSpy },
                              text('Nested Action'),
                            ),
                          ),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ),
            ),
          )

          const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
          await fireEvent(
            trigger1,
            new MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }),
          )

          await screen.findByTestId('menu')

          const submenuTrigger = await screen.findByTestId('submenu-trigger')
          await user.hover(submenuTrigger)
          await screen.findByTestId('submenu')

          // Wait 200ms to enable mouseup on menu items
          await wait(200)

          const submenuItem = await screen.findByTestId('submenu-item')
          await fireEvent(
            submenuItem,
            new MouseEvent('mouseup', { bubbles: true, cancelable: true, composed: true }),
          )

          await waitFor(() => {
            expect(screen.queryByTestId('menu')).toBe(null)
          })
          expect(clickSpy.mock.calls.length).toBe(1)

          const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
          await user.click(trigger2)
          await screen.findByTestId('menu')
        })
      },
    )
  })

  describe('controlled open and triggerId fed from the change details, while StoreInspector serializes the store', () => {
    // `StoreInspector` is a React-only debug component, so it is not rendered here. The
    // controlled `open` and `triggerId` flow it guards is still exercised.
    const handle = Menu.createHandle<string>()

    const App = defineComponent(() => {
      let open = $state(false)
      let triggerId = $state<string | null>(null)

      return () =>
        h(Fragment, null, [
          h(Menu.Root, {
            handle,
            open: open,
            triggerId: triggerId,
            onOpenChange: (nextOpen: boolean, eventDetails: any) => {
              open = nextOpen
              triggerId = eventDetails.trigger?.id ?? null
            },
            children: ({ payload }: { payload: string | undefined }) =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, { 'data-testid': 'popup' }, () =>
                    h(Menu.Item, null, text(String(payload))),
                  ),
                ),
              ),
          } as any),
          h(Menu.Trigger, { handle, payload: 'Library' }, text('Library')),
          h(Menu.Trigger, { handle, payload: 'Playback', id: 'second-trigger' }, text('Playback')),
          h(Menu.Trigger, { handle, payload: 'Sharing' }, text('Sharing')),
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                open = true
                triggerId = 'second-trigger'
              },
            },
            'Open externally',
          ),
          h(
            'button',
            { type: 'button', onclick: () => handle.open('second-trigger') },
            'Open via handle',
          ),
        ])
    })

    async function expectOpenWith(item: string) {
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })
      await waitFor(() => {
        expect(screen.getByRole('menuitem')).toHaveTextContent(item)
      })
    }

    async function expectClosed() {
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
    }

    it('opens from each trigger, an item, and both external buttons', async () => {
      const { user } = await render(() => h(App))

      for (const name of ['Library', 'Playback', 'Sharing']) {
        const trigger = screen.getByRole('button', { name })
        await user.click(trigger)
        await expectOpenWith(name)
        expect(trigger).toHaveAttribute('aria-expanded', 'true')

        await user.click(screen.getByRole('menuitem'))
        await expectClosed()
      }

      await user.click(screen.getByRole('button', { name: 'Library' }))
      await expectOpenWith('Library')
      await user.click(screen.getByRole('button', { name: 'Sharing' }))
      await expectOpenWith('Sharing')
      await user.click(screen.getByRole('button', { name: 'Sharing' }))
      await expectClosed()

      await user.click(screen.getByRole('button', { name: 'Open externally' }))
      await expectOpenWith('Playback')
      await user.keyboard('[Escape]')
      await expectClosed()

      await user.click(screen.getByRole('button', { name: 'Open via handle' }))
      await expectOpenWith('Playback')
      await user.click(screen.getByRole('menuitem'))
      await expectClosed()
    })
  })
})
