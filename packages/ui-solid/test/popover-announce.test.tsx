import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Popover } from '../src/popover'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe('Solid Popover with announce', () => {
  it('keeps focus on the trigger and speaks the text of a press beside it', async () => {
    render(() => (
      <Popover.Root announce>
        <Popover.Trigger data-testid="trigger">More about billing</Popover.Trigger>
        <Popover.Positioner>
          <Popover.Popup data-testid="popup">Charged on the first of each month.</Popover.Popup>
        </Popover.Positioner>
      </Popover.Root>
    ))
    flush()
    const trigger = byId('trigger')!
    await until(() => trigger.nextElementSibling?.getAttribute('role') === 'status')
    const region = trigger.nextElementSibling!
    expect(region.getAttribute('role')).toBe('status')
    expect(region.textContent).toBe('')
    expect(trigger.hasAttribute('aria-haspopup')).toBe(false)

    trigger.focus()
    trigger.click()
    await until(() => region.textContent !== '')
    expect(region.textContent).toBe('Charged on the first of each month.')
    expect(byId('popup')!.getAttribute('role')).toBe('note')
    expect(trigger.getAttribute('aria-controls')).toBe(byId('popup')!.id)
    expect(document.activeElement).toBe(trigger)

    trigger.click()
    await until(() => region.textContent === '')
    expect(region.textContent).toBe('')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })
})
