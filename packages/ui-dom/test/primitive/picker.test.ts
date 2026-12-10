// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('the picker primitives in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let dom: {
    date: typeof import('../../src/date-picker')
    range: typeof import('../../src/date-range-picker')
    month: typeof import('../../src/month-picker')
    year: typeof import('../../src/year-range-picker')
  }
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    dom = {
      date: await import('../../src/date-picker'),
      range: await import('../../src/date-range-picker'),
      month: await import('../../src/month-picker'),
      year: await import('../../src/year-range-picker'),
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
        locale: 'en-US',
        today: '2026-11-07',
        open: true,
        popover: { getPopup: () => null, setOpen },
        ...options,
      },
    })
    const render = (slot: string, tag: string, props: Record<string, unknown> = {}) => {
      const part = mount(instance as never, slot, { tag, props })
      unmounts.push(part.unmount)
      return part.element
    }
    return { instance, render, setOpen }
  }

  it('picks a preset, marks it selected and closes the popup', async () => {
    const onValueChange = vi.fn()
    const { render, setOpen } = create(dom.date.datePickerPrimitive, { onValueChange })
    const preset = render('preset', 'button', { value: '2026-11-12' })
    await flush()
    expect(preset.hasAttribute('data-selected')).toBe(false)
    preset.click()
    await flush()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-12')
    expect(preset.hasAttribute('data-selected')).toBe(true)
    expect(setOpen.mock.calls[0][0]).toBe(false)
  })

  it('resolves a preset of today in the picker unit and disables it when read-only', async () => {
    const onValueChange = vi.fn()
    const { render } = create(dom.month.monthPickerPrimitive, { onValueChange, readOnly: true })
    const preset = render('preset', 'button', { value: 'today' })
    await flush()
    expect(preset.hasAttribute('data-disabled')).toBe(true)
    preset.click()
    await flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('renders a range Control as a group whose state follows the value', async () => {
    const { instance, render } = create(dom.range.dateRangePickerPrimitive, {
      'aria-label': 'Stay',
    })
    const control = render('control', 'div', { 'aria-label': 'Stay', id: 'stay' })
    const hidden = render('hiddenInput', 'input')
    await flush()
    expect(control.getAttribute('role')).toBe('group')
    expect(control.getAttribute('aria-labelledby')).toBe('stay')
    expect(control.hasAttribute('data-empty')).toBe(true)
    expect(hidden.getAttribute('value')).toBe('')
    ;(instance.api as { setValue(value: unknown, details: object): boolean }).setValue(
      { start: '2026-11-02', end: '2026-11-09' },
      { reason: 'none' },
    )
    await flush()
    expect(control.hasAttribute('data-filled')).toBe(true)
    expect(hidden.getAttribute('value')).toBe('2026-11-02/2026-11-09')
  })

  describe('api: openChange', () => {
    type Api = {
      openChange(
        open: boolean,
        details: { reason: string; cancel(): void },
        notify?: (open: boolean, details: unknown) => void,
      ): boolean
      openChangeComplete(open: boolean, notify?: (open: boolean) => void): void
    }
    const details = () => ({ reason: 'trigger-press', cancel: vi.fn() })

    it("shows the value's month before it calls the author's handler", () => {
      const calls: string[] = []
      const { instance } = create(dom.date.datePickerPrimitive, {
        open: false,
        defaultValue: '2026-03-10',
        visibleMonth: '2026-11',
        onVisibleMonthChange: (month: string) => calls.push(`page ${month}`),
      })
      const api = instance.api as Api
      expect(calls).toEqual([])
      const kept = api.openChange(true, details(), (open) => calls.push(`author ${open}`))
      expect(kept).toBe(true)
      expect(calls).toEqual(['page 2026-03', 'author true'])
    })

    it('calls no author handler for a request it cancels, and the handler for one it keeps', () => {
      const notify = vi.fn()
      const readOnly = create(dom.date.datePickerPrimitive, { open: false, readOnly: true })
      const canceled = details()
      expect((readOnly.instance.api as Api).openChange(true, canceled, notify)).toBe(false)
      expect(canceled.cancel).toHaveBeenCalledTimes(1)
      expect(notify).not.toHaveBeenCalled()

      const editable = create(dom.date.datePickerPrimitive, { open: false })
      const kept = details()
      expect((editable.instance.api as Api).openChange(true, kept, notify)).toBe(true)
      expect(kept.cancel).not.toHaveBeenCalled()
      expect(notify).toHaveBeenCalledWith(true, kept)
    })

    it("resets the view before it calls the author's openChangeComplete", () => {
      const calls: string[] = []
      const { instance } = create(dom.date.datePickerPrimitive, {
        defaultView: 'day',
        onViewChange: (view: string) => calls.push(`view ${view}`),
      })
      const api = instance.api as Api & { setView(view: string, details: object): boolean }
      api.setView('year', { reason: 'none' })
      calls.length = 0
      api.openChangeComplete(false, (open) => calls.push(`author ${open}`))
      expect(calls).toEqual(['view day', 'author false'])
    })
  })

  it('makes the validity input invalid while a range ends before it starts', async () => {
    const { instance, render } = create(dom.year.yearRangePickerPrimitive, {})
    render('control', 'div', { 'aria-label': 'Years' })
    const hidden = render('hiddenInput', 'input') as HTMLInputElement
    const api = instance.api as {
      setInput(type: 'start' | 'end', value: string | null, details: object): void
    }
    api.setInput('start', '2030', { reason: 'none' })
    api.setInput('end', '2028', { reason: 'none' })
    await flush()
    expect(hidden.validity.customError).toBe(true)
    api.setInput('end', '2031', { reason: 'none' })
    await flush()
    expect(hidden.validity.customError).toBe(false)
  })
})
