import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/token-field/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount() {
  const container = document.createElement('div')
  container.innerHTML = `<form>
    <hamur-token-field name="message">
      <hamur-token-field-input aria-label="Message"></hamur-token-field-input>
    </hamur-token-field>
  </form>`
  const root = container.querySelector<HTMLElement & { defaultValue: unknown }>(
    'hamur-token-field',
  )!
  root.defaultValue = [
    { type: 'text', text: 'Ask ' },
    { type: 'token', text: '@Alice' },
  ]
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    input: container.querySelector<HTMLElement>('hamur-token-field-input')!,
  }
}

describe('TokenField form association', () => {
  it('blocks an empty required field, puts an authored item in and is valid', async () => {
    const container = document.createElement('div')
    container.innerHTML = `<form>
      <hamur-token-field name="message" required>
        <hamur-token-field-input aria-label="Message"></hamur-token-field-input>
        <hamur-token-field-portal><hamur-token-field-positioner><hamur-token-field-popup>
          <hamur-token-field-list aria-label="People">
            <hamur-token-field-item value="Alice">Alice</hamur-token-field-item>
            <hamur-token-field-item value="Bob">Bob</hamur-token-field-item>
          </hamur-token-field-list>
        </hamur-token-field-popup></hamur-token-field-positioner></hamur-token-field-portal>
      </hamur-token-field>
    </form>`
    Object.assign(container.querySelector('hamur-token-field')!, { items: ['Alice', 'Bob'] })
    document.body.append(container)
    await tick()
    const form = container.querySelector('form')!
    const input = container.querySelector<HTMLElement>('hamur-token-field-input')!
    expect(form.checkValidity()).toBe(false)
    input.focus()
    await userEvent.keyboard('@bo')
    await tick()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(input.querySelector('[data-token]')!.textContent).toBe('Bob')
    expect(form.checkValidity()).toBe(true)
  })

  it('writes the content into the element and submits it under the name', async () => {
    const { form, input } = mount()
    await tick()
    expect(input.querySelector('[data-token]')!.textContent).toBe('@Alice')
    expect(new FormData(form).get('message')).toBe('Ask @Alice')
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1)
    expect(document.querySelectorAll('[aria-live="assertive"]')).toHaveLength(1)
    input.focus()
    document.getSelection()!.selectAllChildren(input)
    document.getSelection()!.collapseToEnd()
    await userEvent.keyboard(' now')
    await tick()
    expect(String(new FormData(form).get('message')).replace(/\u00a0/g, ' ')).toBe('Ask @Alice now')
  })
})
