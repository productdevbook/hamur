import { describe, expect, it, vi } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/** A filter input replaced while an IME composes in it. Written once in the neutral form. */

function Filter(props: { field: string; onValueChange: (value: string) => void }) {
  return (
    <Menu.FilterProvider onValueChange={props.onValueChange}>
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input key={props.field} data-testid="input" aria-label="Filter actions" />
              <Menu.List>
                <Menu.Item>Rename</Menu.Item>
                <Menu.Item>Delete</Menu.Item>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}

const input = () => screen.getByTestId<HTMLInputElement>('input')

describe('Menu filter composition', () => {
  const { render } = createRenderer()

  it('ignores a composing Enter with keyCode 13', async () => {
    await render(<Filter field="one" onValueChange={vi.fn()} />)
    await waitFor(() => expect(input()).toHaveFocus())
    await fireEvent.keyDown(input(), { key: 'ArrowDown' })
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      isComposing: true,
      keyCode: 13,
      which: 13,
      cancelable: true,
      bubbles: true,
    })
    await fireEvent(input(), event)
    expect(event.defaultPrevented).toBe(false)
    expect(input()).toHaveFocus()
  })

  it('ignores a composing arrow on a closed trigger', async () => {
    await render(
      <Menu.Root>
        <Menu.Trigger>Actions</Menu.Trigger>
      </Menu.Root>,
    )
    const trigger = screen.getByText('Actions')
    await act(async () => trigger.focus())
    await fireEvent.keyDown(trigger, { key: 'ArrowDown', isComposing: true })
    expect(trigger).not.toHaveAttribute('aria-expanded', 'true')
  })

  it('filters by what is typed in an input that replaced the composing one', async () => {
    const onValueChange = vi.fn()
    const { setProps } = await render(<Filter field="one" onValueChange={onValueChange} />)
    await waitFor(() => {
      expect(input()).toHaveFocus()
    })
    const replaced = input()
    await fireEvent.compositionStart(replaced, { data: '' })
    await fireEvent.input(replaced, { target: { value: 'に' } })
    expect(replaced.value).toBe('に')

    await setProps({ field: 'two' })
    expect(input()).not.toBe(replaced)
    expect(input().value).toBe('')

    await fireEvent.input(input(), { target: { value: 'ren' } })
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['ren'])
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBe(null)
    })
    expect(screen.getByRole('menuitem', { name: 'Rename' })).not.toBe(null)
  })
})
