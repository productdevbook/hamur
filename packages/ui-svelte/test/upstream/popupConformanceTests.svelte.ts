import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEvent, isInaccessible } from '@testing-library/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import { REASONS } from '@hamur/ui-core'
import {
  act,
  fireEvent,
  flush,
  h,
  isJSDOM,
  randomStringValue,
  render,
  screen,
  type VNode,
  waitFor,
} from './helpers'

/**
 * Svelte port of tests/ui-upstream/react/test/popupConformanceTests.tsx.
 *
 * The `alwaysMounted` and `combobox` options are ported but not used by any Svelte component yet.
 */

async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
  }
  await flush()
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Mirrors `enterWithMouse` of tests/ui-upstream/react/test/pointer.ts. */
async function enterWithMouse(element: HTMLElement, init?: MouseEventInit) {
  await fireEvent(element, createEvent.pointerEnter(element, { pointerType: 'mouse', ...init }))
  await fireEvent(element, createEvent.mouseEnter(element, init))
  await fireEvent(element, createEvent.mouseMove(element, init))
}

export interface OpenChangeEventDetails {
  reason: string
  cancel: () => void
  preventUnmountOnClose: () => void
}

interface RootProps {
  actionsRef?: { current: { close: () => void; unmount: () => void } | null }
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean, eventDetails: OpenChangeEventDetails) => void
  onOpenChangeComplete?: (open: boolean) => void
}

interface TestedComponentProps {
  root?: RootProps
  popup?: { class?: string; id?: string; 'data-testid'?: string; [key: string]: unknown }
  trigger?: { 'data-testid'?: string; delay?: number }
  portal?: { keepMounted?: boolean }
}

export interface PopupTestConfig {
  createComponent: (props: TestedComponentProps) => VNode
  triggerMouseAction: 'click' | 'hover'
  expectedPopupRole?: string
  expectedAriaHasPopupValue?: string
  alwaysMounted?: 'only-after-open'
  combobox?: boolean
  exitAnimation?: boolean
  openReason?: string
}

function getTrigger() {
  return screen.getByTestId('trigger')
}

function getPopup() {
  return screen.queryByTestId('popup')
}

export function popupConformanceTests(config: PopupTestConfig) {
  const {
    createComponent,
    triggerMouseAction,
    expectedPopupRole,
    expectedAriaHasPopupValue = expectedPopupRole,
    alwaysMounted,
    combobox = false,
    exitAnimation = true,
    openReason = triggerMouseAction === 'click' ? REASONS.triggerPress : REASONS.triggerHover,
  } = config

  const prepareComponent = (props: TestedComponentProps) =>
    createComponent({
      ...props,
      trigger: {
        'data-testid': 'trigger',
        // Hover-opened popups open right away, so the tests don't depend on timers.
        ...(triggerMouseAction === 'hover' ? { delay: 0 } : {}),
        ...props.trigger,
      },
      popup: { 'data-testid': 'popup', ...props.popup },
    })

  // `render(<X />)` / `rerender(<Y />)`: the tree is swapped through a reactive prop.
  const renderTree = (tree: () => VNode) =>
    render<{ tree: () => VNode }>((p) => p.tree(), { tree }).then((result) => ({
      ...result,
      rerender: (next: () => VNode) => result.setProps({ tree: next }),
    }))
  const renderPrepared = (props: TestedComponentProps) => renderTree(() => prepareComponent(props))

  const openWithTrigger = async (user: { click: (el: Element) => Promise<void> }) => {
    if (triggerMouseAction === 'click') {
      await user.click(getTrigger())
    } else {
      await enterWithMouse(getTrigger())
      await flushMicrotasks()
    }
  }

  // Popups that stay mounted after opening are hidden instead of removed when they close.
  const expectPopupClosed = () => {
    if (alwaysMounted) {
      expect(isInaccessible(getPopup()!)).toBe(true)
    } else {
      expect(getPopup()).toBe(null)
    }
  }

  describe('Popup conformance', () => {
    describe('IME dismissal', () => {
      it('dismisses after a composition is dropped without compositionend', async () => {
        const handleOpenChange = vi.fn()
        const { user } = await renderPrepared({
          root: { defaultOpen: true, onOpenChange: handleOpenChange },
        })
        const popup = getPopup()!
        expect(popup).toBeVisible()

        await fireEvent(popup, createEvent.compositionStart(popup))
        await user.keyboard('[Escape]')

        await waitFor(expectPopupClosed)
        expect(handleOpenChange).toHaveBeenCalledWith(
          false,
          expect.objectContaining({ reason: REASONS.escapeKey }),
        )
      })

      it.each([
        { name: 'isComposing', isComposing: true, keyCode: 27 },
        { name: 'keyCode 229', isComposing: false, keyCode: 229 },
      ])('preserves the popup for an IME Escape identified by $name', async (event) => {
        const handleOpenChange = vi.fn()
        await renderPrepared({ root: { defaultOpen: true, onOpenChange: handleOpenChange } })
        const popup = getPopup()!
        expect(popup).toBeVisible()

        const target = activeElement(ownerDocument(popup))!
        await fireEvent(
          target,
          createEvent.keyDown(target, {
            key: 'Escape',
            isComposing: event.isComposing,
            keyCode: event.keyCode,
          }),
        )
        await flushMicrotasks()

        expect(popup).toBeVisible()
        expect(handleOpenChange).not.toHaveBeenCalled()
      })
    })

    describe('controlled mode', () => {
      it('opens the popup with the `open` prop', async () => {
        const { rerender } = await renderPrepared({ root: { open: false } })
        expect(getPopup()).toBe(null)

        await rerender(() => prepareComponent({ root: { open: true } }))
        expect(getPopup()).not.toBe(null)
      })

      it('reports every close request while `open={true}` keeps the popup open', async () => {
        const handleOpenChange = vi.fn()
        const { user } = await renderPrepared({
          root: { open: true, onOpenChange: handleOpenChange },
        })

        await user.keyboard('[Escape]')
        await flushMicrotasks()
        expect(getPopup()).toBeVisible()
        await user.keyboard('[Escape]')

        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenCalledTimes(2)
        })
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          2,
          false,
          expect.objectContaining({ reason: REASONS.escapeKey }),
        )
      })
    })

    describe('prop: defaultOpen', () => {
      it('opens initially and remains uncontrolled', async () => {
        const { user } = await renderPrepared({ root: { defaultOpen: true } })
        expect(getPopup()).toBeVisible()

        await user.keyboard('[Escape]')
        await waitFor(expectPopupClosed)
      })

      it('is ignored when `open={false}` is passed', async () => {
        await renderPrepared({ root: { defaultOpen: true, open: false } })
        expect(getPopup()).toBe(null)
      })

      it('is ignored when `open={true}` is passed, so Escape cannot close', async () => {
        const { user } = await renderPrepared({ root: { defaultOpen: true, open: true } })
        expect(getPopup()).toBeVisible()

        await user.keyboard('[Escape]')
        await flushMicrotasks()
        expect(getPopup()).toBeVisible()
      })
    })

    describe('prop: onOpenChange', () => {
      it('is called with the new open state and the change details', async () => {
        const handleOpenChange = vi.fn()
        const { user } = await renderPrepared({ root: { onOpenChange: handleOpenChange } })
        expect(handleOpenChange).not.toHaveBeenCalled()

        await openWithTrigger(user)
        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenCalledTimes(1)
        })
        await waitFor(() => {
          expect(getPopup()).toBeVisible()
        })
        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          1,
          true,
          expect.objectContaining({ reason: openReason, trigger: getTrigger() }),
        )

        await user.keyboard('[Escape]')
        await waitFor(expectPopupClosed)
        expect(handleOpenChange).toHaveBeenCalledTimes(2)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          2,
          false,
          expect.objectContaining({ reason: REASONS.escapeKey, trigger: getTrigger() }),
        )
      })

      it('keeps the popup closed when the open change is canceled', async () => {
        const handleOpenChange = vi.fn(
          (nextOpen: boolean, eventDetails: OpenChangeEventDetails) => {
            if (nextOpen) {
              eventDetails.cancel()
            }
          },
        )
        const { user } = await renderPrepared({ root: { onOpenChange: handleOpenChange } })

        await openWithTrigger(user)
        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenCalledTimes(1)
        })
        await flushMicrotasks()

        // The open request was made, so a missing popup proves `cancel()` prevented it.
        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          1,
          true,
          expect.objectContaining({ reason: openReason }),
        )
        expectPopupClosed()
        expect(getTrigger()).not.toHaveAttribute('data-popup-open')
      })

      it('is not called when the `close` action is called while closed', async () => {
        const handleOpenChange = vi.fn()
        const actionsRef = { current: null as { close: () => void; unmount: () => void } | null }
        await renderPrepared({ root: { actionsRef, onOpenChange: handleOpenChange } })

        await act(async () => {
          actionsRef.current!.close()
        })

        expect(handleOpenChange).not.toHaveBeenCalled()
        expect(getTrigger()).not.toHaveAttribute('data-popup-open')
      })

      it('is not called when the `close` action is called after the `open` prop opened and closed the popup', async () => {
        const handleOpenChange = vi.fn()
        const actionsRef = { current: null as { close: () => void; unmount: () => void } | null }
        const renderRoot = (open: boolean) => () =>
          prepareComponent({ root: { actionsRef, onOpenChange: handleOpenChange, open } })
        const { user, rerender } = await renderTree(renderRoot(false))

        // The parent ignores this open, so it stays recorded as a pending request until the prop
        // opens and closes the popup.
        await openWithTrigger(user)
        await waitFor(() => {
          expect(handleOpenChange).toHaveBeenCalledWith(true, expect.anything())
        })
        await rerender(renderRoot(true))
        await rerender(renderRoot(false))
        await waitFor(expectPopupClosed)
        handleOpenChange.mockClear()

        await act(async () => {
          actionsRef.current!.close()
        })

        expect(handleOpenChange).not.toHaveBeenCalled()
        expect(getTrigger()).not.toHaveAttribute('data-popup-open')
      })

      it('is called when the `close` action is called while open', async () => {
        const handleOpenChange = vi.fn()
        const actionsRef = { current: null as { close: () => void; unmount: () => void } | null }
        await renderPrepared({
          root: { actionsRef, defaultOpen: true, onOpenChange: handleOpenChange },
        })
        expect(getPopup()).toBeVisible()

        await act(async () => {
          actionsRef.current!.close()
        })

        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange).toHaveBeenNthCalledWith(
          1,
          false,
          expect.objectContaining({ reason: REASONS.imperativeAction }),
        )
        await waitFor(expectPopupClosed)
      })

      if (triggerMouseAction === 'hover') {
        it('cancels a pending hover open when the `close` action is called', async () => {
          const handleOpenChange = vi.fn()
          const actionsRef = { current: null as { close: () => void; unmount: () => void } | null }
          await renderPrepared({
            root: { actionsRef, onOpenChange: handleOpenChange },
            trigger: { delay: 100 },
          })

          await enterWithMouse(getTrigger())
          await act(async () => {
            actionsRef.current!.close()
            await wait(200)
          })

          expect(handleOpenChange).not.toHaveBeenCalled()
          expect(getPopup()).toBe(null)
        })

        it('cancels a pending hover open when the `close` action is called while the popup is still mounted', async () => {
          const handleOpenChange = vi.fn(
            (nextOpen: boolean, eventDetails: OpenChangeEventDetails) => {
              if (!nextOpen) {
                eventDetails.preventUnmountOnClose()
              }
            },
          )
          const actionsRef = { current: null as { close: () => void; unmount: () => void } | null }
          const { user } = await renderPrepared({
            root: { actionsRef, defaultOpen: true, onOpenChange: handleOpenChange },
            trigger: { delay: 100 },
          })

          await user.keyboard('[Escape]')
          await flushMicrotasks()
          expect(getPopup()).not.toBe(null)
          expect(getPopup()).not.toHaveAttribute('data-open')
          handleOpenChange.mockClear()

          await enterWithMouse(getTrigger())
          await act(async () => {
            actionsRef.current!.close()
            await wait(200)
          })

          expect(handleOpenChange).not.toHaveBeenCalled()
          expect(getPopup()).not.toHaveAttribute('data-open')
        })

        it('reopens a popup that is still mounted once the hover delay ends without a `close` action', async () => {
          const handleOpenChange = vi.fn(
            (nextOpen: boolean, eventDetails: OpenChangeEventDetails) => {
              if (!nextOpen) {
                eventDetails.preventUnmountOnClose()
              }
            },
          )
          const { user } = await renderPrepared({
            root: { defaultOpen: true, onOpenChange: handleOpenChange },
            trigger: { delay: 100 },
          })

          await user.keyboard('[Escape]')
          await flushMicrotasks()
          expect(getPopup()).not.toBe(null)
          expect(getPopup()).not.toHaveAttribute('data-open')
          handleOpenChange.mockClear()

          await enterWithMouse(getTrigger())
          await act(async () => {
            await wait(200)
          })

          expect(handleOpenChange).toHaveBeenCalledWith(true, expect.anything())
          expect(getPopup()).toHaveAttribute('data-open')
        })

        it('is not called when the pointer leaves the trigger before the hover delay ends', async () => {
          const handleOpenChange = vi.fn()
          await renderPrepared({
            root: { onOpenChange: handleOpenChange },
            trigger: { delay: 100 },
          })
          const trigger = getTrigger()

          await enterWithMouse(trigger)
          await fireEvent(trigger, createEvent.mouseLeave(trigger))
          await act(async () => {
            await wait(200)
          })

          expect(handleOpenChange).not.toHaveBeenCalled()
          expect(getPopup()).toBe(null)
        })

        it('opens once the hover delay ends without a `close` action', async () => {
          const handleOpenChange = vi.fn()
          await renderPrepared({
            root: { onOpenChange: handleOpenChange },
            trigger: { delay: 100 },
          })

          await enterWithMouse(getTrigger())
          await act(async () => {
            await wait(200)
          })

          expect(handleOpenChange).toHaveBeenCalledWith(true, expect.anything())
          expect(getPopup()).not.toBe(null)
        })
      }

      it('closes normally after a canceled close that asked to keep the popup mounted', async () => {
        let closeCount = 0
        const handleOpenChange = vi.fn(
          (nextOpen: boolean, eventDetails: OpenChangeEventDetails) => {
            if (!nextOpen) {
              closeCount += 1
              if (closeCount === 1) {
                eventDetails.preventUnmountOnClose()
                eventDetails.cancel()
              }
            }
          },
        )
        const handleOpenChangeComplete = vi.fn()
        const { user } = await renderPrepared({
          root: {
            defaultOpen: true,
            onOpenChange: handleOpenChange,
            onOpenChangeComplete: handleOpenChangeComplete,
          },
        })

        await user.keyboard('[Escape]')
        await flushMicrotasks()
        expect(getPopup()).toBeVisible()

        await user.keyboard('[Escape]')
        await waitFor(() => {
          expect(closeCount).toBe(2)
        })
        await waitFor(expectPopupClosed)
        // A popup kept mounted doesn't finish closing until the `unmount` action is called.
        await waitFor(() => {
          expect(handleOpenChangeComplete).toHaveBeenCalledWith(false)
        })
      })

      it.each([
        { name: 'one close', closes: 1, synchronous: false },
        { name: 'a second close during the wait', closes: 2, synchronous: false },
        {
          name: 'a synchronous request and a second close during the wait',
          closes: 2,
          synchronous: true,
        },
      ])(
        'keeps a controlled popup from finishing its close when it prevents unmounting after an await, with $name',
        async ({ closes, synchronous }) => {
          const onOpenChangeComplete = vi.fn()
          const handleClose = vi.fn()
          let open = true
          let busy = false

          const { user, setProps } = await render<{ open: boolean }>(
            (p) =>
              prepareComponent({
                root: {
                  open: p.open,
                  onOpenChangeComplete,
                  onOpenChange: async (nextOpen, eventDetails) => {
                    if (nextOpen) {
                      open = true
                      void setProps({ open })
                      return
                    }
                    handleClose()
                    // A close that arrives while the first one waits is ignored.
                    if (busy) {
                      return
                    }
                    busy = true
                    if (synchronous) {
                      eventDetails.preventUnmountOnClose()
                    }
                    await wait(50)
                    if (!synchronous) {
                      eventDetails.preventUnmountOnClose()
                    }
                    open = false
                    void setProps({ open })
                  },
                },
              }),
            { open: true },
          )
          expect(getPopup()).toBeVisible()

          await user.keyboard('[Escape]')
          if (closes === 2) {
            await user.keyboard('[Escape]')
          }
          expect(handleClose).toHaveBeenCalledTimes(closes)
          await waitFor(() => {
            expect(getTrigger()).not.toHaveAttribute('data-popup-open')
          })
          await act(async () => {
            await wait(100)
          })

          expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
          expect(getPopup()).not.toBe(null)
        },
      )
    })

    if (expectedPopupRole || triggerMouseAction === 'click') {
      describe('ARIA attributes', () => {
        if (expectedPopupRole) {
          it(`has the ${expectedPopupRole} role on the popup`, async () => {
            await renderPrepared({ root: { open: true } })
            expect(getPopup()).toHaveAttribute('role', expectedPopupRole)
          })
        }

        if (triggerMouseAction === 'click') {
          it('has the `aria-controls` attribute on the trigger', async () => {
            await renderPrepared({ root: { open: true } })
            const trigger = getTrigger()
            const popup = getPopup()
            expect(trigger).toHaveAttribute('aria-controls', popup?.id)
          })

          it('opens on trigger click and sets `aria-expanded` on the trigger', async () => {
            const { user } = await renderPrepared({})
            const trigger = getTrigger()
            expect(getPopup()).toBe(null)
            expect(trigger).toHaveAttribute('aria-expanded', 'false')
            await user.click(trigger)
            // A combobox popup is the listbox itself; other popups mark the open state.
            const [openAttribute, openValue] = combobox ? ['role', 'listbox'] : ['data-open', '']
            await waitFor(() => {
              expect(getPopup()).toHaveAttribute(openAttribute, openValue)
            })
            expect(trigger).toHaveAttribute('aria-expanded', 'true')
          })

          if (expectedAriaHasPopupValue) {
            it('has the `aria-haspopup` attribute on the trigger', async () => {
              const { rerender } = await renderPrepared({ root: { open: false } })
              expect(getTrigger()).toHaveAttribute('aria-haspopup', expectedAriaHasPopupValue)

              await rerender(() => prepareComponent({ root: { open: true } }))
              expect(getTrigger()).toHaveAttribute('aria-haspopup', expectedAriaHasPopupValue)
            })
          }

          it('allows a custom `id` prop', async () => {
            await renderPrepared({ root: { open: true }, popup: { id: 'TestId' } })
            expect(getPopup()).toHaveAttribute('id', 'TestId')
            expect(getTrigger()).toHaveAttribute('aria-controls', 'TestId')
          })
        }
      })
    }

    describe('prop: onOpenChangeComplete without animations', () => {
      it('is called on open in the commit that mounts the popup', async () => {
        // React counts <Profiler> commits. Svelte applies every update, and runs its effects, inside
        // one microtask flush, so a token that is dropped in a microtask queued during the flush
        // identifies the commit: equal tokens are the same flush.
        let flushToken: object | null = null
        const currentFlush = () => {
          if (flushToken === null) {
            flushToken = {}
            queueMicrotask(() => {
              flushToken = null
            })
          }
          return flushToken
        }
        let mountFlush: object | null = null
        let completeFlush: object | null = null

        function handleMounted(element: Element | null) {
          if (element && mountFlush === null && getPopup() !== null) {
            mountFlush = currentFlush()
          }
        }

        function onOpenChangeComplete(open: boolean) {
          if (open) {
            completeFlush = currentFlush()
          }
        }

        const tree = (open: boolean) => () =>
          prepareComponent({
            root: { open, onOpenChangeComplete },
            popup: { ref: handleMounted },
          })

        const { rerender } = await renderTree(tree(false))
        await rerender(tree(true))
        await waitFor(() => {
          expect(completeFlush).not.toBe(null)
        })

        expect(mountFlush).not.toBe(null)
        expect(completeFlush).toBe(mountFlush)
      })
    })

    describe.skipIf(isJSDOM)('prop: onOpenChangeComplete', () => {
      afterEach(() => {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
      })

      it('is not called on mount when closed', async () => {
        const onOpenChangeComplete = vi.fn()
        await renderPrepared({ root: { onOpenChangeComplete } })

        expect(onOpenChangeComplete).not.toHaveBeenCalled()
      })

      it('is called on open when there is no enter animation', async () => {
        const onOpenChangeComplete = vi.fn()
        const { rerender } = await renderPrepared({ root: { open: false, onOpenChangeComplete } })

        await rerender(() => prepareComponent({ root: { open: true, onOpenChangeComplete } }))
        await waitFor(() => {
          expect(onOpenChangeComplete).toHaveBeenCalled()
        })
        await flushMicrotasks()
        expect(onOpenChangeComplete.mock.calls).toEqual([[true]])
      })

      it('is called on close when there is no exit animation', async () => {
        const onOpenChangeComplete = vi.fn()
        const { rerender } = await renderPrepared({ root: { open: true, onOpenChangeComplete } })

        await rerender(() => prepareComponent({ root: { open: false, onOpenChangeComplete } }))
        await waitFor(expectPopupClosed)
        await waitFor(() => {
          expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
        })
        expect(onOpenChangeComplete.mock.calls).toEqual([[true], [false]])
      })

      if (exitAnimation) {
        const animationName = `anim-${randomStringValue()}`
        const className = `open-change-complete-${animationName}`

        const animatedStyle = `
            @keyframes ${animationName}-enter {
              from {
                opacity: 0;
              }
            }

            @keyframes ${animationName}-exit {
              to {
                opacity: 0;
              }
            }

            .${className}[data-open] {
              animation: ${animationName}-enter 200ms;
            }

            .${className}[data-ending-style] {
              animation: ${animationName}-exit 200ms;
            }
          `

        const animatedPopup = (props: { open: boolean; onOpenChangeComplete: () => void }) =>
          h('div', null, [
            h('style', null, animatedStyle),
            prepareComponent({
              root: { open: props.open, onOpenChangeComplete: props.onOpenChangeComplete },
              popup: { class: className },
            }),
          ])

        const isAnimating = () =>
          getPopup()!
            .getAnimations()
            .some((animation) => animation.playState === 'running')

        it('is not called on close when onOpenChange prevents unmounting after an await', async () => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
          const onOpenChangeComplete = vi.fn()
          const { user } = await render(() =>
            h('div', null, [
              h(
                'style',
                null,
                `@keyframes ${animationName}-exit { to { opacity: 0; } }
                  .${className}[data-ending-style] { animation: ${animationName}-exit 200ms; }`,
              ),
              prepareComponent({
                root: {
                  defaultOpen: true,
                  onOpenChangeComplete,
                  onOpenChange: async (nextOpen, eventDetails) => {
                    if (!nextOpen) {
                      await Promise.resolve()
                      eventDetails.preventUnmountOnClose()
                    }
                  },
                },
                popup: { class: className },
              }),
            ]),
          )
          expect(getPopup()).toBeVisible()

          await user.keyboard('[Escape]')
          await waitFor(() => {
            expect(getPopup()).toHaveAttribute('data-ending-style')
          })
          await wait(400)

          expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
          expect(getPopup()).not.toBe(null)
        })

        it('is called on open once the enter animation finishes', async () => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
          const onOpenChangeComplete = vi.fn()
          const { setProps } = await render<{ open: boolean }>(
            (p) => animatedPopup({ open: p.open, onOpenChangeComplete }),
            { open: false },
          )

          await setProps({ open: true })
          await waitFor(() => {
            expect(isAnimating()).toBe(true)
          })
          // Read synchronously after the check above: the animation is still running.
          expect(onOpenChangeComplete).not.toHaveBeenCalled()

          await waitFor(() => {
            expect(onOpenChangeComplete).toHaveBeenCalled()
          })
          expect(onOpenChangeComplete.mock.calls).toEqual([[true]])
        })

        it('is called on close once the exit animation finishes', async () => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
          const onOpenChangeComplete = vi.fn()
          const { setProps } = await render<{ open: boolean }>(
            (p) => animatedPopup({ open: p.open, onOpenChangeComplete }),
            { open: true },
          )
          await waitFor(() => {
            expect(onOpenChangeComplete).toHaveBeenCalled()
          })
          onOpenChangeComplete.mockClear()

          await setProps({ open: false })
          await waitFor(() => {
            expect(getPopup()).toHaveAttribute('data-ending-style')
          })
          await waitFor(() => {
            expect(isAnimating()).toBe(true)
          })
          expect(onOpenChangeComplete).not.toHaveBeenCalled()

          await waitFor(expectPopupClosed)
          expect(onOpenChangeComplete.mock.calls).toEqual([[false]])
        })
      }
    })

    describe('animations', () => {
      beforeEach(() => {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
      })

      afterEach(() => {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
      })

      it.skipIf(isJSDOM)('removes the popup when there is no exit animation defined', async () => {
        const { rerender } = await renderPrepared({ root: { open: true } })

        await waitFor(() => {
          expect(getPopup()).not.toBe(null)
        })

        await rerender(() => prepareComponent({ root: { open: false } }))
        await waitFor(expectPopupClosed)
      })

      it.skipIf(isJSDOM || !exitAnimation)(
        'hides the kept-mounted popup once the exit animation finishes',
        async () => {
          const animationName = `anim-${randomStringValue()}`
          const style = `
            @keyframes ${animationName} {
              to {
                opacity: 0;
              }
            }

            .animation-test-popup-${animationName}[data-open] {
              opacity: 1;
            }

            .animation-test-popup-${animationName}[data-ending-style] {
              animation: ${animationName} 150ms;
            }
          `

          const { setProps } = await render<{ open: boolean }>(
            (p) =>
              h('div', null, [
                h('style', null, style),
                prepareComponent({
                  root: { open: p.open },
                  // Popups that stay mounted after opening don't accept `keepMounted`.
                  portal: alwaysMounted ? {} : { keepMounted: true },
                  popup: { class: `animation-test-popup-${animationName}` },
                }),
              ]),
            { open: true },
          )
          await setProps({ open: false })

          // The popup stays visible while the exit animation runs...
          await waitFor(() => {
            expect(getPopup()).toHaveAttribute('data-ending-style')
          })
          expect(getPopup()!.getAnimations()).not.toHaveLength(0)
          expect(isInaccessible(getPopup()!)).toBe(false)

          // ...and is hidden once it finishes.
          await waitFor(() => {
            expect(isInaccessible(getPopup()!)).toBe(true)
          })
        },
      )
    })
  })
}
