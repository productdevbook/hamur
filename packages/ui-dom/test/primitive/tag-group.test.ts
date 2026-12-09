// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('tagGroupPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tagGroup: typeof import('../../src/tag-group')
  let tagList: typeof import('../../src/tag-list')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    tagGroup = await import('../../src/tag-group')
    tagList = await import('../../src/tag-list')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(tagGroup.tagGroupPrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part.element
  }
  /** A Root with one Tag per value, each with its TagContent, TagText and TagRemove. */
  const group = (values: string[], options: Record<string, unknown> = {}) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const instance = create(options)
    const root = render(instance, 'root', 'div', { 'aria-label': 'Filters' })
    const tags = values.map((value) => {
      const own = tagList.getTagPartTag(
        { key: value, value },
        { disabled: false, removable: true, selectable: true },
      )
      const element = render(instance, 'tag', 'div', { key: value, value }, root)
      const content = render(
        instance,
        'tagContent',
        'div',
        { key: `c-${value}`, tag: own },
        element,
      )
      const text = render(instance, 'tagText', 'span', { key: `t-${value}`, tag: own }, content)
      text.textContent = value
      const remove = render(
        instance,
        'tagRemove',
        'button',
        { key: `r-${value}`, tag: own },
        content,
      )
      return { element, text, remove }
    })
    return { instance, root, tags }
  }

  it('renders a grid whose first enabled tag holds the tab stop', async () => {
    const { root, tags } = group(['a', 'b'])
    await flush()
    expect(root.getAttribute('role')).toBe('grid')
    expect(tags.map(({ element }) => element.getAttribute('tabindex'))).toEqual(['0', '-1'])
    expect(tags[0].element.getAttribute('role')).toBe('row')
    expect(tags[0].element.getAttribute('aria-labelledby')).toBe(tags[0].text.id)
  })

  it('selects a pressed tag when selectable, reason pointer', async () => {
    const onValueChange = vi.fn()
    const { tags } = group(['a', 'b'], { selectable: true, onValueChange })
    await flush()
    expect(tags[1].element.getAttribute('aria-selected')).toBe('false')
    tags[1].text.click()
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(tags[1].element.getAttribute('aria-selected')).toBe('true')
    expect(tags[1].element.hasAttribute('data-selected')).toBe(true)
  })

  it('removes a tag through onRemove from its TagRemove, and names the button after the tag', async () => {
    const onRemove = vi.fn()
    const { tags } = group(['a', 'b'], { onRemove })
    await flush()
    const remove = tags[1].remove
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect(remove.getAttribute('aria-labelledby')).toBe(`${remove.id} ${tags[1].text.id}`)
    remove.click()
    expect(onRemove.mock.calls[0][0]).toEqual(['b'])
  })

  it('renders TagRemove aria-disabled and removes nothing without onRemove', async () => {
    const { tags } = group(['a'])
    await flush()
    expect(tags[0].remove.getAttribute('aria-disabled')).toBe('true')
    expect(tags[0].remove.hasAttribute('data-disabled')).toBe(true)
  })

  it('shows Empty and becomes a group once the bound Root has no tag', async () => {
    const instance = create()
    const root = render(instance, 'root', 'div', { 'aria-label': 'Filters' })
    const empty = render(instance, 'empty', 'div', {}, root)
    await flush()
    expect(root.getAttribute('role')).toBe('group')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(empty.isConnected).toBe(true)
  })
})
