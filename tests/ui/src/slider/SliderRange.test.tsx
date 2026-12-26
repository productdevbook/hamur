import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent } from '@mui/internal-test-utils'
import {
  ControlledRange,
  RangeSlider,
  ReactingRange,
  StyledRange,
  byTestId,
  control,
  inputs,
  range,
  root,
} from './fixtures'

/** The Root's `--slider-range-start` and `--slider-range-end`, run on every framework. */

async function key(input: HTMLInputElement, name: string) {
  await act(() => input.focus())
  await fireEvent.keyDown(input, { key: name })
}

const pointerAt = (clientX: number) => ({
  pointerType: 'mouse',
  isPrimary: true,
  button: 0,
  buttons: 1,
  clientX,
  clientY: 10,
})

describe('<Slider.Root /> range variables', () => {
  const { render, renderToString } = createRenderer()

  it('updates the native bounds of thumbs that cannot cross or push', async () => {
    await render(
      <RangeSlider
        rootProps={{
          defaultValue: [20, 60],
          minStepsBetweenValues: 5,
          thumbCollisionBehavior: 'none',
        }}
      />,
    )
    expect(inputs()[0].max).toBe('55')
    expect(inputs()[1].min).toBe('25')
    await key(inputs()[1], 'ArrowRight')
    expect(inputs()[0].max).toBe('56')
    await key(inputs()[0], 'End')
    expect(inputs()[0].value).toBe('56')
    expect(inputs()[1].min).toBe('61')
  })

  it('keeps values that start closer than the minimum distance inside their own bounds', async () => {
    await render(
      <RangeSlider
        rootProps={{
          defaultValue: [2, 4],
          minStepsBetweenValues: 5,
          thumbCollisionBehavior: 'none',
        }}
      />,
    )
    expect(inputs().map((input) => input.value)).toEqual(['2', '4'])
    expect(inputs()[0].max).toBe('2')
    expect(inputs()[1].min).toBe('4')
  })

  it('accepts a decimal step that leaves exactly the minimum distance', async () => {
    await render(
      <RangeSlider
        rootProps={{
          defaultValue: [0.1, 0.3],
          min: 0,
          max: 1,
          step: 0.1,
          minStepsBetweenValues: 1,
        }}
      />,
    )
    await key(inputs()[0], 'ArrowRight')
    expect(inputs()[0].value).toBe('0.2')
    await key(inputs()[0], 'ArrowRight')
    expect(inputs()[0].value).toBe('0.2')
  })

  it.each([
    { name: 'one value', rootProps: { defaultValue: 30 }, expected: ['0%', '30%'] },
    { name: 'two values', rootProps: { defaultValue: [20, 60] }, expected: ['20%', '60%'] },
    {
      name: 'unsorted values on their own scale',
      rootProps: { defaultValue: [260, 80], min: 0, max: 400 },
      expected: ['20%', '65%'],
    },
    {
      name: 'a negative min',
      rootProps: { defaultValue: [-50, 50], min: -100, max: 100 },
      expected: ['25%', '75%'],
    },
  ])('carries both for $name', async ({ rootProps, expected }) => {
    await render(<RangeSlider rootProps={rootProps} />)

    expect(range()).toEqual(expected)
  })

  it('carries 0% for both when min equals max', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    await render(<RangeSlider rootProps={{ defaultValue: [5, 5], min: 5, max: 5 }} />)

    expect(range()).toEqual(['0%', '0%'])
  })

  /** Focuses the first thumb without a visible focus and reads it each time it is focused again. */
  async function pressOnFocused(name: string) {
    const input = inputs()[0]
    await act(() => input.focus({ focusVisible: false } as FocusOptions))
    expect(input.matches(':focus-visible')).toBe(false)
    const seen: Array<Array<string | null>> = []
    // Capture: a restoring focus stops the listeners after it.
    input.addEventListener(
      'focus',
      () => seen.push([input.value, input.getAttribute('aria-valuetext')]),
      true,
    )
    await act(async () => {
      fireEvent.keyDown(input, { key: name })
    })
    return { input, seen }
  }

  it.skipIf(isJSDOM)(
    'holds the new value and its text when a key focuses the thumb again',
    async () => {
      await render(<RangeSlider rootProps={{ defaultValue: [20, 60] }} />)

      const { input, seen } = await pressOnFocused('ArrowRight')

      expect(seen).toEqual([['21', '21 start range']])
      expect(input.matches(':focus-visible')).toBe(true)
    },
  )

  it.skipIf(isJSDOM)(
    'holds the kept value and its text on that focus when the change is refused',
    async () => {
      await render(<ControlledRange hold />)

      const { seen } = await pressOnFocused('ArrowRight')

      expect(seen).toEqual([['20', '20 start range']])
    },
  )

  it.skipIf(isJSDOM)('does not focus the thumb again when the change disables it', async () => {
    await render(<ReactingRange to="disable" />)

    const { input, seen } = await pressOnFocused('ArrowRight')

    expect(input.disabled).toBe(true)
    expect(document.activeElement).not.toBe(input)
    expect(seen).toEqual([])
  })

  it.skipIf(isJSDOM)('leaves the focus where the change moved it', async () => {
    await render(<ReactingRange to="move" />)

    const { seen } = await pressOnFocused('ArrowRight')

    expect(document.activeElement).toBe(byTestId('elsewhere'))
    expect(seen).toEqual([])
  })

  it('follows the keyboard', async () => {
    await render(<RangeSlider rootProps={{ defaultValue: [20, 60] }} />)
    expect(range()).toEqual(['20%', '60%'])

    await key(inputs()[0], 'ArrowRight')
    expect(range()).toEqual(['21%', '60%'])

    await key(inputs()[1], 'End')
    expect(range()).toEqual(['21%', '100%'])
  })

  it('clears the dragging state when disabled mid-drag', async () => {
    const rootProps = { defaultValue: [20, 60] }
    const { setProps } = await render(<RangeSlider rootProps={rootProps} />)
    if (isJSDOM) {
      vi.spyOn(control(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20))
    }
    const box = control().getBoundingClientRect()
    await fireEvent.pointerDown(control(), pointerAt(box.left + box.width / 2))
    expect(root()).toHaveAttribute('data-dragging')
    await setProps({ rootProps: { ...rootProps, disabled: true } })
    expect(root()).not.toHaveAttribute('data-dragging')
  })

  it('ends a pointer drag when the control loses capture', async () => {
    await render(<RangeSlider rootProps={{ defaultValue: [20, 60] }} />)
    if (isJSDOM) {
      vi.spyOn(control(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20))
    }
    const box = control().getBoundingClientRect()
    await fireEvent.pointerDown(control(), pointerAt(box.left + box.width / 2))
    expect(root()).toHaveAttribute('data-dragging')
    await fireEvent(control(), new PointerEvent('lostpointercapture', { bubbles: true }))
    expect(root()).not.toHaveAttribute('data-dragging')
  })

  it('ignores a second pointer during a pen drag', async () => {
    const onValueCommitted = vi.fn()
    await render(<RangeSlider rootProps={{ defaultValue: [20, 60], onValueCommitted }} />)
    if (isJSDOM) {
      vi.spyOn(control(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20))
      control().hasPointerCapture = () => false
    }
    const box = control().getBoundingClientRect()
    const pen = { ...pointerAt(box.left + box.width * 0.7), pointerType: 'pen' }
    const other = { ...pointerAt(box.left + box.width * 0.9), pointerId: 9, pointerType: 'touch' }
    await fireEvent.pointerDown(control(), pen)
    await fireEvent.pointerMove(document.body, other)
    await fireEvent.pointerUp(document.body, { ...other, buttons: 0 })
    expect(range()).toEqual(['20%', '70%'])
    expect(onValueCommitted).not.toHaveBeenCalled()
    await fireEvent.pointerUp(document.body, { ...pen, buttons: 0 })
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
  })

  it('follows a drag before the release', async () => {
    const onValueCommitted = vi.fn()
    await render(<RangeSlider rootProps={{ defaultValue: [20, 60], onValueCommitted }} />)
    if (isJSDOM) {
      // jsdom has no layout and no pointer capture.
      vi.spyOn(control(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20))
      control().hasPointerCapture = () => false
    }
    const box = control().getBoundingClientRect()
    const at = (share: number) => ({
      ...pointerAt(box.left + box.width * share),
      clientY: box.top + box.height / 2,
    })

    await fireEvent.pointerDown(control(), at(0.7))
    expect(range()).toEqual(['20%', '70%'])

    await fireEvent.pointerMove(document.body, at(0.9))
    expect(range()).toEqual(['20%', '90%'])
    expect(onValueCommitted).not.toHaveBeenCalled()

    await fireEvent.pointerUp(document.body, { ...at(0.9), buttons: 0 })
    expect(range()).toEqual(['20%', '90%'])
  })

  it('follows a controlled value set from outside', async () => {
    const { user } = await render(<ControlledRange />)
    expect(range()).toEqual(['20%', '60%'])

    await user.click(byTestId('set'))

    expect(range()).toEqual(['30%', '90%'])
  })

  it('stays with a controlled value whose owner drops the change', async () => {
    await render(<ControlledRange hold />)

    await key(inputs()[0], 'ArrowRight')

    expect(range()).toEqual(['20%', '60%'])
  })

  it("keeps the user's style on the Root, also after it changes", async () => {
    const { user } = await render(<StyledRange />)
    expect(root().style.width).toBe('200px')
    expect(root().style.getPropertyValue('--own-gap')).toBe('3px')
    expect(range()).toEqual(['20%', '60%'])

    await key(inputs()[0], 'ArrowRight')
    expect(root().style.width).toBe('200px')
    expect(range()).toEqual(['21%', '60%'])

    await user.click(byTestId('widen'))
    expect(root().style.width).toBe('300px')
    expect(root().style.getPropertyValue('--own-gap')).toBe('3px')
    expect(range()).toEqual(['21%', '60%'])
  })

  it('renders them on the server and hydrates them', async () => {
    const { container, hydrate } = await renderToString(
      <RangeSlider rootProps={{ defaultValue: [20, 60] }} />,
    )
    const served = container.querySelector('[data-testid="root"]') as HTMLElement
    expect(range(served)).toEqual(['20%', '60%'])

    await hydrate()

    expect(range()).toEqual(['20%', '60%'])
  })

  describe.skipIf(isJSDOM)('layout', () => {
    it('is inherited by every part', async () => {
      await render(<RangeSlider rootProps={{ defaultValue: [20, 60] }} />)

      for (const testId of ['selected', 'control', 'indicator', 'thumb-0']) {
        const style = getComputedStyle(byTestId(testId))
        expect(style.getPropertyValue('--slider-range-start')).toBe('20%')
        expect(style.getPropertyValue('--slider-range-end')).toBe('60%')
      }
    })

    it.each([
      { name: 'center alignment', rtl: false, edge: false },
      { name: 'center alignment right to left', rtl: true, edge: false },
      { name: 'edge alignment with the inset', rtl: false, edge: true },
      { name: 'edge alignment with the inset right to left', rtl: true, edge: true },
    ])("clips a layer at the thumbs' centres with $name", async ({ rtl, edge }) => {
      await render(
        <RangeSlider
          rtl={rtl}
          inset={edge}
          rootProps={{ defaultValue: [20, 70], thumbAlignment: edge ? 'edge' : 'center' }}
        />,
      )
      const centre = (testId: string) => {
        const box = byTestId(testId).getBoundingClientRect()
        return box.left + box.width / 2
      }
      const box = byTestId('selected').getBoundingClientRect()
      // A clipped part of an element takes no hit, so hit testing reads the painted edges.
      const painted = (x: number) =>
        document.elementFromPoint(x, box.top + box.height / 2) === byTestId('selected')
      const [left, right] = [centre('thumb-0'), centre('thumb-1')].sort((a, b) => a - b)

      await vi.waitFor(() => expect(painted(left + 2)).toBe(true))
      expect(painted(left - 2)).toBe(false)
      expect(painted(right - 2)).toBe(true)
      expect(painted(right + 2)).toBe(false)
    })

    it('takes a press on the Control and none on what lies beside it', async () => {
      const onValueChange = vi.fn()
      await render(<RangeSlider rootProps={{ defaultValue: [20, 60], onValueChange }} />)
      const press = async (testId: string) => {
        const target = byTestId(testId)
        const box = target.getBoundingClientRect()
        const at = { ...pointerAt(box.left + box.width * 0.9), clientY: box.top + box.height / 2 }
        await fireEvent.pointerDown(target, at)
        await fireEvent.pointerUp(target, { ...at, buttons: 0 })
      }

      await press('selected')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(range()).toEqual(['20%', '60%'])

      await press('control')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(range()[1]).not.toBe('60%')
    })
  })
})
