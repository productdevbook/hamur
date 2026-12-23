import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInstance } from '../../src/primitive'
import { formPrimitive, renameFormErrors } from '../../src/form'
import type { FormApi } from '../../src/form'

const setup = (errors: Record<string, string>) => {
  const element = {} as HTMLFormElement
  const instance = createInstance(formPrimitive, { host: { env: 'browser' }, options: { errors } })
  const api = instance.api as FormApi
  const detach = api.attachForm(element)
  const read = () => api.context(instance.state, instance.options).errors
  return { element, instance, api, detach, read }
}
const toB = (name: string) => (name === 'a' ? 'b' : name)

describe('renameFormErrors', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('moves the errors of the Form that is attached to the element', () => {
    const { element, read } = setup({ a: 'A' })
    renameFormErrors(element, toB)
    expect(read()).toEqual({ b: 'A' })
  })

  it('leaves the next `errors` as they are given', () => {
    const { element, instance, read } = setup({ a: 'A' })
    renameFormErrors(element, toB)
    instance.update({ errors: { a: 'again' } })
    expect(read()).toEqual({ a: 'again' })
  })

  it('does nothing for no form, and for one that was detached', () => {
    const { element, detach, read } = setup({ a: 'A' })
    renameFormErrors(null, toB)
    detach()
    renameFormErrors(element, toB)
    expect(read()).toEqual({ a: 'A' })
  })

  it('does not focus an invalid field after a submit, as new errors do', () => {
    vi.stubGlobal('HTMLInputElement', class {})
    const focused: string[] = []
    const { element, instance, api, read } = setup({ a: 'A' })
    const control = { focus: () => focused.push('focus'), compareDocumentPosition: () => 0 }
    const field = {
      name: 'a',
      validityData: { state: { valid: true } },
      controlRef: { current: control },
      validate() {},
      getValue: () => '',
    }
    api.commit()
    api.context(instance.state, instance.options).formRef.current.fields.set('a', field as never)
    api.submit(new Event('submit', { cancelable: true }))
    field.validityData.state.valid = false
    renameFormErrors(element, toB)
    expect(read()).toEqual({ b: 'A' })
    api.commit()
    expect(focused).toEqual([])
    instance.update({ errors: { a: 'new' } })
    api.commit()
    expect(focused).toEqual(['focus'])
  })
})
