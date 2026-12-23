import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { Popover } from '../src/popover'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

describe('Vue Popover with announce', () => {
  it('keeps focus on the trigger and speaks the text of a press beside it', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const app = createApp({
      render: () =>
        h(Popover.Root, { announce: true }, () => [
          h(Popover.Trigger, { 'data-testid': 'trigger' }, () => 'More about billing'),
          h(Popover.Positioner, null, () => [
            h(
              Popover.Popup,
              { 'data-testid': 'popup' },
              () => 'Charged on the first of each month.',
            ),
          ]),
        ]),
    })
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })
    const trigger = screen.getByTestId('trigger')
    await waitFor(() => expect(trigger.nextElementSibling).toHaveAttribute('role', 'status'))
    const region = trigger.nextElementSibling!
    expect(region.textContent).toBe('')
    expect(trigger).not.toHaveAttribute('aria-haspopup')

    trigger.focus()
    trigger.click()
    await waitFor(() => expect(region.textContent).toBe('Charged on the first of each month.'))
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'note')
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    expect(document.activeElement).toBe(trigger)

    trigger.click()
    await waitFor(() => expect(region.textContent).toBe(''))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
