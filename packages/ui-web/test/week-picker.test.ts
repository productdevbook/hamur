import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/week-picker/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<hamur-week-picker name="week" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-week-picker-trigger><button type="button"><hamur-week-picker-value></hamur-week-picker-value></button></hamur-week-picker-trigger>
      <hamur-week-picker-portal><hamur-week-picker-positioner><hamur-week-picker-popup>
        <hamur-week-picker-calendar>
          <hamur-week-calendar-grid><table></table></hamur-week-calendar-grid>
        </hamur-week-picker-calendar>
      </hamur-week-picker-popup></hamur-week-picker-positioner></hamur-week-picker-portal>
    </hamur-week-picker>`,
  )}</form>`
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    fieldset: container.querySelector('fieldset'),
    trigger: container.querySelector('button')!,
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const cell = (date: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]`)!

async function choose(trigger: HTMLElement, date: string) {
  await userEvent.click(trigger)
  await tick()
  await userEvent.click(cell(date))
  await tick()
}

describe('WeekPicker form association', () => {
  it('has no hidden input, submits the first day of the chosen week and resets to empty', async () => {
    const { form, trigger } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(submitted(form)).toEqual([['week', '']])
    await choose(trigger, '2026-11-11')
    expect(submitted(form)).toEqual([['week', '2026-11-08']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['week', '']])
  })

  it('blocks a required submit until a week is chosen, and submits nothing in a disabled fieldset', async () => {
    const { form, fieldset, trigger } = mount({
      around: '<fieldset>$</fieldset>',
      attributes: 'required',
    })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await choose(trigger, '2026-11-11')
    expect(form.checkValidity()).toBe(true)
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})
