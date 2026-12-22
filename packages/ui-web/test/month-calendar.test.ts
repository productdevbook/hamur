import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { changesOnReset } from './reset-events'
import '../src/month-calendar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-month-calendar name="month" aria-label="Period" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-month-calendar-month-grid><table></table></hamur-month-calendar-month-grid>
    </hamur-month-calendar>`,
  )}</form>`
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    fieldset: container.querySelector('fieldset'),
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const cell = (value: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${value}"]`)!

describe('MonthCalendar form association', () => {
  it('has no hidden input and submits a month under the name', async () => {
    const { form } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([['month', '']])
    await userEvent.click(cell('2026-03'))
    await tick()
    expect(submitted(form)).toEqual([['month', '2026-03']])
    const changes = changesOnReset(form, 'month-calendar')
    form.reset()
    await tick()
    expect(changes).toEqual([])
    expect(submitted(form)).toEqual([['month', '']])
  })

  it('blocks a required submit until it has a value, and submits nothing in a disabled fieldset', async () => {
    const { form, fieldset } = mount({ around: '<fieldset>$</fieldset>', attributes: 'required' })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await userEvent.click(cell('2026-03'))
    await tick()
    expect(form.checkValidity()).toBe(true)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})

describe('MonthCalendar value attribute', () => {
  it('selects the month its value attribute names', async () => {
    mount({ attributes: 'value="2026-11"' })
    await tick()
    expect(cell('2026-11').getAttribute('aria-selected')).toBe('true')
    expect(cell('2026-10').getAttribute('aria-selected')).toBe('false')
  })
})
