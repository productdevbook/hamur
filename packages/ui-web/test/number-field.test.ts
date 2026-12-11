import { afterEach, describe, expect, it } from 'vitest'
import '../src/number-field/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount() {
  const container = document.createElement('div')
  container.innerHTML = `<hamur-number-field>
    <hamur-number-field-group>
      <hamur-number-field-decrement><button type="button" aria-label="Lower the price">−</button></hamur-number-field-decrement>
      <hamur-number-field-control><input aria-label="Price" /></hamur-number-field-control>
      <hamur-number-field-increment><button type="button" aria-label="Raise the price">+</button></hamur-number-field-increment>
    </hamur-number-field-group>
  </hamur-number-field>`
  document.body.append(container)
  return container
}

describe('NumberField', () => {
  it('keeps the aria-label of the buttons its Increment and Decrement wrap', async () => {
    const container = mount()
    await tick()
    const [decrement, increment] = container.querySelectorAll('button')
    expect(decrement.getAttribute('aria-label')).toBe('Lower the price')
    expect(increment.getAttribute('aria-label')).toBe('Raise the price')
  })
})
