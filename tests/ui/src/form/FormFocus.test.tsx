import { expect, it, onTestFinished } from 'vitest'
import { DEFAULT_VALIDITY_STATE } from '../../../../packages/ui-core/src/field'
import { focusFirstInvalid } from '../../../../packages/ui-core/src/form'

it('selects invalid input text in a form in another frame', () => {
  const frame = document.body.appendChild(document.createElement('iframe'))
  onTestFinished(() => frame.remove())
  const doc = frame.contentDocument!
  const input = doc.body.appendChild(doc.createElement('input'))
  input.value = 'bad'
  input.setSelectionRange(1, 1)
  const field = {
    name: 'email',
    controlRef: { current: input },
    getValue: () => input.value,
    validate() {},
    validityData: {
      state: { ...DEFAULT_VALIDITY_STATE, valid: false },
      value: input.value,
      initialValue: '',
      error: 'Invalid email',
      errors: ['Invalid email'],
    },
  }
  expect(focusFirstInvalid({ fields: new Map([['email', field]]) })).toBe(true)
  expect(doc.activeElement).toBe(input)
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 3])
})
