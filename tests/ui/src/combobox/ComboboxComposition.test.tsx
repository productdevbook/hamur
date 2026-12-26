import { describe, expect, it, vi } from 'vitest'
import { Combobox } from '@base-ui/react/combobox'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/** An input replaced while an IME composes in it. Written once in the neutral form. */

function Fruit(props: { field: string; onInputValueChange: (value: string) => void }) {
  return (
    <Combobox.Root
      items={['apple', 'banana', 'cherry']}
      onInputValueChange={props.onInputValueChange}
      inline
    >
      <Combobox.Input key={props.field} data-testid="input" aria-label="Fruit" />
      <Combobox.List>
        {(item: string) => (
          <Combobox.Item key={item} value={item}>
            {item}
          </Combobox.Item>
        )}
      </Combobox.List>
    </Combobox.Root>
  )
}

const input = () => screen.getByTestId<HTMLInputElement>('input')

describe('Combobox composition', () => {
  const { render } = createRenderer()

  it('leaves composing keys to the input', async () => {
    await render(<Fruit field="one" onInputValueChange={vi.fn()} />)
    await act(async () => input().focus())
    expect(await fireEvent.keyDown(input(), { key: 'Home', isComposing: true })).toBe(true)
    expect(await fireEvent.keyDown(input(), { key: 'ArrowDown', isComposing: true })).toBe(true)
  })

  it('reports what is typed in an input that replaced the composing one', async () => {
    const onInputValueChange = vi.fn()
    const { setProps } = await render(<Fruit field="one" onInputValueChange={onInputValueChange} />)
    const replaced = input()
    await act(async () => replaced.focus())
    await fireEvent.compositionStart(replaced, { data: '' })
    await fireEvent.input(replaced, { target: { value: 'ば' } })
    expect(replaced.value).toBe('ば')

    await setProps({ field: 'two' })
    expect(input()).not.toBe(replaced)
    expect(input().value).toBe('')
    onInputValueChange.mockClear()

    await act(async () => input().focus())
    await fireEvent.input(input(), { target: { value: 'ban' } })
    expect(onInputValueChange.mock.calls.map((call) => call[0])).toEqual(['ban'])
    expect(input().value).toBe('ban')
  })
})
