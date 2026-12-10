// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadSignaturePad() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/signature-pad')
  return { ...k, kernel, ...module }
}

const STROKE = {
  points: [
    { x: 10, y: 20, pressure: 0.5 },
    { x: 40, y: 25, pressure: 0.6 },
  ],
  pointerType: 'mouse' as const,
}

describe('signaturePadPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadSignaturePad>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSignaturePad()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted.element
  }
  const render = (options: Record<string, unknown> = {}) => {
    const instance = s.kernel.createInstance(s.signaturePadPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const root = part(instance, 'root', { tag: 'div' })
    const control = part(instance, 'control', {
      tag: 'div',
      props: { 'aria-label': 'Signature' },
      container: () => root,
    })
    const stateText = part(instance, 'stateText', { tag: 'span', container: () => control })
    const clear = part(instance, 'clear', { tag: 'button', container: () => root })
    const undo = part(instance, 'undo', { tag: 'button', container: () => root })
    const input = part(instance, 'hiddenInput', {
      tag: 'input',
      container: () => root,
    }) as HTMLInputElement
    return { instance, root, control, stateText, clear, undo, input }
  }

  it('renders the Control as an application described by its state text', () => {
    const { instance, control, stateText } = render()
    expect(control.getAttribute('role')).toBe('application')
    expect(control.getAttribute('aria-roledescription')).toBe('signature pad')
    expect(control.getAttribute('tabindex')).toBe('0')
    expect(control.getAttribute('aria-describedby')).toBe(stateText.id)
    expect(control.hasAttribute('data-empty')).toBe(true)
    expect(s.getSignaturePadControlText(instance.state as never, instance.options as never)).toBe(
      'Empty',
    )
  })

  it('leaves Clear and Undo aria-disabled while there is nothing to do', () => {
    const { clear, undo } = render()
    expect(clear.getAttribute('aria-disabled')).toBe('true')
    expect(clear.hasAttribute('data-disabled')).toBe(true)
    expect(undo.getAttribute('aria-disabled')).toBe('true')
  })

  it('clears the strokes with Clear and takes the Clear back with Undo', () => {
    const changes: [unknown, string][] = []
    const { control, clear, undo } = render({
      defaultValue: [STROKE],
      onValueChange: (value: unknown, details: { reason: string }) =>
        changes.push([value, details.reason]),
    })
    expect(clear.hasAttribute('aria-disabled')).toBe(false)
    expect(control.hasAttribute('data-filled')).toBe(true)
    clear.click()
    expect(changes).toEqual([[[], 'clear-press']])
    expect(control.hasAttribute('data-empty')).toBe(true)
    expect(undo.hasAttribute('aria-disabled')).toBe(false)
    undo.click()
    expect(changes[1]).toEqual([[STROKE], 'undo-press'])
    expect(control.hasAttribute('data-filled')).toBe(true)
  })

  it('keeps its own strokes when the controlled value is refused', () => {
    const { control, clear } = render({
      defaultValue: [STROKE],
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    clear.click()
    expect(control.hasAttribute('data-filled')).toBe(true)
  })

  it('submits the strokes as JSON with format json, and nothing while disabled', () => {
    const { control, input } = render({ defaultValue: [STROKE], format: 'json', disabled: true })
    expect(JSON.parse(input.getAttribute('value')!)).toEqual([STROKE])
    expect(input.hasAttribute('disabled')).toBe(true)
    expect(control.getAttribute('aria-disabled')).toBe('true')
    expect(control.hasAttribute('tabindex')).toBe(false)
  })

  it('treats a value that is not an array of strokes as no strokes', () => {
    const { control } = render({ value: 'data:image/png;base64,' })
    expect(control.hasAttribute('data-empty')).toBe(true)
  })
})
