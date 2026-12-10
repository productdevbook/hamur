// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadAngleSlider() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/angle-slider')
  return { ...k, kernel, ...module }
}

describe('angleSliderPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadAngleSlider>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadAngleSlider()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const render = (options: Record<string, unknown> = {}, markers: number[] = []) => {
    const instance = s.kernel.createInstance(s.angleSliderPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const root = part(instance, 'root', { tag: 'div' }).element
    const thumb = part(instance, 'thumb', { tag: 'div', container: () => root }).element
    const input = part(instance, 'input', {
      tag: 'input',
      props: { 'aria-label': 'Rotation' },
      container: () => thumb,
    }).element as HTMLInputElement
    const marks = markers.map(
      (value) =>
        part(instance, 'marker', { tag: 'div', props: { value }, container: () => root }).element,
    )
    return { instance, root, thumb, input, marks }
  }

  it('renders a group with one range input over a turn', () => {
    const { root, input } = render({ defaultValue: 90, step: 15 })
    expect(root.getAttribute('role')).toBe('group')
    expect(root.style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
    expect(input.getAttribute('type')).toBe('range')
    expect(input.getAttribute('min')).toBe('0')
    expect(input.getAttribute('max')).toBe('345')
    expect(input.getAttribute('aria-valuenow')).toBe('90')
    expect(input.getAttribute('aria-label')).toBe('Rotation')
  })

  it('normalises the value into the turn and to the nearest position', () => {
    const { input } = render({ defaultValue: -50, step: 15 })
    expect(input.getAttribute('aria-valuenow')).toBe('315')
  })

  it('changes and commits the value with the arrow keys, wrapping at 0', () => {
    const changes: [number, string][] = []
    const commits: number[] = []
    const { input } = render({
      defaultValue: 0,
      onValueChange: (value: number, details: { reason: string }) =>
        changes.push([value, details.reason]),
      onValueCommitted: (value: number) => commits.push(value),
    })
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(changes).toEqual([[359, 'keyboard']])
    expect(commits).toEqual([359])
    expect(input.getAttribute('aria-valuenow')).toBe('359')
  })

  it('marks the markers on the arc to the value filled and the one at it active', () => {
    const { marks } = render({ defaultValue: 90 }, [0, 90, 180])
    expect(marks.map((mark) => mark.hasAttribute('data-filled'))).toEqual([true, true, false])
    expect(marks.map((mark) => mark.hasAttribute('data-active'))).toEqual([false, true, false])
    expect(marks[1].getAttribute('aria-hidden')).toBe('true')
  })

  it('disables the input and writes data-disabled on the parts', () => {
    const { root, thumb, input } = render({ disabled: true })
    expect(input.hasAttribute('disabled')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(thumb.hasAttribute('data-disabled')).toBe(true)
  })
})
