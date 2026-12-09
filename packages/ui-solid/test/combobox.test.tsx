import { createSignal, flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { Combobox } from '../src/combobox'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Input } from '../src/input'

/** Waits for Solid's flush and the frame-deferred work (focus, transitions) that follows it. */
async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
const option = (name: string) => options().find((element) => element.textContent === name)

function Fruits(props: { items?: string[]; onItemHighlighted?: (value: any) => void }) {
  return (
    <Combobox.Root
      items={props.items ?? ['apple', 'banana', 'cherry']}
      onItemHighlighted={props.onItemHighlighted}
    >
      <Combobox.Input data-testid="input" />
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
  )
}

describe('Solid Combobox', () => {
  it('exports the parts of upstream', () => {
    const parts = [
      'Root',
      'Label',
      'Value',
      'Input',
      'InputGroup',
      'Trigger',
      'List',
      'Status',
      'Portal',
      'Backdrop',
      'Positioner',
      'Popup',
      'Arrow',
      'Icon',
      'Group',
      'GroupLabel',
      'Item',
      'ItemIndicator',
      'Chips',
      'Chip',
      'ChipRemove',
      'Row',
      'Collection',
      'Empty',
      'Clear',
      'Separator',
      'useFilter',
      'useFilteredItems',
      'createItems',
    ]
    expect(parts.filter((name) => (Combobox as Record<string, unknown>)[name] == null)).toEqual([])
  })

  it('moves the highlight with the arrow keys and selects with Enter', async () => {
    render(() => <Fruits />)
    const input = byId('input') as HTMLInputElement
    input.focus()

    await userEvent.keyboard('{ArrowDown}')
    await settle()
    expect(input.getAttribute('aria-activedescendant')).toBe(option('apple')!.id)

    await userEvent.keyboard('{ArrowDown}')
    await settle()
    expect(input.getAttribute('aria-activedescendant')).toBe(option('banana')!.id)
    expect(option('banana')!.hasAttribute('data-highlighted')).toBe(true)

    await userEvent.keyboard('{Enter}')
    await settle()
    expect(input.value).toBe('banana')
    expect(options()).toHaveLength(0)
  })

  it('keeps the focus on the input when a pointer press opens the popup', async () => {
    render(() => <Fruits />)
    const input = byId('input') as HTMLInputElement

    await userEvent.click(input)
    await settle()

    expect(options()).toHaveLength(3)
    expect(document.activeElement).toBe(input)
  })

  it('filters while typing and keeps the element of an item that stays', async () => {
    render(() => <Fruits />)
    const input = byId('input') as HTMLInputElement
    await userEvent.click(input)
    await settle()
    const cherry = option('cherry')

    await userEvent.type(input, 'ch')
    await settle()

    expect(options().map((element) => element.textContent)).toEqual(['cherry'])
    expect(option('cherry')).toBe(cherry)
  })

  it('gives an item the index a template passed on as the item moves', async () => {
    render(() => (
      <Combobox.Root items={['apple', 'banana', 'cherry']}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string, index: number) => (
                  <Combobox.Item value={item} index={index}>
                    {item}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    const input = byId('input') as HTMLInputElement
    await userEvent.click(input)
    await settle()
    const cherry = option('cherry')

    await userEvent.type(input, 'c')
    await userEvent.keyboard('{ArrowDown}')
    await settle()
    expect(option('cherry')).toBe(cherry)
    expect(cherry!.hasAttribute('data-highlighted')).toBe(true)

    await userEvent.keyboard('{Enter}')
    await settle()
    expect(input.value).toBe('cherry')
  })

  it('clears the pointer highlight when the pointer leaves the item', async () => {
    const onItemHighlighted = vi.fn()
    render(() => <Fruits onItemHighlighted={onItemHighlighted} />)
    await userEvent.click(byId('input')!)
    await settle()

    await userEvent.hover(option('banana')!)
    await settle()
    expect(onItemHighlighted).toHaveBeenLastCalledWith('banana', expect.anything())

    await userEvent.unhover(option('banana')!)
    await settle()
    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      undefined,
      expect.objectContaining({ reason: 'pointer' }),
    )
  })

  it('updates the input when a controlled value changes', async () => {
    const items = [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
    ]
    const [value, setValue] = createSignal(items[0])
    render(() => (
      <Combobox.Root items={items} value={value()}>
        <Combobox.Input data-testid="input" />
      </Combobox.Root>
    ))
    const input = byId('input') as HTMLInputElement
    expect(input.value).toBe('Apple')

    setValue(items[1])
    await settle()

    expect(byId('input')).toBe(input)
    expect(input.value).toBe('Banana')
  })

  it('removes the Clear button once the value is cleared', async () => {
    render(() => (
      <Combobox.Root items={['apple', 'banana']} defaultValue="apple">
        <Combobox.Input data-testid="input" />
        <Combobox.Clear data-testid="clear" />
      </Combobox.Root>
    ))
    const input = byId('input') as HTMLInputElement
    expect(byId('clear')).not.toBe(null)

    await userEvent.click(byId('clear')!)
    await settle()

    expect(input.value).toBe('')
    expect(byId('clear')).toBe(null)
  })

  it('works with a Field-aware input in the render prop', async () => {
    const onFormSubmit = vi.fn()
    render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="country">
          <Combobox.Root items={['France', 'Germany']} required>
            <Combobox.Input render={(props: any) => <Input {...props} data-testid="input" />} />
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
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))
    const input = byId('input') as HTMLInputElement
    expect(input.getAttribute('name')).toBe('country')

    await userEvent.click(input)
    await settle()
    await userEvent.click(option('France')!)
    await settle()
    await userEvent.click(document.querySelector('button[type="submit"]')!)
    await settle()

    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ country: 'France' })
  })
})

/** Upstream's chips pattern: the input is rendered by `Combobox.Value`'s function child. */
function Chips() {
  return (
    <Combobox.Root items={['apple', 'banana', 'cherry']} multiple defaultValue={['apple']}>
      <Combobox.Chips>
        <Combobox.Value>
          {(value: string[]) => (
            <>
              <For each={value}>
                {(item) => (
                  <Combobox.Chip data-testid={`chip-${item}`}>
                    {item}
                    <Combobox.ChipRemove aria-label={`Remove ${item}`} />
                  </Combobox.Chip>
                )}
              </For>
              <Combobox.Input data-testid="input" />
            </>
          )}
        </Combobox.Value>
      </Combobox.Chips>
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
  )
}

describe('Solid Combobox chips', () => {
  it('keeps the input of the chips pattern, and its focus, across selections', async () => {
    render(() => <Chips />)
    const input = byId('input') as HTMLInputElement
    await userEvent.click(input)
    await settle()

    await userEvent.click(option('banana')!)
    await settle()

    expect(byId('chip-banana')).not.toBe(null)
    expect(byId('input')).toBe(input)
    expect(document.activeElement).toBe(input)
    expect(option('banana')!.getAttribute('aria-selected')).toBe('true')
  })

  it('focuses the next chip after removing one with Delete', async () => {
    render(() => (
      <Combobox.Root multiple defaultValue={['apple', 'banana', 'cherry']}>
        <Combobox.Chips>
          <Combobox.Value>
            {(value: string[]) => (
              <>
                <For each={value}>
                  {(item) => <Combobox.Chip data-testid={`chip-${item}`}>{item}</Combobox.Chip>}
                </For>
                <Combobox.Input />
              </>
            )}
          </Combobox.Value>
        </Combobox.Chips>
      </Combobox.Root>
    ))
    byId('chip-banana')!.focus()

    await userEvent.keyboard('{Delete}')
    await settle()

    expect(byId('chip-banana')).toBe(null)
    expect(document.activeElement).toBe(byId('chip-cherry'))
  })

  it('removes a chip with its remove button', async () => {
    render(() => <Chips />)
    expect(byId('chip-apple')).not.toBe(null)

    fireEvent.click(document.querySelector('[aria-label="Remove apple"]')!)
    await settle()

    expect(byId('chip-apple')).toBe(null)
  })
})
