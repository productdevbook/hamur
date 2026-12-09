import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Fragment, defineComponent, h, markRaw, ref } from 'vue'
import { AlertDialog } from '../../src/alert-dialog'
import { useDialogRootContext } from '../../src/dialog'
import { dialogRootSharedTests } from './dialogRootSharedTests'
import { detachedTriggersConformanceTests } from './detachedTriggersConformanceTests'
import { popupConformanceTests } from './popupConformanceTests'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

const text = (value: string) => () => value

/** Reads the store state that makes a dialog an alert dialog (React: `useDialogRootContext`). */
const AlertDialogState = defineComponent({
  inheritAttrs: false,
  setup(_props, { attrs }) {
    const store = useDialogRootContext()
    return () =>
      h('div', {
        ...attrs,
        'data-modal': String(store.select('modal')),
        'data-disable-pointer-dismissal': String(store.select('disablePointerDismissal')),
        'data-role': store.select('role'),
      })
  },
})

describe('<AlertDialog.Root />', () => {
  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  popupConformanceTests({
    createComponent: (props) =>
      h(AlertDialog.Root, props.root as any, () => [
        h(AlertDialog.Trigger, props.trigger as any, text('Open dialog')),
        h(AlertDialog.Portal, props.portal as any, () =>
          h(AlertDialog.Popup, props.popup as any, text('Dialog')),
        ),
      ]),
    triggerMouseAction: 'click',
    expectedPopupRole: 'alertdialog',
    expectedAriaHasPopupValue: 'dialog',
  })

  dialogRootSharedTests({ parts: AlertDialog as any, popupRole: 'alertdialog' })

  detachedTriggersConformanceTests({
    // Handles that travel through reactive test props must not be proxied by Vue (as in
    // DialogRoot.detached-triggers.test.ts).
    createHandle: () => markRaw(AlertDialog.createHandle()),
    Root: AlertDialog.Root,
    Trigger: AlertDialog.Trigger,
    Portal: AlertDialog.Portal,
    Popup: AlertDialog.Popup,
    Close: AlertDialog.Close,
    openInteractions: ['click'],
    ariaExpanded: true,
    throwOnMissingTrigger: false,
  })

  it('ARIA attributes', async () => {
    await render(() =>
      h(AlertDialog.Root, { open: true }, () => [
        h(AlertDialog.Trigger),
        h(AlertDialog.Portal, null, () => [
          h(AlertDialog.Backdrop),
          h(AlertDialog.Popup, null, () => [
            h(AlertDialog.Title, null, text('title text')),
            h(AlertDialog.Description, null, text('description text')),
          ]),
        ]),
      ]),
    )

    const popup = screen.queryByRole('alertdialog')
    expect(popup).not.toBe(null)

    expect(screen.getByText('title text').getAttribute('id')).toBe(
      popup?.getAttribute('aria-labelledby'),
    )
    expect(screen.getByText('description text').getAttribute('id')).toBe(
      popup?.getAttribute('aria-describedby'),
    )
  })

  it('synchronizes trigger ARIA attributes when initially open with a handle', async () => {
    const handle = AlertDialog.createHandle()

    await render(() =>
      h(AlertDialog.Root, { handle, defaultOpen: true, defaultTriggerId: 'trigger' }, () => [
        h(AlertDialog.Trigger, { id: 'trigger' }, text('Open')),
        h(AlertDialog.Portal, null, () => h(AlertDialog.Popup, null, text('Dialog'))),
      ]),
    )

    const trigger = screen.getByText('Open')
    const popup = screen.getByRole('alertdialog')

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))
  })

  it('synchronizes detached trigger ARIA attributes when initially open with a handle', async () => {
    const handle = AlertDialog.createHandle()

    await render(() =>
      h(Fragment, [
        h(AlertDialog.Trigger, { handle, id: 'trigger' }, text('Open')),
        h(AlertDialog.Root, { handle, defaultOpen: true, defaultTriggerId: 'trigger' }, () =>
          h(AlertDialog.Portal, null, () => h(AlertDialog.Popup, null, text('Dialog'))),
        ),
      ]),
    )

    const trigger = screen.getByText('Open')
    const popup = screen.getByRole('alertdialog')

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))
    expect(handle.isOpen).toBe(true)
  })

  it('does not re-render inactive detached triggers when the popup opens and closes', async () => {
    const handle = AlertDialog.createHandle()
    const bystander = { renders: 0 }

    const { user } = await render(() =>
      h('div', [
        h(AlertDialog.Trigger, { handle, id: 'trigger-1' }, text('Trigger 1')),
        h(
          AlertDialog.Trigger,
          {
            handle,
            id: 'trigger-2',
            render: (props: any) => {
              bystander.renders += 1
              return h('button', props)
            },
          },
          text('Trigger 2'),
        ),
        h(AlertDialog.Root, { handle }, () =>
          h(AlertDialog.Portal, null, () =>
            h(AlertDialog.Popup, { 'data-testid': 'popup' }, () =>
              h(AlertDialog.Close, null, text('Close')),
            ),
          ),
        ),
      ]),
    )

    const trigger = screen.getByRole('button', { name: 'Trigger 1' })

    async function openAndClose() {
      await user.click(trigger)
      expect(await screen.findByTestId('popup')).not.toBe(null)
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await user.click(screen.getByRole('button', { name: 'Close' }))
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    }

    bystander.renders = 0
    await openAndClose()
    await openAndClose()
    expect(bystander.renders).toBe(0)
  })

  it('renders a viewport', async () => {
    await render(() =>
      h(AlertDialog.Root, { open: true }, () =>
        h(AlertDialog.Portal, null, () =>
          h(AlertDialog.Viewport, { 'data-testid': 'viewport' }, () =>
            h(AlertDialog.Popup, null, text('Dialog')),
          ),
        ),
      ),
    )

    expect(screen.getByTestId('viewport')).toContain(screen.getByRole('alertdialog'))
  })

  describe('prop: onOpenChange', () => {
    it('does not close when the backdrop is clicked', async () => {
      const handleOpenChange = vi.fn()

      const { user } = await render(() =>
        h(AlertDialog.Root, { defaultOpen: true, onOpenChange: handleOpenChange }, () => [
          h(AlertDialog.Trigger, null, text('Open')),
          h(AlertDialog.Portal, null, () =>
            h(AlertDialog.Popup, null, () => h(AlertDialog.Close, null, text('Close'))),
          ),
        ]),
      )

      await user.click(screen.getByRole('presentation', { hidden: true }))

      expect(handleOpenChange.mock.calls.length).toBe(0)
      expect(screen.queryByRole('alertdialog')).not.toBe(null)
    })

    it('keeps the trigger data-popup-open attribute and handle.isOpen when a controlled close is vetoed', async () => {
      const handle = AlertDialog.createHandle()

      const TestCase = defineComponent({
        setup() {
          const open = ref(false)
          return () =>
            h(
              AlertDialog.Root,
              {
                handle,
                open: open.value,
                onOpenChange: (nextOpen: boolean) => {
                  if (nextOpen) {
                    open.value = true
                  }
                },
              },
              () => [
                h(AlertDialog.Trigger, null, text('Open')),
                h(AlertDialog.Portal, null, () =>
                  h(AlertDialog.Popup, null, () => [
                    h(AlertDialog.Title, null, text('Confirm')),
                    h(AlertDialog.Close, null, text('Cancel')),
                  ]),
                ),
              ],
            )
        },
      })

      const { user } = await render(() => h(TestCase))

      const trigger = screen.getByRole('button', { name: 'Open' })
      await user.click(trigger)

      await screen.findByRole('alertdialog')
      expect(trigger).toHaveAttribute('data-popup-open')
      expect(handle.isOpen).toBe(true)

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(screen.getByRole('alertdialog')).toHaveAttribute('data-open')
      expect(trigger).toHaveAttribute('data-popup-open')
      expect(handle.isOpen).toBe(true)
    })
  })

  describe('handle-backed roots', () => {
    it('rewires the trigger and keeps pointer dismissal disabled after the root remounts while open', async () => {
      const testDialog = AlertDialog.createHandle()

      const App = defineComponent({
        setup() {
          const mounted = ref(true)
          return () =>
            h('div', [
              h(AlertDialog.Trigger, { handle: testDialog, id: 'trigger' }, text('Trigger')),
              !mounted.value
                ? h(
                    'button',
                    { type: 'button', onClick: () => (mounted.value = true) },
                    'Remount root',
                  )
                : null,
              mounted.value
                ? h(AlertDialog.Root, { handle: testDialog }, () =>
                    h(AlertDialog.Portal, null, () =>
                      h(AlertDialog.Popup, null, () => [
                        'Alert dialog content',
                        h(
                          'button',
                          { type: 'button', onClick: () => (mounted.value = false) },
                          'Unmount root',
                        ),
                      ]),
                    ),
                  )
                : null,
            ])
        },
      })

      const { user } = await render(() => h(App))
      const trigger = screen.getByRole('button', { name: 'Trigger' })

      await user.click(trigger)

      let popup = await screen.findByRole('alertdialog')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))

      await user.click(
        Array.from(popup.querySelectorAll('button')).find(
          (button) => button.textContent === 'Unmount root',
        )!,
      )
      expect(screen.queryByRole('alertdialog')).toBe(null)

      await user.click(screen.getByRole('button', { name: 'Remount root' }))
      expect(screen.queryByRole('alertdialog')).toBe(null)

      await user.click(trigger)

      popup = await screen.findByRole('alertdialog')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))

      await user.click(screen.getByRole('presentation', { hidden: true }))
      await flush()

      expect(screen.queryByRole('alertdialog')).not.toBe(null)
      expect(testDialog.isOpen).toBe(true)
    })

    it('enforces alert dialog state for handle-backed roots', async () => {
      const handle = AlertDialog.createHandle()

      const { user } = await render(() =>
        h(Fragment, [
          h(AlertDialog.Trigger, { handle }, text('Open')),
          h(AlertDialog.Root, { handle }, () => [
            h(AlertDialogState, { 'data-testid': 'alert-dialog-state' }),
            h(AlertDialog.Portal, null, () => h(AlertDialog.Popup, null, text('Content'))),
          ]),
        ]),
      )

      expect(screen.getByTestId('alert-dialog-state')).toHaveAttribute('data-modal', 'true')
      expect(screen.getByTestId('alert-dialog-state')).toHaveAttribute(
        'data-disable-pointer-dismissal',
        'true',
      )
      expect(screen.getByTestId('alert-dialog-state')).toHaveAttribute('data-role', 'alertdialog')

      await user.click(screen.getByRole('button', { name: 'Open' }))

      expect(await screen.findByRole('alertdialog')).not.toBe(null)
      expect(handle.isOpen).toBe(true)

      await user.click(screen.getByRole('presentation', { hidden: true }))
      await flush()

      expect(screen.queryByRole('alertdialog')).not.toBe(null)
      expect(handle.isOpen).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('modality', () => {
    it('makes other interactive elements on the page inert when a modal dialog is open', async () => {
      await render(() =>
        h(AlertDialog.Root, { defaultOpen: true }, () => [
          h(AlertDialog.Trigger, null, text('Open Dialog')),
          h(AlertDialog.Portal, null, () =>
            h(AlertDialog.Popup, null, () => h(AlertDialog.Close, null, text('Close Dialog'))),
          ),
        ]),
      )

      expect(screen.getByRole('presentation', { hidden: true })).not.toBe(null)
    })
  })
})
