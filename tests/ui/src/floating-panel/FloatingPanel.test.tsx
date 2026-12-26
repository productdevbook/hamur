import { composingKey } from '../neutral/composingKey'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { FloatingPanel } from '@base-ui/react/floating-panel'
import { act, fireEvent, flushMicrotasks, screen, waitFor } from '@mui/internal-test-utils'
import {
  createRenderer,
  dialogRootSharedTests,
  isJSDOM,
  isScrollLocked,
  popupConformanceTests,
  popupFocusPropsTests,
  pressWithTouch,
} from '#test-utils'
import {
  BOUNDARY,
  Basic,
  Boundary,
  Centered,
  Constrained,
  Controlled,
  DESCRIPTION,
  Fixed,
  HANDLE_POSITIONS,
  InDialog,
  MIN_SIZE,
  MOUSE,
  Nested,
  POSITION,
  SECOND,
  SIZE,
  Server,
  TITLE,
  Two,
  after,
  body,
  box,
  close,
  cssVar,
  dragBy,
  dragHandle,
  field,
  focus,
  inlineRect,
  keyDown,
  keyUp,
  maximize,
  minimize,
  openPanel,
  popup,
  press,
  pressKey,
  queryPopup,
  reasons,
  recordInsertedStyle,
  recordStyles,
  resizeHandle,
  stubPointerCapture,
  stubViewport,
  trigger,
  values,
  viewportSize,
} from './fixtures'
import type { HandlePosition, Stage } from './fixtures'

/**
 * The behavior tests of Floating Panel. Upstream has no floating panel, so this file is the spec
 * (decision 60, `docs/design/log/floating-panel.md`: the rows, the API and the neutral suite plan):
 * it is written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * The Root is Dialog's root, non-modal and not dismissed by pointer, so Dialog's shared suites run
 * on it for what the panel keeps from Dialog: `popupConformanceTests`, `dialogRootSharedTests` and
 * the `finalFocus` half of `popupFocusPropsTests` (the panel's `initialFocus` default is the Popup,
 * row 31, so that half is written here). Geometry needs layout: the tests that move, size or
 * measure run in a browser only (`isJSDOM`), where the viewport boundary is the iframe's.
 */

const POPUP_ATTRIBUTES = ['data-dragging', 'data-resizing', 'data-maximized', 'data-minimized']

const openDefault = { defaultOpen: true }

const prevent = (event: Event) => event.preventDefault()
const index = (suffix = '') => popup(suffix).style.getPropertyValue('--panel-index').trim()

describe('<FloatingPanel />', () => {
  const { render, renderToString } = createRenderer()
  let capture: ReturnType<typeof stubPointerCapture>

  beforeEach(() => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = true
    capture = stubPointerCapture()
  })

  afterEach(() => {
    capture.restore()
  })

  describe('Dialog conformance', () => {
    popupConformanceTests({
      createComponent: (props) => (
        <FloatingPanel.Root {...props.root}>
          <FloatingPanel.Trigger {...props.trigger}>Open panel</FloatingPanel.Trigger>
          <FloatingPanel.Portal {...props.portal}>
            <FloatingPanel.Popup {...props.popup}>
              <FloatingPanel.Title>Panel</FloatingPanel.Title>
            </FloatingPanel.Popup>
          </FloatingPanel.Portal>
        </FloatingPanel.Root>
      ),
      render,
      triggerMouseAction: 'click',
      expectedPopupRole: 'dialog',
    })

    dialogRootSharedTests({ parts: FloatingPanel as any, popupRole: 'dialog', render })

    popupFocusPropsTests({
      render,
      initialFocus: false,
      createComponent: ({ children, ...focusProps }) => (
        <FloatingPanel.Root>
          <FloatingPanel.Trigger>Open</FloatingPanel.Trigger>
          <FloatingPanel.Portal>
            <FloatingPanel.Popup {...focusProps}>
              {children}
              <FloatingPanel.Close>Close</FloatingPanel.Close>
            </FloatingPanel.Popup>
          </FloatingPanel.Portal>
        </FloatingPanel.Root>
      ),
    })
  })

  describe('semantics', () => {
    it('renders the Popup as a dialog named by the Title and described by the Description', async () => {
      await render(<Basic rootProps={openDefault} />)

      const dialog = screen.getByRole('dialog', { name: TITLE })
      expect(dialog).toBe(popup())
      expect(dialog.tagName).toBe('DIV')
      const title = screen.getByTestId('title')
      const description = screen.getByTestId('description')
      expect(title.tagName).toBe('H2')
      expect(description.tagName).toBe('P')
      expect(dialog).toHaveAttribute('aria-labelledby', title.id)
      expect(dialog).toHaveAttribute('aria-describedby', description.id)
      expect(description).toHaveTextContent(DESCRIPTION)
    })

    it('writes no aria-modal and no aria-roledescription on the Popup', async () => {
      await render(<Basic rootProps={openDefault} />)

      expect(popup()).not.toHaveAttribute('aria-modal')
      expect(popup()).not.toHaveAttribute('aria-roledescription')
    })

    it('puts the Popup in the Tab order with tabindex 0', async () => {
      await render(<Basic rootProps={openDefault} />)

      expect(popup()).toHaveAttribute('tabindex', '0')
    })

    it('gives the Popup tabindex -1 when it can neither move nor resize', async () => {
      await render(<Fixed rootProps={openDefault} />)

      expect(popup()).toHaveAttribute('tabindex', '-1')
    })

    it.each([
      { name: 'draggable only', draggable: true, resizable: false },
      { name: 'resizable only', draggable: false, resizable: true },
    ])('keeps tabindex 0 when $name', async ({ draggable, resizable }) => {
      await render(<Basic rootProps={{ ...openDefault, draggable, resizable }} />)

      expect(popup()).toHaveAttribute('tabindex', '0')
    })

    it.each(HANDLE_POSITIONS.map((position) => ({ position })))(
      'renders the $position ResizeHandle as an aria-hidden div with no role and no tabindex',
      async ({ position }) => {
        await render(<Basic rootProps={openDefault} />)
        const handle = resizeHandle(position)

        expect(handle.tagName).toBe('DIV')
        expect(handle).toHaveAttribute('aria-hidden', 'true')
        expect(handle).toHaveAttribute('data-position', position)
        expect(handle).not.toHaveAttribute('role')
        expect(handle).not.toHaveAttribute('tabindex')
      },
    )

    it('renders the DragHandle and the Body as divs with no role, no ARIA and no tabindex', async () => {
      await render(<Basic rootProps={openDefault} />)

      for (const element of [dragHandle(), body()]) {
        expect(element.tagName).toBe('DIV')
        expect(element).not.toHaveAttribute('role')
        expect(element).not.toHaveAttribute('tabindex')
        expect(element.getAttributeNames().filter((name) => name.startsWith('aria-'))).toEqual([])
      }
    })

    it('renders the toggles as buttons with aria-pressed false, named Minimize and Maximize', async () => {
      await render(<Basic rootProps={openDefault} />)

      for (const [element, name] of [
        [minimize(), 'Minimize'],
        [maximize(), 'Maximize'],
      ] as const) {
        expect(element.tagName).toBe('BUTTON')
        expect(element).toHaveAttribute('type', 'button')
        expect(element).toHaveAttribute('aria-pressed', 'false')
        expect(element).toHaveAttribute('aria-label', name)
        expect(screen.getByRole('button', { name })).toBe(element)
      }
    })

    it('names a toggle with text by its text and writes no aria-label', async () => {
      await render(<Basic rootProps={openDefault} maximizeProps={{ children: 'Full screen' }} />)

      expect(maximize()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('button', { name: 'Full screen' })).toBe(maximize())
    })

    it('labels a toggle whose only text is blank', async () => {
      await render(<Basic rootProps={openDefault} minimizeProps={{ children: '   ' }} />)

      expect(minimize()).toHaveAttribute('aria-label', 'Minimize')
    })

    it('replaces the label with an aria-label prop', async () => {
      await render(
        <Basic rootProps={openDefault} maximizeProps={{ 'aria-label': 'Fill the window' }} />,
      )

      expect(maximize()).toHaveAttribute('aria-label', 'Fill the window')
    })

    it('lets an aria-labelledby prop win over the label', async () => {
      await render(
        <div>
          <span id="grow-label">Grow</span>
          <Basic rootProps={openDefault} maximizeProps={{ 'aria-labelledby': 'grow-label' }} />
        </div>,
      )

      expect(maximize()).toHaveAttribute('aria-labelledby', 'grow-label')
      expect(maximize()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('button', { name: 'Grow' })).toBe(maximize())
    })

    it('takes the labels from the Root and ignores an undefined entry', async () => {
      await render(
        <Basic
          rootProps={{ ...openDefault, labels: { maximize: 'Agrandir', minimize: undefined } }}
        />,
      )

      expect(maximize()).toHaveAttribute('aria-label', 'Agrandir')
      expect(minimize()).toHaveAttribute('aria-label', 'Minimize')
    })

    it('keeps the toggle names when the stage changes', async () => {
      const { user } = await render(<Basic rootProps={openDefault} />)

      await user.click(maximize())

      expect(maximize()).toHaveAttribute('aria-pressed', 'true')
      expect(maximize()).toHaveAttribute('aria-label', 'Maximize')

      await user.click(minimize())

      expect(minimize()).toHaveAttribute('aria-pressed', 'true')
      expect(minimize()).toHaveAttribute('aria-label', 'Minimize')
    })

    it('renders a Close with no default name', async () => {
      await render(<Basic rootProps={openDefault} closeProps={{ 'aria-label': undefined }} />)

      expect(close()).not.toHaveAttribute('aria-label')
    })

    it.skipIf(isJSDOM)(
      'gives the DragHandle no text selection and the handles no touch scrolling',
      async () => {
        await render(<Basic rootProps={openDefault} />)

        const handleStyle = getComputedStyle(dragHandle())
        expect(dragHandle().style.touchAction).toBe('none')
        expect(handleStyle.userSelect).toBe('none')
        expect(handleStyle.getPropertyValue('-webkit-user-select')).toBe('none')
        for (const position of HANDLE_POSITIONS) {
          expect(resizeHandle(position).style.touchAction).toBe('none')
        }
      },
    )
  })

  describe('modality', () => {
    it('leaves the page interactive: a button outside the open panel can be pressed', async () => {
      const onClick = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(
        <div>
          <Basic rootProps={{ onOpenChange }} />
          <button type="button" onClick={onClick}>
            Elsewhere
          </button>
        </div>,
      )
      await openPanel(user)

      await user.click(screen.getByRole('button', { name: 'Elsewhere' }))

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
      expect(queryPopup()).not.toBe(null)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
    })

    it('does not close on an outside press', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onOpenChange }} />)
      await openPanel(user)
      expect(onOpenChange).toHaveBeenCalledTimes(1)

      fireEvent.pointerDown(after(), { pointerType: 'mouse', button: 0 })
      fireEvent.mouseDown(after())
      fireEvent.pointerUp(after(), { pointerType: 'mouse', button: 0 })
      fireEvent.mouseUp(after())
      fireEvent.click(after())
      await flushMicrotasks()

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(popup()).toBeVisible()
    })

    it('does not close when focus moves to the page', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onOpenChange }} />)
      await openPanel(user)
      await focus(field())

      await focus(after())
      await flushMicrotasks()

      expect(after()).toHaveFocus()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(popup()).toBeVisible()
    })

    it('keeps the page in the accessibility tree and does not lock its scroll', async () => {
      const { user } = await render(<Basic />)
      await openPanel(user)

      expect(after()).not.toBeInaccessible()
      expect(trigger()).not.toBeInaccessible()
      expect(isScrollLocked()).toBe(false)
    })

    it('moves Tab from the Trigger to the Popup', async () => {
      const { user } = await render(<Basic />)
      await openPanel(user)
      await focus(trigger())

      await user.tab()

      expect(popup()).toHaveFocus()
    })

    it('moves Tab from the last control in the Popup to the element after the Trigger', async () => {
      const { user } = await render(<Basic />)
      await openPanel(user)
      await focus(field())

      await user.tab()

      expect(after()).toHaveFocus()
      expect(queryPopup()).not.toBe(null)
    })

    it('returns Shift+Tab from the first control in the Popup to the Popup', async () => {
      const { user } = await render(<Basic />)
      await openPanel(user)
      await focus(minimize())

      await user.tab({ shift: true })

      expect(popup()).toHaveFocus()
    })

    it('lets the field of a panel opened from a modal Dialog be focused while the Dialog is open', async () => {
      const { user } = await render(<InDialog />)
      await user.click(screen.getByTestId('dialog-trigger'))
      await screen.findByTestId('dialog-popup')
      await user.click(trigger())
      await screen.findByTestId('popup')

      await user.click(field())
      await flushMicrotasks()

      expect(field()).toHaveFocus()
      expect(popup()).not.toBeInaccessible()
      expect(screen.getByTestId('dialog-popup')).toBeVisible()
    })
  })

  describe('focus', () => {
    it('focuses the Popup on open', async () => {
      const { user } = await render(<Basic />)

      await user.click(trigger())

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })

    it('focuses the Popup when opened with the keyboard', async () => {
      const { user } = await render(<Basic />)
      await focus(trigger())

      await user.keyboard('[Enter]')

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })

    it('focuses the Popup when opened by touch', async () => {
      await render(<Basic />)

      pressWithTouch(trigger())
      fireEvent.click(trigger(), { detail: 1 })

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })

    it('focuses the element of an initialFocus ref', async () => {
      const ref = { current: null as HTMLInputElement | null }
      const { user } = await render(
        <Basic
          popupProps={{ initialFocus: ref }}
          content={<input data-testid="target" aria-label="Target" ref={ref} />}
        />,
      )

      await user.click(trigger())

      await waitFor(() => {
        expect(screen.getByTestId('target')).toHaveFocus()
      })
    })

    it('keeps focus in the field on a DragHandle press', async () => {
      const { user } = await render(<Basic />)
      await openPanel(user)
      await focus(field())

      await user.pointer({ keys: '[MouseLeft>]', target: dragHandle() })
      await user.pointer({ keys: '[/MouseLeft]', target: dragHandle() })

      expect(field()).toHaveFocus()
    })

    it('focuses the Popup on a DragHandle press with focus on the page', async () => {
      const { user } = await render(<Basic />)
      await openPanel(user)
      await focus(after())

      await user.pointer({ keys: '[MouseLeft>]', target: dragHandle() })
      await user.pointer({ keys: '[/MouseLeft]', target: dragHandle() })

      expect(popup()).toHaveFocus()
    })

    it('moves focus to the Popup when the Body becomes hidden with focus in it', async () => {
      const { setProps } = await render(<Basic rootProps={{ ...openDefault, stage: 'normal' }} />)
      await focus(field())
      expect(field()).toHaveFocus()

      await setProps({ rootProps: { ...openDefault, stage: 'minimized' } })

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      expect(body()).toHaveAttribute('hidden')
    })

    it('leaves focus on a toggle when minimizing from it', async () => {
      const { user } = await render(<Basic rootProps={openDefault} />)

      await user.click(minimize())

      expect(minimize()).toHaveFocus()
      expect(body()).toHaveAttribute('hidden')
    })
  })

  describe('Escape', () => {
    it('closes the panel with escape-key when focus is in the field', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onOpenChange }} />)
      await openPanel(user)
      await focus(field())

      await user.keyboard('[Escape]')

      await waitFor(() => {
        expect(queryPopup()).toBe(null)
      })
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('keeps the panel open when the escape-key change is canceled', async () => {
      const onOpenChange = vi.fn((open: boolean, details: any) => {
        if (!open && details.reason === 'escape-key') {
          details.cancel()
        }
      })
      const { user } = await render(<Basic rootProps={{ onOpenChange }} />)
      await openPanel(user)
      await focus(field())

      await user.keyboard('[Escape]')
      await flushMicrotasks()

      expect(onOpenChange).toHaveBeenCalledTimes(2)
      expect(popup()).toBeVisible()
    })

    it('does nothing on Escape from a page button while the panel is open', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onOpenChange }} />)
      await openPanel(user)
      await focus(after())

      await user.keyboard('[Escape]')
      await flushMicrotasks()

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(popup()).toBeVisible()
    })

    it('closes only the Select on the first Escape, then the panel', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Nested rootProps={{ onOpenChange }} />)
      await openPanel(user)
      await user.click(screen.getByTestId('select-trigger'))
      await screen.findByRole('listbox')

      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null)
      })

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(popup()).toBeVisible()

      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(queryPopup()).toBe(null)
      })
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    describe.skipIf(isJSDOM)('during a gesture', () => {
      it('restores the position from before the drag, reports escape-key and stays open', async () => {
        const onOpenChange = vi.fn()
        const onPositionChange = vi.fn()
        const onPositionCommitted = vi.fn()
        await render(
          <Basic
            rootProps={{ ...openDefault, onOpenChange, onPositionChange, onPositionCommitted }}
          />,
        )
        const gesture = await press(dragHandle())
        await gesture.move(30, 20)
        expect(inlineRect()).toMatchObject({ x: 70, y: 100 })
        const windowKeyDown = vi.fn()
        window.addEventListener('keydown', windowKeyDown)
        onTestFinished(() => window.removeEventListener('keydown', windowKeyDown))

        const notPrevented = await keyDown(popup(), 'Escape')

        expect(notPrevented).toBe(false)
        expect(windowKeyDown).not.toHaveBeenCalled()
        expect(inlineRect()).toMatchObject(POSITION)
        expect(values(onPositionChange).at(-1)).toEqual(POSITION)
        expect(reasons(onPositionChange).at(-1)).toBe('escape-key')
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(popup()).toBeVisible()
        expect(popup()).not.toHaveAttribute('data-dragging')
      })

      it('ends the drag: later moves and the release change nothing', async () => {
        const onPositionChange = vi.fn()
        const onPositionCommitted = vi.fn()
        await render(
          <Basic rootProps={{ ...openDefault, onPositionChange, onPositionCommitted }} />,
        )
        const gesture = await press(dragHandle())
        await gesture.move(30, 20)
        await keyDown(popup(), 'Escape')
        const calls = onPositionChange.mock.calls.length

        await gesture.move(60, 60)
        await gesture.release()

        expect(inlineRect()).toMatchObject(POSITION)
        expect(onPositionChange).toHaveBeenCalledTimes(calls)
        expect(onPositionCommitted).not.toHaveBeenCalled()
      })

      it('restores the size and position from before a resize', async () => {
        const onSizeChange = vi.fn()
        const onOpenChange = vi.fn()
        await render(<Basic rootProps={{ ...openDefault, onSizeChange, onOpenChange }} />)
        const gesture = await press(resizeHandle('top-left'))
        await gesture.move(20, 10)
        expect(inlineRect()).toEqual({ x: 60, y: 90, width: 220, height: 170 })

        await keyDown(popup(), 'Escape')

        expect(inlineRect()).toEqual({ ...POSITION, ...SIZE })
        expect(values(onSizeChange).at(-1)).toEqual(SIZE)
        expect(reasons(onSizeChange).at(-1)).toBe('escape-key')
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(popup()).not.toHaveAttribute('data-resizing')
      })
    })
  })

  describe.skipIf(isJSDOM)('drag', () => {
    it('moves the Popup by the pointer delta and reports drag', async () => {
      const onPositionChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionChange }} />)
      const before = box()

      const gesture = await press(dragHandle())
      await gesture.move(30, 20)

      expect(inlineRect()).toEqual({ x: 70, y: 100, ...SIZE })
      expect(box().left - before.left).toBe(30)
      expect(box().top - before.top).toBe(20)
      expect(values(onPositionChange)).toEqual([{ x: 70, y: 100 }])
      expect(reasons(onPositionChange)).toEqual(['drag'])
      await gesture.release()
    })

    it('calls onPositionCommitted once on pointerup with the last position', async () => {
      const onPositionCommitted = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionCommitted }} />)

      const gesture = await press(dragHandle())
      await gesture.move(10, 0)
      await gesture.move(30, 20)
      expect(onPositionCommitted).not.toHaveBeenCalled()
      await gesture.release()

      expect(values(onPositionCommitted)).toEqual([{ x: 70, y: 100 }])
      expect(reasons(onPositionCommitted)).toEqual(['drag'])
    })

    it('does not commit a press that did not move', async () => {
      const onPositionCommitted = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionCommitted }} />)

      const gesture = await press(dragHandle())
      await gesture.release()

      expect(onPositionCommitted).not.toHaveBeenCalled()
    })

    it('captures the pointer on the DragHandle', async () => {
      await render(<Basic rootProps={openDefault} />)

      await press(dragHandle())

      expect(capture.setPointerCapture).toHaveBeenCalledWith(MOUSE.pointerId)
      expect(capture.setPointerCapture.mock.contexts.at(-1)).toBe(dragHandle())
    })

    it('does not move on a press on the Close button inside the DragHandle', async () => {
      const onPositionChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionChange }} />)

      const gesture = await press(close())
      await gesture.move(30, 20)
      await gesture.release()

      expect(inlineRect()).toMatchObject(POSITION)
      expect(onPositionChange).not.toHaveBeenCalled()
      expect(capture.setPointerCapture).not.toHaveBeenCalled()
    })

    it('does not move on a secondary button', async () => {
      const onPositionChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionChange }} />)

      const gesture = await press(dragHandle(), { ...MOUSE, button: 2 })
      await gesture.move(30, 20)

      expect(inlineRect()).toMatchObject(POSITION)
      expect(onPositionChange).not.toHaveBeenCalled()
    })

    it('ignores a second pointer while one is dragging', async () => {
      await render(<Basic rootProps={openDefault} />)
      const first = await press(dragHandle())
      await first.move(10, 0)

      const second = await press(dragHandle(), SECOND)
      await second.move(50, 50)
      expect(inlineRect()).toMatchObject({ x: 50, y: 80 })
      await second.release()

      await first.move(20, 0)
      expect(inlineRect()).toMatchObject({ x: 60, y: 80 })
    })

    it('restores the start on pointercancel with reason none and no commit', async () => {
      const onPositionChange = vi.fn()
      const onPositionCommitted = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionChange, onPositionCommitted }} />)
      const gesture = await press(dragHandle())
      await gesture.move(30, 20)

      await gesture.cancel()

      expect(inlineRect()).toMatchObject(POSITION)
      expect(values(onPositionChange).at(-1)).toEqual(POSITION)
      expect(reasons(onPositionChange).at(-1)).toBe('none')
      expect(onPositionCommitted).not.toHaveBeenCalled()
      expect(popup()).not.toHaveAttribute('data-dragging')
    })

    it('ends on lostpointercapture', async () => {
      await render(<Basic rootProps={openDefault} />)
      const gesture = await press(dragHandle())
      await gesture.move(10, 0)

      await gesture.lose()
      await gesture.move(50, 0)

      expect(inlineRect()).toMatchObject({ x: 50, y: 80 })
      expect(popup()).not.toHaveAttribute('data-dragging')
    })

    it('sets data-dragging on the first move, not on the press, and removes it on release', async () => {
      await render(<Basic rootProps={openDefault} />)

      const gesture = await press(dragHandle())
      expect(popup()).not.toHaveAttribute('data-dragging')
      expect(dragHandle()).not.toHaveAttribute('data-dragging')

      await gesture.move(5, 0)
      expect(popup()).toHaveAttribute('data-dragging')
      expect(dragHandle()).toHaveAttribute('data-dragging')

      await gesture.release()
      expect(popup()).not.toHaveAttribute('data-dragging')
      expect(dragHandle()).not.toHaveAttribute('data-dragging')
    })

    it('stops at the edges of the viewport', async () => {
      await render(<Basic rootProps={openDefault} />)
      const viewport = viewportSize()

      const gesture = await press(dragHandle())
      await gesture.move(-1000, -1000)
      expect(inlineRect()).toMatchObject({ x: 0, y: 0 })

      await gesture.move(5000, 5000)
      expect(inlineRect()).toMatchObject({
        x: viewport.width - SIZE.width,
        y: viewport.height - SIZE.height,
      })
      await gesture.release()
    })

    it('stops at the edges of an element boundary', async () => {
      await render(<Boundary rootProps={openDefault} />)

      await dragBy(dragHandle(), 5000, 5000)

      expect(inlineRect()).toMatchObject({
        x: BOUNDARY.width - SIZE.width,
        y: BOUNDARY.height - SIZE.height,
      })
    })

    it('divides the pointer delta by the scale of the boundary', async () => {
      await render(<Boundary scale={2} rootProps={openDefault} />)

      const gesture = await press(dragHandle())
      await gesture.move(100, 60)

      expect(inlineRect()).toMatchObject({ x: POSITION.x + 50, y: POSITION.y + 30 })
      await gesture.release()
    })

    it('does not move a maximized panel', async () => {
      const onPositionChange = vi.fn()
      await render(
        <Basic rootProps={{ ...openDefault, defaultStage: 'maximized', onPositionChange }} />,
      )

      const gesture = await press(dragHandle())
      await gesture.move(30, 20)

      expect(inlineRect()).toMatchObject({ x: 0, y: 0 })
      expect(onPositionChange).not.toHaveBeenCalled()
      expect(capture.setPointerCapture).not.toHaveBeenCalled()
    })

    it('moves a minimized panel', async () => {
      await render(<Basic rootProps={{ ...openDefault, defaultStage: 'minimized' }} />)

      await dragBy(dragHandle(), 30, 20)

      expect(inlineRect()).toMatchObject({ x: 70, y: 100 })
    })

    it('does not move with draggable false', async () => {
      const onPositionChange = vi.fn()
      await render(<Fixed rootProps={{ ...openDefault, onPositionChange }} />)

      await dragBy(dragHandle(), 30, 20)

      expect(inlineRect()).toMatchObject(POSITION)
      expect(onPositionChange).not.toHaveBeenCalled()
    })

    it('drops a step canceled in onPositionChange and keeps the gesture running', async () => {
      const onPositionChange = vi.fn((position: { x: number }, details: any) => {
        if (position.x > 60) {
          details.cancel()
        }
      })
      await render(<Basic rootProps={{ ...openDefault, onPositionChange }} />)
      const gesture = await press(dragHandle())
      await gesture.move(10, 0)

      await gesture.move(30, 0)
      expect(inlineRect()).toMatchObject({ x: 50, y: 80 })

      await gesture.move(15, 5)
      expect(inlineRect()).toMatchObject({ x: 55, y: 85 })
      await gesture.release()
    })

    it('applies a controlled position only through the setter', async () => {
      const onPositionChange = vi.fn()
      await render(<Controlled frozen rootProps={{ ...openDefault, onPositionChange }} />)

      await dragBy(dragHandle(), 30, 20)

      expect(values(onPositionChange)).toEqual([{ x: 70, y: 100 }])
      expect(inlineRect()).toMatchObject(POSITION)
    })

    it('follows a controlled position set from outside, without a report', async () => {
      const onPositionChange = vi.fn()
      const { user } = await render(<Controlled rootProps={{ ...openDefault, onPositionChange }} />)

      await user.click(screen.getByTestId('set-position'))

      expect(inlineRect()).toMatchObject({ x: 10, y: 20 })
      expect(onPositionChange).not.toHaveBeenCalled()
    })
  })

  describe.skipIf(isJSDOM)('resize', () => {
    const START = { ...POSITION, ...SIZE }
    const DX = 20
    const DY = 10

    it.each([
      { position: 'top', expected: { ...START, y: 90, height: 170 } },
      { position: 'right', expected: { ...START, width: 260 } },
      { position: 'bottom', expected: { ...START, height: 190 } },
      { position: 'left', expected: { ...START, x: 60, width: 220 } },
      { position: 'top-left', expected: { x: 60, y: 90, width: 220, height: 170 } },
      { position: 'top-right', expected: { ...START, y: 90, width: 260, height: 170 } },
      { position: 'bottom-left', expected: { ...START, x: 60, width: 220, height: 190 } },
      { position: 'bottom-right', expected: { ...START, width: 260, height: 190 } },
    ] as Array<{ position: HandlePosition; expected: typeof START }>)(
      'resizes from the $position handle with the opposite side anchored',
      async ({ position, expected }) => {
        const onSizeChange = vi.fn()
        await render(<Basic rootProps={{ ...openDefault, onSizeChange }} />)

        const gesture = await press(resizeHandle(position))
        await gesture.move(DX, DY)

        expect(inlineRect()).toEqual(expected)
        expect(values(onSizeChange)).toEqual([{ width: expected.width, height: expected.height }])
        expect(reasons(onSizeChange)).toEqual(['drag'])
        await gesture.release()
      },
    )

    it('reports position and size of a top-left resize in one update', async () => {
      const onPositionChange = vi.fn()
      const onSizeChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onPositionChange, onSizeChange }} />)
      const recorder = recordStyles(popup())
      onTestFinished(recorder.stop)

      const gesture = await press(resizeHandle('top-left'))
      await gesture.move(20, 10)
      await gesture.move(30, 25)
      await flushMicrotasks()

      expect(values(onPositionChange)).toEqual([
        { x: 60, y: 90 },
        { x: 70, y: 105 },
      ])
      expect(values(onSizeChange)).toEqual([
        { width: 220, height: 170 },
        { width: 210, height: 155 },
      ])
      expect(recorder.styles.length).toBeGreaterThan(0)
      const element = document.createElement('div')
      for (const style of recorder.styles) {
        element.setAttribute('style', style)
        const rect = inlineRect(element)
        expect(rect.x + rect.width).toBe(280)
        expect(rect.y + rect.height).toBe(260)
      }
      await gesture.release()
    })

    it('stops at minSize without moving the anchor', async () => {
      await render(<Constrained rootProps={openDefault} />)

      await dragBy(resizeHandle('left'), 500, 0)

      expect(inlineRect()).toEqual({ x: 280 - 150, y: 80, width: 150, height: 180 })
    })

    it('stops at maxSize without moving the anchor', async () => {
      await render(<Constrained rootProps={openDefault} />)

      await dragBy(resizeHandle('bottom-right'), 500, 500)

      expect(inlineRect()).toEqual({ ...POSITION, width: 320, height: 260 })
    })

    it('stops at the boundary without moving the anchor', async () => {
      await render(<Basic rootProps={openDefault} />)

      await dragBy(resizeHandle('top-left'), -500, -500)

      expect(inlineRect()).toEqual({ x: 0, y: 0, width: 280, height: 260 })
    })

    it('stops at the default minSize of 120 × 100', async () => {
      await render(<Basic rootProps={openDefault} />)

      await dragBy(resizeHandle('bottom-right'), -500, -500)

      expect(inlineRect()).toEqual({ ...POSITION, ...MIN_SIZE })
    })

    it('calls onSizeCommitted once on pointerup', async () => {
      const onSizeCommitted = vi.fn()
      const onPositionCommitted = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onSizeCommitted, onPositionCommitted }} />)

      const gesture = await press(resizeHandle('right'))
      await gesture.move(10, 0)
      await gesture.move(20, 0)
      expect(onSizeCommitted).not.toHaveBeenCalled()
      await gesture.release()

      expect(values(onSizeCommitted)).toEqual([{ width: 260, height: 180 }])
      expect(onPositionCommitted).not.toHaveBeenCalled()
    })

    it('restores the size on pointercancel', async () => {
      const onSizeChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onSizeChange }} />)
      const gesture = await press(resizeHandle('right'))
      await gesture.move(20, 0)

      await gesture.cancel()

      expect(inlineRect()).toEqual(START)
      expect(reasons(onSizeChange).at(-1)).toBe('none')
    })

    it('sets data-resizing on the Popup and the pressed handle only', async () => {
      await render(<Basic rootProps={openDefault} />)

      const gesture = await press(resizeHandle('right'))
      await gesture.move(10, 0)

      expect(popup()).toHaveAttribute('data-resizing')
      expect(resizeHandle('right')).toHaveAttribute('data-resizing')
      expect(resizeHandle('left')).not.toHaveAttribute('data-resizing')
      expect(popup()).not.toHaveAttribute('data-dragging')

      await gesture.release()
      expect(popup()).not.toHaveAttribute('data-resizing')
      expect(resizeHandle('right')).not.toHaveAttribute('data-resizing')
    })

    it('starts a content-sized panel from its measured box', async () => {
      const onSizeChange = vi.fn()
      await render(<Centered rootProps={{ ...openDefault, onSizeChange }} />)
      await waitFor(() => {
        expect(popup().style.left).toMatch(/px$/)
      })
      const measured = { width: popup().offsetWidth, height: popup().offsetHeight }
      expect(popup().style.width).toBe('')

      await dragBy(resizeHandle('right'), 10, 0)

      const [size] = values(onSizeChange)
      expect(Math.abs(size.width - (measured.width + 10))).toBeLessThanOrEqual(1)
      expect(Math.abs(size.height - measured.height)).toBeLessThanOrEqual(1)
      expect(popup().style.width).toBe(`${size.width}px`)
    })

    it('does nothing with resizable false and marks the handles data-disabled', async () => {
      const onSizeChange = vi.fn()
      await render(<Fixed rootProps={{ ...openDefault, onSizeChange }} />)

      await dragBy(resizeHandle('bottom-right'), 30, 30)

      expect(inlineRect()).toEqual(START)
      expect(onSizeChange).not.toHaveBeenCalled()
      expect(capture.setPointerCapture).not.toHaveBeenCalled()
    })

    it.each([{ stage: 'maximized' }, { stage: 'minimized' }] as Array<{ stage: Stage }>)(
      'does nothing while $stage',
      async ({ stage }) => {
        const onSizeChange = vi.fn()
        await render(<Basic rootProps={{ ...openDefault, defaultStage: stage, onSizeChange }} />)

        await dragBy(resizeHandle('bottom-right'), 30, 30)

        expect(onSizeChange).not.toHaveBeenCalled()
        expect(capture.setPointerCapture).not.toHaveBeenCalled()
      },
    )
  })

  const openFocused = async (element: Parameters<typeof render>[0]) => {
    const result = await render(element)
    await focus(popup())
    return result
  }

  describe('keys', () => {
    it.each([
      { key: 'ArrowLeft', init: {} },
      { key: 'ArrowRight', init: {} },
      { key: 'ArrowUp', init: {} },
      { key: 'ArrowDown', init: {} },
      { key: 'ArrowLeft', init: { shiftKey: true } },
      { key: 'ArrowDown', init: { shiftKey: true } },
      { key: 'ArrowRight', init: { altKey: true } },
      { key: 'ArrowUp', init: { altKey: true } },
      { key: 'ArrowDown', init: { altKey: true, shiftKey: true } },
    ])('prevents the default of $key with $init, also at a bound', async ({ key, init }) => {
      await openFocused(<Basic rootProps={{ ...openDefault, defaultPosition: { x: 0, y: 0 } }} />)

      expect(await keyDown(popup(), key, init)).toBe(false)
    })

    it('handles nothing with focus in the field', async () => {
      const onPositionChange = vi.fn()
      await openFocused(<Basic rootProps={{ ...openDefault, onPositionChange }} />)
      await focus(field())

      expect(await keyDown(field(), 'ArrowRight')).toBe(true)
      expect(await keyDown(field(), 'ArrowRight', { altKey: true })).toBe(true)
      expect(onPositionChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Ctrl and Alt', init: { ctrlKey: true, altKey: true } },
    ])('handles nothing with $name', async ({ init }) => {
      const onPositionChange = vi.fn()
      const onSizeChange = vi.fn()
      await openFocused(<Basic rootProps={{ ...openDefault, onPositionChange, onSizeChange }} />)

      expect(await keyDown(popup(), 'ArrowRight', init)).toBe(true)
      expect(onPositionChange).not.toHaveBeenCalled()
      expect(onSizeChange).not.toHaveBeenCalled()
    })

    it('handles nothing while composing', async () => {
      const onPositionChange = vi.fn()
      await openFocused(<Basic rootProps={{ ...openDefault, onPositionChange }} />)

      expect(composingKey(popup(), 'ArrowRight')).toBe(true)
      expect(await keyDown(popup(), 'ArrowRight', { isComposing: true })).toBe(true)
      expect(onPositionChange).not.toHaveBeenCalled()
    })

    it('handles nothing when the keydown was already prevented', async () => {
      const onPositionChange = vi.fn()
      await openFocused(<Basic rootProps={{ ...openDefault, onPositionChange }} />)
      document.addEventListener('keydown', prevent, true)
      onTestFinished(() => document.removeEventListener('keydown', prevent, true))

      await keyDown(popup(), 'ArrowRight')

      expect(onPositionChange).not.toHaveBeenCalled()
    })

    it('handles nothing in Fixed', async () => {
      await openFocused(<Fixed rootProps={openDefault} />)

      expect(await keyDown(popup(), 'ArrowRight')).toBe(true)
      expect(await keyDown(popup(), 'ArrowRight', { altKey: true })).toBe(true)
    })

    it('moves but does not resize with resizable false', async () => {
      await openFocused(<Basic rootProps={{ ...openDefault, resizable: false }} />)

      expect(await keyDown(popup(), 'ArrowRight')).toBe(false)
      expect(await keyDown(popup(), 'ArrowRight', { altKey: true })).toBe(true)
    })

    it('handles neither moving nor resizing while maximized', async () => {
      await openFocused(<Basic rootProps={{ ...openDefault, defaultStage: 'maximized' }} />)

      expect(await keyDown(popup(), 'ArrowRight')).toBe(true)
      expect(await keyDown(popup(), 'ArrowRight', { altKey: true })).toBe(true)
    })

    it('moves but does not resize while minimized', async () => {
      await openFocused(<Basic rootProps={{ ...openDefault, defaultStage: 'minimized' }} />)

      expect(await keyDown(popup(), 'ArrowRight')).toBe(false)
      expect(await keyDown(popup(), 'ArrowRight', { altKey: true })).toBe(true)
    })

    it('does not commit a key that changed nothing', async () => {
      const onPositionChange = vi.fn()
      const onPositionCommitted = vi.fn()
      await openFocused(
        <Basic
          rootProps={{
            ...openDefault,
            defaultPosition: { x: 0, y: 0 },
            onPositionChange,
            onPositionCommitted,
          }}
        />,
      )

      await pressKey(popup(), 'ArrowLeft')
      await pressKey(popup(), 'ArrowUp')

      expect(onPositionChange).not.toHaveBeenCalled()
      expect(onPositionCommitted).not.toHaveBeenCalled()
    })

    describe.skipIf(isJSDOM)('geometry', () => {
      it.each([
        { key: 'ArrowLeft', expected: { x: 39, y: 80 } },
        { key: 'ArrowRight', expected: { x: 41, y: 80 } },
        { key: 'ArrowUp', expected: { x: 40, y: 79 } },
        { key: 'ArrowDown', expected: { x: 40, y: 81 } },
      ])('moves by 1 on $key and reports keyboard', async ({ key, expected }) => {
        const onPositionChange = vi.fn()
        await openFocused(<Basic rootProps={{ ...openDefault, onPositionChange }} />)

        await keyDown(popup(), key)

        expect(inlineRect()).toEqual({ ...expected, ...SIZE })
        expect(values(onPositionChange)).toEqual([expected])
        expect(reasons(onPositionChange)).toEqual(['keyboard'])
      })

      it.each([
        { key: 'ArrowLeft', expected: { x: 30, y: 80 } },
        { key: 'ArrowDown', expected: { x: 40, y: 90 } },
      ])('moves by 10 on Shift+$key', async ({ key, expected }) => {
        await openFocused(<Basic rootProps={openDefault} />)

        await keyDown(popup(), key, { shiftKey: true })

        expect(inlineRect()).toMatchObject(expected)
      })

      it('moves by step and largeStep', async () => {
        await openFocused(<Basic rootProps={{ ...openDefault, step: 5, largeStep: 25 }} />)

        await keyDown(popup(), 'ArrowRight')
        expect(inlineRect()).toMatchObject({ x: 45, y: 80 })

        await keyDown(popup(), 'ArrowDown', { shiftKey: true })
        expect(inlineRect()).toMatchObject({ x: 45, y: 105 })
      })

      it('moves physically in a right-to-left document', async () => {
        document.documentElement.setAttribute('dir', 'rtl')
        onTestFinished(() => document.documentElement.removeAttribute('dir'))
        await openFocused(<Basic rootProps={openDefault} />)

        await keyDown(popup(), 'ArrowLeft')
        expect(inlineRect()).toMatchObject({ x: 39 })

        await keyDown(popup(), 'ArrowRight')
        await keyDown(popup(), 'ArrowRight')
        expect(inlineRect()).toMatchObject({ x: 41 })
      })

      it.each([
        { key: 'ArrowRight', expected: { width: 241, height: 180 } },
        { key: 'ArrowLeft', expected: { width: 239, height: 180 } },
        { key: 'ArrowDown', expected: { width: 240, height: 181 } },
        { key: 'ArrowUp', expected: { width: 240, height: 179 } },
      ])('resizes by 1 on Alt+$key from the top-left anchor', async ({ key, expected }) => {
        const onSizeChange = vi.fn()
        const onPositionChange = vi.fn()
        await openFocused(<Basic rootProps={{ ...openDefault, onSizeChange, onPositionChange }} />)

        await keyDown(popup(), key, { altKey: true })

        expect(inlineRect()).toEqual({ ...POSITION, ...expected })
        expect(values(onSizeChange)).toEqual([expected])
        expect(reasons(onSizeChange)).toEqual(['keyboard'])
        expect(onPositionChange).not.toHaveBeenCalled()
      })

      it('resizes by 10 on Alt+Shift+arrows', async () => {
        await openFocused(<Basic rootProps={openDefault} />)

        await keyDown(popup(), 'ArrowRight', { altKey: true, shiftKey: true })
        await keyDown(popup(), 'ArrowUp', { altKey: true, shiftKey: true })

        expect(inlineRect()).toEqual({ ...POSITION, width: 250, height: 170 })
      })

      it('clamps keyboard resizing to minSize', async () => {
        await openFocused(
          <Basic rootProps={{ ...openDefault, defaultSize: { width: 125, height: 100 } }} />,
        )

        expect(await keyDown(popup(), 'ArrowLeft', { altKey: true, shiftKey: true })).toBe(false)

        expect(inlineRect()).toMatchObject(MIN_SIZE)
      })

      it('clamps keyboard moving to the viewport', async () => {
        const viewport = viewportSize()
        await openFocused(
          <Basic
            rootProps={{
              ...openDefault,
              defaultPosition: { x: viewport.width - SIZE.width - 3, y: 80 },
            }}
          />,
        )

        await keyDown(popup(), 'ArrowRight', { shiftKey: true })

        expect(inlineRect()).toMatchObject({ x: viewport.width - SIZE.width })
      })

      it('commits the position on the keyup of a key that moved it', async () => {
        const onPositionCommitted = vi.fn()
        await openFocused(<Basic rootProps={{ ...openDefault, onPositionCommitted }} />)

        await keyDown(popup(), 'ArrowRight')
        await keyDown(popup(), 'ArrowRight')
        expect(onPositionCommitted).not.toHaveBeenCalled()
        await keyUp(popup(), 'ArrowRight')

        expect(values(onPositionCommitted)).toEqual([{ x: 42, y: 80 }])
        expect(reasons(onPositionCommitted)).toEqual(['keyboard'])
      })

      it('commits the size on the keyup of a key that resized it', async () => {
        const onSizeCommitted = vi.fn()
        const onPositionCommitted = vi.fn()
        await openFocused(
          <Basic rootProps={{ ...openDefault, onSizeCommitted, onPositionCommitted }} />,
        )

        await pressKey(popup(), 'ArrowDown', { altKey: true })

        expect(values(onSizeCommitted)).toEqual([{ width: 240, height: 181 }])
        expect(onPositionCommitted).not.toHaveBeenCalled()
      })

      it('moves a minimized panel', async () => {
        await openFocused(<Basic rootProps={{ ...openDefault, defaultStage: 'minimized' }} />)

        await keyDown(popup(), 'ArrowDown')

        expect(inlineRect()).toMatchObject({ x: 40, y: 81 })
      })
    })
  })

  describe('stages', () => {
    it('maximizes on a Maximize press with maximize-press, keeping focus on the toggle', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      await user.click(maximize())

      expect(values(onStageChange)).toEqual(['maximized'])
      expect(reasons(onStageChange)).toEqual(['maximize-press'])
      expect(popup()).toHaveAttribute('data-maximized')
      expect(maximize()).toHaveAttribute('aria-pressed', 'true')
      expect(maximize()).toHaveAttribute('data-pressed')
      expect(maximize()).toHaveFocus()
    })

    it('returns to normal on a second Maximize press', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      await user.click(maximize())
      await user.click(maximize())

      expect(values(onStageChange)).toEqual(['maximized', 'normal'])
      expect(reasons(onStageChange)).toEqual(['maximize-press', 'maximize-press'])
      expect(popup()).not.toHaveAttribute('data-maximized')
      expect(maximize()).toHaveAttribute('aria-pressed', 'false')
    })

    it('presses with Enter and Space', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)
      await focus(maximize())

      await user.keyboard('[Enter]')
      await user.keyboard('[Space]')

      expect(values(onStageChange)).toEqual(['maximized', 'normal'])
    })

    it('minimizes on a Minimize press: the Body is hidden and the inline height dropped', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)
      expect(body()).not.toHaveAttribute('hidden')

      await user.click(minimize())

      expect(values(onStageChange)).toEqual(['minimized'])
      expect(reasons(onStageChange)).toEqual(['minimize-press'])
      expect(body()).toHaveAttribute('hidden')
      expect(popup().style.height).toBe('')
      expect(popup()).toHaveAttribute('data-minimized')
      expect(minimize()).toHaveAttribute('aria-pressed', 'true')
      expect(minimize()).toHaveAttribute('data-pressed')
    })

    it('goes from minimized to maximized on a Maximize press', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(
        <Basic rootProps={{ ...openDefault, defaultStage: 'minimized', onStageChange }} />,
      )

      await user.click(maximize())

      expect(values(onStageChange)).toEqual(['maximized'])
      expect(reasons(onStageChange)).toEqual(['maximize-press'])
      expect(body()).not.toHaveAttribute('hidden')
      expect(minimize()).toHaveAttribute('aria-pressed', 'false')
    })

    it('returns to maximized when un-minimizing a panel minimized from maximized', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      await user.click(maximize())
      await user.click(minimize())
      await user.click(minimize())

      expect(values(onStageChange)).toEqual(['maximized', 'minimized', 'maximized'])
      expect(reasons(onStageChange).at(-1)).toBe('minimize-press')
      expect(popup()).toHaveAttribute('data-maximized')
    })

    it('returns to normal when un-minimizing a panel minimized from normal', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      await user.click(minimize())
      await user.click(minimize())

      expect(values(onStageChange)).toEqual(['minimized', 'normal'])
    })

    it('toggles maximized and normal on a double-click on the DragHandle with pointer', async () => {
      const onStageChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      fireEvent.doubleClick(dragHandle())
      await flushMicrotasks()
      expect(popup()).toHaveAttribute('data-maximized')

      fireEvent.doubleClick(screen.getByTestId('title'))
      await flushMicrotasks()

      expect(values(onStageChange)).toEqual(['maximized', 'normal'])
      expect(reasons(onStageChange)).toEqual(['pointer', 'pointer'])
      expect(popup()).not.toHaveAttribute('data-maximized')
    })

    it('does not toggle on a double-click on a button inside the DragHandle', async () => {
      const onStageChange = vi.fn()
      await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      fireEvent.doubleClick(close())
      await flushMicrotasks()

      expect(onStageChange).not.toHaveBeenCalled()
      expect(popup()).not.toHaveAttribute('data-maximized')
    })

    it('skips the double-click when onDoubleClick calls preventBaseUIHandler', async () => {
      const onStageChange = vi.fn()
      const onDoubleClick = vi.fn((event: any) => event.preventBaseUIHandler())
      await render(
        <Basic rootProps={{ ...openDefault, onStageChange }} dragHandleProps={{ onDoubleClick }} />,
      )

      fireEvent.doubleClick(dragHandle())
      await flushMicrotasks()

      expect(onDoubleClick).toHaveBeenCalledTimes(1)
      expect(onStageChange).not.toHaveBeenCalled()
    })

    it('resets the stage to normal on close with the close reason', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStageChange }} />)
      await openPanel(user)
      await user.click(maximize())

      await user.click(close())
      await waitFor(() => {
        expect(queryPopup()).toBe(null)
      })

      expect(values(onStageChange)).toEqual(['maximized', 'normal'])
      expect(reasons(onStageChange)).toEqual(['maximize-press', 'close-press'])

      await openPanel(user)
      expect(popup()).not.toHaveAttribute('data-maximized')
    })

    it('resets the stage with escape-key on an Escape close', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStageChange }} />)
      await openPanel(user)
      await user.click(minimize())

      await focus(popup())
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(queryPopup()).toBe(null)
      })

      expect(values(onStageChange)).toEqual(['minimized', 'normal'])
      expect(reasons(onStageChange).at(-1)).toBe('escape-key')
    })

    it('reports nothing on close in the normal stage', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStageChange }} />)
      await openPanel(user)

      await user.click(close())

      expect(onStageChange).not.toHaveBeenCalled()
    })

    it('keeps a controlled stage without a setter', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(
        <Controlled frozen rootProps={{ ...openDefault, onStageChange }} />,
      )

      await user.click(maximize())

      expect(values(onStageChange)).toEqual(['maximized'])
      expect(popup()).not.toHaveAttribute('data-maximized')
      expect(maximize()).toHaveAttribute('aria-pressed', 'false')
    })

    it('follows a controlled stage set from outside, without a report', async () => {
      const onStageChange = vi.fn()
      const { user } = await render(<Controlled rootProps={{ ...openDefault, onStageChange }} />)

      await user.click(screen.getByTestId('set-minimized'))
      expect(popup()).toHaveAttribute('data-minimized')
      expect(body()).toHaveAttribute('hidden')

      await user.click(screen.getByTestId('set-maximized'))
      expect(popup()).toHaveAttribute('data-maximized')

      expect(onStageChange).not.toHaveBeenCalled()
    })

    it('keeps the stage when onStageChange cancels the change', async () => {
      const onStageChange = vi.fn((_stage: Stage, details: any) => details.cancel())
      const { user } = await render(<Basic rootProps={{ ...openDefault, onStageChange }} />)

      await user.click(maximize())
      expect(popup()).not.toHaveAttribute('data-maximized')

      fireEvent.doubleClick(dragHandle())
      await flushMicrotasks()
      expect(popup()).not.toHaveAttribute('data-maximized')

      await user.click(minimize())
      expect(popup()).not.toHaveAttribute('data-minimized')
      expect(values(onStageChange)).toEqual(['maximized', 'maximized', 'minimized'])
    })

    it.each([{ stage: 'maximized' }, { stage: 'minimized' }] as Array<{ stage: Stage }>)(
      'renders defaultStage $stage',
      async ({ stage }) => {
        await render(<Basic rootProps={{ ...openDefault, defaultStage: stage }} />)

        expect(popup()).toHaveAttribute(`data-${stage}`)
      },
    )

    describe.skipIf(isJSDOM)('geometry', () => {
      it('fills the viewport while maximized and returns to the old rect', async () => {
        const onPositionChange = vi.fn()
        const onSizeChange = vi.fn()
        const { user } = await render(
          <Basic rootProps={{ ...openDefault, onPositionChange, onSizeChange }} />,
        )
        const viewport = viewportSize()

        await user.click(maximize())
        expect(inlineRect()).toEqual({ x: 0, y: 0, ...viewport })

        await user.click(maximize())
        expect(inlineRect()).toEqual({ ...POSITION, ...SIZE })
        expect(onPositionChange).not.toHaveBeenCalled()
        expect(onSizeChange).not.toHaveBeenCalled()
      })

      it('fills an element boundary while maximized', async () => {
        await render(<Boundary rootProps={{ ...openDefault, defaultStage: 'maximized' }} />)

        expect(inlineRect()).toEqual({ x: 0, y: 0, ...BOUNDARY })
      })

      it('follows the boundary while maximized', async () => {
        await render(<Boundary rootProps={{ ...openDefault, defaultStage: 'maximized' }} />)

        screen.getByTestId('boundary').style.width = '500px'

        await waitFor(() => {
          expect(inlineRect()).toEqual({ x: 0, y: 0, width: 500, height: BOUNDARY.height })
        })
      })

      it('keeps x, y and width while minimized', async () => {
        const { user } = await render(<Basic rootProps={openDefault} />)

        await user.click(minimize())

        expect(inlineRect()).toEqual({ ...POSITION, width: SIZE.width, height: NaN })
        expect(box().height).toBeLessThan(SIZE.height)
      })

      it('shows the last position and size when reopened', async () => {
        const { user } = await render(<Basic />)
        await openPanel(user)
        await dragBy(dragHandle(), 30, 20)
        await dragBy(resizeHandle('right'), 20, 0)

        await user.click(close())
        await waitFor(() => {
          expect(queryPopup()).toBe(null)
        })
        await openPanel(user)

        expect(inlineRect()).toEqual({ x: 70, y: 100, width: 260, height: 180 })
      })
    })
  })

  describe.skipIf(isJSDOM)('constraint and boundary', () => {
    it('clamps an oversized defaultSize to the boundary, which wins over minSize', async () => {
      await render(
        <Boundary
          rootProps={{
            ...openDefault,
            defaultSize: { width: 900, height: 700 },
            minSize: { width: 700, height: 500 },
          }}
        />,
      )

      expect(inlineRect()).toEqual({ x: 0, y: 0, ...BOUNDARY })
    })

    it('clamps the position so the whole panel stays inside', async () => {
      await render(<Boundary rootProps={{ ...openDefault, defaultPosition: { x: 550, y: 350 } }} />)

      expect(inlineRect()).toEqual({
        x: BOUNDARY.width - SIZE.width,
        y: BOUNDARY.height - SIZE.height,
        ...SIZE,
      })
    })

    it('raises a maxSize below minSize to it', async () => {
      await render(
        <Basic
          rootProps={{
            ...openDefault,
            minSize: { width: 200, height: 150 },
            maxSize: { width: 100, height: 100 },
          }}
        />,
      )

      expect(inlineRect()).toMatchObject({ width: 200, height: 150 })
    })

    it('keeps the previous value for a non-finite number', async () => {
      const { setProps } = await render(
        <Basic rootProps={{ ...openDefault, position: { x: 50, y: 60 } }} />,
      )

      await setProps({ rootProps: { ...openDefault, position: { x: Number.NaN, y: 70 } } })

      expect(inlineRect()).toMatchObject({ x: 50, y: 70 })

      await setProps({ rootProps: { ...openDefault, position: { x: Infinity, y: 75 } } })

      expect(inlineRect()).toMatchObject({ x: 50, y: 75 })
    })

    it('re-clamps on an element boundary resize with container-resize, then returns', async () => {
      const onPositionChange = vi.fn()
      const onSizeChange = vi.fn()
      const onPositionCommitted = vi.fn()
      const onSizeCommitted = vi.fn()
      await render(
        <Boundary
          rootProps={{
            ...openDefault,
            onPositionChange,
            onSizeChange,
            onPositionCommitted,
            onSizeCommitted,
          }}
        />,
      )
      const boundary = screen.getByTestId('boundary')

      boundary.style.width = '200px'
      await waitFor(() => {
        expect(inlineRect()).toEqual({ x: 0, y: 80, width: 200, height: 180 })
      })
      expect(values(onSizeChange).at(-1)).toEqual({ width: 200, height: 180 })
      expect(reasons(onSizeChange).at(-1)).toBe('container-resize')
      expect(values(onPositionChange).at(-1)).toEqual({ x: 0, y: 80 })
      expect(reasons(onPositionChange).at(-1)).toBe('container-resize')

      boundary.style.width = `${BOUNDARY.width}px`
      await waitFor(() => {
        expect(inlineRect()).toEqual({ ...POSITION, ...SIZE })
      })
      expect(values(onPositionChange).at(-1)).toEqual(POSITION)
      expect(reasons(onPositionChange).at(-1)).toBe('container-resize')
      expect(values(onSizeChange).at(-1)).toEqual(SIZE)
      expect(onPositionCommitted).not.toHaveBeenCalled()
      expect(onSizeCommitted).not.toHaveBeenCalled()
    })

    it('re-clamps on a viewport resize with window-resize, then returns', async () => {
      const onPositionChange = vi.fn()
      const onSizeChange = vi.fn()
      const onPositionCommitted = vi.fn()
      await render(
        <Basic
          rootProps={{ ...openDefault, onPositionChange, onSizeChange, onPositionCommitted }}
        />,
      )
      const viewport = viewportSize()

      const restore = stubViewport(200, viewport.height)
      onTestFinished(restore)
      await act(() => {
        window.dispatchEvent(new Event('resize'))
      })
      await waitFor(() => {
        expect(inlineRect()).toEqual({ x: 0, y: 80, width: 200, height: 180 })
      })
      expect(reasons(onPositionChange).at(-1)).toBe('window-resize')
      expect(reasons(onSizeChange).at(-1)).toBe('window-resize')

      restore()
      await act(() => {
        window.dispatchEvent(new Event('resize'))
      })
      await waitFor(() => {
        expect(inlineRect()).toEqual({ ...POSITION, ...SIZE })
      })
      expect(reasons(onPositionChange).at(-1)).toBe('window-resize')
      expect(onPositionCommitted).not.toHaveBeenCalled()
    })

    it('logs one error when the boundary is not the containing block of the Popup', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => error.mockRestore())
      await render(<Boundary misplaced rootProps={openDefault} />)

      await waitFor(() => {
        expect(error).toHaveBeenCalledTimes(1)
      })
      expect(String(error.mock.calls[0][0])).toBe(
        'Base UI: The FloatingPanel boundary is not the containing block of FloatingPanel.Popup. ' +
          'Positions are measured from the boundary but applied from the containing block, so the ' +
          'panel can be placed outside it. Render FloatingPanel.Portal with `container` set to the ' +
          'boundary and give the boundary `position: relative`.',
      )

      await dragBy(dragHandle(), 10, 10)
      await flushMicrotasks()
      expect(error).toHaveBeenCalledTimes(1)
    })

    it('logs nothing when the boundary is the containing block', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => error.mockRestore())

      await render(<Boundary rootProps={openDefault} />)
      await flushMicrotasks()

      expect(error).not.toHaveBeenCalled()
    })

    it('centres a panel without a position by CSS first, then by px at the same place, unreported', async () => {
      const onPositionChange = vi.fn()
      const onSizeChange = vi.fn()
      const recorder = recordInsertedStyle('popup')
      onTestFinished(recorder.stop)
      const { user } = await render(<Centered rootProps={{ onPositionChange, onSizeChange }} />)

      await user.click(trigger())
      await waitFor(() => {
        expect(popup().style.left).toMatch(/px$/)
      })

      const inserted = document.createElement('div')
      inserted.setAttribute('style', recorder.style ?? '')
      expect(inserted.style.left).toBe('50%')
      expect(inserted.style.top).toBe('50%')
      expect(inserted.style.translate).toBe('-50% -50%')
      expect(inserted.style.width).toBe('')

      const viewport = viewportSize()
      const rendered = box()
      expect(popup().style.translate).toBe('')
      expect(Math.abs(inlineRect().x - (viewport.width - rendered.width) / 2)).toBeLessThanOrEqual(
        1,
      )
      expect(
        Math.abs(inlineRect().y - (viewport.height - rendered.height) / 2),
      ).toBeLessThanOrEqual(1)
      expect(popup().style.width).toBe('')
      expect(onPositionChange).not.toHaveBeenCalled()
      expect(onSizeChange).not.toHaveBeenCalled()
    })

    it('moves a content-sized panel back inside when its content grows, with none', async () => {
      const onPositionChange = vi.fn()
      const onSizeChange = vi.fn()
      const viewport = viewportSize()
      const { setProps } = await render(
        <Centered rootProps={{ ...openDefault, onPositionChange, onSizeChange }} />,
      )
      await waitFor(() => {
        expect(popup().style.left).toMatch(/px$/)
      })
      const startY = inlineRect().y
      expect(box().bottom).toBeLessThanOrEqual(viewport.height)

      await setProps({ height: viewport.height - 60 })

      await waitFor(() => {
        expect(onPositionChange).toHaveBeenCalled()
      })
      expect(reasons(onPositionChange).at(-1)).toBe('none')
      expect(inlineRect().y).toBeLessThan(startY)
      expect(box().bottom).toBeLessThanOrEqual(viewport.height + 0.5)
      expect(box().top).toBeGreaterThanOrEqual(0)
      expect(onSizeChange).not.toHaveBeenCalled()
      expect(popup().style.height).toBe('')
    })
  })

  describe('stacking', () => {
    it('gives a single panel index 0 and data-topmost', async () => {
      await render(<Basic rootProps={openDefault} />)

      await waitFor(() => {
        expect(popup()).toHaveAttribute('data-topmost')
      })
      expect(index()).toBe('0')
    })

    it('puts the last opened panel in front', async () => {
      const { user } = await render(<Two />)

      await openPanel(user)
      await openPanel(user, '-2')

      await waitFor(() => {
        expect(popup('-2')).toHaveAttribute('data-topmost')
      })
      expect(popup()).not.toHaveAttribute('data-topmost')
      expect(index('-2')).toBe('1')
      expect(index()).toBe('0')
    })

    it('brings a panel to the front on a pointerdown in its Popup', async () => {
      const { user } = await render(<Two />)
      await openPanel(user)
      await openPanel(user, '-2')

      fireEvent.pointerDown(body(), { pointerType: 'mouse', button: 0 })
      await flushMicrotasks()

      expect(popup()).toHaveAttribute('data-topmost')
      expect(popup('-2')).not.toHaveAttribute('data-topmost')
      expect(index()).toBe('1')
      expect(index('-2')).toBe('0')
    })

    it('brings a panel to the front when focus moves into it', async () => {
      const { user } = await render(<Two />)
      await openPanel(user)
      await openPanel(user, '-2')

      await focus(field())

      expect(popup()).toHaveAttribute('data-topmost')
      expect(index()).toBe('1')
      expect(index('-2')).toBe('0')
    })

    it('gives data-topmost to the other panel when the topmost closes, and re-numbers', async () => {
      const { user } = await render(<Two />)
      await openPanel(user)
      await openPanel(user, '-2')

      await user.click(close('-2'))
      await waitFor(() => {
        expect(queryPopup('-2')).toBe(null)
      })

      expect(popup()).toHaveAttribute('data-topmost')
      expect(index()).toBe('0')
    })

    it('writes no inline z-index', async () => {
      const { user } = await render(<Two />)
      await openPanel(user)
      await openPanel(user, '-2')

      expect(popup().style.zIndex).toBe('')
      expect(popup('-2').style.zIndex).toBe('')
    })

    it('keeps the geometry and stage of each Root apart', async () => {
      const { user } = await render(<Two />)
      await openPanel(user)
      await openPanel(user, '-2')

      await user.click(maximize('-2'))

      expect(popup('-2')).toHaveAttribute('data-maximized')
      expect(popup()).not.toHaveAttribute('data-maximized')
      expect(maximize()).toHaveAttribute('aria-pressed', 'false')
    })
  })

  describe('data attributes and state', () => {
    it.each([
      {
        stage: 'normal',
        popupAttribute: null,
        pressed: null,
        dragDisabled: false,
        handlesDisabled: false,
      },
      {
        stage: 'maximized',
        popupAttribute: 'data-maximized',
        pressed: 'maximize',
        dragDisabled: true,
        handlesDisabled: true,
      },
      {
        stage: 'minimized',
        popupAttribute: 'data-minimized',
        pressed: 'minimize',
        dragDisabled: false,
        handlesDisabled: true,
      },
    ] as const)(
      'writes the attributes of the $stage stage only',
      async ({ stage, popupAttribute, pressed, dragDisabled, handlesDisabled }) => {
        await render(<Basic rootProps={{ ...openDefault, defaultStage: stage }} />)

        for (const name of POPUP_ATTRIBUTES) {
          expect(popup().hasAttribute(name)).toBe(name === popupAttribute)
        }
        expect(maximize().hasAttribute('data-pressed')).toBe(pressed === 'maximize')
        expect(minimize().hasAttribute('data-pressed')).toBe(pressed === 'minimize')
        expect(dragHandle().hasAttribute('data-disabled')).toBe(dragDisabled)
        expect(dragHandle()).not.toHaveAttribute('data-dragging')
        for (const position of HANDLE_POSITIONS) {
          expect(resizeHandle(position).hasAttribute('data-disabled')).toBe(handlesDisabled)
          expect(resizeHandle(position)).not.toHaveAttribute('data-resizing')
        }
        expect(maximize()).not.toHaveAttribute('data-disabled')
        expect(minimize()).not.toHaveAttribute('data-disabled')
      },
    )

    it('marks the DragHandle and handles data-disabled with draggable and resizable false', async () => {
      await render(<Fixed rootProps={openDefault} />)

      expect(dragHandle()).toHaveAttribute('data-disabled')
      for (const position of HANDLE_POSITIONS) {
        expect(resizeHandle(position)).toHaveAttribute('data-disabled')
      }
    })

    it("keeps Dialog's data-open on the Popup", async () => {
      await render(<Basic rootProps={openDefault} />)

      expect(popup()).toHaveAttribute('data-open')
      expect(popup()).not.toHaveAttribute('data-closed')
    })

    it('passes the Popup state to className', async () => {
      const className = vi.fn(
        (state: any) =>
          `stage-${state.stage} open-${state.open} dragging-${state.dragging} resizing-${state.resizing} topmost-${state.topmost}`,
      )
      const { user } = await render(<Basic rootProps={openDefault} popupProps={{ className }} />)

      await waitFor(() => {
        expect(popup()).toHaveClass('topmost-true')
      })
      expect(popup()).toHaveClass('stage-normal', 'open-true', 'dragging-false', 'resizing-false')

      await user.click(maximize())

      expect(popup()).toHaveClass('stage-maximized')
    })

    it('passes the states of the DragHandle, a ResizeHandle, the toggles and the Body to className', async () => {
      const { user } = await render(
        <Basic
          rootProps={openDefault}
          dragHandleProps={{
            className: (state: any) => `dragging-${state.dragging} disabled-${state.disabled}`,
          }}
          handleProps={{
            className: (state: any) =>
              `at-${state.position} resizing-${state.resizing} disabled-${state.disabled}`,
          }}
          maximizeProps={{
            className: (state: any) => `pressed-${state.pressed} disabled-${state.disabled}`,
          }}
          bodyProps={{ className: (state: any) => `stage-${state.stage}` }}
        />,
      )

      expect(dragHandle()).toHaveClass('dragging-false', 'disabled-false')
      expect(resizeHandle('top-left')).toHaveClass(
        'at-top-left',
        'resizing-false',
        'disabled-false',
      )
      expect(maximize()).toHaveClass('pressed-false', 'disabled-false')
      expect(body()).toHaveClass('stage-normal')

      await user.click(maximize())

      expect(dragHandle()).toHaveClass('disabled-true')
      expect(resizeHandle('top-left')).toHaveClass('disabled-true')
      expect(maximize()).toHaveClass('pressed-true')
      expect(body()).toHaveClass('stage-maximized')
    })

    describe.skipIf(isJSDOM)('inline geometry', () => {
      it('writes the rect, the limits and the box sizing with position fixed for the viewport', async () => {
        await render(<Basic rootProps={openDefault} />)
        const style = popup().style

        expect(style.position).toBe('fixed')
        expect(inlineRect()).toEqual({ ...POSITION, ...SIZE })
        expect(style.maxWidth).toBe('100%')
        expect(style.maxHeight).toBe('100%')
        expect(style.boxSizing).toBe('border-box')
        expect(style.transform).toBe('')
        expect(style.translate).toBe('')
      })

      it('writes position absolute for an element boundary', async () => {
        await render(<Boundary rootProps={openDefault} />)

        expect(popup().style.position).toBe('absolute')
        const boundary = screen.getByTestId('boundary').getBoundingClientRect()
        expect(box().left - boundary.left).toBe(POSITION.x)
        expect(box().top - boundary.top).toBe(POSITION.y)
      })

      it('sets the CSS variables to the rendered rect', async () => {
        const { user } = await render(<Basic rootProps={openDefault} />)

        expect(cssVar(popup(), '--panel-x')).toBe(POSITION.x)
        expect(cssVar(popup(), '--panel-y')).toBe(POSITION.y)
        expect(cssVar(popup(), '--panel-width')).toBe(SIZE.width)
        expect(cssVar(popup(), '--panel-height')).toBe(SIZE.height)

        await user.click(maximize())
        const viewport = viewportSize()

        expect(cssVar(popup(), '--panel-x')).toBe(0)
        expect(cssVar(popup(), '--panel-width')).toBe(viewport.width)
        expect(cssVar(popup(), '--panel-height')).toBe(viewport.height)
      })

      it('writes no size variables for a content-sized panel before a resize', async () => {
        await render(<Centered rootProps={openDefault} />)
        await waitFor(() => {
          expect(popup().style.left).toMatch(/px$/)
        })

        expect(cssVar(popup(), '--panel-x')).toBe(inlineRect().x)
        expect(cssVar(popup(), '--panel-width')).toBeNaN()
      })
    })
  })

  describe('server rendering', () => {
    it("renders the Trigger and no Popup on the server, as Dialog's Portal does", async () => {
      const { container } = await renderToString(<Server />)

      const button = container.querySelector('[data-testid="trigger"]')!
      expect(button).toHaveAttribute('aria-haspopup', 'dialog')
      expect(container.querySelector('[data-testid="popup"]')).toBe(null)
    })

    it('hydrates without a warning or an error', async () => {
      const { hydrate } = await renderToString(<Server />)

      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
    })

    it('opens a defaultOpen panel after hydration, named and in front', async () => {
      const { hydrate } = await renderToString(<Server />)

      await hydrate()

      const dialog = await screen.findByRole('dialog', { name: TITLE })
      expect(dialog).toHaveAttribute('tabindex', '0')
      await waitFor(() => {
        expect(dialog).toHaveAttribute('data-topmost')
      })
      expect(dialog.style.getPropertyValue('--panel-index').trim()).toBe('0')
    })

    it.skipIf(isJSDOM)(
      'opens a defaultOpen panel after hydration at its default rect',
      async () => {
        const { hydrate } = await renderToString(<Server />)

        await hydrate()

        await screen.findByRole('dialog', { name: TITLE })
        expect(inlineRect()).toEqual({ ...POSITION, ...SIZE })
      },
    )
  })
})
