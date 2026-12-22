import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '@base-ui/react/color-picker'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'
import { BLUE, Inline, Parts, areaX, focus, root, submitted, textInput } from './fixtures'

/**
 * ColorPicker with forms, Field and Form: one hidden input on the Root submits the string in the
 * format, `""` for null and nothing when disabled; the inner inputs carry no name. The spec is
 * section 5.6 of `color-picker-research.md` and `docs/design/log/color-picker.md`.
 */

describe('<ColorPicker /> in forms', () => {
  const { render } = createRenderer()

  describe('submission', () => {
    it('submits the string in the format under the name, once', async () => {
      await render(
        <form data-testid="form">
          <Inline
            parts={['area', 'hue', 'alpha', 'input', 'red', 'swatches']}
            rootProps={{ name: 'color', defaultValue: BLUE }}
          />
        </form>,
      )
      expect(submitted()).toEqual([['color', BLUE]])
    })

    it('submits the string in a non-default format', async () => {
      await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE, format: 'rgb' }} />
        </form>,
      )
      expect(submitted()).toHaveLength(1)
      expect(submitted()[0][1]).toMatch(/^rgb\(102,? 153,? 204\)$/)
    })

    it('submits an empty string for null', async () => {
      await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color' }} />
        </form>,
      )
      expect(submitted()).toEqual([['color', '']])
    })

    it('submits the new value after a change', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE }} />
        </form>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(submitted()).toEqual([['color', '#6498cc']])
    })

    it('submits with the form named by form, from outside it', async () => {
      await render(
        <div>
          <form id="theme" data-testid="form" />
          <Inline rootProps={{ name: 'color', form: 'theme', defaultValue: BLUE }} />
        </div>,
      )
      expect(submitted()).toEqual([['color', BLUE]])
    })

    it('submits nothing without a name', async () => {
      await render(
        <form data-testid="form">
          <Inline rootProps={{ defaultValue: BLUE }} />
        </form>,
      )
      expect(submitted()).toEqual([])
    })

    it('restores defaultValue on the form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE }} />
          <button type="reset">reset</button>
        </form>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(submitted()).toEqual([['color', '#6498cc']])
      await user.click(screen.getByText('reset'))
      expect(submitted()).toEqual([['color', BLUE]])
      expect(areaX()).toHaveAttribute('aria-valuenow', '50')
      expect(textInput().value).toBe(BLUE)
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Inline rootProps={{ name: 'color', defaultValue: BLUE, onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(submitted()).toEqual([['color', '#6498cc']])
      expect(await cancelledReset(() => user.click(screen.getByText('reset')))).toBe(1)
      expect(submitted()).toEqual([['color', '#6498cc']])
      expect(textInput().value).toBe('#6498cc')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('exposes the hidden input through inputRef', async () => {
      const inputRef = React.createRef<HTMLInputElement>()
      await render(<Inline rootProps={{ name: 'color', defaultValue: BLUE, inputRef }} />)
      expect(inputRef.current).toBeInstanceOf(HTMLInputElement)
      expect(inputRef.current!.value).toBe(BLUE)
      expect(inputRef.current!.name).toBe('color')
    })
  })

  describe('Field', () => {
    it('is labelled by Field.Label, described by Field.Description and takes the Field name', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="background">
            <Field.Label data-testid="label">Background</Field.Label>
            <Inline rootProps={{ 'aria-label': undefined, name: 'ignored', defaultValue: BLUE }} />
            <Field.Description data-testid="description">Any color</Field.Description>
          </Field.Root>
        </form>,
      )
      expect(root().getAttribute('aria-labelledby')).toContain(screen.getByTestId('label').id)
      expect(root().getAttribute('aria-describedby')).toContain(
        screen.getByTestId('description').id,
      )
      expect(submitted()).toEqual([['background', BLUE]])
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="background" disabled>
            <Inline rootProps={{ defaultValue: BLUE }} />
          </Field.Root>
        </form>,
      )
      expect(root()).toHaveAttribute('data-disabled')
      expect(areaX()).toBeDisabled()
      expect(submitted()).toEqual([])
    })

    it('marks the Field dirty and filled after a change, touched once focus leaves the picker', async () => {
      const { user } = await render(
        <div>
          <Field.Root name="background" data-testid="field">
            <Inline parts={['area', 'input']} />
          </Field.Root>
          <button type="button">after</button>
        </div>,
      )
      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-touched')

      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')

      await user.tab()
      expect(textInput()).toHaveFocus()
      expect(field).not.toHaveAttribute('data-touched')
      await user.click(screen.getByText('after'))
      expect(field).toHaveAttribute('data-touched')
    })

    it('is not dirty again once the value is back at the initial string', async () => {
      const { user } = await render(
        <Field.Root name="background" data-testid="field">
          <Inline rootProps={{ defaultValue: BLUE }} />
        </Field.Root>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
      await user.keyboard('{ArrowLeft}')
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-dirty')
    })

    it('passes the string to validate', async () => {
      const validate = vi.fn((value: unknown) => (value === '#6498cc' ? 'Too pale' : null))
      const { user } = await render(
        <Form>
          <Field.Root name="background" validate={validate} data-testid="field">
            <Inline rootProps={{ defaultValue: BLUE }} />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await focus(areaX())
      await user.keyboard('{ArrowRight}')
      await user.click(screen.getByText('submit'))
      expect(validate.mock.calls.at(-1)?.[0]).toBe('#6498cc')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Too pale')
    })
  })

  describe('Form', () => {
    it('blocks a required submit for null, focuses the Area x input, then submits once set', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="background" data-testid="field">
            <Inline around rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Pick a color
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).not.toBe(null)
      expect(areaX()).toHaveFocus()

      await user.keyboard('{End}')
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ background: '#000000' })
    })

    it('focuses the Trigger of an invalid popup picker on submit', async () => {
      const { user } = await render(
        <Form>
          <Field.Root name="background">
            <ColorPicker.Root aria-label="Background" required>
              <ColorPicker.Trigger data-testid="trigger" />
              <ColorPicker.Portal>
                <ColorPicker.Positioner>
                  <ColorPicker.Popup>
                    <Parts />
                  </ColorPicker.Popup>
                </ColorPicker.Positioner>
              </ColorPicker.Portal>
            </ColorPicker.Root>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('trigger')).toHaveFocus()
    })

    it('focuses the Input of an invalid picker without Area or Trigger', async () => {
      const { user } = await render(
        <Form>
          <Field.Root name="background">
            <Inline parts={['hue', 'input']} rootProps={{ required: true }} />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await user.click(screen.getByText('submit'))
      expect(textInput()).toHaveFocus()
    })

    it('shows the Form errors by name', async () => {
      await render(
        <Form errors={{ background: 'Not on brand' }}>
          <Field.Root name="background" data-testid="field">
            <Inline rootProps={{ defaultValue: BLUE }} />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )
      expect(screen.getByTestId('error').textContent).toBe('Not on brand')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
    })
  })
})
