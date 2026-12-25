import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, flushMicrotasks, screen, waitFor } from '@mui/internal-test-utils'
import {
  createRenderer,
  detachedTriggersConformanceTests,
  enterWithMouse,
  isJSDOM,
  isScrollLocked,
  popupConformanceTests,
  popupFocusPropsTests,
  positionerConformanceTests,
  waitSingleFrame,
} from '#test-utils'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/warn'
import { tick } from '../neutral/timing'
import {
  CANCEL_WARNING,
  Controlled,
  DESCRIPTION,
  Hideable,
  InDialog,
  InMenu,
  NAME_WARNING,
  PENDING_PARTS,
  Popconfirm,
  Rows,
  Scene,
  TITLE,
  byTestId,
  cancel,
  changes,
  collectWarnings,
  confirm,
  deferred,
  openWith,
  popup,
  ported,
  press,
  queryPopup,
  queryTestId,
  thenable,
  trackThrown,
  trackUnhandledRejections,
  trigger,
  waitForClosed,
  waitForOpen,
} from './fixtures'
import type { Controls } from './fixtures'

const PARTS = [
  'Root',
  'Trigger',
  'Portal',
  'Positioner',
  'Popup',
  'Arrow',
  'Title',
  'Description',
  'Cancel',
  'Confirm',
]

const SPACE = ' '

/**
 * The shared suite closes a popup that a button outside it opened and expects focus back on that
 * button, which a modal Popup does not give (it hides the button). Its multi-trigger cases run
 * non-modal; the default modal is covered by "prop: handle" and "prop: modal".
 */
function NonModalRoot(props: Record<string, any>) {
  return <Popconfirm.Root modal={false} {...props} />
}

/** The popup of the shared suite has no Title; a name keeps its development warning out of it. */
function NamedPopup(props: Record<string, any>) {
  return <Popconfirm.Popup aria-label="Confirmation" {...props} />
}

/** Presses Tab until focus is out of the Popup, or the Popup has closed. */
async function tabOut(user: { tab(): Promise<void> }) {
  for (
    let attempt = 0;
    attempt < 3 && queryPopup()?.contains(document.activeElement);
    attempt += 1
  ) {
    await user.tab()
  }
}

function useFakeTimeouts() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

describe.skipIf(!ported)('<Popconfirm />', () => {
  const { render, renderToString } = createRenderer()

  beforeEach(() => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = true
  })

  /**
   * Confirm is pressed and its `onConfirm` returns a promise the test settles: the Popconfirm is
   * open and pending, and `onOpenChange` has been cleared of the open.
   */
  async function pendingScene(scene: Record<string, any> = {}) {
    const gate = deferred()
    const onConfirm = vi.fn((_details: any) => gate.promise)
    const onOpenChange = vi.fn()
    const view = await render(
      <Scene {...scene} rootProps={{ onConfirm, onOpenChange, ...scene.rootProps }} />,
    )
    await openWith(view.user)
    await press(view.user, confirm())
    await waitFor(() => {
      expect(confirm()).toHaveAttribute('data-pending')
    })
    onOpenChange.mockClear()
    return { ...view, gate, onConfirm, onOpenChange, details: () => onConfirm.mock.calls[0][0] }
  }

  describe('Popover conformance', () => {
    popupConformanceTests({
      createComponent: (props) => (
        <Popconfirm.Root {...props.root}>
          <Popconfirm.Trigger {...props.trigger}>Open</Popconfirm.Trigger>
          <Popconfirm.Portal {...props.portal}>
            <Popconfirm.Positioner>
              <Popconfirm.Popup {...props.popup}>
                <Popconfirm.Title>Popup</Popconfirm.Title>
                <Popconfirm.Cancel>Cancel</Popconfirm.Cancel>
              </Popconfirm.Popup>
            </Popconfirm.Positioner>
          </Popconfirm.Portal>
        </Popconfirm.Root>
      ),
      render,
      triggerMouseAction: 'click',
      expectedPopupRole: 'alertdialog',
      expectedAriaHasPopupValue: 'dialog',
    })

    // A Title would put its margin outside the sized Popup, which the suite measures.
    positionerConformanceTests({
      render,
      defaultCollisionAvoidance: 'popup',
      createComponent: ({ root, trigger: triggerProps, positioner, popup: popupProps }) => (
        <Popconfirm.Root {...root}>
          <Popconfirm.Trigger {...triggerProps} render={<div />} nativeButton={false}>
            Trigger
          </Popconfirm.Trigger>
          <Popconfirm.Portal>
            <Popconfirm.Positioner {...positioner}>
              <Popconfirm.Popup aria-label="Popup" {...popupProps}>
                <Popconfirm.Cancel>Cancel</Popconfirm.Cancel>
              </Popconfirm.Popup>
            </Popconfirm.Positioner>
          </Popconfirm.Portal>
        </Popconfirm.Root>
      ),
    })

    detachedTriggersConformanceTests({
      render,
      createHandle: () => Popconfirm?.createHandle(),
      Root: NonModalRoot,
      Trigger: Popconfirm?.Trigger,
      Portal: Popconfirm?.Portal,
      Positioner: Popconfirm?.Positioner,
      Popup: NamedPopup,
      Close: Popconfirm?.Cancel,
      openInteractions: ['click'],
      ariaExpanded: true,
      throwOnMissingTrigger: true,
    })

    // The default for `initialFocus` is Cancel (row 9), which the suite's first half rules out;
    // the cases of that half that hold are written under "initial focus".
    popupFocusPropsTests({
      render,
      initialFocus: false,
      createComponent: ({ children, ...focusProps }) => (
        <Popconfirm.Root>
          <Popconfirm.Trigger>Open</Popconfirm.Trigger>
          <Popconfirm.Portal>
            <Popconfirm.Positioner>
              <Popconfirm.Popup {...focusProps}>
                <Popconfirm.Title>Popup</Popconfirm.Title>
                {children}
                <Popconfirm.Cancel>Close</Popconfirm.Cancel>
              </Popconfirm.Popup>
            </Popconfirm.Positioner>
          </Popconfirm.Portal>
        </Popconfirm.Root>
      ),
    })
  })

  describe('parts', () => {
    it.each(PARTS.map((name) => ({ name })))('exports $name', ({ name }) => {
      expect(Popconfirm[name]).toBeDefined()
    })

    it.each(['Backdrop', 'Viewport', 'Close'].map((name) => ({ name })))(
      'has no $name part',
      ({ name }) => {
        expect(Popconfirm[name]).toBeUndefined()
      },
    )

    it('creates a handle with createHandle', () => {
      const handle = Popconfirm.createHandle()
      expect(typeof handle.open).toBe('function')
      expect(typeof handle.close).toBe('function')
      expect(handle.isOpen).toBe(false)
    })
  })

  describe('markup', () => {
    it('renders the Trigger as a closed button with aria-haspopup dialog and aria-expanded false', async () => {
      await render(<Scene />)

      expect(trigger().tagName).toBe('BUTTON')
      expect(trigger()).toHaveAttribute('type', 'button')
      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(trigger()).not.toHaveAttribute('data-popup-open')
      expect(queryPopup()).toBe(null)
    })

    it('renders the Popup as an alertdialog named by the Title and described by the Description', async () => {
      await render(<Scene rootProps={{ defaultOpen: true }} />)

      const dialog = screen.getByRole('alertdialog', { name: TITLE })
      expect(dialog).toBe(popup())
      expect(dialog).toHaveAttribute('tabindex', '-1')
      expect(dialog).toHaveAccessibleDescription(DESCRIPTION)
      const title = byTestId('title')
      const description = byTestId('description')
      expect(title.tagName).toBe('H2')
      expect(description.tagName).toBe('P')
      expect(dialog).toHaveAttribute('aria-labelledby', title.id)
      expect(dialog).toHaveAttribute('aria-describedby', description.id)
      expect(byTestId('positioner')).toHaveAttribute('role', 'presentation')
    })

    it.each([
      { name: 'the Title', scene: { title: false, popupProps: { 'aria-label': 'Delete' } } },
      { name: 'the Description', scene: { description: false } },
    ])(
      'leaves out the attribute that names $name when that part is not rendered',
      async ({ scene }) => {
        await render(<Scene {...scene} rootProps={{ defaultOpen: true }} />)

        expect(popup().hasAttribute('aria-labelledby')).toBe(scene.title !== false)
        expect(popup().hasAttribute('aria-describedby')).toBe(scene.description !== false)
      },
    )

    it.each([{ modal: true }, { modal: 'trap-focus' }, { modal: false }])(
      'writes no aria-modal with modal $modal',
      async ({ modal }) => {
        await render(<Scene rootProps={{ defaultOpen: true, modal }} />)

        expect(popup()).toHaveAttribute('role', 'alertdialog')
        expect(popup()).not.toHaveAttribute('aria-modal')
      },
    )

    it('renders Cancel and Confirm as buttons and the Title, Description, Cancel and Confirm with only their children', async () => {
      await render(
        <Popconfirm.Root defaultOpen>
          <Popconfirm.Trigger>Open</Popconfirm.Trigger>
          <Popconfirm.Portal>
            <Popconfirm.Positioner>
              <Popconfirm.Popup aria-label="Empty">
                <Popconfirm.Title data-testid="title" />
                <Popconfirm.Description data-testid="description" />
                <Popconfirm.Cancel data-testid="cancel" />
                <Popconfirm.Confirm data-testid="confirm" />
              </Popconfirm.Popup>
            </Popconfirm.Positioner>
          </Popconfirm.Portal>
        </Popconfirm.Root>,
      )

      for (const id of ['title', 'description', 'cancel', 'confirm']) {
        expect(byTestId(id).textContent).toBe('')
      }
      for (const id of ['cancel', 'confirm']) {
        expect(byTestId(id).tagName).toBe('BUTTON')
        expect(byTestId(id)).toHaveAttribute('type', 'button')
      }
    })

    it('writes data-popup-open on the Trigger and data-open on the Positioner and Popup while open', async () => {
      const { user } = await render(<Scene />)
      expect(trigger()).not.toHaveAttribute('data-popup-open')

      await openWith(user)

      expect(trigger()).toHaveAttribute('data-popup-open')
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(byTestId('positioner')).toHaveAttribute('data-open')
      expect(popup()).toHaveAttribute('data-open')
      expect(popup()).not.toHaveAttribute('data-closed')
    })

    it('writes data-closed in place of data-open on the Positioner and Popup of a closed, kept-mounted Popconfirm', async () => {
      const { user } = await render(<Scene portalProps={{ keepMounted: true }} />)
      await openWith(user)

      await user.keyboard('{Escape}')

      await waitFor(() => {
        expect(popup()).toHaveAttribute('data-closed')
      })
      expect(byTestId('positioner')).toHaveAttribute('data-closed')
      expect(popup()).not.toHaveAttribute('data-open')
      expect(byTestId('positioner')).not.toHaveAttribute('data-open')
    })
  })

  describe('opening', () => {
    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: SPACE },
    ])('opens with a $name key press on the Trigger, with trigger-press', async ({ key }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange }} />)
      await act(async () => {
        trigger().focus()
      })
      expect(queryPopup()).toBe(null)

      await user.keyboard(key)

      await waitForOpen()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
    })

    it('closes with trigger-press on a second press of the Trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange }} />)
      await openWith(user)

      await press(user, trigger())

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:trigger-press'])
    })

    describe('without a press', () => {
      useFakeTimeouts()

      it('opens nothing when the pointer enters the Trigger, even with openOnHover and no delay given', async () => {
        const onOpenChange = vi.fn()
        await render(
          <Scene
            triggerProps={{ openOnHover: true, delay: 0, closeDelay: 0 }}
            rootProps={{ onOpenChange }}
          />,
        )

        enterWithMouse(trigger())
        await tick(1000)

        expect(queryPopup()).toBe(null)
        expect(trigger()).toHaveAttribute('aria-expanded', 'false')
        expect(onOpenChange).not.toHaveBeenCalled()
      })

      it('opens nothing when the Trigger receives focus', async () => {
        const onOpenChange = vi.fn()
        await render(<Scene rootProps={{ onOpenChange }} />)

        await act(async () => {
          trigger().focus()
        })
        await tick(1000)

        expect(trigger()).toHaveFocus()
        expect(queryPopup()).toBe(null)
        expect(onOpenChange).not.toHaveBeenCalled()
      })
    })
  })

  describe('prop: modal', () => {
    it('cycles Tab and Shift+Tab between Cancel and Confirm while open by default', async () => {
      const { user } = await render(<Scene />)
      await openWith(user)
      expect(cancel()).toHaveFocus()

      await user.tab()
      expect(confirm()).toHaveFocus()
      await user.tab()
      expect(cancel()).toHaveFocus()
      await user.tab({ shift: true })
      expect(confirm()).toHaveFocus()
    })

    it('lets Tab leave the Popup with modal false', async () => {
      const { user } = await render(<Scene rootProps={{ modal: false }} />)
      await openWith(user)
      await user.tab()
      expect(confirm()).toHaveFocus()

      await user.tab()

      expect(byTestId('after')).toHaveFocus()
    })

    it('hides the page from assistive technology but not the Trigger or the Popup while open by default', async () => {
      const { user } = await render(<Scene />)
      expect(byTestId('after')).not.toHaveAttribute('aria-hidden')

      await openWith(user)

      await waitFor(() => {
        expect(byTestId('after')).toHaveAttribute('aria-hidden', 'true')
      })
      expect(byTestId('before')).toHaveAttribute('aria-hidden', 'true')
      expect(trigger()).not.toHaveAttribute('aria-hidden')
      expect(popup()).not.toHaveAttribute('aria-hidden')
    })

    it('exposes the page again when it closes', async () => {
      const { user } = await render(<Scene />)
      await openWith(user)
      await waitFor(() => {
        expect(byTestId('after')).toHaveAttribute('aria-hidden', 'true')
      })

      await user.keyboard('{Escape}')

      await waitForClosed()
      await waitFor(() => {
        expect(byTestId('after')).not.toHaveAttribute('aria-hidden')
      })
      expect(byTestId('before')).not.toHaveAttribute('aria-hidden')
    })

    it('hides nothing with modal false', async () => {
      const { user } = await render(<Scene rootProps={{ modal: false }} />)

      await openWith(user)

      expect(byTestId('after')).not.toHaveAttribute('aria-hidden')
      expect(byTestId('before')).not.toHaveAttribute('aria-hidden')
    })

    it('leaves the page scrollable by default and locks it with modal true', async () => {
      const first = await render(<Scene />)
      await openWith(first.user)
      expect(isScrollLocked()).toBe(false)
      first.unmount()

      const second = await render(<Scene rootProps={{ modal: true }} />)
      await openWith(second.user)

      await waitFor(() => {
        expect(isScrollLocked()).toBe(true)
      })
    })
  })

  describe('initial focus', () => {
    it('focuses Cancel and not Confirm when opened', async () => {
      const { user } = await render(<Scene field />)

      await openWith(user)

      expect(cancel()).toHaveFocus()
      expect(confirm()).not.toHaveFocus()
      expect(byTestId('field')).not.toHaveFocus()
    })

    it('focuses the Popup when no Cancel is rendered', async () => {
      collectWarnings()
      const { user } = await render(<Scene cancel={false} field />)

      await press(user, trigger())
      await waitForOpen()

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      expect(confirm()).not.toHaveFocus()
    })

    it('focuses Cancel when opened with the keyboard', async () => {
      const { user } = await render(<Scene />)
      await act(async () => {
        trigger().focus()
      })

      await user.keyboard('{Enter}')

      await waitFor(() => {
        expect(cancel()).toHaveFocus()
      })
    })

    it('focuses the element of a ref given as initialFocus instead of Cancel', async () => {
      const fieldRef = { current: null }
      const { user } = await render(
        <Scene field fieldRef={fieldRef} popupProps={{ initialFocus: fieldRef }} />,
      )

      await press(user, trigger())

      await waitFor(() => {
        expect(byTestId('field')).toHaveFocus()
      })
    })

    it.each([
      { name: 'an element', returns: () => byTestId('field'), focused: 'field' },
      { name: 'true', returns: () => true, focused: 'cancel' },
      { name: 'null', returns: () => null, focused: 'cancel' },
    ])(
      'focuses $focused when initialFocus is a function returning $name',
      async ({ returns, focused }) => {
        const initialFocus = vi.fn((_type: string) => returns())
        const { user } = await render(<Scene field popupProps={{ initialFocus }} />)

        await press(user, trigger())

        await waitFor(() => {
          expect(byTestId(focused)).toHaveFocus()
        })
        expect(initialFocus).toHaveBeenCalledTimes(1)
        expect(initialFocus).toHaveBeenCalledWith('mouse')
      },
    )

    it('passes keyboard to an initialFocus function when opened with the keyboard', async () => {
      const initialFocus = vi.fn((_type: string) => byTestId('field'))
      const { user } = await render(<Scene field popupProps={{ initialFocus }} />)
      await act(async () => {
        trigger().focus()
      })

      await user.keyboard('{Enter}')

      await waitFor(() => {
        expect(byTestId('field')).toHaveFocus()
      })
      expect(initialFocus).toHaveBeenCalledWith('keyboard')
    })

    it.each([
      { name: 'false', initialFocus: false },
      { name: 'a function returning undefined', initialFocus: () => undefined },
    ])('leaves focus on the Trigger when initialFocus is $name', async ({ initialFocus }) => {
      const { user } = await render(<Scene field popupProps={{ initialFocus }} />)

      await press(user, trigger())
      await waitForOpen()
      await act(() => waitSingleFrame())

      expect(trigger()).toHaveFocus()
    })
  })

  describe('Cancel', () => {
    it('closes with cancel-press, returns focus to the Trigger and does not call onConfirm', async () => {
      const onOpenChange = vi.fn()
      const onConfirm = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange, onConfirm }} />)
      await openWith(user)

      await press(user, cancel())

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:cancel-press'])
      expect(onConfirm).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
    })

    it('has no onCancel: a Cancel press is reported through onOpenChange only', async () => {
      const onCancel = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onCancel, onOpenChange }} />)
      await openWith(user)

      await press(user, cancel())

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:cancel-press'])
      expect(onCancel).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: SPACE },
    ])('closes with cancel-press on a $name key press while focused', async ({ key }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange }} />)
      await openWith(user)
      expect(cancel()).toHaveFocus()

      await user.keyboard(key)

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:cancel-press'])
    })

    it('does nothing when disabled, and writes disabled and data-disabled', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Scene
          cancelProps={{ disabled: true }}
          popupProps={{ initialFocus: false }}
          rootProps={{ onOpenChange }}
        />,
      )
      await press(user, trigger())
      await waitForOpen()

      expect(cancel()).toBeDisabled()
      expect(cancel()).toHaveAttribute('data-disabled')
      fireEvent.click(cancel())
      await flushMicrotasks()

      expect(queryPopup()).not.toBe(null)
      expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
    })
  })

  describe('dismissing when nothing is pending', () => {
    it('closes with escape-key on Escape', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange }} />)
      await openWith(user)

      await user.keyboard('{Escape}')

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:escape-key'])
    })

    it.each([
      {
        name: 'a press outside',
        rootProps: {},
        dismiss: (user: any) => user.click(byTestId('after')),
        reason: 'outside-press',
      },
      {
        name: 'a press on the Trigger',
        rootProps: {},
        dismiss: (user: any) => user.click(trigger()),
        reason: 'trigger-press',
      },
      {
        name: 'focus moving out with modal false',
        rootProps: { modal: false },
        dismiss: tabOut,
        reason: 'focus-out',
      },
    ])('closes with $reason on $name', async ({ rootProps, dismiss, reason }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ ...rootProps, onOpenChange }} />)
      await openWith(user)

      await dismiss(user)

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', `false:${reason}`])
    })

    it('closes only the Popconfirm on Escape when it is inside a Dialog, and the Dialog on the next one', async () => {
      const { user } = await render(<InDialog />)
      await openWith(user)

      await user.keyboard('{Escape}')

      await waitForClosed()
      expect(queryTestId('dialog-popup')).not.toBe(null)
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(queryTestId('dialog-popup')).toBe(null)
      })
    })

    it('closes only the Popconfirm on a press elsewhere in the Dialog it is inside', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<InDialog rootProps={{ onOpenChange }} />)
      await openWith(user)

      await user.click(byTestId('dialog-button'))

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:outside-press'])
      expect(queryTestId('dialog-popup')).not.toBe(null)
    })

    it.skipIf(isJSDOM)(
      'opens from a menu item with the menu open, and closes before the menu on Escape',
      async () => {
        const { user } = await render(<InMenu />)
        await waitFor(() => {
          expect(queryTestId('menu-popup')).not.toBe(null)
        })

        await press(user, trigger())
        await waitForOpen()
        expect(queryTestId('menu-popup')).not.toBe(null)

        await user.keyboard('{Escape}')
        await waitForClosed()
        expect(queryTestId('menu-popup')).not.toBe(null)

        await user.keyboard('{Escape}')
        await waitFor(() => {
          expect(queryTestId('menu-popup')).toBe(null)
        })
      },
    )
  })

  describe('Confirm', () => {
    it('writes no aria-disabled, data-pending or disabled before it is pressed', async () => {
      const { user } = await render(<Scene />)
      await openWith(user)

      expect(confirm()).not.toHaveAttribute('aria-disabled')
      expect(confirm()).not.toHaveAttribute('disabled')
      for (const id of PENDING_PARTS) {
        expect(byTestId(id)).not.toHaveAttribute('data-pending')
      }
    })

    it('calls onConfirm once, then closes with confirm-press, passing the details of the press', async () => {
      const calls: string[] = []
      const seen: { aborted?: boolean } = {}
      const onConfirm = vi.fn((details: any) => {
        calls.push('confirm')
        seen.aborted = details.signal.aborted
      })
      const onOpenChange = vi.fn((open: boolean) => {
        calls.push(`open:${open}`)
      })
      const { user } = await render(
        <Scene triggerProps={{ payload: 'row-9' }} rootProps={{ onConfirm, onOpenChange }} />,
      )
      await openWith(user)
      calls.length = 0

      await press(user, confirm())

      await waitForClosed()
      expect(onConfirm).toHaveBeenCalledTimes(1)
      expect(calls).toEqual(['confirm', 'open:false'])
      const details = onConfirm.mock.calls[0][0]
      expect(details.reason).toBe('confirm-press')
      expect(details.event.type).toBe('click')
      expect(details.trigger).toBe(trigger())
      expect(details.payload).toBe('row-9')
      expect(details.isCanceled).toBe(false)
      expect(typeof details.cancel).toBe('function')
      expect(typeof details.signal.addEventListener).toBe('function')
      expect(seen.aborted).toBe(false)
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:confirm-press'])
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: SPACE },
    ])('calls onConfirm on a $name key press while focused', async ({ key }) => {
      const onConfirm = vi.fn()
      const { user } = await render(<Scene rootProps={{ onConfirm }} />)
      await openWith(user)
      await user.tab()
      expect(confirm()).toHaveFocus()

      await user.keyboard(key)

      await waitForClosed()
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    it('closes with confirm-press when there is no onConfirm', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ onOpenChange }} />)
      await openWith(user)

      await press(user, confirm())

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:confirm-press'])
    })

    it.each([
      { name: 'undefined', value: undefined },
      { name: 'false', value: false },
      { name: 'a string', value: 'done' },
      // oxlint-disable-next-line unicorn/no-thenable -- a then that is not a function is not a thenable
      { name: 'an object whose then is not a function', value: { then: 1 } },
    ])('closes with confirm-press when onConfirm returns $name', async ({ value }) => {
      const onOpenChange = vi.fn()
      const onConfirm = vi.fn(() => value)
      const { user } = await render(<Scene rootProps={{ onOpenChange, onConfirm }} />)
      await openWith(user)

      await press(user, confirm())

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:confirm-press'])
    })

    it('stays open when onConfirm calls details.cancel(), and reports isCanceled', async () => {
      const seen: { canceled?: boolean; before?: boolean } = {}
      const onOpenChange = vi.fn()
      const onConfirm = vi.fn((details: any) => {
        seen.before = details.isCanceled
        details.cancel()
        seen.canceled = details.isCanceled
      })
      const { user } = await render(<Scene rootProps={{ onOpenChange, onConfirm }} />)
      await openWith(user)

      await press(user, confirm())
      await flushMicrotasks()

      expect(onConfirm).toHaveBeenCalledTimes(1)
      expect(seen).toEqual({ before: false, canceled: true })
      expect(queryPopup()).not.toBe(null)
      expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
      expect(confirm()).not.toHaveAttribute('data-pending')
    })

    it('does nothing when disabled, and writes disabled and data-disabled', async () => {
      const onConfirm = vi.fn()
      const { user } = await render(
        <Scene confirmProps={{ disabled: true }} rootProps={{ onConfirm }} />,
      )
      await openWith(user)

      expect(confirm()).toBeDisabled()
      expect(confirm()).toHaveAttribute('data-disabled')
      fireEvent.click(confirm())
      await flushMicrotasks()

      expect(onConfirm).not.toHaveBeenCalled()
      expect(queryPopup()).not.toBe(null)
    })

    it('ignores a press once the popup has closed but is still mounted', async () => {
      const onConfirm = vi.fn()
      const { user } = await render(
        <Scene portalProps={{ keepMounted: true }} rootProps={{ onConfirm }} />,
      )
      await openWith(user)
      await press(user, confirm())
      await waitFor(() => {
        expect(popup()).toHaveAttribute('data-closed')
      })
      expect(onConfirm).toHaveBeenCalledTimes(1)

      fireEvent.click(confirm())
      await flushMicrotasks()

      expect(onConfirm).toHaveBeenCalledTimes(1)
    })
  })

  describe('pending', () => {
    it('keeps the popup open and marks Popup, Cancel and Confirm with data-pending when onConfirm returns a promise', async () => {
      const gate = deferred()
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Scene rootProps={{ onConfirm: () => gate.promise, onOpenChange }} />,
      )
      await openWith(user)
      for (const id of PENDING_PARTS) {
        expect(byTestId(id)).not.toHaveAttribute('data-pending')
      }

      await press(user, confirm())

      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })
      for (const id of PENDING_PARTS) {
        expect(byTestId(id)).toHaveAttribute('data-pending')
      }
      expect(queryPopup()).not.toBe(null)
      expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
    })

    it('sets aria-disabled on Confirm but never the disabled attribute, and not on Cancel', async () => {
      const { gate } = await pendingScene()

      expect(confirm()).toHaveAttribute('aria-disabled', 'true')
      expect(confirm()).not.toHaveAttribute('disabled')
      expect(confirm()).not.toHaveAttribute('data-disabled')
      expect(cancel()).not.toHaveAttribute('aria-disabled')
      expect(cancel()).not.toHaveAttribute('disabled')
      await act(async () => gate.resolve())
      await waitForClosed()
    })

    it('keeps focus on Confirm while pending', async () => {
      const { gate } = await pendingScene()

      expect(confirm()).toHaveFocus()
      await act(async () => gate.resolve())
      await waitForClosed()
    })

    it('adds no aria-busy and no live region', async () => {
      const { gate } = await pendingScene()

      expect(document.querySelectorAll('[aria-busy], [aria-live], [role="status"]')).toHaveLength(0)
      await act(async () => gate.resolve())
      await waitForClosed()
    })

    it('ignores a second press of Confirm by pointer or keyboard while pending', async () => {
      const { user, gate, onConfirm } = await pendingScene()

      await press(user, confirm())
      await user.keyboard('{Enter}')
      await user.keyboard(SPACE)
      await flushMicrotasks()

      expect(onConfirm).toHaveBeenCalledTimes(1)
      await act(async () => gate.resolve())
      await waitForClosed()
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    it('closes with confirm-press when the promise fulfils, and reports no unhandled rejection', async () => {
      const unhandled = trackUnhandledRejections()
      const { gate, onOpenChange } = await pendingScene()

      await act(async () => gate.resolve())

      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['false:confirm-press'])
      await flushMicrotasks()
      expect(unhandled).toEqual([])
    })

    it('settles through a thenable that is not a promise', async () => {
      const gate = thenable()
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Scene rootProps={{ onConfirm: () => gate.value, onOpenChange }} />,
      )
      await openWith(user)

      await press(user, confirm())

      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })
      expect(queryPopup()).not.toBe(null)
      await act(async () => gate.settle())
      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:confirm-press'])
    })

    it.each([
      { name: 'before it returns', early: true },
      { name: 'while it is pending', early: false },
    ])(
      'stays open, ends the pending state and lets Confirm run again when details.cancel() is called $name and the promise fulfils',
      async ({ early }) => {
        const first = deferred()
        const second = deferred()
        const queue = [first, second]
        const seen: { details?: any } = {}
        const onOpenChange = vi.fn()
        const onConfirm = vi.fn((details: any) => {
          seen.details ??= details
          if (early) {
            details.cancel()
          }
          return queue.shift()!.promise
        })
        const { user } = await render(<Scene rootProps={{ onConfirm, onOpenChange }} />)
        await openWith(user)
        await press(user, confirm())
        await waitFor(() => {
          expect(confirm()).toHaveAttribute('data-pending')
        })
        if (!early) {
          seen.details.cancel()
        }

        await act(async () => first.resolve())

        await waitFor(() => {
          expect(confirm()).not.toHaveAttribute('data-pending')
        })
        expect(confirm()).not.toHaveAttribute('aria-disabled')
        expect(queryPopup()).not.toBe(null)
        expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
        await press(user, confirm())
        expect(onConfirm).toHaveBeenCalledTimes(2)
      },
    )

    it('gives a render function of Confirm the pending state', async () => {
      const gate = deferred()
      const { user } = await render(
        <Scene
          rootProps={{ onConfirm: () => gate.promise }}
          confirmProps={{
            render: (props: any, state: any) => (
              <button {...props}>{state.pending ? 'Deleting' : 'Delete'}</button>
            ),
          }}
        />,
      )
      await openWith(user)
      expect(confirm()).toHaveTextContent('Delete')

      await press(user, confirm())

      await waitFor(() => {
        expect(confirm()).toHaveTextContent('Deleting')
      })
      await act(async () => gate.resolve())
      await waitForClosed()
    })
  })

  describe('dismissing while pending', () => {
    it('keeps the original trigger when a different row is pressed during confirmation', async () => {
      const handle = Popconfirm.createHandle()
      const gate = deferred()
      const { user } = await render(
        <div>
          <Popconfirm.Trigger handle={handle} data-testid="other">
            Other row
          </Popconfirm.Trigger>
          <Scene handle={handle} rootProps={{ modal: false, onConfirm: () => gate.promise }} />
        </div>,
      )
      await openWith(user)
      await press(user, confirm())
      await press(user, byTestId('other'))
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(byTestId('other')).toHaveAttribute('aria-expanded', 'false')
      await act(async () => gate.resolve())
      await waitForClosed()
    })

    const refused = [
      {
        name: 'a press outside',
        rootProps: {},
        dismiss: (user: any) => user.click(byTestId('after')),
      },
      {
        name: 'a press on the Trigger',
        rootProps: {},
        dismiss: (user: any) => user.click(trigger()),
      },
      {
        name: 'focus moving out with modal false',
        rootProps: { modal: false },
        dismiss: tabOut,
      },
    ]

    it.each(refused)(
      'keeps the popup open on $name, without calling onOpenChange or aborting the signal, and still closes when the promise fulfils',
      async ({ rootProps, dismiss }) => {
        const { user, gate, onOpenChange, details } = await pendingScene({ rootProps })

        await dismiss(user)
        await flushMicrotasks()

        expect(queryPopup()).not.toBe(null)
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(details().signal.aborted).toBe(false)
        expect(confirm()).toHaveAttribute('data-pending')
        await act(async () => gate.resolve())
        await waitForClosed()
        expect(changes(onOpenChange)).toEqual(['false:confirm-press'])
      },
    )

    const closers = [
      {
        name: 'Escape',
        reason: 'escape-key',
        close: ({ user }: any) => user.keyboard('{Escape}'),
      },
      {
        name: 'Cancel',
        reason: 'cancel-press',
        close: ({ user }: any) => press(user, cancel()),
      },
      {
        name: 'handle.close()',
        reason: 'imperative-action',
        close: ({ handle }: any) =>
          act(async () => {
            handle.close()
          }),
      },
      {
        name: 'actionsRef.current.close()',
        reason: 'imperative-action',
        close: ({ actionsRef }: any) =>
          act(async () => {
            actionsRef.current.close()
          }),
      },
    ]

    it.each(closers)(
      'closes on $name with $reason, aborts the signal and ignores the promise fulfilling after',
      async ({ close, reason }) => {
        const handle = Popconfirm.createHandle()
        const actionsRef = { current: null as any }
        const view = await pendingScene({ handle, rootProps: { actionsRef } })
        expect(view.details().signal.aborted).toBe(false)

        await close({ user: view.user, handle, actionsRef })

        await waitForClosed()
        expect(changes(view.onOpenChange)).toEqual([`false:${reason}`])
        expect(view.details().signal.aborted).toBe(true)
        view.onOpenChange.mockClear()
        await act(async () => view.gate.resolve())
        await flushMicrotasks()
        expect(view.onOpenChange).not.toHaveBeenCalled()
        expect(queryPopup()).toBe(null)
      },
    )

    it('closes when the controlled open turns false, aborts the signal and ignores the promise fulfilling after', async () => {
      const controls: Controls = {}
      const gate = deferred()
      const onConfirm = vi.fn((_details: any) => gate.promise)
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Controlled controls={controls} rootProps={{ onConfirm, onOpenChange }} />,
      )
      await waitForOpen()
      await press(user, confirm())
      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })
      expect(onConfirm.mock.calls[0][0].signal.aborted).toBe(false)

      await act(async () => controls.close!())

      await waitForClosed()
      expect(onConfirm.mock.calls[0][0].signal.aborted).toBe(true)
      onOpenChange.mockClear()
      await act(async () => gate.resolve())
      await flushMicrotasks()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(queryPopup()).toBe(null)
    })

    it('aborts the signal when the Popconfirm is unmounted', async () => {
      const controls: Controls = {}
      const gate = deferred()
      const onConfirm = vi.fn((_details: any) => gate.promise)
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Hideable controls={controls} rootProps={{ onConfirm, onOpenChange }} />,
      )
      await openWith(user)
      await press(user, confirm())
      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })
      expect(onConfirm.mock.calls[0][0].signal.aborted).toBe(false)
      onOpenChange.mockClear()

      await act(async () => controls.hide!())

      await waitFor(() => {
        expect(queryTestId('gone')).not.toBe(null)
      })
      expect(onConfirm.mock.calls[0][0].signal.aborted).toBe(true)
      await act(async () => gate.resolve())
      await flushMicrotasks()
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('failure', () => {
    it('ends the pending state when the promise rejects, keeps the popup open and lets Confirm run again', async () => {
      trackUnhandledRejections()
      const first = deferred()
      const second = deferred()
      const queue = [first, second]
      const onOpenChange = vi.fn()
      const onConfirm = vi.fn(() => queue.shift()!.promise)
      const { user } = await render(<Scene rootProps={{ onConfirm, onOpenChange }} />)
      await openWith(user)
      await press(user, confirm())
      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })

      await act(async () => first.reject(new Error('Server said no')))

      await waitFor(() => {
        expect(confirm()).not.toHaveAttribute('data-pending')
      })
      for (const id of PENDING_PARTS) {
        expect(byTestId(id)).not.toHaveAttribute('data-pending')
      }
      expect(confirm()).not.toHaveAttribute('aria-disabled')
      expect(queryPopup()).not.toBe(null)
      expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
      await press(user, confirm())
      expect(onConfirm).toHaveBeenCalledTimes(2)
      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })
      await act(async () => second.resolve())
      await waitForClosed()
      expect(changes(onOpenChange)).toEqual(['true:trigger-press', 'false:confirm-press'])
    })

    it.each([
      { name: 'an error', reason: new Error('Server said no') },
      { name: 'a string', reason: 'Server said no' },
    ])('leaves the rejection with $name unhandled', async ({ reason }) => {
      const unhandled = trackUnhandledRejections()
      const gate = deferred()
      const { user } = await render(<Scene rootProps={{ onConfirm: () => gate.promise }} />)
      await openWith(user)
      await press(user, confirm())
      await waitFor(() => {
        expect(confirm()).toHaveAttribute('data-pending')
      })
      expect(unhandled).toEqual([])

      await act(async () => gate.reject(reason))
      await waitFor(() => {
        expect(confirm()).not.toHaveAttribute('data-pending')
      })
      await flushMicrotasks()

      expect(unhandled).toEqual([reason])
    })

    it('propagates a synchronous throw out of the press, keeps the popup open and sets no pending state', async () => {
      const error = new Error('Broke')
      const thrown = trackThrown(error)
      const onOpenChange = vi.fn()
      const onConfirm = vi.fn(() => {
        throw error
      })
      const { user } = await render(<Scene rootProps={{ onConfirm, onOpenChange }} />)
      await openWith(user)

      await press(user, confirm())
      await flushMicrotasks()

      expect(thrown).toEqual([error])
      expect(queryPopup()).not.toBe(null)
      for (const id of PENDING_PARTS) {
        expect(byTestId(id)).not.toHaveAttribute('data-pending')
      }
      expect(confirm()).not.toHaveAttribute('aria-disabled')
      expect(changes(onOpenChange)).toEqual(['true:trigger-press'])
      await press(user, confirm())
      await flushMicrotasks()
      expect(onConfirm).toHaveBeenCalledTimes(2)
      expect(thrown).toEqual([error, error])
    })
  })

  describe('prop: handle', () => {
    it('opens one Popconfirm from each detached Trigger, naming the row of the Trigger in the Title', async () => {
      const handle = Popconfirm.createHandle()
      const onOpenChange = vi.fn()
      const { user } = await render(<Rows handle={handle} onOpenChange={onOpenChange} />)

      await press(user, byTestId('row-3'))
      await waitForOpen()
      expect(byTestId('title')).toHaveTextContent('Delete row 3')
      expect(byTestId('row-3')).toHaveAttribute('data-popup-open')
      expect(byTestId('row-1')).not.toHaveAttribute('data-popup-open')
      await user.keyboard('{Escape}')
      await waitForClosed()

      await press(user, byTestId('row-1'))
      await waitFor(() => {
        expect(byTestId('title')).toHaveTextContent('Delete row 1')
      })
      expect(changes(onOpenChange)).toEqual([
        'true:trigger-press',
        'false:escape-key',
        'true:trigger-press',
      ])
    })

    it('gives onConfirm the payload and the element of the Trigger that opened the popup', async () => {
      const handle = Popconfirm.createHandle()
      const onConfirm = vi.fn()
      const { user } = await render(<Rows handle={handle} onConfirm={onConfirm} />)
      await press(user, byTestId('row-2'))
      await waitForOpen()
      const opener = byTestId('row-2')

      await press(user, confirm())

      await waitForClosed()
      expect(onConfirm).toHaveBeenCalledTimes(1)
      expect(onConfirm.mock.calls[0][0].payload).toBe(2)
      expect(onConfirm.mock.calls[0][0].trigger).toBe(opener)
    })

    it('opens with handle.open(triggerId) for that Trigger, with imperative-action, and reports isOpen', async () => {
      const handle = Popconfirm.createHandle()
      const onOpenChange = vi.fn()
      const onConfirm = vi.fn()
      const { user } = await render(
        <Rows handle={handle} onOpenChange={onOpenChange} onConfirm={onConfirm} />,
      )
      expect(handle.isOpen).toBe(false)

      await act(async () => {
        handle.open('row-2')
      })

      await waitForOpen()
      expect(handle.isOpen).toBe(true)
      expect(changes(onOpenChange)).toEqual(['true:imperative-action'])
      expect(byTestId('title')).toHaveTextContent('Delete row 2')
      const opener = byTestId('row-2')
      expect(opener).toHaveAttribute('data-popup-open')
      await press(user, confirm())
      await waitForClosed()
      expect(onConfirm.mock.calls[0][0].payload).toBe(2)
      expect(onConfirm.mock.calls[0][0].trigger).toBe(opener)
      expect(handle.isOpen).toBe(false)
    })

    it('moves focus to finalFocus after a confirm that removes the row of the Trigger', async () => {
      const handle = Popconfirm.createHandle()
      const { user } = await render(<Rows handle={handle} />)
      await press(user, byTestId('row-2'))
      await waitForOpen()
      expect(byTestId('table-end')).not.toHaveFocus()

      await press(user, confirm())

      await waitForClosed()
      await waitFor(() => {
        expect(queryTestId('row-2')).toBe(null)
      })
      await waitFor(() => {
        expect(byTestId('table-end')).toHaveFocus()
      })
      expect(byTestId('row-1')).toBeDefined()
      expect(byTestId('row-3')).toBeDefined()
    })

    it('leaves focus off the finalFocus target when none is given', async () => {
      const handle = Popconfirm.createHandle()
      const { user } = await render(<Rows handle={handle} finalFocus={false} />)
      await press(user, byTestId('row-2'))
      await waitForOpen()

      await press(user, confirm())

      await waitForClosed()
      await waitFor(() => {
        expect(queryTestId('row-2')).toBe(null)
      })
      await act(() => waitSingleFrame())
      expect(byTestId('table-end')).not.toHaveFocus()
    })
  })

  describe('development warnings', () => {
    it('opens a Popconfirm with a Cancel and a Title without a warning', async () => {
      const { user } = await render(<Scene />)

      await expect(async () => {
        await openWith(user)
        await flushMicrotasks()
      }).not.toWarnDev()
    })

    it('does not warn while a Popconfirm with neither is closed', async () => {
      await expect(async () => {
        await render(<Scene cancel={false} title={false} />)
        await flushMicrotasks()
      }).not.toWarnDev()
    })

    it('warns once with the Cancel text when a Popup opens with no Cancel', async () => {
      const { user } = await render(<Scene cancel={false} />)

      await expect(async () => {
        await press(user, trigger())
        await waitForOpen()
        await flushMicrotasks()
      }).toWarnDev(CANCEL_WARNING)

      await user.keyboard('{Escape}')
      await waitForClosed()
      await flushMicrotasks()
      resetLoggedWarnings()
      await expect(async () => {
        await press(user, trigger())
        await waitForOpen()
        await flushMicrotasks()
      }).not.toWarnDev()
    })

    it.each([
      { name: 'no Title and no label', scene: { title: false }, warns: true },
      {
        name: 'no Title and an aria-label',
        scene: { title: false, popupProps: { 'aria-label': 'Delete' } },
        warns: false,
      },
      {
        name: 'no Title and an aria-labelledby',
        scene: { title: false, popupProps: { 'aria-labelledby': 'elsewhere' } },
        warns: false,
      },
      { name: 'a Title', scene: {}, warns: false },
    ])('warns about the name: $warns, with $name', async ({ scene, warns }) => {
      const { user } = await render(<Scene {...scene} />)
      const open = async () => {
        await openWith(user)
        await flushMicrotasks()
      }

      if (warns) {
        await expect(open).toWarnDev(NAME_WARNING)
      } else {
        await expect(open).not.toWarnDev()
      }
    })

    it('warns once about each problem when the Popup has neither a Cancel nor a name', async () => {
      const messages = collectWarnings()
      const { user } = await render(<Scene cancel={false} title={false} />)

      await press(user, trigger())
      await waitForOpen()
      await flushMicrotasks()
      await user.keyboard('{Escape}')
      await waitForClosed()
      resetLoggedWarnings()
      await press(user, trigger())
      await waitForOpen()
      await flushMicrotasks()

      expect(messages.filter((message) => CANCEL_WARNING.test(message))).toHaveLength(1)
      expect(messages.filter((message) => NAME_WARNING.test(message))).toHaveLength(1)
      expect(messages.every((message) => message.startsWith('Base UI: '))).toBe(true)
    })
  })

  describe('server', () => {
    it('renders only the closed Trigger on the server', async () => {
      const { container } = await renderToString(<Scene />)

      const serverTrigger = container.querySelector('[data-testid="trigger"]')!
      expect(serverTrigger).toHaveAttribute('aria-expanded', 'false')
      expect(serverTrigger).toHaveAttribute('aria-haspopup', 'dialog')
      expect(container.querySelector('[role="alertdialog"]')).toBe(null)
      expect(container.querySelector('[data-testid="popup"]')).toBe(null)
      container.remove()
    })

    it('hydrates a closed Popconfirm without an error or a warning, and opens it on a press', async () => {
      const { hydrate } = await renderToString(<Scene />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(queryPopup()).toBe(null)
      await act(async () => {
        fireEvent.click(trigger())
      })
      await waitForOpen()
      expect(popup()).toHaveAttribute('role', 'alertdialog')
    })

    it('hydrates a defaultOpen Popconfirm without an error or a warning and shows the alertdialog', async () => {
      const { hydrate } = await renderToString(<Scene rootProps={{ defaultOpen: true }} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()

      await waitForOpen()
      expect(screen.getByRole('alertdialog', { name: TITLE })).toBe(popup())
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })
  })
})
