import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { changesOnReset } from './reset-events'
import '../src/week-calendar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-week-calendar name="week" aria-label="Week" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-week-calendar-grid><table></table></hamur-week-calendar-grid>
    </hamur-week-calendar>`,
  )}</form>`
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    fieldset: container.querySelector('fieldset'),
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const cell = (date: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]`)!

describe('WeekCalendar form association', () => {
  it('renders its weeks, has no hidden input and submits the first day of the chosen week', async () => {
    const { form } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(document.querySelectorAll('tbody tr[role="row"]')).toHaveLength(5)
    expect(submitted(form)).toEqual([['week', '']])
    await userEvent.click(cell('2026-11-11'))
    await tick()
    expect(submitted(form)).toEqual([['week', '2026-11-08']])
    const changes = changesOnReset(form, 'week-calendar')
    form.reset()
    await tick()
    expect(changes).toEqual([])
    expect(submitted(form)).toEqual([['week', '']])
  })

  it('blocks a required submit until a week is chosen, and submits nothing in a disabled fieldset', async () => {
    const { form, fieldset } = mount({ around: '<fieldset>$</fieldset>', attributes: 'required' })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await userEvent.click(cell('2026-11-11'))
    await tick()
    expect(form.checkValidity()).toBe(true)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})

describe('WeekCalendar value attribute', () => {
  it('selects the week its value attribute names', async () => {
    mount({ attributes: 'value="2026-11-11"' })
    await tick()
    expect(
      document.querySelector(
        'tbody tr[role="row"][aria-selected="true"] [data-value="2026-11-11"]',
      ),
    ).not.toBeNull()
  })
})
