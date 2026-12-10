// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function type(element: HTMLTextAreaElement, text: string) {
  element.focus()
  element.value += text
  element.setSelectionRange(element.value.length, element.value.length)
  element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

describe('mentionInputPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let mention: typeof import('../../src/mention-input')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    mention = await import('../../src/mention-input')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(mention.mentionInputPrimitive, { host: k.testHost.host(), options })
  /** The Input and the status region; the popup parts are the Combobox's. */
  const field = async (options: Record<string, unknown> = {}) => {
    const instance = create({ items: ['Alice', 'Alan', 'Bob'], ...options })
    const input = mount(instance as never, 'input', { tag: 'textarea' })
    const status = mount(instance as never, 'status', { tag: 'div' })
    unmounts.push(input.unmount, status.unmount)
    await flush()
    return { instance, input: input.element as HTMLTextAreaElement, status: status.element }
  }

  it('renders the Input as a multi-line field that has a list popup', async () => {
    const { input, status } = await field()
    expect(input.getAttribute('aria-haspopup')).toBe('listbox')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.hasAttribute('role')).toBe(false)
    expect(status.getAttribute('role')).toBe('status')
  })

  it('reports the text and the query after the trigger, and opens the list', async () => {
    const onValueChange = vi.fn()
    const onQueryChange = vi.fn()
    const { instance, input } = await field({ onValueChange, onQueryChange })
    type(input, 'Hi @al')
    expect(onValueChange.mock.calls.at(-1)[0]).toBe('Hi @al')
    expect(onQueryChange.mock.calls.at(-1)[0]).toMatchObject({ trigger: '@', text: 'al' })
    expect((instance.state as { open: boolean }).open).toBe(true)
  })

  it('carries the Root state under every part state', async () => {
    const { instance, input } = await field()
    type(input, '@b')
    const state = instance.part('popup' as never).evaluate({}).state as Record<string, unknown>
    expect(state).toMatchObject({ value: '@b', trigger: '@', open: true })
  })
})
