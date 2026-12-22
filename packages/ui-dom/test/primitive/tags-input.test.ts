// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import type { TagsInputApi } from '../../src/tags-input'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('tagsInputPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tagsInput: typeof import('../../src/tags-input')
  let tagList: typeof import('../../src/tag-list')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    tagsInput = await import('../../src/tags-input')
    tagList = await import('../../src/tag-list')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(tagsInput.tagsInputPrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }
  /** A Root with the List of one Tag per value, the Input and a Clear. */
  const field = (values: string[], options: Record<string, unknown> = {}) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const instance = create({ defaultValue: values, ...options })
    const root = render(instance, 'root', 'div').element
    const list = render(instance, 'list', 'div', { 'aria-label': 'Topics' }, root).element
    const tags = values.map((value) => {
      const own = tagList.getTagPartTag({ key: value, value }, { disabled: false, removable: true })
      const element = render(instance, 'tag', 'div', { key: value, value }, list).element
      const content = render(
        instance,
        'tagContent',
        'div',
        { key: `c-${value}`, tag: own },
        element,
      )
      const text = render(
        instance,
        'tagText',
        'span',
        { key: `t-${value}`, tag: own },
        content.element,
      )
      text.element.textContent = value
      return element
    })
    const input = render(instance, 'input', 'input', {}, root).element as HTMLInputElement
    const clear = render(instance, 'clear', 'button', { 'aria-label': 'Clear all' }, root)
    return { instance, root, list, tags, input, clear }
  }

  it('drops a pending reset on disposal while the Input still belongs to the form', async () => {
    const form = document.createElement('form')
    document.body.append(form)
    const onValueChange = vi.fn()
    const instance = create({ defaultValue: [], onValueChange })
    const root = render(instance, 'root', 'div', {}, form).element
    const input = render(instance, 'input', 'input', {}, root).element as HTMLInputElement
    input.value = 'vue,'
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(onValueChange.mock.calls[0][0]).toEqual(['vue'])
    form.reset()
    const { controller } = (instance.api as TagsInputApi).runtime
    controller.dispose()
    await flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('adds the text before a typed delimiter and empties the Input', async () => {
    const onValueChange = vi.fn()
    const onInputValueChange = vi.fn()
    const { input } = field(['react'], { onValueChange, onInputValueChange })
    await flush()
    input.value = 'vue,'
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(onValueChange.mock.calls[0][0]).toEqual(['react', 'vue'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(onValueChange.mock.calls[0][1].added).toEqual(['vue'])
    expect(onInputValueChange.mock.calls.at(-1)[0]).toBe('')
  })

  it('adds the typed text on Enter, reason keyboard', async () => {
    const onValueChange = vi.fn()
    const { input } = field([], { onValueChange, inputValue: 'svelte' })
    await flush()
    input.value = 'svelte'
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(onValueChange.mock.calls[0][0]).toEqual(['svelte'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('focuses the last tag on Backspace in the empty Input', async () => {
    const { input, tags } = field(['react', 'vue'])
    await flush()
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    expect(document.activeElement).toBe(tags[1])
  })

  it('renders the List as a grid of rows and the Input as an autocomplete-off text field', async () => {
    const { list, tags, input } = field(['react'])
    await flush()
    expect(list.getAttribute('role')).toBe('grid')
    expect(tags[0].getAttribute('tabindex')).toBe('0')
    expect(input.getAttribute('type')).toBe('text')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(tagsInput.getTagsInputCount({ value: ['react'] } as never, {} as never)).toBe('1 tag')
  })

  it('renders Clear while there is something to clear, and clears with reason clear-press', async () => {
    const onValueChange = vi.fn()
    const { clear } = field(['react'], { onValueChange })
    await flush()
    expect(clear.element.isConnected).toBe(true)
    expect(clear.element.hasAttribute('data-visible')).toBe(true)
    clear.element.click()
    expect(onValueChange.mock.calls[0][0]).toEqual([])
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
  })

  it('submits one hidden input per tag under the name', () => {
    const instance = create({ defaultValue: ['react', 'vue'], name: 'topics' })
    const first = instance.part('nameInput' as never, { key: 0 }).evaluate({ key: 0 })
    const third = instance.part('nameInput' as never, { key: 2 }).evaluate({ key: 2 })
    expect(first.present).toBe(true)
    expect(first.attrs).toMatchObject({ type: 'hidden', name: 'topics', value: 'react' })
    expect(third.present).toBe(false)
  })
})
