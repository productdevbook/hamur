import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import FieldsetFixture from './fixtures/FieldsetFixture.svelte'
import FormFixture from './fixtures/FormFixture.svelte'
import RenderFixture from './fixtures/RenderFixture.svelte'
import SwitchHarness from './fixtures/SwitchHarness.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render<Props extends Record<string, any>>(
  component: Component<Props>,
  props: Props = {} as Props,
) {
  const container = document.createElement('div')
  // Native `change` and focus only work on connected nodes.
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
  return {
    container,
    query: (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement,
  }
}

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Polls until `condition` holds; the exit transition of an error ends after an animation frame. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('Switch', () => {
  const setup = async (props: Record<string, unknown> = {}) => {
    const view = await render(SwitchHarness, props)
    return {
      ...view,
      root: view.container.querySelector('[role="switch"]') as HTMLElement,
      input: view.container.querySelector('input[type="checkbox"]') as HTMLInputElement,
    }
  }

  it('toggles and reports the change with event details', async () => {
    const onCheckedChange = vi.fn()
    const { root, input, query } = await setup({ onCheckedChange })
    expect(root.getAttribute('aria-checked')).toBe('false')
    root.click()
    await settle()
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(root.hasAttribute('data-checked')).toBe(true)
    expect(query('thumb').hasAttribute('data-checked')).toBe(true)
    expect(input.checked).toBe(true)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(onCheckedChange.mock.calls[0][1].reason).toBe('none')
  })

  it('does not toggle when disabled', async () => {
    const onCheckedChange = vi.fn()
    const { root } = await setup({ disabled: true, onCheckedChange })
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.getAttribute('aria-disabled')).toBe('true')
    root.click()
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(root.getAttribute('aria-checked')).toBe('false')
  })

  it('does not toggle when readOnly', async () => {
    const onCheckedChange = vi.fn()
    const { root, input } = await setup({ readOnly: true, onCheckedChange })
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.getAttribute('aria-readonly')).toBe('true')
    root.click()
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(input.checked).toBe(false)
  })

  it('stays put when controlled until the prop changes', async () => {
    const onCheckedChange = vi.fn()
    const state = $state({ checked: false, onCheckedChange })
    const { root, input } = await setup(state)
    root.click()
    await settle()
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(input.checked).toBe(false)
    state.checked = true
    await settle()
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(input.checked).toBe(true)
  })

  it('keeps the state when the change is canceled', async () => {
    const { root, input } = await setup({
      onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    root.click()
    await settle()
    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(input.checked).toBe(false)
  })

  it('submits the value of the hidden input and the unchecked value', async () => {
    const { container, root } = await setup({ name: 'terms', value: 'yes', uncheckedValue: 'no' })
    const hidden = () =>
      container.querySelector('input[type="hidden"][name="terms"]') as HTMLInputElement | null
    expect(hidden()?.value).toBe('no')
    root.click()
    await settle()
    expect(hidden()).toBe(null)
    expect(container.querySelector('input[type="checkbox"]')?.getAttribute('name')).toBe('terms')
  })
})

describe('render, class, style and ref', () => {
  it('merges props into a render snippet, forwards the ref and applies class and style functions', async () => {
    const seen: unknown[] = []
    const state = $state<{ ref: HTMLElement | null; seen: unknown[] }>({ ref: null, seen })
    const { container } = await render(RenderFixture, state)
    const button = container.querySelector('button') as HTMLButtonElement
    expect(button.getAttribute('role')).toBe('switch')
    expect(button.getAttribute('data-custom')).toBe('yes')
    expect(button.getAttribute('data-render-state')).toBe('false')
    expect(button.classList.contains('off')).toBe(true)
    expect(button.style.color).toBe('red')
    expect(state.ref).toBe(button)
    button.click()
    await settle()
    expect([...state.seen]).toEqual(['user-click'])
    expect(button.classList.contains('on')).toBe(true)
    expect(button.getAttribute('aria-checked')).toBe('true')
    expect(button.hasAttribute('data-checked')).toBe(true)
  })
})

describe('Field and Form', () => {
  it('wires the label, description and control together', async () => {
    const { query } = await render(FormFixture)
    const input = query('email') as HTMLInputElement
    expect(query('label').getAttribute('for')).toBe(input.id)
    expect(query('description').id).toBeTruthy()
    expect(input.getAttribute('aria-describedby')).toContain(query('description').id)
    expect(query('form').hasAttribute('novalidate')).toBe(true)
  })

  it('validates on submit, shows the error and blocks the submit', async () => {
    const onFormSubmit = vi.fn()
    const { query } = await render(FormFixture, { onFormSubmit })
    expect(query('error')).toBeNull()
    query('submit').click()
    await settle()
    expect(onFormSubmit).not.toHaveBeenCalled()
    expect(query('error')).not.toBeNull()
    expect(query('email').getAttribute('aria-invalid')).toBe('true')
    expect(query('email').hasAttribute('data-invalid')).toBe(true)
    expect(document.activeElement).toBe(query('email'))
    // The required Switch is invalid as well.
    expect(query('terms-error')).not.toBeNull()
  })

  it('submits the values of every field once valid', async () => {
    const onFormSubmit = vi.fn()
    const { query } = await render(FormFixture, { onFormSubmit })
    query('submit').click()
    await settle()
    type(query('email') as HTMLInputElement, 'a@b.co')
    query('terms').click()
    await until(() => query('error') === null)
    expect(query('error')).toBeNull()
    expect(query('email').hasAttribute('data-dirty')).toBe(true)
    query('submit').click()
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    const [values, details] = onFormSubmit.mock.calls[0]
    expect(values).toEqual({ email: 'a@b.co', terms: true })
    expect(details.reason).toBe('none')
    expect(details.event.type).toBe('submit')
  })

  it('shows external errors by field name and clears them when the field changes', async () => {
    const state = $state<{ formProps: Record<string, unknown> }>({ formProps: {} })
    const { query } = await render(FormFixture, state)
    state.formProps = { errors: { email: 'Taken' } }
    await settle()
    expect(query('email').getAttribute('aria-invalid')).toBe('true')
    expect(query('email').hasAttribute('data-invalid')).toBe(true)
    type(query('email') as HTMLInputElement, 'x@y.co')
    await settle()
    expect(query('email').hasAttribute('data-invalid')).toBe(false)
  })

  it('reports validity through the validate prop on blur', async () => {
    const { default: Fixture } = await import('./fixtures/ValidateFixture.svelte')
    const { query } = await render(Fixture)
    const input = query('control') as HTMLInputElement
    input.focus()
    type(input, 'bad')
    input.blur()
    await settle()
    expect(query('error').textContent).toBe('Not allowed')
    expect(input.hasAttribute('data-touched')).toBe(true)
    expect(input.hasAttribute('data-invalid')).toBe(true)
  })
})

describe('Fieldset', () => {
  it('labels the fieldset with its legend', async () => {
    const { query } = await render(FieldsetFixture)
    expect(query('fieldset').tagName).toBe('FIELDSET')
    expect(query('fieldset').getAttribute('aria-labelledby')).toBe(query('legend').id)
  })

  it('disables every Field part inside a disabled fieldset', async () => {
    const state = $state({ disabled: true })
    const { query } = await render(FieldsetFixture, state)
    expect((query('fieldset') as HTMLInputElement).disabled).toBe(true)
    expect(query('fieldset').hasAttribute('data-disabled')).toBe(true)
    expect(query('legend').hasAttribute('data-disabled')).toBe(true)
    expect(query('field').hasAttribute('data-disabled')).toBe(true)
    expect((query('control') as HTMLInputElement).disabled).toBe(true)
    expect(query('switch').hasAttribute('data-disabled')).toBe(true)
    state.disabled = false
    await settle()
    expect((query('control') as HTMLInputElement).disabled).toBe(false)
    expect(query('switch').hasAttribute('data-disabled')).toBe(false)
  })
})
