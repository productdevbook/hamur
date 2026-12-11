import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/password-input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A PasswordInput named `password` in a form, its `<input>` the author's with a default value. */
function mount({ around = '$' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    '<label for="password">Password</label><hamur-password-input>' +
      '<hamur-password-input-input><input id="password" name="password" value="secret"></hamur-password-input-input>' +
      '<hamur-password-input-toggle><button><hamur-password-input-indicator></hamur-password-input-indicator></button></hamur-password-input-toggle>' +
      '</hamur-password-input>',
  )}</form>`
  document.body.append(container)
  return container
}

const input = (container: ParentNode) => container.querySelector<HTMLInputElement>('#password')!
const toggle = (container: ParentNode) => container.querySelector('button')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('PasswordInput form', () => {
  it('submits its own input under its name, masked or shown, and the Toggle does not submit', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    let submits = 0
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      submits += 1
    })
    expect(container.querySelectorAll('input')).toHaveLength(1)
    expect(input(container).type).toBe('password')
    expect(submitted(form)).toEqual([['password', 'secret']])
    await userEvent.click(toggle(container))
    await tick()
    expect(input(container).type).toBe('text')
    expect(submits).toBe(0)
    expect(submitted(form)).toEqual([['password', 'secret']])
  })

  it('goes back to its default text and masks it again on reset', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(toggle(container))
    await userEvent.click(input(container))
    await userEvent.keyboard('{End}!')
    expect(submitted(form)).toEqual([['password', 'secret!']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['password', 'secret']])
    expect(input(container).type).toBe('password')
  })

  it('is disabled and not submitted inside a disabled fieldset', async () => {
    const container = mount({ around: '<fieldset disabled>$</fieldset>' })
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([])
    expect(input(container).matches(':disabled')).toBe(true)
  })

  it('focuses its input from a label pointing at it', async () => {
    const container = mount()
    await tick()
    await userEvent.click(container.querySelector('label')!)
    expect(document.activeElement).toBe(input(container))
  })
})

describe('PasswordInput selection', () => {
  it('keeps the selection of the input across a press on the Toggle', async () => {
    const container = mount()
    await tick()
    const field = input(container)
    field.focus()
    field.setSelectionRange(2, 5)
    await userEvent.click(toggle(container))
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(field.type).toBe('text')
    expect([field.selectionStart, field.selectionEnd]).toEqual([2, 5])
  })
})
