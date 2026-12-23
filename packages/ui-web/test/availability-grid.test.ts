import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/availability-grid/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

type Value = { day: number; start: string; end: string }[]

/** Two weekdays of three hours in a grid the element renders itself. */
async function mount() {
  document.body.innerHTML =
    '<hamur-availability-grid min-time="09:00" max-time="12:00" slot-duration="60"><hamur-availability-grid-grid><table></table></hamur-availability-grid-grid></hamur-availability-grid>'
  const root = document.querySelector('hamur-availability-grid') as HTMLElement & {
    days: number[]
    value: Value
  }
  root.days = [1, 2]
  await tick()
  return root
}

const cell = (day: number, time: string) =>
  document.querySelector<HTMLElement>(`[role=gridcell][data-day="${day}"][data-time="${time}"]`)!

describe('AvailabilityGrid value', () => {
  it('reports a change once when its listener writes the value back', async () => {
    const root = await mount()
    const values: Value[] = []
    root.addEventListener('valuechange', (event) => {
      const { value } = (event as CustomEvent<{ value: Value }>).detail
      values.push(value)
      if (values.length < 5) root.value = value
    })
    await userEvent.click(cell(1, '09:00'))
    await tick()
    expect(values).toEqual([[{ day: 1, start: '09:00', end: '10:00' }]])
    expect(cell(1, '09:00').getAttribute('aria-selected')).toBe('true')
  })

  it('reports no change for a value the page writes', async () => {
    const root = await mount()
    let changes = 0
    root.addEventListener('valuechange', () => (changes += 1))
    root.value = [{ day: 2, start: '10:00', end: '11:00' }]
    await tick()
    expect(cell(2, '10:00').getAttribute('aria-selected')).toBe('true')
    expect(changes).toBe(0)
  })
})
