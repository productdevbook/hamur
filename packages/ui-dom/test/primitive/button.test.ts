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
const mouse = (type: string) => new MouseEvent(type, { bubbles: true, cancelable: true })

describe('buttonPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let buttonPrimitive: typeof import('../../../ui-core/src/button').buttonPrimitive
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    buttonPrimitive = (await import('../../../ui-core/src/button')).buttonPrimitive
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const render = (options: Record<string, unknown>, props: Record<string, unknown> = {}) => {
    const instance = k.kernel.createInstance(buttonPrimitive, { host: k.testHost.host(), options })
    const part = mount(instance, 'root', { tag: 'span', props })
    unmounts.push(part.unmount)
    return part.element
  }

  it.each([
    { name: 'disabled', disabled: true, prevented: true },
    { name: 'enabled', disabled: false, prevented: false },
  ])('prevents the default of a press and a pointer down only while $name', (row) => {
    const element = render({ nativeButton: false, disabled: row.disabled })
    expect(fire(element, mouse('click'))).toBe(row.prevented)
    expect(fire(element, mouse('pointerdown'))).toBe(row.prevented)
  })

  it.each([
    { name: 'focusable and disabled', focusableWhenDisabled: true, disabled: true, held: true },
    { name: 'focusable', focusableWhenDisabled: true, disabled: false, held: false },
    { name: 'disabled', focusableWhenDisabled: false, disabled: true, held: false },
  ])('prevents every key but Tab of a $name button: $held', (row) => {
    const element = render({ nativeButton: false, ...row })
    expect(fire(element, key('keydown', 'a'))).toBe(row.held)
    expect(fire(element, key('keydown', 'Tab'))).toBe(false)
  })

  it('clicks a non-native button on Enter and Space, and not while disabled', () => {
    const onClick = vi.fn()
    const element = render({ nativeButton: false }, { onClick })
    fire(element, key('keydown', 'Enter'))
    fire(element, key('keydown', ' '))
    fire(element, key('keyup', ' '))
    expect(onClick).toHaveBeenCalledTimes(2)
    const disabled = vi.fn()
    const other = render({ nativeButton: false, disabled: true }, { onClick: disabled })
    fire(other, key('keydown', 'Enter'))
    fire(other, key('keyup', ' '))
    fire(other, mouse('click'))
    expect(disabled).not.toHaveBeenCalled()
  })
})
