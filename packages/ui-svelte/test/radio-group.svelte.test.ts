import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RadioGroupFixture from './fixtures/RadioGroupFixture.svelte'
import RadioGroupPortalFixture from './fixtures/RadioGroupPortalFixture.svelte'
import { isJSDOM } from './upstream/helpers'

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
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return { container, get }
}

const checked = (element: HTMLElement) => element.getAttribute('aria-checked')

describe('Svelte RadioGroup', () => {
  it('renders a radiogroup and checks the radio whose value is the group value', async () => {
    const { get } = await render(RadioGroupFixture, { defaultValue: 'b' })
    expect(get('group').getAttribute('role')).toBe('radiogroup')
    expect(checked(get('a'))).toBe('false')
    expect(checked(get('b'))).toBe('true')
    expect(get('b-indicator')).not.toBe(null)
    expect(document.querySelector('[data-testid="a-indicator"]')).toBe(null)
  })

  it('selects on click and reports the value', async () => {
    const onValueChange = vi.fn()
    const { get } = await render(RadioGroupFixture, { onValueChange })

    get('b').click()
    await flush()

    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(checked(get('b'))).toBe('true')
    expect((get('b').nextElementSibling as HTMLInputElement).checked).toBe(true)
  })

  it('keeps a controlled value and puts every input back', async () => {
    const { get } = await render(RadioGroupFixture, { value: 'a', onValueChange: vi.fn() })

    get('b').click()
    await flush()

    expect(checked(get('a'))).toBe('true')
    expect((get('a').nextElementSibling as HTMLInputElement).checked).toBe(true)
    expect((get('b').nextElementSibling as HTMLInputElement).checked).toBe(false)
  })

  it('puts every input back when onValueChange cancels the change', async () => {
    const { get } = await render(RadioGroupFixture, {
      defaultValue: 'a',
      onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
    })

    get('c').click()
    await flush()

    expect(checked(get('a'))).toBe('true')
    expect((get('a').nextElementSibling as HTMLInputElement).checked).toBe(true)
    expect((get('c').nextElementSibling as HTMLInputElement).checked).toBe(false)
  })

  it('has one tab stop that rolls to the checked radio and moves with the arrow keys', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const { get } = await render(RadioGroupFixture, { defaultValue: 'b', onValueChange })

    expect(get('a').tabIndex).toBe(-1)
    expect(get('b').tabIndex).toBe(0)

    await user.tab()
    expect(get('b')).toHaveFocus()

    await user.keyboard('[ArrowDown]')
    await flush()
    expect(get('c')).toHaveFocus()
    expect(checked(get('c'))).toBe('true')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('c')

    // Loops back to the first radio.
    await user.keyboard('[ArrowRight]')
    await flush()
    expect(get('a')).toHaveFocus()
    expect(checked(get('a'))).toBe('true')
  })

  it('does not select a radio that focus reaches without an arrow key', async () => {
    const user = userEvent.setup()
    const { get } = await render(RadioGroupFixture)

    await user.tab()
    expect(get('a')).toHaveFocus()
    expect(checked(get('a'))).toBe('false')
  })

  it('skips a disabled radio with the arrow keys', async () => {
    const user = userEvent.setup()
    const { get } = await render(RadioGroupFixture, { defaultValue: 'a', disabledValue: 'b' })

    await user.tab()
    await user.keyboard('[ArrowDown]')
    await flush()

    expect(get('c')).toHaveFocus()
    expect(checked(get('c'))).toBe('true')
  })

  it('forwards the checked radio input through inputRef, else the first enabled one', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const { get } = await render(RadioGroupFixture, {
      inputRef,
      disabledValue: 'a',
    })
    expect(inputRef.current).toBe(get('b').nextElementSibling)

    get('c').click()
    await flush()
    expect(inputRef.current).toBe(get('c').nextElementSibling)
  })

  it('detaches inputRef when its current radio unmounts', async () => {
    // A `$state` object proxies the ref too, so the ref is read back through it.
    const props = $state({
      inputRef: { current: null as HTMLInputElement | null },
      values: ['a', 'b'],
    })
    const { get } = await render(RadioGroupFixture, props)
    expect(props.inputRef.current).toBe(get('a').nextElementSibling)

    props.values = ['b']
    await flush()
    expect(props.inputRef.current).toBe(null)
  })

  it('marks the group and its radios disabled, read-only and required', async () => {
    const { get } = await render(RadioGroupFixture, {
      disabled: true,
      readOnly: true,
      required: true,
    })
    const group = get('group')
    expect(group.getAttribute('aria-disabled')).toBe('true')
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(get('a').hasAttribute('data-disabled')).toBe(true)
    expect(get('a').hasAttribute('data-readonly')).toBe(true)
    expect(get('a').tabIndex).toBe(-1)
  })

  it('submits the name and value of the checked radio', async () => {
    const { container } = await render(RadioGroupFixture, { name: 'choice', defaultValue: 'b' })
    const input = container.querySelector<HTMLInputElement>('input[type="radio"]:checked')!
    expect(input.name).toBe('choice')
    expect(input.value).toBe('b')
  })
})

// Upstream's test uses `ReactDOM.createPortal`; a fixture moves the rendered elements instead.
describe.skipIf(isJSDOM)('Svelte RadioGroup form values', () => {
  it('includes a context-portaled radio without native form association in onFormSubmit', async () => {
    const onFormSubmit = vi.fn()
    const portalContainer = document.createElement('div')
    document.body.append(portalContainer)
    cleanups.push(() => portalContainer.remove())
    const { container } = await render(RadioGroupPortalFixture, {
      container: portalContainer,
      onFormSubmit,
    })
    const form = container.querySelector('form')!

    // Native submission omits the portaled radio since it has no DOM form association.
    expect(new FormData(form).getAll('choice')).toEqual([])

    container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
    await flush()

    // Field registration is context-driven, so the portaled radio still projects its value.
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
  })
})
