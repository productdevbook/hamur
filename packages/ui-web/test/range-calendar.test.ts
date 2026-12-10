import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/range-calendar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-range-calendar name="stay" aria-label="Period" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-range-calendar-grid><table></table></hamur-range-calendar-grid>
    </hamur-range-calendar>`,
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

describe('RangeCalendar form association', () => {
  it('has no hidden input and submits a range of dates under the name', async () => {
    const { form } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([
      ['stay-start', ''],
      ['stay-end', ''],
    ])
    await userEvent.click(cell('2026-11-09'))
    await userEvent.click(cell('2026-11-12'))
    await tick()
    expect(submitted(form)).toEqual([
      ['stay-start', '2026-11-09'],
      ['stay-end', '2026-11-12'],
    ])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([
      ['stay-start', ''],
      ['stay-end', ''],
    ])
  })

  it('blocks a required submit until it has a value, and submits nothing in a disabled fieldset', async () => {
    const { form, fieldset } = mount({ around: '<fieldset>$</fieldset>', attributes: 'required' })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await userEvent.click(cell('2026-11-09'))
    await userEvent.click(cell('2026-11-12'))
    await tick()
    expect(form.checkValidity()).toBe(true)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})
