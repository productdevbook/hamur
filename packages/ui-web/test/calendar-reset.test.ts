import { afterEach, expect, it } from 'vitest'
import '../src/month-calendar/index'
import '../src/month-range-calendar/index'
import '../src/year-calendar/index'
import '../src/year-range-calendar/index'
import { changesOnReset } from './reset-events'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

it.each([
  { name: 'month-calendar', initial: 'month', next: 'year' },
  { name: 'month-range-calendar', initial: 'month', next: 'year' },
  { name: 'year-calendar', initial: 'year', next: 'month' },
  { name: 'year-range-calendar', initial: 'year', next: 'month' },
])('restores the $name view silently on reset', async ({ name, initial, next }) => {
  const form = document.createElement('form')
  form.innerHTML = `<hamur-${name} name="period" aria-label="Period"></hamur-${name}>`
  document.body.append(form)
  const root = form.firstElementChild as HTMLElement & { view: string }
  await tick()
  expect(root.view).toBe(initial)
  root.view = next
  await tick()
  expect(root.view).toBe(next)
  const changes = changesOnReset(form, name, 'viewchange')
  form.reset()
  await tick()
  expect(root.view).toBe(initial)
  expect(changes).toEqual([])
})
