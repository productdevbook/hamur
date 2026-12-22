// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarView } from '@hamur/ui-core'
import {
  CalendarController,
  getCalendarCellPart,
  getCalendarPeriodPart,
  isCalendarGridShown,
  isCalendarViewTriggerShown,
  runCalendarChange,
} from '../src/calendar'
import type { CalendarControllerParams } from '../src/calendar'

/**
 * The calendar's views without a framework: the harness renders the gridcells of the shown view
 * into a plain root after every change and hands key events to the controller.
 */

afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
})

function setup(input: Partial<CalendarControllerParams> = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  let params: CalendarControllerParams
  const controller = new CalendarController(() => params)
  const render = () => {
    const model = controller.model()
    const cells =
      model.view === 'day'
        ? controller
            .getGrid()
            .weeks.flat()
            .filter((day) => day.date.startsWith(model.visibleMonth ?? ''))
            .map((day) => day.date as string)
        : model.view === 'month'
          ? controller
              .getMonthGrid()
              .rows.flat()
              .map((entry) => entry.month as string)
          : controller
              .getYearGrid()
              .rows.flat()
              .map((entry) => entry.year as string)
    const shown = Array.from(root.children).map((element) => element.getAttribute('data-value'))
    if (shown.join() !== cells.join()) {
      root.innerHTML = cells
        .map((value) => `<div role="gridcell" data-value="${value}"></div>`)
        .join('')
    }
    for (const element of root.children) {
      const value = element.getAttribute('data-value')!
      const state = model.view === 'day' ? null : controller.getPeriodState(model.view, value)
      const stop = state ? state.tabStop : model.tabStop === value
      element.setAttribute('tabindex', stop ? '0' : '-1')
    }
    controller.flushFocus()
  }
  const set = (next: Partial<CalendarControllerParams>) => {
    params = { ...params, ...next }
  }
  params = {
    mode: 'single',
    value: null,
    locale: 'en-US',
    today: '2026-11-07',
    visibleMonth: '2026-11',
    view: 'day',
    commit: vi.fn(),
    setVisibleMonth: vi.fn((month) => {
      set({ visibleMonth: month })
      return true
    }),
    setVisibleYear: vi.fn((year) => {
      set({ visibleYear: year })
      return true
    }),
    setView: vi.fn((view: CalendarView) => {
      set({ view })
      return true
    }),
    ...input,
  }
  controller.setRoot(root)
  render()
  const cell = (value: string) => root.querySelector<HTMLElement>(`[data-value="${value}"]`)
  const press = (value: string, key: string, init: Partial<KeyboardEventInit> = {}) => {
    const target = cell(value)!
    const event = new KeyboardEvent('keydown', { key, cancelable: true, ...init })
    Object.defineProperty(event, 'target', { value: target })
    controller.onKeyDown(event as never)
    render()
    return event
  }
  return { controller, root, cell, press, render, params: () => params }
}

describe('setView', () => {
  it('reports the next view with the reason of the trigger', () => {
    const { controller, render, params } = setup()
    controller.cycleView(new Event('click'), 'keyboard')
    render()
    expect(params().setView).toHaveBeenCalledWith('month', 'keyboard', expect.any(Event))
    expect(controller.model().view).toBe('month')
  })

  it('keeps the view when the change is canceled', () => {
    const setView = vi.fn(() => false)
    const { controller, render } = setup({ setView })
    controller.cycleView(new Event('click'), 'pointer')
    render()
    expect(setView).toHaveBeenCalledTimes(1)
    expect(controller.model().view).toBe('day')
  })
})

describe('pending focus into the finer view', () => {
  it('focuses the pressed month day of the active date', () => {
    const { controller, render, cell } = setup()
    controller.onDayFocus('2026-11-07' as never)
    render()
    controller.cycleView(new Event('click'), 'pointer')
    render()
    controller.pressNavigation('2026-03', new Event('click'), 'pointer')
    render()
    expect(document.activeElement).toBe(cell('2026-03-07'))
  })

  it('focuses the tab stop of the month grid after a year press', () => {
    const { controller, render, cell } = setup({
      unit: 'month',
      view: 'year',
      visibleYear: '2026',
      value: '2026-03',
    })
    controller.pressNavigation('2030', new Event('click'), 'pointer')
    render()
    expect(controller.model().view).toBe('month')
    expect(document.activeElement).toBe(cell('2030-03'))
  })
})

describe('the range anchor', () => {
  it('keeps the anchor across a view change', () => {
    const { controller, render } = setup({ mode: 'range' })
    controller.pressDay('2026-11-03' as never, new Event('click'), 'pointer')
    render()
    expect(controller.model().anchor).toBe('2026-11-03')
    controller.cycleView(new Event('click'), 'pointer')
    render()
    controller.cycleView(new Event('click'), 'pointer')
    render()
    controller.cycleView(new Event('click'), 'pointer')
    render()
    expect(controller.model().view).toBe('day')
    expect(controller.model().anchor).toBe('2026-11-03')
  })
})

describe('Ctrl and the keys', () => {
  it('moves to the first enabled day with Ctrl+Home', () => {
    const { press, cell } = setup({ isDateDisabled: (date) => date === '2026-11-01' })
    cell('2026-11-07')!.focus()
    const event = press('2026-11-07', 'Home', { ctrlKey: true })
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cell('2026-11-02'))
  })

  it('leaves Ctrl+ArrowRight to the browser', () => {
    const { press, cell } = setup()
    cell('2026-11-07')!.focus()
    const event = press('2026-11-07', 'ArrowRight', { ctrlKey: true })
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(cell('2026-11-07'))
  })
})

describe('typeahead', () => {
  it('focuses a month by its name', () => {
    const { press, cell } = setup({ unit: 'month', view: 'month', visibleYear: '2026' })
    cell('2026-11')!.focus()
    press('2026-11', 'm')
    press('2026-11', 'a')
    press('2026-11', 'y')
    expect(document.activeElement).toBe(cell('2026-05'))
  })

  it('focuses a year by its digits and pages to it', () => {
    const { press, cell, controller } = setup({ unit: 'year', view: 'year', visibleYear: '2020' })
    cell('2026')!.focus()
    for (const digit of '2015') {
      press(document.activeElement!.getAttribute('data-value')!, digit)
    }
    expect(controller.model().yearPage).toBe('2008')
    expect(document.activeElement).toBe(cell('2015'))
  })
})

describe('the fallback custom validity', () => {
  it('flags a month outside the bounds where the input is text', () => {
    const { controller } = setup({
      unit: 'month',
      view: 'month',
      value: '2027-02',
      max: '2026-12',
    })
    const input = document.createElement('input')
    input.type = 'text'
    controller.syncInputValidity(input)
    expect(input.validationMessage).toBe('The value is outside the allowed range.')
  })

  it('leaves a real month input to the browser', () => {
    const { controller } = setup({
      unit: 'month',
      view: 'month',
      value: '2027-02',
      max: '2026-12',
    })
    const input = document.createElement('input')
    input.type = 'number'
    controller.syncInputValidity(input)
    expect(input.validity.customError).toBe(false)
  })
})

describe('data-value', () => {
  it('ignores a cell whose value is not of the shown view', () => {
    const { controller, root } = setup({
      unit: 'month',
      view: 'month',
      visibleYear: '2026',
    })
    root.insertAdjacentHTML(
      'beforeend',
      '<div role="gridcell" data-value="2026-11-07" id="stray"></div>',
    )
    const stray = document.getElementById('stray')!
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
    Object.defineProperty(event, 'target', { value: stray })
    controller.onKeyDown(event as never)
    expect(event.defaultPrevented).toBe(false)
    expect(controller.model().navActive).toBe(null)
  })
})

function inForm() {
  const form = document.createElement('form')
  const input = document.createElement('input')
  form.append(input)
  document.body.append(form)
  return { form, input }
}

describe('syncHiddenInput', () => {
  it('calls onFormReset when the form of a month root resets', async () => {
    const onFormReset = vi.fn()
    const { controller } = setup({ unit: 'month', view: 'month', onFormReset })
    const { form, input } = inForm()
    controller.syncHiddenInput(input)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onFormReset).toHaveBeenCalledTimes(1)
  })

  it('does not listen to the form of a day root', async () => {
    const onFormReset = vi.fn()
    const { controller } = setup({ onFormReset })
    const { form, input } = inForm()
    controller.syncHiddenInput(input)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onFormReset).not.toHaveBeenCalled()
  })

  it('stops listening once disposed', async () => {
    const onFormReset = vi.fn()
    const { controller } = setup({ unit: 'year', view: 'year', onFormReset })
    const { form, input } = inForm()
    controller.syncHiddenInput(input)
    controller.dispose()
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onFormReset).not.toHaveBeenCalled()
  })

  it('moves the listener when the input leaves the form', async () => {
    const onFormReset = vi.fn()
    const { controller } = setup({ unit: 'month', view: 'month', onFormReset })
    const { form, input } = inForm()
    controller.syncHiddenInput(input)
    controller.syncHiddenInput(null)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onFormReset).not.toHaveBeenCalled()
  })
})

describe('runCalendarChange', () => {
  it('applies the value after notifying', () => {
    const notify = vi.fn()
    const apply = vi.fn()
    expect(runCalendarChange('2027', 'pointer', new Event('click'), notify, apply)).toBe(true)
    expect(notify).toHaveBeenCalledWith('2027', expect.objectContaining({ reason: 'pointer' }))
    expect(apply).toHaveBeenCalledWith('2027')
  })

  it('does not apply a canceled change', () => {
    const apply = vi.fn()
    expect(
      runCalendarChange(
        'month',
        'keyboard',
        new Event('keydown'),
        (_value, details) => details.cancel(),
        apply,
      ),
    ).toBe(false)
    expect(apply).not.toHaveBeenCalled()
  })
})

describe('the parts', () => {
  it('shows the month grid and the trigger on a month root, neither on a year root', () => {
    const month = setup({ unit: 'month', view: 'month', visibleYear: '2026' }).controller
    expect(isCalendarGridShown(month, 'month')).toBe(true)
    expect(isCalendarViewTriggerShown(month)).toBe(true)
    const year = setup({ unit: 'year', view: 'month', visibleYear: '2026' }).controller
    expect(isCalendarGridShown(year, 'month')).toBe(false)
    expect(isCalendarViewTriggerShown(year)).toBe(false)
  })

  it('gives a day cell the day state with the period keys off', () => {
    const { controller } = setup({ value: '2026-11-07' })
    const part = getCalendarCellPart(
      controller,
      { date: '2026-11-07' },
      { unit: 'day', month: '2026-11' },
    )
    expect(part.resolved).toEqual({ unit: 'day', value: '2026-11-07' })
    expect(part.state.selected).toBe(true)
    expect(part.state.current).toBe(false)
    expect(part.props['aria-selected']).toBe(true)
  })

  it('gives a month cell the period state with the day keys off', () => {
    const { controller } = setup({
      unit: 'month',
      view: 'month',
      visibleYear: '2026',
      value: '2026-11',
    })
    const part = getCalendarCellPart(controller, { month: '2026-11' }, { unit: 'month', month: '' })
    expect(part.state.selected).toBe(true)
    expect(part.state.today).toBe(false)
    expect(part.props.onClick).toBeTypeOf('function')
  })

  it('leaves a cell without exactly one value inert', () => {
    const { controller } = setup()
    const part = getCalendarCellPart(controller, {}, { unit: 'day', month: '2026-11' })
    expect(part.resolved).toBe(null)
    expect(part.state.selected).toBe(false)
    expect(part.props).toEqual({})
  })

  it('gives a Month its state and text inside a month cell only', () => {
    const { controller } = setup({
      unit: 'month',
      view: 'month',
      visibleYear: '2026',
      value: '2026-11',
    })
    const part = getCalendarPeriodPart(controller, { unit: 'month', value: '2026-11' }, 'month')
    expect(part.value).toBe('2026-11')
    expect(part.state.selected).toBe(true)
    expect(part.text).toBe(
      new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, 10, 1)),
      ),
    )
    const outside = getCalendarPeriodPart(controller, { unit: 'year', value: '2026' }, 'month')
    expect(outside).toEqual({
      value: null,
      state: expect.objectContaining({ selected: false }),
      text: null,
    })
  })
})
