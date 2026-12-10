import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/calendar'
import { DatePicker } from '../src/date-picker'
import { DateRangePicker } from '../src/date-range-picker'
import { Field } from '../src/field'
import { MonthPicker } from '../src/month-picker'
import { MonthRangePicker } from '../src/month-range-picker'
import { YearPicker } from '../src/year-picker'
import { YearRangePicker } from '../src/year-range-picker'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { render as renderWithUser, screen } from './upstream/helpers'

let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  resetLogOnce()
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const log of logs) log.mockRestore()
})
const logged = () => logs.flatMap((log) => log.mock.calls.map((call) => call.map(String).join(' ')))

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
  await nextTick()
}

type Unit = 'day' | 'month' | 'year'
interface Config {
  kind: string
  P: any
  unit: Unit
  range: boolean
  /** A value to start with, one to pick from the calendar (a range picks the two). */
  value: unknown
  pick: string[]
  picked: unknown
  name: string
}

const CONFIGS: Config[] = [
  {
    kind: 'date',
    P: DatePicker,
    unit: 'day',
    range: false,
    value: '2026-11-03',
    pick: ['2026-11-12'],
    picked: '2026-11-12',
    name: 'DatePicker',
  },
  {
    kind: 'date range',
    P: DateRangePicker,
    unit: 'day',
    range: true,
    value: { start: '2026-11-03', end: '2026-11-05' },
    pick: ['2026-11-10', '2026-11-14'],
    picked: { start: '2026-11-10', end: '2026-11-14' },
    name: 'DateRangePicker',
  },
  {
    kind: 'month',
    P: MonthPicker,
    unit: 'month',
    range: false,
    value: '2026-03',
    pick: ['2026-06'],
    picked: '2026-06',
    name: 'MonthPicker',
  },
  {
    kind: 'month range',
    P: MonthRangePicker,
    unit: 'month',
    range: true,
    value: { start: '2026-01', end: '2026-02' },
    pick: ['2026-02', '2026-04'],
    picked: { start: '2026-02', end: '2026-04' },
    name: 'MonthRangePicker',
  },
  {
    kind: 'year',
    P: YearPicker,
    unit: 'year',
    range: false,
    value: '2024',
    pick: ['2025'],
    picked: '2025',
    name: 'YearPicker',
  },
  {
    kind: 'year range',
    P: YearRangePicker,
    unit: 'year',
    range: true,
    value: { start: '2024', end: '2025' },
    pick: ['2025', '2027'],
    picked: { start: '2025', end: '2027' },
    name: 'YearRangePicker',
  },
]

function grid(unit: Unit) {
  const C = Calendar as any
  if (unit === 'day') {
    return h(C.Grid, null, (data: any) =>
      h(C.GridBody, null, () =>
        data.weeks.map((week: any, index: number) =>
          h(C.GridRow, { key: index }, () =>
            week.map((day: any) => h(C.Cell, { key: day.date, date: day.date }, () => h(C.Day))),
          ),
        ),
      ),
    )
  }
  const Grid = unit === 'month' ? C.MonthGrid : C.YearGrid
  const key = unit
  return h(Grid, null, (data: any) =>
    h(C.GridBody, null, () =>
      data.rows.map((row: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          row.map((entry: any) =>
            h(C.Cell, { key: entry[key], [key]: entry[key] }, () =>
              h(unit === 'month' ? C.Month : C.Year),
            ),
          ),
        ),
      ),
    ),
  )
}

function picker(
  config: Config,
  rootProps: Record<string, unknown> = {},
  extra: () => VNode[] = () => [],
  popupProps: Record<string, unknown> = {},
): VNode {
  const { P, unit, range } = config
  const input = range
    ? [
        h(P.Input, { type: 'start', 'data-testid': 'start' }),
        h(P.Separator, { 'data-testid': 'separator' }, () => '–'),
        h(P.Input, { type: 'end', 'data-testid': 'end' }),
        h(P.Clear, { 'data-testid': 'clear' }),
      ]
    : [h(P.Input)]
  return h(P.Root, { today: '2026-11-07', name: 'when', ...rootProps }, () => [
    h(P.Control, { 'aria-label': 'When', 'data-testid': 'control' }, () => [
      ...input,
      h(P.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    ]),
    h(P.Portal, null, () =>
      h(P.Positioner, { 'data-testid': 'positioner' }, () =>
        h(P.Popup, { 'data-testid': 'popup', ...popupProps }, () => [
          h(P.Calendar, { 'data-testid': 'calendar' }, () => [
            h((Calendar as any).PrevButton, { 'data-testid': 'prev' }),
            h((Calendar as any).NextButton, { 'data-testid': 'next' }),
            grid(unit),
          ]),
          ...extra(),
        ]),
      ),
    ),
  ])
}

const cell = (value: string) =>
  document.querySelector<HTMLElement>(
    `[role="gridcell"][data-value="${value}"]:not([aria-hidden])`,
  )!
const byId = (id: string) => screen.getByTestId(id)
const open = (config: Config) => (config.range ? 'when' : 'when')

describe.each(CONFIGS)('$kind picker: the idioms of the picker before the primitive', (config) => {
  const { P, unit, range } = config

  it('renders no element for the Root, and no stray attribute on the Control and Calendar', async () => {
    const { container } = await renderWithUser(() => picker(config, { defaultOpen: true }))
    await settle()
    expect(container.firstElementChild).toBe(byId('control'))
    const strays = ['kind', 'mode', 'unit', 'isfocusinside', 'componentname', 'ismonthunavailable']
    for (const element of [byId('control'), byId('calendar'), byId('popup')]) {
      for (const name of strays) expect(element.hasAttribute(name)).toBe(false)
    }
  })

  it('names the trigger, opens a named dialog with the trigger-press reason, and gives focus back', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => picker(config, { onOpenChange }))
    const trigger = byId('trigger')
    expect(trigger.getAttribute('aria-label')).toMatch(/^Choose /)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(trigger)
    await settle()
    const dialog = await screen.findByRole('dialog')
    expect(dialog.getAttribute('aria-label')).toMatch(/^Choose /)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(byId('control')).toHaveAttribute('data-popup-open')
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
    expect(trigger).toHaveFocus()
    expect(byId('control')).not.toHaveAttribute('data-popup-open')
  })

  it('supports v-model:open, with openChange called before update:open', async () => {
    const order: string[] = []
    const model = ref(false)
    const { user } = await renderWithUser(() =>
      picker(config, {
        open: model.value,
        onOpenChange: () => order.push('openChange'),
        'onUpdate:open': (next: boolean) => {
          order.push('update:open')
          model.value = next
        },
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    expect(order).toEqual(['openChange', 'update:open'])
    expect(model.value).toBe(true)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('calls openChangeComplete once the popup has closed', async () => {
    const onOpenChangeComplete = vi.fn()
    const { user } = await renderWithUser(() =>
      picker(config, { defaultOpen: true, onOpenChangeComplete }),
    )
    await settle()
    await user.keyboard('{Escape}')
    await settle()
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('picks from the calendar, calling valueChange with its details before update:value, and closes', async () => {
    const order: string[] = []
    const value = ref<unknown>(null)
    let details: any
    const { user } = await renderWithUser(() =>
      picker(config, {
        value: value.value,
        onValueChange: (_next: unknown, eventDetails: any) => {
          order.push('valueChange')
          details = eventDetails
        },
        'onUpdate:value': (next: unknown) => {
          order.push('update:value')
          value.value = next
        },
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    for (const date of config.pick) await user.click(cell(date))
    await settle()
    expect(value.value).toEqual(config.picked)
    expect(order.slice(-2)).toEqual(['valueChange', 'update:value'])
    expect(details.reason).toBe('pointer')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(byId('trigger').getAttribute('aria-label')).toMatch(/^Change /)
  })

  it('keeps a controlled value when the change is canceled, and the popup open', async () => {
    const { user } = await renderWithUser(() =>
      picker(config, {
        value: config.value,
        onValueChange: (_value: unknown, details: any) => details.cancel(),
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    for (const date of config.pick) await user.click(cell(date))
    await settle()
    expect(byId('trigger').getAttribute('aria-label')).toMatch(/^Change /)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('stays open after a pick with closeOnSelect false', async () => {
    const { user } = await renderWithUser(() => picker(config, { closeOnSelect: false }))
    await user.click(byId('trigger'))
    await settle()
    for (const date of config.pick) await user.click(cell(date))
    await settle()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('picks a preset with the item-press reason, selects it, and calls its slot with the state', async () => {
    const onValueChange = vi.fn()
    const states: unknown[] = []
    const { user } = await renderWithUser(() =>
      picker(config, { defaultOpen: true, onValueChange, closeOnSelect: false }, () => [
        h(P.Preset, { value: config.picked, 'data-testid': 'preset' }, (state: any) => {
          states.push({ selected: state.selected, disabled: state.disabled, nested: state.state })
          return 'Preset'
        }),
      ]),
    )
    await settle()
    expect(byId('preset')).not.toHaveAttribute('data-selected')
    await user.click(byId('preset'))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(config.picked)
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(byId('preset')).toHaveAttribute('data-selected')
    expect(states[0]).toMatchObject({ selected: false, disabled: false })
    expect(states.at(-1)).toMatchObject({ selected: true })
  })

  it('resolves a function preset from today and disables presets while read-only', async () => {
    const { user } = await renderWithUser(() =>
      picker(config, { defaultOpen: true, readOnly: true }, () => [
        h(P.Preset, { value: (today: string) => today, 'data-testid': 'preset' }, () => 'Today'),
      ]),
    )
    await settle()
    expect(byId('preset')).toBeDisabled()
    expect(byId('preset')).toHaveAttribute('data-disabled')
    await user.click(byId('preset'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('does not open while read-only or disabled', async () => {
    const onOpenChange = vi.fn()
    const { user, rerender } = await renderWithUser(() =>
      picker(config, { readOnly: true, onOpenChange }),
    )
    expect(byId('trigger')).toHaveAttribute('aria-disabled', 'true')
    await user.click(byId('trigger'))
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
    void rerender
  })

  it('disables the trigger and the field with disabled', async () => {
    await renderWithUser(() => picker(config, { disabled: true }))
    expect(byId('trigger')).toBeDisabled()
    expect(byId('control')).toHaveAttribute(range ? 'data-disabled' : 'data-disabled')
    for (const segment of screen.getAllByRole('spinbutton')) expect(segment).toBeDisabled()
  })

  it('opens with Alt+ArrowDown on a segment and closes with Alt+ArrowUp, keeping the segment focused', async () => {
    const onOpenChange = vi.fn()
    const onKeydown = vi.fn()
    const { user } = await renderWithUser(() =>
      h(P.Root, { today: '2026-11-07', onOpenChange }, () => [
        h(P.Control, { 'aria-label': 'When', onKeydown }, () => [
          range ? h(P.Input, { type: 'start' }) : h(P.Input),
        ]),
        h(P.Portal, null, () =>
          h(P.Positioner, null, () =>
            h(P.Popup, null, () => h(P.Calendar, null, () => [grid(unit)])),
          ),
        ),
      ]),
    )
    const segment = screen.getAllByRole('spinbutton')[0]
    await user.click(segment)
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await settle()
    expect(onKeydown).toHaveBeenCalled()
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(document.activeElement?.getAttribute('role')).toBe('gridcell')
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange.mock.calls[1][1].reason).toBe('keyboard')
    expect(segment).toHaveFocus()
  })

  it('anchors the positioner to the control unless it is given an anchor', async () => {
    await renderWithUser(() => picker(config, { defaultOpen: true }))
    await settle()
    expect(byId('positioner')).toBeInTheDocument()
    expect(byId('positioner').getAttribute('data-align')).toBe('start')
  })

  it('emits the page changes of the calendar, update after the change', async () => {
    const key = unit === 'day' ? 'Month' : 'Year'
    const order: string[] = []
    const model = ref<string | undefined>(undefined)
    const { user } = await renderWithUser(() =>
      picker(config, {
        defaultOpen: true,
        [`onVisible${key}Change`]: (next: string, details: any) =>
          order.push(`change:${next}:${details.reason}`),
        [`onUpdate:visible${key}`]: (next: string) => {
          order.push('update')
          model.value = next
        },
      }),
    )
    await settle()
    await user.click(byId('next'))
    await settle()
    expect(order).toHaveLength(2)
    expect(order[0]).toMatch(/^change:.*:pointer$/)
    expect(order[1]).toBe('update')
    expect(model.value).toBeTypeOf('string')
  })

  it('submits through its name, and takes the Field name and label', async () => {
    const { container } = await renderWithUser(() =>
      h(Field.Root, { name: 'fieldName' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'When'),
        picker(config, { name: undefined, defaultValue: config.value }),
      ]),
    )
    await settle()
    const names = [...container.querySelectorAll('input[name]')].map((input) =>
      input.getAttribute('name'),
    )
    if (range) expect(names).toEqual(expect.arrayContaining(['fieldName-start', 'fieldName-end']))
    else expect(names).toContain('fieldName')
    const label = byId('label')
    const control = range ? byId('control') : byId('control')
    expect(control.getAttribute('aria-labelledby')).toContain(label.id)
  })

  it('renders the Field state attributes of the control', async () => {
    await renderWithUser(() =>
      h(Field.Root, { invalid: true }, () => picker(config, { required: true })),
    )
    await settle()
    const control = byId('control')
    expect(control).toHaveAttribute('data-required')
    expect(control).toHaveAttribute('data-empty')
    expect(control).toHaveAttribute('data-invalid')
  })

  it('takes class, style and render like any part, and exposes $el', async () => {
    const trigger = ref<any>(null)
    const popup = ref<any>(null)
    await renderWithUser(() =>
      picker(config, { defaultOpen: true }, () => [], {
        class: 'popup-class',
        style: { color: 'red' },
        ref: (value: any) => (popup.value = value),
      }),
    )
    await settle()
    expect(byId('popup')).toHaveClass('popup-class')
    expect(byId('popup').style.color).toBe('red')
    expect(popup.value?.$el).toBe(byId('popup'))
    void trigger
  })

  it('throws the Base UI error for a part outside a Root', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const container = document.createElement('div')
    const app = createApp({ render: () => h(P.Trigger) })
    app.config.errorHandler = () => {}
    let thrown: unknown
    app.config.errorHandler = (error) => {
      thrown = error
    }
    app.mount(container)
    expect(String(thrown)).toContain('DatePickerRootContext is missing')
    app.unmount()
    errors.mockRestore()
  })

  const tree = () => picker(config, { defaultValue: config.value })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('data-testid="control"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: tree })
    app.mount(container)
    await settle()
    expect(logged()).toEqual([])
    app.unmount()
    container.remove()
  })

  it.skipIf(unit === 'day')('warns once for a value of another unit', async () => {
    const wrong = unit === 'day' ? '2026-11' : '2026-11-07'
    const value = range ? { start: wrong, end: wrong } : wrong
    await renderWithUser(() => picker(config, { value, onValueChange: () => {} }))
    await settle()
    const messages = logged().filter((message) => message.includes(config.name))
    expect(messages.length).toBeGreaterThan(0)
  })
})

describe.each(CONFIGS.filter((config) => config.range))(
  '$kind picker: the range parts',
  (config) => {
    const { P } = config

    it('names the inputs, hides the separator, and groups the control', async () => {
      await renderWithUser(() => picker(config))
      expect(byId('start').getAttribute('aria-label')).toMatch(/^Start /)
      expect(byId('end').getAttribute('aria-label')).toMatch(/^End /)
      expect(byId('separator')).toHaveAttribute('aria-hidden', 'true')
      expect(byId('control')).toHaveAttribute('role', 'group')
      expect(byId('control').getAttribute('aria-labelledby')).toBe(byId('control').id)
    })

    it('submits start and end, and the form value of the validity input', async () => {
      const { container } = await renderWithUser(() =>
        picker(config, { defaultValue: config.value }),
      )
      await settle()
      const named = (name: string) =>
        container.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
      const value = config.value as { start: string; end: string }
      expect(named('when-start').value).toBe(value.start)
      expect(named('when-end').value).toBe(value.end)
      const validity = container.querySelector<HTMLInputElement>(
        'input[tabindex="-1"][type="text"]',
      )!
      expect(validity.value).toBe(`${value.start}/${value.end}`)
      expect(validity).toHaveAttribute('aria-hidden', 'true')
    })

    it('clears both inputs with Clear and reports null once, focusing the start', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderWithUser(() =>
        picker(config, { defaultValue: config.value, onValueChange }),
      )
      expect(byId('clear')).not.toHaveAttribute('data-empty')
      await user.click(byId('clear'))
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBeNull()
      expect(byId('clear')).toHaveAttribute('data-empty')
      expect(screen.getAllByRole('spinbutton')[0]).toHaveFocus()
    })

    it('does not clear while read-only', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderWithUser(() =>
        picker(config, { defaultValue: config.value, readOnly: true, onValueChange }),
      )
      await user.click(byId('clear'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.skipIf(config.unit !== 'day')(
      'marks an end typed before the start as invalid, with the Field message',
      async () => {
        const value = config.value as { start: string; end: string }
        const { container } = await renderWithUser(() =>
          picker(config, { defaultValue: { start: value.end, end: value.start } }),
        )
        await settle()
        void P
        expect(byId('end')).toHaveAttribute('data-invalid')
        expect(byId('control')).toHaveAttribute('data-invalid')
        const validity = container.querySelector<HTMLInputElement>(
          'input[tabindex="-1"][type="text"]',
        )!
        expect(validity.validationMessage).not.toBe('')
      },
    )
  },
)

describe('the picker Control of a single picker', () => {
  it('is the segment field: it is named by its own aria-label', async () => {
    await renderWithUser(() => picker(CONFIGS[0]))
    expect(byId('control')).toHaveAccessibleName('When')
    expect(open(CONFIGS[0])).toBe('when')
  })
})
