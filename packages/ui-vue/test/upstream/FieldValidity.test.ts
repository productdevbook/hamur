import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Field } from '../../src/field'
import { Form } from '../../src/form'
import { act, fireEvent, isJSDOM, render, screen } from './helpers'

/** Vue has no `change` listener on the control: a user edit is an `input` event. */
async function change(element: Element, value: string) {
  ;(element as HTMLInputElement).value = value
  await fireEvent(element, new Event('input', { bubbles: true, cancelable: true }))
}

describe('<Field.Validity />', () => {
  it.each([{ validationMode: 'onBlur' as const }, { validationMode: 'onSubmit' as const }])(
    'surfaces valueMissing immediately after a stale custom error in $validationMode mode',
    async ({ validationMode }) => {
      const handleValidity = vi.fn()
      const validate = vi.fn(() => 'custom error')

      await render(() =>
        h(Form, null, () => [
          h(Field.Root, { validationMode, validate }, () => [
            h(Field.Control, { required: true }),
            h(Field.Error, { match: 'valueMissing' }, () => 'Required'),
            h(Field.Validity, null, handleValidity),
          ]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const input = screen.getByRole('textbox') as HTMLInputElement
      const establishInvalidState = async () => {
        if (validationMode === 'onBlur') {
          await fireEvent.blur(input)
        } else {
          await fireEvent.click(screen.getByText('submit'))
        }
      }

      await fireEvent.focus(input)
      await change(input, 'invalid')
      await establishInvalidState()

      expect(handleValidity.mock.lastCall?.[0].value).toBe('invalid')
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true)
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false)
      expect(validate).toHaveBeenCalledTimes(1)

      await fireEvent.focus(input)
      await change(input, '')

      expect(handleValidity.mock.lastCall?.[0].value).toBe('')
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(
        validationMode === 'onSubmit',
      )
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(true)
      expect(screen.getByText('Required')).toBeVisible()
      expect(validate).toHaveBeenCalledTimes(validationMode === 'onBlur' ? 1 : 2)

      if (validationMode === 'onBlur') {
        await fireEvent.blur(input)
      } else {
        await fireEvent.click(screen.getByText('submit'))
      }

      expect(handleValidity.mock.lastCall?.[0].value).toBe('')
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(
        validationMode === 'onSubmit',
      )
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(true)
      expect(screen.getByText('Required')).toBeVisible()
    },
  )

  it.skipIf(isJSDOM)('defers badInput during required change revalidation', async () => {
    // Real browser input is needed: typing `e` into a number input only sets `badInput` when the
    // browser handles the keystroke, which @testing-library/user-event does not emulate.
    const { userEvent: user } = await import('vitest/browser')
    const handleValidity = vi.fn()

    await render(() =>
      h(Field.Root, { validationMode: 'onBlur', validate: () => 'custom error' }, () => [
        h(Field.Control, { type: 'number', required: true }),
        h(Field.Error, { match: 'valueMissing' }, () => 'Required'),
        h(Field.Error, { match: 'badInput' }, () => 'Invalid number'),
        h(Field.Validity, null, handleValidity),
      ]),
    )

    const input = screen.getByRole('spinbutton') as HTMLInputElement

    await act(() => user.type(input, '1[Tab]'))

    expect(handleValidity.mock.lastCall?.[0].value).toBe('1')
    expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true)

    await act(() => user.type(input, '{Control>}a{/Control}e'))

    expect(input.validity.valueMissing).toBe(true)
    expect(input.validity.badInput).toBe(true)
    expect(handleValidity.mock.lastCall?.[0].value).toBe('1')
    expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false)
    expect(handleValidity.mock.lastCall?.[0].validity.badInput).toBe(false)
    expect(screen.queryByText('Required')).toBe(null)
    expect(screen.queryByText('Invalid number')).toBe(null)
  })

  describe('validationMode=onSubmit', () => {
    it('should pass validity data', async () => {
      const handleValidity = vi.fn()

      await render(() =>
        h(Form, null, () => [
          h(Field.Root, null, () => [
            h(Field.Control, { required: true }),
            h(Field.Validity, null, handleValidity),
          ]),
          h('button', { type: 'submit' }, 'submit'),
        ]),
      )

      const input = screen.getByRole('textbox') as HTMLInputElement

      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(null)

      await fireEvent.click(screen.getByText('submit'))

      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(false)
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(true)
      expect(handleValidity.mock.lastCall?.[0]).toHaveProperty('transitionStatus')

      await fireEvent.focus(input)
      await change(input, 'test')

      expect(handleValidity.mock.lastCall?.[0].value).toBe('test')
      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(true)
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false)
    })
  })

  describe('validationMode=onBlur', () => {
    it('should pass validity data', async () => {
      const handleValidity = vi.fn()

      await render(() =>
        h(Field.Root, { validationMode: 'onBlur' }, () => [
          h(Field.Control, { required: true }),
          h(Field.Validity, null, handleValidity),
        ]),
      )

      const input = screen.getByRole('textbox') as HTMLInputElement

      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(null)

      await fireEvent.focus(input)
      await change(input, 'test')
      await fireEvent.blur(input)

      expect(handleValidity.mock.lastCall?.[0].value).toBe('test')
      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(true)
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false)
    })

    it('should correctly pass errors when validate function returns a string', async () => {
      const handleValidity = vi.fn()

      await render(() =>
        h(Field.Root, { validationMode: 'onBlur', validate: () => 'error' }, () => [
          h(Field.Control),
          h(Field.Validity, null, handleValidity),
        ]),
      )

      const input = screen.getByRole('textbox') as HTMLInputElement

      await fireEvent.focus(input)
      await fireEvent.blur(input)

      expect(handleValidity.mock.lastCall?.[0].error).toBe('error')
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['error'])
    })

    it('should correctly pass errors when validate function returns an array of strings', async () => {
      const handleValidity = vi.fn()

      await render(() =>
        h(Field.Root, { validationMode: 'onBlur', validate: () => ['1', '2'] }, () => [
          h(Field.Control),
          h(Field.Validity, null, handleValidity),
        ]),
      )

      const input = screen.getByRole('textbox') as HTMLInputElement

      await fireEvent.focus(input)
      await fireEvent.blur(input)

      expect(handleValidity.mock.lastCall?.[0].error).toBe('1')
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['1', '2'])
    })
  })
})
