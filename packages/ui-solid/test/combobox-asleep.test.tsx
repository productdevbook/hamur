import { flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Autocomplete } from '../src/autocomplete'
import { Combobox } from '../src/combobox'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

const COUNT = 100
const ITEMS = ['apple', 'banana']
const indexes = Array.from({ length: COUNT }, (_, index) => index)

describe.each([
  {
    name: 'Combobox',
    Fixture: (props: { index: number }) => (
      <Combobox.Root items={ITEMS}>
        <Combobox.Input data-testid={`input-${props.index}`} />
        <Combobox.Trigger data-testid={`trigger-${props.index}`}>Open</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
  },
  {
    name: 'Autocomplete',
    Fixture: (props: { index: number }) => (
      <Autocomplete.Root items={ITEMS}>
        <Autocomplete.Input data-testid={`input-${props.index}`} />
        <Autocomplete.Trigger data-testid={`trigger-${props.index}`}>Open</Autocomplete.Trigger>
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ),
  },
])('$name asleep', ({ Fixture }) => {
  it('adds no document listener for 100 closed instances, and the first press opens one', async () => {
    const added = vi.spyOn(document, 'addEventListener')
    try {
      render(() => <For each={indexes}>{(index) => <Fixture index={index} />}</For>)
      await settle()
      expect(document.querySelectorAll('[role="combobox"]')).toHaveLength(COUNT)
      expect(document.querySelector('[role="listbox"]')).toBe(null)
      expect(added).toHaveBeenCalledTimes(0)

      await userEvent.click(document.querySelector('[data-testid="trigger-7"]')!)
      await settle()
      expect(document.querySelectorAll('[role="listbox"]')).toHaveLength(1)
      expect(added.mock.calls.length).toBeGreaterThan(0)
    } finally {
      added.mockRestore()
    }
  })
})
