import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  BLUE,
  Controlled,
  Inline,
  type PointerType,
  areaThumb,
  areaX,
  areaY,
  focus,
  pointer,
  reasons,
  rect,
  stubPointerCapture,
  stubRect,
  values,
} from './fixtures'

/**
 * ColorPicker.Area and AreaThumb: two visually hidden range inputs, one Tab stop, the axis keys,
 * and the 2D pointer session. The spec is `docs/design/log/color-picker.md` (rows 6, 7, 15, 16)
 * and section 5 of `color-picker-research.md`. `BLUE` is hsv(210 50% 80%): x is saturation, y is
 * brightness.
 */

const area = () => screen.getByTestId('area')

describe('<ColorPicker.Area />', () => {
  const { render } = createRenderer()

  describe('semantics', () => {
    it('renders two range inputs, horizontal and vertical, each with its own channel value', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      const inputs = Array.from(areaThumb().querySelectorAll('input'))
      expect(inputs).toHaveLength(2)
      expect(inputs.every((input) => input.type === 'range')).toBe(true)
      expect(areaX()).toHaveAttribute('aria-orientation', 'horizontal')
      expect(areaY()).toHaveAttribute('aria-orientation', 'vertical')
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(areaY()).toHaveAttribute('aria-valuenow', '80')
      expect(areaX()).toHaveAttribute('aria-valuemin', '0')
      expect(areaX()).toHaveAttribute('aria-valuemax', '100')
      expect(screen.getAllByRole('slider', { name: /Saturation|Brightness/ })).toEqual([
        areaX(),
        areaY(),
      ])
    })

    it('gives both inputs the "2D slider" role description and hides neither', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(areaX()).toHaveAttribute('aria-roledescription', '2D slider')
      expect(areaY()).toHaveAttribute('aria-roledescription', '2D slider')
      expect(areaX()).not.toHaveAttribute('aria-hidden')
      expect(areaY()).not.toHaveAttribute('aria-hidden')
    })

    it('names the inputs with the Field label and the channel', async () => {
      await render(
        <Field.Root>
          <Field.Label>Background</Field.Label>
          <Inline rootProps={{ 'aria-label': undefined, defaultValue: BLUE }} />
        </Field.Root>,
      )
      expect(areaX()).toHaveAccessibleName('Background Saturation')
      expect(areaY()).toHaveAccessibleName('Background Brightness')
    })

    it('carries no name on the inputs', async () => {
      await render(<Inline rootProps={{ name: 'color', defaultValue: BLUE }} />)
      expect(areaX()).not.toHaveAttribute('name')
      expect(areaY()).not.toHaveAttribute('name')
    })

    it('sets the gradient CSS variables on the Area', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(area().style.getPropertyValue('--area-background')).not.toBe('')
      expect(area().style.getPropertyValue('--hue-color')).not.toBe('')
    })

    it.skipIf(isJSDOM)('sets touch-action: none on the Area', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(getComputedStyle(area()).touchAction).toBe('none')
    })

    it('replaces the value texts with getAriaValueText', async () => {
      await render(
        <Inline
          rootProps={{ defaultValue: BLUE }}
          partProps={{
            areaThumb: { getAriaValueText: (channel: string) => `custom ${channel}` },
          }}
        />,
      )
      await focus(areaX())
      expect(areaX()).toHaveAttribute('aria-valuetext', 'custom saturation')
      expect(areaY()).toHaveAttribute('aria-valuetext', 'custom brightness')
    })

    it('sets data-focused on the thumb while an input has focus', async () => {
      await render(<Inline around rootProps={{ defaultValue: BLUE }} />)
      expect(areaThumb()).not.toHaveAttribute('data-focused')
      await focus(areaX())
      expect(areaThumb()).toHaveAttribute('data-focused')
      await focus(screen.getByText('after'))
      expect(areaThumb()).not.toHaveAttribute('data-focused')
    })
  })

  describe('focus', () => {
    it('is one Tab stop: the x input', async () => {
      const { user } = await render(
        <Inline around parts={['area']} rootProps={{ defaultValue: BLUE }} />,
      )
      expect(areaX()).toHaveAttribute('tabindex', '0')
      expect(areaY()).toHaveAttribute('tabindex', '-1')
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(areaX()).toHaveFocus()
      await user.tab()
      expect(screen.getByText('after')).toHaveFocus()
    })
  })

  describe('keyboard', () => {
    it.each([
      { key: '{ArrowRight}', expected: '#6498cc', focused: 'x' },
      { key: '{ArrowLeft}', expected: '#689acc', focused: 'x' },
      { key: '{ArrowUp}', expected: '#679bcf', focused: 'y' },
      { key: '{ArrowDown}', expected: '#6597c9', focused: 'y' },
      { key: '{Shift>}{ArrowRight}{/Shift}', expected: '#528fcc', focused: 'x' },
      { key: '{PageUp}', expected: '#73ace6', focused: 'y' },
      { key: '{PageDown}', expected: '#5986b3', focused: 'y' },
      { key: '{Home}', expected: '#cccccc', focused: 'x' },
      { key: '{End}', expected: '#0066cc', focused: 'x' },
    ])('$key from the x input emits $expected', async ({ key, expected, focused }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await focus(areaX())
      await user.keyboard(key)
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(focused === 'x' ? areaX() : areaY()).toHaveFocus()
    })

    it('raises y with Up Arrow on the x input and moves focus to the y input', async () => {
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      await focus(areaX())
      expect(areaX()).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(areaY()).toHaveFocus()
      expect(areaY()).toHaveAttribute('aria-valuenow', '81')
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(areaThumb().style.top).toBe('19%')
    })

    it('moves focus back to the x input with Left or Right on the y input', async () => {
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      await focus(areaY())
      expect(areaY()).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(areaX()).toHaveFocus()
      expect(areaX()).toHaveAttribute('aria-valuenow', '51')
    })

    it('mirrors Left and Right in RTL', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Inline rootProps={{ defaultValue: BLUE, onValueChange }} />
        </DirectionProvider>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowLeft}')
      expect(values(onValueChange)).toEqual(['#6498cc'])
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(values(onValueChange)).toEqual(['#6498cc', BLUE, '#689acc'])
    })

    it('does not mirror Up and Down in RTL', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Inline rootProps={{ defaultValue: BLUE, onValueChange }} />
        </DirectionProvider>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowUp}')
      expect(values(onValueChange)).toEqual(['#679bcf'])
    })

    it('stops at the ends of each axis', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ defaultValue: '#0080ff', onValueChange }} />,
      )
      expect(areaX()).toHaveAttribute('aria-valuenow', '100')
      expect(areaY()).toHaveAttribute('aria-valuenow', '100')
      await focus(areaX())
      await user.keyboard('{ArrowRight}{End}{ArrowUp}{PageUp}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('keeps the hue and saturation through black: Page Down to 0, then back up', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await focus(areaY())
      await user.keyboard('{PageDown}'.repeat(8))
      expect(values(onValueChange).at(-1)).toBe('#000000')
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      await user.keyboard('{PageUp}'.repeat(8))
      expect(values(onValueChange).at(-1)).toBe(BLUE)
    })

    it('keeps the hue through black when a controlled parent echoes the values', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled initial={BLUE} onValueChange={onValueChange} />)
      await focus(areaY())
      await user.keyboard('{PageDown}'.repeat(8))
      expect(values(onValueChange).at(-1)).toBe('#000000')
      await user.keyboard('{PageUp}'.repeat(8))
      expect(values(onValueChange).at(-1)).toBe(BLUE)
    })

    it('uses xStep and yLargeStep', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          rootProps={{ defaultValue: BLUE, onValueChange }}
          partProps={{ area: { xStep: 10, yLargeStep: 20 } }}
        />,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(areaX()).toHaveAttribute('aria-valuenow', '60')
      await user.keyboard('{PageDown}')
      expect(areaY()).toHaveAttribute('aria-valuenow', '60')
    })

    it('puts xChannel and yChannel on the axes', async () => {
      await render(
        <Inline
          rootProps={{ defaultValue: BLUE }}
          partProps={{ area: { xChannel: 'hue', yChannel: 'saturation' } }}
        />,
      )
      expect(areaX()).toHaveAccessibleName('Background, Hue')
      expect(areaY()).toHaveAccessibleName('Background, Saturation')
      expect(areaX()).toHaveAttribute('aria-valuenow', '210')
      expect(areaY()).toHaveAttribute('aria-valuenow', '50')
    })
  })

  describe.skipIf(isJSDOM)('pointer', () => {
    let restore: () => void
    beforeAll(() => {
      restore = stubPointerCapture()
    })
    afterAll(() => {
      restore()
    })

    it.each(['mouse', 'touch', 'pen'] as PointerType[])(
      'sets both channels from the point of a %s press and focuses the x input',
      async (pointerType) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }} />)
        stubRect(area())
        expect(areaX()).not.toHaveFocus()
        await pointer.press(area(), 25, 40, pointerType)
        expect(values(onValueChange)).toEqual(['#738699'])
        expect(reasons(onValueChange)).toEqual(['track-press'])
        expect(areaX()).toHaveAttribute('aria-valuenow', '25')
        expect(areaY()).toHaveAttribute('aria-valuenow', '60')
        expect(areaX()).toHaveFocus()
        expect(values(onValueCommitted)).toEqual(['#738699'])
      },
    )

    it('mirrors the x position in RTL', async () => {
      const onValueChange = vi.fn()
      await render(
        <DirectionProvider direction="rtl">
          <Inline rootProps={{ defaultValue: BLUE, onValueChange }} />
        </DirectionProvider>,
      )
      stubRect(area())
      await pointer.press(area(), 25, 40)
      expect(values(onValueChange)).toEqual(['#266099'])
    })

    it.each(['mouse', 'touch', 'pen'] as PointerType[])(
      'does not move the thumb on a %s press on it, and keeps the offset while dragging',
      async (pointerType) => {
        const onValueChange = vi.fn()
        await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange }} />)
        stubRect(area())
        stubRect(areaThumb(), rect(45, 15, 10, 10))
        await pointer.down(areaThumb(), 52, 22, pointerType)
        expect(onValueChange).not.toHaveBeenCalled()
        await pointer.move(62, 22, pointerType)
        expect(values(onValueChange)).toEqual(['#528fcc'])
        expect(areaY()).toHaveAttribute('aria-valuenow', '80')
        await pointer.up(62, 22, pointerType)
      },
    )

    it.each(['mouse', 'touch', 'pen'] as PointerType[])(
      'continues a %s drag outside the Area and commits once on release',
      async (pointerType) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }} />)
        stubRect(area())
        await pointer.down(area(), 25, 40, pointerType)
        await pointer.move(60, 30, pointerType)
        expect(area()).toHaveAttribute('data-dragging')
        await pointer.move(150, -50, pointerType)
        expect(onValueChange).toHaveBeenCalledTimes(3)
        expect(values(onValueChange)[0]).toBe('#738699')
        expect(values(onValueChange)[2]).toBe('#0080ff')
        expect(reasons(onValueChange).slice(1)).toEqual(['drag', 'drag'])
        expect(onValueCommitted).not.toHaveBeenCalled()
        await pointer.up(150, -50, pointerType)
        expect(values(onValueCommitted)).toEqual(['#0080ff'])
        expect(reasons(onValueCommitted)).toEqual(['drag'])
        expect(area()).not.toHaveAttribute('data-dragging')
      },
    )

    it.each(['mouse', 'pen'] as PointerType[])(
      'commits a %s drag on pointercancel',
      async (pointerType) => {
        const onValueCommitted = vi.fn()
        await render(<Inline rootProps={{ defaultValue: BLUE, onValueCommitted }} />)
        stubRect(area())
        await pointer.down(area(), 25, 40, pointerType)
        await pointer.move(150, -50, pointerType)
        expect(onValueCommitted).not.toHaveBeenCalled()
        await pointer.cancel(area(), pointerType)
        expect(values(onValueCommitted)).toEqual(['#0080ff'])
        await pointer.move(10, 90, pointerType)
        expect(onValueCommitted).toHaveBeenCalledTimes(1)
      },
    )

    it('keeps the hue after a drag to black: dragging up returns to the previous hue', async () => {
      const onValueChange = vi.fn()
      await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange }} />)
      stubRect(area())
      await pointer.down(area(), 50, 60)
      await pointer.move(50, 100)
      expect(values(onValueChange).at(-1)).toBe('#000000')
      await pointer.move(50, 20)
      await pointer.up(50, 20)
      expect(values(onValueChange).at(-1)).toBe(BLUE)
    })

    it('keeps the hue after a drag to black with a controlled parent echoing the values', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled initial={BLUE} onValueChange={onValueChange} />)
      stubRect(area())
      await pointer.down(area(), 50, 60)
      await pointer.move(50, 100)
      await pointer.up(50, 100)
      expect(values(onValueChange).at(-1)).toBe('#000000')
      await pointer.press(area(), 50, 20)
      expect(values(onValueChange).at(-1)).toBe(BLUE)
    })

    it('ignores the pointer when disabled or read only', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <Inline rootProps={{ defaultValue: BLUE, disabled: true, onValueChange }} />,
      )
      stubRect(area())
      await pointer.press(area(), 25, 40)
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({ rootProps: { defaultValue: BLUE, readOnly: true, onValueChange } })
      stubRect(area())
      await pointer.press(area(), 25, 40)
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({ rootProps: { defaultValue: BLUE, onValueChange } })
      stubRect(area())
      await pointer.press(area(), 25, 40)
      expect(values(onValueChange)).toEqual(['#738699'])
    })
  })
})
