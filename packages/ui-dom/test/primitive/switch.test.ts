// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadSwitch() {
  const k = await loadKernel()
  const { switchPrimitive } = await import('../../../ui-core/src/switch')
  return { ...k, switchPrimitive }
}

describe('Switch through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadSwitch>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSwitch()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const setup = (options: Record<string, unknown> = {}) => {
    const instance = s.kernel.createInstance(s.switchPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const root = mount(instance, 'root')
    const input = mount(instance, 'input', { tag: 'input' })
    unmounts.push(root.unmount, input.unmount)
    return { instance, root: root.element, input: input.element as HTMLInputElement }
  }

  it('toggles when the root is clicked, through the hidden input', () => {
    const { root, input } = setup()
    const onClick = vi.fn()
    document.body.addEventListener('click', onClick)
    root.click()
    document.body.removeEventListener('click', onClick)
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(input.checked).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('toggles when the hidden input is clicked, as a wrapping label does', () => {
    const { root, input } = setup()
    input.click()
    expect(root.getAttribute('aria-checked')).toBe('true')
  })

  it('toggles on Space and Enter', () => {
    const { root } = setup()
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(root.getAttribute('aria-checked')).toBe('true')
    root.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    root.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }))
    expect(root.getAttribute('aria-checked')).toBe('false')
  })

  it('passes the click with its modifier keys as the change event', () => {
    const onCheckedChange = vi.fn()
    const { root } = setup({ onCheckedChange })
    root.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    expect(onCheckedChange.mock.calls[0][1].event.shiftKey).toBe(true)
  })

  it.each([{ name: 'disabled' }, { name: 'readOnly' }])(
    'ignores a click when $name, and the input stays off',
    ({ name }) => {
      const { root, input } = setup({ [name]: true })
      root.click()
      input.click()
      expect(root.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)
    },
  )

  it('sets the input back when the change is canceled', () => {
    const { root, input } = setup({
      onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    input.click()
    expect(input.checked).toBe(false)
    expect(root.getAttribute('aria-checked')).toBe('false')
  })

  it('moves focus from the hidden input to the root', () => {
    const { root, input } = setup()
    input.focus()
    expect(document.activeElement).toBe(root)
  })

  it('grows the unnamed input to 1px when it is invalid', () => {
    const { input } = setup({ required: true })
    expect(input.getAttribute('style')).toContain('width:0')
    input.dispatchEvent(new Event('invalid'))
    expect(input.style.width).toBe('1px')
    expect(input.style.height).toBe('1px')
  })
})
