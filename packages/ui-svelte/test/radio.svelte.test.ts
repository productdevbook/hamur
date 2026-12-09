import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import RadioFixture from './fixtures/RadioFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(RadioFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return { container, get }
}

describe('Svelte Radio', () => {
  it('renders a span with the radio role and a hidden radio input beside it', async () => {
    const { get } = await render()
    const radio = get('alone')!
    expect(radio.tagName).toBe('SPAN')
    expect(radio.getAttribute('role')).toBe('radio')
    const input = radio.nextElementSibling as HTMLInputElement
    expect(input.type).toBe('radio')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
  })

  it('is checked outside a group only when its value is the empty string', async () => {
    const { get } = await render()
    expect(get('alone')!.getAttribute('aria-checked')).toBe('true')
    expect(get('alone')!.hasAttribute('data-checked')).toBe(true)
    expect(get('other')!.getAttribute('aria-checked')).toBe('false')
    expect(get('other')!.hasAttribute('data-unchecked')).toBe(true)
  })

  it('renders the indicator while checked and sets the state attributes on it', async () => {
    const { get } = await render()
    const indicator = get('alone-indicator')!
    expect(indicator.hasAttribute('data-checked')).toBe(true)
  })

  it('reflects disabled, read-only and required on the root', async () => {
    const { get } = await render({ disabled: true, readOnly: true, required: true })
    const radio = get('alone')!
    expect(radio.hasAttribute('data-disabled')).toBe(true)
    expect(radio.hasAttribute('data-readonly')).toBe(true)
    expect(radio.hasAttribute('data-required')).toBe(true)
  })

  it('hands the hidden input to inputRef', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const { get } = await render({ inputRef })
    expect(inputRef.current).toBe(get('alone')!.nextElementSibling)
  })
})
