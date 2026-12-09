import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { isJSDOM } from './upstream/helpers'
import CheckboxGroupFixture from './fixtures/CheckboxGroupFixture.svelte'
import CheckboxGroupFormFixture from './fixtures/CheckboxGroupFormFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(component: any, props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  return container
}

const get = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!

describe('Svelte CheckboxGroup', () => {
  it('renders a group and ticks the checkboxes whose value is in the group value', async () => {
    const container = await render(CheckboxGroupFixture, { defaultValue: ['b'] })
    const group = get(container, 'group')
    expect(group.getAttribute('role')).toBe('group')
    expect(get(container, 'a').getAttribute('aria-checked')).toBe('false')
    expect(get(container, 'b').getAttribute('aria-checked')).toBe('true')
  })

  it('reports the new value and keeps a controlled value', async () => {
    const onValueChange = vi.fn()
    const container = await render(CheckboxGroupFixture, { value: ['a'], onValueChange })

    get(container, 'b').click()
    await flush()

    expect(onValueChange.mock.calls[0][0]).toEqual(['a', 'b'])
    expect(get(container, 'b').getAttribute('aria-checked')).toBe('false')
  })

  it('ignores the change when onValueChange cancels it', async () => {
    const container = await render(CheckboxGroupFixture, {
      onValueChange: (_: string[], details: { cancel(): void }) => details.cancel(),
    })

    get(container, 'a').click()
    await flush()

    expect(get(container, 'a').getAttribute('aria-checked')).toBe('false')
    expect(container.querySelectorAll<HTMLInputElement>('input:checked').length).toBe(0)
  })

  it('shows the parent as mixed and as ticked from the group value', async () => {
    const container = await render(CheckboxGroupFixture, { defaultValue: ['a'] })
    const parent = get(container, 'parent')
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(parent.hasAttribute('data-parent')).toBe(true)

    get(container, 'b').click()
    get(container, 'c').click()
    await flush()

    expect(parent.getAttribute('aria-checked')).toBe('true')
  })

  it('points the parent aria-controls at the rendered children', async () => {
    const container = await render(CheckboxGroupFixture)
    const ids = ['a', 'b', 'c'].map((value) => get(container, value).id)
    expect(ids.every(Boolean)).toBe(true)
    expect(get(container, 'parent').getAttribute('aria-controls')).toBe(ids.join(' '))
  })

  it('ticks every enabled child from the parent and keeps a disabled ticked child', async () => {
    const onValueChange = vi.fn()
    const container = await render(CheckboxGroupFixture, {
      disabledValue: 'c',
      defaultValue: ['c'],
      onValueChange,
    })

    get(container, 'parent').click()
    await flush()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['a', 'b', 'c'])
    expect(get(container, 'a').getAttribute('aria-checked')).toBe('true')

    get(container, 'parent').click()
    await flush()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['c'])
    expect(get(container, 'a').getAttribute('aria-checked')).toBe('false')
    expect(get(container, 'c').getAttribute('aria-checked')).toBe('true')
  })

  it('disables every checkbox of a disabled group', async () => {
    const container = await render(CheckboxGroupFixture, { disabled: true })
    expect(get(container, 'group').hasAttribute('data-disabled')).toBe(true)
    expect(get(container, 'a').hasAttribute('data-disabled')).toBe(true)
  })
})

// Upstream's tests use `ReactDOM.createPortal`; a fixture moves the rendered elements instead.
type Variant = 'checkbox' | 'group' | 'associated' | 'required' | 'other-form'

async function renderPortaled(
  variant: Variant,
  portalContainer: HTMLElement = document.createElement('div'),
) {
  const onFormSubmit = vi.fn()
  document.body.append(portalContainer)
  cleanups.push(() => portalContainer.remove())
  const container = await render(CheckboxGroupFormFixture, {
    variant,
    container: portalContainer,
    onFormSubmit,
  })
  const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]')!
  return { onFormSubmit, submitButton }
}

async function submit(variant: Variant) {
  const { onFormSubmit, submitButton } = await renderPortaled(variant)
  submitButton.click()
  await flush()
  return onFormSubmit
}

describe('Svelte CheckboxGroup form values', () => {
  it('includes a context-portaled checkbox without native form association', async () => {
    const onFormSubmit = await submit('checkbox')
    expect(onFormSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
  })

  it('includes a group fully portaled outside the form element', async () => {
    const onFormSubmit = await submit('group')
    expect(onFormSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
  })

  it('includes a portaled checkbox explicitly associated with the Form', async () => {
    const onFormSubmit = await submit('associated')
    expect(onFormSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] })
  })
})

describe.skipIf(isJSDOM)('Svelte CheckboxGroup portaled required checkboxes', () => {
  it('validates and focuses required portaled checkboxes within the form', async () => {
    const { onFormSubmit, submitButton } = await renderPortaled('required')
    const user = userEvent.setup()

    await user.click(submitButton)

    expect(onFormSubmit).not.toHaveBeenCalled()
    const portaled = document.querySelector<HTMLElement>('[data-testid="portaled"]')!
    expect(portaled).toHaveFocus()

    await user.click(portaled)
    await user.click(submitButton)

    expect(onFormSubmit).toHaveBeenCalledOnce()
  })

  it('ignores a checkbox portaled into another form without a form attribute', async () => {
    const { onFormSubmit, submitButton } = await renderPortaled(
      'other-form',
      document.createElement('form'),
    )
    const user = userEvent.setup()

    await user.click(submitButton)

    expect(onFormSubmit).toHaveBeenCalledOnce()
  })
})
