import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Input } from '../src/input'
import InputBindFixture from './fixtures/InputBindFixture.svelte'
import InputFieldFixture from './fixtures/InputFieldFixture.svelte'
import InputPropsFixture from './fixtures/InputPropsFixture.svelte'
import InputRenderFixture from './fixtures/InputRenderFixture.svelte'
import InputSnippetFixture from './fixtures/InputSnippetFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(Component: any, props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state(props)
  apps.push(mount(Component, { target: container, props: current }))
  flushSync()
  await tick()
  await tick()
  return {
    container,
    input: container.querySelector('input, textarea') as HTMLInputElement,
    async update(next: Record<string, unknown>) {
      Object.assign(current, next)
      await tick()
      await tick()
    },
  }
}

const bare = (props: Record<string, unknown> = {}) => render(InputPropsFixture, props)
const field = (props: Record<string, unknown> = {}) => render(InputFieldFixture, props)

async function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await tick()
  await tick()
}

describe('Input: value, defaultValue and onValueChange', () => {
  it('shows defaultValue and keeps typed text when defaultValue changes', async () => {
    const view = await bare({ defaultValue: 'one' })
    expect(view.input.value).toBe('one')
    await type(view.input, 'typed')
    await view.update({ defaultValue: 'two' })
    expect(view.input.value).toBe('typed')
  })

  it('calls onValueChange(value, details) with the native input event', async () => {
    const onValueChange = vi.fn()
    const view = await bare({ onValueChange })
    await type(view.input, 'abc')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe('abc')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(details.event.type).toBe('input')
  })

  it('shows a controlled value, follows it, and restores it after a rejected change', async () => {
    const onValueChange = vi.fn()
    const view = await bare({ value: 'fixed', onValueChange })
    expect(view.input.value).toBe('fixed')
    await type(view.input, 'other')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.input.value).toBe('fixed')
    await view.update({ value: 'next' })
    expect(view.input.value).toBe('next')
  })

  it('takes a number value', async () => {
    const view = await bare({ value: 5, onValueChange: () => {} })
    expect(view.input.value).toBe('5')
  })

  it('keeps the old value when onValueChange cancels', async () => {
    const view = await bare({
      value: 'a',
      onValueChange: (_: string, details: any) => details.cancel(),
    })
    await type(view.input, 'b')
    expect(view.input.value).toBe('a')
  })
})

describe('Input: bind:value', () => {
  it('writes typed text to the bound variable', async () => {
    const view = await render(InputBindFixture)
    expect(view.input.value).toBe('start')
    await type(view.input, 'typed')
    expect(view.container.querySelector('output')!.textContent).toBe('typed')
  })

  it('follows the bound variable', async () => {
    const view = await render(InputBindFixture, { value: 'first' })
    await view.update({ value: 'second' })
    expect(view.input.value).toBe('second')
  })
})

describe('Input: native attributes and events', () => {
  it('passes native attributes through', async () => {
    const view = await bare({
      type: 'email',
      placeholder: 'you@example.com',
      required: true,
      readonly: true,
      maxlength: 10,
      autocomplete: 'email',
      id: 'mine',
      name: 'email',
      'aria-label': 'Email',
      'data-extra': 'x',
    })
    const { input } = view
    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('you@example.com')
    expect(input.required).toBe(true)
    expect(input.readOnly).toBe(true)
    expect(input.maxLength).toBe(10)
    expect(input.autocomplete).toBe('email')
    expect(input.id).toBe('mine')
    expect(input.name).toBe('email')
    expect(input.getAttribute('aria-label')).toBe('Email')
    expect(input.getAttribute('data-extra')).toBe('x')
  })

  it('calls the author handlers in the order the events come, oninput before onValueChange', async () => {
    const order: string[] = []
    const view = await bare({
      onfocus: () => order.push('focus'),
      onkeydown: () => order.push('keydown'),
      oninput: () => order.push('input'),
      onchange: () => order.push('change'),
      onblur: () => order.push('blur'),
      onValueChange: () => order.push('valueChange'),
    })
    view.input.dispatchEvent(new FocusEvent('focus'))
    view.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    await type(view.input, 'a')
    view.input.dispatchEvent(new Event('change', { bubbles: true }))
    view.input.dispatchEvent(new FocusEvent('blur'))
    expect(order).toEqual(['focus', 'keydown', 'input', 'valueChange', 'change', 'blur'])
  })

  it('accepts React-cased listener names', async () => {
    const onInput = vi.fn()
    const onFocus = vi.fn()
    const view = await bare({ onInput, onFocus })
    view.input.dispatchEvent(new FocusEvent('focus'))
    await type(view.input, 'a')
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onInput).toHaveBeenCalledTimes(1)
  })

  it('skips onValueChange when an oninput handler calls preventBaseUIHandler()', async () => {
    const onValueChange = vi.fn()
    const view = await bare({
      oninput: (event: any) => event.preventBaseUIHandler(),
      onValueChange,
    })
    await type(view.input, 'a')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('disables the input and marks data-disabled', async () => {
    const view = await bare({ disabled: true })
    expect(view.input.disabled).toBe(true)
    expect(view.input.hasAttribute('data-disabled')).toBe(true)
  })
})

describe('Input: ref, class, style and render', () => {
  it('sets bind:ref', async () => {
    const seen: unknown[] = []
    const view = await render(InputRenderFixture, { record: (value: unknown) => seen.push(value) })
    expect(seen).toContain(view.input)
  })

  it('takes class as a function, style as an object, and attribute fallthrough', async () => {
    const view = await render(InputRenderFixture)
    expect(view.input.className).toContain('on')
    expect(view.input.style.color).toBe('red')
    expect(view.input.getAttribute('data-custom')).toBe('yes')
    await view.update({ disabled: true })
    expect(view.input.className).toContain('off')
  })

  it('calls an oninput prop given beside bind:ref', async () => {
    const seen: unknown[] = []
    const view = await render(InputRenderFixture, { record: (value: unknown) => seen.push(value) })
    await type(view.input, 'x')
    expect(seen).toContain('user-input')
  })

  it('renders through a render snippet with props and state', async () => {
    const view = await render(InputSnippetFixture)
    expect(view.input.tagName).toBe('TEXTAREA')
    expect(view.input.getAttribute('data-state')).toBe('false')
  })
})

describe('Input in a Field', () => {
  it("is labelled by the Field label and the label's for names it", async () => {
    const view = await field()
    const label = view.container.querySelector('label')!
    expect(label.getAttribute('for')).toBe(view.input.id)
    expect(view.input.getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('keeps aria-labelledby beside an author aria-label', async () => {
    const view = await field({ 'aria-label': 'Mine' })
    const label = view.container.querySelector('label')!
    expect(view.input.getAttribute('aria-label')).toBe('Mine')
    expect(view.input.getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('joins the description with the author aria-describedby', async () => {
    const view = await field({ description: true, 'aria-describedby': 'mine' })
    const description = view.container.querySelector('[data-testid="description"]')!
    const ids = view.input.getAttribute('aria-describedby')!.split(' ')
    expect(ids).toContain('mine')
    expect(ids).toContain(description.id)
  })

  it('sets focused, filled, dirty and touched', async () => {
    const view = await field()
    const { input } = view
    expect(input.hasAttribute('data-filled')).toBe(false)
    input.dispatchEvent(new FocusEvent('focus'))
    await tick()
    expect(input.hasAttribute('data-focused')).toBe(true)
    await type(input, 'abc')
    expect(input.hasAttribute('data-filled')).toBe(true)
    expect(input.hasAttribute('data-dirty')).toBe(true)
    input.dispatchEvent(new FocusEvent('blur'))
    await tick()
    expect(input.hasAttribute('data-focused')).toBe(false)
    expect(input.hasAttribute('data-touched')).toBe(true)
  })

  it('is filled from defaultValue', async () => {
    const view = await field({ defaultValue: 'x' })
    expect(view.input.hasAttribute('data-filled')).toBe(true)
  })

  it('validates on blur and marks invalid', async () => {
    const view = await field({
      validationMode: 'onBlur',
      validate: (value: unknown) => (value === 'bad' ? 'no' : null),
    })
    await type(view.input, 'bad')
    expect(view.input.hasAttribute('data-invalid')).toBe(false)
    view.input.dispatchEvent(new FocusEvent('blur'))
    await tick()
    await tick()
    expect(view.input.hasAttribute('data-invalid')).toBe(true)
    expect(view.input.getAttribute('aria-invalid')).toBe('true')
  })

  it('validates on change in the onChange mode and marks valid', async () => {
    const view = await field({
      validationMode: 'onChange',
      validate: (value: unknown) => (value === 'bad' ? 'no' : null),
    })
    await type(view.input, 'bad')
    expect(view.input.hasAttribute('data-invalid')).toBe(true)
    await type(view.input, 'good')
    expect(view.input.hasAttribute('data-valid')).toBe(true)
  })

  it('validates on Enter', async () => {
    const view = await field({
      validate: (value: unknown) => (value === 'bad' ? 'no' : null),
    })
    await type(view.input, 'bad')
    expect(view.input.hasAttribute('data-invalid')).toBe(false)
    view.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
    await tick()
    expect(view.input.hasAttribute('data-invalid')).toBe(true)
  })

  it("takes the Field's name and disabled", async () => {
    const view = await field({ name: 'fieldName', disabled: true })
    expect(view.input.name).toBe('fieldName')
    expect(view.input.disabled).toBe(true)
    expect(view.input.hasAttribute('data-disabled')).toBe(true)
  })

  it("passes the value to Form's onFormSubmit", async () => {
    const onFormSubmit = vi.fn()
    const view = await field({ form: true, name: 'person', onFormSubmit })
    await type(view.input, 'Ada')
    view.container.querySelector('button')!.click()
    await tick()
    await tick()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ person: 'Ada' })
  })

  it('submits its name and value with a native form', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const form = document.createElement('form')
    container.append(form)
    apps.push(mount(Input, { target: form, props: { name: 'q', defaultValue: 'hi' } }))
    await tick()
    expect(new FormData(form).get('q')).toBe('hi')
  })
})
