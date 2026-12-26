import { afterEach, describe, expect, it, vi } from 'vitest'
import { changesOnReset } from './reset-events'
import { userEvent } from 'vitest/browser'
import '../src/color-picker/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A ColorPicker named `color` in a form with its Input, its value set before it upgrades. */
function mount(value: string | null | undefined, { around = '$' } = {}) {
  const template = document.createElement('template')
  template.innerHTML = `<form>${around.replace(
    '$',
    '<hamur-color-picker name="color" aria-label="Color"><hamur-color-picker-input><input /></hamur-color-picker-input></hamur-color-picker>',
  )}</form>`
  const picker = template.content.querySelector('hamur-color-picker') as HTMLElement & {
    value: unknown
  }
  if (value !== undefined) picker.value = value
  const container = document.createElement('div')
  container.append(template.content)
  // Enter in the only text input submits the form implicitly.
  container.querySelector('form')!.addEventListener('submit', (event) => event.preventDefault())
  document.body.append(container)
  return container
}

const text = (container: ParentNode) => container.querySelector('input')!
const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]

async function type(container: ParentNode, color: string) {
  await userEvent.fill(text(container), color)
  await userEvent.keyboard('{Enter}')
  await tick()
}

describe('ColorPicker form association', () => {
  it('has no hidden input and submits the color under the name', async () => {
    const container = mount('#ff0000')
    await tick()
    const form = container.querySelector('form')!
    expect(container.querySelectorAll('input')).toHaveLength(1)
    expect(text(container)).not.toHaveAttribute('name')
    expect(submitted(form)).toEqual([['color', '#ff0000']])
    await type(container, '#00ff00')
    expect(submitted(form)).toEqual([['color', '#00ff00']])
  })

  it('submits an empty string while the color is null', async () => {
    const container = mount(null)
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([['color', '']])
  })

  it('goes back to its first value on reset', async () => {
    const container = mount('#ff0000')
    await tick()
    const form = container.querySelector('form')!
    await type(container, '#0000ff')
    expect(submitted(form)).toEqual([['color', '#0000ff']])
    const changes = changesOnReset(form, 'color-picker')
    form.reset()
    await tick()
    expect(changes).toEqual(['#ff0000'])
    expect(submitted(form)).toEqual([['color', '#ff0000']])
    expect(text(container).value).toBe('#ff0000')
  })

  it('is disabled and not submitted inside a disabled fieldset, and enabled again', async () => {
    const container = mount('#ff0000', { around: '<fieldset disabled>$</fieldset>' })
    await tick()
    const form = container.querySelector('form')!
    const fieldset = container.querySelector('fieldset')!
    expect(submitted(form)).toEqual([])
    expect(container.querySelector('hamur-color-picker')).toHaveAttribute('data-disabled')
    expect(text(container).disabled).toBe(true)
    fieldset.disabled = false
    await tick()
    expect(container.querySelector('hamur-color-picker')).not.toHaveAttribute('data-disabled')
    expect(submitted(form)).toEqual([['color', '#ff0000']])
  })
})

describe('ColorPicker value attribute', () => {
  it('starts on the color its value attribute names', async () => {
    const container = document.createElement('div')
    container.innerHTML =
      '<form><hamur-color-picker name="color" value="#6699cc" aria-label="Color"><hamur-color-picker-input><input /></hamur-color-picker-input></hamur-color-picker></form>'
    document.body.append(container)
    await tick()
    expect(submitted(container.querySelector('form')!)).toEqual([['color', '#6699cc']])
  })
})

it('exposes popup actions and reports completed transitions', async () => {
  const picker = document.createElement('hamur-color-picker')
  const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
  const done = vi.fn()
  Object.assign(picker, { actionsRef, onOpenChangeComplete: done })
  picker.innerHTML = `<hamur-color-picker-trigger><button>Open</button></hamur-color-picker-trigger>
    <hamur-color-picker-portal><hamur-color-picker-positioner>
      <hamur-color-picker-popup aria-label="Color"></hamur-color-picker-popup>
    </hamur-color-picker-positioner></hamur-color-picker-portal>`
  document.body.append(picker)
  await tick()
  picker.querySelector('button')!.click()
  await vi.waitFor(() => expect(done).toHaveBeenCalledWith(true))
  expect(actionsRef.current!.close()).toBeUndefined()
  await vi.waitFor(() => expect(done).toHaveBeenCalledWith(false))
  expect(actionsRef.current!.unmount()).toBeUndefined()
  picker.remove()
  await vi.waitFor(() => expect(actionsRef.current).toBeNull())
})

it('uses the channel and step set before a channel input upgrades', async () => {
  const template = document.createElement('template')
  template.innerHTML = `<hamur-color-picker value="#6699cc" aria-label="Color">
    <hamur-color-picker-channel-input><input /></hamur-color-picker-channel-input>
  </hamur-color-picker>`
  const field = template.content.querySelector('hamur-color-picker-channel-input')!
  Object.assign(field, { channel: 'red', step: 2 })
  document.body.append(template.content)
  await tick()
  const input = field.querySelector('input')!
  expect(input.value).toBe('102')
  await userEvent.click(input)
  await userEvent.keyboard('{ArrowUp}')
  await vi.waitFor(() => expect(input.value).toBe('104'))
})
