import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { changesOnReset } from './reset-events'
import '../src/month-range-calendar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-month-range-calendar name="months" aria-label="Period" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-month-range-calendar-month-grid><table></table></hamur-month-range-calendar-month-grid>
    </hamur-month-range-calendar>`,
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

describe('MonthRangeCalendar form association', () => {
  it('has no hidden input and submits a range of months under the name', async () => {
    const { form } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([
      ['months-start', ''],
      ['months-end', ''],
    ])
    await userEvent.click(cell('2026-03'))
    await userEvent.click(cell('2026-05'))
    await tick()
    expect(submitted(form)).toEqual([
      ['months-start', '2026-03'],
      ['months-end', '2026-05'],
    ])
    const changes = changesOnReset(form, 'month-range-calendar')
    form.reset()
    await tick()
    expect(changes).toEqual([])
    expect(submitted(form)).toEqual([
      ['months-start', ''],
      ['months-end', ''],
    ])
  })

  it('blocks a required submit until it has a value, and submits nothing in a disabled fieldset', async () => {
    const { form, fieldset } = mount({ around: '<fieldset>$</fieldset>', attributes: 'required' })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await userEvent.click(cell('2026-03'))
    await userEvent.click(cell('2026-05'))
    await tick()
    expect(form.checkValidity()).toBe(true)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})
