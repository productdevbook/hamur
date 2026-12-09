import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Select } from '../src/select'
import { Dialog } from '../src/dialog'

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 50))
  flush()
}

describe('Solid Dialog with a list popup inside', () => {
  it('opens a Select from the keyboard inside a dialog', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup>
            <Select.Root items={{ a: 'A', b: 'B' }}>
              <Select.Trigger data-testid="trigger">v</Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="a">
                      <Select.ItemText>A</Select.ItemText>
                    </Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await settle()
    const trigger = document.querySelector<HTMLElement>('[data-testid="trigger"]')!
    trigger.focus()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await userEvent.setup().keyboard('{ArrowDown}')
    await settle()

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })
})
