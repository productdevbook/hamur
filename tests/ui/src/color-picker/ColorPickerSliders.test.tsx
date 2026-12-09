import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  BLUE,
  Controlled,
  Inline,
  type PointerType,
  alphaInput,
  focus,
  hueInput,
  pointer,
  reasons,
  rect,
  stubPointerCapture,
  stubRect,
  values,
  wheelInput,
} from './fixtures'

/**
 * ColorPicker.ChannelSlider and ColorPicker.Wheel: upstream Slider's keys and pointer session on
 * one channel, hue 360 kept at the end, the wheel's angle (0° at the top, clockwise, not mirrored
 * in RTL). The spec is `docs/design/log/color-picker.md` (rows 8, 16) and section 5 of
 * `color-picker-research.md`. `BLUE` is hsv(210 50% 80%).
 */

const hue = () => screen.getByTestId('hue')
const wheel = () => screen.getByTestId('wheel')

describe('<ColorPicker.ChannelSlider />', () => {
  const { render } = createRenderer()

  describe('semantics', () => {
    it('renders one range input with the channel value in channel units', async () => {
      await render(<Inline parts={['hue', 'alpha']} rootProps={{ defaultValue: '#6699cc80' }} />)
      expect(hueInput().type).toBe('range')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
      expect(hueInput()).toHaveAttribute('aria-valuemin', '0')
      expect(hueInput()).toHaveAttribute('aria-valuemax', '360')
      expect(Number(alphaInput().getAttribute('aria-valuenow'))).toBeCloseTo(128 / 255, 2)
      expect(alphaInput()).toHaveAttribute('aria-valuemax', '1')
      expect(hueInput()).not.toHaveAttribute('name')
    })

    it('sets data-orientation, horizontal by default', async () => {
      const { setProps } = await render(
        <Inline parts={['hue']} rootProps={{ defaultValue: BLUE }} />,
      )
      expect(hue()).toHaveAttribute('data-orientation', 'horizontal')
      await setProps({ partProps: { hue: { orientation: 'vertical' } } })
      expect(hue()).toHaveAttribute('data-orientation', 'vertical')
      expect(hueInput()).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('sets the channel gradient CSS variable', async () => {
      await render(<Inline parts={['hue', 'alpha']} rootProps={{ defaultValue: BLUE }} />)
      expect(hue().style.getPropertyValue('--channel-gradient')).not.toBe('')
      expect(screen.getByTestId('alpha').style.getPropertyValue('--channel-gradient')).not.toBe('')
    })

    it('replaces the value text with getAriaValueText', async () => {
      await render(
        <Inline
          parts={['hue']}
          rootProps={{ defaultValue: BLUE }}
          partProps={{ hueThumb: { getAriaValueText: () => 'custom hue' } }}
        />,
      )
      expect(hueInput()).toHaveAttribute('aria-valuetext', 'custom hue')
    })
  })

  describe('keyboard', () => {
    it.each([
      { key: '{ArrowRight}', now: '211', expected: '#6697cc' },
      { key: '{ArrowUp}', now: '211', expected: '#6697cc' },
      { key: '{PageUp}', now: '225', expected: '#6680cc' },
      { key: '{Home}', now: '0', expected: '#cc6666' },
      { key: '{End}', now: '360', expected: '#cc6666' },
    ])('$key on the hue slider sets $now', async ({ key, now, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline parts={['hue']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
      )
      await focus(hueInput())
      await user.keyboard(key)
      expect(hueInput()).toHaveAttribute('aria-valuenow', now)
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
    })

    it('keeps the hue slider at 360 at its end, not 0', async () => {
      const { user } = await render(<Inline parts={['hue']} rootProps={{ defaultValue: BLUE }} />)
      await focus(hueInput())
      await user.keyboard('{End}')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '360')
      expect(hueInput().getAttribute('aria-valuetext')).toMatch(/^360°, /)
      await user.keyboard('{ArrowLeft}')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '359')
    })

    it('keeps 360 when a controlled parent echoes the value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Controlled parts={['hue']} initial={BLUE} onValueChange={onValueChange} />,
      )
      await focus(hueInput())
      await user.keyboard('{End}')
      expect(values(onValueChange)).toEqual(['#cc6666'])
      expect(hueInput()).toHaveAttribute('aria-valuenow', '360')
    })

    it('mirrors Left and Right on a horizontal slider in RTL', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Inline parts={['hue']} rootProps={{ defaultValue: BLUE, onValueChange }} />
        </DirectionProvider>,
      )
      await focus(hueInput())
      await user.keyboard('{ArrowLeft}')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '211')
    })

    it('uses step and largeStep', async () => {
      const { user } = await render(
        <Inline
          parts={['hue']}
          rootProps={{ defaultValue: BLUE }}
          partProps={{ hue: { step: 5, largeStep: 30 } }}
        />,
      )
      await focus(hueInput())
      await user.keyboard('{ArrowRight}')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '215')
      await user.keyboard('{PageUp}')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '245')
    })

    it('moves alpha by 0.01 and by 0.1 with Shift', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          parts={['alpha']}
          rootProps={{ defaultValue: 'rgb(102 153 204 / 0.5)', onValueChange }}
        />,
      )
      await focus(alphaInput())
      await user.keyboard('{ArrowRight}')
      expect(Number(alphaInput().getAttribute('aria-valuenow'))).toBeCloseTo(0.51, 5)
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
      expect(Number(alphaInput().getAttribute('aria-valuenow'))).toBeCloseTo(0.61, 5)
    })

    it('changes nothing when read only, and is not focusable when disabled', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Inline
          parts={['hue']}
          rootProps={{ defaultValue: BLUE, readOnly: true, onValueChange }}
        />,
      )
      await focus(hueInput())
      expect(hueInput()).toHaveFocus()
      await user.keyboard('{ArrowRight}{End}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
      await setProps({ rootProps: { defaultValue: BLUE, disabled: true, onValueChange } })
      expect(hueInput()).toBeDisabled()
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
      'sets the value at a %s press and focuses the input',
      async (pointerType) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        await render(
          <Inline
            parts={['hue']}
            rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }}
          />,
        )
        stubRect(hue(), rect(0, 0, 100, 10))
        expect(hueInput()).not.toHaveFocus()
        await pointer.press(hue(), 25, 5, pointerType)
        expect(values(onValueChange)).toEqual(['#99cc66'])
        expect(reasons(onValueChange)).toEqual(['track-press'])
        expect(hueInput()).toHaveFocus()
        expect(onValueCommitted).toHaveBeenCalledTimes(1)
      },
    )

    it('reads a horizontal slider from the right in RTL', async () => {
      const onValueChange = vi.fn()
      await render(
        <DirectionProvider direction="rtl">
          <Inline parts={['hue']} rootProps={{ defaultValue: BLUE, onValueChange }} />
        </DirectionProvider>,
      )
      stubRect(hue(), rect(0, 0, 100, 10))
      await pointer.press(hue(), 25, 5)
      expect(values(onValueChange)).toEqual(['#9966cc'])
    })

    it('reads a vertical slider from the bottom', async () => {
      const onValueChange = vi.fn()
      await render(
        <Inline
          parts={['hue']}
          rootProps={{ defaultValue: BLUE, onValueChange }}
          partProps={{ hue: { orientation: 'vertical' } }}
        />,
      )
      stubRect(hue(), rect(0, 0, 10, 100))
      await pointer.press(hue(), 5, 25)
      expect(values(onValueChange)).toEqual(['#9966cc'])
    })

    it('continues a drag outside the slider, ends at 360 and commits once on release', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(
        <Inline
          parts={['hue']}
          rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }}
        />,
      )
      stubRect(hue(), rect(0, 0, 100, 10))
      await pointer.down(hue(), 25, 5)
      await pointer.move(50, 5)
      expect(hue()).toHaveAttribute('data-dragging')
      await pointer.move(400, 40)
      expect(hueInput()).toHaveAttribute('aria-valuenow', '360')
      expect(onValueCommitted).not.toHaveBeenCalled()
      await pointer.up(400, 40)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(reasons(onValueCommitted)).toEqual(['drag'])
      expect(hue()).not.toHaveAttribute('data-dragging')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '360')
    })
  })
})

describe('<ColorPicker.Wheel />', () => {
  const { render } = createRenderer()

  it('renders one range input for the hue, named Hue', async () => {
    await render(<Inline parts={['wheel']} rootProps={{ defaultValue: BLUE }} />)
    expect(wheelInput().type).toBe('range')
    expect(wheelInput()).toHaveAccessibleName('Background, Hue')
    expect(wheelInput()).toHaveAttribute('aria-valuenow', '210')
    expect(wheelInput().getAttribute('aria-valuetext')).toMatch(/^210°, /)
  })

  it('sets --wheel-angle on the thumb and --wheel-gradient on the wheel', async () => {
    await render(<Inline parts={['wheel']} rootProps={{ defaultValue: BLUE }} />)
    expect(screen.getByTestId('wheel-thumb').style.getPropertyValue('--wheel-angle')).toBe('210deg')
    expect(wheel().style.getPropertyValue('--wheel-gradient')).toMatch(/conic-gradient/)
  })

  it.each([
    { key: '{ArrowRight}', now: '211' },
    { key: '{ArrowUp}', now: '211' },
    { key: '{ArrowLeft}', now: '209' },
    { key: '{PageUp}', now: '225' },
    { key: '{Home}', now: '0' },
    { key: '{End}', now: '360' },
  ])('$key sets the hue to $now', async ({ key, now }) => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline parts={['wheel']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
    )
    await focus(wheelInput())
    await user.keyboard(key)
    expect(wheelInput()).toHaveAttribute('aria-valuenow', now)
    expect(reasons(onValueChange)).toEqual(['keyboard'])
  })

  describe.skipIf(isJSDOM)('pointer', () => {
    let restore: () => void
    beforeAll(() => {
      restore = stubPointerCapture()
    })
    afterAll(() => {
      restore()
    })

    it.each([
      { at: 'the top', x: 50, y: 0, expected: '#cc6666' },
      { at: 'the right', x: 100, y: 50, expected: '#99cc66' },
      { at: 'the bottom', x: 50, y: 100, expected: '#66cccc' },
      { at: 'the left', x: 0, y: 50, expected: '#9966cc' },
    ])('sets the hue by the angle from the center at $at', async ({ x, y, expected }) => {
      const onValueChange = vi.fn()
      await render(<Inline parts={['wheel']} rootProps={{ defaultValue: BLUE, onValueChange }} />)
      stubRect(wheel())
      await pointer.press(wheel(), x, y)
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['track-press'])
      expect(wheelInput()).toHaveFocus()
    })

    it('does not mirror the angle in RTL', async () => {
      const onValueChange = vi.fn()
      await render(
        <DirectionProvider direction="rtl">
          <Inline parts={['wheel']} rootProps={{ defaultValue: BLUE, onValueChange }} />
        </DirectionProvider>,
      )
      stubRect(wheel())
      await pointer.press(wheel(), 100, 50)
      expect(values(onValueChange)).toEqual(['#99cc66'])
    })

    it('continues a drag around the wheel and commits once on release', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(
        <Inline
          parts={['wheel']}
          rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }}
        />,
      )
      stubRect(wheel())
      await pointer.down(wheel(), 100, 50)
      await pointer.move(50, 300)
      expect(values(onValueChange)).toEqual(['#99cc66', '#66cccc'])
      expect(onValueCommitted).not.toHaveBeenCalled()
      await pointer.up(50, 300)
      expect(values(onValueCommitted)).toEqual(['#66cccc'])
    })
  })
})
