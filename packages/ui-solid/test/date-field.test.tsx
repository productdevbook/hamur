import { createSignal, flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { DateField } from '../src/date-field'
import { TimeField } from '../src/time-field'
import { DateTimeField } from '../src/date-time-field'
import { Field } from '../src/field'

// The adapter's own surface: the value, the Field label, a children function, Clear, and the
// segments following the config. The behavior is the neutral suites' (`behavior-tests/src`).

function segment(type: string) {
  return document.querySelector(`input[data-type="${type}"]`) as HTMLInputElement
}

function hidden() {
  return document.querySelector('input[aria-hidden="true"]') as HTMLInputElement
}

function press(element: HTMLElement, key: string) {
  element.focus()
  flush()
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}

describe('DateField', () => {
  it('reports a change of an uncontrolled value and shows it', () => {
    const onValueChange = vi.fn()
    render(() => (
      <DateField.Root aria-label="Birthday" defaultValue="2026-11-07" onValueChange={onValueChange}>
        <DateField.Input />
      </DateField.Root>
    ))
    flush()
    expect(segment('day').value).toBe('7')
    expect(hidden().value).toBe('2026-11-07')

    press(segment('day'), 'ArrowUp')

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-08')
    expect(segment('day').value).toBe('8')
    expect(hidden().value).toBe('2026-11-08')
  })

  it('follows a controlled value', () => {
    const [value, setValue] = createSignal<'2026-11-07' | '2020-01-02' | null>('2026-11-07')
    render(() => (
      <DateField.Root aria-label="Birthday" value={value()}>
        <DateField.Input />
      </DateField.Root>
    ))
    flush()
    expect(segment('month').value).toBe('11')

    setValue('2020-01-02')
    flush()
    expect([segment('month').value, segment('day').value, segment('year').value]).toEqual([
      '1',
      '2',
      '2020',
    ])

    setValue(null)
    flush()
    expect(segment('year').value).toBe('')
    expect(document.querySelector('[role="group"]')).toHaveAttribute('data-empty')
  })

  it('names the group and the segments with the Field label', () => {
    render(() => (
      <Field.Root>
        <Field.Label>Birthday</Field.Label>
        <DateField.Root>
          <DateField.Input />
        </DateField.Root>
      </Field.Root>
    ))
    flush()
    const label = document.querySelector('label') as HTMLElement
    expect(label.id).not.toBe('')
    const group = document.querySelector('[role="group"]') as HTMLElement
    expect(group.getAttribute('aria-labelledby')?.split(' ')[0]).toBe(label.id)
    expect(segment('month').getAttribute('aria-labelledby')).toContain(label.id)
    expect(group).not.toHaveAttribute('aria-invalid')
  })

  it('renders what a children function returns and keeps its inputs across edits', () => {
    render(() => (
      <DateField.Root aria-label="Birthday" defaultValue="2026-11-07">
        <DateField.Input>
          {({ segments }) => (
            <For each={segments.filter((item) => item.editable)}>
              {(item) => <DateField.Segment segment={item} class={`custom-${item.type}`} />}
            </For>
          )}
        </DateField.Input>
      </DateField.Root>
    ))
    flush()
    const day = segment('day')
    expect(day).toHaveClass('custom-day')
    expect(document.querySelector('[data-type="literal"]')).toBe(null)

    press(day, 'ArrowUp')

    expect(segment('day')).toBe(day)
    expect(day.value).toBe('8')
    expect(document.activeElement).toBe(day)
  })

  it('clears the value with Clear', () => {
    const onValueChange = vi.fn()
    render(() => (
      <DateField.Root aria-label="Birthday" defaultValue="2026-11-07" onValueChange={onValueChange}>
        <DateField.Input />
        <DateField.Clear />
      </DateField.Root>
    ))
    flush()
    const clear = document.querySelector('button') as HTMLButtonElement
    expect(clear).not.toHaveAttribute('data-empty')

    clear.click()
    flush()

    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(segment('month').value).toBe('')
    expect(hidden().value).toBe('')
    expect(clear).toHaveAttribute('data-empty')
  })
})

describe('TimeField and DateTimeField', () => {
  it('adds the day period segment when the hour cycle changes', () => {
    const [hourCycle, setHourCycle] = createSignal<12 | 24>(24)
    render(() => (
      <TimeField.Root aria-label="Start" defaultValue="14:30" hourCycle={hourCycle()}>
        <TimeField.Input />
      </TimeField.Root>
    ))
    flush()
    expect(segment('dayPeriod')).toBe(null)
    expect(segment('hour').value).toBe('14')

    setHourCycle(12)
    flush()
    expect(segment('dayPeriod')).not.toBe(null)
    expect(segment('hour').value).toBe('2')
  })

  it('renders the date and the time segments of a DateTimeField', () => {
    render(() => (
      <DateTimeField.Root aria-label="Meeting" defaultValue="2026-11-07T14:30" name="meeting">
        <DateTimeField.Input />
      </DateTimeField.Root>
    ))
    flush()
    expect(segment('year').value).toBe('2026')
    expect(segment('minute').value).toBe('30')
    expect(document.querySelector('input[name="meeting"]')).toHaveValue('2026-11-07T14:30')
  })
})
