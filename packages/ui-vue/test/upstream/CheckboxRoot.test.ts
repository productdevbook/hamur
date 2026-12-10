import { describe, expect, it, vi } from 'vitest'
import { Fragment, h } from 'vue'
import { Checkbox } from '../../src/checkbox'
import { Field } from '../../src/field'
import { Form } from '../../src/form'
import { isJSDOM, render, screen } from './helpers'

/**
 * Translations of upstream's `CheckboxRoot.test.tsx` tests the neutral layer cannot run. They are
 * Chromium only (the real Enter key submits the form), and read the submitter from the native
 * `SubmitEvent`, where React hands over a synthetic event with a `nativeEvent`.
 */
describe('<Checkbox.Root />', () => {
  describe('Form', () => {
    it.skipIf(isJSDOM)('submits the form when Enter is pressed while focused', async () => {
      const submitSpy = vi.fn((event: SubmitEvent) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget as HTMLFormElement)
        return { value: formData.get('test-checkbox'), submitter: event.submitter }
      })
      const submitClickSpy = vi.fn()

      const { user } = await render(() =>
        h(Form, { onSubmit: submitSpy }, () => [
          h(Field.Root, { name: 'test-checkbox' }, () => h(Checkbox.Root)),
          h('button', { id: 'submit-button', type: 'submit', onClick: submitClickSpy }, 'Submit'),
        ]),
      )

      const checkbox = screen.getByRole('checkbox')

      await user.keyboard('[Tab]')
      expect(checkbox).toHaveFocus()

      await user.keyboard('[Enter]')

      expect(submitSpy.mock.calls.length).toBe(1)
      expect(submitSpy.mock.results.at(-1)?.value.value).toBe(null)
      expect(submitSpy.mock.results.at(-1)?.value.submitter).toBe(
        screen.getByRole('button', { name: 'Submit' }),
      )
      expect(submitClickSpy.mock.calls.length).toBe(1)
      expect(checkbox).toHaveAttribute('aria-checked', 'false')
    })

    it.skipIf(isJSDOM)(
      'does not submit the form with Enter when an ancestor prevents default',
      async () => {
        const submitSpy = vi.fn((event: SubmitEvent) => {
          event.preventDefault()
        })
        const keyDownSpy = vi.fn((event: KeyboardEvent) => {
          const defaultPrevented = event.defaultPrevented
          event.preventDefault()
          return defaultPrevented
        })

        const { user } = await render(() =>
          h(Form, { onSubmit: submitSpy, onKeydown: keyDownSpy }, () => [
            h(Field.Root, { name: 'test-checkbox' }, () => h(Checkbox.Root)),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        const checkbox = screen.getByRole('checkbox')

        await user.keyboard('[Tab]')
        expect(checkbox).toHaveFocus()

        await user.keyboard('[Enter]')

        expect(keyDownSpy.mock.results.at(-1)?.value).toBe(false)
        expect(submitSpy.mock.calls.length).toBe(0)
        expect(checkbox).toHaveAttribute('aria-checked', 'false')
      },
    )

    it.skipIf(isJSDOM)('submits the form with Enter when readOnly', async () => {
      const submitSpy = vi.fn((event: SubmitEvent) => {
        event.preventDefault()
        return event.submitter
      })

      const { user } = await render(() =>
        h(Form, { onSubmit: submitSpy }, () => [
          h(Field.Root, { name: 'test-checkbox' }, () => h(Checkbox.Root, { readOnly: true })),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      const checkbox = screen.getByRole('checkbox')

      await user.keyboard('[Tab]')
      expect(checkbox).toHaveFocus()

      await user.keyboard('[Enter]')

      expect(submitSpy.mock.calls.length).toBe(1)
      expect(submitSpy.mock.results.at(-1)?.value).toBe(
        screen.getByRole('button', { name: 'Submit' }),
      )
      expect(checkbox).toHaveAttribute('aria-checked', 'false')
    })

    it.skipIf(isJSDOM)(
      'submits the form once with Enter when rendered as a native button',
      async () => {
        const submitSpy = vi.fn((event: SubmitEvent) => {
          event.preventDefault()
          return event.submitter
        })
        const submitClickSpy = vi.fn()

        const { user } = await render(() =>
          h(Form, { onSubmit: submitSpy }, () => [
            h(Field.Root, { name: 'test-checkbox' }, () =>
              h(Checkbox.Root, { render: h('button'), nativeButton: true }),
            ),
            h('button', { type: 'submit', onClick: submitClickSpy }, 'Submit'),
          ]),
        )

        const checkbox = screen.getByRole('checkbox')

        await user.keyboard('[Tab]')
        expect(checkbox).toHaveFocus()

        await user.keyboard('[Enter]')

        expect(submitSpy.mock.calls.length).toBe(1)
        expect(submitSpy.mock.results.at(-1)?.value).toBe(
          screen.getByRole('button', { name: 'Submit' }),
        )
        expect(submitClickSpy.mock.calls.length).toBe(1)
        expect(checkbox).toHaveAttribute('aria-checked', 'false')
      },
    )

    it.skipIf(isJSDOM)(
      'submits to an external form with Enter when `form` is provided',
      async () => {
        const submitSpy = vi.fn((event: SubmitEvent) => {
          event.preventDefault()
          return event.submitter
        })

        const { user } = await render(() =>
          h(Fragment, [
            h(Checkbox.Root, { name: 'test-checkbox', form: 'external-form' }),
            h('form', { id: 'external-form', onSubmit: submitSpy }, [
              h('button', { type: 'submit' }, 'Submit'),
            ]),
          ]),
        )

        const checkbox = screen.getByRole('checkbox')

        await user.keyboard('[Tab]')
        expect(checkbox).toHaveFocus()

        await user.keyboard('[Enter]')

        expect(submitSpy.mock.calls.length).toBe(1)
        expect(submitSpy.mock.results.at(-1)?.value).toBe(screen.getByRole('button'))
        expect(checkbox).toHaveAttribute('aria-checked', 'false')
      },
    )
  })
})
