import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Calendar } from '../src/calendar'
import { DatePicker } from '../src/date-picker'
import { DateRangePicker } from '../src/date-range-picker'
import { render, screen } from './upstream/helpers'

const TODAY = '2026-11-07'

const days = () =>
  h(Calendar.Grid, null, (grid: any) =>
    h(Calendar.GridBody, null, () =>
      grid.weeks.map((week: any, index: number) =>
        h(Calendar.GridRow, { key: index }, () =>
          week.map((day: any) =>
            h(Calendar.Cell, { key: day.date, date: day.date }, () => h(Calendar.Day)),
          ),
        ),
      ),
    ),
  )

const cell = (date: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]:not([aria-hidden])`)!

const flush = async () => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
}

function picker(rootProps: Record<string, unknown>, popup: () => any[] = () => []) {
  return () =>
    h(DatePicker.Root, { today: TODAY, ...rootProps }, () => [
      h(DatePicker.Control, { 'aria-label': 'Birthday', 'data-testid': 'control' }, () => [
        h(DatePicker.Input),
        h(DatePicker.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
      ]),
      h(DatePicker.Portal, null, () =>
        h(DatePicker.Positioner, null, () =>
          h(DatePicker.Popup, null, () => [h(DatePicker.Calendar, null, () => days()), ...popup()]),
        ),
      ),
    ])
}

describe('DatePicker (Vue)', () => {
  it('supports v-model:value and v-model:open, and closes on a day press', async () => {
    const value = ref<string | null>(null)
    const open = ref(false)
    const { user } = await render(() =>
      picker({
        value: value.value,
        'onUpdate:value': (next: string | null) => {
          value.value = next
        },
        open: open.value,
        'onUpdate:open': (next: boolean) => {
          open.value = next
        },
      })(),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByTestId('trigger'))
    expect(open.value).toBe(true)
    expect(await screen.findByRole('dialog')).toHaveAccessibleName('Choose date')
    await user.click(cell('2026-11-12'))
    expect(value.value).toBe('2026-11-12')
    expect(open.value).toBe(false)
    await flush()
    expect(screen.getByTestId('trigger')).toHaveAccessibleName(
      'Change date, Thursday, November 12, 2026',
    )
    expect(screen.getByTestId('control')).not.toHaveAttribute('data-popup-open')
  })

  it('emits valueChange with the item-press reason for a preset', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      picker({ defaultOpen: true, onValueChange }, () => [
        h(
          DatePicker.Preset,
          { value: (today: string) => today, 'data-testid': 'today' },
          () => 'Today',
        ),
      ]),
    )
    await flush()
    await user.click(screen.getByTestId('today'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(TODAY)
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
  })

  it('opens with Alt+ArrowDown on a segment with the keyboard reason, and calls the own keydown', async () => {
    const onOpenChange = vi.fn()
    const onKeydown = vi.fn()
    const { user } = await render(() =>
      h(DatePicker.Root, { today: TODAY, onOpenChange }, () => [
        h(DatePicker.Control, { 'aria-label': 'Birthday', onKeydown }, () => h(DatePicker.Input)),
        h(DatePicker.Portal, null, () =>
          h(DatePicker.Positioner, null, () =>
            h(DatePicker.Popup, null, () => h(DatePicker.Calendar, null, () => days())),
          ),
        ),
      ]),
    )
    const month = screen.getByRole('spinbutton', { name: /month/ })
    await user.click(month)
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(onKeydown).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
    await flush()
    expect(cell(TODAY)).toHaveFocus()
  })

  it('does not open while read-only', async () => {
    const onOpenChange = vi.fn()
    const { user } = await render(picker({ readOnly: true, onOpenChange }))
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('trigger'))
    await flush()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})

const rangePicker = (rootProps: Record<string, unknown>) => () =>
  h(DateRangePicker.Root, { today: TODAY, name: 'stay', ...rootProps }, () =>
    h(DateRangePicker.Control, { 'aria-label': 'Stay' }, () => [
      h(DateRangePicker.Input, { type: 'start', 'data-testid': 'start' }),
      h(DateRangePicker.Separator, null, () => '–'),
      h(DateRangePicker.Input, { type: 'end', 'data-testid': 'end' }),
      h(DateRangePicker.Clear),
    ]),
  )

const hidden = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value

describe('DateRangePicker (Vue)', () => {
  it('supports v-model:value from the two typed inputs', async () => {
    const value = ref<{ start: string; end: string } | null>(null)
    const { user } = await render(() =>
      rangePicker({
        value: value.value,
        'onUpdate:value': (next: any) => {
          value.value = next
        },
      })(),
    )
    const [startMonth, , , endMonth] = screen.getAllByRole('spinbutton')
    await user.click(startMonth)
    await user.keyboard('11102026')
    expect(value.value).toBeNull()
    await user.click(endMonth)
    await user.keyboard('11142026')
    expect(value.value).toEqual({ start: '2026-11-10', end: '2026-11-14' })
    expect(hidden('stay-start')).toBe('2026-11-10')
    expect(hidden('stay-end')).toBe('2026-11-14')

    value.value = { start: '2026-12-01', end: '2026-12-05' }
    await flush()
    expect(hidden('stay-end')).toBe('2026-12-05')
  })

  it('clears both inputs with Clear and reports null once', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      rangePicker({ defaultValue: { start: '2026-11-10', end: '2026-11-14' }, onValueChange }),
    )
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBeNull()
    await flush()
    expect(
      screen.getAllByRole('spinbutton').map((element) => (element as HTMLInputElement).value),
    ).toEqual(['', '', '', '', '', ''])
    expect(screen.getAllByRole('spinbutton')[0]).toHaveFocus()
  })
})
