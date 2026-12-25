import { afterEach, expect, it, vi } from 'vitest'
import '../src/date-picker/index'
import '../src/color-picker/index'
import { describePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describePickerForm({
  id: 'date-picker',
  initial: '2026-11-07',
  typed: '01022027',
  value: '2027-01-02',
})

it.each(['date-picker', 'color-picker'])(
  'keeps %s open in sync without echoing writes',
  async (id) => {
    const tag = 'hamur-' + id
    document.body.innerHTML = `<${tag}>
    <${tag}-trigger><button>Open</button></${tag}-trigger>
    <${tag}-portal><${tag}-positioner><${tag}-popup aria-label="Choose"></${tag}-popup></${tag}-positioner></${tag}-portal>
  </${tag}>`
    const picker = document.querySelector<HTMLElement & { open: boolean }>(tag)!
    const trigger = picker.querySelector('button')!
    const changed = vi.fn()
    picker.addEventListener('openchange', changed)
    const tick = () => new Promise((resolve) => setTimeout(resolve, 50))
    await tick()
    picker.open = true
    await tick()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    picker.open = false
    await tick()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(changed).not.toHaveBeenCalled()
    trigger.click()
    await tick()
    expect(changed).toHaveBeenCalledOnce()
    expect(picker.open).toBe(true)
  },
)
