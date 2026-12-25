import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/form'
import '../src/field'
import { switchPrimitive, switchTags } from '@hamur/ui-core/switch'
import { checkboxPrimitive, checkboxTags } from '@hamur/ui-dom/checkbox'
import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { defineParts } from '../src/internals/primitive'
import { defineControl } from '../src/internals/form'

const tick = () => new Promise((resolve) => setTimeout(resolve))

defineControl(switchPrimitive, switchTags, { prefix: 'f' })
defineControl(checkboxPrimitive, checkboxTags, { prefix: 'f' })
defineParts(buttonPrimitive, buttonTags, { prefix: 'f' })

type Control = HTMLElement & {
  checked: boolean
  disabled: boolean
  required: boolean
  readonly form: HTMLFormElement | null
  readonly validity: ValidityState
  checkValidity(): boolean
}

afterEach(() => {
  document.body.innerHTML = ''
})

function mount(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  return container
}

/** The entries the form submits. */
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe.each([
  { name: 'Switch', tag: 'f-switch', role: 'switch' },
  { name: 'Checkbox', tag: 'f-checkbox', role: 'checkbox' },
])('$name form association', ({ tag, role }) => {
  it('has no hidden input and submits its value while checked', async () => {
    const container = mount(`<form><${tag} name="agree" value="yes"></${tag}></form>`)
    await tick()
    const form = container.querySelector('form')!
    const control = container.querySelector(tag) as Control
    expect(container.querySelector('input')).toBe(null)
    expect(control.form).toBe(form)
    expect(submitted(form)).toEqual([])
    control.click()
    await tick()
    expect(control.getAttribute('aria-checked')).toBe('true')
    expect(submitted(form)).toEqual([['agree', 'yes']])
  })

  it('submits `on` with no value, and `unchecked-value` while unchecked', async () => {
    const container = mount(
      `<form><${tag} name="a"></${tag}><${tag} name="b" unchecked-value="off"></${tag}></form>`,
    )
    await tick()
    const form = container.querySelector('form')!
    expect(submitted(form)).toEqual([['b', 'off']])
    for (const control of container.querySelectorAll<Control>(tag)) control.click()
    await tick()
    expect(submitted(form)).toEqual([
      ['a', 'on'],
      ['b', 'on'],
    ])
  })

  it('goes back to its default attribute on reset', async () => {
    const container = mount(
      `<form><${tag} name="a" checked></${tag}><${tag} name="b"></${tag}></form>`,
    )
    await tick()
    const form = container.querySelector('form')!
    const [first, second] = container.querySelectorAll<Control>(tag)
    first.click()
    second.click()
    await tick()
    expect([first.checked, second.checked]).toEqual([false, true])
    form.reset()
    expect([first.checked, second.checked]).toEqual([true, false])
    await tick()
    expect(first.getAttribute('aria-checked')).toBe('true')
    expect(second.getAttribute('aria-checked')).toBe('false')
    expect(submitted(form)).toEqual([['a', 'on']])
  })

  it('is disabled by a disabled fieldset and enabled again', async () => {
    const container = mount(`<form><fieldset><${tag} name="a" checked></${tag}></fieldset></form>`)
    await tick()
    const fieldset = container.querySelector('fieldset')!
    const control = container.querySelector(tag) as Control
    const form = container.querySelector('form')!
    fieldset.disabled = true
    await tick()
    expect(control.hasAttribute('data-disabled')).toBe(true)
    expect(control.getAttribute('aria-disabled')).toBe('true')
    expect(control.hasAttribute('disabled')).toBe(false)
    expect(submitted(form)).toEqual([])
    control.click()
    await tick()
    expect(control.checked).toBe(true)
    fieldset.disabled = false
    await tick()
    expect(control.hasAttribute('data-disabled')).toBe(false)
    expect(submitted(form)).toEqual([['a', 'on']])
  })

  it('updates `validity.valueMissing` at once when `required` is toggled', async () => {
    const container = mount(`<form><${tag} name="a"></${tag}></form>`)
    await tick()
    const control = container.querySelector(tag) as Control
    expect(control.validity.valueMissing).toBe(false)
    control.required = true
    expect(control.validity.valueMissing).toBe(true)
    expect(control.checkValidity()).toBe(false)
    control.required = false
    expect(control.validity.valueMissing).toBe(false)
  })

  it('reflects `disabled` as a boolean attribute', async () => {
    const container = mount(`<${tag}></${tag}>`)
    await tick()
    const control = container.querySelector(tag) as Control
    control.disabled = true
    expect(control.getAttribute('disabled')).toBe('')
    await tick()
    expect(control.getAttribute('aria-disabled')).toBe('true')
    control.disabled = false
    expect(control.hasAttribute('disabled')).toBe(false)
  })

  it('is toggled by a `<label for>` and named by it', async () => {
    const container = mount(`<label for="c">Accept</label><${tag} id="c"></${tag}>`)
    await tick()
    const control = container.querySelector(tag) as Control
    expect(control.id).toBe('c')
    container.querySelector('label')!.click()
    await tick()
    expect(control.getAttribute('aria-checked')).toBe('true')
    expect(control.getAttribute('role')).toBe(role)
  })
})

describe('submit Button', () => {
  it('wraps a native button, so only the pressed one submits its value', async () => {
    const container = mount(
      '<form>' +
        '<f-button><button type="submit" name="action" value="save">Save</button></f-button>' +
        '<f-button><button type="submit" name="action" value="publish">Publish</button></f-button>' +
        '</form>',
    )
    await tick()
    const form = container.querySelector('form')!
    const entries: [string, FormDataEntryValue][][] = []
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      entries.push([...new FormData(form, event.submitter).entries()])
    })
    const [, publish] = container.querySelectorAll('button')
    publish.click()
    expect(entries).toEqual([[['action', 'publish']]])
  })
})

it('validates a named field, a form and a field through actionsRef', async () => {
  const box = mount(`<hamur-form><form>
    <hamur-field name="email"><hamur-input><input /></hamur-input></hamur-field>
    <hamur-field name="city"><hamur-input><input /></hamur-input></hamur-field>
  </form></hamur-form>`)
  await tick()
  type Ref = { current: { validate(name?: string): void } | null }
  const form: Ref = { current: null }
  const field: Ref = { current: null }
  const email = vi.fn()
  const city = vi.fn()
  Object.assign(box.querySelector('hamur-form')!, { actionsRef: form })
  Object.assign(box.querySelector('[name=email]')!, { actionsRef: field, validate: email })
  Object.assign(box.querySelector('[name=city]')!, { validate: city })
  await tick()
  expect(form.current!.validate('city')).toBeUndefined()
  expect(city).toHaveBeenCalledOnce()
  expect(email).not.toHaveBeenCalled()
  expect(form.current!.validate()).toBeUndefined()
  expect(city).toHaveBeenCalledTimes(2)
  expect(email).toHaveBeenCalledOnce()
  expect(field.current!.validate()).toBeUndefined()
  expect(email).toHaveBeenCalledTimes(2)
  box.remove()
  await tick()
  expect(field.current).toBeNull()
  expect(form.current).toBeNull()
})
