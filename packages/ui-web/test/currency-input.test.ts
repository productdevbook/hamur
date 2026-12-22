import { afterEach, describe, expect, it } from 'vitest'
import { changesOnReset, clickReset } from './reset-events'
import { userEvent } from 'vitest/browser'
import '../src/currency-input/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A CurrencyInput in dollars named `price` in a form, its `value` set before it upgrades. */
function mount({ value, around = '$' }: { value?: string; around?: string } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    '<label for="price">Price</label><hamur-currency-input name="price" currency="USD" locale="en-US" required>' +
      '<hamur-currency-input-control><input id="price"></hamur-currency-input-control></hamur-currency-input>',
  )}</form>`
  if (value !== undefined) root(template.content).value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const input = (container: ParentNode) => container.querySelector<HTMLInputElement>('#price')!
const root = (container: ParentNode) =>
  container.querySelector('hamur-currency-input') as HTMLElement & { value: string | null }
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('CurrencyInput form association', () => {
  it('has no hidden input and submits the decimal value under the name', async () => {
    const container = mount({ value: '1234.5' })
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelectorAll('input')).toHaveLength(1)
    expect(input(container).value).toBe('$1,234.50')
    expect(submitted(form)).toEqual([['price', '1234.5']])
    await userEvent.click(input(container))
    await userEvent.keyboard('{Control>}a{/Control}99')
    await tick()
    expect(submitted(form)).toEqual([['price', '99']])
  })

  it('is invalid while required and empty, valid once filled', async () => {
    const container = mount()
    await tick()
    const form = container.querySelector('form')!
    expect(form.checkValidity()).toBe(false)
    expect(submitted(form)).toEqual([['price', '']])
    root(container).value = '12'
    await tick()
    expect(form.checkValidity()).toBe(true)
    expect(input(container).value).toBe('$12.00')
  })

  it('goes back to its default on reset', async () => {
    const container = mount({ value: '5' })
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(input(container))
    await userEvent.keyboard('{Control>}a{/Control}7')
    await tick()
    expect(submitted(form)).toEqual([['price', '7']])
    form.reset()
    await tick()
    await tick()
    expect(submitted(form)).toEqual([['price', '5']])
    expect(input(container).value).toBe('$5.00')
  })

  it('emits valuechange when the reset button restores the default', async () => {
    const container = mount({ value: '5' })
    await tick()
    const form = container.querySelector('form')!
    await userEvent.click(input(container))
    await userEvent.keyboard('{Control>}a{/Control}7')
    await tick()
    expect(submitted(form)).toEqual([['price', '7']])
    const changes = changesOnReset(form, 'currency-input')
    await clickReset(form)
    await tick()
    await tick()
    expect(changes).toEqual(['5'])
    expect(submitted(form)).toEqual([['price', '5']])
    expect(input(container).value).toBe('$5.00')
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount({ value: '5', around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    expect(submitted(form)).toEqual([])
    expect(input(container).matches(':disabled')).toBe(true)
    container.querySelector('fieldset')!.disabled = false
    await tick()
    expect(input(container).matches(':disabled')).toBe(false)
    expect(submitted(form)).toEqual([['price', '5']])
  })

  it('focuses its Input from a label pointing at it', async () => {
    const container = mount()
    await tick()
    await userEvent.click(container.querySelector('label')!)
    expect(document.activeElement).toBe(input(container))
  })
})
