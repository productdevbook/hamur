import { afterEach, describe, expect, it } from 'vitest'
import { changesOnReset } from './reset-events'
import '../src/color-swatch-picker/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

const COLORS = ['#ff0000', '#00ff00', '#0000ff']

/** A ColorSwatchPicker named `color` in a form, its value set before it upgrades. */
function mount(value: string | undefined, { around = '$' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-color-swatch-picker name="color" aria-label="Color">${COLORS.map(
      (color) =>
        `<hamur-color-swatch-picker-item value="${color}"></hamur-color-swatch-picker-item>`,
    ).join('')}</hamur-color-swatch-picker>`,
  )}</form>`
  const picker = template.content.querySelector('hamur-color-swatch-picker') as HTMLElement & {
    value: unknown
  }
  if (value !== undefined) picker.value = value
  const container = document.createElement('div')
  container.append(template.content)
  document.body.append(container)
  return container
}

const items = (container: ParentNode) => [
  ...container.querySelectorAll<HTMLElement>('hamur-color-swatch-picker-item'),
]
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('ColorSwatchPicker form association', () => {
  it('has no hidden input and submits the checked color under the name', async () => {
    const container = mount('#00ff00')
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelector('input')).toBe(null)
    expect(submitted(form)).toEqual([['color', '#00ff00']])
    items(container)[2].click()
    await tick()
    expect(submitted(form)).toEqual([['color', '#0000ff']])
  })

  it('goes back to its first value on reset', async () => {
    const container = mount('#ff0000')
    await tick()
    const form = container.querySelector('form')!
    items(container)[1].click()
    await tick()
    expect(submitted(form)).toEqual([['color', '#00ff00']])
    const changes = changesOnReset(form, 'color-swatch-picker')
    form.reset()
    await tick()
    expect(changes).toEqual(['#ff0000'])
    expect(submitted(form)).toEqual([['color', '#ff0000']])
    expect(items(container)[0].getAttribute('aria-checked')).toBe('true')
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount('#ff0000', { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(items(container)[0]).toHaveAttribute('data-disabled')
    items(container)[1].click()
    await tick()
    expect(items(container)[1].getAttribute('aria-checked')).toBe('false')
    fieldset.disabled = false
    await tick()
    expect(items(container)[0]).not.toHaveAttribute('data-disabled')
    expect(submitted(form)).toEqual([['color', '#ff0000']])
  })
})
