// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const type = (element: Element, text: string) => {
  for (const data of text) {
    ;(element.ownerDocument.activeElement ?? element).dispatchEvent(
      new InputEvent('beforeinput', {
        data,
        inputType: 'insertText',
        cancelable: true,
        bubbles: true,
      }),
    )
  }
}

const press = (element: Element, key: string) =>
  element.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true }))

const paste = (element: Element, text: string) => {
  const event = new Event('paste', { cancelable: true, bubbles: true })
  Object.assign(event, { clipboardData: { getData: () => text } })
  element.dispatchEvent(event)
}

describe('durationFieldPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let duration: typeof import('../../src/duration-field')
  let layer: typeof import('../../src/segment-field')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    duration = await import('../../src/duration-field')
    layer = await import('../../src/segment-field')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  /** A Root, its Input with one Segment per segment of the model, a Clear and the hidden input. */
  const field = async (options: Record<string, unknown> = {}, container?: Element) => {
    const onValueChange = vi.fn()
    const instance = k.kernel.createInstance(duration.durationFieldPrimitive as never, {
      host: k.testHost.host(),
      options: { 'aria-label': 'Length', onValueChange, ...options },
    })
    const render = (
      slot: string,
      tag: string,
      props: Record<string, unknown>,
      parent?: Element,
    ) => {
      const part = mount(instance as never, slot, { tag, props, container: () => parent })
      unmounts.push(part.unmount)
      return part.element
    }
    const root = render('root', 'div', {}, container)
    const input = render('input', 'div', {}, root)
    const model = () => layer.segmentFieldModel(instance.state, instance.options)
    /** What a renderer does after each render: the hidden input's value and validity. */
    const rendered = async () => {
      await flush()
      ;(
        instance.api as unknown as import('../../src/segment-field').SegmentFieldApi
      ).controller.flush()
    }
    const segments: Record<string, HTMLInputElement> = {}
    for (const segment of model().segments) {
      const element = render(
        'segment',
        segment.editable ? 'input' : 'span',
        { key: segment.index, segment },
        input,
      )
      if (segment.editable) segments[segment.type] = element as HTMLInputElement
    }
    const clear = render('clear', 'button', {}, root) as HTMLButtonElement
    const hidden = render('hiddenInput', 'input', {}, container) as HTMLInputElement
    const outside = document.createElement('button')
    document.body.append(outside)
    await flush()
    const changes = () =>
      onValueChange.mock.calls.map(([value, details]) => [value, details.reason])
    return { root, segments, clear, hidden, outside, changes, model, rendered }
  }

  it('reports one value typed across the segments', async () => {
    const { segments, hidden, root, changes } = await field()
    expect(root.hasAttribute('data-empty')).toBe(true)
    segments.hour.focus()
    type(segments.hour, '1:30')
    expect(document.activeElement).toBe(segments.minute)
    expect(changes()).toEqual([
      ['PT1H', 'type'],
      ['PT1H30M', 'type'],
    ])
    await flush()
    expect(hidden.type).toBe('text')
    expect(hidden.value).toBe('PT1H30M')
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('counts an empty segment as 0 and shows it only when focus leaves the field', async () => {
    const { segments, root, outside, changes } = await field()
    segments.minute.focus()
    type(segments.minute, '30')
    expect(changes()).toEqual([['PT30M', 'type']])
    segments.hour.focus()
    expect(segments.hour.value).toBe('')
    expect(root.hasAttribute('data-incomplete')).toBe(false)
    outside.focus()
    expect(segments.hour.value).toBe('0')
    expect(segments.hour.getAttribute('aria-valuenow')).toBe('0')
    expect(segments.minute.value).toBe('30')
    expect(changes()).toHaveLength(1)
  })

  it('is null once every segment is cleared, with focus moving between them', async () => {
    const { segments, outside, changes } = await field({ defaultValue: 'PT10H30M' })
    segments.hour.focus()
    press(segments.hour, 'Delete')
    press(segments.hour, 'ArrowRight')
    expect(document.activeElement).toBe(segments.minute)
    press(segments.minute, 'Delete')
    expect(changes()).toEqual([
      ['PT30M', 'clear'],
      [null, 'clear'],
    ])
    outside.focus()
    expect(segments.hour.value).toBe('')
    expect(segments.minute.value).toBe('')
  })

  it('reports the digits of a segment that is not complete when it loses focus', async () => {
    const { segments, outside, changes } = await field()
    segments.hour.focus()
    type(segments.hour, '7')
    expect(changes()).toEqual([])
    outside.focus()
    expect(changes()).toEqual([['PT7H', 'blur']])
    expect(segments.minute.value).toBe('00')
  })

  it('steps by the keys: lower segments wrap without carry, the top one stops', async () => {
    const { segments, changes } = await field({ defaultValue: 'PT23H59M', max: 'PT24H' })
    segments.minute.focus()
    press(segments.minute, 'ArrowUp')
    press(segments.minute, 'PageUp')
    press(segments.hour, 'PageUp')
    press(segments.hour, 'ArrowUp')
    press(segments.hour, 'Home')
    press(segments.hour, 'End')
    press(segments.minute, 'End')
    expect(changes()).toEqual([
      ['PT23H', 'step'],
      ['PT23H15M', 'step'],
      ['PT24H15M', 'step'],
      ['PT15M', 'step'],
      ['PT24H15M', 'step'],
      ['PT24H59M', 'step'],
    ])
  })

  it('pastes a duration string, a set of numbers, or digits into the focused segment', async () => {
    const { segments, changes } = await field()
    segments.hour.focus()
    paste(segments.hour, 'PT90M')
    paste(segments.hour, '2:15')
    paste(segments.hour, '3h 5m')
    segments.minute.focus()
    paste(segments.minute, '90')
    expect(changes()).toEqual([
      ['PT1H30M', 'paste'],
      ['PT2H15M', 'paste'],
      ['PT2H9M', 'type'],
    ])
  })

  it('keeps the seconds of a pasted duration until the next edit', async () => {
    const { segments, hidden, changes } = await field()
    segments.minute.focus()
    paste(segments.minute, 'PT45S')
    expect(changes()).toEqual([['PT45S', 'paste']])
    await flush()
    expect(hidden.value).toBe('PT45S')
    press(segments.minute, 'ArrowUp')
    expect(changes().at(-1)).toEqual(['PT1M', 'step'])
  })

  it('ignores a pasted number too large for a single segment', async () => {
    const { segments, changes } = await field({ largestUnit: 'minutes', max: 'PT90M' })
    segments.minute.focus()
    paste(segments.minute, '120')
    expect(changes()).toEqual([])
    expect(segments.minute.value).toBe('')
    paste(segments.minute, '80')
    expect(changes()).toEqual([['PT80M', 'paste']])
  })

  it('takes a separator typed after a full segment as the move it already made', async () => {
    const { segments, changes } = await field({
      defaultValue: 'PT1H10M20S',
      max: 'PT24H',
      granularity: 'second',
    })
    segments.hour.focus()
    type(segments.hour, '12:30:45')
    expect(changes().at(-1)).toEqual(['PT12H30M45S', 'type'])
  })

  it('moves on for each separator typed after a segment that was not full', async () => {
    const { segments } = await field({ defaultValue: 'PT1H10M20S', granularity: 'second' })
    segments.hour.focus()
    type(segments.hour, '2:')
    expect(document.activeElement).toBe(segments.minute)
    type(segments.minute, ':')
    expect(document.activeElement).toBe(segments.second)
  })

  it('warns about a step no segment can move by', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await field({ step: 900 })
    expect(warn).not.toHaveBeenCalled()
    await field({ step: 90 })
    expect(warn.mock.calls.flat().join(' ')).toContain('DurationField: `step` (90)')
  })

  it('does not echo an unbalanced controlled value, and balances it on the first edit', async () => {
    const { segments, outside, changes } = await field({ value: 'PT90M' })
    expect(segments.hour.getAttribute('value')).toBe('1')
    segments.minute.focus()
    outside.focus()
    expect(changes()).toEqual([])
    press(segments.minute, 'ArrowUp')
    expect(changes()).toEqual([['PT1H31M', 'step']])
  })

  it('keeps a precision finer than its segments until an edit', async () => {
    const { segments, hidden, outside, changes } = await field({ defaultValue: 'PT1H30M15S' })
    expect(hidden.value).toBe('PT1H30M15S')
    segments.minute.focus()
    type(segments.minute, 'x')
    outside.focus()
    expect(changes()).toEqual([])
    press(segments.minute, 'ArrowUp')
    expect(changes()).toEqual([['PT1H31M', 'step']])
  })

  it('names the segments and the unit in their value text', async () => {
    const { root, segments, model } = await field({ defaultValue: 'PT1H30M' })
    expect(root.getAttribute('role')).toBe('group')
    expect(model().valueText).toBe('1 hour, 30 minutes')
    expect(segments.hour.getAttribute('aria-label')).toBe('hour')
    expect(segments.hour.getAttribute('aria-valuemax')).toBe('999')
    expect(segments.minute.getAttribute('aria-valuetext')).toBe('30 minutes')
  })

  it('is invalid outside min and max, with the message on the hidden input', async () => {
    const { root, segments, hidden, rendered } = await field({
      defaultValue: 'PT1H',
      max: 'PT2H',
      labels: { outOfRange: 'At most 2 hours' },
    })
    expect(root.hasAttribute('data-invalid')).toBe(false)
    expect(hidden.validity.customError).toBe(false)
    segments.hour.focus()
    type(segments.hour, '3')
    await rendered()
    expect(root.hasAttribute('data-invalid')).toBe(true)
    expect(segments.hour.getAttribute('aria-invalid')).toBe('true')
    expect(hidden.validationMessage).toBe('At most 2 hours')
    expect(hidden.hasAttribute('max')).toBe(false)
  })

  it('is missing when required and empty', async () => {
    const { segments, hidden } = await field({ required: true })
    expect(hidden.validity.valueMissing).toBe(true)
    segments.minute.focus()
    type(segments.minute, '05')
    await flush()
    expect(hidden.validity.valueMissing).toBe(false)
  })

  it('submits the string and goes back to the default value on a form reset', async () => {
    const form = document.createElement('form')
    document.body.append(form)
    const { segments, changes } = await field({ name: 'length', defaultValue: 'PT1H' }, form)
    segments.minute.focus()
    type(segments.minute, '45')
    await flush()
    expect(new FormData(form).get('length')).toBe('PT1H45M')
    form.reset()
    await flush()
    await flush()
    expect(changes()).toEqual([
      ['PT1H45M', 'type'],
      ['PT1H', 'none'],
    ])
    expect(segments.minute.value).toBe('00')
    expect(new FormData(form).get('length')).toBe('PT1H')
  })

  it('clears from Clear, and no edit goes through while readOnly or disabled', async () => {
    const { clear, changes } = await field({ defaultValue: 'PT1H' })
    clear.click()
    expect(changes()).toEqual([[null, 'clear']])
    for (const option of ['readOnly', 'disabled']) {
      const locked = await field({ defaultValue: 'PT1H', [option]: true })
      press(locked.segments.hour, 'ArrowUp')
      paste(locked.segments.hour, 'PT5H')
      locked.clear.click()
      expect(locked.changes()).toEqual([])
    }
  })

  it('warns about a value that is not a duration', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await field({ value: 'P1M' })
    expect(warn.mock.calls.flat().join(' ')).toContain('DurationField: `value` must be')
  })

  it('takes no option of a value that can be incomplete or that starts from today', () => {
    const names = Object.keys(duration.durationFieldPrimitive.options)
    expect(names).toContain('autoAdvance')
    for (const name of ['onIncompleteChange', 'placeholderValue', 'today', 'timeZone']) {
      expect(names).not.toContain(name)
      expect(Object.keys(layer.segmentFieldOptions)).toContain(name)
    }
  })
})
