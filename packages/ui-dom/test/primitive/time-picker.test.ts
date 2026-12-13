// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))

describe('the time picker primitives in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let dom: {
    single: typeof import('../../src/time-picker')
    range: typeof import('../../src/time-range-picker')
    layer: typeof import('../../src/time-picker-primitive')
  }
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    dom = {
      single: await import('../../src/time-picker'),
      range: await import('../../src/time-range-picker'),
      layer: await import('../../src/time-picker-primitive'),
    }
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (primitive: unknown, options: Record<string, unknown>) => {
    const setOpen = vi.fn()
    const instance = k.kernel.createInstance(primitive as never, {
      host: k.testHost.host(),
      options: {
        locale: 'en-GB',
        now: '10:10',
        open: true,
        popover: { getPopup: () => null, setOpen },
        ...options,
      },
    })
    const render = (
      slot: string,
      props: Record<string, unknown> = {},
      container?: () => Element | null,
    ) => {
      const part = mount(instance as never, slot, { tag: 'div', props, container })
      unmounts.push(part.unmount)
      return part.element
    }
    const listView = (props: Record<string, unknown> = {}) =>
      dom.layer.getTimePickerListView(instance.state, instance.options, props)
    const columnView = (type: 'hour' | 'minute') =>
      dom.layer.getTimePickerColumnView(instance.state, instance.options, type)
    const renderOptions = (listbox: Element, view: { options: { key: string }[] }) =>
      view.options.map((option) =>
        render('option', { option, key: option.key, id: `option-${option.key}` }, () => listbox),
      )
    return { instance, render, setOpen, listView, columnView, renderOptions }
  }

  it('renders the List as a listbox of times with a roving tab stop', async () => {
    const { render, listView, renderOptions } = create(dom.single.timePickerPrimitive, {
      defaultValue: '09:30',
      min: '09:00',
      max: '10:00',
    })
    const list = render('list', { step: 1800 })
    const options = renderOptions(list, listView({ step: 1800 }))
    await flush()
    expect(list.getAttribute('role')).toBe('listbox')
    expect(list.getAttribute('aria-label')).toBe('Times')
    expect(list.getAttribute('aria-orientation')).toBe('vertical')
    expect(options.map((option) => option.getAttribute('data-value'))).toEqual([
      '09:00',
      '09:30',
      '10:00',
    ])
    expect(options.map((option) => option.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(options.map((option) => option.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
  })

  it('picks a time from the List and closes the popup', async () => {
    const onValueChange = vi.fn()
    const { render, setOpen, listView, renderOptions } = create(dom.single.timePickerPrimitive, {
      onValueChange,
    })
    const list = render('list')
    const options = renderOptions(list, listView())
    await flush()
    expect(setOpen).not.toHaveBeenCalled()
    options[19]!.click()
    await flush()
    expect(onValueChange.mock.calls[0]![0]).toBe('09:30')
    expect(setOpen.mock.calls[0]![0]).toBe(false)
  })

  it('moves focus with the arrow keys, skipping unavailable times', async () => {
    const { render, listView, renderOptions } = create(dom.single.timePickerPrimitive, {
      isTimeUnavailable: (time: string) => time === '11:00',
    })
    const list = render('list', { step: 3600 })
    const options = renderOptions(list, listView({ step: 3600 }))
    await flush()
    options[10]!.focus()
    expect(document.activeElement).toBe(options[10])
    options[10]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(document.activeElement).toBe(options[12])
  })

  it('starts on the first allowed time at or after now', async () => {
    const { listView } = create(dom.single.timePickerPrimitive, {})
    expect(listView({ step: 3600 }).options.find((option) => option.highlighted)?.key).toBe('11:00')
  })

  it('renders only the Columns the field shows, named by their unit', async () => {
    const { render } = create(dom.single.timePickerPrimitive, {})
    const hour = render('column', { type: 'hour' })
    const period = render('column', { type: 'dayPeriod' })
    await flush()
    expect(hour.isConnected).toBe(true)
    expect(hour.getAttribute('role')).toBe('listbox')
    expect(hour.getAttribute('aria-label')).toBe('Hours')
    expect(period.isConnected).toBe(false)
  })

  it('sets a part from a Column and moves focus to the next Column', async () => {
    const { render, columnView, renderOptions } = create(dom.single.timePickerPrimitive, {})
    const columns = render('columns')
    const hour = render('column', { type: 'hour' }, () => columns)
    const minute = render('column', { type: 'minute' }, () => columns)
    const hours = renderOptions(hour, columnView('hour'))
    renderOptions(minute, columnView('minute'))
    await flush()
    expect(columns.getAttribute('role')).toBe('group')
    expect(columnView('hour').options.some((option) => option.selected)).toBe(false)
    hours[14]!.click()
    await frame()
    expect(columnView('hour').options.find((option) => option.selected)?.key).toBe('14')
    expect(document.activeElement?.closest('[role="listbox"]')).toBe(minute)
  })

  it('picks a range from the List: the start, then an end after it', async () => {
    const onValueChange = vi.fn()
    const { render, setOpen, listView, renderOptions } = create(
      dom.range.timeRangePickerPrimitive,
      { onValueChange },
    )
    const list = render('list', { step: 3600 })
    renderOptions(list, listView({ step: 3600 }))[9]!.click()
    await flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(setOpen).not.toHaveBeenCalled()
    const ends = listView({ step: 3600 })
    expect(ends.options[0]?.key).toBe('10:00')
    list.innerHTML = ''
    renderOptions(list, ends)[7]!.click()
    await flush()
    expect(onValueChange.mock.calls[0]![0]).toEqual({ start: '09:00', end: '17:00' })
    expect(setOpen.mock.calls[0]![0]).toBe(false)
  })
})
