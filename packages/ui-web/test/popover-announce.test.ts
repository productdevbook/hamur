import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/popover/index'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('Popover with announce', () => {
  it('keeps focus on the trigger and speaks the text of a press beside it', async () => {
    document.body.innerHTML = `
      <hamur-popover announce>
        <hamur-popover-trigger><button type="button">More about billing</button></hamur-popover-trigger>
        <hamur-popover-positioner>
          <hamur-popover-popup>Charged on the first of each month.</hamur-popover-popup>
        </hamur-popover-positioner>
      </hamur-popover>`
    const trigger = document.querySelector('button')!
    await vi.waitFor(() => expect(trigger.nextElementSibling?.getAttribute('role')).toBe('status'))
    const region = trigger.nextElementSibling!
    expect(region.textContent).toBe('')
    expect(trigger.hasAttribute('aria-haspopup')).toBe(false)

    await userEvent.click(trigger)
    await vi.waitFor(() => expect(region.textContent).toBe('Charged on the first of each month.'))
    expect(document.querySelector('hamur-popover-popup')!.getAttribute('role')).toBe('note')
    expect(document.activeElement).toBe(trigger)

    await userEvent.click(trigger)
    await vi.waitFor(() => expect(region.textContent).toBe(''))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })
})
