import { afterEach, describe, expect, it, vi } from 'vitest'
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
  it('reports the brand as an event and through the property', async () => {
    await mount()
    const card = document.querySelector('hamur-payment-card') as HTMLElement & {
      onBrandChange: unknown
    }
    const heard: unknown[] = []
    card.onBrandChange = (value: string | null) => heard.push(['property', value])
    card.addEventListener('brandchange', (event) =>
      heard.push(['event', (event as CustomEvent).detail.value]),
    )
    await type('number', '37')
    expect(heard).toEqual([
      ['property', 'american-express'],
      ['event', 'american-express'],
    ])
  })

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

  it('keeps what the browser filled in before the elements upgraded', async () => {
    const template = document.createElement('template')
    template.innerHTML =
      '<form><hamur-payment-card>' +
      '<hamur-payment-card-number name="number"><input id="number"></hamur-payment-card-number>' +
      '<hamur-payment-card-expiry name="expiry" value="0130"><input id="expiry" value="01/30"></hamur-payment-card-expiry>' +
      '<hamur-payment-card-cvc name="cvc" value="123"><input id="cvc" value="123"></hamur-payment-card-cvc>' +
      '</hamur-payment-card></form>'
    const filled = (id: string) => template.content.querySelector<HTMLInputElement>(`#${id}`)!
    filled('number').value = '4111111111111111'
    filled('expiry').value = '12/2099'
    document.body.append(template.content)
    await tick()
    await tick()
    expect(input('number').value).toBe('4111 1111 1111 1111')
    expect(input('expiry').value).toBe('12/99')
    expect(input('cvc').value).toBe('123')
    expect(submitted()).toEqual([
      ['number', '4111111111111111'],
      ['expiry', '1299'],
      ['cvc', '123'],
    ])
  })

  it('judges the expiry with the month of the submit, in the language of the labels', async () => {
    const root = () =>
      document.querySelector('hamur-payment-card') as HTMLElement & { labels: object }
    const expiry = () => document.querySelector<HTMLInputElement>('hamur-payment-card-expiry')!
    try {
      vi.setSystemTime(new Date(2026, 11, 22))
      await mount()
      const submits = vi.fn((event: Event) => event.preventDefault())
      form().addEventListener('submit', submits)
      await type('expiry', '1226')
      form().requestSubmit()
      expect(submits).toHaveBeenCalledTimes(1)
      vi.setSystemTime(new Date(2027, 0, 1))
      form().requestSubmit()
      expect(submits).toHaveBeenCalledTimes(1)
      expect(expiry().validationMessage).toBe('This card has expired.')
      root().labels = { expired: 'Abgelaufen.' }
      await tick()
      await tick()
      expect(expiry().validationMessage).toBe('Abgelaufen.')
    } finally {
      vi.useRealTimers()
    }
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
