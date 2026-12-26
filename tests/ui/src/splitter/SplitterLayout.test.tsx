import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, firePointer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  TestSplitter,
  focus,
  panel,
  reasons,
  root,
  separator,
  stubPointerCapture,
  values,
  wait,
  widthOf,
} from './fixtures'

/**
 * Splitter with a real layout (Chromium only): the pointer drag with its offsets from the press,
 * its four exits and the collapse threshold, focus on press, sizes with units, the container
 * resize with px constraints and `preserve-pixel-size`, Tab past a collapsed panel, and the first
 * paint of the server render. Decisions 4, 10, 12, 13, 15, 16 and the SSR section of
 * `docs/design/log/splitter.md`; 5.4, 5.5 and 5.10 of `splitter-research.md`.
 */

const INIT = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0 }

/** Panel `a` is at least 200px wide; the app takes a change only while `takes`. */
function Held(props: {
  size: number
  takes: boolean
  onValueChange: (value: any, details: any) => void
}) {
  const [value, setValue] = React.useState<any>({ a: 30, b: 70 })
  return (
    <TestSplitter
      size={props.size}
      panels={[{ value: 'a', props: { minSize: '200px' } }, 'b']}
      rootProps={{
        value,
        onValueChange: (next: any, details: any) => {
          props.onValueChange(next, details)
          if (props.takes) {
            setValue(next)
          }
        },
      }}
    />
  )
}

async function press(target: HTMLElement) {
  const box = target.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  let time = 100
  await act(async () => {
    firePointer.down(target, { ...INIT, buttons: 1, clientX: x, clientY: y, timeStamp: time })
  })
  return {
    async move(dx: number, dy = 0) {
      time += 16
      await act(async () => {
        firePointer.move(target, {
          ...INIT,
          buttons: 1,
          clientX: x + dx,
          clientY: y + dy,
          timeStamp: time,
        })
      })
    },
    async release() {
      time += 16
      await act(async () => {
        firePointer.up(target, { ...INIT, buttons: 0, clientX: x, clientY: y, timeStamp: time })
      })
    },
  }
}

describe.skipIf(isJSDOM)('Splitter layout', () => {
  const { render, renderToString } = createRenderer()
  let restorePointerCapture: () => void

  beforeEach(() => {
    restorePointerCapture = stubPointerCapture()
  })

  afterEach(() => {
    restorePointerCapture()
  })

  async function setup(props: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const result = await render(
      <TestSplitter
        {...props}
        rootProps={{ onValueChange, onValueCommitted, ...props.rootProps }}
      />,
    )
    return { ...result, onValueChange, onValueCommitted }
  }

  describe('drag', () => {
    it('moves the line with the pointer from the layout at press and commits once on release', async () => {
      const { onValueChange, onValueCommitted } = await setup()
      expect(widthOf('a')).toBe(500)
      const gesture = await press(separator())
      await gesture.move(100)
      await gesture.move(150)
      expect(values(onValueChange)).toEqual([
        { a: 60, b: 40 },
        { a: 65, b: 35 },
      ])
      expect(reasons(onValueChange)).toEqual(['drag', 'drag'])
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(widthOf('a')).toBe(650)
      await gesture.release()
      expect(values(onValueCommitted)).toEqual([{ a: 65, b: 35 }])
      expect(reasons(onValueCommitted)).toEqual(['drag'])
    })

    it('stops resizing when disabled mid-drag', async () => {
      const { setProps } = await setup()
      const gesture = await press(separator())
      await gesture.move(100)
      await setProps({ rootProps: { disabled: true } })
      await gesture.move(200)
      expect(widthOf('a')).toBe(600)
      expect(root()).not.toHaveAttribute('data-dragging')
      await gesture.release()
    })

    it('sets data-dragging and user-select: none while dragging', async () => {
      await setup()
      expect(root()).not.toHaveAttribute('data-dragging')
      const gesture = await press(separator())
      await gesture.move(50)
      expect(root()).toHaveAttribute('data-dragging')
      expect(separator()).toHaveAttribute('data-dragging')
      expect(root().style.userSelect).toBe('none')
      await gesture.release()
      expect(root()).not.toHaveAttribute('data-dragging')
      expect(separator()).not.toHaveAttribute('data-dragging')
      expect(root().style.userSelect).toBe('')
    })

    it('moves the line down in a vertical Root', async () => {
      const { onValueChange } = await setup({ rootProps: { orientation: 'vertical' } })
      const gesture = await press(separator())
      await gesture.move(0, 100)
      expect(values(onValueChange)).toEqual([{ a: 60, b: 40 }])
      await gesture.release()
    })

    it('in RTL, a move to the left grows the panel on the right', async () => {
      const onValueChange = vi.fn()
      await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <TestSplitter rootProps={{ onValueChange }} />
          </div>
        </DirectionProvider>,
      )
      expect(panel('a').getBoundingClientRect().left).toBeGreaterThan(
        panel('b').getBoundingClientRect().left,
      )
      const gesture = await press(separator())
      await gesture.move(-100)
      expect(values(onValueChange)).toEqual([{ a: 60, b: 40 }])
      await gesture.release()
    })

    it('stops at minSize until the collapse threshold and collapses past it, both ways', async () => {
      const { onValueChange } = await setup({
        panels: [{ value: 'a', props: { collapsible: true, minSize: 20 } }, 'b'],
      })
      const gesture = await press(separator())
      await gesture.move(-350)
      expect(widthOf('a')).toBe(200)
      expect(panel('a')).not.toHaveAttribute('data-collapsed')
      await gesture.move(-450)
      expect(widthOf('a')).toBe(0)
      expect(panel('a')).toHaveAttribute('data-collapsed')
      await gesture.move(-350)
      expect(widthOf('a')).toBe(200)
      await gesture.release()
      expect(values(onValueChange).map((layout) => layout.a)).toEqual([20, 0, 20])
    })

    it.each([
      {
        name: 'pointercancel',
        end: () => fireEvent.pointerCancel(separator(), { ...INIT }),
      },
      {
        name: 'lostpointercapture',
        end: () => fireEvent(separator(), new PointerEvent('lostpointercapture', { ...INIT })),
      },
      { name: 'a window blur', end: () => fireEvent.blur(window) },
    ])('ends the drag and commits on $name', async ({ end }) => {
      const { onValueChange, onValueCommitted } = await setup()
      const gesture = await press(separator())
      await gesture.move(100)
      expect(separator()).toHaveAttribute('data-dragging')
      await act(async () => {
        end()
      })
      expect(separator()).not.toHaveAttribute('data-dragging')
      expect(values(onValueCommitted)).toEqual([{ a: 60, b: 40 }])
      await gesture.move(200)
      expect(values(onValueChange)).toEqual([{ a: 60, b: 40 }])
    })

    it('does not start on a secondary button press', async () => {
      const { onValueChange } = await setup()
      const box = separator().getBoundingClientRect()
      const x = box.left + box.width / 2
      await act(async () => {
        firePointer.down(separator(), {
          ...INIT,
          button: 2,
          buttons: 2,
          clientX: x,
          clientY: 50,
          timeStamp: 100,
        })
        firePointer.move(separator(), {
          ...INIT,
          buttons: 2,
          clientX: x + 100,
          clientY: 50,
          timeStamp: 116,
        })
      })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(separator()).not.toHaveAttribute('data-dragging')
    })
  })

  describe('focus', () => {
    it.each([
      { name: 'without hovering first', hover: false },
      { name: 'after hovering', hover: true },
    ])(
      'a press focuses the Separator without :focus-visible, and arrows then resize ($name)',
      async ({ hover }) => {
        const { user, onValueChange } = await setup({ around: true })
        await focus(screen.getByTestId('before'))
        expect(separator()).not.toHaveFocus()
        if (hover) {
          await user.hover(separator())
        }
        const gesture = await press(separator())
        await gesture.release()
        expect(separator()).toHaveFocus()
        expect(separator().matches(':focus-visible')).toBe(false)
        await user.keyboard('{ArrowRight}')
        expect(values(onValueChange)).toEqual([{ a: 51, b: 49 }])
      },
    )

    it('keeps focus on the Separator after a drag', async () => {
      await setup()
      const gesture = await press(separator())
      await gesture.move(100)
      await gesture.release()
      expect(separator()).toHaveFocus()
    })

    it('Tab skips the content of a panel collapsed to 0', async () => {
      const { user } = await setup({
        actions: true,
        around: true,
        panels: [{ value: 'a', props: { collapsible: true, minSize: 20 } }, 'b'],
      })
      // The browser's own Tab: user-event's moves to the previous focusable element and ignores
      // inert.
      const { userEvent: browserUser } = await import('vitest/browser')
      await focus(separator())
      await act(async () => browserUser.keyboard('{Shift>}{Tab}{/Shift}'))
      expect(screen.getByTestId('action-a')).toHaveFocus()
      await focus(separator())
      await user.keyboard('{Enter}')
      expect(panel('a')).toHaveAttribute('inert')
      await act(async () => browserUser.keyboard('{Shift>}{Tab}{/Shift}'))
      expect(screen.getByTestId('before')).toHaveFocus()
    })

    it('Tab reaches the content of a panel collapsed to a collapsedSize above 0', async () => {
      const { user } = await setup({
        actions: true,
        around: true,
        panels: [{ value: 'a', props: { collapsible: true, minSize: 20, collapsedSize: 5 } }, 'b'],
      })
      const { userEvent: browserUser } = await import('vitest/browser')
      await focus(separator())
      await user.keyboard('{Enter}')
      expect(panel('a')).toHaveAttribute('data-collapsed')
      await act(async () => browserUser.keyboard('{Shift>}{Tab}{/Shift}'))
      expect(screen.getByTestId('action-a')).toHaveFocus()
    })
  })

  describe('units', () => {
    it('sizes a panel from a px defaultSize', async () => {
      await setup({ panels: [{ value: 'a', props: { defaultSize: '300px' } }, 'b'] })
      await waitFor(() => expect(separator()).toHaveAttribute('aria-valuenow', '30'))
      expect(widthOf('a')).toBe(300)
      expect(widthOf('b')).toBe(700)
    })

    it('reports a px minSize in aria-valuemin', async () => {
      await setup({ panels: [{ value: 'a', props: { minSize: '200px' } }, 'b'] })
      await waitFor(() => expect(separator()).toHaveAttribute('aria-valuemin', '20'))
    })

    it('reports a px minSize that changes the layout at the first measurement, with reason container-resize', async () => {
      const { onValueChange, onValueCommitted } = await setup({
        panels: [{ value: 'a', props: { minSize: '200px' } }, 'b'],
        rootProps: { defaultValue: { a: 10, b: 90 } },
      })
      await waitFor(() => expect(onValueChange).toHaveBeenCalled())
      expect(values(onValueChange)).toEqual([{ a: 20, b: 80 }])
      expect(reasons(onValueChange)).toEqual(['container-resize'])
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(widthOf('a')).toBe(200)
    })

    it('resizes to a px size through actionsRef.resize', async () => {
      const actionsRef = { current: null as any }
      const { onValueChange } = await setup({ rootProps: { actionsRef } })
      await act(async () => {
        actionsRef.current.resize('a', '240px')
      })
      expect(values(onValueChange)).toEqual([{ a: 24, b: 76 }])
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
      expect(widthOf('a')).toBe(240)
    })

    it('moves by a step and a largeStep with a unit', async () => {
      const { user } = await setup({ rootProps: { step: '40px', largeStep: '250px' } })
      await focus(separator())
      await user.keyboard('{ArrowRight}')
      expect(widthOf('a')).toBe(540)
      expect(separator()).toHaveAttribute('aria-valuenow', '54')
      await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
      expect(widthOf('a')).toBe(290)
    })

    it('gives the size of a panel in px in the change details', async () => {
      const onValueCommitted = vi.fn()
      const actionsRef = { current: null as any }
      await setup({ rootProps: { actionsRef, onValueCommitted } })
      await act(async () => {
        actionsRef.current.resize('a', '240px')
      })
      const details = onValueCommitted.mock.calls[0][1]
      expect(details.getSizeInPixels('a')).toBeCloseTo(240)
      expect(details.getSizeInPixels('b')).toBeCloseTo(760)
    })
  })

  describe('container resize', () => {
    it('keeps a minSize="200px" panel at 200px when the Root shrinks and restores the requested sizes when it grows', async () => {
      const props = {
        panels: [{ value: 'a', props: { minSize: '200px' } }, 'b'],
        rootProps: { defaultValue: { a: 30, b: 70 } },
      }
      const { setProps, onValueChange, onValueCommitted } = await setup(props)
      expect(widthOf('a')).toBe(300)
      await wait(50)
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({ size: 500 })
      await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1))
      expect(widthOf('a')).toBe(200)
      expect(values(onValueChange)).toEqual([{ a: 40, b: 60 }])
      expect(separator()).toHaveAttribute('aria-valuenow', '40')
      await setProps({ size: 1000 })
      await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(2))
      expect(values(onValueChange)[1]).toEqual({ a: 30, b: 70 })
      expect(reasons(onValueChange)).toEqual(['container-resize', 'container-resize'])
      expect(widthOf('a')).toBe(300)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('keeps a minSize="200px" panel at 200px when the Root shrinks after a change the app ignored', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Held size={1000} takes={false} onValueChange={onValueChange} />,
      )
      await wait(50)
      await focus(separator())
      await user.keyboard('{ArrowRight}')
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(widthOf('a')).toBe(300)

      await setProps({ takes: true, size: 500 })
      await waitFor(() => expect(separator()).toHaveAttribute('aria-valuenow', '40'))
      expect(widthOf('a')).toBe(200)
      expect(reasons(onValueChange)).toEqual(['keyboard', 'container-resize'])
      expect(values(onValueChange)[1]).toEqual({ a: 40, b: 60 })
    })

    it('keeps the layout of the app when the Root is resized after two drags the app ignored', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <Held size={1000} takes={false} onValueChange={onValueChange} />,
      )
      await wait(50)
      const gesture = await press(separator())
      await gesture.move(100)
      await gesture.move(200)
      await gesture.release()
      expect(values(onValueChange)).toEqual([
        { a: 40, b: 60 },
        { a: 50, b: 50 },
      ])
      expect(widthOf('a')).toBe(300)

      await setProps({ takes: true, size: 2000 })
      await waitFor(() => expect(widthOf('a')).toBeGreaterThan(300))
      await wait(100)
      expect(widthOf('a')).toBe(600)
      expect(reasons(onValueChange)).toEqual(['drag', 'drag'])
    })

    it('asks once for each size of the Root while the app ignores the change', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <Held size={1000} takes={false} onValueChange={onValueChange} />,
      )
      await wait(50)
      await setProps({ size: 500 })
      await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1))
      await wait(100)
      expect(reasons(onValueChange)).toEqual(['container-resize'])
    })

    it('keeps a preserve-pixel-size panel’s px size when the Root grows', async () => {
      const { setProps, onValueChange } = await setup({
        panels: [{ value: 'a', props: { resizeBehavior: 'preserve-pixel-size' } }, 'b'],
        rootProps: { defaultValue: { a: 20, b: 80 } },
      })
      expect(widthOf('a')).toBe(200)
      await setProps({ size: 2000 })
      await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1))
      expect(values(onValueChange)).toEqual([{ a: 10, b: 90 }])
      expect(reasons(onValueChange)).toEqual(['container-resize'])
      expect(widthOf('a')).toBe(200)
    })

    it('shares the change by percent with the default resizeBehavior', async () => {
      const { setProps, onValueChange } = await setup({
        rootProps: { defaultValue: { a: 20, b: 80 } },
      })
      await setProps({ size: 2000 })
      await waitFor(() => expect(widthOf('a')).toBe(400))
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('server rendering', () => {
    it('paints the panels at 30% and 70% of the shared space before hydration', async () => {
      const { container } = await renderToString(
        <TestSplitter rootProps={{ defaultValue: { a: 30, b: 70 } }} />,
      )
      const width = (key: string) =>
        container.querySelector(`[data-testid="panel-${key}"]`)!.getBoundingClientRect().width
      expect(width('a')).toBe(300)
      expect(width('b')).toBe(700)
    })
  })
})
