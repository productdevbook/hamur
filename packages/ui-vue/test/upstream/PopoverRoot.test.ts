import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  Fragment,
  createApp,
  defineComponent,
  h,
  markRaw,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  watch,
} from 'vue'
import type { PropType, VNode } from 'vue'
import { createEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { REASONS, createChangeEventDetails } from '@hamur/ui-core'
import { Popover } from '../../src/popover'
import { Dialog } from '../../src/dialog'
import { Menu } from '../../src/menu'
import { popupConformanceTests } from './popupConformanceTests'
import { act, fireEvent, flush, isJSDOM, render, screen, waitFor } from './helpers'

// Mirrors `OPEN_DELAY` of tests/ui-upstream/react/src/popover/utils/constants.ts.
const OPEN_DELAY = 300
// Mirrors `PATIENT_CLICK_THRESHOLD` of tests/ui-upstream/react/src/internals/constants.ts.
const PATIENT_CLICK_THRESHOLD = 500

async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
  }
  await flush()
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
const fire = async (name: string, target: Element | Document | Window, init?: object) => {
  const result = await fireEvent(target, (createEvent as any)[name](target, init))
  // Its `mouseEnter` and `mouseLeave` also dispatch the bubbling `mouseover` and `mouseout`.
  if (name === 'mouseEnter') {
    await fireEvent(target, (createEvent as any).mouseOver(target, init))
  } else if (name === 'mouseLeave') {
    await fireEvent(target, (createEvent as any).mouseOut(target, init))
  }
  return result
}

/** Mirrors `enterWithMouse` of tests/ui-upstream/react/test/pointer.ts. */
async function enterWithMouse(element: HTMLElement, init?: MouseEventInit) {
  await fire('pointerEnter', element, { pointerType: 'mouse', ...init })
  await fire('mouseEnter', element, init)
  await fire('mouseMove', element, init)
}

/** Mirrors tests/ui-upstream/react/test/scrollLock.ts. */
function isScrollLocked(doc: Document = document) {
  return (
    doc.documentElement.style.overflow === 'hidden' ||
    doc.documentElement.hasAttribute('data-base-ui-scroll-locked') ||
    doc.body.style.overflow === 'hidden'
  )
}

// The shared renderer waits on a real timer, so fake timers are installed after mounting
// (the analogue of `createRenderer().clock.withFakeTimers()`); `afterEach` restores real timers.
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

/** Mounts into a given container (React: `render(ui, { container })`). */
const cleanups: Array<() => void> = []
async function renderIn(container: HTMLElement, factory: () => VNode | VNode[]) {
  const app = createApp({ render: () => h(Fragment, [factory()].flat()) })
  app.mount(container)
  cleanups.push(() => app.unmount())
  await flush()
  await wait(2)
  return { user: userEvent.setup() }
}

// Handles that travel through reactive test props must not be proxied by Vue.
const createRawHandle = () => markRaw(Popover.createHandle())

const text = (value: string) => () => value

type Children = (() => any) | null | undefined

interface TestPopoverProps {
  rootProps?: Record<string, any>
  /** `children` is the trigger's text. */
  triggerProps?: Record<string, any>
  /** `children` renders before the positioner. */
  portalProps?: Record<string, any> & { children?: Children }
  positionerProps?: Record<string, any>
  /** `children` replaces the default 'Content'; `null` renders nothing. */
  popupProps?: Record<string, any> & { children?: Children }
  triggerPlacement?: 'before-content' | 'after-content'
  afterTrigger?: () => any
  includeTrigger?: boolean
}

function containedPopover(props: TestPopoverProps) {
  const {
    rootProps,
    triggerProps,
    portalProps,
    positionerProps,
    popupProps,
    triggerPlacement = 'before-content',
    afterTrigger,
    includeTrigger = true,
  } = props

  const { children: triggerChildren, ...restTriggerProps } = triggerProps ?? {}
  const { children: popupChildren, ...restPopupProps } = popupProps ?? {}
  const { children: portalChildren, ...restPortalProps } = portalProps ?? {}

  const renderPortal = () =>
    h(Popover.Portal, restPortalProps, () => [
      portalChildren ? portalChildren() : null,
      h(Popover.Positioner, { 'data-testid': 'positioner', ...positionerProps }, () =>
        h(Popover.Popup, { 'data-testid': 'popover-popup', ...restPopupProps }, () =>
          popupChildren === undefined ? 'Content' : (popupChildren?.() ?? null),
        ),
      ),
    ])

  const triggerElement = includeTrigger
    ? h(Popover.Trigger, { 'data-testid': 'trigger', ...restTriggerProps }, () =>
        String(triggerChildren ?? 'Toggle'),
      )
    : null

  return h(Popover.Root, rootProps ?? {}, () =>
    triggerPlacement === 'before-content'
      ? [triggerElement, afterTrigger?.() ?? null, renderPortal()]
      : [renderPortal(), triggerElement, afterTrigger?.() ?? null],
  )
}

const fixtureProps = { p: { type: Object as PropType<TestPopoverProps>, default: () => ({}) } }

const ContainedTriggerPopover = defineComponent({
  props: fixtureProps,
  setup: (props) => () => containedPopover(props.p),
})

const DetachedTriggerPopover = defineComponent({
  props: fixtureProps,
  setup(props) {
    const popoverHandle = createRawHandle()
    return () => {
      const {
        rootProps,
        triggerProps,
        portalProps,
        positionerProps,
        popupProps,
        triggerPlacement = 'before-content',
        afterTrigger,
      } = props.p
      const { children: triggerChildren, ...restTriggerProps } = triggerProps ?? {}
      const renderTrigger = () =>
        h(Fragment, [
          h(
            Popover.Trigger,
            { 'data-testid': 'trigger', handle: popoverHandle, ...restTriggerProps },
            () => String(triggerChildren ?? 'Toggle'),
          ),
          afterTrigger?.() ?? null,
        ])
      return h(Fragment, [
        triggerPlacement === 'before-content' ? renderTrigger() : null,
        containedPopover({
          rootProps: { ...rootProps, handle: popoverHandle },
          portalProps,
          positionerProps,
          popupProps,
          includeTrigger: false,
        }),
        triggerPlacement === 'after-content' ? renderTrigger() : null,
      ])
    }
  },
})

const MultipleDetachedTriggersPopover = defineComponent({
  props: fixtureProps,
  setup(props) {
    const popoverHandle = createRawHandle()
    return () => {
      const {
        rootProps,
        triggerProps,
        portalProps,
        positionerProps,
        popupProps,
        afterTrigger,
        triggerPlacement = 'before-content',
      } = props.p
      const { children: triggerChildren, ...restTriggerProps } = triggerProps ?? {}
      const renderTriggers = () =>
        h(Fragment, [
          h(
            Popover.Trigger,
            { 'data-testid': 'trigger', handle: popoverHandle, ...restTriggerProps },
            () => String(triggerChildren ?? 'Toggle'),
          ),
          afterTrigger?.() ?? null,
          h(
            Popover.Trigger,
            { 'data-testid': 'trigger-2', handle: popoverHandle },
            text('Toggle another'),
          ),
        ])
      return h(Fragment, [
        triggerPlacement === 'before-content' ? renderTriggers() : null,
        containedPopover({
          rootProps: { ...rootProps, handle: popoverHandle },
          portalProps,
          positionerProps,
          popupProps,
          includeTrigger: false,
        }),
        triggerPlacement === 'after-content' ? renderTriggers() : null,
      ])
    }
  },
})

describe('<Popover.Root />', () => {
  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  afterEach(() => {
    vi.useRealTimers()
    while (cleanups.length) {
      cleanups.pop()!()
    }
  })

  describe('closing before the popup attaches', () => {
    it.skipIf(isJSDOM)('waits for the closing animation once the popup attaches', async () => {
      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
      const onOpenChangeComplete = vi.fn()

      const App = defineComponent({
        setup() {
          const open = ref(true)
          // React: a layout effect closes it on mount.
          onMounted(() => {
            open.value = false
          })
          return () => [
            h('style', {
              innerHTML: `@keyframes popover-test-exit { from { opacity: 1; } to { opacity: 0; } }
                .popover-test-popup[data-ending-style] { animation: popover-test-exit 300ms; }`,
            }),
            h(
              Popover.Root,
              {
                open: open.value,
                onOpenChange: (value: boolean) => (open.value = value),
                onOpenChangeComplete,
              },
              () => [
                h(Popover.Trigger, null, text('Open')),
                h(Popover.Portal, null, () =>
                  h(Popover.Positioner, null, () =>
                    h(Popover.Popup, { class: 'popover-test-popup' }, text('Content')),
                  ),
                ),
              ],
            ),
          ]
        },
      })

      await render(() => h(App))

      const popup = await screen.findByRole('dialog', { hidden: true })
      expect(popup).toHaveAttribute('data-ending-style')
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)

      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })
      expect(screen.queryByRole('dialog', { hidden: true })).toBe(null)
    })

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
              Popover.Root,
              {
                open: open.value,
                onOpenChange: (value: boolean) => (open.value = value),
                onOpenChangeComplete,
              },
              () => [
                h(Popover.Trigger, { 'data-testid': 'trigger' }, text('Open')),
                h(Popover.Portal, null, () =>
                  h(Popover.Positioner, null, () => h(Popover.Popup, null, text('Content'))),
                ),
              ],
            )
        },
      })

      await render(() => h(App))

      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })
      expect(screen.queryByRole('dialog', { hidden: true })).toBe(null)
    })

    it('unmounts the popup when a layout effect closes it right after a press opens it', async () => {
      const onOpenChangeComplete = vi.fn()

      const App = defineComponent({
        setup() {
          const open = ref(false)
          onUpdated(() => {
            if (open.value) {
              open.value = false
            }
          })
          return () =>
            h(
              Popover.Root,
              {
                open: open.value,
                onOpenChange: (value: boolean) => (open.value = value),
                onOpenChangeComplete,
              },
              () => [
                h(Popover.Trigger, { 'data-testid': 'trigger' }, text('Open')),
                h(Popover.Portal, null, () =>
                  h(Popover.Positioner, null, () => h(Popover.Popup, null, text('Content'))),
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
      expect(screen.queryByRole('dialog', { hidden: true })).toBe(null)
    })
  })

  describe('hover intent across opens', () => {
    const app = () =>
      h(Popover.Root, { modal: false }, () => [
        h(Popover.Trigger, { openOnHover: true, delay: 0, closeDelay: 0 }, text('Toggle')),
        h(Popover.Portal, null, () =>
          h(Popover.Positioner, { 'data-testid': 'positioner' }, () =>
            h(Popover.Popup, null, () =>
              h('button', { type: 'button', 'aria-haspopup': 'menu' }, 'More'),
            ),
          ),
        ),
      ])

    async function hoverOpen(trigger: HTMLElement) {
      await fire('pointerEnter', trigger, { pointerType: 'mouse' })
      await fire('mouseEnter', trigger)
      await fire('mouseMove', trigger)
    }

    async function leave(trigger: HTMLElement) {
      await fire('pointerLeave', trigger, { pointerType: 'mouse' })
      await fire('mouseLeave', trigger, { relatedTarget: document.body })
      await fire('mouseMove', document.body)
    }

    it('closes a later hover open on leave after a press inside an earlier one', async () => {
      await renderFakeTimers(app)
      const trigger = screen.getByRole('button', { name: 'Toggle' })

      await hoverOpen(trigger)
      await flushMicrotasks()
      expect(screen.queryByRole('dialog')).not.toBe(null)

      await fire('pointerDown', screen.getByRole('button', { name: 'More' }), {
        pointerType: 'mouse',
      })
      await leave(trigger)
      await clock.tick(100)
      await flushMicrotasks()
      expect(screen.queryByRole('dialog')).not.toBe(null)

      await fire('keyDown', document.activeElement ?? document.body, { key: 'Escape' })
      await clock.tick(100)
      await flushMicrotasks()
      expect(screen.queryByRole('dialog')).toBe(null)

      await hoverOpen(trigger)
      await flushMicrotasks()
      expect(screen.queryByRole('dialog')).not.toBe(null)

      await leave(trigger)
      await clock.tick(100)
      await flushMicrotasks()

      expect(screen.queryByRole('dialog')).toBe(null)
    })
  })

  popupConformanceTests({
    createComponent: (props) =>
      h(Popover.Root, props.root as any, () => [
        h(Popover.Trigger, props.trigger as any, text('Open menu')),
        h(Popover.Portal, props.portal as any, () =>
          h(Popover.Positioner, null, () => h(Popover.Popup, props.popup as any, text('Content'))),
        ),
      ]),
    triggerMouseAction: 'click',
    expectedPopupRole: 'dialog',
  })

  describe.for([
    { name: 'contained triggers', Component: ContainedTriggerPopover },
    { name: 'detached triggers', Component: DetachedTriggerPopover },
    { name: 'multiple detached triggers', Component: MultipleDetachedTriggersPopover },
  ])('when using $name', ({ name, Component }) => {
    const TestPopover = (p: TestPopoverProps = {}) => h(Component, { p })

    it('should render the children', async () => {
      await render(() => TestPopover())

      expect(screen.getByText('Toggle')).not.toBe(null)
    })

    describe('uncontrolled open', () => {
      it('should close when the anchor is clicked twice', async () => {
        await render(() => TestPopover())

        const anchor = screen.getByRole('button', { name: 'Toggle' })

        await fireEvent.click(anchor)

        await flushMicrotasks()

        expect(screen.getByText('Content')).not.toBe(null)

        await fireEvent.click(anchor)

        expect(screen.queryByText('Content')).toBe(null)
      })

      it('rewires dismiss interactions after closing and reopening', async () => {
        const { user } = await render(() =>
          TestPopover({
            rootProps: { modal: false },
            popupProps: { children: () => h(Popover.Close, null, text('Close')) },
          }),
        )

        const trigger = screen.getByTestId('trigger')

        await user.click(trigger)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await user.keyboard('{Escape}')
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })

        await user.click(trigger)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await fireEvent.click(document.body)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
      })
    })

    describe('controlled open', () => {
      it('should call onChange when the open state changes', async () => {
        const handleChange = vi.fn()

        const App = defineComponent({
          setup() {
            const open = ref(false)
            return () =>
              TestPopover({
                rootProps: {
                  open: open.value,
                  onOpenChange: (nextOpen: boolean) => {
                    handleChange(open.value)
                    open.value = nextOpen
                  },
                },
              })
          },
        })

        await render(() => h(App))

        expect(screen.queryByText('Content')).toBe(null)

        const anchor = screen.getByRole('button', { name: 'Toggle' })

        await fireEvent.click(anchor)

        await flushMicrotasks()

        expect(screen.getByText('Content')).not.toBe(null)

        await fireEvent.click(anchor)

        expect(screen.queryByText('Content')).toBe(null)
        expect(handleChange.mock.calls.length).toBe(2)
        expect(handleChange.mock.calls[0][0]).toBe(false)
        expect(handleChange.mock.calls[1][0]).toBe(true)
      })

      it('unmounts on a normal close after preventUnmountOnClose and external reopen', async () => {
        const App = defineComponent({
          setup() {
            const open = ref(false)
            let preventNextUnmount = true
            return () => [
              h(
                'button',
                { type: 'button', onClick: () => (open.value = true) },
                'Open externally',
              ),
              TestPopover({
                rootProps: {
                  open: open.value,
                  onOpenChange(nextOpen: boolean, details: any) {
                    if (!nextOpen && preventNextUnmount) {
                      preventNextUnmount = false
                      details.preventUnmountOnClose()
                    }
                    open.value = nextOpen
                  },
                },
              }),
            ]
          },
        })

        const { user } = await render(() => h(App))
        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await user.click(trigger)
        await waitFor(() => {
          expect(trigger).toHaveAttribute('data-popup-open')
        })
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await user.click(trigger)
        await waitFor(() => {
          expect(trigger).not.toHaveAttribute('data-popup-open')
        })
        expect(screen.queryByText('Content')).not.toBe(null)

        await user.click(screen.getByRole('button', { name: 'Open externally' }))
        await waitFor(() => {
          expect(trigger).toHaveAttribute('data-popup-open')
        })

        await user.click(trigger)
        await waitFor(() => {
          expect(screen.queryByText('Content')).toBe(null)
        })
      })

      it('does not close after hovering out of a popup opened externally', async () => {
        const App = defineComponent({
          setup() {
            const open = ref(false)
            return () => [
              h('button', { type: 'button', onClick: () => (open.value = true) }, 'Show'),
              TestPopover({
                rootProps: {
                  open: open.value,
                  onOpenChange: (value: boolean) => (open.value = value),
                },
                triggerProps: { openOnHover: true, delay: 0 },
              }),
            ]
          },
        })

        const { user } = await render(() => h(App))

        await user.click(screen.getByRole('button', { name: 'Show' }))

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const positioner = screen.getByTestId('positioner')

        await fire('mouseEnter', positioner)
        await fire('mouseLeave', positioner)

        expect(screen.queryByRole('dialog')).not.toBe(null)
      })

      it('closes after hovering out of a popup opened by its trigger', async () => {
        const App = defineComponent({
          setup() {
            const open = ref(false)
            return () =>
              TestPopover({
                rootProps: {
                  open: open.value,
                  onOpenChange: (value: boolean) => (open.value = value),
                },
                triggerProps: { openOnHover: true, delay: 0 },
              })
          },
        })

        await render(() => h(App))

        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await fire('mouseEnter', trigger)
        await fire('mouseMove', trigger)

        expect(screen.queryByRole('dialog')).not.toBe(null)

        const positioner = screen.getByTestId('positioner')

        await fire('mouseEnter', positioner)
        await fire('mouseLeave', positioner)

        expect(screen.queryByRole('dialog')).toBe(null)
      })

      it('cleans up the safe polygon handler after a hover-opened popup becomes click-sticky', async () => {
        const addEventListenerSpy = vi.spyOn(document, 'addEventListener')
        const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')

        try {
          await render(() =>
            TestPopover({
              rootProps: { modal: false },
              triggerProps: { openOnHover: true, delay: 0, closeDelay: 0 },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await fire('mouseEnter', trigger)
          await fire('mouseMove', trigger)

          expect(screen.queryByRole('dialog')).not.toBe(null)

          const positioner = screen.getByTestId('positioner')

          await fire('mouseLeave', trigger, { relatedTarget: positioner })
          await fire('mouseEnter', positioner)

          let documentMouseMoveHandler: EventListenerOrEventListenerObject | undefined
          for (let i = addEventListenerSpy.mock.calls.length - 1; i >= 0; i -= 1) {
            const [eventName, listener] = addEventListenerSpy.mock.calls[i]
            if (eventName === 'mousemove') {
              documentMouseMoveHandler = listener
              break
            }
          }

          expect(documentMouseMoveHandler).toEqual(expect.any(Function))

          await fireEvent.click(trigger)
          await flushMicrotasks()

          await fire('mouseLeave', positioner)

          expect(screen.queryByRole('dialog')).not.toBe(null)
          expect(removeEventListenerSpy).toHaveBeenCalledWith('mousemove', documentMouseMoveHandler)
        } finally {
          addEventListenerSpy.mockRestore()
          removeEventListenerSpy.mockRestore()
        }
      })
    })

    describe('nested menu interactions', () => {
      const NestedMenuTest = (menuChildren: () => any) =>
        defineComponent({
          setup() {
            const dialogNode = shallowRef<HTMLDialogElement | null>(null)
            const handleDialogRef = (node: any) => {
              if (node) {
                dialogNode.value = node
              }
            }
            return () =>
              h('dialog', { open: true, ref: handleDialogRef }, [
                TestPopover({
                  portalProps: { container: dialogNode.value ?? undefined },
                  popupProps: {
                    children: () =>
                      h(Menu.Root, null, () => [
                        h(Menu.Trigger, null, text('Open nested')),
                        h(Menu.Portal, { container: dialogNode.value ?? undefined }, () =>
                          h(Menu.Positioner, null, () =>
                            h(Menu.Popup, { 'data-testid': 'menu-popup' }, menuChildren),
                          ),
                        ),
                      ]),
                  },
                }),
              ])
          },
        })

      it('keeps the popover open when a nested menu opens via Enter using a shared container', async () => {
        const Test = NestedMenuTest(text('Nested Menu'))
        const { user } = await render(() => h(Test))

        const popoverTrigger = screen.getByRole('button', { name: 'Toggle' })

        await act(async () => {
          popoverTrigger.focus()
        })

        await user.keyboard('{Enter}')
        await screen.findByTestId('popover-popup')

        const nestedTrigger = await screen.findByRole('button', { name: 'Open nested' })

        await act(async () => {
          nestedTrigger.focus()
        })

        await user.keyboard('{Enter}')
        await screen.findByTestId('menu-popup')

        expect(screen.getByTestId('popover-popup')).not.toBe(null)
      })

      it('keeps the popover open when a nested menu opens via pointer using a shared container', async () => {
        const Test = NestedMenuTest(() => h(Menu.Item, { closeOnClick: false }, text('Item')))
        const { user } = await render(() => h(Test))

        const popoverTrigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(popoverTrigger)
        await screen.findByTestId('popover-popup')

        const nestedTrigger = await screen.findByRole('button', { name: 'Open nested' })
        await user.click(nestedTrigger)
        await screen.findByTestId('menu-popup')

        const item = await screen.findByText('Item')
        await user.click(item)

        await waitFor(() => {
          expect(screen.getByTestId('popover-popup')).not.toBe(null)
        })
      })
    })

    describe('prop: defaultOpen', () => {
      it('remains uncontrolled, so a trigger click closes it', async () => {
        const { user } = await render(() => TestPopover({ rootProps: { defaultOpen: true } }))

        expect(screen.getByText('Content')).not.toBe(null)

        await user.click(screen.getByTestId('trigger'))

        await waitFor(() => {
          expect(screen.queryByText('Content')).toBe(null)
        })
      })

      it('does not close after hovering out of a popup opened without trigger hover', async () => {
        await render(() =>
          TestPopover({ rootProps: { defaultOpen: true }, triggerProps: { openOnHover: true } }),
        )

        expect(screen.getByText('Content')).not.toBe(null)

        const positioner = screen.getByTestId('positioner')

        await fire('mouseEnter', positioner)
        await fire('mouseLeave', positioner)

        expect(screen.getByText('Content')).not.toBe(null)
      })
    })

    describe('prop: delay', () => {
      it('should open after delay with rest type by default', async () => {
        await renderFakeTimers(() =>
          TestPopover({ triggerProps: { openOnHover: true, delay: 100 } }),
        )

        const anchor = screen.getByRole('button', { name: 'Toggle' })

        await fire('mouseEnter', anchor)
        await fire('mouseMove', anchor)

        await flushMicrotasks()

        expect(screen.queryByText('Content')).toBe(null)

        await clock.tick(100)

        await flushMicrotasks()

        expect(screen.getByText('Content')).not.toBe(null)
      })
    })

    describe('prop: closeDelay', () => {
      it('should close after delay', async () => {
        await renderFakeTimers(() =>
          TestPopover({ triggerProps: { openOnHover: true, closeDelay: 100 } }),
        )

        const anchor = screen.getByRole('button', { name: 'Toggle' })

        await fire('mouseEnter', anchor)
        await fire('mouseMove', anchor)

        await clock.tick(OPEN_DELAY)

        await flushMicrotasks()

        expect(screen.getByText('Content')).not.toBe(null)

        await fire('mouseLeave', anchor)

        await clock.tick(50)

        expect(screen.getByText('Content')).not.toBe(null)

        await clock.tick(50)

        expect(screen.queryByText('Content')).toBe(null)
      })
    })

    describe('hover close transitions', () => {
      it.skipIf(isJSDOM)(
        'reopens immediately when re-hovering the trigger during a hover close transition',
        async () => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

          // Long enough that a slow run can't finish the close before the re-enter.
          const closeTransitionMs = 10_000
          const style = `
            @keyframes popover-reopen-during-close {
              from {
                opacity: 1;
              }
              to {
                opacity: 0.01;
              }
            }

            .animation-test-indicator[data-ending-style] {
              animation: popover-reopen-during-close ${closeTransitionMs}ms linear forwards;
            }
          `

          const { user } = await render(() => [
            h('style', { innerHTML: style }),
            TestPopover({
              portalProps: { keepMounted: true },
              // Popover.Trigger uses `delay` as `restMs`, so this remains a
              // rest-only hover reopen case with no fallback open delay.
              triggerProps: { openOnHover: true, delay: 1 },
              popupProps: { class: 'animation-test-indicator' },
            }),
          ])

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await user.hover(trigger)
          await waitFor(() => {
            expect(screen.getByTestId('popover-popup')).toHaveAttribute('data-open')
          })

          await user.unhover(trigger)
          await waitFor(() => {
            expect(screen.getByTestId('popover-popup')).toHaveAttribute('data-ending-style')
          })

          // Re-enter without a follow-up mousemove so this only passes if the
          // close-transition fast path runs from `onMouseEnter`.
          await fire('pointerEnter', trigger, { pointerType: 'mouse' })
          await fire('mouseEnter', trigger)

          await waitFor(() => {
            expect(screen.getByTestId('popover-popup')).toHaveAttribute('data-open')
          })
          expect(screen.getByTestId('popover-popup')).not.toHaveAttribute('data-closed')
        },
      )
    })

    describe('BaseUIChangeEventDetails', () => {
      it('onOpenChange cancel() prevents closing from a close press without changing the trigger', async () => {
        let closePressTriggerId: string | undefined

        await render(() =>
          TestPopover({
            triggerProps: { id: 'trigger-1' },
            rootProps: {
              onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                if (!nextOpen && eventDetails.reason === REASONS.closePress) {
                  closePressTriggerId = eventDetails.trigger?.id
                  eventDetails.cancel()
                }
              },
            },
            popupProps: {
              children: () =>
                h(Popover.Close, { 'data-testid': 'close', id: 'close-button' }, text('Close')),
            },
          }),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await fireEvent.click(trigger)
        await flushMicrotasks()

        await fireEvent.click(screen.getByTestId('close'))

        expect(closePressTriggerId).toBe('trigger-1')
        expect(screen.queryByTestId('close')).not.toBe(null)
      })

      it('unmounts on a later normal close after a preventUnmountOnClose cycle and reopen', async () => {
        let preventNextUnmount = true
        const { user } = await render(() =>
          TestPopover({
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
          expect(trigger).toHaveAttribute('data-popup-open')
        })
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await user.click(trigger)
        await waitFor(() => {
          expect(trigger).not.toHaveAttribute('data-popup-open')
        })
        expect(screen.queryByText('Content')).not.toBe(null)

        await user.click(trigger)
        await waitFor(() => {
          expect(trigger).toHaveAttribute('data-popup-open')
        })

        await user.click(trigger)
        await waitFor(() => {
          expect(screen.queryByText('Content')).toBe(null)
        })
      })
    })

    describe('focus management', () => {
      it('focuses the trigger after the popover is closed but not unmounted', async () => {
        const { user } = await render(() =>
          h('div', [
            h('input', { type: 'text' }),
            TestPopover({
              portalProps: { keepMounted: true },
              popupProps: { children: () => h(Popover.Close, null, text('Close')) },
            }),
            h('input', { type: 'text' }),
          ]),
        )

        const toggle = screen.getByRole('button', { name: 'Toggle' })

        await user.click(toggle)
        await flushMicrotasks()

        const close = screen.getByRole('button', { name: 'Close' })

        await user.click(close)

        await waitFor(
          () => {
            expect(toggle).toHaveFocus()
          },
          { timeout: 1500 },
        )
      })

      it('restores temporarily disabled focus before focusing a reopened keepMounted popover', async () => {
        const { user } = await render(() =>
          h('div', [
            h('input'),
            TestPopover({
              portalProps: { keepMounted: true },
              popupProps: { children: () => h('button', { 'data-testid': 'inside' }, 'Inside') },
              afterTrigger: () => h('input', { 'data-testid': 'after' }),
            }),
          ]),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await user.click(trigger)

        const inside = await screen.findByTestId('inside')
        await waitFor(() => {
          expect(inside).toHaveFocus()
        })

        await user.tab()

        expect(screen.getByTestId('after')).toHaveFocus()
        await waitFor(() => {
          expect(screen.getByTestId('popover-popup')).not.toHaveAttribute('data-open')
        })

        await user.click(trigger)

        await waitFor(() => {
          expect(inside).toHaveFocus()
        })
      })

      it('does not move focus to the popover when opened with hover', async () => {
        const { user } = await render(() =>
          TestPopover({
            triggerProps: { openOnHover: true, delay: 0 },
            popupProps: { children: () => h(Popover.Close, null, text('Close')) },
          }),
        )

        const toggle = screen.getByRole('button', { name: 'Toggle' })

        await act(() => toggle.focus())

        await user.hover(toggle)
        await flushMicrotasks()

        const close = screen.getByRole('button', { name: 'Close' })

        expect(close).not.toBe(null)
        expect(close).not.toHaveFocus()
      })

      it('does not change focus when opened with hover and closed', async () => {
        const style = `
        .popup {
          width: 100px;
          height: 100px;
          background-color: red;
          opacity: 1;
          transition: opacity 1ms;
        }

        .popup[data-exiting] {
          opacity: 0;
        }
      `

        const { user } = await render(() =>
          h('div', [
            h('style', { innerHTML: style }),
            h('input', { type: 'text', 'data-testid': 'first-input' }),
            TestPopover({
              triggerProps: { openOnHover: true, delay: 0, closeDelay: 0 },
              popupProps: { class: 'popup', children: null },
            }),
            h('input', { type: 'text', 'data-testid': 'last-input' }),
          ]),
        )

        const toggle = screen.getByRole('button', { name: 'Toggle' })
        const firstInput = screen.getByTestId('first-input')
        const lastInput = screen.getByTestId('last-input')

        await act(async () => lastInput.focus())

        await user.hover(toggle)
        await flushMicrotasks()

        await user.hover(firstInput)
        await flushMicrotasks()

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })

        expect(lastInput).toHaveFocus()
      })

      describe('with the popup following immediately the only trigger', () => {
        it('moves focus to the element following the trigger, excluding the popup, when tabbing forward from the open popup', async () => {
          const { user } = await render(() =>
            h('div', [
              h('input'),
              TestPopover({
                rootProps: { defaultOpen: true },
                popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
                afterTrigger: () => h('input', { 'data-testid': 'focus-target' }),
              }),
              h('input'),
            ]),
          )

          const inputInside = screen.getByTestId('input-inside')
          await act(async () => inputInside.focus())

          await user.tab()

          expect(screen.getByTestId('focus-target')).toHaveFocus()

          await waitFor(() => {
            expect(screen.queryByTestId('popover-popup')).toBe(null)
          })
        })

        // Not ported: Combobox. Both tests render a `Combobox.Root` inside the popup, and the Vue
        // adapter has no Combobox.
        it.skip('closes a nested combobox popup when tabbing out of the popover', () => {})

        it.skip('closes a nested combobox popup when tabbing backward to the trigger', () => {})

        it.skipIf(isJSDOM)(
          'moves focus to the trigger when tabbing backward from the open popup then to the popup when tabbing forward',
          async () => {
            const { user } = await render(() =>
              h('div', [
                h('input'),
                TestPopover({
                  rootProps: { defaultOpen: true },
                  popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
                }),
                h('input'),
              ]),
            )

            const inputInside = screen.getByTestId('input-inside')
            await act(async () => inputInside.focus())

            await wait(50)
            await user.tab({ shift: true })

            await waitFor(() => {
              expect(screen.getByRole('button', { name: 'Toggle' })).toHaveFocus()
            })

            await waitFor(() => {
              expect(screen.queryByTestId('popover-popup')).toBeVisible()
            })

            await wait(50)
            await user.keyboard('{Tab}')
            await waitFor(() => {
              expect(screen.getByTestId('input-inside')).toHaveFocus()
            })
          },
        )
      })

      describe('with focusable elements between the trigger and the popup', () => {
        it('closes and moves focus before the trigger when tabbing backward from the focused trigger', async () => {
          const { user } = await render(() =>
            h('div', [
              h('input', { 'data-testid': 'before' }),
              TestPopover({
                rootProps: { defaultOpen: true },
                popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
              }),
              h('input'),
            ]),
          )

          const trigger = screen.getByTestId('trigger')
          await act(async () => trigger.focus())

          await user.tab({ shift: true })

          await waitFor(() => {
            expect(screen.getByTestId('before')).toHaveFocus()
          })

          await waitFor(() => {
            expect(screen.queryByTestId('popover-popup')).toBe(null)
          })
        })

        it('moves focus to the element following the trigger when tabbing forward from the open popup', async () => {
          const { user } = await render(() =>
            h('div', [
              h('input'),
              TestPopover({
                rootProps: { defaultOpen: true },
                afterTrigger: () => h('input', { 'data-testid': 'focus-target' }),
                popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
              }),
              h('input'),
            ]),
          )

          const inputInside = screen.getByTestId('input-inside')
          await act(async () => inputInside.focus())

          await user.tab()

          await waitFor(() => {
            expect(screen.getByTestId('focus-target')).toHaveFocus()
          })

          await waitFor(() => {
            expect(screen.queryByTestId('popover-popup')).toBe(null)
          })
        })

        it.skipIf(isJSDOM)(
          'moves focus to the trigger when tabbing backward from the open popup then to the popup when tabbing forward',
          async () => {
            const { user } = await render(() =>
              h('div', [
                h('input'),
                TestPopover({
                  rootProps: { defaultOpen: true },
                  afterTrigger: () => h('input'),
                  popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
                }),
                h('input'),
              ]),
            )

            await waitFor(() => {
              expect(screen.getByTestId('input-inside')).toHaveFocus()
            })

            await user.tab({ shift: true })

            await waitFor(() => {
              expect(screen.getByRole('button', { name: 'Toggle' })).toHaveFocus()
            })

            await waitFor(() => {
              expect(screen.queryByTestId('popover-popup')).toBeVisible()
            })

            await wait(50)
            await user.tab()
            await wait(50)
            await waitFor(() => {
              expect(screen.getByTestId('input-inside')).toHaveFocus()
            })
          },
        )

        it.skipIf(isJSDOM)(
          'moves focus to the element preceding the trigger when tabbing backward from the trigger while open',
          async () => {
            // Native Tab runs a microtask checkpoint between the trigger's blur and the guard's focus.
            const { userEvent: user } = await import('vitest/browser')
            ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

            await render(() =>
              h('div', [
                h('input', { 'data-testid': 'focus-target' }),
                TestPopover({
                  rootProps: { defaultOpen: true },
                  afterTrigger: () => h('input'),
                  popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
                }),
                h('input'),
              ]),
            )

            await waitFor(() => {
              expect(screen.getByTestId('input-inside')).toHaveFocus()
            })

            await user.tab({ shift: true })
            await waitFor(() => {
              expect(screen.getByRole('button', { name: 'Toggle' })).toHaveFocus()
            })

            await user.tab({ shift: true })

            await waitFor(() => {
              expect(screen.getByTestId('focus-target')).toHaveFocus()
            })
            await waitFor(() => {
              expect(screen.queryByTestId('popover-popup')).toBe(null)
            })
          },
        )
      })

      describe('with the popup preceding immediately the only trigger', () => {
        it('moves focus to the element following the trigger, excluding the popup, when tabbing forward from the open popup', async () => {
          const { user } = await render(() =>
            h('div', [
              h('input'),
              TestPopover({
                rootProps: { defaultOpen: true },
                triggerPlacement: 'after-content',
                popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
                afterTrigger: () => h('input', { 'data-testid': 'focus-target' }),
              }),
              h('input'),
            ]),
          )

          const inputInside = screen.getByTestId('input-inside')
          await act(async () => inputInside.focus())

          await user.tab()

          expect(screen.getByTestId('focus-target')).toHaveFocus()

          await waitFor(() => {
            expect(screen.queryByTestId('popover-popup')).toBe(null)
          })
        })

        it.skipIf(isJSDOM)(
          'moves focus to the trigger when tabbing backward from the open popup then to the popup when tabbing forward',
          async () => {
            const { user } = await render(() =>
              h('div', [
                h('input'),
                TestPopover({
                  rootProps: { defaultOpen: true },
                  triggerPlacement: 'after-content',
                  popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
                }),
                h('input'),
              ]),
            )

            const inputInside = screen.getByTestId('input-inside')
            await act(async () => inputInside.focus())

            await wait(50)
            await user.tab({ shift: true })

            await waitFor(() => {
              expect(screen.getByRole('button', { name: 'Toggle' })).toHaveFocus()
            })

            await waitFor(() => {
              expect(screen.queryByTestId('popover-popup')).toBeVisible()
            })

            await wait(50)
            await user.keyboard('{Tab}')

            await waitFor(() => {
              expect(screen.getByTestId('input-inside')).toHaveFocus()
            })
          },
        )
      })
    })

    describe('outside press event with backdrops', () => {
      it('uses intentional outside press with user backdrop (mouse): closes on click, not on mousedown', async () => {
        const handleOpenChange = vi.fn()

        await render(() =>
          TestPopover({
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange },
            portalProps: { children: () => h(Popover.Backdrop, { 'data-testid': 'backdrop' }) },
          }),
        )

        const backdrop = screen.getByTestId('backdrop')

        await fire('mouseDown', backdrop)
        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(handleOpenChange.mock.calls.length).toBe(0)

        await fireEvent.click(backdrop)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(handleOpenChange.mock.calls.length).toBe(1)
      })

      it('uses intentional outside press with internal backdrop (modal=true): closes on click, not on mousedown', async () => {
        const handleOpenChange = vi.fn()

        await render(() =>
          TestPopover({
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: true },
          }),
        )

        const internalBackdrop = document.querySelector('[role="presentation"]') as HTMLElement

        await fire('mouseDown', internalBackdrop)
        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(handleOpenChange.mock.calls.length).toBe(0)

        await fireEvent.click(internalBackdrop)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(handleOpenChange.mock.calls.length).toBe(1)
      })

      it('closing via outside press: works when clicking another element inside the same shadow root', async () => {
        const handleOpenChange = vi.fn()

        const host = document.body.appendChild(document.createElement('div'))
        const shadowRoot = host.attachShadow({ mode: 'open' })
        const container = document.createElement('div')
        shadowRoot.appendChild(container)

        try {
          await renderIn(container, () => [
            h('button', { 'data-testid': 'outside' }, 'Outside'),
            TestPopover({
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange },
              portalProps: { container: shadowRoot },
            }),
          ])

          const outsideButton = shadowRoot.querySelector('[data-testid="outside"]') as HTMLElement
          const activeTrigger = shadowRoot.querySelector('[aria-expanded="true"]')
          expect(activeTrigger).not.toBe(null)

          await fireEvent.click(outsideButton)

          await waitFor(() => {
            expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null)
          })

          expect(handleOpenChange.mock.calls.length).toBe(1)
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
          expect(handleOpenChange.mock.calls[0][1].trigger).toBe(activeTrigger)
        } finally {
          await act(async () => {
            host.remove()
          })
        }
      })

      it('closing via outside press: works when clicking outside the shadow root', async () => {
        const handleOpenChange = vi.fn()

        const host = document.body.appendChild(document.createElement('div'))
        const shadowRoot = host.attachShadow({ mode: 'open' })
        const container = document.createElement('div')
        shadowRoot.appendChild(container)

        try {
          await renderIn(container, () =>
            TestPopover({
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange },
              portalProps: { container: shadowRoot },
            }),
          )
          const activeTrigger = shadowRoot.querySelector('[aria-expanded="true"]')
          expect(activeTrigger).not.toBe(null)

          await fireEvent.click(document.body)

          await waitFor(() => {
            expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null)
          })

          expect(handleOpenChange.mock.calls.length).toBe(1)
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
          expect(handleOpenChange.mock.calls[0][1].trigger).toBe(activeTrigger)
        } finally {
          await act(async () => {
            host.remove()
          })
        }
      })
    })

    describe('non-modal focus transitions', () => {
      it('closes as soon as focus leaves the popup on pointer down outside', async () => {
        await render(() => [
          TestPopover({
            rootProps: { defaultOpen: true },
            popupProps: { children: () => h('button', { 'data-testid': 'inside' }, 'Inside') },
          }),
          h('button', { 'data-testid': 'outside' }, 'Outside'),
        ])

        const inside = screen.getByTestId('inside')
        await act(async () => {
          inside.focus()
        })

        const outside = screen.getByTestId('outside')

        await fire('pointerDown', outside)
        await act(async () => {
          outside.focus()
        })
        await fire('focusOut', inside, { relatedTarget: outside })

        await flushMicrotasks()

        expect(screen.queryByRole('dialog')).toBe(null)
      })

      it.skipIf(isJSDOM)(
        'moves focus to the next element when tabbing out of a nested menu inside the popover',
        async () => {
          const { user } = await render(() =>
            h('div', [
              TestPopover({
                rootProps: { defaultOpen: true },
                portalProps: { keepMounted: true },
                popupProps: {
                  children: () => [
                    h('button', { type: 'button', 'data-testid': 'before' }, 'Before'),
                    h(Menu.Root, null, () => [
                      h(Menu.Trigger, null, text('Menu')),
                      h(Menu.Portal, null, () =>
                        h(Menu.Positioner, null, () =>
                          h(Menu.Popup, null, () => h(Menu.Item, null, text('Item'))),
                        ),
                      ),
                    ]),
                    h('button', { type: 'button', 'data-testid': 'after' }, 'After'),
                  ],
                },
              }),
            ]),
          )

          await user.click(screen.getByRole('button', { name: 'Menu' }))

          const menu = await screen.findByRole('menu')
          await waitFor(() => {
            expect(menu).toHaveFocus()
          })

          await user.tab()

          expect(screen.getByTestId('after')).toHaveFocus()
          expect(screen.queryByRole('menu')).toBe(null)
          expect(screen.getByTestId('popover-popup')).toBeVisible()
        },
      )

      describe.skipIf(isJSDOM)('during the exit animation', () => {
        beforeEach(() => {
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
        })

        it('moves focus to the element following the trigger when tabbing forward from the trigger', async () => {
          const style = `
            .popup {
              transition: opacity 500ms;
            }

            .popup[data-ending-style] {
              opacity: 0;
            }
          `

          const { user } = await render(() =>
            h('div', [
              h('style', { innerHTML: style }),
              TestPopover({
                afterTrigger: () => h('input', { 'data-testid': 'focus-target' }),
                popupProps: {
                  class: 'popup',
                  children: () => h('input', { 'data-testid': 'input-inside' }),
                },
              }),
            ]),
          )

          const trigger = screen.getByTestId('trigger')
          await user.click(trigger)
          await screen.findByTestId('popover-popup')
          await user.click(trigger)

          expect(screen.getByTestId('popover-popup')).toHaveAttribute('data-ending-style')
          expect(trigger).toHaveFocus()

          await user.tab()

          expect(screen.getByTestId('focus-target')).toHaveFocus()
          await waitFor(() => {
            expect(screen.queryByTestId('popover-popup')).toBe(null)
          })
          expect(screen.getByTestId('focus-target')).toHaveFocus()
        })
      })

      // The multiple-triggers variant has a second tabbable trigger.
      const multiTrigger = name === 'multiple detached triggers'
      describe.skipIf(isJSDOM || multiTrigger)('with no other tabbable element on the page', () => {
        // Records every focus guard that receives focus, so a test can tell "each guard handed
        // focus over once" from "the guards bounced focus back and forth".
        function trackFocusedGuards() {
          const focusedGuards: Element[] = []
          function handleFocusIn(event: FocusEvent) {
            const target = event.target as Element
            if (target.hasAttribute('data-base-ui-focus-guard')) {
              focusedGuards.push(target)
            }
          }
          document.addEventListener('focusin', handleFocusIn)
          return {
            focusedGuards,
            stop: () => document.removeEventListener('focusin', handleFocusIn),
          }
        }

        beforeEach(() => {
          // With animations enabled the popup stays mounted for a microtask after it closes.
          // Trigger guards that outlived `open` used to bounce focus between each other then.
          ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
        })

        it('does not loop focus between guards when tabbing out of the popup', async () => {
          const { user } = await render(() => TestPopover())

          await user.click(screen.getByTestId('trigger'))
          const popup = await screen.findByRole('dialog')
          await waitFor(() => {
            expect(popup).toHaveFocus()
          })

          const { focusedGuards, stop } = trackFocusedGuards()
          try {
            await user.tab()
          } finally {
            stop()
          }

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null)
          })
          expect(new Set(focusedGuards).size).toBe(focusedGuards.length)
          expect(screen.getByTestId('trigger')).toHaveFocus()
        })

        it('does not loop focus between guards when shift-tabbing out of the trigger', async () => {
          const { user } = await render(() => TestPopover())

          const trigger = screen.getByTestId('trigger')
          await user.click(trigger)
          const popup = await screen.findByRole('dialog')
          await waitFor(() => {
            expect(popup).toHaveFocus()
          })
          await act(async () => {
            trigger.focus()
          })

          const { focusedGuards, stop } = trackFocusedGuards()
          try {
            await user.keyboard('{Shift>}{Tab}{/Shift}')
          } finally {
            stop()
          }

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null)
          })
          expect(new Set(focusedGuards).size).toBe(focusedGuards.length)
          expect(screen.getByTestId('trigger')).toHaveFocus()
        })
      })
    })

    describe.skipIf(isJSDOM)('pointerdown removal', () => {
      it('moves focus to the popup when a focused child is removed on pointerdown and outside press still dismisses', async () => {
        const Test = defineComponent({
          setup() {
            const showButton = ref(true)
            return () =>
              TestPopover({
                rootProps: { defaultOpen: true, modal: 'trap-focus' },
                popupProps: {
                  children: () =>
                    showButton.value
                      ? h(
                          'button',
                          {
                            'data-testid': 'remove',
                            onPointerdown: () => (showButton.value = false),
                          },
                          'Remove on pointer down',
                        )
                      : null,
                },
              })
          },
        })

        const { user } = await render(() => h(Test))

        const removeButton = screen.getByTestId('remove')
        await waitFor(() => {
          expect(removeButton).toHaveFocus()
        })
        await fire('pointerDown', removeButton)

        const popup = screen.getByTestId('popover-popup')
        await waitFor(() => {
          expect(popup).toHaveFocus()
        })

        await user.click(document.body)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
      })
    })

    describe('prop: actionsRef', () => {
      it('unmounts the popover when the `unmount` method is called', async () => {
        const actionsRef = {
          current: {
            unmount: vi.fn(),
            close: vi.fn(),
          },
        }

        const { user } = await render(() =>
          TestPopover({
            rootProps: {
              actionsRef,
              onOpenChange: (open: boolean, details: any) => {
                details.preventUnmountOnClose()
              },
            },
          }),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await act(async () => actionsRef.current.unmount())

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
      })

      it('does not repeat closing completion when `unmount` is called after the automatic unmount', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()

        const { user } = await render(() =>
          TestPopover({ rootProps: { actionsRef, onOpenChangeComplete } }),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(trigger)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await user.click(trigger)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)

        await act(async () => actionsRef.current!.unmount())
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)
      })

      it('keeps the opt-out when a controlled close is applied in a transition', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()
        // React: the state update runs in `React.startTransition`; Vue has no transitions, so it is
        // applied directly.
        const App = defineComponent({
          setup() {
            const open = ref(true)
            return () =>
              TestPopover({
                rootProps: {
                  open: open.value,
                  actionsRef,
                  onOpenChangeComplete,
                  onOpenChange: (nextOpen: boolean, details: any) => {
                    if (!nextOpen) {
                      details.preventUnmountOnClose()
                    }
                    open.value = nextOpen
                  },
                },
              })
          },
        })

        const { user } = await render(() => h(App))
        const trigger = screen.getByRole('button', { name: 'Toggle' })
        await user.click(trigger)
        await waitFor(() => {
          expect(trigger).toHaveAttribute('aria-expanded', 'false')
        })
        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)

        await act(async () => actionsRef.current!.unmount())
        expect(screen.queryByRole('dialog')).toBe(null)
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)
      })

      it('ignores `unmount` while the popup is open', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()
        await render(() =>
          TestPopover({ rootProps: { defaultOpen: true, actionsRef, onOpenChangeComplete } }),
        )
        const popup = screen.getByRole('dialog')

        await act(async () => actionsRef.current!.unmount())

        expect(screen.getByRole('dialog')).toBe(popup)
        expect(popup).not.toHaveAttribute('data-starting-style')
        expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
      })

      it('unmounts when `close` and `unmount` are called in one batch', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()
        await render(() =>
          TestPopover({
            rootProps: {
              defaultOpen: true,
              actionsRef,
              onOpenChangeComplete,
              onOpenChange: (open: boolean, details: any) => {
                if (!open) {
                  details.preventUnmountOnClose()
                }
              },
            },
          }),
        )

        await act(async () => {
          actionsRef.current!.close()
          actionsRef.current!.unmount()
        })

        expect(screen.queryByRole('dialog')).toBe(null)
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)
      })

      it('unmounts when `close` and `unmount` are called in one batch while controlled', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()

        const App = defineComponent({
          setup() {
            const open = ref(true)
            return () =>
              TestPopover({
                rootProps: {
                  open: open.value,
                  actionsRef,
                  onOpenChangeComplete,
                  onOpenChange: (nextOpen: boolean, details: any) => {
                    if (!nextOpen) {
                      details.preventUnmountOnClose()
                    }
                    open.value = nextOpen
                  },
                },
              })
          },
        })

        await render(() => h(App))

        await act(async () => {
          actionsRef.current!.close()
          actionsRef.current!.unmount()
        })

        expect(screen.queryByRole('dialog')).toBe(null)
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)
      })

      it('still unmounts on a later close after `unmount` was called while open', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()
        const { user } = await render(() =>
          TestPopover({ rootProps: { defaultOpen: true, actionsRef, onOpenChangeComplete } }),
        )

        await act(async () => actionsRef.current!.unmount())
        expect(screen.queryByRole('dialog')).not.toBe(null)

        await user.click(screen.getByRole('button', { name: 'Toggle' }))
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })

      it('still unmounts on a later close after `unmount` and a reopen in one batch', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()
        let reopenOnComplete = true
        let optOut = true
        const App = defineComponent({
          setup() {
            const open = ref(true)
            return () =>
              TestPopover({
                rootProps: {
                  open: open.value,
                  actionsRef,
                  onOpenChange: (nextOpen: boolean, details: any) => {
                    if (!nextOpen && optOut) {
                      details.preventUnmountOnClose()
                    }
                    open.value = nextOpen
                  },
                  onOpenChangeComplete: (nextOpen: boolean) => {
                    onOpenChangeComplete(nextOpen)
                    // An exit-animation callback that reopens right after it unmounts.
                    if (!nextOpen && reopenOnComplete) {
                      reopenOnComplete = false
                      open.value = true
                    }
                  },
                },
              })
          },
        })

        const { user } = await render(() => h(App))
        await act(async () => actionsRef.current!.close())
        expect(screen.queryByRole('dialog')).not.toBe(null)

        await act(async () => actionsRef.current!.unmount())
        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)

        optOut = false
        await user.click(screen.getByRole('button', { name: 'Toggle' }))
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(2)
      })

      it('completes closing once when `unmount` is called twice in one batch', async () => {
        const actionsRef = { current: null as any }
        const onOpenChangeComplete = vi.fn()
        const { user } = await render(() =>
          TestPopover({
            rootProps: {
              defaultOpen: true,
              actionsRef,
              onOpenChangeComplete,
              onOpenChange: (open: boolean, details: any) => {
                if (!open) {
                  details.preventUnmountOnClose()
                }
              },
            },
          }),
        )

        await user.click(screen.getByRole('button', { name: 'Toggle' }))
        expect(screen.queryByRole('dialog')).not.toBe(null)

        await act(async () => {
          actionsRef.current!.unmount()
          actionsRef.current!.unmount()
        })
        expect(screen.queryByRole('dialog')).toBe(null)
        expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)
      })

      it('closes the popover when the `close` method is called', async () => {
        const actionsRef = { current: null as any }
        await render(() => TestPopover({ rootProps: { defaultOpen: true, actionsRef } }))

        await act(async () => {
          actionsRef.current!.close()
        })

        await waitFor(() => {
          expect(screen.queryByText('Content')).toBe(null)
        })
      })

      it('clears the active trigger when `unmount` is called right after a controlled close', async () => {
        let setOpenExternal!: (open: boolean) => void

        const App = defineComponent({
          setup() {
            const open = ref(false)
            setOpenExternal = (value) => {
              open.value = value
            }
            const actionsRef = { current: null as any }

            // React: an effect of the component that owns the state.
            watch(
              open,
              (value) => {
                if (!value) {
                  actionsRef.current?.unmount()
                }
              },
              { flush: 'post' },
            )

            return () =>
              h(
                Popover.Root,
                {
                  open: open.value,
                  onOpenChange: (value: boolean) => (open.value = value),
                  actionsRef,
                },
                () => [
                  h(Popover.Trigger, null, text('Trigger 1')),
                  h(Popover.Trigger, null, text('Trigger 2')),
                  h(Popover.Portal, null, () =>
                    h(Popover.Positioner, null, () =>
                      h(Popover.Popup, { 'data-testid': 'popup' }, text('Content')),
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

      it('clears the active trigger when a popup part calls `unmount` as a controlled close renders', async () => {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

        let setOpenExternal!: (open: boolean) => void
        const actionsRef = { current: null as any }

        // React: its layout effect runs before the Root's in the commit that renders the popup as
        // closed.
        const UnmountOnClose = defineComponent({
          props: { open: Boolean },
          setup(props) {
            watch(
              () => props.open,
              (open) => {
                if (!open) {
                  actionsRef.current?.unmount()
                }
              },
              { flush: 'post' },
            )
            return () => null
          },
        })

        const App = defineComponent({
          setup() {
            const open = ref(false)
            setOpenExternal = (value) => {
              open.value = value
            }
            return () =>
              h(
                Popover.Root,
                {
                  open: open.value,
                  onOpenChange: (value: boolean) => (open.value = value),
                  actionsRef,
                },
                () => [
                  h(Popover.Trigger, null, text('Trigger 1')),
                  h(Popover.Trigger, null, text('Trigger 2')),
                  h(Popover.Portal, null, () =>
                    h(Popover.Positioner, null, () =>
                      h(Popover.Popup, {
                        'data-testid': 'popup',
                        render: (props: any, state: any) =>
                          h('div', props, [h(UnmountOnClose, { open: state.open })]),
                      }),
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

        // A pending exit animation leaves the part's `unmount` call as the only one.
        Object.defineProperty(screen.getByTestId('popup'), 'getAnimations', {
          value: () => [{ finished: new Promise(() => {}) }],
          configurable: true,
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

    describe('prop: modal', () => {
      it('should render an internal backdrop when `true`', async () => {
        const { user } = await render(() =>
          h('div', [TestPopover({ rootProps: { modal: true } }), h('button', 'Outside')]),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const positioner = screen.getByTestId('positioner')

        expect(positioner.previousElementSibling).toHaveAttribute('role', 'presentation')
      })

      it('should only render focus guards inside the popup when `true`', async () => {
        const { user } = await render(() =>
          h('div', [
            TestPopover({
              rootProps: { modal: true },
              popupProps: { children: () => h(Popover.Close, null, text('Close')) },
            }),
          ]),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        expect(
          trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard') ?? false,
        ).toBe(false)
        expect(trigger.nextElementSibling?.hasAttribute('data-base-ui-focus-guard') ?? false).toBe(
          false,
        )
        expect(
          document.querySelectorAll('[data-base-ui-focus-guard][data-type="inside"]'),
        ).toHaveLength(2)
      })

      it('should keep trigger focus guards when `true` without a close part', async () => {
        const { user } = await render(() =>
          h('div', [
            TestPopover({
              rootProps: { defaultOpen: true, modal: true },
              popupProps: { children: () => h('input', { 'data-testid': 'input-inside' }) },
              afterTrigger: () => h('input', { 'data-testid': 'focus-target' }),
            }),
          ]),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        expect(trigger.previousElementSibling).toHaveAttribute('data-base-ui-focus-guard')
        expect(trigger.nextElementSibling).toHaveAttribute('data-base-ui-focus-guard')

        await act(async () => {
          screen.getByTestId('input-inside').focus()
        })

        await user.tab()

        expect(screen.getByTestId('focus-target')).toHaveFocus()

        await waitFor(() => {
          expect(screen.queryByTestId('popover-popup')).toBe(null)
        })
      })

      it('should not render an internal backdrop when `false`', async () => {
        const { user } = await render(() =>
          h('div', [TestPopover({ rootProps: { modal: false } }), h('button', 'Outside')]),
        )

        const trigger = screen.getByRole('button', { name: 'Toggle' })

        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const positioner = screen.getByTestId('positioner')

        expect(positioner.previousElementSibling).toBe(null)
      })

      describe('with openOnHover', () => {
        it('enables modal behavior after a hover-open is clicked', async () => {
          await renderFakeTimers(() =>
            TestPopover({
              rootProps: { modal: true },
              triggerProps: { openOnHover: true, delay: 0 },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await fire('mouseEnter', trigger)
          await fire('mouseMove', trigger)

          await flushMicrotasks()
          expect(screen.queryByRole('dialog')).not.toBe(null)

          const positioner = screen.getByTestId('positioner')
          expect(positioner.previousElementSibling).toBe(null)

          await clock.tick(PATIENT_CLICK_THRESHOLD - 1)
          await fireEvent.click(trigger)

          await flushMicrotasks()

          expect(positioner.previousElementSibling).toHaveAttribute('role', 'presentation')
        })

        it('reopens on hover after an impatient click is followed by a close button press', async () => {
          await renderFakeTimers(() =>
            TestPopover({
              triggerProps: { openOnHover: true, delay: 100 },
              popupProps: { children: () => h(Popover.Close, null, text('Close')) },
            }),
          )

          const trigger = screen.getByRole('button', { name: 'Toggle' })

          await fire('pointerEnter', trigger, { pointerType: 'mouse' })
          await fire('mouseEnter', trigger)
          await fire('mouseMove', trigger, { movementX: 10, movementY: 0 })

          await clock.tick(100)
          await flushMicrotasks()

          expect(screen.queryByRole('dialog')).not.toBe(null)

          await clock.tick(PATIENT_CLICK_THRESHOLD - 1)
          await fireEvent.click(trigger)
          await flushMicrotasks()

          await fireEvent.click(screen.getByRole('button', { name: 'Close' }))
          await flushMicrotasks()

          expect(screen.queryByRole('dialog')).toBe(null)

          // Re-enter with mouse events only. A fresh pointerenter can be
          // missed after the click-driven close, but hover should still work.
          await fire('mouseEnter', trigger)
          await fire('mouseMove', trigger, { movementX: 10, movementY: 0 })

          await clock.tick(100)
          await flushMicrotasks()

          expect(screen.queryByRole('dialog')).not.toBe(null)
        })
      })
    })

    describe.skipIf(isJSDOM)('scroll locking', () => {
      describe('touch scroll lock', () => {
        it.each([
          { name: 'unmounted while closed', keepMounted: false },
          { name: 'kept mounted while closed', keepMounted: true },
        ])(
          'applies scroll lock when a touch-opened popup $name covers the viewport width',
          async ({ keepMounted }) => {
            await render(() =>
              h(Popover.Root, { modal: true }, () => [
                h(Popover.Trigger, null, text('Open')),
                h(Popover.Portal, { keepMounted }, () =>
                  h(
                    Popover.Positioner,
                    { 'data-testid': 'positioner', style: { width: 'calc(100vw - 10px)' } },
                    () => h(Popover.Popup, null, text('Content')),
                  ),
                ),
              ]),
            )

            const trigger = screen.getByRole('button', { name: 'Open' })

            await fire('pointerDown', trigger, { pointerType: 'touch' })
            await fire('mouseDown', trigger)
            await fire('click', trigger, { detail: 1 })

            const popup = await screen.findByRole('dialog')
            const doc = popup.ownerDocument

            await waitFor(() => {
              expect(isScrollLocked(doc)).toBe(true)
            })
          },
        )

        it.each([
          { name: 'unmounted while closed', keepMounted: false },
          { name: 'kept mounted while closed', keepMounted: true },
        ])(
          'does not apply scroll lock when a touch-opened popup $name is narrower than the viewport',
          async ({ keepMounted }) => {
            await render(() =>
              h(Popover.Root, { modal: true }, () => [
                h(Popover.Trigger, null, text('Open')),
                h(Popover.Portal, { keepMounted }, () =>
                  h(
                    Popover.Positioner,
                    { 'data-testid': 'positioner', style: { width: '240px' } },
                    () => h(Popover.Popup, null, text('Content')),
                  ),
                ),
              ]),
            )

            const trigger = screen.getByRole('button', { name: 'Open' })

            await fire('pointerDown', trigger, { pointerType: 'touch' })
            await fire('mouseDown', trigger)
            await fire('click', trigger, { detail: 1 })

            const popup = await screen.findByRole('dialog')
            const doc = popup.ownerDocument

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

    describe('nested popup interactions', () => {
      it('returns focus through nested programmatic popovers in close order', async () => {
        const Test = defineComponent({
          setup() {
            const childOpen = ref(false)
            return () =>
              h(Popover.Root, null, () => [
                h(Popover.Trigger, null, text('Parent trigger')),
                h(Popover.Portal, null, () =>
                  h(Popover.Positioner, null, () =>
                    h(Popover.Popup, { 'data-testid': 'parent-popup' }, () => [
                      h(
                        'button',
                        { type: 'button', onClick: () => (childOpen.value = true) },
                        'Open child programmatically',
                      ),
                      h(
                        Popover.Root,
                        {
                          open: childOpen.value,
                          triggerId: 'child-reference',
                          onOpenChange: (value: boolean) => (childOpen.value = value),
                        },
                        () => [
                          h(Popover.Trigger, { id: 'child-reference' }, text('Child reference')),
                          h(Popover.Portal, null, () =>
                            h(Popover.Positioner, null, () =>
                              h(Popover.Popup, { 'data-testid': 'child-popup' }, () =>
                                h(Popover.Close, null, text('Close child')),
                              ),
                            ),
                          ),
                        ],
                      ),
                      h(Popover.Close, null, text('Close parent')),
                    ]),
                  ),
                ),
              ])
          },
        })

        const { user } = await render(() => h(Test))

        const parentTrigger = screen.getByRole('button', { name: 'Parent trigger' })
        await user.click(parentTrigger)

        await waitFor(() => {
          expect(screen.queryByTestId('parent-popup')).not.toBe(null)
        })

        const childOpener = screen.getByRole('button', {
          name: 'Open child programmatically',
        })
        await user.click(childOpener)

        await waitFor(() => {
          expect(screen.queryByTestId('child-popup')).not.toBe(null)
        })

        await user.click(screen.getByRole('button', { name: 'Close child' }))

        await waitFor(() => {
          expect(screen.queryByTestId('child-popup')).toBe(null)
        })
        expect(childOpener).toHaveFocus()
        expect(screen.queryByTestId('parent-popup')).not.toBe(null)

        await user.click(screen.getByRole('button', { name: 'Close parent' }))

        await waitFor(() => {
          expect(screen.queryByTestId('parent-popup')).toBe(null)
        })
        expect(parentTrigger).toHaveFocus()
      })

      it('keeps the parent popover open when press starts in nested popover and ends outside', async () => {
        await render(() =>
          h('div', [
            h('button', { type: 'button', 'data-testid': 'outside' }, 'Outside'),
            h(Popover.Root, { defaultOpen: true }, () => [
              h(Popover.Trigger, null, text('Parent')),
              h(Popover.Portal, null, () =>
                h(Popover.Positioner, null, () =>
                  h(Popover.Popup, { 'data-testid': 'parent-popup' }, () =>
                    h(Popover.Root, null, () => [
                      h(Popover.Trigger, null, text('Child')),
                      h(Popover.Portal, null, () =>
                        h(Popover.Positioner, null, () =>
                          h(Popover.Popup, { 'data-testid': 'child-popup' }, text('Child content')),
                        ),
                      ),
                    ]),
                  ),
                ),
              ),
            ]),
          ]),
        )

        expect(screen.queryByTestId('parent-popup')).not.toBe(null)

        const childTrigger = screen.getByRole('button', { name: 'Child' })

        await fireEvent.click(childTrigger)

        const childPopup = await screen.findByTestId('child-popup')
        const outside = screen.getByTestId('outside')

        await fire('pointerDown', childPopup, { pointerType: 'mouse', button: 0 })
        await fireEvent.click(outside)

        await waitFor(() => {
          expect(screen.queryByTestId('parent-popup')).not.toBe(null)
        })
        expect(screen.queryByTestId('child-popup')).not.toBe(null)
      })

      // Not ported: Combobox. The test scrolls a `Combobox.Popup` rendered inside the popover,
      // and the Vue adapter has no Combobox.
      it.skip('should not close popover when scrolling nested popup on touch', () => {})

      it('should close child popover when clicking parent popover', async () => {
        const { user } = await render(() =>
          TestPopover({
            triggerProps: { 'data-testid': 'parent-trigger' },
            popupProps: {
              'data-testid': 'parent-popup',
              children: () =>
                h(ContainedTriggerPopover, {
                  p: {
                    triggerProps: { 'data-testid': 'child-trigger' },
                    popupProps: { 'data-testid': 'child-popup', children: null },
                  },
                }),
            },
          }),
        )

        expect(screen.queryByTestId('parent-popup')).toBe(null)
        expect(screen.queryByTestId('child-popup')).toBe(null)

        const parentTrigger = screen.getByTestId('parent-trigger')
        await user.click(parentTrigger)
        await flushMicrotasks()

        const parentPopup = screen.getByTestId('parent-popup')

        expect(parentPopup).not.toBe(null)
        expect(screen.queryByTestId('child-popup')).toBe(null)

        const childTrigger = screen.getByTestId('child-trigger')
        await user.click(childTrigger)
        await flushMicrotasks()

        expect(parentPopup).not.toBe(null)
        expect(screen.getByTestId('child-popup')).not.toBe(null)

        await user.click(parentPopup)
        await flushMicrotasks()

        expect(screen.queryByTestId('parent-popup')).not.toBe(null)
        expect(screen.queryByTestId('child-popup')).toBe(null)
      })
    })
  })

  it('keeps the popover open when Escape closes a nested dialog after a backdrop press', async () => {
    const onPopoverOpenChange = vi.fn()
    const { user } = await render(() =>
      h(Popover.Root, { defaultOpen: true, onOpenChange: onPopoverOpenChange }, () => [
        h(Popover.Trigger, null, text('Popover trigger')),
        h(Popover.Portal, null, () =>
          h(Popover.Positioner, null, () =>
            h(Popover.Popup, { 'data-testid': 'popover' }, () =>
              h(Dialog.Root, { disablePointerDismissal: true }, () => [
                h(Dialog.Trigger, null, text('Open dialog')),
                h(Dialog.Portal, null, () => [
                  h(Dialog.Backdrop, { 'data-testid': 'backdrop' }),
                  h(Dialog.Popup, { 'data-testid': 'dialog' }, () =>
                    h('input', { 'data-testid': 'input' }),
                  ),
                ]),
              ]),
            ),
          ),
        ),
      ]),
    )

    await user.click(screen.getByRole('button', { name: 'Open dialog' }))
    await waitFor(() => {
      expect(screen.getByTestId('input')).toHaveFocus()
    })

    // `disablePointerDismissal` keeps the dialog open, but the press still moves focus to the body.
    await user.click(screen.getByTestId('backdrop'))
    expect(document.activeElement).toBe(document.body)
    expect(screen.queryByTestId('dialog')).not.toBe(null)

    await user.keyboard('[Escape]')

    await waitFor(() => {
      expect(screen.queryByTestId('dialog')).toBe(null)
    })
    expect(screen.queryByTestId('popover')).not.toBe(null)
    expect(onPopoverOpenChange).not.toHaveBeenCalled()
  })

  describe('preventUnmountOnClose()', () => {
    it('does not leak from a canceled close into a synchronous second close', async () => {
      const popover = createRawHandle()

      const App = defineComponent({
        setup() {
          let closeAttempts = 0
          return () => [
            h('button', { type: 'button', onClick: () => popover.close() }, 'Close popover'),
            h(
              Popover.Root,
              {
                handle: popover,
                defaultOpen: true,
                defaultTriggerId: 'trigger',
                onOpenChange: (open: boolean, details: any) => {
                  if (open) {
                    return
                  }

                  closeAttempts += 1

                  if (closeAttempts === 1) {
                    details.preventUnmountOnClose()
                    details.cancel()
                    popover.close()
                  }
                },
              },
              () => [
                h(Popover.Trigger, { handle: popover, id: 'trigger' }, text('Toggle')),
                h(Popover.Portal, null, () =>
                  h(Popover.Positioner, null, () =>
                    h(Popover.Popup, { 'data-testid': 'popup' }, text('Content')),
                  ),
                ),
              ],
            ),
          ]
        },
      })

      const { user } = await render(() => h(App))

      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })

      await user.click(screen.getByRole('button', { name: 'Close popover' }))

      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
    })

    it('unmounts on a normal close after a prevented close and initially open remount', async () => {
      const popover = createRawHandle()

      const App = defineComponent({
        setup() {
          const showRoot = ref(true)
          const remountOpen = ref(false)
          let preventNextUnmount = true

          return () => [
            h(
              'button',
              { type: 'button', onClick: () => (showRoot.value = false) },
              'Unmount root',
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: () => {
                  remountOpen.value = true
                  showRoot.value = true
                },
              },
              'Remount open',
            ),
            showRoot.value
              ? h(
                  Popover.Root,
                  {
                    handle: popover,
                    defaultOpen: remountOpen.value,
                    defaultTriggerId: 'trigger',
                    onOpenChange: (open: boolean, details: any) => {
                      if (!open && preventNextUnmount) {
                        preventNextUnmount = false
                        details.preventUnmountOnClose()
                      }
                    },
                  },
                  () => [
                    h(Popover.Trigger, { handle: popover, id: 'trigger' }, text('Toggle')),
                    h(Popover.Portal, null, () =>
                      h(Popover.Positioner, null, () =>
                        h(Popover.Popup, { 'data-testid': 'popup' }, text('Content')),
                      ),
                    ),
                  ],
                )
              : null,
          ]
        },
      })

      const { user } = await render(() => h(App))
      const trigger = screen.getByRole('button', { name: 'Toggle' })

      await user.click(trigger)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })

      await user.click(trigger)
      await waitFor(() => {
        expect(trigger).not.toHaveAttribute('data-popup-open')
      })
      expect(screen.queryByTestId('popup')).not.toBe(null)

      await user.click(screen.getByRole('button', { name: 'Unmount root' }))
      expect(screen.queryByTestId('popup')).toBe(null)

      await user.click(screen.getByRole('button', { name: 'Remount open' }))
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Toggle' })).toHaveAttribute('data-popup-open')
      })
      expect(screen.queryByTestId('popup')).not.toBe(null)

      await user.click(screen.getByRole('button', { name: 'Toggle' }))
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
    })
  })

  describe('close requests', () => {
    it('reports the active trigger for an outside press close', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(() =>
        h('div', [
          h('button', { type: 'button' }, 'Outside'),
          h(Popover.Root, { onOpenChange }, () => [
            h(Popover.Trigger, null, text('Trigger A')),
            h(Popover.Trigger, null, text('Trigger B')),
            h(Popover.Portal, null, () =>
              h(Popover.Positioner, null, () => h(Popover.Popup, null, text('Content'))),
            ),
          ]),
        ]),
      )
      const triggerB = screen.getByRole('button', { name: 'Trigger B' })

      await user.click(triggerB)
      expect(screen.queryByText('Content')).not.toBe(null)
      await fireEvent.click(screen.getByRole('button', { name: 'Outside' }))
      await waitFor(() => {
        expect(screen.queryByText('Content')).toBe(null)
      })

      expect(onOpenChange).toHaveBeenCalledTimes(2)
      expect(onOpenChange.mock.calls[1][1].reason).toBe(REASONS.outsidePress)
      expect(onOpenChange.mock.calls[1][1].trigger).toBe(triggerB)
    })

    it('marks a close without a reason as a dismissal', async () => {
      const handle = createRawHandle()
      await render(() =>
        h(Popover.Root, { handle, defaultOpen: true }, () => [
          h(Popover.Trigger, { handle }, text('Trigger')),
          h(Popover.Portal, { keepMounted: true }, () =>
            h(Popover.Positioner, null, () =>
              h(Popover.Popup, { 'data-testid': 'popup' }, text('Content')),
            ),
          ),
        ]),
      )
      expect(screen.getByTestId('popup')).toHaveAttribute('data-open')

      await act(async () => {
        ;(handle.store as any).setOpen(false, createChangeEventDetails(undefined as any))
      })

      expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open')
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss')
    })
  })

  describe('hover open after a dismissal', () => {
    it('renders the open popup without the dismissal instant type', async () => {
      const renders: { open: boolean; instant: string | undefined }[] = []

      const { user } = await render(() =>
        h(Popover.Root, null, () => [
          h(Popover.Trigger, { openOnHover: true, delay: 0 }, text('Trigger')),
          h(Popover.Portal, { keepMounted: true }, () =>
            h(Popover.Positioner, null, () =>
              h(
                Popover.Popup,
                {
                  'data-testid': 'popup',
                  className: (state: any) => {
                    renders.push({ open: state.open, instant: state.instant })
                    return undefined
                  },
                },
                text('Content'),
              ),
            ),
          ),
        ]),
      )
      const trigger = screen.getByRole('button', { name: 'Trigger' })

      await user.click(trigger)
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
      })
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open')
      })
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss')
      await user.unhover(trigger)
      renders.length = 0

      await fire('pointerEnter', trigger, { pointerType: 'mouse' })
      await fire('mouseEnter', trigger)
      await fire('mouseMove', trigger)
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
      })

      expect(renders.find((entry) => entry.open)).toEqual({ open: true, instant: undefined })
    })

    it('cancels a pending hover open when the `close` action is called', async () => {
      const onOpenChange = vi.fn()
      const actionsRef = { current: null as any }
      await render(() =>
        h(Popover.Root, { actionsRef, onOpenChange }, () => [
          h(Popover.Trigger, { openOnHover: true, delay: 100 }, text('Trigger')),
          h(Popover.Portal, null, () =>
            h(Popover.Positioner, null, () =>
              h(Popover.Popup, { 'data-testid': 'popup' }, text('Content')),
            ),
          ),
        ]),
      )

      await enterWithMouse(screen.getByRole('button', { name: 'Trigger' }))
      await act(async () => {
        actionsRef.current!.close()
      })
      await act(async () => {
        await wait(200)
      })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.queryByTestId('popup')).toBe(null)
    })
  })

  describe('after a close from a trigger', () => {
    const App = defineComponent({
      setup() {
        const open = ref(false)
        return () => [
          h('button', { type: 'button', onClick: () => (open.value = true) }, 'Open externally'),
          h(
            Popover.Root,
            { open: open.value, onOpenChange: (value: boolean) => (open.value = value) },
            () => [
              h(Popover.Trigger, null, text('Trigger A')),
              h(Popover.Trigger, null, text('Trigger B')),
              h(Popover.Portal, null, () =>
                h(Popover.Positioner, null, () =>
                  h(Popover.Popup, { 'data-testid': 'popup' }, text('Content')),
                ),
              ),
            ],
          ),
          h(Popover.Root, null, () => [
            h(Popover.Trigger, null, text('Other popover')),
            h(Popover.Portal, null, () =>
              h(Popover.Positioner, null, () =>
                h(Popover.Popup, { 'data-testid': 'other-popup' }, text('Other content')),
              ),
            ),
          ]),
        ]
      },
    })

    it('closes when that trigger is pressed after a controlled open without a trigger', async () => {
      const { user } = await render(() => h(App))
      const triggerA = screen.getByRole('button', { name: 'Trigger A' })

      await user.click(triggerA)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })
      await user.click(triggerA)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })

      await fireEvent.click(screen.getByRole('button', { name: 'Open externally' }))
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })

      await user.click(triggerA)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
    })

    it('returns focus to that trigger when a later open started from the body', async () => {
      const { user } = await render(() => h(App))
      const triggerA = screen.getByRole('button', { name: 'Trigger A' })
      const otherTrigger = screen.getByRole('button', { name: 'Other popover' })

      await user.click(triggerA)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })
      await user.click(triggerA)
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })

      // Another popover is the last one opened from a focused element.
      await user.click(otherTrigger)
      await waitFor(() => {
        expect(screen.queryByTestId('other-popup')).not.toBe(null)
      })
      await user.click(otherTrigger)
      await waitFor(() => {
        expect(screen.queryByTestId('other-popup')).toBe(null)
      })

      await act(async () => {
        otherTrigger.blur()
      })
      expect(document.activeElement).toBe(document.body)

      await fireEvent.click(screen.getByRole('button', { name: 'Open externally' }))
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null)
      })
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveFocus()
      })

      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
      await waitFor(() => {
        expect(triggerA).toHaveFocus()
      })
    })
  })
})
