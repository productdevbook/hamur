import { afterEach, describe, expect, it } from 'vitest'
import { changesOnReset, clickReset } from './reset-events'
import { userEvent } from 'vitest/browser'
import '../src/field/index'
import '../src/masked-input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A MaskedInput for a phone number named `phone` in a form, its `value` attribute the default. */
function mount({ value, around = '$' }: { value?: string; around?: string } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<label for="phone">Phone</label><hamur-masked-input name="phone" mask="(999) 999-9999" required${
      value === undefined ? '' : ` value="${value}"`
    }><hamur-masked-input-control><input id="phone"></hamur-masked-input-control></hamur-masked-input>`,
  )}</form>`
  document.body.append(container)
  return container
}

const input = (container: ParentNode) => container.querySelector<HTMLInputElement>('#phone')!
const root = (container: ParentNode) =>
  container.querySelector('hamur-masked-input') as HTMLElement & { value: string }
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('MaskedInput form association', () => {
  it('has no hidden input and submits the raw value under the name', async () => {
    const container = mount({ value: '555' })
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelectorAll('input')).toHaveLength(1)
    expect(input(container).value).toBe('(555')
    expect(submitted(form)).toEqual([['phone', '555']])
    await userEvent.click(input(container))
    await userEvent.keyboard('{End}1234567')
    await tick()
    expect(input(container).value).toBe('(555) 123-4567')
    expect(submitted(form)).toEqual([['phone', '5551234567']])
  })

  it('keeps what the browser filled in before the elements upgraded', async () => {
    const template = document.createElement('template')
    template.innerHTML =
      '<form><hamur-masked-input name="phone" mask="(999) 999-9999" value="555"><hamur-masked-input-control><input id="phone" value="(555"></hamur-masked-input-control></hamur-masked-input></form>'
    input(template.content).value = '6172535702'
    document.body.append(template.content)
    await tick()
    expect(input(document).value).toBe('(617) 253-5702')
    expect(submitted(document.querySelector('form')!)).toEqual([['phone', '6172535702']])
  })

  it('is invalid while required and empty, valid once filled', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    expect(form.checkValidity()).toBe(false)
    expect(submitted(form)).toEqual([['phone', '']])
    root(container).value = '5551234567'
    await tick()
    expect(form.checkValidity()).toBe(true)
    expect(input(container).value).toBe('(555) 123-4567')
  })

  it('goes back to its default on reset', async () => {
    const container = mount({ value: '555' })
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(input(container))
    await userEvent.keyboard('{End}9')
    await tick()
    expect(submitted(form)).toEqual([['phone', '5559']])
    form.reset()
    await tick()
    await tick()
    expect(submitted(form)).toEqual([['phone', '555']])
    expect(input(container).value).toBe('(555')
  })

  it('emits valuechange when the reset button restores the default', async () => {
    const container = mount({ value: '555' })
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(input(container))
    await userEvent.keyboard('{End}9')
    await tick()
    expect(submitted(form)).toEqual([['phone', '5559']])
    const changes = changesOnReset(form, 'masked-input')
    await clickReset(form)
    await tick()
    await tick()
    expect(changes).toEqual(['555'])
    expect(submitted(form)).toEqual([['phone', '555']])
    expect(input(container).value).toBe('(555')
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount({ value: '555', around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    expect(submitted(form)).toEqual([])
    expect(input(container).matches(':disabled')).toBe(true)
    container.querySelector('fieldset')!.disabled = false
    await tick()
    expect(input(container).matches(':disabled')).toBe(false)
    expect(submitted(form)).toEqual([['phone', '555']])
  })

  it('focuses its Input from a label pointing at it', async () => {
    const container = mount()
    await tick()
    await userEvent.click(container.querySelector('label')!)
    expect(document.activeElement).toBe(input(container))
  })
})
