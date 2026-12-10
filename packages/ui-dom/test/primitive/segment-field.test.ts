// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const type = (element: Element, data: string) =>
  element.dispatchEvent(
    new InputEvent('beforeinput', {
      data,
      inputType: 'insertText',
      cancelable: true,
      bubbles: true,
    }),
  )

const editable = (segments: Element[]) => segments.filter((el) => el.tagName === 'INPUT')

describe('the segment field primitives in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let dom: {
    date: typeof import('../../src/date-field')
    time: typeof import('../../src/time-field')
    month: typeof import('../../src/month-field')
    year: typeof import('../../src/year-field')
    layer: typeof import('../../src/segment-field')
  }
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    dom = {
      date: await import('../../src/date-field'),
      time: await import('../../src/time-field'),
      month: await import('../../src/month-field'),
      year: await import('../../src/year-field'),
      layer: await import('../../src/segment-field'),
    }
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  /** A Root, its Input with one Segment per segment of the model, a Clear and the hidden input. */
  const field = (primitive: unknown, options: Record<string, unknown> = {}) => {
    const instance = k.kernel.createInstance(primitive as never, {
      host: k.testHost.host(),
      options: { 'aria-label': 'When', ...options },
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
    const root = render('root', 'div', {})
    const input = render('input', 'div', {}, root)
    const model = dom.layer.segmentFieldModel(instance.state, instance.options)
    const segments = model.segments.map((segment) =>
      render(
        'segment',
        segment.editable ? 'input' : 'span',
        { key: segment.index, segment },
        input,
      ),
    )
    const clear = render('clear', 'button', {}, root)
    const hidden = render('hiddenInput', 'input', {})
    return { instance, root, segments, clear, hidden }
  }

  it('renders a group with one spinbutton per editable segment and hidden literals', async () => {
    const { root, segments } = field(dom.date.dateFieldPrimitive)
    await flush()
    expect(root.getAttribute('role')).toBe('group')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(editable(segments).map((el) => el.getAttribute('data-type'))).toEqual([
      'month',
      'day',
      'year',
    ])
    expect(editable(segments).every((el) => el.getAttribute('role') === 'spinbutton')).toBe(true)
    const literal = segments.find((el) => el.tagName === 'SPAN')!
    expect(literal.getAttribute('aria-hidden')).toBe('true')
  })

  it('commits a typed date with reason type and mirrors it into the hidden input', async () => {
    const onValueChange = vi.fn()
    const { segments, hidden, root } = field(dom.date.dateFieldPrimitive, { onValueChange })
    await flush()
    const [month, day, year] = editable(segments)
    expect(hidden.getAttribute('value')).toBe('')
    type(month, '3')
    type(day, '7')
    for (const digit of '2026') type(year, digit)
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('2026-03-07')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('type')
    await flush()
    expect(hidden.getAttribute('type')).toBe('date')
    expect(hidden.getAttribute('value')).toBe('2026-03-07')
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('clears the value from Clear with reason clear, and not while readOnly', async () => {
    const onValueChange = vi.fn()
    const { clear } = field(dom.time.timeFieldPrimitive, {
      defaultValue: '14:30',
      onValueChange,
      readOnly: true,
    })
    await flush()
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    ;(clear as HTMLButtonElement).click()
    expect(onValueChange).not.toHaveBeenCalled()
    const editableField = field(dom.time.timeFieldPrimitive, {
      defaultValue: '14:30',
      onValueChange,
    })
    await flush()
    expect(editableField.clear.hasAttribute('data-empty')).toBe(false)
    ;(editableField.clear as HTMLButtonElement).click()
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
  })

  it('renders the hidden input of each unit kind with its native type and bounds', async () => {
    const month = field(dom.month.monthFieldPrimitive, { defaultValue: '2026-11', min: '2026-01' })
    const year = field(dom.year.yearFieldPrimitive, { defaultValue: '0999', max: '2000' })
    await flush()
    expect(month.hidden.getAttribute('type')).toBe('month')
    expect(month.hidden.getAttribute('value')).toBe('2026-11')
    expect(month.hidden.getAttribute('min')).toBe('2026-01')
    expect(year.hidden.getAttribute('type')).toBe('number')
    expect(year.hidden.getAttribute('max')).toBe('2000')
    expect(year.hidden.getAttribute('step')).toBe('1')
  })

  it('releases a segment on unbind: typing into it after unmount changes nothing', async () => {
    const onValueChange = vi.fn()
    const { segments } = field(dom.year.yearFieldPrimitive, { onValueChange })
    await flush()
    const [segment] = editable(segments)
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    for (const digit of '2026') type(segment, digit)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('marks the segments invalid and leaves the group without aria-invalid', async () => {
    const { root, segments } = field(dom.date.dateFieldPrimitive, { invalid: true })
    await flush()
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(root.hasAttribute('data-invalid')).toBe(true)
    expect(editable(segments).every((el) => el.getAttribute('aria-invalid') === 'true')).toBe(true)
  })
})
