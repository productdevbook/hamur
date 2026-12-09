import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  BLUE,
  Controlled,
  Inline,
  areaX,
  focus,
  reasons,
  redInput,
  submitted,
  textInput,
  values,
} from './fixtures'

/**
 * ColorPicker.Input (the whole color as text) and ColorPicker.ChannelInput (one channel, with
 * NumberField's rules). The spec is section 5.5 of `color-picker-research.md` and the decisions in
 * `docs/design/log/color-picker.md`: the text is the Input's own while it is edited, Enter, blur
 * and paste commit, empty text commits null, unparsable text is restored on blur.
 */

describe('<ColorPicker.Input />', () => {
  const { render } = createRenderer()

  describe('semantics', () => {
    it('is a text input named "Color", without spell check or autocomplete', async () => {
      await render(<Inline parts={['input']} rootProps={{ defaultValue: BLUE }} />)
      expect(textInput().type).toBe('text')
      expect(screen.getByRole('textbox', { name: 'Color' })).toBe(textInput())
      expect(textInput()).toHaveAttribute('spellcheck', 'false')
      expect(textInput()).toHaveAttribute('autocomplete', 'off')
      expect(textInput()).not.toHaveAttribute('name')
    })

    it('lets aria-label and labels.input rename it', async () => {
      const { setProps } = await render(
        <Inline parts={['input']} rootProps={{ labels: { input: 'Farbe' } }} />,
      )
      expect(textInput()).toHaveAccessibleName('Farbe')
      await setProps({ partProps: { input: { 'aria-label': 'Hex' } } })
      expect(textInput()).toHaveAccessibleName('Hex')
    })

    it('shows the value in the Root format, or its own format', async () => {
      const { setProps } = await render(
        <Inline parts={['input']} rootProps={{ defaultValue: BLUE }} />,
      )
      expect(textInput().value).toBe(BLUE)
      await setProps({ partProps: { input: { format: 'rgb' } } })
      expect(textInput().value).toMatch(/^rgb\(102,? 153,? 204\)$/)
    })

    it('shows empty text for null', async () => {
      await render(<Inline parts={['input']} partProps={{ input: { placeholder: 'none' } }} />)
      expect(textInput().value).toBe('')
      expect(textInput()).toHaveAttribute('placeholder', 'none')
    })

    it('follows a change from another part while it is not focused', async () => {
      const { user } = await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(textInput().value).toBe('#6498cc')
    })
  })

  describe('editing', () => {
    it('keeps typed #334 in a controlled picker until it is committed', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Controlled parts={['input']} initial={BLUE} onValueChange={onValueChange} />,
      )
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), '#334')
      expect(textInput().value).toBe('#334')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual(['#333344'])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
    })

    it('commits on Enter and fires onValueCommitted', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const { user } = await render(
        <Inline
          parts={['input']}
          rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }}
        />,
      )
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), 'red')
      expect(onValueCommitted).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual(['#ff0000'])
      expect(values(onValueCommitted)).toEqual(['#ff0000'])
      expect(reasons(onValueCommitted)).toEqual(['keyboard'])
    })

    it('commits on blur and shows the formatted value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline around parts={['input']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
      )
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), 'hsl(0 100% 50%)')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByText('after'))
      expect(values(onValueChange)).toEqual(['#ff0000'])
      expect(reasons(onValueChange)).toEqual(['input-blur'])
      expect(textInput().value).toBe('#ff0000')
    })

    it('commits a pasted color', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline parts={['input']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
      )
      await user.click(textInput())
      await user.clear(textInput())
      expect(onValueChange).not.toHaveBeenCalled()
      await user.paste('#00ff00')
      expect(values(onValueChange)).toEqual(['#00ff00'])
      expect(reasons(onValueChange)).toEqual(['input-paste'])
    })

    it('commits null for empty text', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Inline
            around
            parts={['input']}
            rootProps={{ name: 'color', defaultValue: BLUE, onValueChange }}
          />
        </form>,
      )
      await user.click(textInput())
      await user.clear(textInput())
      await user.click(screen.getByText('after'))
      expect(values(onValueChange)).toEqual([null])
      expect(reasons(onValueChange)).toEqual(['input-clear'])
      expect(submitted()).toEqual([['color', '']])
    })

    it('marks unparsable text invalid and restores the value on blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline around parts={['input']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
      )
      expect(textInput()).not.toHaveAttribute('aria-invalid')
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), 'not a color')
      expect(textInput()).toHaveAttribute('aria-invalid', 'true')
      expect(textInput()).toHaveAttribute('data-invalid')
      await user.click(screen.getByText('after'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(textInput().value).toBe(BLUE)
      expect(textInput()).not.toHaveAttribute('aria-invalid')
    })

    it('restores the edited text with Escape and does not let the Escape through', async () => {
      const onKeyDown = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <div onKeyDown={onKeyDown}>
          <Inline parts={['input']} rootProps={{ defaultValue: BLUE, onValueChange }} />
        </div>,
      )
      await user.click(textInput())
      await user.type(textInput(), 'ff')
      expect(textInput().value).toBe(`${BLUE}ff`)
      await user.keyboard('{Escape}')
      expect(textInput().value).toBe(BLUE)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onKeyDown.mock.calls.filter((call) => call[0].key === 'Escape')).toHaveLength(0)
    })

    it('does not replace edited text with a value set from outside while focused', async () => {
      const { user, setProps } = await render(
        <Inline parts={['input']} rootProps={{ value: BLUE }} />,
      )
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), '#12')
      await setProps({ rootProps: { value: '#ff0000' } })
      expect(textInput().value).toBe('#12')
    })

    it('keeps the alpha when a hex without alpha is committed, and takes an alpha the text has', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline parts={['input']} rootProps={{ defaultValue: '#6699cc80', onValueChange }} />,
      )
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), '#ff0000{Enter}')
      expect(values(onValueChange)).toEqual(['#ff000080'])
      await user.clear(textInput())
      await user.type(textInput(), '#00ff0040{Enter}')
      expect(values(onValueChange)).toEqual(['#ff000080', '#00ff0040'])
    })

    it('is read only and changes nothing when the picker is read only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Inline
          parts={['input']}
          rootProps={{ defaultValue: BLUE, readOnly: true, onValueChange }}
        />,
      )
      expect(textInput()).toHaveAttribute('readonly')
      await user.click(textInput())
      expect(textInput()).toHaveFocus()
      await user.type(textInput(), 'x{Enter}')
      expect(textInput().value).toBe(BLUE)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})

describe('<ColorPicker.ChannelInput />', () => {
  const { render } = createRenderer()

  it('is a number field named by its channel, showing the channel value', async () => {
    await render(<Inline parts={['red', 'saturation-input']} rootProps={{ defaultValue: BLUE }} />)
    expect(redInput().type).toBe('text')
    expect(redInput()).toHaveAccessibleName('Red')
    expect(redInput()).toHaveAttribute('aria-roledescription', 'Number field')
    expect(redInput().value).toBe('102')
    expect(redInput()).not.toHaveAttribute('name')
    expect((screen.getByTestId('saturation-input') as HTMLInputElement).value).toBe(
      new Intl.NumberFormat('en-US', { style: 'percent' }).format(0.5),
    )
  })

  it('clamps to the channel range on commit (blur)', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline parts={['red']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
    )
    await user.click(redInput())
    await user.clear(redInput())
    await user.type(redInput(), '300')
    await user.tab()
    expect(values(onValueChange).at(-1)).toBe('#ff99cc')
    expect(redInput().value).toBe('255')
  })

  it('steps with the arrow keys', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline parts={['red']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
    )
    await user.click(redInput())
    await user.keyboard('{ArrowUp}')
    expect(values(onValueChange)).toEqual(['#6799cc'])
    expect(redInput().value).toBe('103')
  })

  it('follows a change from another part', async () => {
    const { user } = await render(
      <Inline parts={['area', 'red']} rootProps={{ defaultValue: BLUE }} />,
    )
    await focus(areaX())
    await user.keyboard('{ArrowRight}')
    expect(redInput().value).toBe('100')
  })

  it('submits nothing of its own', async () => {
    await render(
      <form data-testid="form">
        <Inline parts={['red', 'input']} rootProps={{ name: 'color', defaultValue: BLUE }} />
      </form>,
    )
    expect(submitted()).toEqual([['color', BLUE]])
  })
})
