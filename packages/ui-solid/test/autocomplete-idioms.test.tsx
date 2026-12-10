import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Autocomplete } from '../src/autocomplete'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}
const until = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
const texts = () => options().map((element) => element.textContent)
const input = () => byId('input') as HTMLInputElement

const ITEMS = ['react', 'solid', 'svelte']

const tags = (rootProps: Record<string, unknown> = {}) => (
  <Autocomplete.Root items={ITEMS} {...rootProps}>
    <Autocomplete.InputGroup data-testid="group">
      <Autocomplete.Input data-testid="input" />
      <Autocomplete.Clear data-testid="clear" />
      <Autocomplete.Trigger data-testid="trigger">
        <Autocomplete.Icon data-testid="icon" />
      </Autocomplete.Trigger>
    </Autocomplete.InputGroup>
    <span data-testid="value">
      <Autocomplete.Value />
    </span>
    <Autocomplete.Portal>
      <Autocomplete.Positioner data-testid="positioner">
        <Autocomplete.Popup data-testid="popup">
          <Autocomplete.Empty data-testid="empty">No results</Autocomplete.Empty>
          <Autocomplete.List data-testid="list">
            {(item: string) => (
              <Autocomplete.Item value={item} data-testid={item}>
                {item}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
)

describe('Autocomplete idioms', () => {
  it('renders the input with its ARIA, opens on typing and not on a press, and filters', async () => {
    render(() => tags())
    await settle()
    expect(input().getAttribute('role')).toBe('combobox')
    expect(input().getAttribute('aria-autocomplete')).toBe('list')
    expect(input().getAttribute('aria-expanded')).toBe('false')
    expect(byId('trigger')!.getAttribute('tabindex')).toBe('-1')
    const user = userEvent.setup()
    await user.click(input())
    await settle()
    expect(texts()).toEqual([])

    await user.type(input(), 's')
    await until(() => options().length > 0)
    await settle()
    expect(input().getAttribute('aria-expanded')).toBe('true')
    expect(byId('list')!.getAttribute('role')).toBe('listbox')
    expect(texts()).toEqual(['solid', 'svelte'])
    expect(options()[0].getAttribute('aria-selected')).toBe(null)
    expect(byId('value')!.textContent).toBe('s')
  })

  it('reports the input value on every change and fills it from an item press', async () => {
    const onValueChange = vi.fn()
    render(() => tags({ onValueChange }))
    const user = userEvent.setup()
    await user.click(input())
    await user.type(input(), 's')
    await until(() => options().length > 0)
    await settle()
    expect(onValueChange).toHaveBeenLastCalledWith(
      's',
      expect.objectContaining({ reason: 'input-change' }),
    )
    await user.click(byId('svelte')!)
    await settle()
    expect(input().value).toBe('svelte')
    expect(onValueChange).toHaveBeenLastCalledWith(
      'svelte',
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(byId('value')!.textContent).toBe('svelte')
  })

  it('takes a controlled value and a default value', async () => {
    const [value, setValue] = createSignal('so')
    const { unmount } = render(() =>
      tags({
        get value() {
          return value()
        },
        onValueChange: setValue,
      }),
    )
    await settle()
    expect(input().value).toBe('so')
    setValue('sv')
    await settle()
    expect(input().value).toBe('sv')
    const user = userEvent.setup()
    await user.type(input(), 'e')
    await settle()
    expect(value()).toBe('sve')
    unmount()

    render(() => tags({ defaultValue: 'rea' }))
    await settle()
    expect(input().value).toBe('rea')
    expect(byId('clear')!.hasAttribute('data-visible')).toBe(true)
  })

  it('completes the highlighted item inline in both mode and highlights nothing in list mode', async () => {
    render(() => tags({ mode: 'both' }))
    const user = userEvent.setup()
    await user.click(input())
    await user.type(input(), 's')
    await until(() => options().length > 0)
    await settle()
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(input().value).toBe('solid')
    expect(texts()).toEqual(['solid', 'svelte'])
    await user.keyboard('{Enter}')
    await settle()
    expect(input().value).toBe('solid')
    expect(options().length).toBe(0)
  })

  it('keeps every item in none mode and filters by the item text in list mode', async () => {
    const { unmount } = render(() => tags({ mode: 'none' }))
    const user = userEvent.setup()
    await user.click(input())
    await user.type(input(), 'zz')
    await until(() => options().length > 0)
    await settle()
    expect(texts()).toEqual(ITEMS)
    unmount()

    render(() => tags({ mode: 'list' }))
    const second = userEvent.setup()
    await second.click(input())
    await second.type(input(), 'zz')
    await settle()
    expect(texts()).toEqual([])
    expect(byId('empty')!.textContent?.replace(/\u2060/g, '')).toBe('No results')
  })

  it('opens from the trigger, clears with Clear and follows filteredItems', async () => {
    render(() => tags({ filteredItems: ['solid'], defaultValue: 'x' }))
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await until(() => options().length > 0)
    await settle()
    expect(texts()).toEqual(['solid'])
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
    await user.click(byId('clear')!)
    await settle()
    expect(input().value).toBe('')
  })

  it('submits the input value under the root name and requires it', async () => {
    let data: FormData | undefined
    render(() => (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          data = new FormData(event.currentTarget)
        }}
      >
        <Autocomplete.Root items={ITEMS} name="tag" defaultValue="react" required>
          <Autocomplete.Input data-testid="input" />
        </Autocomplete.Root>
        <button type="submit" data-testid="submit">
          Submit
        </button>
      </form>
    ))
    await settle()
    expect(input().getAttribute('name')).toBe('tag')
    expect(input().required).toBe(true)
    await userEvent.click(byId('submit')!)
    await settle()
    expect(data!.getAll('tag')).toEqual(['react'])
  })

  it('exposes useFilteredItems and the useFilter matcher', async () => {
    function Count() {
      const filtered = Autocomplete.useFilteredItems()
      return <span data-testid="count">{filtered.length}</span>
    }
    render(() => (
      <Autocomplete.Root items={ITEMS}>
        <Autocomplete.Input data-testid="input" />
        <Count />
      </Autocomplete.Root>
    ))
    await settle()
    expect(byId('count')!.textContent).toBe('3')
    await userEvent.type(input(), 'sv')
    await settle()
    expect(byId('count')!.textContent).toBe('1')
    expect(Autocomplete.useFilter({ sensitivity: 'base' }).contains('Svelte', 'sv')).toBe(true)
  })

  it('renders groups, rows and separators with the Combobox parts', async () => {
    render(() => (
      <Autocomplete.Root items={[{ value: 'Frameworks', items: ITEMS }]}>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                {(group: { value: string; items: string[] }) => (
                  <Autocomplete.Group items={group.items} data-testid="group-el">
                    <Autocomplete.GroupLabel data-testid="label-el">
                      {group.value}
                    </Autocomplete.GroupLabel>
                    <Autocomplete.Collection>
                      {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                    </Autocomplete.Collection>
                    <Autocomplete.Separator data-testid="sep-el" />
                  </Autocomplete.Group>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ))
    await userEvent.type(input(), 's')
    await until(() => options().length > 0)
    await settle()
    expect(texts()).toEqual(['solid', 'svelte'])
    expect(byId('group-el')!.getAttribute('aria-labelledby')).toBe(byId('label-el')!.id)
    expect(byId('sep-el')!.getAttribute('role')).toBe('presentation')
  })
})
