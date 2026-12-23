import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/field/index'
import '../src/payment-card/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount({ root = '', number = '', cvc = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML =
    `<form><hamur-payment-card ${root}>` +
    `<hamur-payment-card-number name="number" ${number}><input id="number" aria-label="Card number"></hamur-payment-card-number>` +
    `<hamur-payment-card-brand></hamur-payment-card-brand>` +
    `<hamur-payment-card-expiry name="expiry"><input id="expiry" aria-label="Expiry date"></hamur-payment-card-expiry>` +
    `<hamur-payment-card-cvc name="cvc" ${cvc}><input id="cvc" aria-label="Security code"></hamur-payment-card-cvc>` +
    `</hamur-payment-card></form>`
  document.body.append(container)
  await tick()
  await tick()
  return container
}

const input = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)!
const brand = () => document.querySelector('hamur-payment-card-brand')!
const form = () => document.querySelector('form')!
const submitted = () => [...new FormData(form()).entries()]

async function type(id: string, text: string) {
  await userEvent.click(input(id))
  await userEvent.keyboard(text)
  await tick()
}

describe('PaymentCard elements', () => {
  it('groups by the brand, names it and submits the digits of each input', async () => {
    await mount()
    expect(brand().textContent).toBe('')
    expect(input('expiry').getAttribute('placeholder')).toBe('MM/YY')

    await type('number', '378282246310005')
    await type('expiry', '1299')
    await type('cvc', '1234')

    expect(input('number').value).toBe('3782 822463 10005')
    expect(input('expiry').value).toBe('12/99')
    expect(brand().textContent).toBe('American Express')
    expect(document.querySelector('hamur-payment-card')!.getAttribute('data-brand')).toBe(
      'american-express',
    )
    expect(submitted()).toEqual([
      ['number', '378282246310005'],
      ['expiry', '1299'],
      ['cvc', '1234'],
    ])
    expect(document.querySelectorAll('input')).toHaveLength(3)
    expect(input('number').hasAttribute('name')).toBe(false)
    expect(input('number').hasAttribute('maxlength')).toBe(false)
  })

  it('is invalid for a wrong check digit and valid for a right one', async () => {
    await mount()
    const element = () => document.querySelector('hamur-payment-card-number') as HTMLElement
    await type('number', '4111111111111112')
    expect(element().matches(':invalid')).toBe(true)
    await userEvent.keyboard('{Backspace}1')
    await tick()
    expect(element().matches(':invalid')).toBe(false)
  })

  it('writes the default grouped and goes back to it on reset', async () => {
    await mount({ number: 'value="4111111111111111"' })
    expect(input('number').value).toBe('4111 1111 1111 1111')
    expect(brand().textContent).toBe('Visa')
    await type('number', '{End}{Backspace}')
    expect(input('number').value).toBe('4111 1111 1111 111')
    form().reset()
    await tick()
    await tick()
    expect(input('number').value).toBe('4111 1111 1111 1111')
  })

  it('moves to the next input with auto-advance', async () => {
    await mount({ root: 'auto-advance' })
    await type('number', '5555555555554444')
    expect(document.activeElement).toBe(input('expiry'))
  })

  it('hides the security code with type password', async () => {
    await mount({ cvc: 'type="password"' })
    expect(input('cvc').type).toBe('password')
  })
})
