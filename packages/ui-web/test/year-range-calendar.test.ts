import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { changesOnReset } from './reset-events'
import '../src/year-range-calendar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-year-range-calendar name="years" aria-label="Period" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-year-range-calendar-year-grid><table></table></hamur-year-range-calendar-year-grid>
    </hamur-year-range-calendar>`,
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

describe('YearRangeCalendar form association', () => {
  it('has no hidden input and submits a range of years under the name', async () => {
    const { form } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([
      ['years-start', ''],
      ['years-end', ''],
    ])
    await userEvent.click(cell('2025'))
    await userEvent.click(cell('2028'))
    await tick()
    expect(submitted(form)).toEqual([
      ['years-start', '2025'],
      ['years-end', '2028'],
    ])
    const changes = changesOnReset(form, 'year-range-calendar')
    form.reset()
    await tick()
    expect(changes).toEqual([])
    expect(submitted(form)).toEqual([
      ['years-start', ''],
      ['years-end', ''],
    ])
  })

  it('blocks a required submit until it has a value, and submits nothing in a disabled fieldset', async () => {
    const { form, fieldset } = mount({ around: '<fieldset>$</fieldset>', attributes: 'required' })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await userEvent.click(cell('2025'))
    await userEvent.click(cell('2028'))
    await tick()
    expect(form.checkValidity()).toBe(true)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})
