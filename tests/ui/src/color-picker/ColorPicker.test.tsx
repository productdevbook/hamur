import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  BLUE,
  Controlled,
  Inline,
  areaThumb,
  areaX,
  areaY,
  colorNameIn,
  focus,
  hueInput,
  reasons,
  root,
  submitted,
  textInput,
  values,
} from './fixtures'

/**
 * The behavior tests of ColorPicker's Root and the parts that show the color. Upstream has no color
 * picker, so these files are the spec (`docs/design/log/color-picker.md`, on top of section 5 of
 * `color-picker-research.md`, whose 5.10 lists the titles): written once in the neutral form, they
 * run on every adapter and on the React mirror. The Area, the sliders and the wheel are in
 * `ColorPickerArea.test.tsx` and `ColorPickerSliders.test.tsx`, the text inputs in
 * `ColorPickerInput.test.tsx`, the popup and the eyedropper in `ColorPickerPopup.test.tsx`, and
 * Field and Form in `ColorPickerForm.test.tsx`.
 */

const ocean = () => 'Ocean'

async function chromaAtEnd(render: (element: any) => Promise<any>, gamut: string) {
  const onValueChange = vi.fn()
  const result = await render(
    <Inline
      rootProps={{
        defaultValue: 'oklch(60% 0.1 250)',
        colorSpace: 'oklch',
        format: 'oklch',
        gamut,
        onValueChange,
      }}
    />,
  )
  await focus(areaX())
  await result.user.keyboard('{End}')
  const emitted: string = onValueChange.mock.calls[0][0]
  result.unmount()
  return Number(/^oklch\([\d.]+% ([\d.]+) /.exec(emitted)![1])
}

describe('<ColorPicker />', () => {
  const { render } = createRenderer()

  describe('roles and names', () => {
    it('renders the Root as a group named by aria-label', async () => {
      await render(<Inline />)
      expect(screen.getByRole('group', { name: 'Background' })).toBe(root())
    })

    it('renders the Root as a group named by Field.Label', async () => {
      await render(
        <Field.Root>
          <Field.Label data-testid="label">Background</Field.Label>
          <Inline rootProps={{ 'aria-label': undefined }} />
        </Field.Root>,
      )
      expect(root()).toHaveAttribute('role', 'group')
      expect(root().getAttribute('aria-labelledby')).toContain(screen.getByTestId('label').id)
      expect(screen.getByRole('group', { name: 'Background' })).toBe(root())
    })

    it('names every channel with the English defaults', async () => {
      await render(<Inline parts={['area', 'hue', 'alpha']} rootProps={{ defaultValue: BLUE }} />)
      expect(areaX()).toHaveAccessibleName('Background, Saturation')
      expect(areaY()).toHaveAccessibleName('Background, Brightness')
      expect(hueInput()).toHaveAccessibleName('Background, Hue')
      expect(screen.getByTestId('alpha-thumb').querySelector('input')).toHaveAccessibleName(
        'Background, Alpha',
      )
    })

    it('replaces the names and the value text template with labels, keeping the other defaults', async () => {
      await render(
        <Inline
          parts={['area', 'hue']}
          rootProps={{
            defaultValue: BLUE,
            getColorName: ocean,
            labels: {
              saturation: 'Sättigung',
              areaRoleDescription: '2D-Regler',
              channelValue: '{channel} = {value}',
            },
          }}
        />,
      )
      expect(areaX()).toHaveAccessibleName('Background, Sättigung')
      expect(areaY()).toHaveAccessibleName('Background, Brightness')
      expect(areaX()).toHaveAttribute('aria-roledescription', '2D-Regler')
      expect(hueInput()).toHaveAccessibleName('Background, Hue')
      await focus(areaX())
      expect(areaX()).toHaveAttribute('aria-valuetext', 'Sättigung = 50%, Brightness = 80%, Ocean')
    })
  })

  describe('data attributes and CSS variables', () => {
    it('sets data-disabled, data-readonly and data-required on the Root when set', async () => {
      const { setProps } = await render(<Inline />)
      expect(root()).not.toHaveAttribute('data-disabled')
      expect(root()).not.toHaveAttribute('data-readonly')
      expect(root()).not.toHaveAttribute('data-required')

      await setProps({ rootProps: { disabled: true, readOnly: true, required: true } })
      expect(root()).toHaveAttribute('data-disabled')
      expect(root()).toHaveAttribute('data-readonly')
      expect(root()).toHaveAttribute('data-required')
    })

    it('sets data-empty while the value is null', async () => {
      const { user } = await render(<Inline />)
      expect(root()).toHaveAttribute('data-empty')
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(root()).not.toHaveAttribute('data-empty')
    })

    it('sets --color and --color-opaque on the Root from the current color', async () => {
      const { user } = await render(<Inline rootProps={{ defaultValue: '#6699cc80' }} />)
      const before = root().style.getPropertyValue('--color')
      expect(before).not.toBe('')
      expect(root().style.getPropertyValue('--color-opaque')).not.toBe('')
      expect(root().style.getPropertyValue('--color-opaque')).not.toBe(before)
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(root().style.getPropertyValue('--color')).not.toBe(before)
    })
  })

  describe('the value', () => {
    it('shows opaque black while the value is null', async () => {
      await render(<Inline parts={['area', 'alpha']} />)
      expect(areaX()).toHaveAttribute('aria-valuenow', '0')
      expect(areaY()).toHaveAttribute('aria-valuenow', '0')
      expect(screen.getByTestId('alpha-thumb').querySelector('input')).toHaveAttribute(
        'aria-valuenow',
        '1',
      )
    })

    it('places the area thumb from the value in percent, without measuring', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(areaThumb().style.left).toBe('50%')
      expect(areaThumb().style.top).toBe('20%')
    })

    it('accepts any CSS color as the value and emits it in the format', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ defaultValue: 'hsl(210 50% 60%)', onValueChange }} />,
      )
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(areaY()).toHaveAttribute('aria-valuenow', '80')
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(values(onValueChange)).toEqual(['#6498cc'])
    })

    it('follows a controlled value set from outside', async () => {
      const { setProps } = await render(<Inline rootProps={{ value: BLUE }} />)
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
      await setProps({ rootProps: { value: '#99cc66' } })
      expect(hueInput()).toHaveAttribute('aria-valuenow', '90')
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
    })

    it('shows an unparsable controlled value as null and warns in development', async () => {
      await expect(async () => {
        await render(<Inline rootProps={{ value: 'not a color' }} />)
      }).toWarnDev('ColorPicker')
      expect(root()).toHaveAttribute('data-empty')
      expect(areaY()).toHaveAttribute('aria-valuenow', '0')
    })

    it('keeps the previous hue when a gray is set from outside', async () => {
      const { setProps } = await render(<Inline rootProps={{ value: BLUE }} />)
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
      await setProps({ rootProps: { value: '#808080' } })
      expect(areaX()).toHaveAttribute('aria-valuenow', '0')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
    })

    it('keeps the previous hue and saturation when black is set from outside', async () => {
      const { setProps } = await render(<Inline rootProps={{ value: BLUE }} />)
      await setProps({ rootProps: { value: '#000000' } })
      expect(areaY()).toHaveAttribute('aria-valuenow', '0')
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
    })

    it('does not move the thumb when a controlled parent echoes the emitted value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled initial={BLUE} onValueChange={onValueChange} />)
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(values(onValueChange)).toEqual(['#6498cc'])
      expect(parseFloat(areaThumb().style.left)).toBeCloseTo(51, 2)
      expect(areaX()).toHaveAttribute('aria-valuenow', '51')

      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}')
      expect(onValueChange).toHaveBeenCalledTimes(5)
      expect(parseFloat(areaThumb().style.left)).toBeCloseTo(55, 2)
      expect(areaX()).toHaveAttribute('aria-valuenow', '55')
    })

    it('does not reset the hue when a controlled parent echoes a gray', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled initial={BLUE} onValueChange={onValueChange} />)
      await focus(areaX())
      await user.keyboard('{Home}')
      expect(values(onValueChange)).toEqual(['#cccccc'])
      expect(hueInput()).toHaveAttribute('aria-valuenow', '210')
      await user.keyboard('{End}')
      expect(values(onValueChange)).toEqual(['#cccccc', '#0066cc'])
    })

    it('uses a hue picked at a gray once the color has saturation', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ defaultValue: '#cccccc', onValueChange }} />,
      )
      expect(hueInput()).toHaveAttribute('aria-valuenow', '0')
      await focus(hueInput())
      await user.keyboard('{ArrowRight}')
      expect(hueInput()).toHaveAttribute('aria-valuenow', '1')
      expect(onValueChange).not.toHaveBeenCalled()

      await focus(areaX())
      await user.keyboard('{End}')
      expect(values(onValueChange)).toEqual(['#cc0300'])
    })
  })

  describe('prop: onValueChange', () => {
    it('passes the string in the format, the working color and the channel', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const [value, details] = onValueChange.mock.calls[0]
      expect(value).toBe('#6498cc')
      expect(details.reason).toBe('keyboard')
      expect(details.channel).toBe('saturation')
      expect(details.color.space).toBe('hsv')
      expect(details.color.coords[0]).toBeCloseTo(210, 5)
      expect(details.color.coords[1]).toBeCloseTo(51, 5)
      expect(details.color.coords[2]).toBeCloseTo(80, 5)
      expect(details.color.alpha).toBe(1)
    })

    it('keeps the value when the change is canceled', async () => {
      const onValueChange = vi.fn((_value: string | null, details: any) => details.cancel())
      const { user } = await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE, onValueChange }} />
        </form>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(submitted()).toEqual([['color', BLUE]])
    })

    it('does not fire when the serialized string stays the same', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ defaultValue: '#0066cc', onValueChange }} />,
      )
      expect(areaX()).toHaveAttribute('aria-valuenow', '100')
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowLeft}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: onValueCommitted', () => {
    it('fires once per key press with the value and the keyboard reason', async () => {
      const onValueCommitted = vi.fn()
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE, onValueCommitted }} />)
      await focus(areaX())
      expect(onValueCommitted).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowUp}')
      expect(values(onValueCommitted)).toEqual(['#6498cc', '#6297cc', '#6399cf'])
      expect(reasons(onValueCommitted)).toEqual(['keyboard', 'keyboard', 'keyboard'])
    })
  })

  describe('prop: format', () => {
    it.each([
      { format: 'hex', expected: /^#6498cc$/ },
      { format: 'rgb', expected: /^rgb\(100,? 152,? 204\)$/ },
    ])('emits the $format string', async ({ format, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ defaultValue: BLUE, format, onValueChange }} />,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toMatch(expected)
    })

    it('emits #rrggbbaa below alpha 1 and #rrggbb at alpha 1, lowercase', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline parts={['alpha']} rootProps={{ defaultValue: '#6699CC80', onValueChange }} />,
      )
      const alpha = screen.getByTestId('alpha-thumb').querySelector('input')!
      await focus(alpha)
      await user.keyboard('{Home}')
      await user.keyboard('{PageUp}{PageUp}{PageUp}{PageUp}')
      expect(values(onValueChange).at(-1)).toBe('#6699cc66')
      await user.keyboard('{End}')
      expect(values(onValueChange).at(-1)).toBe(BLUE)
    })

    it('rounds a channel at .5 half up in hex', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ defaultValue: '#73ace6', onValueChange }} />,
      )
      expect(areaY()).toHaveAttribute('aria-valuenow', '90')
      await focus(areaY())
      await user.keyboard('{PageUp}')
      // hsv(210 50% 100%) is rgb(127.5 191.25 255): 127.5 rounds up to 0x80.
      expect(values(onValueChange)).toEqual(['#80bfff'])
    })

    it('emits oklch() with L in percent to two decimals, C to four and H to two', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          parts={['alpha']}
          rootProps={{ defaultValue: 'rgb(102 153 204 / 0.5)', format: 'oklch', onValueChange }}
        />,
      )
      await focus(screen.getByTestId('alpha-thumb').querySelector('input')!)
      await user.keyboard('{End}')
      expect(values(onValueChange)).toEqual(['oklch(66.76% 0.0939 249.39)'])
    })

    it('emits color(display-p3 ...) with four decimals', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          parts={['alpha']}
          rootProps={{
            defaultValue: 'rgb(102 153 204 / 0.5)',
            format: 'display-p3',
            onValueChange,
          }}
        />,
      )
      await focus(screen.getByTestId('alpha-thumb').querySelector('input')!)
      await user.keyboard('{End}')
      const emitted: string = onValueChange.mock.calls[0][0]
      const match = /^color\(display-p3 ([\d.]+) ([\d.]+) ([\d.]+)( \/ 1)?\)$/.exec(emitted)
      expect(match).not.toBe(null)
      const [red, green, blue] = match!.slice(1, 4).map(Number)
      expect(red).toBeCloseTo(0.444, 3)
      expect(green).toBeCloseTo(0.5947, 3)
      expect(blue).toBeCloseTo(0.7828, 3)
      expect(match![1].split('.')[1].length).toBeLessThanOrEqual(4)
    })
  })

  describe('prop: colorSpace', () => {
    it('puts saturation and brightness on the Area in hsv, the default', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(areaX()).toHaveAccessibleName('Background, Saturation')
      expect(areaY()).toHaveAccessibleName('Background, Brightness')
      expect(areaY()).toHaveAttribute('aria-valuenow', '80')
    })

    it('puts saturation and lightness on the Area in hsl', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE, colorSpace: 'hsl' }} />)
      expect(areaX()).toHaveAccessibleName('Background, Saturation')
      expect(areaY()).toHaveAccessibleName('Background, Lightness')
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(areaY()).toHaveAttribute('aria-valuenow', '60')
    })

    it('puts chroma and lightness on the Area in oklch', async () => {
      await render(
        <Inline rootProps={{ defaultValue: 'oklch(60% 0.1 250)', colorSpace: 'oklch' }} />,
      )
      expect(areaX()).toHaveAccessibleName('Background, Chroma')
      expect(areaY()).toHaveAccessibleName('Background, Lightness')
      expect(areaX()).toHaveAttribute('aria-valuenow', '0.1')
      expect(areaY()).toHaveAttribute('aria-valuenow', '60')
      expect(areaX()).toHaveAttribute('aria-valuemax', '0.4')
    })

    it('marks an out-of-gamut oklch position and emits a color mapped into sRGB', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          rootProps={{
            defaultValue: 'oklch(60% 0.1 250)',
            colorSpace: 'oklch',
            format: 'oklch',
            onValueChange,
          }}
        />,
      )
      expect(areaThumb()).not.toHaveAttribute('data-out-of-gamut')
      await focus(areaX())
      await user.keyboard('{End}')
      expect(areaThumb()).toHaveAttribute('data-out-of-gamut')
      expect(areaX()).toHaveAttribute('aria-valuenow', '0.4')
      expect(areaThumb().style.left).toBe('100%')
      const match = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(onValueChange.mock.calls[0][0])
      expect(match).not.toBe(null)
      const [lightness, chroma, hue] = match!.slice(1, 4).map(Number)
      expect(chroma).toBeLessThan(0.4)
      expect(chroma).toBeGreaterThan(0.1)
      expect(Math.abs(hue - 250)).toBeLessThan(2)
      expect(Math.abs(lightness - 60)).toBeLessThan(2)

      await user.keyboard('{Home}')
      expect(areaThumb()).not.toHaveAttribute('data-out-of-gamut')
    })

    it('maps into the wider display-p3 gamut with gamut="display-p3"', async () => {
      const srgb = await chromaAtEnd(render, 'srgb')
      const p3 = await chromaAtEnd(render, 'display-p3')
      expect(p3).toBeGreaterThan(srgb)
      expect(p3).toBeLessThan(0.4)
    })
  })

  describe('value texts', () => {
    it('names both channels and the color on focus', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE, getColorName: ocean }} />)
      await focus(areaX())
      expect(areaX()).toHaveAttribute('aria-valuetext', 'Saturation: 50%, Brightness: 80%, Ocean')
    })

    it('names only the changed channel and the color after a key press', async () => {
      const { user } = await render(
        <Inline rootProps={{ defaultValue: BLUE, getColorName: ocean }} />,
      )
      await focus(areaX())
      await user.keyboard('{ArrowUp}')
      expect(areaY()).toHaveFocus()
      expect(areaY()).toHaveAttribute('aria-valuetext', 'Brightness: 81%, Ocean')
      await user.keyboard('{ArrowRight}')
      expect(areaX()).toHaveFocus()
      expect(areaX()).toHaveAttribute('aria-valuetext', 'Saturation: 51%, Ocean')
    })

    it('generates a color name that follows the color', async () => {
      const { setProps } = await render(<Inline rootProps={{ value: BLUE }} />)
      await focus(areaX())
      const text = areaX().getAttribute('aria-valuetext')
      expect(text).toMatch(/^Saturation: 50%, Brightness: 80%, \S/)
      const blueName = colorNameIn(text)
      await setProps({ rootProps: { value: '#cc6666' } })
      await focus(hueInput())
      await focus(areaX())
      expect(areaX().getAttribute('aria-valuetext')).toMatch(/^Saturation: 50%, Brightness: 80%, /)
      expect(colorNameIn(areaX().getAttribute('aria-valuetext'))).not.toBe(blueName)
    })

    it('replaces the generated words with getColorName', async () => {
      const { setProps } = await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      await focus(areaX())
      expect(colorNameIn(areaX().getAttribute('aria-valuetext'))).not.toBe('Ocean')
      await setProps({ rootProps: { defaultValue: BLUE, getColorName: ocean } })
      await focus(hueInput())
      await focus(areaX())
      expect(colorNameIn(areaX().getAttribute('aria-valuetext'))).toBe('Ocean')
    })

    it('names the hue slider "{degrees}, {hue name}"', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(hueInput().getAttribute('aria-valuetext')).toMatch(/^210°, \S/)
    })

    it('names the alpha slider by its percent in the locale', async () => {
      await render(
        <Inline
          parts={['alpha']}
          rootProps={{ defaultValue: 'rgb(102 153 204 / 0.25)', locale: 'de-DE' }}
        />,
      )
      const alpha = screen.getByTestId('alpha-thumb').querySelector('input')!
      expect(alpha).toHaveAttribute('aria-valuenow', '0.25')
      expect(alpha).toHaveAttribute(
        'aria-valuetext',
        new Intl.NumberFormat('de-DE', { style: 'percent' }).format(0.25),
      )
    })

    it('names another channel slider "{value}, {color}"', async () => {
      await render(
        <Inline parts={['saturation']} rootProps={{ defaultValue: BLUE, getColorName: ocean }} />,
      )
      const saturation = screen.getByTestId('saturation-thumb').querySelector('input')!
      expect(saturation).toHaveAttribute('aria-valuetext', '50%, Ocean')
    })
  })

  describe('Value', () => {
    it('renders the color in the Root format', async () => {
      const { user } = await render(
        <Inline parts={['area', 'value']} rootProps={{ defaultValue: BLUE }} />,
      )
      expect(screen.getByTestId('value').textContent).toBe(BLUE)
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(screen.getByTestId('value').textContent).toBe('#6498cc')
    })

    it('renders the color in its own format', async () => {
      await render(
        <Inline
          parts={['value']}
          partProps={{ value: { format: 'oklch' } }}
          rootProps={{ defaultValue: BLUE }}
        />,
      )
      expect(screen.getByTestId('value').textContent).toBe('oklch(66.76% 0.0939 249.39)')
    })

    it('passes the value and the working color to a children function', async () => {
      await render(
        <Inline
          parts={['value']}
          valueChildren={(value, color) => `${value}|${color.space}`}
          rootProps={{ defaultValue: BLUE }}
        />,
      )
      expect(screen.getByTestId('value').textContent).toBe(`${BLUE}|hsv`)
    })

    it('sets data-empty for null and is not a live region', async () => {
      await render(<Inline parts={['value']} />)
      const value = screen.getByTestId('value')
      expect(value).toHaveAttribute('data-empty')
      expect(value).not.toHaveAttribute('aria-live')
      expect(value).not.toHaveAttribute('role')
    })
  })

  describe('Swatch', () => {
    it('is an image named by the color, following the picker', async () => {
      const { user } = await render(
        <Inline
          parts={['area', 'swatch']}
          rootProps={{ defaultValue: BLUE, getColorName: ocean }}
        />,
      )
      expect(screen.getByRole('img', { name: 'Ocean' })).toBe(screen.getByTestId('swatch'))
      const before = screen.getByTestId('swatch').style.getPropertyValue('--color')
      expect(before).not.toBe('')
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(screen.getByTestId('swatch').style.getPropertyValue('--color')).not.toBe(before)
    })

    it('says how transparent the color is', async () => {
      await render(
        <Inline
          parts={['swatch']}
          rootProps={{ defaultValue: 'rgb(102 153 204 / 0.25)', getColorName: ocean }}
        />,
      )
      expect(screen.getByTestId('swatch')).toHaveAccessibleName('Ocean, 75% transparent')
    })

    it('is named "No color" and sets data-empty for null', async () => {
      await render(<Inline parts={['swatch']} />)
      expect(screen.getByTestId('swatch')).toHaveAccessibleName('No color')
      expect(screen.getByTestId('swatch')).toHaveAttribute('data-empty')
    })

    it('shows another color with its color prop', async () => {
      await render(
        <Inline
          parts={['swatch']}
          partProps={{ swatch: { color: '#ff0000' } }}
          rootProps={{ defaultValue: BLUE }}
        />,
      )
      expect(screen.getByTestId('swatch')).not.toHaveAccessibleName('No color')
      expect(screen.getByTestId('swatch')).not.toHaveAttribute('data-empty')
    })
  })

  describe('prop: readOnly', () => {
    it('keeps every input focusable with aria-readonly and changes nothing by key', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          around
          parts={['area', 'hue', 'input']}
          rootProps={{ defaultValue: BLUE, readOnly: true, onValueChange }}
        />,
      )
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(areaX()).toHaveFocus()
      expect(areaX()).toHaveAttribute('aria-readonly', 'true')
      expect(areaY()).toHaveAttribute('aria-readonly', 'true')
      await user.keyboard('{ArrowRight}{ArrowUp}{End}{PageUp}')
      await user.tab()
      expect(hueInput()).toHaveFocus()
      expect(hueInput()).toHaveAttribute('aria-readonly', 'true')
      await user.keyboard('{ArrowRight}')
      await user.tab()
      expect(textInput()).toHaveFocus()
      expect(textInput()).toHaveAttribute('readonly')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
    })

    it('submits the value', async () => {
      await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE, readOnly: true }} />
        </form>,
      )
      expect(submitted()).toEqual([['color', BLUE]])
    })
  })

  describe('prop: disabled', () => {
    it('disables every input and takes them out of the tab order', async () => {
      const { user } = await render(
        <Inline
          around
          parts={['area', 'hue', 'input', 'red']}
          rootProps={{ defaultValue: BLUE, disabled: true }}
        />,
      )
      expect(areaX()).toBeDisabled()
      expect(areaY()).toBeDisabled()
      expect(hueInput()).toBeDisabled()
      expect(textInput()).toBeDisabled()
      expect(screen.getByTestId('red')).toBeDisabled()
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(screen.getByText('after')).toHaveFocus()
    })

    it('does not submit the value', async () => {
      await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE, disabled: true }} />
        </form>,
      )
      expect(submitted()).toEqual([])
    })
  })
})
