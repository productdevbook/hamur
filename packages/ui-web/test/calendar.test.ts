import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/calendar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount({ around = '$', attributes = '' } = {}) {
  const container = document.createElement('div')
  container.innerHTML = `<form>${around.replace(
    '$',
    `<label for="arrival">Arrival</label>
    <hamur-calendar id="arrival" name="day" locale="en-US" today="2026-11-07" ${attributes}>
      <hamur-calendar-grid><table></table></hamur-calendar-grid>
    </hamur-calendar>`,
  )}</form>`
  document.body.append(container)
  return {
    form: container.querySelector('form')!,
    root: container.querySelector('hamur-calendar') as HTMLElement & { value: string | null },
    fieldset: container.querySelector('fieldset'),
  }
}

const submitted = (form: HTMLFormElement) => [...new FormData(form).entries()]
const cell = (date: string) =>
  document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]`)!

describe('Calendar form association', () => {
  it('renders its grid, has no hidden input and submits the chosen date under the name', async () => {
    const { form, root } = mount()
    await tick()
    expect(form.querySelectorAll('input')).toHaveLength(0)
    expect(document.querySelectorAll('[role="gridcell"]').length).toBeGreaterThan(27)
    expect(submitted(form)).toEqual([['day', '']])
    await userEvent.click(cell('2026-11-09'))
    await tick()
    expect(root.value).toBe('2026-11-09')
    expect(submitted(form)).toEqual([['day', '2026-11-09']])
  })

  it('is labelled by a <label for> and goes back to no date on reset', async () => {
    const { form, root } = mount()
    await tick()
    expect(form.querySelector('label')!.control).toBe(root)
    await userEvent.click(cell('2026-11-09'))
    await tick()
    expect(submitted(form)).toEqual([['day', '2026-11-09']])
    form.reset()
    await tick()
    expect(submitted(form)).toEqual([['day', '']])
  })

  it('blocks a required submit until a date is chosen', async () => {
    const { form } = mount({ attributes: 'required' })
    await tick()
    expect(form.checkValidity()).toBe(false)
    await userEvent.click(cell('2026-11-09'))
    await tick()
    expect(form.checkValidity()).toBe(true)
  })

  it('submits nothing inside a disabled fieldset', async () => {
    const { form, root, fieldset } = mount({ around: '<fieldset>$</fieldset>' })
    root.value = '2026-11-03'
    await tick()
    expect(submitted(form)).toEqual([['day', '2026-11-03']])
    fieldset!.disabled = true
    await tick()
    expect(submitted(form)).toEqual([])
  })
})

describe('Calendar value attribute', () => {
  it('selects the day its value attribute names', async () => {
    mount({ attributes: 'value="2026-11-12"' })
    await tick()
    expect(cell('2026-11-12').getAttribute('aria-selected')).toBe('true')
    expect(cell('2026-11-13').getAttribute('aria-selected')).toBe('false')
  })

  it('lets a click replace it', async () => {
    const { root } = mount({ attributes: 'value="2026-11-12"' })
    await tick()
    await userEvent.click(cell('2026-11-09'))
    await tick()
    expect(root.value).toBe('2026-11-09')
    expect(cell('2026-11-12').getAttribute('aria-selected')).toBe('false')
  })
})
