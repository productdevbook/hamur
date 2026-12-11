import { afterEach, expect, it } from 'vitest'

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))

afterEach(() => {
  document.body.innerHTML = ''
})

it('binds the Trigger, Portal and Popup written before the picker is defined', async () => {
  const container = document.createElement('div')
  container.innerHTML = `<hamur-date-picker locale="en-US" today="2026-11-07">
    <hamur-date-picker-trigger><button type="button">Open</button></hamur-date-picker-trigger>
    <hamur-date-picker-portal>
      <hamur-date-picker-positioner>
        <hamur-date-picker-popup aria-label="Dates"></hamur-date-picker-popup>
      </hamur-date-picker-positioner>
    </hamur-date-picker-portal>
  </hamur-date-picker>`
  document.body.append(container)
  await import('../src/date-picker/index')
  await tick(100)
  const trigger = container.querySelector('button')!
  expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(trigger.getAttribute('aria-label')).toBe('Choose date')
  expect(document.body.querySelector(':scope > hamur-date-picker-portal')).not.toBeNull()
})

it('binds the Color picker Trigger written before the picker is defined', async () => {
  const container = document.createElement('div')
  container.innerHTML = `<hamur-color-picker value="#6699cc" aria-label="Accent">
    <hamur-color-picker-trigger><button type="button">Open</button></hamur-color-picker-trigger>
    <hamur-color-picker-portal>
      <hamur-color-picker-positioner>
        <hamur-color-picker-popup></hamur-color-picker-popup>
      </hamur-color-picker-positioner>
    </hamur-color-picker-portal>
  </hamur-color-picker>`
  document.body.append(container)
  await import('../src/color-picker/index')
  await tick(100)
  const trigger = container.querySelector('button')!
  expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
})
