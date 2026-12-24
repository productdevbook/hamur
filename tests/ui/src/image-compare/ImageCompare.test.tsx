import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM, mockRuntimeLocale } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'
import {
  Compare,
  Controlled,
  type PointerType,
  after,
  ariaAttributes,
  before,
  divider,
  focus,
  formattedValue,
  handle,
  input,
  pointAt,
  pointDown,
  pointer,
  press,
  reasons,
  root,
  valueText,
  values,
} from './fixtures'

/**
 * The behavior tests of ImageCompare. Upstream has no comparison component, so this file is the
 * spec (the decision of `docs/design/log/image-compare-research.md`, sections 6.2 to 6.13): it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * Expected text is formatted with `Intl.NumberFormat` in the runtime default locale, never a
 * hardcoded locale, except where a test passes `locale` or renders on the server (`en-US` until
 * hydration). Pointer geometry needs layout and runs in Chromium only, each point computed from the
 * Root's box. The development warning for a Handle with no name is the adapters' own tests.
 */

const position = () => root().style.getPropertyValue('--image-compare-position')

const stateClass = (state: any) =>
  `value-${state.value} ${state.orientation} dragging-${state.dragging} disabled-${state.disabled}`

describe('<ImageCompare />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders every part as a div and the Root with no role', async () => {
      await render(<Compare />)

      for (const part of [root(), before(), after(), divider(), handle()]) {
        expect(part.tagName).toBe('DIV')
      }
      expect(ariaAttributes(root())).toEqual([])
      expect(ariaAttributes(before())).toEqual([])
      expect(ariaAttributes(after())).toEqual([])
    })

    it('renders one range input inside the Handle as the only slider, with no aria on the Handle', async () => {
      await render(<Compare />)

      expect(screen.getAllByRole('slider')).toEqual([input()])
      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'range')
      expect(input().parentElement).toBe(handle())
      expect(ariaAttributes(handle())).toEqual([])
      expect(screen.getByRole('slider', { name: 'Comparison' })).toBe(input())
    })

    it('writes min 0, max 100, step, the value, the value text and the controlled layers on the input', async () => {
      await render(<Compare />)

      expect(input()).toHaveAttribute('min', '0')
      expect(input()).toHaveAttribute('max', '100')
      expect(input()).toHaveAttribute('step', '1')
      expect(input().value).toBe('50')
      expect(input()).toHaveAttribute('aria-valuetext', valueText(50))
      expect(before().id).not.toBe('')
      expect(after().id).not.toBe('')
      expect(input()).toHaveAttribute('aria-controls', `${before().id} ${after().id}`)
    })

    it('writes aria-orientation only when vertical', async () => {
      const { setProps } = await render(<Compare />)
      expect(input()).not.toHaveAttribute('aria-orientation')

      await setProps({ rootProps: { orientation: 'vertical' } })
      expect(input()).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('hides the Divider from assistive technology', async () => {
      await render(<Compare />)

      expect(divider()).toHaveAttribute('aria-hidden', 'true')
    })

    it('writes data-orientation on every part', async () => {
      await render(<Compare rootProps={{ orientation: 'vertical' }} />)

      for (const part of [root(), before(), after(), divider(), handle()]) {
        expect(part).toHaveAttribute('data-orientation', 'vertical')
      }
    })

    it('writes data-disabled on the Root and the Handle and disables the input', async () => {
      await render(<Compare rootProps={{ disabled: true }} />)

      expect(root()).toHaveAttribute('data-disabled')
      expect(handle()).toHaveAttribute('data-disabled')
      expect(input()).toBeDisabled()
    })

    it('gives every part the value, the orientation, dragging and disabled as its state', async () => {
      const className = stateClass
      await render(
        <Compare
          rootProps={{ defaultValue: 30, className }}
          beforeProps={{ className }}
          handleProps={{ className }}
        />,
      )

      for (const part of [root(), before(), handle()]) {
        expect(part).toHaveClass('value-30', 'horizontal', 'dragging-false', 'disabled-false')
      }
    })
  })

  describe('styles', () => {
    it('writes the position as a percent in --image-compare-position', async () => {
      await render(<Compare rootProps={{ defaultValue: 37.5, step: 0.5 }} />)

      expect(position()).toBe('37.5%')
    })

    it.each([
      { name: 'horizontal', orientation: 'horizontal', touchAction: 'pan-y pinch-zoom' },
      { name: 'vertical', orientation: 'vertical', touchAction: 'pan-x pinch-zoom' },
    ])('lets the page scroll across the $name axis', async ({ orientation, touchAction }) => {
      await render(<Compare rootProps={{ orientation }} />)

      expect(root().style.getPropertyValue('touch-action')).toBe(touchAction)
    })

    it('stacks both layers in one grid cell', async () => {
      await render(<Compare />)

      expect(root().style.getPropertyValue('display')).toBe('grid')
      expect(before().style.getPropertyValue('grid-area')).toMatch(/^1 \/ 1/)
      expect(after().style.getPropertyValue('grid-area')).toMatch(/^1 \/ 1/)
    })

    it('keeps both layers in the document at 0 and at 100', async () => {
      const { setProps } = await render(<Compare rootProps={{ value: 0 }} />)
      expect(before()).toBeInTheDocument()
      expect(after()).toBeInTheDocument()

      await setProps({ rootProps: { value: 100 } })
      expect(before()).toBeInTheDocument()
      expect(after()).toBeInTheDocument()
    })
  })

  describe('value', () => {
    it('starts at 50 with no value', async () => {
      await render(<Compare />)

      expect(input().value).toBe('50')
      expect(position()).toBe('50%')
    })

    it.each([
      { name: 'above 100', given: 150, shown: '100' },
      { name: 'below 0', given: -5, shown: '0' },
      { name: 'off the step', given: 42.4, shown: '42' },
    ])('clamps and rounds a value $name', async ({ given, shown }) => {
      await render(<Compare rootProps={{ value: given }} />)

      expect(input().value).toBe(shown)
      expect(position()).toBe(`${shown}%`)
    })

    it('follows a controlled value and keeps it when the parent does not take a change', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ value: 30, onValueChange }} />)
      await focus(input())

      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([31])
      expect(input().value).toBe('30')
      expect(position()).toBe('30%')
    })

    it('asks again for a value the parent refused', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ value: 30, onValueChange }} />)
      await focus(input())

      await press('ArrowRight')
      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([31, 31])
      await fireEvent.change(input(), { target: { value: '31' } })
      expect(values(onValueChange)).toEqual([31, 31, 31])
      expect(position()).toBe('30%')
    })

    it('shows the value a parent stores and one it sets from outside', async () => {
      await render(<Controlled initial={20} />)
      await focus(input())

      await press('ArrowRight')
      expect(input().value).toBe('21')
      await fireEvent.click(screen.getByTestId('set'))
      expect(input().value).toBe('80')
      expect(position()).toBe('80%')
    })

    it('reports a change of the input with reason input-change, then commits it', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ onValueChange, onValueCommitted }} />)

      await fireEvent.change(input(), { target: { value: '30' } })
      expect(values(onValueChange)).toEqual([30])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(values(onValueCommitted)).toEqual([30])
      expect(reasons(onValueCommitted)).toEqual(['input-change'])
    })
  })

  describe('value text', () => {
    it('spells the percent in the given locale', async () => {
      await render(<Compare rootProps={{ defaultValue: 37.5, step: 0.5, locale: 'de-DE' }} />)

      expect(input()).toHaveAttribute('aria-valuetext', valueText(37.5, 'de-DE'))
    })

    it('takes the text of getAriaValueText, given the formatted value and the value', async () => {
      const getAriaValueText = vi.fn(
        (formatted: string, value: number) => `${formatted} of the new photo (${value})`,
      )
      await render(<Compare rootProps={{ defaultValue: 25 }} handleProps={{ getAriaValueText }} />)

      expect(getAriaValueText).toHaveBeenCalledWith(formattedValue(25), 25)
      expect(input()).toHaveAttribute(
        'aria-valuetext',
        `${formattedValue(25)} of the new photo (25)`,
      )
    })

    it('takes an aria-valuetext of the Handle over the default', async () => {
      await render(<Compare handleProps={{ 'aria-valuetext': 'Even split' }} />)

      expect(input()).toHaveAttribute('aria-valuetext', 'Even split')
    })

    it('names the input with aria-labelledby and describes it with aria-describedby of the Handle', async () => {
      await render(
        <div>
          <span id="caption">Old and new kitchen</span>
          <span id="hint">Drag to compare</span>
          <Compare
            handleProps={{
              'aria-label': undefined,
              'aria-labelledby': 'caption',
              'aria-describedby': 'hint',
            }}
          />
        </div>,
      )

      expect(screen.getByRole('slider', { name: 'Old and new kitchen' })).toBe(input())
      expect(input()).toHaveAttribute('aria-describedby', 'hint')
      expect(handle()).not.toHaveAttribute('aria-labelledby')
    })
  })

  describe('keyboard', () => {
    it.each([
      { name: 'ArrowRight', key: 'ArrowRight', shiftKey: false, next: 51 },
      { name: 'ArrowUp', key: 'ArrowUp', shiftKey: false, next: 51 },
      { name: 'ArrowLeft', key: 'ArrowLeft', shiftKey: false, next: 49 },
      { name: 'ArrowDown', key: 'ArrowDown', shiftKey: false, next: 49 },
      { name: 'Shift+ArrowRight', key: 'ArrowRight', shiftKey: true, next: 60 },
      { name: 'Shift+ArrowLeft', key: 'ArrowLeft', shiftKey: true, next: 40 },
      { name: 'PageUp', key: 'PageUp', shiftKey: false, next: 60 },
      { name: 'PageDown', key: 'PageDown', shiftKey: false, next: 40 },
      { name: 'Home', key: 'Home', shiftKey: false, next: 0 },
      { name: 'End', key: 'End', shiftKey: false, next: 100 },
    ])('moves to $next on $name, then commits', async ({ key, shiftKey, next }) => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ onValueChange, onValueCommitted }} />)
      await focus(input())

      expect(await press(key, { shiftKey })).toBe(false)
      expect(values(onValueChange)).toEqual([next])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(values(onValueCommitted)).toEqual([next])
      expect(input().value).toBe(String(next))
    })

    it('moves by largeStep with Page Up', async () => {
      await render(<Compare rootProps={{ largeStep: 25 }} />)
      await focus(input())

      await press('PageUp')
      expect(input().value).toBe('75')
    })

    it('moves by a fractional step', async () => {
      await render(<Compare rootProps={{ step: 0.5 }} />)
      await focus(input())

      await press('ArrowRight')
      expect(input().value).toBe('50.5')
    })

    it('reports nothing at an end', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ defaultValue: 100, onValueChange, onValueCommitted }} />)
      await focus(input())

      await press('ArrowRight')
      await press('End')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(input().value).toBe('100')
    })

    it('mirrors Left and Right in a right-to-left direction', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <Compare />
          </div>
        </DirectionProvider>,
      )
      await focus(input())

      await press('ArrowRight')
      expect(input().value).toBe('49')
      await press('ArrowLeft')
      await press('ArrowLeft')
      expect(input().value).toBe('51')
    })

    it('moves down with Down when vertical', async () => {
      await render(<Compare rootProps={{ orientation: 'vertical' }} />)
      await focus(input())

      await press('ArrowDown')
      expect(input().value).toBe('51')
      await press('ArrowUp')
      await press('ArrowUp')
      expect(input().value).toBe('49')
    })

    it('keeps a disabled input out of focus, so no key reaches it', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ disabled: true, onValueChange }} />)

      await focus(input())
      expect(input()).not.toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('50')
    })

    it('leaves the arrow keys of an input inside a layer to that input', async () => {
      const onValueChange = vi.fn()
      await render(
        <Compare
          rootProps={{ onValueChange }}
          afterChildren={<input data-testid="inner" aria-label="Note" />}
        />,
      )
      const inner = screen.getByTestId('inner')
      await focus(inner)

      expect(await fireEvent.keyDown(inner, { key: 'ArrowLeft' })).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('server rendering', () => {
    it('renders the value, the position and the value text on the server', async () => {
      const { container } = await renderToString(<Compare rootProps={{ defaultValue: 25 }} />)

      const slider = container.querySelector('input[type="range"]') as HTMLInputElement
      expect(slider).not.toBe(null)
      expect(slider.getAttribute('min')).toBe('0')
      expect(slider.getAttribute('max')).toBe('100')
      expect(slider.getAttribute('value')).toBe('25')
      expect(slider.getAttribute('aria-valuetext')).toBe(valueText(25, 'en-US'))
      const rootElement = container.querySelector('[data-testid="root"]') as HTMLElement
      expect(rootElement.style.getPropertyValue('--image-compare-position')).toBe('25%')
    })

    it('spells the value in en-US on the server whatever the runtime locale', async () => {
      mockRuntimeLocale('de-DE')

      await renderToString(<Compare rootProps={{ defaultValue: 37.5, step: 0.5 }} />)
      expect(input()).toHaveAttribute('aria-valuetext', valueText(37.5, 'en-US'))
    })
  })

  describe.skipIf(isJSDOM)('pointer', () => {
    it.each(['mouse', 'pen'] as PointerType[])(
      'moves to a %s press off the Handle, focuses the input and commits on release',
      async (pointerType) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(<Compare rootProps={{ onValueChange, onValueCommitted }} />)
        expect(input()).not.toHaveFocus()

        const unprevented = await pointer.down(before(), pointAt(30), { pointerType })
        expect(unprevented).toBe(false)
        expect(values(onValueChange)).toEqual([30])
        expect(reasons(onValueChange)).toEqual(['track-press'])
        expect(input()).toHaveFocus()
        expect(onValueCommitted).not.toHaveBeenCalled()

        await pointer.up(pointAt(30), { pointerType })
        expect(values(onValueCommitted)).toEqual([30])
        expect(reasons(onValueCommitted)).toEqual(['track-press'])
      },
    )

    it('drags with a mouse and commits once on release', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ onValueChange, onValueCommitted }} />)

      await pointer.down(after(), pointAt(60))
      expect(root()).toHaveAttribute('data-dragging')
      expect(handle()).toHaveAttribute('data-dragging')
      expect(divider()).toHaveAttribute('data-dragging')
      await pointer.move(pointAt(70))
      await pointer.move(pointAt(80))
      expect(values(onValueChange)).toEqual([60, 70, 80])
      expect(reasons(onValueChange)).toEqual(['track-press', 'drag', 'drag'])
      expect(onValueCommitted).not.toHaveBeenCalled()

      await pointer.up(pointAt(80))
      expect(values(onValueCommitted)).toEqual([80])
      expect(reasons(onValueCommitted)).toEqual(['drag'])
      expect(root()).not.toHaveAttribute('data-dragging')
    })

    it('does not jump on a press on the Handle, and drags from it', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ onValueChange }} />)
      const box = handle().getBoundingClientRect()
      const centre = { x: box.left + box.width / 2 + 4, y: box.top + box.height / 2 }

      await pointer.down(handle(), centre)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-dragging')

      const target = pointAt(70)
      await pointer.move({ x: target.x + 4, y: target.y })
      expect(values(onValueChange)).toEqual([70])
      expect(reasons(onValueChange)).toEqual(['drag'])
      await pointer.up(target)
    })

    it('moves nothing on a press on a button inside a layer', async () => {
      const onValueChange = vi.fn()
      await render(
        <Compare
          rootProps={{ onValueChange }}
          afterChildren={
            <button type="button" data-testid="inner">
              Info
            </button>
          }
        />,
      )
      const inner = screen.getByTestId('inner')
      const box = inner.getBoundingClientRect()

      const point = { x: box.left + 2, y: box.top + 2 }
      await pointer.press(inner, point)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-dragging')

      await pointer.press(after(), point)
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('moves on the release of a touch tap, not on the press', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ onValueChange, onValueCommitted }} />)

      const unprevented = await pointer.down(before(), pointAt(20), { pointerType: 'touch' })
      expect(unprevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()

      await pointer.up(pointAt(20), { pointerType: 'touch' })
      expect(values(onValueChange)).toEqual([20])
      expect(reasons(onValueChange)).toEqual(['track-press'])
      expect(values(onValueCommitted)).toEqual([20])
      expect(input()).toHaveFocus()
    })

    it('drags with a touch that moves along the axis', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ onValueChange }} />)

      await pointer.down(after(), pointAt(60), { pointerType: 'touch' })
      await pointer.move(pointAt(70), { pointerType: 'touch' })
      expect(values(onValueChange)).toEqual([70])
      expect(reasons(onValueChange)).toEqual(['drag'])
      expect(root()).toHaveAttribute('data-dragging')
      await pointer.up(pointAt(70), { pointerType: 'touch' })
    })

    it('does not drag with a touch that moves across the axis', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ onValueChange }} />)

      await pointer.down(after(), pointAt(60, 20), { pointerType: 'touch' })
      await pointer.move(pointAt(61, 80), { pointerType: 'touch' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-dragging')
    })

    it('commits nothing when the browser cancels a touch', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ onValueChange, onValueCommitted }} />)

      await pointer.down(before(), pointAt(20), { pointerType: 'touch' })
      await pointer.cancel()
      await pointer.up(pointAt(20), { pointerType: 'touch' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(input().value).toBe('50')
    })

    it('mirrors the pointer in a right-to-left direction', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <Compare />
          </div>
        </DirectionProvider>,
      )

      await pointer.press(before(), pointAt(30))
      expect(input().value).toBe('70')
    })

    it('reads the value down the Root when vertical', async () => {
      await render(<Compare rootProps={{ orientation: 'vertical' }} />)

      await pointer.press(before(), pointDown(25))
      expect(input().value).toBe('25')
    })

    it('ignores a press when disabled', async () => {
      const onValueChange = vi.fn()
      await render(<Compare rootProps={{ disabled: true, onValueChange }} />)

      await pointer.press(before(), pointAt(30))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('follows a hovering mouse with moveOnHover and commits when it leaves', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Compare rootProps={{ moveOnHover: true, onValueChange, onValueCommitted }} />)

      await pointer.hover(after(), pointAt(65))
      await pointer.hover(after(), pointAt(75))
      expect(values(onValueChange)).toEqual([65, 75])
      expect(reasons(onValueChange)).toEqual(['pointer', 'pointer'])
      expect(onValueCommitted).not.toHaveBeenCalled()

      await pointer.leave(root())
      expect(values(onValueCommitted)).toEqual([75])
      expect(reasons(onValueCommitted)).toEqual(['pointer'])
    })

    it('does not follow a hovering mouse without moveOnHover, nor a touch with it', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Compare rootProps={{ onValueChange }} />)

      await pointer.hover(after(), pointAt(65))
      expect(onValueChange).not.toHaveBeenCalled()

      await setProps({ rootProps: { onValueChange, moveOnHover: true } })
      await pointer.hover(after(), pointAt(65), 'touch')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
