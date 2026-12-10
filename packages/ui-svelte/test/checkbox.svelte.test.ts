import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import CheckboxFixture from './fixtures/CheckboxFixture.svelte'
import CheckboxFormFixture from './fixtures/CheckboxFormFixture.svelte'
import CheckboxIndicatorsFixture from './fixtures/CheckboxIndicatorsFixture.svelte'
import { isJSDOM } from './upstream/helpers'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(CheckboxFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  const root = container.querySelector<HTMLElement>('[data-testid="root"]')!
  const input = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  return { container, root, input }
}

describe('Svelte Checkbox', () => {
  it('renders a span with the checkbox role and a hidden input', async () => {
    const { root, input } = await render()
    expect(root.tagName).toBe('SPAN')
    expect(root.getAttribute('role')).toBe('checkbox')
    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(root.hasAttribute('data-unchecked')).toBe(true)
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
  })

  it('ticks on click and shows the indicator only while ticked', async () => {
    const onCheckedChange = vi.fn()
    const { container, root, input } = await render({ onCheckedChange })
    expect(container.querySelector('[data-testid="indicator"]')).toBe(null)

    root.click()
    await tick()
    await tick()

    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(root.hasAttribute('data-checked')).toBe(true)
    expect(input.checked).toBe(true)
    expect(container.querySelector('[data-testid="indicator"]')).not.toBe(null)
  })

  it('snaps the input back when onCheckedChange cancels the change', async () => {
    const { root, input } = await render({
      onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })

    root.click()
    await tick()
    await tick()

    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(input.checked).toBe(false)
  })

  it('keeps a controlled value and snaps the input back', async () => {
    const { root, input } = await render({ checked: true, onCheckedChange: vi.fn() })

    root.click()
    await tick()
    await tick()

    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(input.checked).toBe(true)
  })

  it('shows the mixed state and keeps it on the native input after a click', async () => {
    const { root, input } = await render({ indeterminate: true })
    expect(root.getAttribute('aria-checked')).toBe('mixed')
    expect(root.hasAttribute('data-indeterminate')).toBe(true)
    expect(root.hasAttribute('data-checked')).toBe(false)
    expect(input.indeterminate).toBe(true)

    root.click()
    await tick()
    await tick()

    expect(input.indeterminate).toBe(true)
  })

  it('does not change when read-only or disabled', async () => {
    const onCheckedChange = vi.fn()
    const readOnly = await render({ readOnly: true, onCheckedChange })
    readOnly.root.click()
    await tick()
    expect(readOnly.root.getAttribute('aria-checked')).toBe('false')
    expect(readOnly.input.checked).toBe(false)

    const disabled = await render({ disabled: true, onCheckedChange })
    disabled.root.click()
    await tick()
    expect(disabled.root.hasAttribute('data-disabled')).toBe(true)
    expect(onCheckedChange).not.toHaveBeenCalled()
  })

  it('hands the hidden input to inputRef, as an object and as a callback', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const { input } = await render({ inputRef })
    expect(inputRef.current).toBe(input)

    const callback = vi.fn()
    const second = await render({ inputRef: callback })
    expect(callback).toHaveBeenCalledWith(second.input)
  })

  it('submits uncheckedValue with the name only while unticked', async () => {
    const { container, root } = await render({ name: 'terms', uncheckedValue: 'no', value: 'yes' })
    const hidden = () => container.querySelector<HTMLInputElement>('input[type="hidden"]')
    expect(hidden()?.value).toBe('no')

    root.click()
    await tick()
    await tick()

    expect(hidden()).toBe(null)
  })

  it('keeps the indicator mounted with keepMounted', async () => {
    const { container } = await render({ indicatorProps: { keepMounted: true } })
    const indicator = container.querySelector('[data-testid="indicator"]')!
    expect(indicator.hasAttribute('data-unchecked')).toBe(true)
  })
})

async function renderForm(props: Record<string, unknown>) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(CheckboxFormFixture, {
    target: container,
    props,
  })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return container
}

async function pressEnterOnFocusedCheckbox(container: HTMLElement) {
  const user = userEvent.setup()
  const checkbox = container.querySelector<HTMLElement>('[role="checkbox"]')!
  await user.keyboard('[Tab]')
  expect(document.activeElement).toBe(checkbox)
  await user.keyboard('[Enter]')
  return checkbox
}

// Upstream's tests read `event.nativeEvent.submitter` from React's synthetic submit event; a Svelte
// handler receives the native event, so they read `event.submitter`. They run in a browser only.
describe.skipIf(isJSDOM)('Svelte Checkbox Enter key', () => {
  it.each([
    { name: 'submits the form when Enter is pressed while focused', props: {} },
    {
      name: 'submits the form with Enter when readOnly',
      props: { checkboxProps: { readOnly: true } },
    },
  ])('$name', async ({ props }) => {
    const onsubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault()
      return event.submitter
    })
    const container = await renderForm({ ...props, onsubmit })

    const checkbox = await pressEnterOnFocusedCheckbox(container)

    expect(onsubmit.mock.calls.length).toBe(1)
    expect(onsubmit.mock.results.at(-1)?.value).toBe(
      container.querySelector('button[type="submit"]'),
    )
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
  })

  it('submits the form once with Enter when rendered as a native button', async () => {
    const onsubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault()
      return event.submitter
    })
    const onSubmitClick = vi.fn()
    const container = await renderForm({ nativeButton: true, onsubmit, onSubmitClick })

    const checkbox = await pressEnterOnFocusedCheckbox(container)

    expect(onsubmit.mock.calls.length).toBe(1)
    expect(onsubmit.mock.results.at(-1)?.value).toBe(
      container.querySelector('button[type="submit"]'),
    )
    expect(onSubmitClick.mock.calls.length).toBe(1)
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
  })

  it('submits to an external form with Enter when `form` is provided', async () => {
    const onsubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault()
      return event.submitter
    })
    const container = await renderForm({ external: true, onsubmit })

    const checkbox = await pressEnterOnFocusedCheckbox(container)

    expect(onsubmit.mock.calls.length).toBe(1)
    expect(onsubmit.mock.results.at(-1)?.value).toBe(container.querySelector('button'))
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
  })

  // Upstream also asserts that the ancestor sees `defaultPrevented === false`. The checkbox cancels
  // the native Enter behavior on the native event, which a native event reports at once, so the
  // ancestor sees `true` (React's synthetic `defaultPrevented` stays false). Opting out by calling
  // `preventDefault()` in the ancestor still works.
  it('does not submit the form with Enter when an ancestor prevents default', async () => {
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const onkeydown = vi.fn((event: KeyboardEvent) => event.preventDefault())
    const container = await renderForm({ onsubmit, onkeydown })

    const checkbox = await pressEnterOnFocusedCheckbox(container)

    expect(onkeydown).toHaveBeenCalled()
    expect(onsubmit.mock.calls.length).toBe(0)
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
  })

  // Upstream counts `React.Profiler` commits; here, every DOM mutation batch must see all the
  // indicators or none of them.
  it('removes all indicators in a single commit when multiple checkboxes are unchecked', async () => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(CheckboxIndicatorsFixture, { target: container })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await tick()

    const counts: number[] = []
    const observer = new MutationObserver(() => {
      counts.push(container.querySelectorAll('[data-testid^="indicator-"]').length)
    })
    observer.observe(container, { childList: true, subtree: true })
    cleanups.push(() => observer.disconnect())
    expect(container.querySelectorAll('[data-testid^="indicator-"]').length).toBe(10)

    const user = userEvent.setup()
    await user.click(container.querySelector('button')!)

    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="indicator-0"]')).toBe(null)
    })
    expect(container.querySelector('[data-testid="indicator-9"]')).toBe(null)
    expect(counts).toContain(0)
    expect(counts.every((count) => count === 0 || count === 10)).toBe(true)
  })
})
