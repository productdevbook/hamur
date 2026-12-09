// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const fire = (element: Element, event: Event) => {
  element.dispatchEvent(event)
  return event.defaultPrevented
}
const key = (type: string, name: string) =>
  new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true })

describe('togglePrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let toggle: typeof import('../../../ui-core/src/toggle')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    toggle = await import('../../../ui-core/src/toggle')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const render = (
    options: Record<string, unknown>,
    composite: boolean,
    tag: string,
    props: Record<string, unknown> = {},
  ) => {
    const instance = k.kernel.createInstance(toggle.togglePrimitive, {
      host: k.testHost.host(),
      options,
    })
    instance.api.setParent({ ...toggle.NO_TOGGLE_PARENT, composite })
    const part = mount(instance, 'root', { tag, props })
    unmounts.push(part.unmount)
    return { element: part.element, instance }
  }

  it.each([
    { name: 'a native button', nativeButton: true, tag: 'button' },
    { name: 'a non-native button', nativeButton: false, tag: 'span' },
  ])('presses $name in a composite on Space key down, once', (row) => {
    const onPressedChange = vi.fn()
    const { element } = render({ nativeButton: row.nativeButton, onPressedChange }, true, row.tag)
    expect(fire(element, key('keydown', ' '))).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(fire(element, key('keyup', ' '))).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(element.getAttribute('aria-pressed')).toBe('true')
  })

  it('presses a non-native button outside a composite on Space key up', () => {
    const onPressedChange = vi.fn()
    const { element } = render({ nativeButton: false, onPressedChange }, false, 'span')
    fire(element, key('keydown', ' '))
    expect(onPressedChange).not.toHaveBeenCalled()
    fire(element, key('keyup', ' '))
    expect(onPressedChange).toHaveBeenCalledTimes(1)
  })

  it('does not press a disabled toggle in a composite', () => {
    const onPressedChange = vi.fn()
    const { element } = render(
      { nativeButton: false, disabled: true, onPressedChange },
      true,
      'span',
    )
    expect(fire(element, key('keydown', ' '))).toBe(false)
    fire(element, key('keyup', ' '))
    fire(element, new MouseEvent('click', { bubbles: true, cancelable: true }))
    expect(onPressedChange).not.toHaveBeenCalled()
  })

  it('leaves Space from a descendant alone', () => {
    const onPressedChange = vi.fn()
    const { element } = render({ nativeButton: false, onPressedChange }, true, 'span')
    const child = document.createElement('input')
    element.append(child)
    expect(fire(child, key('keydown', ' '))).toBe(false)
    expect(onPressedChange).not.toHaveBeenCalled()
  })

  it('lets the Toolbar item on its element publish its metadata, whichever registers first', async () => {
    const { createRovingFocus } = await import('../../src/roving-focus')
    const { toggleGroupPrimitive } = await import('../../src/toggle-group')
    const host = k.testHost.host()
    const roving = createRovingFocus(() => ({}))
    unmounts.push(roving.attachRoot(document.body), () => roving.dispose())
    const group = k.kernel.createInstance(toggleGroupPrimitive, { host, options: {} })
    group.api.setToolbar(true, false, roving)
    const instance = k.kernel.createInstance(toggle.togglePrimitive, {
      host,
      options: { disabled: true, value: 'a' },
    })
    instance.api.setGroup(group)
    const part = mount(instance, 'root', { tag: 'button' })
    unmounts.push(part.unmount)
    await Promise.resolve()
    expect(roving.map.get(part.element)).toMatchObject({ disabled: true })
    unmounts.push(roving.register(part.element, { metadata: { focusableWhenDisabled: true } }))
    expect(roving.map.get(part.element)).toMatchObject({ focusableWhenDisabled: true })
  })
})
