import { createApp, h, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { Autocomplete } from '../src/autocomplete'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(render: () => any) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

const FRUITS = ['Apple', 'Apricot', 'Banana', 'Cherry']

describe('Autocomplete', () => {
  it('fills the input with the picked item and reports it through update:value', async () => {
    const user = userEvent.setup()
    const value = ref('')
    mount(() =>
      h(
        Autocomplete.Root,
        {
          items: FRUITS,
          value: value.value,
          'onUpdate:value': (next: string) => {
            value.value = next
          },
        },
        () => [
          h(Autocomplete.Input, { 'data-testid': 'input' }),
          h(Autocomplete.Portal, null, () =>
            h(Autocomplete.Positioner, null, () =>
              h(Autocomplete.Popup, null, () =>
                h(Autocomplete.List, null, (item: string) =>
                  h(Autocomplete.Item, { key: item, value: item }, () => item),
                ),
              ),
            ),
          ),
        ],
      ),
    )
    const input = screen.getByTestId('input') as HTMLInputElement
    await user.type(input, 'ch')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    expect(value.value).toBe('ch')

    await user.click(screen.getByRole('option', { name: 'Cherry' }))
    await waitFor(() => expect(value.value).toBe('Cherry'))
    expect(input).toHaveValue('Cherry')
  })
})
