import { describe, expect, it, vi } from 'vitest'
import { Fragment, defineComponent, h, onMounted, ref } from 'vue'
import type { Component, VNode } from 'vue'
import { REASONS } from '@hamur/ui-core'
import { act, fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

/**
 * Vue port of tests/ui-upstream/react/test/detachedTriggersConformanceTests.tsx.
 *
 * Differences from the React suite:
 * - The Fixture is a plain function returning vnodes and is called from the render factory, so it
 *   tracks the reactive props that `setProps` updates.
 * - `render`, the user-event instance and `setProps` come from ./helpers.
 * - Handles that go through `setProps` are `markRaw`ed by the caller so Vue does not proxy them.
 * - The Viewport scale test is registered only when `Viewport` is configured; Dialog does not
 *   configure it upstream, so it is not registered here either.
 */
export function detachedTriggersConformanceTests(config: DetachedTriggersTestConfig) {
  const {
    createHandle,
    Root,
    Trigger,
    Portal,
    Positioner,
    Popup,
    Viewport,
    Close,
    triggerProps,
    openInteractions,
    ariaExpanded,
    throwOnMissingTrigger,
  } = config

  const primaryInteraction = openInteractions[0]
  // Switching the active trigger must keep the popup mounted. Hover-opened popups close on
  // `mouseleave` before the next trigger is entered, so they switch with focus instead.
  const switchInteraction: OpenInteraction = openInteractions.includes('focus')
    ? 'focus'
    : primaryInteraction

  const flushMicrotasks = () => act(async () => {})

  function Fixture(props: FixtureProps): VNode[] {
    const {
      mode,
      handle,
      triggerCount = 2,
      rootProps,
      rootMounted = true,
      rootFirst = false,
      nesting = 0,
      positionerProps,
      withViewport = false,
      triggerProps: fixtureTriggerProps,
    } = props
    const detached = mode === 'detached'

    let triggers: VNode[] = Array.from({ length: triggerCount }, (_, index) => {
      const number = index + 1
      return h(
        Trigger,
        {
          key: number,
          ...triggerProps,
          ...fixtureTriggerProps,
          ...(detached ? { handle } : {}),
          id: `trigger-${number}`,
          'data-testid': `trigger-${number}`,
          payload: number,
        },
        () => `Trigger ${number}`,
      )
    })

    for (let level = 0; level < nesting; level += 1) {
      triggers = [h('div', triggers)]
    }

    function renderPopup(payload: unknown) {
      const text = h('span', { 'data-testid': 'content' }, String(payload))
      const content: VNode = withViewport && Viewport ? h(Viewport, null, () => text) : text

      const popup = h(Popup, { 'data-testid': 'popup' }, () => [
        content,
        Close ? h(Close, null, () => 'Close popup') : null,
      ])

      return h(Portal, null, () =>
        Positioner
          ? h(Positioner, { 'data-testid': 'positioner', ...positionerProps }, () => popup)
          : popup,
      )
    }

    const root = rootMounted
      ? h(
          Root,
          { ...(detached ? { handle } : {}), ...rootProps },
          ({ payload }: { payload: unknown }) => [
            !detached ? triggers : null,
            h(
              'span',
              { 'data-testid': 'root-payload' },
              payload === undefined ? 'No payload' : String(payload),
            ),
            renderPopup(payload),
          ],
        )
      : null

    if (!detached) {
      return [root as VNode]
    }

    return rootFirst
      ? [...(root ? [root] : []), ...triggers]
      : [...triggers, ...(root ? [root] : [])]
  }

  function getTrigger(number: number) {
    return screen.getByTestId(`trigger-${number}`)
  }

  async function openWith(interaction: OpenInteraction, user: any, trigger: HTMLElement) {
    if (interaction === 'click') {
      await user.click(trigger)
    } else if (interaction === 'hover') {
      await fireEvent(trigger, new MouseEvent('mouseenter'))
      await fireEvent(trigger, new MouseEvent('mousemove', { bubbles: true }))
    } else {
      await act(async () => trigger.focus())
    }
  }

  async function closeWith(interaction: OpenInteraction, user: any, trigger: HTMLElement) {
    if (interaction === 'click') {
      if (Close) {
        await user.click(screen.getByText('Close popup'))
      } else {
        await user.keyboard('{Escape}')
      }
    } else if (interaction === 'hover') {
      await fireEvent(trigger, new MouseEvent('mouseleave'))
    } else {
      await act(async () => trigger.blur())
    }
  }

  async function switchTrigger(
    interaction: OpenInteraction,
    user: any,
    from: HTMLElement,
    to: HTMLElement,
  ) {
    if (interaction === 'hover') {
      await fireEvent(from, new MouseEvent('mouseleave'))
      await fireEvent(to, new MouseEvent('mouseenter'))
      await fireEvent(to, new MouseEvent('mousemove', { bubbles: true }))
    } else {
      await openWith(interaction, user, to)
    }
  }

  async function waitForPopupOpen() {
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toBeVisible()
    })
  }

  async function waitForPopupClosed() {
    await waitFor(() => {
      expect(screen.queryByTestId('popup')).toBe(null)
    })
  }

  async function waitForContent(text: string) {
    await waitFor(() => {
      expect(screen.getByTestId('content').textContent).toBe(text)
    })
  }

  /**
   * Asserts that only the trigger with the given number is marked as the popup's active trigger
   * (or that none is, when `activeNumber` is `null`).
   */
  function expectActiveTrigger(activeNumber: number | null, triggerCount = 2) {
    const popupId = activeNumber === null ? null : screen.getByTestId('popup').id

    for (let number = 1; number <= triggerCount; number += 1) {
      const trigger = getTrigger(number)
      const active = number === activeNumber

      if (active) {
        expect(trigger).toHaveAttribute('data-popup-open')
      } else {
        expect(trigger).not.toHaveAttribute('data-popup-open')
      }

      if (ariaExpanded) {
        expect(trigger).toHaveAttribute('aria-expanded', String(active))
        if (active) {
          expect(popupId).not.toBe('')
          expect(trigger).toHaveAttribute('aria-controls', popupId as string)
        } else if (popupId !== null) {
          expect(trigger).not.toHaveAttribute('aria-controls')
        }
      }
    }
  }

  function countWarnings(consoleWarn: { mock: { calls: unknown[][] } }, text: string) {
    return consoleWarn.mock.calls.filter(
      ([message]) => typeof message === 'string' && message.includes(text),
    ).length
  }

  async function expectPositionerAlignedWith(trigger: HTMLElement) {
    if (!Positioner) {
      return
    }

    await waitFor(() => {
      expect(
        Math.abs(
          screen.getByTestId('positioner').getBoundingClientRect().left -
            trigger.getBoundingClientRect().left,
        ),
      ).toBeLessThanOrEqual(1)
    })
  }

  const renderFixture = (initialProps: FixtureProps) =>
    render<FixtureProps>((props) => Fixture(props), initialProps)

  describe('detached triggers conformance', () => {
    describe.each([{ mode: 'contained' as const }, { mode: 'detached' as const }])(
      '$mode triggers',
      ({ mode }) => {
        // In `contained` mode the handle is never passed to the parts.
        const getHandle = () => (mode === 'detached' ? createHandle() : undefined)

        describe.skipIf(isJSDOM)('multiple triggers', () => {
          it.each(openInteractions.map((interaction) => ({ interaction })))(
            'opens with any trigger on $interaction and marks only that trigger as active',
            async ({ interaction }) => {
              const { user } = await renderFixture({
                mode,
                handle: getHandle(),
                triggerCount: 3,
              })

              expect(screen.queryByTestId('popup')).toBe(null)
              expectActiveTrigger(null, 3)

              for (const number of [1, 2, 3]) {
                const trigger = getTrigger(number)

                await openWith(interaction, user, trigger)
                await waitForPopupOpen()
                expectActiveTrigger(number, 3)

                await closeWith(interaction, user, trigger)
                await waitForPopupClosed()
                expectActiveTrigger(null, 3)
              }
            },
          )

          it('sets the payload of the active trigger and renders content based on it', async () => {
            const { user } = await renderFixture({ mode, handle: getHandle() })

            await openWith(primaryInteraction, user, getTrigger(1))
            await waitForContent('1')
            expect(screen.getByTestId('root-payload').textContent).toBe('1')

            await switchTrigger(primaryInteraction, user, getTrigger(1), getTrigger(2))
            await waitForContent('2')
            expect(screen.getByTestId('root-payload').textContent).toBe('2')
            expectActiveTrigger(2)
          })

          it('reports the trigger the popup was opened from for an Escape close', async () => {
            const onOpenChange = vi.fn()
            const { user } = await renderFixture({
              mode,
              handle: getHandle(),
              rootProps: { onOpenChange },
            })

            await openWith(primaryInteraction, user, getTrigger(2))
            await waitForPopupOpen()
            expectActiveTrigger(2)
            await user.keyboard('[Escape]')
            await waitForPopupClosed()

            expect(onOpenChange).toHaveBeenLastCalledWith(
              false,
              expect.objectContaining({ reason: REASONS.escapeKey, trigger: getTrigger(2) }),
            )
          })

          it('reports no trigger for a close once the trigger the popup was opened from has unmounted', async () => {
            const onOpenChange = vi.fn()
            const handle = getHandle()
            const { user, setProps } = await renderFixture({
              mode,
              handle,
              rootProps: { onOpenChange },
            })

            await openWith(primaryInteraction, user, getTrigger(2))
            await waitForPopupOpen()
            await setProps({ triggerCount: 1 })
            // Some popups close as their active trigger unmounts; the others close on Escape.
            await user.keyboard('[Escape]')
            await waitForPopupClosed()

            expect(onOpenChange).toHaveBeenLastCalledWith(
              false,
              expect.objectContaining({ trigger: undefined }),
            )
          })

          it('reuses the popup DOM nodes when switching triggers', async () => {
            const { user } = await renderFixture({ mode, handle: getHandle() })

            await openWith(switchInteraction, user, getTrigger(1))
            await waitForContent('1')
            const popupElement = screen.getByTestId('popup')
            const positionerElement = screen.queryByTestId('positioner')

            await switchTrigger(switchInteraction, user, getTrigger(1), getTrigger(2))
            await waitForContent('2')
            expect(screen.getByTestId('popup')).toBe(popupElement)
            expect(screen.queryByTestId('positioner')).toBe(positionerElement)
          })

          it('marks the trigger matching a controlled `triggerId` as active', async () => {
            await renderFixture({
              mode,
              handle: getHandle(),
              rootProps: { open: true, triggerId: 'trigger-2' },
            })

            await waitForPopupOpen()
            expect(screen.getByTestId('content').textContent).toBe('2')
            expectActiveTrigger(2)
          })

          it('opens initially with the payload of a non-first `defaultTriggerId`', async () => {
            await renderFixture({
              mode,
              handle: getHandle(),
              triggerCount: 3,
              rootProps: { defaultOpen: true, defaultTriggerId: 'trigger-2' },
            })

            await waitForContent('2')
            expectActiveTrigger(2, 3)
          })

          it('allows controlling the open state and active trigger programmatically', async () => {
            const handle = getHandle()

            const Controlled = defineComponent({
              setup() {
                const open = ref(false)
                const triggerId = ref<string | null>(null)

                return () =>
                  h('div', { style: { margin: '50px' } }, [
                    ...Fixture({
                      mode,
                      handle,
                      rootProps: {
                        open: open.value,
                        triggerId: triggerId.value,
                        onOpenChange: (
                          nextOpen: boolean,
                          details: { trigger: Element | undefined },
                        ) => {
                          triggerId.value = details.trigger?.id ?? null
                          open.value = nextOpen
                        },
                      },
                      positionerProps: { side: 'bottom', align: 'start' },
                    }),
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => {
                          open.value = true
                          triggerId.value = 'trigger-1'
                        },
                      },
                      'Open Trigger 1',
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => {
                          open.value = true
                          triggerId.value = 'trigger-2'
                        },
                      },
                      'Open Trigger 2',
                    ),
                    h(
                      'button',
                      { type: 'button', onClick: () => (open.value = false) },
                      'Close externally',
                    ),
                  ])
              },
            })

            const { user } = await render(() => h(Controlled))

            // Queried up front: a modal popup hides the rest of the page from the accessibility tree.
            const openTrigger1 = screen.getByRole('button', { name: 'Open Trigger 1' })
            const openTrigger2 = screen.getByRole('button', { name: 'Open Trigger 2' })
            const closeExternally = screen.getByRole('button', { name: 'Close externally' })

            await user.click(openTrigger1)
            await waitForContent('1')
            expectActiveTrigger(1)
            await expectPositionerAlignedWith(getTrigger(1))

            await user.click(openTrigger2)
            await waitForContent('2')
            expectActiveTrigger(2)
            await expectPositionerAlignedWith(getTrigger(2))

            if (Close) {
              await user.click(screen.getByText('Close popup'))
              await waitForPopupClosed()
              // Focus returns to the element that opened the popup.
              await waitFor(() => {
                expect(openTrigger2).toHaveFocus()
              })
            } else {
              await user.click(closeExternally)
              await waitForPopupClosed()
            }
            expectActiveTrigger(null)
          })

          it('keeps the trigger a controlled `triggerId` moved the popup to while it closes', async () => {
            const handle = getHandle()
            let moveToTrigger2 = () => {}

            const Controlled = defineComponent({
              setup() {
                const open = ref(false)
                const triggerId = ref<string | null>(null)
                moveToTrigger2 = () => {
                  triggerId.value = 'trigger-2'
                }

                return () =>
                  h(
                    'div',
                    { style: { margin: '50px' } },
                    Fixture({
                      mode,
                      handle,
                      rootProps: {
                        open: open.value,
                        triggerId: triggerId.value,
                        onOpenChange: (
                          nextOpen: boolean,
                          details: { preventUnmountOnClose: () => void },
                        ) => {
                          if (!nextOpen) {
                            // Keeps the closed popup mounted, so its content and position can be checked.
                            details.preventUnmountOnClose()
                            triggerId.value = null
                          }
                          open.value = nextOpen
                        },
                      },
                      positionerProps: { side: 'bottom', align: 'start' },
                    }),
                  )
              },
            })

            const { user } = await render(() => h(Controlled))

            await openWith(primaryInteraction, user, getTrigger(1))
            await waitForContent('1')
            await act(async () => {
              moveToTrigger2()
            })
            await waitForContent('2')
            expectActiveTrigger(2)

            await user.keyboard('[Escape]')
            await waitFor(() => {
              expect(getTrigger(2)).not.toHaveAttribute('data-popup-open')
            })
            await flushMicrotasks()

            expect(screen.getByTestId('content').textContent).toBe('2')
            await expectPositionerAlignedWith(getTrigger(2))
          })

          if (Viewport) {
            it('does not leave an inline scale style on the popup after switching triggers', async () => {
              ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

              try {
                const onOpenChange = vi.fn()
                const { user } = await renderFixture({
                  mode,
                  handle: getHandle(),
                  rootProps: { onOpenChange },
                  withViewport: true,
                })

                await openWith(switchInteraction, user, getTrigger(1))
                await waitForContent('1')

                await switchTrigger(switchInteraction, user, getTrigger(1), getTrigger(2))
                await waitForContent('2')

                // The trigger changed while the popup stayed open, rather than closing and reopening.
                expect(onOpenChange).toHaveBeenCalled()
                expect(onOpenChange.mock.calls.map(([open]) => open)).not.toContain(false)
                // An inline scale would override CSS transitions on the popup.
                expect(screen.getByTestId('popup').style.scale).toBe('')
              } finally {
                ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
              }
            })
          }
        })
      },
    )

    describe('detached triggers', () => {
      describe('imperative actions on the handle', () => {
        it('opens by trigger id with its payload and closes', async () => {
          const handle = createHandle()
          await renderFixture({ mode: 'detached', handle })

          expect(screen.queryByTestId('popup')).toBe(null)
          expect(handle.isOpen).toBe(false)

          await act(async () => handle.open('trigger-2'))
          await waitForContent('2')
          expect(handle.isOpen).toBe(true)
          expectActiveTrigger(2)

          await act(async () => handle.close())
          await waitForPopupClosed()
          expect(handle.isOpen).toBe(false)
          expectActiveTrigger(null)
        })

        if (throwOnMissingTrigger) {
          it('throws when opened with an unregistered trigger id', async () => {
            const handle = createHandle()
            await renderFixture({ mode: 'detached', handle })

            expect(() => handle.open('missing')).toThrow(
              'was called with the trigger id "missing", but no matching trigger is registered',
            )
            expect(handle.isOpen).toBe(false)
          })
        } else {
          it('opens unassociated with a warning when opened with an unregistered trigger id', async () => {
            const handle = createHandle()
            await renderFixture({ mode: 'detached', handle })

            const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
            try {
              await act(async () => handle.open('missing'))
              expect(countWarnings(consoleWarn, 'No trigger found with id "missing"')).toBe(1)
            } finally {
              consoleWarn.mockRestore()
            }

            await waitForPopupOpen()
            expect(handle.isOpen).toBe(true)
            expectActiveTrigger(null)
          })
        }
      })

      describe('root ownership', () => {
        it('ignores imperative calls while no root is attached and follows the root across remounts', async () => {
          const handle = createHandle()
          const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})

          try {
            handle.open('trigger-1')
            handle.close()
            expect(handle.isOpen).toBe(false)
            expect(countWarnings(consoleWarn, 'no root using this handle is mounted')).toBe(2)

            const { setProps } = await renderFixture({
              mode: 'detached',
              handle,
              rootMounted: true,
            })
            expect(screen.queryByTestId('popup')).toBe(null)
            expect(screen.getByTestId('root-payload').textContent).toBe('No payload')

            await act(async () => handle.open('trigger-1'))
            await waitForContent('1')
            expect(handle.isOpen).toBe(true)

            // Unmounting the root while open detaches it from the handle.
            await setProps({ rootMounted: false })
            expect(handle.isOpen).toBe(false)
            expect(screen.queryByTestId('popup')).toBe(null)

            consoleWarn.mockClear()
            handle.open('trigger-1')
            handle.close()
            expect(handle.isOpen).toBe(false)
            expect(countWarnings(consoleWarn, 'no root using this handle is mounted')).toBe(2)

            // A remounted root starts closed, without the previous payload, and is controllable.
            await setProps({ rootMounted: true })
            expect(screen.queryByTestId('popup')).toBe(null)
            expect(screen.getByTestId('root-payload').textContent).toBe('No payload')

            await act(async () => handle.open('trigger-2'))
            await waitForContent('2')
            expect(handle.isOpen).toBe(true)
          } finally {
            consoleWarn.mockRestore()
          }
        })

        it.skipIf(!openInteractions.includes('hover'))(
          'drops a hover open pending when the root mounts and opens on the next hover',
          async () => {
            const delay = 50
            const { setProps } = await renderFixture({
              mode: 'detached',
              handle: createHandle(),
              rootMounted: false,
              triggerProps: { delay },
            })
            const trigger = getTrigger(1)

            await fireEvent(trigger, new MouseEvent('mouseenter'))
            await fireEvent(trigger, new MouseEvent('mousemove', { bubbles: true }))
            await setProps({ rootMounted: true })

            await act(async () => {
              await new Promise((resolve) => {
                setTimeout(resolve, delay * 2)
              })
            })
            expect(screen.queryByTestId('popup')).toBe(null)

            await fireEvent(trigger, new MouseEvent('mouseleave'))
            await fireEvent(trigger, new MouseEvent('mouseenter'))
            await fireEvent(trigger, new MouseEvent('mousemove', { bubbles: true }))
            await waitForContent('1')
            expectActiveTrigger(1)
          },
        )

        it('registers a detached trigger declared after the root', async () => {
          const { user } = await renderFixture({
            mode: 'detached',
            handle: createHandle(),
            rootFirst: true,
          })

          await openWith(primaryInteraction, user, getTrigger(2))
          await waitForContent('2')
          expectActiveTrigger(2)
        })

        it('resolves a trigger still registered to the previous root during a transient overlap', async () => {
          const handle = createHandle()
          const openErrors: unknown[] = []
          const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})

          const OpenOnMount = defineComponent({
            setup() {
              onMounted(() => {
                try {
                  handle.open('trigger-2')
                } catch (error) {
                  openErrors.push(error)
                }
              })
              return () => null
            },
          })

          function renderRoot(key: string) {
            return h(Root, { key, handle }, () =>
              h(Portal, null, () =>
                Positioner
                  ? h(Positioner, null, () => h(Popup, null, () => key))
                  : h(Popup, null, () => key),
              ),
            )
          }

          function App(props: { phase: 'outgoing' | 'overlap' | 'incoming' }) {
            const { phase } = props
            return [
              ...[1, 2].map((number) =>
                h(
                  Trigger,
                  {
                    key: `trigger-${number}`,
                    ...triggerProps,
                    handle,
                    id: `trigger-${number}`,
                    'data-testid': `trigger-${number}`,
                  },
                  () => `Trigger ${number}`,
                ),
              ),
              ...(phase === 'outgoing' || phase === 'overlap' ? [renderRoot('outgoing')] : []),
              ...(phase === 'overlap' || phase === 'incoming'
                ? [h(Fragment, { key: 'incoming-group' }, [renderRoot('incoming'), h(OpenOnMount)])]
                : []),
            ]
          }

          try {
            // The detached trigger settles into the outgoing root's store (it is no longer in the
            // fallback map). The incoming root then attaches while the outgoing one is still
            // mounted, and a mounted hook in that same commit opens by trigger id, before the
            // trigger has migrated to the incoming root's store.
            const { setProps } = await render(App, { phase: 'outgoing' as const })
            await setProps({ phase: 'overlap' })

            expect(openErrors).toEqual([])
            expect(countWarnings(consoleWarn, 'No trigger found')).toBe(0)
            expect(handle.isOpen).toBe(true)
            expect(getTrigger(2)).toHaveAttribute('data-popup-open')
            expect(getTrigger(1)).not.toHaveAttribute('data-popup-open')

            // Completing the handoff (the outgoing root unmounts) keeps the popup open and
            // associated.
            await setProps({ phase: 'incoming' })
            expect(handle.isOpen).toBe(true)
            expect(getTrigger(2)).toHaveAttribute('data-popup-open')
            expect(getTrigger(1)).not.toHaveAttribute('data-popup-open')
          } finally {
            consoleWarn.mockRestore()
          }
        })
      })

      describe.skipIf(isJSDOM)('reparenting', () => {
        async function expectOpensAndCloses(user: any) {
          await openWith(primaryInteraction, user, getTrigger(1))
          await waitForPopupOpen()
          expectActiveTrigger(1, 1)
          await closeWith(primaryInteraction, user, getTrigger(1))
          await waitForPopupClosed()
        }

        it.each([
          { name: 'when wrappers are removed', nestings: [3, 2, 1, 0], recreateHandle: false },
          { name: 'when wrappers are added', nestings: [0, 1, 2, 3], recreateHandle: false },
          {
            name: 'during Fast Refresh-like handle recreation',
            nestings: [1, 1, 1],
            recreateHandle: true,
          },
          {
            name: 'when reparented during Fast Refresh-like handle recreation',
            nestings: [3, 2, 1, 0],
            recreateHandle: true,
          },
        ])('keeps a detached trigger working $name', async ({ nestings, recreateHandle }) => {
          const [initialNesting, ...nextNestings] = nestings
          const { user, setProps } = await renderFixture({
            mode: 'detached',
            handle: createHandle(),
            triggerCount: 1,
            nesting: initialNesting,
          })

          await expectOpensAndCloses(user)

          for (const nesting of nextNestings) {
            await setProps(recreateHandle ? { nesting, handle: createHandle() } : { nesting })
            await expectOpensAndCloses(user)
          }
        })
      })
    })
  })
}

type OpenInteraction = 'click' | 'hover' | 'focus'

export interface DetachedTriggersTestHandle {
  open(triggerId: string): void
  close(): void
  readonly isOpen: boolean
}

export interface DetachedTriggersTestConfig {
  /**
   * Creates a new handle for the tested component. Handles are `markRaw`ed because they travel
   * through reactive test props.
   */
  createHandle: () => DetachedTriggersTestHandle
  Root: Component
  Trigger: Component
  Portal: Component
  /** Omit for popups that are not anchored to their trigger. */
  Positioner?: Component
  Popup: Component
  /** Enables the inline scale check after switching triggers. */
  Viewport?: Component
  /**
   * When provided, click-opened popups are closed with it, and the programmatic test checks that
   * focus returns to the element that opened the popup.
   */
  Close?: Component
  /** Props applied to every trigger, e.g. `{ delay: 0 }`. */
  triggerProps?: Record<string, unknown>
  /** Interactions that open the popup from a trigger. The first one is the primary interaction. */
  openInteractions: readonly [OpenInteraction, ...OpenInteraction[]]
  /** Whether triggers expose `aria-expanded` and `aria-controls`. */
  ariaExpanded: boolean
  /**
   * Whether `handle.open()` throws for an unregistered trigger id (anchored popups) instead of
   * opening unassociated with a warning (Dialog).
   */
  throwOnMissingTrigger: boolean
}

interface FixtureProps {
  mode: 'contained' | 'detached'
  handle?: DetachedTriggersTestHandle | undefined
  triggerCount?: number
  rootProps?: Record<string, unknown>
  rootMounted?: boolean
  /** Renders the detached triggers after the Root. */
  rootFirst?: boolean
  /** Number of wrapper elements around the triggers. */
  nesting?: number
  positionerProps?: Record<string, unknown>
  withViewport?: boolean
  /** Props applied to every trigger, over the config's `triggerProps`. */
  triggerProps?: Record<string, unknown>
}
