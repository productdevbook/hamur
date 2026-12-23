// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { parseStyleText } from '@hamur/ui-core'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadSlider() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/slider')
  return { ...k, kernel, ...module }
}

const isJSDOM = /jsdom/.test(navigator.userAgent)

const key = (name: string) =>
  new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })

describe('sliderPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadSlider>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSlider()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.sliderPrimitive, { host: s.testHost.host(env), options })

  /** The parts nested as a slider renders them, one thumb per entry of `thumbs`. */
  const dom = (
    instance: ReturnType<typeof create>,
    thumbs: Record<string, unknown>[] = [{ key: 'only' }],
  ) => {
    const root = mount(instance, 'root', { tag: 'div' })
    const value = mount(instance, 'value', { tag: 'output' })
    const control = mount(instance, 'control', { tag: 'div' })
    const track = mount(instance, 'track', { tag: 'div' })
    const indicator = mount(instance, 'indicator', { tag: 'div' })
    root.element.append(value.element, control.element)
    control.element.append(track.element)
    track.element.append(indicator.element)
    const parts = thumbs.map((props) => {
      const thumb = mount(instance, 'thumb', { tag: 'div', props })
      const input = mount(instance, 'input', {
        tag: 'input',
        props: { ...props, id: `input-${String(props.key)}` },
      })
      thumb.element.append(input.element)
      track.element.append(thumb.element)
      return { thumb, input }
    })
    const all = [
      root,
      value,
      control,
      track,
      indicator,
      ...parts.flatMap((p) => [p.thumb, p.input]),
    ]
    unmounts.push(...all.map((part) => part.unmount))
    return { root, value, control, track, indicator, thumbs: parts, all }
  }

  it('has the seven parts and the thumbs` inputs, with the Field from `fieldControl`', () => {
    expect(s.sliderTags).toEqual({
      root: 'div',
      label: 'div',
      value: 'output',
      control: 'div',
      track: 'div',
      thumb: 'div',
      input: 'input',
      indicator: 'div',
    })
    const { root, thumb, input, value } = s.sliderPrimitive.slots
    expect(root.names).toEqual(
      expect.arrayContaining([
        'role',
        'id',
        'aria-labelledby',
        'data-orientation',
        'data-dragging',
      ]),
    )
    expect(value.names).toEqual(expect.arrayContaining(['aria-live', 'for']))
    expect(Object.keys(thumb.props)).toEqual(['key', 'index', 'disabled'])
    expect(Object.keys(input.props)).toEqual([
      'key',
      'index',
      'disabled',
      'aria-label',
      'getAriaLabel',
      'aria-valuetext',
      'getAriaValueText',
    ])
    expect(input.names).toEqual(
      expect.arrayContaining(['aria-valuenow', 'aria-valuetext', 'type', 'value', 'name', 'form']),
    )
    expect(Object.keys(s.sliderPrimitive.capabilities)).toEqual(['fieldControl'])
  })

  it.each([
    { name: 'a single value', defaultValue: 30, thumbs: [{}], values: ['30'] },
    {
      name: 'a range with indexed thumbs',
      defaultValue: [60, 20],
      thumbs: [
        { key: 0, index: 0 },
        { key: 1, index: 1 },
      ],
      values: ['20', '60'],
    },
    {
      name: 'a range of thumbs without an index',
      defaultValue: [20, 60],
      thumbs: [{ key: 'a' }, { key: 'b' }],
      values: ['', ''],
    },
  ])('renders $name on the server', ({ defaultValue, thumbs, values }) => {
    const instance = create({ defaultValue }, 'server')
    const root = s.testHost.render(instance, 'root')
    expect(root.result.attrs.role).toBe('group')
    expect(root.result.attrs['data-orientation']).toBe('horizontal')
    const inputs = thumbs.map((props) => s.testHost.render(instance, 'input', props))
    expect(inputs.map((input) => input.result.attrs.value)).toEqual(values)
    expect(inputs[0].result.attrs.type).toBe('range')
    expect(inputs[0].result.attrs.min).toBe('0')
    expect(inputs[0].result.attrs.max).toBe('100')
    const thumb = s.testHost.render(instance, 'thumb', thumbs[0])
    expect(thumb.result.attrs['data-index']).toBe(values[0] === '' ? '-1' : '0')
  })

  it.each([
    { name: 'one value', options: { defaultValue: 30 }, start: '0%', end: '30%' },
    {
      name: 'a range on its own scale',
      options: { defaultValue: [260, 80], min: 0, max: 400 },
      start: '20%',
      end: '65%',
    },
    {
      name: 'edge alignment, which is not measured for them',
      options: { defaultValue: [20, 60], thumbAlignment: 'edge' },
      start: '20%',
      end: '60%',
    },
  ])('puts the range on the root on the server for $name', ({ options, start, end }) => {
    const root = s.testHost.render(create(options, 'server'), 'root')
    expect(parseStyleText(root.result.attrs.style ?? '')).toEqual({
      '--slider-range-start': start,
      '--slider-range-end': end,
    })
  })

  describe('the range on the root', () => {
    const rangeOf = (element: Element) => {
      const { style } = element as HTMLElement
      return [
        style.getPropertyValue('--slider-range-start'),
        style.getPropertyValue('--slider-range-end'),
      ]
    }
    const indexed = [
      { key: 0, index: 0 },
      { key: 1, index: 1 },
    ]

    it('follows the keyboard', () => {
      const { root, thumbs } = dom(create({ defaultValue: [20, 60] }), indexed)
      expect(rangeOf(root.element)).toEqual(['20%', '60%'])
      thumbs[0].input.element.dispatchEvent(key('ArrowRight'))
      expect(rangeOf(root.element)).toEqual(['21%', '60%'])
      thumbs[1].input.element.dispatchEvent(key('End'))
      expect(rangeOf(root.element)).toEqual(['21%', '100%'])
    })

    it('follows a controlled value, not a change the owner drops', () => {
      const onValueChange = vi.fn()
      const instance = create({ value: [20, 60], onValueChange })
      const { root, thumbs } = dom(instance, indexed)
      thumbs[0].input.element.dispatchEvent(key('ArrowRight'))
      expect(onValueChange.mock.calls[0][0]).toEqual([21, 60])
      expect(rangeOf(root.element)).toEqual(['20%', '60%'])
      instance.update({ value: [30, 90], onValueChange })
      expect(rangeOf(root.element)).toEqual(['30%', '90%'])
    })

    it('follows `min` and `max`', () => {
      const instance = create({ value: [20, 60] })
      const { root } = dom(instance, indexed)
      expect(rangeOf(root.element)).toEqual(['20%', '60%'])
      instance.update({ value: [20, 60], min: 20, max: 100 })
      expect(rangeOf(root.element)).toEqual(['0%', '50%'])
    })
  })

  it('names the inputs by the Label rendered before them on the server', () => {
    const instance = create({ defaultValue: [20, 60], id: 'volume' }, 'server')
    const attrs = (slot: 'root' | 'label' | 'input', props?: Record<string, unknown>) =>
      s.testHost.render(instance, slot, props).result.attrs
    const thumbs = [
      { key: 0, index: 0 },
      { key: 1, index: 1 },
    ]
    expect(attrs('root')['aria-labelledby']).toBe(undefined)
    expect(attrs('input', thumbs[0])['aria-labelledby']).toBe(undefined)
    expect(attrs('label').id).toBe('volume-label')
    for (const thumb of thumbs) {
      expect(attrs('input', thumb)['aria-labelledby']).toBe('volume-label')
      expect(attrs('input', { ...thumb, 'aria-label': 'Start' })['aria-labelledby']).toBe(undefined)
    }
  })

  it('steps on a key press, reporting the keyboard and the thumb, and commits', () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const instance = create({ defaultValue: 10, onValueChange, onValueCommitted })
    const { thumbs } = dom(instance)
    const input = thumbs[0].input.element as HTMLInputElement
    expect(input.getAttribute('aria-valuenow')).toBe('10')
    input.dispatchEvent(key('ArrowRight'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(11)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueChange.mock.calls[0][1].activeThumbIndex).toBe(0)
    expect(onValueChange.mock.calls[0][1].event.target).toEqual({ value: 11, name: undefined })
    expect(onValueCommitted.mock.calls[0][0]).toBe(11)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('keyboard')
    expect(input.getAttribute('aria-valuenow')).toBe('11')
    input.dispatchEvent(key('End'))
    expect(instance.state.value).toBe(100)
  })

  it('keeps the value when `onValueChange` cancels, and ignores a key once prevented', () => {
    const onValueCommitted = vi.fn()
    const instance = create({
      defaultValue: 10,
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      onValueCommitted,
    })
    const { thumbs } = dom(instance)
    thumbs[0].input.element.dispatchEvent(key('ArrowRight'))
    expect(instance.state.value).toBe(10)
    expect(onValueCommitted).not.toHaveBeenCalled()
    const other = create({ defaultValue: 10 })
    const parts = dom(other)
    const event = key('ArrowRight')
    event.preventDefault()
    parts.thumbs[0].input.element.dispatchEvent(event)
    expect(other.state.value).toBe(10)
  })

  it('orders thumbs without an index by the document, naming their inputs in the output', () => {
    const instance = create({ defaultValue: [20, 60] })
    const { thumbs, value } = dom(instance, [{ key: 'a' }, { key: 'b' }])
    expect(thumbs.map((t) => t.thumb.element.getAttribute('data-index'))).toEqual(['0', '1'])
    expect(thumbs.map((t) => t.input.element.getAttribute('value'))).toEqual(['20', '60'])
    expect(value.element.getAttribute('for')).toBe(thumbs.map((t) => t.input.element.id).join(' '))
    thumbs[1].input.element.dispatchEvent(key('Home'))
    expect(instance.state.value).toEqual([20, 20])
  })

  it('applies a change of the input with the input-change reason', () => {
    const onValueChange = vi.fn()
    const instance = create({ defaultValue: 10, onValueChange })
    const { thumbs } = dom(instance)
    const input = thumbs[0].input.element as HTMLInputElement
    input.value = '40'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(onValueChange.mock.calls[0][0]).toBe(40)
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
  })

  // In a browser the key step focuses the input, and the focus after it changes nothing.
  it.skipIf(!isJSDOM)(
    'evaluates each part once per key step, and each but the input once per focus',
    () => {
      const instance = create({ defaultValue: 10 })
      const { all, thumbs } = dom(instance)
      const counts = () => all.map((part) => part.renders)
      const before = counts()
      thumbs[0].input.element.dispatchEvent(key('ArrowRight'))
      expect(counts()).toEqual(before.map((n) => n + 1))
      thumbs[0].input.element.dispatchEvent(new FocusEvent('focus'))
      expect(instance.state.active).toBe(0)
      expect(counts()).toEqual(before.map((n, at) => n + (at === all.length - 1 ? 1 : 2)))
    },
  )
})
