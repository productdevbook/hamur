import { describe, expect, it, vi } from 'vitest'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/** An input replaced while an IME composes in it. Written once in the neutral form. */

function Fruit(props: { field: string; onValueChange: (value: string) => void }) {
  return (
    <Autocomplete.Root
      items={['apple', 'banana', 'cherry']}
      onValueChange={props.onValueChange}
      inline
    >
      <Autocomplete.Input key={props.field} data-testid="input" aria-label="Fruit" />
      <Autocomplete.List>
        {(item: string) => (
          <Autocomplete.Item key={item} value={item}>
            {item}
          </Autocomplete.Item>
        )}
      </Autocomplete.List>
    </Autocomplete.Root>
  )
}

const input = () => screen.getByTestId<HTMLInputElement>('input')

describe('Autocomplete composition', () => {
  const { render } = createRenderer()

  it('serializes free text without passing it to the item converter', async () => {
    const { user } = await render(
      <form data-testid="form">
        <Autocomplete.Root
          name="city"
          items={[{ label: 'Paris' }]}
          itemToStringValue={(item: { label: string }) => item.label.trim()}
        >
          <Autocomplete.Input data-testid="input" />
        </Autocomplete.Root>
      </form>,
    )
    await user.type(input(), 'Par')
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('city')).toBe('Par')
  })

  it('reports what is typed in an input that replaced the composing one', async () => {
    const onValueChange = vi.fn()
    const { setProps } = await render(<Fruit field="one" onValueChange={onValueChange} />)
    const replaced = input()
    await act(async () => replaced.focus())
    await fireEvent.compositionStart(replaced, { data: '' })
    await fireEvent.input(replaced, { target: { value: 'ば' } })
    expect(replaced.value).toBe('ば')

    await setProps({ field: 'two' })
    expect(input()).not.toBe(replaced)
    expect(input().value).toBe('')
    onValueChange.mockClear()

    await act(async () => input().focus())
    await fireEvent.input(input(), { target: { value: 'ban' } })
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['ban'])
    expect(input().value).toBe('ban')
  })
})
