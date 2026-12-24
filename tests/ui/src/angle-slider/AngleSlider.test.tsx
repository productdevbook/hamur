import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM, mockRuntimeLocale } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'
import {
  Basic,
  CONTROL_SIZE,
  Controlled,
  Disabled,
  EIGHT_MARKERS,
  FORMATTED_OPTIONS,
  Formatted,
  InField,
  InForm,
  Markers,
  OddStep,
  type PointerType,
  Slider,
  Steps,
  ariaAttributes,
  centre,
  control,
  expectPlacement,
  blur,
  focus,
  indicator,
  input,
  label,
  marker,
  pointAt,
  pointer,
  press,
  reasons,
  root,
  submitted,
  thumb,
  valuePart,
  valueText,
  values,
  visibleText,
} from './fixtures'

/**
 * The behavior tests of AngleSlider. Upstream has no circular slider, so this file is the spec
 * (decision 56, `docs/design/log/angle-slider.md`: the rows, the API and the neutral suite plan, on
 * top of `angle-slider-research.md`): it is written once in the neutral form and runs on every
 * adapter and on the React mirror.
 *
 * Expected text is formatted with `Intl.NumberFormat` in the runtime default locale and the
 * component's merged options (`visibleText()`, `valueText()`), never a hardcoded locale, except
 * where a test passes `locale` or renders on the server (`en-US` until hydration, row 24). Pointer
 * geometry needs layout and runs in Chromium only, with each point computed from the Control's
 * box. The development warning (row 41) is the adapters' own tests.
 */

const now = () => input().getAttribute('aria-valuenow')

const stateClass = (state: any) =>
  `value-${state.value} dragging-${state.dragging} disabled-${state.disabled}`
const markerStateClass = (state: any) =>
  `active-${state.active} filled-${state.filled} value-${state.value}`
const draggingClass = (state: any) => (state.dragging ? 'is-dragging' : 'is-idle')

describe('<AngleSlider />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the root as a div with role group named by the Label', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'group')
      expect(label().tagName).toBe('DIV')
      expect(label().id).not.toBe('')
      expect(root()).toHaveAttribute('aria-labelledby', label().id)
      expect(screen.getByRole('group', { name: 'Rotation' })).toBe(root())
    })

    it('renders one range input inside the Thumb as the only slider, with no role on the Thumb', async () => {
      await render(<Basic markers={[0]} />)

      expect(screen.getAllByRole('slider')).toEqual([input()])
      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'range')
      expect(input().parentElement).toBe(thumb())
      expect(thumb().tagName).toBe('DIV')
      expect(ariaAttributes(thumb())).toEqual([])
      expect(screen.getByRole('slider', { name: 'Rotation' })).toBe(input())
    })

    it('writes min 0, max at the last position, step, the value and the value text on the input', async () => {
      await render(<Basic />)

      expect(input().id).not.toBe('')
      expect(input()).toHaveAttribute('min', '0')
      expect(input()).toHaveAttribute('max', '359')
      expect(input()).toHaveAttribute('step', '1')
      expect(input().value).toBe('90')
      expect(input()).toHaveAttribute('aria-valuenow', '90')
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90))
      expect(input()).toHaveAttribute('aria-labelledby', label().id)
    })

    it('writes no aria-orientation, aria-valuemin or aria-valuemax on the input', async () => {
      await render(<Basic />)

      expect(new Set(ariaAttributes(input()))).toEqual(
        new Set(['aria-labelledby', 'aria-valuenow', 'aria-valuetext']),
      )
    })

    it.each([
      { name: 'step 15', step: 15, max: '345' },
      { name: 'step 7', step: 7, max: '357' },
      { name: 'step 0.5', step: 0.5, max: '359.5' },
      { name: 'step 0.1', step: 0.1, max: '359.9' },
      { name: 'step 50', step: 50, max: '350' },
    ])('sets max to the last position below 360 with $name', async ({ step, max }) => {
      await render(<Slider rootProps={{ step }} />)

      expect(input()).toHaveAttribute('max', max)
      expect(input()).toHaveAttribute('step', String(step))
    })

    it('renders the Control and the Indicator with no role and no ARIA', async () => {
      await render(<Basic />)

      expect(control().tagName).toBe('DIV')
      expect(ariaAttributes(control())).toEqual([])
      expect(indicator().tagName).toBe('DIV')
      expect(ariaAttributes(indicator())).toEqual([])
      expect(indicator().textContent).toBe('')
    })

    it('renders each Marker as an aria-hidden div', async () => {
      await render(<Markers />)

      for (const value of EIGHT_MARKERS) {
        expect(marker(value).tagName).toBe('DIV')
        expect(ariaAttributes(marker(value))).toEqual(['aria-hidden'])
        expect(marker(value)).toHaveAttribute('aria-hidden', 'true')
      }
    })

    it('renders the Value as an output for the input with aria-live off and the visible text', async () => {
      await render(<Basic />)

      expect(valuePart().tagName).toBe('OUTPUT')
      expect(valuePart().getAttribute('for')).toBe(input().id)
      expect(valuePart()).toHaveAttribute('aria-live', 'off')
      expect(valuePart().textContent).toBe(visibleText(90))
    })

    it("keeps the Value's own aria-live", async () => {
      await render(<Basic valueProps={{ 'aria-live': 'polite' }} />)

      expect(valuePart()).toHaveAttribute('aria-live', 'polite')
    })

    it("names the input by the Thumb's aria-label instead of the Label", async () => {
      await render(<Basic thumbProps={{ 'aria-label': 'Hue' }} />)

      expect(input()).toHaveAttribute('aria-label', 'Hue')
      expect(input()).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('slider', { name: 'Hue' })).toBe(input())
    })

    it("uses the Thumb's aria-labelledby and aria-describedby on the input", async () => {
      await render(
        <div>
          <span id="other-label">Wind</span>
          <span id="hint">From north</span>
          <Basic thumbProps={{ 'aria-labelledby': 'other-label', 'aria-describedby': 'hint' }} />
        </div>,
      )

      expect(input()).toHaveAttribute('aria-labelledby', 'other-label')
      expect(input()).toHaveAttribute('aria-describedby', 'hint')
      expect(screen.getByRole('slider', { name: 'Wind' })).toBe(input())
    })

    it("replaces the value text with the Thumb's aria-valuetext", async () => {
      await render(<Basic thumbProps={{ 'aria-valuetext': 'East' }} />)

      expect(input()).toHaveAttribute('aria-valuetext', 'East')
    })

    it('replaces the value text with getAriaValueText, given the visible text and the value, over aria-valuetext', async () => {
      const getAriaValueText = vi.fn(
        (formattedValue: string, value: number) => `${formattedValue} (${value})`,
      )
      await render(<Basic thumbProps={{ getAriaValueText, 'aria-valuetext': 'East' }} />)

      expect(input()).toHaveAttribute('aria-valuetext', `${visibleText(90)} (90)`)
      expect(getAriaValueText).toHaveBeenLastCalledWith(visibleText(90), 90)
    })

    it('writes no aria-labelledby without a Label', async () => {
      await render(<Basic noLabel thumbProps={{ 'aria-label': 'Hue' }} />)

      expect(root()).not.toHaveAttribute('aria-labelledby')
      expect(input()).not.toHaveAttribute('aria-labelledby')
    })

    it('forwards inputRef, tabIndex and the focus, blur and key handlers to the input', async () => {
      const inputRef = { current: null as HTMLInputElement | null }
      const onFocus = vi.fn()
      const onBlur = vi.fn()
      const onKeyDown = vi.fn()
      await render(<Basic thumbProps={{ inputRef, tabIndex: -1, onFocus, onBlur, onKeyDown }} />)

      expect(inputRef.current).toBe(input())
      expect(input()).toHaveAttribute('tabindex', '-1')
      await focus(input())
      expect(onFocus).toHaveBeenCalledTimes(1)
      await press('ArrowRight')
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      await blur(input())
      expect(onBlur).toHaveBeenCalledTimes(1)
    })
  })

  describe('values', () => {
    it.each([
      { name: '-90', value: -90, step: 1, expected: '270' },
      { name: '450', value: 450, step: 1, expected: '90' },
      { name: '360', value: 360, step: 1, expected: '0' },
      { name: '-360', value: -360, step: 1, expected: '0' },
      { name: 'NaN', value: Number.NaN, step: 1, expected: '0' },
      { name: 'Infinity', value: Number.POSITIVE_INFINITY, step: 1, expected: '0' },
      { name: '-Infinity', value: Number.NEGATIVE_INFINITY, step: 1, expected: '0' },
      { name: '359.6 (nearest is 0 across the seam)', value: 359.6, step: 1, expected: '0' },
      { name: '100 with step 15', value: 100, step: 15, expected: '105' },
      {
        name: '359 with step 7 (nearest is 0 along the circle)',
        value: 359,
        step: 7,
        expected: '0',
      },
      { name: '355 with step 7', value: 355, step: 7, expected: '357' },
      { name: '-3 with step 7', value: -3, step: 7, expected: '357' },
      { name: '12.34 with step 0.1', value: 12.34, step: 0.1, expected: '12.3' },
      { name: '0.1 + 0.2 with step 0.1', value: 0.1 + 0.2, step: 0.1, expected: '0.3' },
    ])('renders a defaultValue of $name as $expected', async ({ value, step, expected }) => {
      const onValueChange = vi.fn()
      await render(<Slider rootProps={{ defaultValue: value, step, onValueChange }} />)

      expect(now()).toBe(expected)
      expect(input().value).toBe(expected)
      expect(root().style.getPropertyValue('--angle-slider-angle')).toBe(`${expected}deg`)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: '7.5 with step 15', value: 7.5, step: 15, expected: '15' },
      { name: '-7.5 with step 15 (the tie at the seam)', value: -7.5, step: 15, expected: '0' },
      { name: '358.5 with step 7 (the short gap to 360)', value: 358.5, step: 7, expected: '0' },
      { name: '3.5 with step 7', value: 3.5, step: 7, expected: '7' },
    ])('sends a tie between two positions clockwise: $name', async ({ value, step, expected }) => {
      await render(<Slider rootProps={{ defaultValue: value, step }} />)

      expect(now()).toBe(expected)
    })

    it('defaults to 0', async () => {
      await render(<Slider />)

      expect(now()).toBe('0')
      expect(valuePart().textContent).toBe(visibleText(0))
    })

    it('normalises a controlled value without reporting it', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const { setProps } = await render(
        <Slider rootProps={{ value: -90, onValueChange, onValueCommitted }} />,
      )

      expect(now()).toBe('270')
      await setProps({ rootProps: { value: 450, onValueChange, onValueCommitted } })
      expect(now()).toBe('90')
      await setProps({ rootProps: { value: Number.NaN, onValueChange, onValueCommitted } })
      expect(now()).toBe('0')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })
  })

  describe('keyboard', () => {
    it.each([
      { key: 'ArrowRight', expected: '91' },
      { key: 'ArrowUp', expected: '91' },
      { key: 'ArrowLeft', expected: '89' },
      { key: 'ArrowDown', expected: '89' },
      { key: 'PageUp', expected: '105' },
      { key: 'PageDown', expected: '75' },
      { key: 'Home', expected: '0' },
      { key: 'End', expected: '359' },
    ])('moves 90 to $expected on $key', async ({ key, expected }) => {
      await render(<Basic />)
      await focus(input())

      await press(key)
      expect(now()).toBe(expected)
      expect(input().value).toBe(expected)
    })

    it.each([
      { key: 'ArrowRight', expected: '105' },
      { key: 'ArrowUp', expected: '105' },
      { key: 'ArrowLeft', expected: '75' },
      { key: 'ArrowDown', expected: '75' },
    ])('moves 90 to $expected on Shift+$key', async ({ key, expected }) => {
      await render(<Basic />)
      await focus(input())

      await press(key, { shiftKey: true })
      expect(now()).toBe(expected)
    })

    it.each([
      { name: 'Right at 359', value: 359, key: 'ArrowRight', init: {}, expected: '0' },
      { name: 'Up at 359', value: 359, key: 'ArrowUp', init: {}, expected: '0' },
      { name: 'Left at 0', value: 0, key: 'ArrowLeft', init: {}, expected: '359' },
      { name: 'Down at 0', value: 0, key: 'ArrowDown', init: {}, expected: '359' },
      {
        name: 'Shift+Left at 5',
        value: 5,
        key: 'ArrowLeft',
        init: { shiftKey: true },
        expected: '350',
      },
      { name: 'Page Down at 5', value: 5, key: 'PageDown', init: {}, expected: '350' },
      { name: 'Page Up at 350', value: 350, key: 'PageUp', init: {}, expected: '5' },
      {
        name: 'Shift+Right at 350',
        value: 350,
        key: 'ArrowRight',
        init: { shiftKey: true },
        expected: '5',
      },
    ])('wraps past the seam: $name gives $expected', async ({ value, key, init, expected }) => {
      await render(<Slider rootProps={{ defaultValue: value }} />)
      await focus(input())

      await press(key, init)
      expect(now()).toBe(expected)
    })

    it.each([
      { name: 'End', value: 90, key: 'End', expected: '345' },
      { name: 'Right at 345', value: 345, key: 'ArrowRight', expected: '0' },
      { name: 'Left at 0', value: 0, key: 'ArrowLeft', expected: '345' },
      { name: 'Page Up at 0 (one position)', value: 0, key: 'PageUp', expected: '15' },
    ])('wraps with step 15: $name gives $expected', async ({ value, key, expected }) => {
      await render(<Steps rootProps={{ defaultValue: value }} />)
      await focus(input())

      await press(key)
      expect(now()).toBe(expected)
    })

    it.each([
      { name: 'End', value: 90, key: 'End', expected: '357' },
      { name: 'Right at 357', value: 357, key: 'ArrowRight', expected: '0' },
      { name: 'Left at 0', value: 0, key: 'ArrowLeft', expected: '357' },
      { name: 'Page Up at 0 (two positions)', value: 0, key: 'PageUp', expected: '14' },
      { name: 'Page Down at 0 (two positions)', value: 0, key: 'PageDown', expected: '350' },
    ])('wraps with step 7: $name gives $expected', async ({ value, key, expected }) => {
      await render(<OddStep rootProps={{ defaultValue: value }} />)
      await focus(input())

      await press(key)
      expect(now()).toBe(expected)
    })

    it('moves at least one position on Page Up when largeStep is smaller than step', async () => {
      await render(<Slider rootProps={{ step: 45 }} />)
      await focus(input())

      await press('PageUp')
      expect(now()).toBe('45')
    })

    it('takes largeStep for Shift and the Page keys', async () => {
      await render(<Basic rootProps={{ largeStep: 30 }} />)
      await focus(input())

      await press('PageUp')
      expect(now()).toBe('120')
      await press('ArrowLeft', { shiftKey: true })
      expect(now()).toBe('90')
    })

    it('rounds the steps of a decimal step to its decimals', async () => {
      await render(<Formatted />)
      await focus(input())

      await press('ArrowRight')
      expect(now()).toBe('91')
      await press('End')
      expect(now()).toBe('359.5')
      await press('ArrowRight')
      expect(now()).toBe('0')
    })

    it('keeps Right increasing in a right-to-left direction', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <Basic />
          </div>
        </DirectionProvider>,
      )
      await focus(input())

      await press('ArrowRight')
      expect(now()).toBe('91')
      await press('ArrowLeft')
      await press('ArrowLeft')
      expect(now()).toBe('89')
    })

    it.each([
      'ArrowRight',
      'ArrowUp',
      'ArrowLeft',
      'ArrowDown',
      'PageUp',
      'PageDown',
      'Home',
      'End',
    ])(
      'calls onValueChange and onValueCommitted with reason keyboard on %s, and prevents its default',
      async (key) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(<Basic rootProps={{ onValueChange, onValueCommitted }} />)
        await focus(input())

        const unprevented = await press(key)
        expect(unprevented).toBe(false)
        expect(values(onValueChange)).toEqual([Number(now())])
        expect(reasons(onValueChange)).toEqual(['keyboard'])
        expect(values(onValueCommitted)).toEqual([Number(now())])
        expect(reasons(onValueCommitted)).toEqual(['keyboard'])
      },
    )

    it.each([
      { key: 'ArrowRight', reachesParent: false },
      { key: 'ArrowUp', reachesParent: false },
      { key: 'ArrowLeft', reachesParent: false },
      { key: 'ArrowDown', reachesParent: false },
      { key: 'Home', reachesParent: false },
      { key: 'End', reachesParent: false },
      { key: 'PageUp', reachesParent: true },
      { key: 'PageDown', reachesParent: true },
    ])("lets $key reach a parent's keydown: $reachesParent", async ({ key, reachesParent }) => {
      const onParentKeyDown = vi.fn()
      await render(
        <div onKeyDown={onParentKeyDown}>
          <Basic />
        </div>,
      )
      await focus(input())

      await press(key)
      expect(now()).not.toBe('90')
      expect(onParentKeyDown).toHaveBeenCalledTimes(reachesParent ? 1 : 0)
    })

    it('lets other keys reach a parent and changes nothing', async () => {
      const onParentKeyDown = vi.fn()
      const onValueChange = vi.fn()
      await render(
        <div onKeyDown={onParentKeyDown}>
          <Basic rootProps={{ onValueChange }} />
        </div>,
      )
      await focus(input())

      expect(await press('a')).toBe(true)
      expect(onParentKeyDown).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(now()).toBe('90')
    })
  })

  describe('events', () => {
    it('keeps the value when onValueChange cancels the change, and commits nothing', async () => {
      const onValueCommitted = vi.fn()
      const onValueChange = vi.fn((_value: number, details: any) => details.cancel())
      await render(<Basic rootProps={{ onValueChange, onValueCommitted }} />)
      await focus(input())

      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([91])
      expect(now()).toBe('90')
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it.each([
      { key: 'Home', value: 0 },
      { key: 'End', value: 359 },
    ])('fires no event when $key gives the current value', async ({ key, value }) => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Slider rootProps={{ defaultValue: value, onValueChange, onValueCommitted }} />)
      await focus(input())

      await press(key)
      expect(now()).toBe(String(value))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('reports a change of the input with reason input-change, then commits it', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Basic rootProps={{ onValueChange, onValueCommitted }} />)

      await fireEvent.change(input(), { target: { value: '120' } })
      expect(values(onValueChange)).toEqual([120])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(values(onValueCommitted)).toEqual([120])
      expect(reasons(onValueCommitted)).toEqual(['input-change'])
      expect(now()).toBe('120')
    })

    it('keeps a controlled value until the parent passes the new one', async () => {
      const onValueChange = vi.fn()
      await render(<Slider rootProps={{ value: 90, onValueChange }} />)
      await focus(input())

      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([91])
      expect(now()).toBe('90')
    })

    it('asks again for a value the parent refused', async () => {
      const onValueChange = vi.fn()
      await render(<Slider rootProps={{ value: 90, onValueChange }} />)
      await focus(input())

      await press('ArrowRight')
      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([91, 91])
      await fireEvent.change(input(), { target: { value: '91' } })
      expect(values(onValueChange)).toEqual([91, 91, 91])
      expect(now()).toBe('90')
    })

    it('follows a controlled value, and fires nothing when it changes from outside', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled initial={90} onValueChange={onValueChange} />)
      await focus(input())

      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([91])
      expect(now()).toBe('91')
      await user.click(screen.getByTestId('set'))
      expect(now()).toBe('180')
      expect(valuePart().textContent).toBe(visibleText(180))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('wraps a controlled value with the keys', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled initial={359} onValueChange={onValueChange} />)
      await focus(input())

      await press('ArrowRight')
      expect(values(onValueChange)).toEqual([0])
      expect(now()).toBe('0')
    })
  })

  describe('placement', () => {
    it.each([0, 90, 180, 270, 45, 315])(
      'places the Thumb on the circle for %s degrees',
      async (value) => {
        await render(<Slider rootProps={{ defaultValue: value }} />)

        expectPlacement(thumb(), value)
      },
    )

    it('writes the four quarter positions exactly', async () => {
      await render(<Basic markers={[0, 90, 180, 270]} />)

      const placed = [0, 90, 180, 270].map((value) => ({
        left: marker(value).style.getPropertyValue('left'),
        top: marker(value).style.getPropertyValue('top'),
      }))
      expect(placed).toEqual([
        { left: '50%', top: '0%' },
        { left: '100%', top: '50%' },
        { left: '50%', top: '100%' },
        { left: '0%', top: '50%' },
      ])
    })

    it('turns the Indicator to the value, filling its box and letting presses through', async () => {
      await render(<Basic />)

      const style = indicator().style
      expect(style.getPropertyValue('position')).toBe('absolute')
      expect(style.getPropertyValue('inset')).toBe('0px')
      expect(style.getPropertyValue('rotate')).toBe('90deg')
      expect(style.getPropertyValue('pointer-events')).toBe('none')
    })

    it('sets position relative and touch-action none on the Control', async () => {
      await render(<Basic />)

      expect(control().style.getPropertyValue('position')).toBe('relative')
      expect(control().style.getPropertyValue('touch-action')).toBe('none')
    })

    it('sets --angle-slider-angle on the Root and follows the value', async () => {
      await render(<Basic />)

      expect(root().style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
      await focus(input())
      await press('ArrowRight')
      expect(root().style.getPropertyValue('--angle-slider-angle')).toBe('91deg')
      expect(indicator().style.getPropertyValue('rotate')).toBe('91deg')
      expectPlacement(thumb(), 91)
    })

    it('sets --angle-slider-marker-angle and the placement on each Marker', async () => {
      await render(<Markers />)

      for (const value of EIGHT_MARKERS) {
        expect(marker(value).style.getPropertyValue('--angle-slider-marker-angle')).toBe(
          `${value}deg`,
        )
        expectPlacement(marker(value), value)
      }
    })

    it("normalises a Marker's value into the turn without snapping it to step", async () => {
      await render(<Steps markers={[450, -45, 50]} />)

      expect(marker(450).style.getPropertyValue('--angle-slider-marker-angle')).toBe('90deg')
      expectPlacement(marker(450), 90)
      expect(marker(-45).style.getPropertyValue('--angle-slider-marker-angle')).toBe('315deg')
      expectPlacement(marker(-45), 315)
      expect(marker(50).style.getPropertyValue('--angle-slider-marker-angle')).toBe('50deg')
      expectPlacement(marker(50), 50)
    })

    it('keeps the placement in a right-to-left direction', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <Markers />
          </div>
        </DirectionProvider>,
      )

      expectPlacement(thumb(), 90)
      expect(thumb().style.getPropertyValue('left')).toBe('100%')
      expect(indicator().style.getPropertyValue('rotate')).toBe('90deg')
      expect(root().style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
      expectPlacement(marker(270), 270)
      expect(marker(270).style.getPropertyValue('--angle-slider-marker-angle')).toBe('270deg')
    })
  })

  describe('markers', () => {
    it('marks the Markers from 0 to the value filled and the one at the value active', async () => {
      await render(<Markers />)

      expect(EIGHT_MARKERS.filter((value) => marker(value).hasAttribute('data-filled'))).toEqual([
        0, 45, 90,
      ])
      expect(EIGHT_MARKERS.filter((value) => marker(value).hasAttribute('data-active'))).toEqual([
        90,
      ])
    })

    it('moves data-active off a Marker when the value leaves it, keeping it filled', async () => {
      await render(<Markers />)
      expect(marker(90)).toHaveAttribute('data-active')

      await focus(input())
      await press('ArrowRight')
      expect(marker(90)).not.toHaveAttribute('data-active')
      expect(marker(90)).toHaveAttribute('data-filled')
      expect(EIGHT_MARKERS.filter((value) => marker(value).hasAttribute('data-active'))).toEqual([])
    })

    it('marks the Marker at 0 filled and active at value 0', async () => {
      await render(<Slider markers={[0, 45]} />)

      expect(marker(0)).toHaveAttribute('data-filled')
      expect(marker(0)).toHaveAttribute('data-active')
      expect(marker(45)).not.toHaveAttribute('data-filled')
      expect(marker(45)).not.toHaveAttribute('data-active')
    })

    it('compares a Marker by its normalised value', async () => {
      await render(<Basic markers={[450, -45]} />)

      expect(marker(450)).toHaveAttribute('data-active')
      expect(marker(450)).toHaveAttribute('data-filled')
      expect(marker(-45)).not.toHaveAttribute('data-filled')
    })
  })

  describe('text', () => {
    it('formats the visible text and the value text with the degree unit in the runtime default locale', async () => {
      await render(<Basic />)

      expect(valuePart().textContent).toBe(visibleText(90))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90))
      expect(valueText(90)).not.toBe(visibleText(90))
    })

    it('follows the runtime default locale rather than a fixed one', async () => {
      // Options no other test here formats with; see `mockRuntimeLocale`.
      const format = { minimumFractionDigits: 2 }
      mockRuntimeLocale('de-DE')
      await render(<Basic rootProps={{ format }} />)

      expect(valuePart().textContent).toBe(visibleText(90, format, 'de-DE'))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90, format, 'de-DE'))
    })

    it('merges format over the degree unit and formats in locale', async () => {
      await render(<Formatted />)

      expect(valuePart().textContent).toBe(visibleText(90.5, FORMATTED_OPTIONS, 'de-DE'))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90.5, FORMATTED_OPTIONS, 'de-DE'))
      expect(valuePart().textContent).toBe(
        new Intl.NumberFormat('de-DE', {
          style: 'unit',
          unit: 'degree',
          unitDisplay: 'narrow',
          maximumFractionDigits: 1,
        }).format(90.5),
      )
    })

    it("drops the unit from both texts with format's decimal style", async () => {
      const format: Intl.NumberFormatOptions = { style: 'decimal' }
      await render(<Basic rootProps={{ format }} />)

      const plain = new Intl.NumberFormat(undefined, { style: 'decimal' }).format(90)
      expect(valuePart().textContent).toBe(plain)
      expect(input()).toHaveAttribute('aria-valuetext', plain)
    })

    it('keeps the unit display a format gives for the visible text', async () => {
      const format: Intl.NumberFormatOptions = { unitDisplay: 'short' }
      await render(<Basic rootProps={{ format }} />)

      expect(valuePart().textContent).toBe(visibleText(90, format))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90, format))
    })

    it("passes the formatted value and the number to the Value's children", async () => {
      const children = vi.fn(
        (formattedValue: string, value: number) => `${formattedValue}|${value}`,
      )
      await render(<Basic valueChildren={children} />)

      expect(valuePart().textContent).toBe(`${visibleText(90)}|90`)
      expect(children).toHaveBeenLastCalledWith(visibleText(90), 90)
    })

    it('updates both texts after a change', async () => {
      await render(<Basic />)
      await focus(input())

      await press('PageDown')
      expect(valuePart().textContent).toBe(visibleText(75))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(75))
    })
  })

  describe('label', () => {
    it('focuses the input on a press on the Label', async () => {
      const { user } = await render(<Basic />)
      expect(input()).not.toHaveFocus()

      await user.click(label())
      expect(input()).toHaveFocus()
    })
  })

  describe('form', () => {
    it('submits the value under the name', async () => {
      await render(<InForm />)

      expect(submitted()).toEqual([['angle', '90']])
      expect(input()).toHaveAttribute('name', 'angle')
    })

    it('submits the new value after a change', async () => {
      await render(<InForm />)
      await focus(input())

      await press('ArrowRight')
      expect(submitted()).toEqual([['angle', '91']])
    })

    it('submits the normalised value', async () => {
      await render(<InForm rootProps={{ defaultValue: -90 }} />)

      expect(submitted()).toEqual([['angle', '270']])
    })

    it('submits with the form named by form, from outside it', async () => {
      await render(
        <div>
          <form id="compass" data-testid="form" />
          <Basic rootProps={{ name: 'angle', form: 'compass' }} />
        </div>,
      )

      expect(input()).toHaveAttribute('form', 'compass')
      expect(submitted()).toEqual([['angle', '90']])
    })

    it('submits nothing without a name', async () => {
      await render(
        <form data-testid="form">
          <Basic />
        </form>,
      )

      expect(submitted()).toEqual([])
    })
  })

  describe('disabled', () => {
    it('disables the input and leaves it out of the form', async () => {
      await render(<Disabled />)

      expect(input()).toBeDisabled()
      expect(submitted()).toEqual([])
    })

    it('writes data-disabled on every part', async () => {
      await render(<Disabled />)

      for (const element of [
        root(),
        label(),
        control(),
        indicator(),
        thumb(),
        valuePart(),
        marker(0),
        marker(180),
      ]) {
        expect(element).toHaveAttribute('data-disabled')
      }
    })

    it('writes no data-disabled when enabled', async () => {
      await render(<Basic markers={[0]} />)

      for (const element of [root(), label(), control(), indicator(), thumb(), valuePart()]) {
        expect(element).not.toHaveAttribute('data-disabled')
      }
      expect(marker(0)).not.toHaveAttribute('data-disabled')
    })

    it('takes no focus, so the keys change nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Disabled rootProps={{ onValueChange }} />)

      await focus(input())
      expect(input()).not.toHaveFocus()
      await user.keyboard('{ArrowRight}{End}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(now()).toBe('90')
    })
  })

  describe('Field', () => {
    it('is named by Field.Label and described by Field.Description', async () => {
      await render(<InField />)

      const fieldLabel = screen.getByTestId('field-label')
      const description = screen.getByTestId('description')
      expect(screen.getByRole('slider', { name: 'Heading' })).toBe(input())
      expect(input().getAttribute('aria-labelledby')?.split(' ')).toContain(fieldLabel.id)
      expect(input().getAttribute('aria-describedby')?.split(' ')).toContain(description.id)
      expect(root()).toHaveAttribute('aria-labelledby', fieldLabel.id)
    })

    it('takes the name and the disabled state of Field.Root', async () => {
      await render(<InField fieldProps={{ name: 'heading', disabled: true }} />)

      expect(input()).toHaveAttribute('name', 'heading')
      expect(input()).toBeDisabled()
      expect(root()).toHaveAttribute('data-disabled')
    })

    it('writes data-focused while the input has focus and data-touched after it leaves', async () => {
      await render(<InField />)
      expect(root()).not.toHaveAttribute('data-focused')
      expect(root()).not.toHaveAttribute('data-touched')

      await focus(input())
      expect(root()).toHaveAttribute('data-focused')
      expect(thumb()).toHaveAttribute('data-focused')
      expect(root()).not.toHaveAttribute('data-touched')

      await blur(input())
      expect(root()).not.toHaveAttribute('data-focused')
      expect(root()).toHaveAttribute('data-touched')
      expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
    })

    it('writes data-dirty after a change and removes it when the value returns', async () => {
      await render(<InField />)
      expect(root()).not.toHaveAttribute('data-dirty')
      await focus(input())

      await press('ArrowRight')
      expect(root()).toHaveAttribute('data-dirty')
      expect(control()).toHaveAttribute('data-dirty')
      await press('ArrowLeft')
      expect(root()).not.toHaveAttribute('data-dirty')
    })

    it('validates on blur with the value when validationMode is onBlur', async () => {
      const validate = vi.fn(() => null)
      await render(<InField fieldProps={{ validationMode: 'onBlur', validate }} />)
      await focus(input())
      await press('ArrowRight')
      expect(validate).not.toHaveBeenCalled()

      await blur(input())
      expect(validate).toHaveBeenCalled()
      expect((validate.mock.calls.at(-1) as unknown[])[0]).toBe(91)
    })

    it('writes data-invalid on the parts when validation fails', async () => {
      await render(
        <InField
          fieldProps={{
            validationMode: 'onBlur',
            validate: (value: unknown) => (value === 91 ? 'Not east' : null),
          }}
          markers={[0]}
        />,
      )
      await focus(input())
      await press('ArrowRight')
      await blur(input())

      for (const element of [root(), control(), thumb(), marker(0)]) {
        expect(element).toHaveAttribute('data-invalid')
      }
      expect(input()).toHaveAttribute('aria-invalid', 'true')
    })
  })

  describe('state', () => {
    it("passes value, dragging and disabled to each part's className", async () => {
      const className = stateClass
      const { setProps } = await render(
        <Basic
          rootProps={{ className }}
          labelProps={{ className }}
          indicatorProps={{ className }}
          thumbProps={{ className }}
          valueProps={{ className }}
          controlProps={{ className }}
        />,
      )

      for (const element of [root(), label(), control(), indicator(), thumb(), valuePart()]) {
        expect(element).toHaveClass('value-90', 'dragging-false', 'disabled-false')
      }
      await setProps({ rootProps: { className, disabled: true } })
      expect(root()).toHaveClass('disabled-true')
      expect(thumb()).toHaveClass('disabled-true')
    })

    it("passes active and filled to a Marker's className", async () => {
      const className = markerStateClass
      await render(<Basic markers={[0, 90, 180]} markerProps={{ className }} />)

      expect(marker(0)).toHaveClass('active-false', 'filled-true', 'value-90')
      expect(marker(90)).toHaveClass('active-true', 'filled-true')
      expect(marker(180)).toHaveClass('active-false', 'filled-false')
    })
  })

  describe('server rendering', () => {
    it('renders the attributes, the texts and the placement on the server', async () => {
      const { container } = await renderToString(<Basic />)

      const slider = container.querySelector('input[type="range"]') as HTMLInputElement
      expect(slider).not.toBe(null)
      expect(slider.getAttribute('min')).toBe('0')
      expect(slider.getAttribute('max')).toBe('359')
      expect(slider.getAttribute('step')).toBe('1')
      expect(slider.getAttribute('aria-valuenow')).toBe('90')
      expect(slider.getAttribute('aria-valuetext')).toBe(valueText(90, {}, 'en-US'))
      const thumbElement = container.querySelector('[data-testid="thumb"]') as HTMLElement
      expect(thumbElement.style.getPropertyValue('left')).toBe('100%')
      expect(thumbElement.style.getPropertyValue('top')).toBe('50%')
      const indicatorElement = container.querySelector('[data-testid="indicator"]') as HTMLElement
      expect(indicatorElement.style.getPropertyValue('rotate')).toBe('90deg')
      const rootElement = container.querySelector('[data-testid="root"]') as HTMLElement
      expect(rootElement.style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
      expect(container.querySelector('output')?.textContent).toBe(visibleText(90, {}, 'en-US'))
    })

    it('names the input by the Label on the server and keeps the id through the hydration', async () => {
      const { hydrate } = await renderToString(<Basic />)
      const { id } = label()
      expect(id).not.toBe('')
      expect(input()).toHaveAttribute('aria-labelledby', id)

      await hydrate()
      expect(label().id).toBe(id)
      expect(input()).toHaveAttribute('aria-labelledby', id)
      expect(root()).toHaveAttribute('aria-labelledby', id)
    })

    it('formats in en-US on the server and in the runtime locale after hydration', async () => {
      // Options no other test here formats with; see `mockRuntimeLocale`.
      const format = { maximumSignificantDigits: 4 }
      mockRuntimeLocale('de-DE')

      const { hydrate } = await renderToString(
        <Basic rootProps={{ defaultValue: 90.5, step: 0.5, format }} />,
      )
      expect(valuePart().textContent).toBe(visibleText(90.5, format, 'en-US'))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90.5, format, 'en-US'))

      await hydrate()
      expect(valuePart().textContent).toBe(visibleText(90.5, format, 'de-DE'))
      expect(input()).toHaveAttribute('aria-valuetext', valueText(90.5, format, 'de-DE'))
    })
  })

  describe.skipIf(isJSDOM)('pointer', () => {
    it.each(['mouse', 'touch', 'pen'] as PointerType[])(
      'sets the position under a %s press off the Thumb and focuses the input',
      async (pointerType) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(<Slider rootProps={{ onValueChange, onValueCommitted }} />)
        expect(input()).not.toHaveFocus()

        const unprevented = await pointer.down(control(), pointAt(90), { pointerType })
        expect(unprevented).toBe(false)
        expect(values(onValueChange)).toEqual([90])
        expect(reasons(onValueChange)).toEqual(['track-press'])
        expect(now()).toBe('90')
        expect(input()).toHaveFocus()
        expect(onValueCommitted).not.toHaveBeenCalled()

        await pointer.up(pointAt(90), { pointerType })
        expect(values(onValueCommitted)).toEqual([90])
        expect(reasons(onValueCommitted)).toEqual(['track-press'])
      },
    )

    it('reads the angle from the Control centre at any radius', async () => {
      await render(<Slider />)

      await pointer.press(control(), pointAt(225, 30))
      expect(now()).toBe('225')
      await pointer.press(control(), pointAt(45, CONTROL_SIZE / 2 - 2))
      expect(now()).toBe('45')
    })

    it('asks again on a second press for a value the parent refused', async () => {
      const onValueChange = vi.fn()
      await render(<Slider rootProps={{ value: 90, onValueChange }} />)

      await pointer.press(control(), pointAt(225))
      await pointer.press(control(), pointAt(225))
      expect(values(onValueChange)).toEqual([225, 225])
      expect(now()).toBe('90')
    })

    it.each(['mouse', 'touch', 'pen'] as PointerType[])(
      'drags clockwise across 0 with a %s and commits once on release',
      async (pointerType) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(<Slider rootProps={{ onValueChange, onValueCommitted }} />)

        await pointer.down(control(), pointAt(350), { pointerType })
        await pointer.move(pointAt(355), { pointerType })
        expect(root()).toHaveAttribute('data-dragging')
        expect(thumb()).toHaveAttribute('data-dragging')
        await pointer.move(pointAt(0), { pointerType })
        await pointer.move(pointAt(10), { pointerType })
        expect(values(onValueChange)).toEqual([350, 355, 0, 10])
        expect(reasons(onValueChange)).toEqual(['track-press', 'drag', 'drag', 'drag'])
        expect(onValueCommitted).not.toHaveBeenCalled()

        await pointer.up(pointAt(10), { pointerType })
        expect(values(onValueCommitted)).toEqual([10])
        expect(reasons(onValueCommitted)).toEqual(['drag'])
        expect(root()).not.toHaveAttribute('data-dragging')
        expect(now()).toBe('10')
      },
    )

    it('drags counterclockwise across 0', async () => {
      const onValueChange = vi.fn()
      await render(<Slider rootProps={{ onValueChange }} />)

      await pointer.down(control(), pointAt(10))
      await pointer.move(pointAt(0))
      await pointer.move(pointAt(350))
      await pointer.up(pointAt(350))
      expect(values(onValueChange)).toEqual([10, 0, 350])
      expect(now()).toBe('350')
    })

    it('continues a drag outside the Control', async () => {
      await render(<Slider />)

      await pointer.down(control(), pointAt(90))
      await pointer.move(pointAt(180, CONTROL_SIZE * 2))
      expect(now()).toBe('180')
      await pointer.up(pointAt(180, CONTROL_SIZE * 2))
    })

    it("keeps the Thumb's angular offset: a press on it changes nothing and a drag moves by the pointer's change", async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Basic rootProps={{ onValueChange, onValueCommitted }} />)
      const { x: cx, y: cy } = centre()
      // A point on the Thumb (centred on the rim at 90°) 6px above its centre: about 86.6°.
      const pressed = { x: cx + CONTROL_SIZE / 2, y: cy - 6 }
      const pressedAngle = (Math.atan2(pressed.x - cx, -(pressed.y - cy)) * 180) / Math.PI

      await pointer.down(thumb(), pressed)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input()).toHaveFocus()

      await pointer.move(pointAt(pressedAngle + 30, CONTROL_SIZE / 2))
      expect(values(onValueChange)).toEqual([120])
      expect(reasons(onValueChange)).toEqual(['drag'])
      await pointer.up(pointAt(pressedAngle + 30, CONTROL_SIZE / 2))
      expect(values(onValueCommitted)).toEqual([120])
    })

    it('commits nothing for a press and release on the Thumb', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Basic rootProps={{ onValueChange, onValueCommitted }} />)
      const { x: cx, y: cy } = centre()

      await pointer.press(thumb(), { x: cx + CONTROL_SIZE / 2 + 4, y: cy + 5 })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(now()).toBe('90')
    })

    it('snaps a press to largeStep while Shift is held', async () => {
      await render(<Slider />)

      await pointer.press(control(), pointAt(52), { shiftKey: true })
      expect(now()).toBe('45')
      await pointer.press(control(), pointAt(52))
      expect(now()).toBe('52')
    })

    it('snaps a drag to largeStep while Shift is held', async () => {
      const onValueChange = vi.fn()
      await render(<Slider rootProps={{ onValueChange }} />)

      await pointer.down(control(), pointAt(10))
      await pointer.move(pointAt(37), { shiftKey: true })
      expect(now()).toBe('30')
      await pointer.move(pointAt(53), { shiftKey: true })
      expect(now()).toBe('60')
      await pointer.move(pointAt(53))
      expect(now()).toBe('53')
      await pointer.up(pointAt(53))
      expect(values(onValueChange)).toEqual([10, 30, 60, 53])
    })

    it('snaps a Shift press to largeStep, then to the nearest position', async () => {
      const onValueChange = vi.fn()
      await render(<OddStep rootProps={{ onValueChange }} />)

      await pointer.down(control(), pointAt(46), { shiftKey: true })
      expect(now()).toBe('42')
      expect(values(onValueChange)).toEqual([42])
      await pointer.up(pointAt(46))
    })

    it('snaps a press to the nearest position along the circle and reports that position', async () => {
      const onValueChange = vi.fn()
      await render(<OddStep rootProps={{ defaultValue: 90, onValueChange }} />)

      await pointer.press(control(), pointAt(359))
      expect(now()).toBe('0')
      await pointer.press(control(), pointAt(355))
      expect(now()).toBe('357')
      expect(values(onValueChange)).toEqual([0, 357])
    })

    it('changes nothing for a press at the exact centre', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(<Basic rootProps={{ onValueChange, onValueCommitted }} />)

      await pointer.press(control(), centre())
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(now()).toBe('90')
    })

    it('ignores a secondary button press', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await pointer.press(control(), pointAt(180), { button: 2 })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input()).not.toHaveFocus()
    })

    it('ignores presses when disabled', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Basic rootProps={{ disabled: true, onValueChange }} />)

      await pointer.press(control(), pointAt(180))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(now()).toBe('90')

      await setProps({ rootProps: { defaultValue: 90, onValueChange } })
      await pointer.press(control(), pointAt(180))
      expect(values(onValueChange)).toEqual([180])
    })

    it('ends a drag in progress when it becomes disabled', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Basic rootProps={{ onValueChange }} />)

      await pointer.down(control(), pointAt(100))
      await pointer.move(pointAt(110))
      expect(root()).toHaveAttribute('data-dragging')
      await setProps({ rootProps: { defaultValue: 90, onValueChange, disabled: true } })
      expect(root()).not.toHaveAttribute('data-dragging')
      await pointer.move(pointAt(150))
      expect(values(onValueChange)).toEqual([100, 110])
      await pointer.up(pointAt(150))
    })

    it('passes dragging to the className while dragging', async () => {
      const className = draggingClass
      await render(<Basic rootProps={{ className }} thumbProps={{ className }} />)
      expect(root()).toHaveClass('is-idle')

      await pointer.down(control(), pointAt(100))
      expect(root()).toHaveClass('is-dragging')
      expect(thumb()).toHaveClass('is-dragging')
      await pointer.up(pointAt(100))
      expect(root()).toHaveClass('is-idle')
    })
  })
})
