import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { flushSync, mount, onMount, unmount } from 'svelte'
import { platform } from '@hamur/ui-utils/platform'
import { REASONS } from '@hamur/ui-core'
import { Dialog } from '../../src/dialog'
import { useDialogRootContext } from '../../src/dialog/context'
import { Menu } from '../../src/menu'
import Root from './fixtures/Root.svelte'
import { dialogRootSharedTests } from './dialogRootSharedTests.svelte'
import { popupConformanceTests } from './popupConformanceTests.svelte'
import {
  act,
  defineComponent,
  fireEvent,
  flush,
  Fragment,
  h,
  harness,
  isJSDOM,
  render,
  screen,
  type VNode,
  waitFor,
} from './helpers'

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

/** Mounts into a given container (React: `render(ui, { container })`). */
const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})
async function renderIn(container: HTMLElement, factory: () => VNode | VNode[]) {
  const app = mount(Root, {
    target: container,
    props: { factory: () => h(Fragment, null, [factory()].flat()), initialProps: {} },
  })
  cleanups.push(() => unmount(app))
  await flush()
  return { user: userEvent.setup() }
}

describe('<Dialog.Root />', () => {
  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  popupConformanceTests({
    createComponent: (props) =>
      h(Dialog.Root, props.root as any, () => [
        h(Dialog.Trigger, props.trigger as any, () => 'Open dialog'),
        h(Dialog.Portal, props.portal as any, () =>
          h(Dialog.Popup, props.popup as any, () => 'Dialog'),
        ),
      ]),
    triggerMouseAction: 'click',
    expectedPopupRole: 'dialog',
  })

  it.skipIf(isJSDOM || !platform.engine.blink)(
    'ignores a native click whose pointerdown opened the dialog',
    async () => {
      const { cdp } = await import('vitest/browser')
      const openChangeSpy = vi.fn()
      const documentClicks: MouseEvent[] = []

      const App = defineComponent(() => {
        let open = $state(false)
        return () => [
          h('button', { type: 'button', onpointerdown: () => (open = true) }, 'Open'),
          h(
            Dialog.Root,
            {
              open: open,
              onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                openChangeSpy(nextOpen, eventDetails.reason)
                open = nextOpen
              },
            },
            () =>
              h(Dialog.Portal, null, () => [
                h(Dialog.Backdrop, {
                  'data-testid': 'backdrop',
                  style: { position: 'fixed', inset: 0 },
                }),
                h(Dialog.Popup, { 'data-testid': 'popup' }, () => 'Dialog'),
              ]),
          ),
        ]
      })

      await render(() => h(App))

      const openButton = screen.getByRole('button', { name: 'Open' })
      const frame = window.frameElement as HTMLIFrameElement | null
      const frameRect = frame?.getBoundingClientRect()
      const buttonRect = openButton.getBoundingClientRect()
      const buttonCenter = {
        x:
          (frameRect?.left ?? 0) +
          (frame?.clientLeft ?? 0) +
          buttonRect.left +
          buttonRect.width / 2,
        y: (frameRect?.top ?? 0) + (frame?.clientTop ?? 0) + buttonRect.top + buttonRect.height / 2,
      }
      const session = cdp() as any

      function recordClick(event: MouseEvent) {
        documentClicks.push(event)
      }

      document.addEventListener('click', recordClick, true)

      try {
        await act(async () => {
          await session.send('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            ...buttonCenter,
          })
          await session.send('Input.dispatchMouseEvent', {
            type: 'mousePressed',
            ...buttonCenter,
            button: 'left',
            buttons: 1,
            clickCount: 1,
          })
        })

        await waitFor(() => {
          expect(screen.queryByTestId('popup')).not.toBe(null)
        })

        await act(async () => {
          await session.send('Input.dispatchMouseEvent', {
            type: 'mouseReleased',
            ...buttonCenter,
            button: 'left',
            buttons: 0,
            clickCount: 1,
          })
        })

        // The browser synthesizes the gesture's click asynchronously after
        // the release; wait for it instead of sleeping a fixed amount.
        await waitFor(() => {
          expect(documentClicks.some((event) => event.isTrusted)).toBe(true)
        })

        const trustedClick = documentClicks.find((event) => event.isTrusted)
        expect(trustedClick?.target).not.toBe(openButton)
        // The click must land outside the popup subtree so it is evaluated as
        // an outside press; a click inside the popup would be ignored for a
        // different reason and stop covering the press-observed guard.
        expect(screen.getByTestId('popup').contains(trustedClick?.target as Node)).toBe(false)
        expect(screen.queryByTestId('popup')).not.toBe(null)
        expect(openChangeSpy).not.toHaveBeenCalledWith(false, REASONS.outsidePress)

        // The guard must only suppress the gesture that opened the dialog. A
        // fresh press observed while open still dismisses — without this the
        // suite would stay green if the press were never recorded for trusted
        // input at all.
        await act(async () => {
          await session.send('Input.dispatchMouseEvent', {
            type: 'mousePressed',
            ...buttonCenter,
            button: 'left',
            buttons: 1,
            clickCount: 1,
          })
          await session.send('Input.dispatchMouseEvent', {
            type: 'mouseReleased',
            ...buttonCenter,
            button: 'left',
            buttons: 0,
            clickCount: 1,
          })
        })

        await waitFor(() => {
          expect(screen.queryByTestId('popup')).toBe(null)
        })
        expect(openChangeSpy).toHaveBeenCalledWith(false, REASONS.outsidePress)
      } finally {
        document.removeEventListener('click', recordClick, true)
      }
    },
  )

  dialogRootSharedTests({ parts: Dialog, popupRole: 'dialog' })

  // Not ported: Drawer (exercises DialogInteractions with `isDrawer` and passive-effect timing)
  it.skip('reports nested drawer counts before passive effects', async () => {})

  it('keeps trigger ownership when another trigger mounts while open', async () => {
    const Test = defineComponent(() => {
      let showSecondTrigger = $state(false)
      return () =>
        h(Dialog.Root, { modal: false }, () => [
          h(Dialog.Trigger, { id: 'trigger-1' }, () => 'Trigger 1'),
          showSecondTrigger ? h(Dialog.Trigger, { id: 'trigger-2' }, () => 'Trigger 2') : null,
          h(Dialog.Portal, null, () =>
            h(Dialog.Popup, null, () =>
              h('button', { onclick: () => (showSecondTrigger = true) }, 'Mount trigger 2'),
            ),
          ),
        ])
    })

    const { user } = await render(() => h(Test))
    const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })

    await user.click(trigger1)

    const popup = await screen.findByRole('dialog')
    const trigger1Controls = trigger1.getAttribute('aria-controls')

    expect(trigger1Controls).toBe(popup.getAttribute('id'))

    await user.click(screen.getByRole('button', { name: 'Mount trigger 2' }))

    const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
    expect(trigger1).toHaveAttribute('aria-expanded', 'true')
    expect(trigger1.getAttribute('aria-controls')).toBe(trigger1Controls)
    expect(trigger2).toHaveAttribute('aria-expanded', 'false')
    expect(trigger2).not.toHaveAttribute('aria-controls')
  })

  describe.for([
    { name: 'contained triggers', Component: ContainedTriggerDialog },
    { name: 'detached triggers', Component: DetachedTriggerDialog },
    { name: 'multiple detached triggers', Component: MultipleDetachedTriggersDialog },
  ])('when using $name', ({ Component: TestDialog }) => {
    it('rewires dismiss interactions after closing and reopening', async () => {
      const { user } = await render(() => h(TestDialog, { rootProps: { modal: false } }))

      const trigger = screen.getByTestId('trigger')

      await user.click(trigger)
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBe(null)
      })

      await user.keyboard('[Escape]')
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

    it('ARIA attributes', async () => {
      await render(() =>
        h(TestDialog, {
          rootProps: { modal: false, open: true },
          popupProps: {
            children: [
              h(Dialog.Title, null, () => 'title text'),
              h(Dialog.Description, null, () => 'description text'),
            ],
          },
          includeBackdrop: true,
        }),
      )

      const popup = screen.queryByRole('dialog')
      expect(popup).not.toBe(null)

      expect(screen.getByText('title text').getAttribute('id')).toBe(
        popup?.getAttribute('aria-labelledby'),
      )
      expect(screen.getByText('description text').getAttribute('id')).toBe(
        popup?.getAttribute('aria-describedby'),
      )
    })

    it('keeps accessible names and descriptions in sync when label parts change', async () => {
      const DynamicLabels = defineComponent(() => {
        let phase = $state(0)
        return () => [
          phase < 2 ? h(Dialog.Title, { key: `title-${phase}` }, () => `Title ${phase + 1}`) : null,
          phase < 2
            ? h(
                Dialog.Description,
                { key: `description-${phase}` },
                () => `Description ${phase + 1}`,
              )
            : null,
          h('button', { onclick: () => (phase += 1) }, 'Change labels'),
        ]
      })

      const { user } = await render(() =>
        h(TestDialog, {
          rootProps: { modal: false, open: true },
          popupProps: { children: h(DynamicLabels) },
        }),
      )

      const popup = screen.getByRole('dialog')
      const firstTitleId = screen.getByText('Title 1').getAttribute('id')
      const firstDescriptionId = screen.getByText('Description 1').getAttribute('id')

      expect(popup.getAttribute('aria-labelledby')).toBe(firstTitleId)
      expect(popup.getAttribute('aria-describedby')).toBe(firstDescriptionId)

      await user.click(screen.getByRole('button', { name: 'Change labels' }))

      const secondTitleId = screen.getByText('Title 2').getAttribute('id')
      const secondDescriptionId = screen.getByText('Description 2').getAttribute('id')

      await waitFor(() => {
        expect(popup.getAttribute('aria-labelledby')).toBe(secondTitleId)
      })
      await waitFor(() => {
        expect(popup.getAttribute('aria-describedby')).toBe(secondDescriptionId)
      })
      expect(secondTitleId).not.toBe(firstTitleId)
      expect(secondDescriptionId).not.toBe(firstDescriptionId)

      await user.click(screen.getByRole('button', { name: 'Change labels' }))

      await waitFor(() => {
        expect(popup).not.toHaveAttribute('aria-labelledby')
      })
      await waitFor(() => {
        expect(popup).not.toHaveAttribute('aria-describedby')
      })
    })

    describe('prop: onOpenChange', () => {
      it('reports no trigger when closing with an initial trigger id that is not mounted', async () => {
        const handleOpenChange = vi.fn()
        const actionsRef = { current: null as { close(): void; unmount(): void } | null }

        await render(() =>
          h(
            Dialog.Root,
            {
              actionsRef,
              defaultOpen: true,
              defaultTriggerId: 'missing-trigger',
              modal: false,
              onOpenChange: handleOpenChange,
            },
            () => h(Dialog.Portal, null, () => h(Dialog.Popup, null, () => 'Dialog')),
          ),
        )

        await act(async () => {
          actionsRef.current?.close()
        })

        expect(handleOpenChange.mock.calls.length).toBe(1)
        expect(handleOpenChange.mock.calls[0][0]).toBe(false)
        expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.imperativeAction)
        expect(handleOpenChange.mock.calls[0][1].trigger).toBe(undefined)
      })

      it('calls onOpenChange with the reason for change when user clicks backdrop while the modal dialog is open', async () => {
        const handleOpenChange = vi.fn()

        const { user } = await render(() =>
          h(TestDialog, { rootProps: { defaultOpen: true, onOpenChange: handleOpenChange } }),
        )

        await user.click(screen.getByRole('presentation', { hidden: true }))

        expect(handleOpenChange.mock.calls.length).toBe(1)
        expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
      })

      it('calls onOpenChange with the reason for change when user clicks outside while the non-modal dialog is open', async () => {
        const handleOpenChange = vi.fn()

        const { user } = await render(() =>
          h(TestDialog, {
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: false },
          }),
        )

        await user.click(document.body)

        expect(handleOpenChange.mock.calls.length).toBe(1)
        expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
      })

      describe.skipIf(isJSDOM)('clicks on user backdrop', () => {
        it('detects clicks on user backdrop', async () => {
          const handleOpenChange = vi.fn()

          const { user } = await render(() =>
            h(TestDialog, {
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange },
              popupProps: { style: { position: 'fixed', zIndex: 10 } },
              includeBackdrop: true,
            }),
          )

          await user.click(screen.getByTestId('backdrop'))

          expect(handleOpenChange.mock.calls.length).toBe(1)
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
        })

        it('does not change open state on non-main button clicks', async () => {
          const handleOpenChange = vi.fn()

          const { user } = await render(() =>
            h(TestDialog, {
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange },
              includeBackdrop: true,
            }),
          )

          const backdrop = screen.getByTestId('backdrop')
          await user.pointer([{ target: backdrop }, { keys: '[MouseRight]', target: backdrop }])

          expect(handleOpenChange.mock.calls.length).toBe(0)
        })
      })

      it('emits a single internal openchange when closing on Escape', async () => {
        const handleInternalOpenChange = vi.fn()
        const { user } = await render(() =>
          h(TestDialog, {
            rootProps: { defaultOpen: true },
            popupProps: {
              children: [
                h(DialogOpenChangeSpy, { onOpenChange: handleInternalOpenChange }),
                h('p', null, 'Dialog content'),
                h(Dialog.Close, null, () => 'Close'),
              ],
            },
          }),
        )

        await user.keyboard('[Escape]')
        await flushMicrotasks()

        expect(handleInternalOpenChange.mock.calls.length).toBe(1)
        expect(handleInternalOpenChange.mock.calls[0][0]).toMatchObject({
          open: false,
          reason: REASONS.escapeKey,
        })
      })

      it('does not emit internal openchange when an Escape close is canceled', async () => {
        const handleInternalOpenChange = vi.fn()
        const { user } = await render(() =>
          h(TestDialog, {
            rootProps: {
              defaultOpen: true,
              onOpenChange: (nextOpen: boolean, eventDetails: any) => {
                if (!nextOpen) {
                  eventDetails.cancel()
                }
              },
            },
            popupProps: {
              children: [
                h(DialogOpenChangeSpy, { onOpenChange: handleInternalOpenChange }),
                h('p', null, 'Dialog content'),
                h(Dialog.Close, null, () => 'Close'),
              ],
            },
          }),
        )

        await user.keyboard('[Escape]')
        await flushMicrotasks()

        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(handleInternalOpenChange.mock.calls.length).toBe(0)
      })
    })

    describe('prop: disablePointerDismissal', () => {
      it.each([
        { disablePointerDismissal: true, expectDismissed: false, outcome: 'does not close' },
        { disablePointerDismissal: false, expectDismissed: true, outcome: 'closes' },
        { disablePointerDismissal: undefined, expectDismissed: true, outcome: 'closes' },
      ])(
        '$outcome the dialog when clicking outside if disablePointerDismissal=$disablePointerDismissal',
        async ({ disablePointerDismissal, expectDismissed }) => {
          const handleOpenChange = vi.fn()

          await render(() =>
            h('div', { 'data-testid': 'outside' }, [
              h(TestDialog, {
                rootProps: {
                  defaultOpen: true,
                  onOpenChange: handleOpenChange,
                  disablePointerDismissal,
                  modal: false,
                },
              }),
            ]),
          )

          const outside = screen.getByTestId('outside')

          await fire('mouseDown', outside)
          await fireEvent.click(outside)
          expect(handleOpenChange.mock.calls.length === 1).toBe(expectDismissed)
          expect(screen.queryByRole('dialog') === null).toBe(expectDismissed)
        },
      )
    })

    describe('outside press event with backdrops', () => {
      it('uses intentional outside press with user backdrop (mouse): closes on click, not on mousedown', async () => {
        const handleOpenChange = vi.fn()

        await render(() =>
          h(TestDialog, {
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: false },
            includeBackdrop: true,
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
          h(TestDialog, {
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: true },
          }),
        )

        const internalBackdrop = screen.getByRole('presentation', { hidden: true })

        await fire('mouseDown', internalBackdrop)
        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(handleOpenChange.mock.calls.length).toBe(0)

        await fireEvent.click(internalBackdrop)
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(handleOpenChange.mock.calls.length).toBe(1)
      })

      it('closing via intentional outside press with user backdrop (modal=true): works when portaled into a shadow DOM', async () => {
        const handleOpenChange = vi.fn()

        const container = document.body.appendChild(document.createElement('div'))
        const shadowRoot = container.attachShadow({ mode: 'open' })

        await render(() =>
          h(TestDialog, {
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: true },
            portalProps: { container: shadowRoot },
            includeBackdrop: true,
          }),
        )

        const backdrop = shadowRoot.querySelector('[data-testid="backdrop"]') as HTMLElement

        await fireEvent.click(backdrop)
        await waitFor(() => {
          expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null)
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
            h(TestDialog, {
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: false },
              portalProps: { container: shadowRoot },
            }),
          ])

          const outsideButton = shadowRoot.querySelector('[data-testid="outside"]') as HTMLElement

          await fireEvent.click(outsideButton)

          await waitFor(() => {
            expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null)
          })

          expect(handleOpenChange.mock.calls.length).toBe(1)
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
        } finally {
          await act(async () => {
            host.remove()
          })
        }
      })

      it('closes when the outside press targets the document', async () => {
        const handleOpenChange = vi.fn()

        await render(() =>
          h(TestDialog, {
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: true },
          }),
        )

        await fireEvent.click(document)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(handleOpenChange.mock.calls.length).toBe(1)
        expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
      })

      it('suppresses only the click of a press that starts inside and ends on the document', async () => {
        const handleOpenChange = vi.fn()

        await render(() =>
          h(TestDialog, {
            rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: true },
          }),
        )

        const popup = screen.getByTestId('dialog-popup')

        await fire('pointerDown', popup, { pointerType: 'mouse', button: 0 })
        await fire('mouseDown', popup, { button: 0 })
        await fire('pointerUp', document, { pointerType: 'mouse', button: 0 })
        await fire('mouseUp', document, { button: 0 })
        await fireEvent.click(document)
        await flushMicrotasks()

        expect(screen.queryByRole('dialog')).not.toBe(null)
        expect(handleOpenChange.mock.calls.length).toBe(0)

        await fire('pointerDown', document, { pointerType: 'mouse', button: 0 })
        await fire('mouseDown', document, { button: 0 })
        await fire('pointerUp', document, { pointerType: 'mouse', button: 0 })
        await fire('mouseUp', document, { button: 0 })
        await fireEvent.click(document)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
      })

      it('closing via outside press: works when clicking outside the shadow root', async () => {
        const handleOpenChange = vi.fn()

        const host = document.body.appendChild(document.createElement('div'))
        const shadowRoot = host.attachShadow({ mode: 'open' })
        const container = document.createElement('div')
        shadowRoot.appendChild(container)

        try {
          await renderIn(container, () =>
            h(TestDialog, {
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: false },
              portalProps: { container: shadowRoot },
            }),
          )

          await fireEvent.click(document.body)

          await waitFor(() => {
            expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null)
          })

          expect(handleOpenChange.mock.calls.length).toBe(1)
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
        } finally {
          await act(async () => {
            host.remove()
          })
        }
      })

      it('closing via outside press: works for a modal dialog when clicking outside the shadow root', async () => {
        const handleOpenChange = vi.fn()

        const host = document.body.appendChild(document.createElement('div'))
        const shadowRoot = host.attachShadow({ mode: 'open' })
        const container = document.createElement('div')
        shadowRoot.appendChild(container)

        try {
          await renderIn(container, () =>
            h(TestDialog, {
              rootProps: { defaultOpen: true, onOpenChange: handleOpenChange, modal: true },
              portalProps: { container: shadowRoot },
            }),
          )

          await fireEvent.click(document.body)

          await waitFor(() => {
            expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null)
          })

          expect(handleOpenChange.mock.calls.length).toBe(1)
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
        } finally {
          await act(async () => {
            host.remove()
          })
        }
      })
    })

    it.skipIf(isJSDOM)('waits for the exit transition to finish before unmounting', async () => {
      const css = `
    .dialog {
      opacity: 0;
      transition: opacity 200ms;
    }
    .dialog[data-open] {
      opacity: 1;
    }
  `

      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

      const notifyTransitionEnd = vi.fn()

      const { setProps } = await render<{ open: boolean }>(
        (props) => [
          h('style', null, css),
          h(TestDialog, {
            rootProps: { open: props.open, modal: false },
            portalProps: { keepMounted: true },
            popupProps: {
              class: 'dialog',
              ontransitionend: notifyTransitionEnd,
              children: null,
            },
          }),
        ],
        { open: true },
      )

      await setProps({ open: false })
      expect(screen.queryByRole('dialog')).not.toBe(null)

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })

      expect(notifyTransitionEnd.mock.calls.length).toBe(1)
    })

    describe('prop: modal', () => {
      it('makes other interactive elements on the page inert when a modal dialog is open', async () => {
        await render(() => h(TestDialog, { rootProps: { defaultOpen: true, modal: true } }))

        expect(screen.getByRole('presentation', { hidden: true })).not.toBe(null)
      })

      it('does not make other interactive elements on the page inert when a non-modal dialog is open', async () => {
        await render(() => h(TestDialog, { rootProps: { defaultOpen: true, modal: false } }))

        expect(screen.queryByRole('presentation')).toBe(null)
      })

      it('should render an internal backdrop when `true`', async () => {
        const { user } = await render(() =>
          h('div', null, [
            h(TestDialog, { rootProps: { modal: true } }),
            h('button', null, 'Outside'),
          ]),
        )

        const trigger = screen.getByTestId('trigger')

        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const popup = screen.getByRole('dialog')

        // focus guard -> internal backdrop
        expect(popup.previousElementSibling?.previousElementSibling).toHaveAttribute(
          'role',
          'presentation',
        )
      })

      it('should not render an internal backdrop when `false`', async () => {
        const { user } = await render(() =>
          h('div', null, [
            h(TestDialog, { rootProps: { modal: false } }),
            h('button', null, 'Outside'),
          ]),
        )

        const trigger = screen.getByTestId('trigger')

        await user.click(trigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const popup = screen.getByRole('dialog')

        // focus guard -> internal backdrop
        expect(popup.previousElementSibling?.previousElementSibling).toBe(null)
      })
    })

    it('does not dismiss previous modal dialog when clicking new modal dialog', async () => {
      const App = defineComponent(() => {
        let openNested = $state(false)
        let openNested2 = $state(false)
        return () =>
          h('div', null, [
            h(
              TestDialog,
              live(() => ({
                triggerProps: { children: 'Open base' },
                popupProps: {
                  children: h('button', { onclick: () => (openNested = true) }, 'Open nested 1'),
                },
              })),
            ),
            h(
              TestDialog,
              live(() => ({
                rootProps: { open: openNested, onOpenChange: (v: boolean) => (openNested = v) },
                popupProps: {
                  children: h('button', { onclick: () => (openNested2 = true) }, 'Open nested 2'),
                },
              })),
            ),
            h(
              TestDialog,
              live(() => ({
                rootProps: { open: openNested2, onOpenChange: (v: boolean) => (openNested2 = v) },
                popupProps: { children: 'Final nested' },
              })),
            ),
          ])
      })

      const { user } = await render(() => h(App))

      const trigger = screen.getByRole('button', { name: 'Open base' })
      await user.click(trigger)

      const nestedButton1 = screen.getByRole('button', { name: 'Open nested 1' })
      await user.click(nestedButton1)

      const nestedButton2 = screen.getByRole('button', { name: 'Open nested 2' })
      await user.click(nestedButton2)

      const finalDialog = screen.getByText('Final nested')

      expect(finalDialog).not.toBe(null)
    })

    it('dismisses non-nested dialogs one by one', async () => {
      const App = defineComponent(() => {
        let openNested = $state(false)
        let openNested2 = $state(false)
        return () =>
          h('div', null, [
            h(
              TestDialog,
              live(() => ({
                triggerProps: { children: 'Open base' },
                popupProps: {
                  'data-testid': 'level-1',
                  children: h('button', { onclick: () => (openNested = true) }, 'Open nested 1'),
                },
              })),
            ),
            h(
              TestDialog,
              live(() => ({
                rootProps: { open: openNested, onOpenChange: (v: boolean) => (openNested = v) },
                popupProps: {
                  'data-testid': 'level-2',
                  children: h('button', { onclick: () => (openNested2 = true) }, 'Open nested 2'),
                },
              })),
            ),
            h(
              TestDialog,
              live(() => ({
                rootProps: { open: openNested2, onOpenChange: (v: boolean) => (openNested2 = v) },
                popupProps: { 'data-testid': 'level-3', children: 'Final nested' },
              })),
            ),
          ])
      })

      await render(() => h(App))

      const trigger = screen.getByRole('button', { name: 'Open base' })
      await fireEvent.click(trigger)

      const nestedButton1 = screen.getByRole('button', { name: 'Open nested 1' })
      await fireEvent.click(nestedButton1)

      const nestedButton2 = screen.getByRole('button', { name: 'Open nested 2' })
      await fireEvent.click(nestedButton2)

      const backdrops = Array.from(document.querySelectorAll('[role="presentation"]'))
      await fireEvent.click(backdrops[backdrops.length - 1])

      await waitFor(() => {
        expect(screen.queryByTestId('level-3')).toBe(null)
      })

      expect(screen.getByTestId('level-2')).toBeInTheDocument()
      expect(screen.getByTestId('level-1')).toBeInTheDocument()

      await fireEvent.click(backdrops[backdrops.length - 2])

      await waitFor(() => {
        expect(screen.queryByTestId('level-2')).toBe(null)
      })

      expect(screen.getByTestId('level-1')).toBeInTheDocument()

      await fireEvent.click(backdrops[backdrops.length - 3])

      await waitFor(() => {
        expect(screen.queryByTestId('level-1')).toBe(null)
      })
    })

    describe.skipIf(isJSDOM)('nested popups', () => {
      it('should not dismiss the dialog when dismissing outside a nested modal menu', async () => {
        const { user } = await render(() =>
          h(TestDialog, {
            popupProps: {
              children: h(Menu.Root, null, () => [
                h(Menu.Trigger, null, () => 'Open menu'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, { 'data-testid': 'menu-positioner' }, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Item')),
                  ),
                ),
              ]),
            },
          }),
        )

        const dialogTrigger = screen.getByRole('button', { name: 'Open' })
        await user.click(dialogTrigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const menuTrigger = screen.getByRole('button', { name: 'Open menu' })

        await user.click(menuTrigger)

        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })

        const menuPositioner = screen.getByTestId('menu-positioner')
        const menuInternalBackdrop = menuPositioner.previousElementSibling as HTMLElement

        await user.click(menuInternalBackdrop)

        await waitFor(() => {
          expect(screen.queryByRole('menu')).toBe(null)
        })
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        const dialogPopup = screen.getByTestId('dialog-popup')
        const dialogInternalBackdrop = dialogPopup.previousElementSibling
          ?.previousElementSibling as HTMLElement

        await user.click(dialogInternalBackdrop)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
      })

      // Not ported: Select
      it.skip('should not dismiss the dialog when dismissing outside a nested select popup', async () => {})

      it('should not close the parent menu when Escape is pressed in a nested dialog', async () => {
        const { user } = await render(() =>
          h(Menu.Root, null, () => [
            h(Menu.Trigger, null, () => 'Open menu'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () =>
                  h(TestDialog, {
                    triggerProps: { children: 'Open dialog' },
                    // The trigger vnode is the Menu.Item's `render` result, with the item's props
                    // merged in (React: `render={trigger}`).
                    triggerWrapper: (trigger: VNode) =>
                      h(Menu.Item, {
                        closeOnClick: false,
                        nativeButton: true,
                        render: ({ children: _children, ...props }: any) =>
                          h(trigger.type, { ...trigger.props, ...props }, trigger.children),
                      }),
                  }),
                ),
              ),
            ),
          ]),
        )

        const menuTrigger = screen.getByRole('button', { name: 'Open menu' })
        await user.click(menuTrigger)

        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })

        const dialogTrigger = screen.getByRole('menuitem', { name: 'Open dialog' })
        await user.click(dialogTrigger)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null)
        })

        await user.keyboard('[Escape]')

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
        await waitFor(() => {
          expect(screen.queryByRole('menu')).not.toBe(null)
        })
      })
    })

    describe.skipIf(isJSDOM)('pointerdown removal', () => {
      it('moves focus to the popup when a focused child is removed on pointerdown and outside press still dismisses', async () => {
        const Test = defineComponent(() => {
          let showButton = $state(true)
          return () =>
            h(
              TestDialog,
              live(() => ({
                rootProps: { defaultOpen: true, modal: 'trap-focus' },
                popupProps: {
                  children:
                    showButton &&
                    h(
                      'button',
                      {
                        'data-testid': 'remove',
                        onpointerdown: () => (showButton = false),
                      },
                      'Remove on pointer down',
                    ),
                },
              })),
            )
        })

        const { user } = await render(() => h(Test))

        const removeButton = screen.getByTestId('remove')
        await waitFor(() => {
          expect(removeButton).toHaveFocus()
        })
        await fire('pointerDown', removeButton)

        const popup = screen.getByTestId('dialog-popup')
        await waitFor(() => {
          expect(popup).toHaveFocus()
        })

        await user.click(document.body)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null)
        })
      })

      // Not ported: NumberField
      it.skip('dismisses on first outside click after NumberField scrub interaction (pointer lock path)', async () => {})
    })

    describe.skipIf(isJSDOM)('prop: onOpenChangeComplete', () => {
      it('waits for a restarted enter animation to finish', async () => {
        // The helpers' frame wait after each call would eat the 50ms animation this test depends on
        // (`harness.skipFrameWait`); React's `act` has no such wait. Assertions are upstream's.
        harness.skipFrameWait = true
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

        const onOpenChangeComplete = vi.fn()

        const Test = defineComponent(() => {
          const style = `
            @keyframes test-enter-a {
              from {
                opacity: 0;
              }
            }

            @keyframes test-enter-b {
              from {
                opacity: 0;
              }
            }

            .animation-test-indicator.animation-a[data-open] {
              animation: test-enter-a 50ms linear;
            }

            .animation-test-indicator.animation-b[data-open] {
              animation: test-enter-b 50ms linear;
            }
          `

          let open = $state(false)
          let variant = $state<'a' | 'b'>('a')

          return () =>
            h('div', null, [
              h('style', null, style),
              h('button', { onclick: () => (open = true) }, 'Open externally'),
              h(
                'button',
                { onclick: () => (variant = variant === 'a' ? 'b' : 'a') },
                'Swap animation',
              ),
              h(
                TestDialog,
                live(() => ({
                  rootProps: {
                    open: open,
                    onOpenChange: (v: boolean) => (open = v),
                    onOpenChangeComplete,
                  },
                  popupProps: {
                    class: `animation-test-indicator animation-${variant}`,
                  },
                })),
              ),
            ])
        })

        const { user } = await render(() => h(Test))

        const openButton = screen.getByText('Open externally')
        await user.click(openButton)

        const popup = screen.getByTestId('dialog-popup')
        await waitFor(() => {
          expect(popup.getAnimations().length).not.toBe(0)
        })

        const swapButton = screen.getByText('Swap animation')
        await user.click(swapButton)

        await flushMicrotasks()
        expect(onOpenChangeComplete.mock.calls.length).toBe(0)

        await waitFor(() => {
          expect(onOpenChangeComplete.mock.calls.length).toBe(1)
        })
        expect(onOpenChangeComplete.mock.calls[0][0]).toBe(true)
      })

      it('does not get called on open when dismissed during the enter animation', async () => {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

        const onOpenChangeComplete = vi.fn()

        const Test = defineComponent(() => {
          const style = `
            .animation-test-indicator {
              opacity: 0;
              transition: opacity 200ms linear;
            }

            .animation-test-indicator[data-open] {
              opacity: 1;
            }

            .animation-test-indicator[data-open][data-starting-style] {
              opacity: 0;
            }

            .animation-test-indicator[data-ending-style] {
              opacity: 0;
            }
          `

          let open = $state(false)

          return () =>
            h('div', null, [
              h('style', null, style),
              h('button', { onclick: () => (open = true) }, 'Open externally'),
              h(
                TestDialog,
                live(() => ({
                  rootProps: {
                    open: open,
                    onOpenChange: (v: boolean) => (open = v),
                    onOpenChangeComplete,
                  },
                  popupProps: { class: 'animation-test-indicator' },
                })),
              ),
            ])
        })

        const { user } = await render(() => h(Test))

        const openButton = screen.getByText('Open externally')
        await user.click(openButton)

        await waitFor(() => {
          expect(screen.queryByTestId('dialog-popup')).not.toBe(null)
        })

        const popup = screen.getByTestId('dialog-popup')
        await waitFor(() => {
          // A running animation implies at least one animation exists.
          expect(popup.getAnimations().some((anim) => anim.playState !== 'finished')).toBe(true)
        })

        await user.click(document.body)

        await waitFor(() => {
          expect(screen.queryByTestId('dialog-popup')).toBe(null)
        })

        expect(onOpenChangeComplete.mock.calls.length).toBe(1)
        expect(onOpenChangeComplete.mock.calls[0][0]).toBe(false)
      })
    })
  })

  it('does not close on a right-button outside press', async () => {
    const handleOpenChange = vi.fn()

    await render(() =>
      h('div', null, [
        h('button', { 'data-testid': 'outside' }, 'Outside'),
        h(
          Dialog.Root,
          { defaultOpen: true, modal: 'trap-focus', onOpenChange: handleOpenChange },
          () => h(Dialog.Portal, null, () => h(Dialog.Popup, null, () => 'Dialog')),
        ),
      ]),
    )

    await fire('pointerDown', screen.getByTestId('outside'), {
      bubbles: true,
      button: 2,
      pointerType: 'mouse',
    })

    await flushMicrotasks()

    expect(screen.getByRole('dialog')).not.toBe(null)
    expect(handleOpenChange.mock.calls.length).toBe(0)
  })

  it('closes one sibling dialog per Escape press when several open together', async () => {
    const siblingDialog = (name: string) =>
      h(Dialog.Root, { defaultOpen: true }, () =>
        h(Dialog.Portal, null, () =>
          h(Dialog.Popup, { 'data-testid': name }, () =>
            h(Dialog.Close, null, () => `Close ${name}`),
          ),
        ),
      )

    const { user } = await render(() => [
      siblingDialog('a'),
      siblingDialog('b'),
      siblingDialog('c'),
    ])

    await user.keyboard('[Escape]')
    await waitFor(() => {
      expect(screen.queryByTestId('c')).toBe(null)
    })
    expect(screen.queryByTestId('b')).not.toBe(null)

    await user.keyboard('[Escape]')
    await waitFor(() => {
      expect(screen.queryByTestId('b')).toBe(null)
    })
    expect(screen.queryByTestId('a')).not.toBe(null)

    await user.keyboard('[Escape]')
    await waitFor(() => {
      expect(screen.queryByTestId('a')).toBe(null)
    })
  })

  it('closes the newest sibling dialog on Escape after an older one remounts its popup', async () => {
    const test = ({ popupKey }: { popupKey: number }) => [
      h(Dialog.Root, { defaultOpen: true }, () =>
        h(Dialog.Portal, null, () =>
          h(Dialog.Popup, { key: popupKey, initialFocus: false, 'data-testid': 'a' }),
        ),
      ),
      h(Dialog.Root, { defaultOpen: true }, () =>
        h(Dialog.Portal, null, () => h(Dialog.Popup, { initialFocus: false, 'data-testid': 'b' })),
      ),
    ]

    // Neither popup takes focus, so the remount can't move it and Escape reaches the document.
    const { setProps, user } = await render<{ popupKey: number }>(test, { popupKey: 0 })
    const popupA = screen.getByTestId('a')

    await setProps({ popupKey: 1 })
    expect(screen.getByTestId('a')).not.toBe(popupA)
    expect(document.activeElement).toBe(document.body)

    await user.keyboard('[Escape]')
    await waitFor(() => {
      expect(screen.queryByTestId('b')).toBe(null)
    })
    expect(screen.queryByTestId('a')).not.toBe(null)
  })

  // Not ported: Popover
  it.skip('closes a popover opened during a nested dialog, not the parent, on Escape after the nested dialog closes', async () => {})

  describe('closed shadow root', () => {
    let host: HTMLElement
    let shadowRoot: ShadowRoot
    let container: HTMLElement

    beforeEach(() => {
      host = document.body.appendChild(document.createElement('div'))
      shadowRoot = host.attachShadow({ mode: 'closed' })
      container = shadowRoot.appendChild(document.createElement('div'))
    })

    afterEach(async () => {
      await act(async () => {
        host.remove()
      })
    })

    async function query(testId: string) {
      const selector = `[data-testid="${testId}"]`
      return waitFor(() => {
        const element = shadowRoot.querySelector(selector) ?? document.querySelector(selector)
        expect(element).not.toBe(null)
        return element as HTMLElement
      })
    }

    async function click(testId: string) {
      const element = await query(testId)
      // For trusted input, the browser flushes the microtask-scheduled update before the press
      // reaches the shadow host. React flushes it with `flushSync` in a shadow root listener;
      // Svelte does the same with its own `flushSync`.
      const flushUpdates = () => flushSync()
      shadowRoot.addEventListener('click', flushUpdates)
      try {
        element.click()
      } finally {
        shadowRoot.removeEventListener('click', flushUpdates)
      }
      await flushMicrotasks()
    }

    type PortalContainer = 'shadow root' | 'body' | undefined

    const resolveContainer = (target: PortalContainer) =>
      target && { 'shadow root': shadowRoot, body: document.body }[target]

    const nestedKinds = [
      {
        name: 'modal dialog',
        modal: true,
        render: (portalContainer: ShadowRoot | HTMLElement | undefined) =>
          h(Dialog.Root, null, () => [
            h(Dialog.Trigger, { 'data-testid': 'open-nested' }, () => 'Open nested'),
            h(Dialog.Portal, { container: portalContainer }, () => [
              h(Dialog.Backdrop),
              h(Dialog.Popup, { 'data-testid': 'nested' }, () =>
                h(Dialog.Close, { 'data-testid': 'close-nested' }, () => 'Close'),
              ),
            ]),
          ]),
      },
      {
        name: 'non-modal dialog',
        modal: false,
        render: (portalContainer: ShadowRoot | HTMLElement | undefined) =>
          h(Dialog.Root, { modal: false }, () => [
            h(Dialog.Trigger, { 'data-testid': 'open-nested' }, () => 'Open nested'),
            h(Dialog.Portal, { container: portalContainer }, () =>
              h(Dialog.Popup, { 'data-testid': 'nested' }, () =>
                h(Dialog.Close, { 'data-testid': 'close-nested' }, () => 'Close'),
              ),
            ),
          ]),
      },
    ]

    // `undefined` means the portal's default: the parent portal's node, else the body.
    const portalSetups: Array<{ outer: PortalContainer; nested: PortalContainer }> = [
      { outer: 'shadow root', nested: undefined },
      { outer: 'shadow root', nested: 'shadow root' },
      { outer: 'shadow root', nested: 'body' },
      { outer: undefined, nested: undefined },
      { outer: undefined, nested: 'shadow root' },
    ]

    describe.for(nestedKinds)('nested $name', (nestedKind) => {
      it.for(portalSetups)(
        'keeps the parent open on close (outer: $outer, nested: $nested)',
        async ({ outer, nested }) => {
          const handleOpenChange = vi.fn()

          await renderIn(container, () =>
            h(
              Dialog.Root,
              { defaultOpen: true, modal: nestedKind.modal, onOpenChange: handleOpenChange },
              () =>
                h(Dialog.Portal, { container: resolveContainer(outer) }, () => [
                  nestedKind.modal ? h(Dialog.Backdrop) : null,
                  h(Dialog.Popup, { 'data-testid': 'outer' }, () =>
                    nestedKind.render(resolveContainer(nested)),
                  ),
                ]),
            ),
          )

          await click('open-nested')
          await query('nested')

          await click('close-nested')

          expect(await query('outer')).not.toBe(null)
          expect(shadowRoot.querySelector('[data-testid="nested"]')).toBe(null)
          expect(document.querySelector('[data-testid="nested"]')).toBe(null)
          expect(handleOpenChange).not.toHaveBeenCalled()
        },
      )
    })

    // Not ported: AlertDialog
    describe.skip('nested alert dialog', () => {
      it.for(portalSetups)(
        'keeps the parent open on close (outer: $outer, nested: $nested)',
        async () => {},
      )
    })

    it('still dismisses on a press outside the popup', async () => {
      const handleOpenChange = vi.fn()

      await renderIn(container, () => [
        h('div', { 'data-testid': 'outside' }, 'Outside'),
        h(Dialog.Root, { defaultOpen: true, modal: false, onOpenChange: handleOpenChange }, () =>
          h(Dialog.Portal, { container: shadowRoot }, () =>
            h(Dialog.Popup, { 'data-testid': 'outer' }),
          ),
        ),
      ])

      await query('outer')
      await click('outside')

      expect(shadowRoot.querySelector('[data-testid="outer"]')).toBe(null)
      expect(handleOpenChange.mock.calls.length).toBe(1)
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
    })
  })

  describe.skipIf(isJSDOM)('touch outside press', () => {
    function createTouch(
      target: EventTarget,
      point: { clientX: number; clientY: number },
      identifier = 1,
    ) {
      return new Touch({ identifier, target, ...point })
    }

    // Simulates a finger tapping outside the dialog: a `touchstart`, a small
    // (~6px) `touchmove` that marks the press as a dismiss without crossing the
    // 10px threshold that would dismiss during the move itself, and a `touchend`
    // whose lifted point is reported in `changedTouches` (`touches` is empty),
    // mirroring real browsers.
    async function tapOutside(element: HTMLElement) {
      const start = { clientX: 50, clientY: 50 }
      const end = { clientX: 50, clientY: 56 }

      await fire('touchStart', element, {
        bubbles: true,
        touches: [createTouch(element, start)],
      })

      await fire('touchMove', element, {
        bubbles: true,
        touches: [createTouch(element, end)],
      })

      await fire('touchEnd', element, {
        bubbles: true,
        changedTouches: [createTouch(element, end)],
      })
    }

    async function expectClosesOnTouchTapOutside(modal: false | 'trap-focus') {
      const handleOpenChange = vi.fn()

      await render(() =>
        h('div', null, [
          h('button', { 'data-testid': 'outside' }, 'Outside'),
          h(Dialog.Root, { defaultOpen: true, modal, onOpenChange: handleOpenChange }, () =>
            h(Dialog.Portal, null, () => h(Dialog.Popup, null, () => 'Dialog')),
          ),
        ]),
      )

      expect(screen.queryByRole('dialog')).not.toBe(null)

      await tapOutside(screen.getByTestId('outside'))

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
    }

    const renderOutsideAndDialog = (handleOpenChange: () => void) =>
      render(() =>
        h('div', null, [
          h('button', { 'data-testid': 'outside' }, 'Outside'),
          h(Dialog.Root, { defaultOpen: true, modal: false, onOpenChange: handleOpenChange }, () =>
            h(Dialog.Portal, null, () => h(Dialog.Popup, null, () => 'Dialog')),
          ),
        ]),
      )

    it('closes a non-modal dialog without a backdrop', async () => {
      await expectClosesOnTouchTapOutside(false)
    })

    it('closes a trap-focus dialog without a backdrop', async () => {
      await expectClosesOnTouchTapOutside('trap-focus')
    })

    it('does not close when another touch is still active on touchend', async () => {
      const handleOpenChange = vi.fn()

      await renderOutsideAndDialog(handleOpenChange)

      const outside = screen.getByTestId('outside')
      const touch1Start = createTouch(outside, { clientX: 50, clientY: 50 })
      const touch2Start = createTouch(outside, { clientX: 70, clientY: 70 })
      const touch1End = createTouch(outside, { clientX: 50, clientY: 56 })

      await fire('touchStart', outside, {
        bubbles: true,
        touches: [touch1Start, touch2Start],
      })

      await fire('touchMove', outside, {
        bubbles: true,
        touches: [touch1End, touch2Start],
      })

      await fire('touchEnd', outside, {
        bubbles: true,
        changedTouches: [touch1End],
        touches: [touch2Start],
      })

      await flushMicrotasks()

      expect(screen.queryByRole('dialog')).not.toBe(null)
      expect(handleOpenChange.mock.calls.length).toBe(0)
    })

    it('does not close when two touches are lifted simultaneously on touchend', async () => {
      const handleOpenChange = vi.fn()

      await renderOutsideAndDialog(handleOpenChange)

      const outside = screen.getByTestId('outside')
      const touch1Start = createTouch(outside, { clientX: 50, clientY: 50 })
      const touch2Start = createTouch(outside, { clientX: 70, clientY: 70 })
      const touch1End = createTouch(outside, { clientX: 50, clientY: 56 })
      const touch2End = createTouch(outside, { clientX: 70, clientY: 76 })

      await fire('touchStart', outside, {
        bubbles: true,
        touches: [touch1Start, touch2Start],
      })

      await fire('touchMove', outside, {
        bubbles: true,
        touches: [touch1End, touch2End],
      })

      await fire('touchEnd', outside, {
        bubbles: true,
        changedTouches: [touch1End, touch2End],
        touches: [],
      })

      await flushMicrotasks()

      expect(screen.queryByRole('dialog')).not.toBe(null)
      expect(handleOpenChange.mock.calls.length).toBe(0)
    })

    it('does not close when multiple touches move past the drag dismissal threshold', async () => {
      const handleOpenChange = vi.fn()

      await renderOutsideAndDialog(handleOpenChange)

      const outside = screen.getByTestId('outside')
      const touch1Start = createTouch(outside, { clientX: 50, clientY: 50 })
      const touch2Start = createTouch(outside, { clientX: 70, clientY: 70 }, 2)
      const touch1Move = createTouch(outside, { clientX: 50, clientY: 70 })
      const touch2Move = createTouch(outside, { clientX: 70, clientY: 90 }, 2)

      await fire('touchStart', outside, {
        bubbles: true,
        touches: [touch1Start, touch2Start],
      })

      await fire('touchMove', outside, {
        bubbles: true,
        touches: [touch1Move, touch2Move],
      })

      await flushMicrotasks()

      expect(screen.queryByRole('dialog')).not.toBe(null)
      expect(handleOpenChange.mock.calls.length).toBe(0)
    })

    it('closes as soon as a single touch moves past the drag dismissal threshold', async () => {
      const handleOpenChange = vi.fn()

      await renderOutsideAndDialog(handleOpenChange)

      const outside = screen.getByTestId('outside')
      const touchStart = createTouch(outside, { clientX: 50, clientY: 50 })
      const touchMove = createTouch(outside, { clientX: 50, clientY: 70 })

      await fire('touchStart', outside, {
        bubbles: true,
        touches: [touchStart],
      })

      await fire('touchMove', outside, {
        bubbles: true,
        touches: [touchMove],
      })

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
      expect(handleOpenChange.mock.calls.length).toBe(1)
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress)
    })
  })

  describe('external scroll lock handoff', () => {
    afterEach(() => {
      document.documentElement.removeAttribute('style')
      document.body.removeAttribute('style')
      document.body.removeAttribute('data-scroll-locked')
    })

    // Each entry reproduces a real third-party locker's exact DOM mechanism. Their cleanup is
    // deferred past our own deferred lock, which is what an exit animation does in practice.
    describe.skipIf(isJSDOM)('when a third-party overlay is still unlocking', () => {
      describe.for([
        {
          name: 'react-remove-scroll, via an attribute and a stylesheet',
          lock: () => {
            const style = document.createElement('style')
            style.textContent = 'body[data-scroll-locked]{overflow:hidden!important;}'
            document.head.appendChild(style)
            document.body.setAttribute('data-scroll-locked', '1')
            return () => {
              style.remove()
              document.body.removeAttribute('data-scroll-locked')
            }
          },
        },
        {
          name: 'silk-hq, via the <body> overflow shorthand',
          lock: () => {
            document.body.style.setProperty('overflow', 'hidden')
            return () => document.body.style.removeProperty('overflow')
          },
        },
        {
          name: 'Ariakit, via <html> overflow longhands',
          lock: () => {
            const { style } = document.documentElement
            style.setProperty('scrollbar-gutter', 'stable')
            style.setProperty('overflow-x', 'hidden')
            style.setProperty('overflow-y', 'hidden')
            return () => {
              style.removeProperty('scrollbar-gutter')
              style.removeProperty('overflow-x')
              style.removeProperty('overflow-y')
            }
          },
        },
      ])('$name', ({ lock }) => {
        it('keeps the page locked until it takes over, and unlocks on close', async () => {
          let timeoutId: ReturnType<typeof setTimeout> | undefined
          const App = defineComponent(() => {
            let open = $state(false)
            onMount(() => () => clearTimeout(timeoutId))

            return () => [
              h(
                'button',
                {
                  onclick: () => {
                    const unlock = lock()
                    clearTimeout(timeoutId)
                    timeoutId = setTimeout(unlock, 200)
                    open = true
                  },
                },
                'Open dialog',
              ),
              h(Dialog.Root, { open: open, onOpenChange: (v: boolean) => (open = v) }, () =>
                h(Dialog.Portal, null, () =>
                  h(Dialog.Popup, null, () => h(Dialog.Close, null, () => 'Close dialog')),
                ),
              ),
            ]
          })

          await render(() => h(App))
          expect(`initial: ${isPageLocked()}`).toBe('initial: false')

          await fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }))
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null)
          })

          // Spans the external unlock at 200ms: there must be no gap where the page scrolls.
          for (const at of [0, 120, 260, 400]) {
            // eslint-disable-next-line no-await-in-loop
            await act(async () => {
              await wait(at === 0 ? 0 : 140)
            })
            expect(`t${at}: ${isPageLocked()}`).toBe(`t${at}: true`)
          }

          await fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null)
          })
          await waitFor(() => {
            expect(`after close: ${isPageLocked()}`).toBe('after close: false')
          })
        })
      })
    })

    it('locks immediately when an external <body> lock cannot affect the page', async () => {
      // <html> owns the viewport scroll, so `overflow: hidden` on <body> leaves the page
      // scrollable and must not be mistaken for an effective lock.
      document.documentElement.style.overflowY = 'scroll'
      document.body.style.overflowY = 'hidden'

      await render(() =>
        h(Dialog.Root, { defaultOpen: true }, () =>
          h(Dialog.Portal, null, () =>
            h(Dialog.Popup, null, () => h(Dialog.Close, null, () => 'Close dialog')),
          ),
        ),
      )

      // Flush the scroll locker's deferred lock, scheduled on a 0ms timeout.
      await act(async () => {
        await wait(0)
      })

      expect(hasOwnScrollLock(document)).toBe(true)

      await fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
      await waitFor(() => {
        expect(hasOwnScrollLock(document)).toBe(false)
      })
    })
  })

  it.skipIf(isJSDOM)(
    'returns focus to the menu trigger when a detached dialog trigger unmounts',
    async () => {
      const MenuDialog = defineComponent(() => {
        const dialogHandle = Dialog.createHandle()

        return () => [
          h(Menu.Root, null, () => [
            h(Menu.Trigger, null, () => 'Open menu'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () =>
                  h(
                    Menu.Item,
                    {
                      // The part's own `children` snippet cannot be forwarded to a component vnode, so
                      // the trigger gets the same text directly.
                      render: ({ children: _children, ...props }: any) =>
                        h(Dialog.Trigger, { ...props, handle: dialogHandle }, () => 'Open dialog'),
                      nativeButton: true,
                    },
                    () => 'Open dialog',
                  ),
                ),
              ),
            ),
          ]),
          h(Dialog.Root, { handle: dialogHandle }, () =>
            h(Dialog.Portal, null, () => h(Dialog.Popup, null, () => 'Dialog content')),
          ),
        ]
      })

      const { user } = await render(() => h(MenuDialog))

      const menuTrigger = screen.getByRole('button', { name: 'Open menu' })
      await user.click(menuTrigger)

      const menu = await screen.findByRole('menu')
      await waitFor(() => {
        expect(menu).toHaveFocus()
      })

      const dialogTrigger = await screen.findByRole('menuitem', { name: 'Open dialog' })
      await user.click(dialogTrigger)

      await screen.findByRole('dialog')
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBe(null)
      })

      await user.keyboard('[Escape]')

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
      await waitFor(() => {
        expect(menuTrigger).toHaveFocus()
      })
    },
  )

  // Not ported: ScrollArea
  it.skip('keeps focus trapped when dialog content contains a non-scrollable scroll area', async () => {})

  // Not ported: AlertDialog
  it.skip('returns focus into the dialog when a close confirmation opened by an outside press closes', async () => {})

  // Not ported: AlertDialog
  it.skip('does not leak a non-modal popup field into an unrelated dialog return focus', async () => {})
})

// The viewport takes its overflow from <html>, falling back to <body> when <html> doesn't
// establish its own scroll container. Whichever one propagates decides if the user can scroll.
function isPageLocked() {
  const html = document.documentElement
  const { overflow, overflowX, overflowY } = getComputedStyle(html)
  const htmlScrolls = /auto|scroll|overlay|hidden|clip/.test(overflow + overflowY + overflowX)
  return /hidden|clip/.test(getComputedStyle(htmlScrolls ? html : document.body).overflowY)
}

// When <html> is the viewport scroller, Base UI hides its overflow to lock the page. An external
// <body> lock never touches <html>, so this distinguishes a lock Base UI applied itself from one
// it is still waiting to take over.
function hasOwnScrollLock(doc: Document) {
  return doc.documentElement.style.overflowX === 'hidden'
}

const DialogOpenChangeSpy = defineComponent((props) => {
  const store = useDialogRootContext()
  function handleOpenChange(details: { open: boolean; reason: string | null | undefined }) {
    props.onOpenChange(details)
  }
  onMount(() => {
    store.context.events.on('openchange', handleOpenChange)
    return () => {
      store.context.events.off('openchange', handleOpenChange)
    }
  })
  return () => null
})

/**
 * A component created with `defineComponent` runs its setup once, with the props of its first
 * render. React and Vue pass the latest props on every render, so the props that depend on
 * reactive state are passed as getters: reading them inside the render function tracks the state.
 */
function live(read: () => Record<string, any>): Record<string, any> {
  return new Proxy(
    {},
    {
      get: (_target, key) => read()[key as string],
      has: (_target, key) => key in read(),
      ownKeys: () => Reflect.ownKeys(read()),
      getOwnPropertyDescriptor: (_target, key) => ({
        configurable: true,
        enumerable: true,
        value: read()[key as string],
      }),
    },
  )
}

const ContainedTriggerDialog = defineComponent((props) => {
  return () => {
    const {
      rootProps,
      triggerProps,
      portalProps,
      popupProps,
      omitTrigger = false,
      includeBackdrop = false,
      triggerWrapper = (trigger: VNode) => trigger,
    } = props
    const { children: triggerChildren, ...restTriggerProps } = triggerProps ?? {}
    const { children: popupChildren, ...restPopupProps } = popupProps ?? {}
    const { children: portalChildren, ...restPortalProps } = portalProps ?? {}

    return h(Dialog.Root, rootProps ?? {}, () => [
      !omitTrigger
        ? triggerWrapper(
            h(
              Dialog.Trigger,
              { 'data-testid': 'trigger', ...restTriggerProps },
              () => triggerChildren ?? 'Open',
            ),
          )
        : null,
      h(
        Dialog.Portal,
        restPortalProps,
        () =>
          portalChildren ?? [
            includeBackdrop
              ? h(Dialog.Backdrop, {
                  'data-testid': 'backdrop',
                  style: { position: 'fixed', zIndex: 10, inset: 0 },
                })
              : null,
            h(
              Dialog.Popup,
              {
                'data-testid': 'dialog-popup',
                style: { position: 'fixed', zIndex: 10 },
                ...restPopupProps,
              },
              () =>
                popupChildren ?? [
                  h('p', null, 'Dialog content'),
                  h(Dialog.Close, null, () => 'Close'),
                ],
            ),
          ],
      ),
    ])
  }
})

const DetachedTriggerDialog = defineComponent((props) => {
  const dialogHandle = Dialog.createHandle()
  return () => {
    const { children: triggerChildren, ...restTriggerProps } = props.triggerProps ?? {}
    const triggerWrapper = props.triggerWrapper ?? ((trigger: VNode) => trigger)
    return [
      triggerWrapper(
        h(
          Dialog.Trigger,
          { 'data-testid': 'trigger', ...restTriggerProps, handle: dialogHandle },
          () => triggerChildren ?? 'Open',
        ),
      ),
      h(
        ContainedTriggerDialog,
        live(() => ({
          ...props,
          rootProps: { ...props.rootProps, handle: dialogHandle },
          omitTrigger: true,
        })),
      ),
    ]
  }
})

const MultipleDetachedTriggersDialog = defineComponent((props) => {
  const dialogHandle = Dialog.createHandle()
  return () => {
    const { children: triggerChildren, ...restTriggerProps } = props.triggerProps ?? {}
    const triggerWrapper = props.triggerWrapper ?? ((trigger: VNode) => trigger)
    return [
      triggerWrapper(
        h(
          Dialog.Trigger,
          { 'data-testid': 'trigger', ...restTriggerProps, handle: dialogHandle },
          () => triggerChildren ?? 'Open',
        ),
      ),
      h(Dialog.Trigger, { 'data-testid': 'trigger-2', handle: dialogHandle }, () => 'Open another'),
      h(
        ContainedTriggerDialog,
        live(() => ({
          ...props,
          rootProps: { ...props.rootProps, handle: dialogHandle },
          omitTrigger: true,
        })),
      ),
    ]
  }
})
