import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Popover } from '../src/popover'
import { render, screen, waitFor } from './helpers'

@Component({
  imports: [Popover],
  template: `
    <ng-container hamurPopoverRoot announce>
      <button hamurPopoverTrigger data-testid="trigger">More about billing</button>
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner>
          <div hamurPopoverPopup data-testid="popup">Charged on the first of each month.</div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class Host {}

describe('Popover with announce', () => {
  it('keeps focus on the trigger and speaks the text of a press beside it', async () => {
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await waitFor(() => expect(trigger.nextElementSibling).toHaveAttribute('role', 'status'))
    const region = trigger.nextElementSibling!
    expect(region.textContent).toBe('')
    expect(trigger).not.toHaveAttribute('aria-haspopup')

    await user.click(trigger)
    await waitFor(() => expect(region.textContent).toBe('Charged on the first of each month.'))
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'note')
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    expect(document.activeElement).toBe(trigger)

    await user.click(trigger)
    await waitFor(() => expect(region.textContent).toBe(''))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
