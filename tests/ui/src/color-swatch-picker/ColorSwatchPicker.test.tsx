import { describe, expect, it, vi } from 'vitest'
import { ColorSwatchPicker } from '@base-ui/react/color-swatch-picker'
import { ColorPicker } from '@base-ui/react/color-picker'
import { Field } from '@base-ui/react/field'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'

/**
 * The behavior tests of ColorSwatchPicker. Upstream has no swatch picker, so this file is the spec
 * (`docs/design/log/color-picker.md` rows 10 and 13, on top of section 5 of
 * `color-picker-research.md`): a radio group of colors, checked by parsed equality, with
 * RadioGroup's keys, usable alone (with its own hidden input) and inside `ColorPicker.Root`, where
 * it reads and writes the picker's value.
 */

const COLORS = ['#ff0000', '#00ff00', '#0000ff']

function Swatches(props: {
  rootProps?: Record<string, any>
  itemProps?: Record<string, Record<string, any>>
  around?: boolean
}) {
  const { rootProps = {}, itemProps = {}, around = false } = props
  return (
    <div>
      {around ? <button type="button">before</button> : null}
      <ColorSwatchPicker.Root aria-label="Presets" data-testid="root" {...rootProps}>
        {COLORS.map((color) => (
          <ColorSwatchPicker.Item
            key={color}
            value={color}
            data-testid={color}
            {...itemProps[color]}
          />
        ))}
      </ColorSwatchPicker.Root>
      {around ? <button type="button">after</button> : null}
    </div>
  )
}

const root = () => screen.getByTestId('root')
const item = (color: string) => screen.getByTestId(color)
const checked = () => COLORS.filter((color) => item(color).getAttribute('aria-checked') === 'true')
const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

function InPicker(props: { rootProps?: Record<string, any> }) {
  return (
    <form data-testid="form">
      <ColorPicker.Root aria-label="Background" name="color" {...props.rootProps}>
        <ColorPicker.Area>
          <ColorPicker.AreaThumb data-testid="thumb" />
        </ColorPicker.Area>
        <ColorSwatchPicker.Root aria-label="Presets" data-testid="root">
          {COLORS.map((color) => (
            <ColorSwatchPicker.Item key={color} value={color} data-testid={color} />
          ))}
        </ColorSwatchPicker.Root>
      </ColorPicker.Root>
    </form>
  )
}

describe('<ColorSwatchPicker />', () => {
  const { render } = createRenderer()

  describe('roles and names', () => {
    it('renders a radiogroup named by aria-label with a radio per color', async () => {
      await render(<Swatches />)
      expect(screen.getByRole('radiogroup', { name: 'Presets' })).toBe(root())
      expect(screen.getAllByRole('radio')).toEqual(COLORS.map(item))
    })

    it('names every radio by its color, each differently', async () => {
      await render(<Swatches />)
      const names = COLORS.map((color) => item(color).getAttribute('aria-label'))
      expect(names.every((name) => name !== null && name !== '')).toBe(true)
      expect(new Set(names).size).toBe(3)
    })

    it('lets an aria-label (a token name) win over the color name', async () => {
      await render(<Swatches itemProps={{ '#ff0000': { 'aria-label': 'Brand red' } }} />)
      expect(screen.getByRole('radio', { name: 'Brand red' })).toBe(item('#ff0000'))
    })

    it('sets --color on every item', async () => {
      await render(<Swatches />)
      expect(item('#ff0000').style.getPropertyValue('--color')).not.toBe('')
      expect(item('#ff0000').style.getPropertyValue('--color')).not.toBe(
        item('#0000ff').style.getPropertyValue('--color'),
      )
    })
  })

  describe('checked state', () => {
    it('checks the item equal to the value after parsing', async () => {
      const { setProps } = await render(<Swatches rootProps={{ value: '#F00' }} />)
      expect(checked()).toEqual(['#ff0000'])
      expect(item('#ff0000')).toHaveAttribute('data-checked')
      expect(item('#00ff00')).toHaveAttribute('data-unchecked')
      await setProps({ rootProps: { value: 'rgb(0 0 255)' } })
      expect(checked()).toEqual(['#0000ff'])
    })

    it('checks none for null or a color no item has, and makes the first item the tab stop', async () => {
      const { setProps } = await render(<Swatches rootProps={{ value: null }} />)
      expect(checked()).toEqual([])
      expect(item('#ff0000')).toHaveAttribute('tabindex', '0')
      expect(item('#00ff00')).toHaveAttribute('tabindex', '-1')
      await setProps({ rootProps: { value: '#123456' } })
      expect(checked()).toEqual([])
    })

    it('makes the checked item the tab stop', async () => {
      const { user } = await render(<Swatches around rootProps={{ defaultValue: '#00ff00' }} />)
      expect(item('#00ff00')).toHaveAttribute('tabindex', '0')
      expect(item('#ff0000')).toHaveAttribute('tabindex', '-1')
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(item('#00ff00')).toHaveFocus()
      await user.tab()
      expect(screen.getByText('after')).toHaveFocus()
    })
  })

  describe('interaction', () => {
    it('checks a pressed item and reports item-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Swatches rootProps={{ onValueChange }} />)
      await user.click(item('#00ff00'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('#00ff00')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(checked()).toEqual(['#00ff00'])
    })

    it('moves and checks with the arrows, wrapping by default, and reports keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Swatches rootProps={{ defaultValue: '#0000ff', onValueChange }} />,
      )
      await act(() => item('#0000ff').focus())
      await user.keyboard('{ArrowRight}')
      expect(item('#ff0000')).toHaveFocus()
      expect(checked()).toEqual(['#ff0000'])
      expect(onValueChange.mock.calls[0][0]).toBe('#ff0000')
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      await user.keyboard('{ArrowLeft}')
      expect(checked()).toEqual(['#0000ff'])
      await user.keyboard('{ArrowUp}')
      expect(checked()).toEqual(['#00ff00'])
      await user.keyboard('{ArrowDown}')
      expect(checked()).toEqual(['#0000ff'])
    })

    it('does not wrap with loopFocus={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Swatches rootProps={{ defaultValue: '#0000ff', loopFocus: false, onValueChange }} />,
      )
      await act(() => item('#0000ff').focus())
      await user.keyboard('{ArrowRight}')
      expect(item('#0000ff')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowLeft}')
      expect(checked()).toEqual(['#00ff00'])
    })

    it('mirrors Left and Right in RTL', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Swatches rootProps={{ defaultValue: '#00ff00' }} />
        </DirectionProvider>,
      )
      await act(() => item('#00ff00').focus())
      await user.keyboard('{ArrowLeft}')
      expect(checked()).toEqual(['#0000ff'])
    })

    it('checks the focused item with Space, and does nothing on Enter', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Swatches around rootProps={{ onValueChange }} />)
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(item('#ff0000')).toHaveFocus()
      expect(checked()).toEqual([])
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard(' ')
      expect(checked()).toEqual(['#ff0000'])
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('skips and ignores a disabled item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Swatches
          itemProps={{ '#00ff00': { disabled: true } }}
          rootProps={{ defaultValue: '#ff0000', onValueChange }}
        />,
      )
      expect(item('#00ff00')).toHaveAttribute('data-disabled')
      await user.click(item('#00ff00'))
      expect(onValueChange).not.toHaveBeenCalled()
      await act(() => item('#ff0000').focus())
      await user.keyboard('{ArrowRight}')
      expect(checked()).toEqual(['#0000ff'])
    })

    it('changes nothing when read only, stays focusable and sets aria-readonly', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Swatches rootProps={{ defaultValue: '#ff0000', readOnly: true, onValueChange }} />,
      )
      expect(root()).toHaveAttribute('aria-readonly', 'true')
      expect(root()).toHaveAttribute('data-readonly')
      await user.click(item('#00ff00'))
      await act(() => item('#ff0000').focus())
      expect(item('#ff0000')).toHaveFocus()
      await user.keyboard('{ArrowRight} ')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['#ff0000'])
    })

    it('changes nothing and is not focusable when disabled', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Swatches around rootProps={{ defaultValue: '#ff0000', disabled: true, onValueChange }} />,
      )
      expect(root()).toHaveAttribute('data-disabled')
      await user.click(item('#00ff00'))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(screen.getByText('after')).toHaveFocus()
    })
  })

  describe('forms', () => {
    it('submits the value under the name', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Swatches rootProps={{ name: 'preset', defaultValue: '#ff0000' }} />
        </form>,
      )
      expect(submitted()).toEqual([['preset', '#ff0000']])
      await user.click(item('#0000ff'))
      expect(submitted()).toEqual([['preset', '#0000ff']])
    })

    it('submits an empty string for null', async () => {
      await render(
        <form data-testid="form">
          <Swatches rootProps={{ name: 'preset' }} />
        </form>,
      )
      expect(submitted()).toEqual([['preset', '']])
    })

    it('submits nothing when disabled', async () => {
      await render(
        <form data-testid="form">
          <Swatches rootProps={{ name: 'preset', defaultValue: '#ff0000', disabled: true }} />
        </form>,
      )
      expect(submitted()).toEqual([])
    })

    it('restores defaultValue on the form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Swatches rootProps={{ name: 'preset', defaultValue: '#ff0000' }} />
          <button type="reset">reset</button>
        </form>,
      )
      await user.click(item('#00ff00'))
      expect(checked()).toEqual(['#00ff00'])
      await user.click(screen.getByText('reset'))
      expect(checked()).toEqual(['#ff0000'])
      expect(submitted()).toEqual([['preset', '#ff0000']])
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Swatches rootProps={{ name: 'preset', defaultValue: '#ff0000', onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      await user.click(item('#00ff00'))
      expect(checked()).toEqual(['#00ff00'])
      expect(await cancelledReset(() => user.click(screen.getByText('reset')))).toBe(1)
      expect(checked()).toEqual(['#00ff00'])
      expect(submitted()).toEqual([['preset', '#00ff00']])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('takes the Field name and is labelled by Field.Label', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="accent">
            <Field.Label data-testid="label">Accent</Field.Label>
            <Swatches rootProps={{ 'aria-label': undefined, defaultValue: '#00ff00' }} />
          </Field.Root>
        </form>,
      )
      expect(root().getAttribute('aria-labelledby')).toContain(screen.getByTestId('label').id)
      expect(submitted()).toEqual([['accent', '#00ff00']])
    })
  })

  describe('inside ColorPicker.Root', () => {
    it("sets the picker's value on a press, with reason item-press, and commits", async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const { user } = await render(
        <InPicker rootProps={{ defaultValue: '#6699cc', onValueChange, onValueCommitted }} />,
      )
      expect(checked()).toEqual([])
      await user.click(item('#00ff00'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('#00ff00')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(checked()).toEqual(['#00ff00'])
    })

    it("checks the item equal to the picker's value and follows its changes", async () => {
      const { user } = await render(<InPicker rootProps={{ defaultValue: '#FF0000' }} />)
      expect(checked()).toEqual(['#ff0000'])
      const x = screen
        .getByTestId('thumb')
        .querySelector<HTMLInputElement>('input[aria-orientation="horizontal"]')!
      await act(() => x.focus())
      await user.keyboard('{ArrowLeft}')
      expect(checked()).toEqual([])
    })

    it('renders no hidden input of its own: the picker submits once', async () => {
      const { user } = await render(<InPicker rootProps={{ defaultValue: '#ff0000' }} />)
      await user.click(item('#0000ff'))
      expect(submitted()).toEqual([['color', '#0000ff']])
    })

    it('does not check when the picker is read only, and sets aria-readonly', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <InPicker rootProps={{ defaultValue: '#ff0000', readOnly: true, onValueChange }} />,
      )
      expect(root()).toHaveAttribute('aria-readonly', 'true')
      await user.click(item('#00ff00'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['#ff0000'])
    })

    it('is disabled with the picker', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <InPicker rootProps={{ defaultValue: '#ff0000', disabled: true, onValueChange }} />,
      )
      expect(root()).toHaveAttribute('data-disabled')
      await user.click(item('#00ff00'))
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
