import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Autocomplete } from '../src/autocomplete'

/** Waits for Solid's flush and the frame-deferred work (focus, transitions) that follows it. */
async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const optionTexts = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).map(
    (element) => element.textContent,
  )

function Tags(props: { mode?: 'list' | 'both' | 'inline' | 'none'; onValueChange?: any }) {
  return (
    <Autocomplete.Root
      items={['react', 'solid', 'svelte']}
      mode={props.mode}
      onValueChange={props.onValueChange}
    >
      <Autocomplete.Input data-testid="input" />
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
  )
}

describe('Solid Autocomplete', () => {
  it('exports the parts of upstream', () => {
    const parts = [
      'Root',
      'Value',
      'Trigger',
      'Input',
      'InputGroup',
      'Icon',
      'Clear',
      'List',
      'Status',
      'Portal',
      'Backdrop',
      'Positioner',
      'Popup',
      'Arrow',
      'Group',
      'GroupLabel',
      'Item',
      'Row',
      'Collection',
      'Empty',
      'Separator',
      'useFilter',
      'useFilteredItems',
    ]
    expect(parts.filter((name) => (Autocomplete as Record<string, unknown>)[name] == null)).toEqual(
      [],
    )
  })

  it('opens on typing, filters the items and fills the input on a press', async () => {
    const onValueChange = vi.fn()
    render(() => <Tags onValueChange={onValueChange} />)
    const input = byId('input') as HTMLInputElement

    await userEvent.click(input)
    await settle()
    expect(optionTexts()).toEqual([])

    await userEvent.type(input, 's')
    await settle()
    expect(optionTexts()).toEqual(['solid', 'svelte'])

    await userEvent.click(Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))[1])
    await settle()
    expect(input.value).toBe('svelte')
    expect(onValueChange).toHaveBeenLastCalledWith('svelte', expect.anything())
  })

  it('completes the highlighted item inline in `both` mode', async () => {
    render(() => <Tags mode="both" />)
    const input = byId('input') as HTMLInputElement

    await userEvent.click(input)
    await userEvent.type(input, 's')
    await settle()
    await userEvent.keyboard('{ArrowDown}')
    await settle()

    expect(input.value).toBe('solid')
    // The list stays filtered by what was typed.
    expect(optionTexts()).toEqual(['solid', 'svelte'])
  })
})
