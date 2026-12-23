import { describe, expect, it } from 'vitest'
import { createFieldBoundary } from '../src/field-boundary'

describe('createFieldBoundary', () => {
  it('has no label, no name and no state of a field', () => {
    const { field, labelable, form, fieldsetDisabled } = createFieldBoundary()
    expect(field.name).toBeUndefined()
    expect(field.disabled).toBeUndefined()
    expect(field.state.valid).toBeNull()
    expect(fieldsetDisabled).toBeUndefined()
    expect(labelable.labelId).toBeUndefined()
    expect(labelable.getDescriptionProps({ id: 'a' })).toEqual({ id: 'a' })
    field.registerFieldControl(Symbol('control'), undefined)
    expect(form.formRef.current.fields.size).toBe(0)
  })

  it('names, describes and marks its controls with what it is given, read at each use', () => {
    const given = { labelId: 'label', descriptionIds: ['hint'], invalid: false, disabled: false }
    const { field, labelable } = createFieldBoundary(given)
    expect(labelable.labelId).toBe('label')
    expect(labelable.getDescriptionProps({ 'aria-describedby': 'own' })).toEqual({
      'aria-describedby': 'own hint',
    })
    expect(field.state.valid).toBeNull()
    Object.assign(given, { invalid: true, disabled: true, descriptionIds: ['hint', 'error'] })
    expect(field.invalid).toBe(true)
    expect(field.state).toMatchObject({ valid: false, disabled: true })
    expect(field.validation.getValidationProps(false, {})).toEqual({ 'aria-invalid': true })
    expect(labelable.getDescriptionProps({})).toEqual({ 'aria-describedby': 'hint error' })
  })

  it('shares nothing between two components', () => {
    const first = createFieldBoundary()
    const second = createFieldBoundary()
    expect(first.field.validation.inputRef).not.toBe(second.field.validation.inputRef)
    expect(first.form.formRef.current.fields).not.toBe(second.form.formRef.current.fields)
  })
})
