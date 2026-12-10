import { describe, expect, it, vi } from 'vitest'
import { Teleport, h } from 'vue'
import { Field } from '../../src/field'
import { Form } from '../../src/form'
import { Radio } from '../../src/radio'
import { RadioGroup } from '../../src/radio-group'
import { fireEvent, isJSDOM, render, screen } from './helpers'

/**
 * Translations of upstream's `RadioGroup.test.tsx` tests that portal with `ReactDOM.createPortal`
 * (here `Teleport`).
 */
describe('<RadioGroup />', () => {
  describe('Form', () => {
    // Chromium only: the form's `FormData` follows real DOM form association.
    it.skipIf(isJSDOM)(
      'includes a context-portaled radio without native form association in onFormSubmit',
      async () => {
        const handleSubmit = vi.fn()
        const portalContainer = document.createElement('div')
        document.body.append(portalContainer)

        await render(() =>
          h(Form, { onFormSubmit: handleSubmit, 'data-testid': 'form' }, () => [
            h(Field.Root, { name: 'choice' }, () =>
              h(RadioGroup, { defaultValue: 'a' }, () =>
                h(Teleport, { to: portalContainer }, [h(Radio.Root, { value: 'a' })]),
              ),
            ),
            h('button', { type: 'submit' }, 'Submit'),
          ]),
        )

        const form = screen.getByTestId('form') as HTMLFormElement
        // Native submission omits the portaled radio since it has no DOM form association.
        expect(new FormData(form).getAll('choice')).toEqual([])

        await fireEvent.click(screen.getByText('Submit'))

        // Field registration is context-driven, so the portaled radio still projects its value
        // into `onFormSubmit`, like other field controls.
        expect(handleSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
        portalContainer.remove()
      },
    )

    it('includes a group fully portaled outside the form element in onFormSubmit', async () => {
      const handleSubmit = vi.fn()
      const portalContainer = document.createElement('div')
      document.body.append(portalContainer)

      await render(() =>
        h(Form, { onFormSubmit: handleSubmit }, () => [
          h(Teleport, { to: portalContainer }, [
            h(Field.Root, { name: 'choice' }, () =>
              h(RadioGroup, { defaultValue: 'a' }, () => [
                h(Radio.Root, { value: 'a' }),
                h(Radio.Root, { value: 'b' }),
              ]),
            ),
          ]),
          h('button', { type: 'submit' }, 'Submit'),
        ]),
      )

      await fireEvent.click(screen.getByText('Submit'))

      expect(handleSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
      portalContainer.remove()
    })
  })
})
