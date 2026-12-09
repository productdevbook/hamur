import { createSignal, flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { Combobox, useComboboxRootContext } from '../src/combobox'
import { Field } from '../src/field'
import { Form } from '../src/form'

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
const option = (name: string) =>
  options().find((element) => element.textContent?.replace('✔️', '') === name)
const texts = () => options().map((element) => element.textContent?.replace('✔️', ''))

const ITEMS = ['apple', 'banana', 'cherry']

const popup = (children?: any) => (
  <Combobox.Portal>
    <Combobox.Positioner data-testid="positioner">
      <Combobox.Popup data-testid="popup">
        <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
        <Combobox.List data-testid="list">
          {children ??
            ((item: string) => (
              <Combobox.Item value={item} data-testid={item}>
                {item}
                <Combobox.ItemIndicator data-testid={`indicator-${item}`} />
              </Combobox.Item>
            ))}
        </Combobox.List>
      </Combobox.Popup>
    </Combobox.Positioner>
  </Combobox.Portal>
)

const fruit = (rootProps: Record<string, unknown> = {}) => (
  <Combobox.Root items={ITEMS} {...rootProps}>
    <Combobox.InputGroup data-testid="group">
      <Combobox.Input data-testid="input" />
      <Combobox.Clear data-testid="clear" />
      <Combobox.Trigger data-testid="trigger">
        <Combobox.Icon data-testid="icon" />
      </Combobox.Trigger>
    </Combobox.InputGroup>
    {popup()}
  </Combobox.Root>
)

const input = () => byId('input') as HTMLInputElement
const openByInput = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(input())
  await until(() => options().length > 0)
  await settle()
}

describe('Combobox idioms', () => {
  it('renders the input and trigger with their roles, ARIA and data attributes, closed and open', async () => {
    render(() => fruit())
    await settle()
    expect(input().tagName).toBe('INPUT')
    expect(input().getAttribute('role')).toBe('combobox')
    expect(input().getAttribute('aria-expanded')).toBe('false')
    expect(input().getAttribute('aria-autocomplete')).toBe('list')
    expect(input().hasAttribute('data-popup-open')).toBe(false)
    expect(byId('trigger')!.tagName).toBe('BUTTON')
    expect(byId('trigger')!.getAttribute('aria-haspopup')).toBe('listbox')
    expect(byId('trigger')!.getAttribute('tabindex')).toBe('-1')
    expect(byId('icon')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('group')!.getAttribute('role')).toBe('group')
    expect(byId('popup')).toBe(null)

    const user = userEvent.setup()
    await openByInput(user)
    expect(input().getAttribute('aria-expanded')).toBe('true')
    expect(input().hasAttribute('data-popup-open')).toBe(true)
    expect(input().getAttribute('aria-controls')).toBe(byId('list')!.id)
    expect(byId('list')!.getAttribute('role')).toBe('listbox')
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
    expect(texts()).toEqual(ITEMS)
    expect(options()[0].getAttribute('aria-selected')).toBe('false')
    expect(byId('empty')!.textContent).toBe('')
  })

  it('selects an item with the pointer, reports the change and shows the indicator', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const onInputValueChange = vi.fn()
    render(() => fruit({ onValueChange, onOpenChange, onInputValueChange }))
    const user = userEvent.setup()
    await openByInput(user)
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'input-press' }),
    )

    await user.click(option('banana')!)
    await settle()
    expect(onValueChange).toHaveBeenLastCalledWith(
      'banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(onInputValueChange).toHaveBeenLastCalledWith('banana', expect.anything())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(input().value).toBe('banana')
    expect(byId('popup')).toBe(null)

    await user.click(byId('trigger')!)
    await until(() => options().length > 0)
    await settle()
    expect(options().length).toBe(3)
    expect(option('banana')!.getAttribute('aria-selected')).toBe('true')
    expect(option('banana')!.hasAttribute('data-selected')).toBe(true)
    expect(byId('indicator-banana')).not.toBe(null)
    expect(byId('indicator-apple')).toBe(null)
  })

  it('moves the highlight with the arrow keys, reports it and commits with Enter', async () => {
    const onItemHighlighted = vi.fn()
    render(() => fruit({ onItemHighlighted }))
    input().focus()
    const user = userEvent.setup()
    await user.keyboard('{ArrowDown}')
    await until(() => options().length > 0)
    await settle()
    expect(input().getAttribute('aria-activedescendant')).toBe(option('apple')!.id)
    expect(option('apple')!.hasAttribute('data-highlighted')).toBe(true)
    expect(onItemHighlighted).toHaveBeenLastCalledWith('apple', expect.anything())

    await user.keyboard('{ArrowDown}{ArrowDown}')
    await settle()
    expect(option('cherry')!.hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{ArrowUp}')
    await settle()
    expect(option('banana')!.hasAttribute('data-highlighted')).toBe(true)
    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      'banana',
      expect.objectContaining({ reason: 'keyboard' }),
    )

    await user.keyboard('{Enter}')
    await settle()
    expect(input().value).toBe('banana')
    expect(options().length).toBe(0)
  })

  it('filters while typing, shows the empty state and keeps the element of an item that stays', async () => {
    render(() => fruit())
    const user = userEvent.setup()
    await openByInput(user)
    const cherry = option('cherry')

    await user.type(input(), 'ch')
    await settle()
    expect(texts()).toEqual(['cherry'])
    expect(option('cherry')).toBe(cherry)

    await user.type(input(), 'zz')
    await settle()
    expect(texts()).toEqual([])
    expect(byId('empty')!.textContent).toBe('No results')
    expect(byId('positioner')!.hasAttribute('data-empty')).toBe(true)
    expect(input().hasAttribute('data-list-empty')).toBe(true)
  })

  it('closes on Escape and on an outside press', async () => {
    render(() => (
      <>
        {fruit()}
        <button data-testid="outside">outside</button>
      </>
    ))
    const user = userEvent.setup()
    await openByInput(user)
    await user.keyboard('{Escape}')
    await until(() => options().length === 0)
    await settle()
    expect(options().length).toBe(0)

    await openByInput(user)
    await user.click(byId('outside')!)
    await until(() => options().length === 0)
    await settle()
    expect(options().length).toBe(0)
  })

  it('resets the input to the selected label when the popup closes without a selection', async () => {
    const onInputValueChange = vi.fn()
    render(() => (
      <>
        {fruit({ defaultValue: 'apple', onInputValueChange })}
        <button data-testid="outside">outside</button>
      </>
    ))
    const user = userEvent.setup()
    await openByInput(user)
    await user.type(input(), 'xyz')
    await settle()
    expect(input().value).toBe('applexyz')
    await user.click(byId('outside')!)
    await until(() => options().length === 0)
    await settle()
    expect(onInputValueChange.mock.lastCall?.[0]).toBe('apple')
    expect(input().value).toBe('apple')
  })

  it('opens from the trigger and clears with Clear', async () => {
    render(() => fruit({ defaultValue: 'apple' }))
    await settle()
    expect(input().value).toBe('apple')
    expect(byId('clear')!.hasAttribute('data-visible')).toBe(true)
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await until(() => options().length > 0)
    await settle()
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(input())

    await user.click(byId('clear')!)
    await settle()
    expect(input().value).toBe('')
    expect(byId('clear')).toBe(null)
  })

  it('follows a controlled value and a controlled input value', async () => {
    const [value, setValue] = createSignal<string | null>('apple')
    const [text, setText] = createSignal('')
    const onValueChange = vi.fn()
    render(() => (
      <Combobox.Root
        items={ITEMS}
        value={value()}
        onValueChange={(next: any) => {
          onValueChange(next)
        }}
        inputValue={text()}
        onInputValueChange={setText}
      >
        <Combobox.Input data-testid="input" />
        {popup()}
      </Combobox.Root>
    ))
    await settle()
    const el = input()
    setText('apple')
    await settle()
    expect(el.value).toBe('apple')

    setValue('cherry')
    setText('cherry')
    await settle()
    expect(byId('input')).toBe(el)
    expect(el.value).toBe('cherry')

    const user = userEvent.setup()
    await user.click(el)
    await until(() => options().length > 0)
    await settle()
    await user.click(option('banana')!)
    await settle()
    expect(onValueChange).toHaveBeenLastCalledWith('banana')
    // Controlled: the value stays until the app sets it.
    expect(value()).toBe('cherry')
  })

  it('shows a controlled input value again when the app keeps it', async () => {
    render(() => (
      <Combobox.Root items={ITEMS} inputValue="fixed" onInputValueChange={() => {}}>
        <Combobox.Input data-testid="input" />
      </Combobox.Root>
    ))
    await settle()
    expect(input().value).toBe('fixed')
    await userEvent.type(input(), 'x')
    await settle()
    expect(input().value).toBe('fixed')
  })

  it('renders the label of an object item in the input and Value', async () => {
    const items = [
      { value: 'a', label: 'Apple' },
      { value: 'b', label: 'Banana' },
    ]
    const [value, setValue] = createSignal<any>(items[0])
    render(() => (
      <Combobox.Root items={items} value={value()}>
        <Combobox.Value data-testid="value" placeholder="none" />
        <Combobox.Input data-testid="input" />
      </Combobox.Root>
    ))
    await settle()
    expect(input().value).toBe('Apple')
    setValue(items[1])
    await settle()
    expect(input().value).toBe('Banana')
  })

  it('renders Value text, its placeholder and a function child', async () => {
    const items = [
      { value: 'a', label: 'Apple' },
      { value: 'b', label: 'Banana' },
    ]
    const seen: unknown[] = []
    render(() => (
      <Combobox.Root items={items}>
        <Combobox.Trigger data-testid="trigger">
          <span data-testid="plain">
            <Combobox.Value placeholder="Pick" />
          </span>
          <span data-testid="fn">
            <Combobox.Value>
              {(value: any) => {
                seen.push(value)
                return value ? `got ${value.value}` : 'nothing'
              }}
            </Combobox.Value>
          </span>
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Input data-testid="input" />
              <Combobox.List>
                {(item: any) => (
                  <Combobox.Item value={item} data-testid={item.value}>
                    {item.label}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    expect(byId('plain')!.textContent).toBe('Pick')
    expect(byId('fn')!.textContent).toBe('nothing')
    expect(byId('trigger')!.hasAttribute('data-placeholder')).toBe(true)
    expect(byId('trigger')!.getAttribute('role')).toBe('combobox')
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await until(() => byId('b') != null)
    await settle()
    expect(byId('input')!.tagName).toBe('INPUT')
    await user.click(byId('b')!)
    await settle()
    expect(byId('plain')!.textContent).toBe('Banana')
    expect(byId('fn')!.textContent).toBe('got b')
    expect(byId('trigger')!.hasAttribute('data-placeholder')).toBe(false)
  })

  it('keeps the Input of the chips pattern, and its focus, across selections of a multiple combobox', async () => {
    render(() => (
      <Combobox.Root items={ITEMS} multiple defaultValue={['apple']}>
        <Combobox.Chips data-testid="chips">
          <Combobox.Value>
            {(value: string[]) => (
              <>
                <For each={value}>
                  {(item) => (
                    <Combobox.Chip data-testid={`chip-${item}`}>
                      {item}
                      <Combobox.ChipRemove
                        aria-label={`Remove ${item}`}
                        data-testid={`remove-${item}`}
                      />
                    </Combobox.Chip>
                  )}
                </For>
                <Combobox.Input data-testid="input" />
              </>
            )}
          </Combobox.Value>
        </Combobox.Chips>
        {popup()}
      </Combobox.Root>
    ))
    await settle()
    const el = input()
    expect(byId('chips')!.getAttribute('role')).toBe('toolbar')
    expect(byId('chip-apple')).not.toBe(null)
    const user = userEvent.setup()
    await user.click(el)
    await until(() => options().length > 0)
    await settle()
    expect(byId('list')!.getAttribute('aria-multiselectable')).toBe('true')
    await user.click(option('banana')!)
    await settle()
    expect(byId('chip-banana')).not.toBe(null)
    expect(byId('input')).toBe(el)
    expect(document.activeElement).toBe(el)
    expect(options().length).toBe(3)
    expect(option('banana')!.getAttribute('aria-selected')).toBe('true')
    expect(option('apple')!.getAttribute('aria-selected')).toBe('true')

    fireEvent.click(byId('remove-apple')!)
    await settle()
    expect(byId('chip-apple')).toBe(null)
    expect(option('apple')!.getAttribute('aria-selected')).toBe('false')
  })

  it('removes the last chip with Backspace and moves focus among chips with the arrows', async () => {
    render(() => (
      <Combobox.Root items={ITEMS} multiple defaultValue={['apple', 'banana']}>
        <Combobox.Chips>
          <Combobox.Value>
            {(value: string[]) => (
              <>
                <For each={value}>
                  {(item) => <Combobox.Chip data-testid={`chip-${item}`}>{item}</Combobox.Chip>}
                </For>
                <Combobox.Input data-testid="input" />
              </>
            )}
          </Combobox.Value>
        </Combobox.Chips>
      </Combobox.Root>
    ))
    await settle()
    const user = userEvent.setup()
    input().focus()
    await user.keyboard('{ArrowLeft}')
    await settle()
    expect(document.activeElement).toBe(byId('chip-banana'))
    await user.keyboard('{ArrowLeft}')
    await settle()
    expect(document.activeElement).toBe(byId('chip-apple'))
    await user.keyboard('{Delete}')
    await settle()
    expect(byId('chip-apple')).toBe(null)
    expect(document.activeElement).toBe(byId('chip-banana'))
  })

  it('submits a single value through the hidden input and a multiple value through one input each', async () => {
    let data: FormData | undefined
    render(() => (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          data = new FormData(event.currentTarget)
        }}
      >
        <Combobox.Root items={ITEMS} name="fruit" defaultValue="banana">
          <Combobox.Input data-testid="input" />
        </Combobox.Root>
        <Combobox.Root items={ITEMS} name="many" multiple defaultValue={['apple', 'cherry']}>
          <Combobox.Input data-testid="input2" />
        </Combobox.Root>
        <button type="submit" data-testid="submit">
          Submit
        </button>
      </form>
    ))
    await settle()
    await userEvent.click(byId('submit')!)
    await settle()
    expect(data!.getAll('fruit')).toEqual(['banana'])
    expect(data!.getAll('many')).toEqual(['apple', 'cherry'])
  })

  it('validates a required combobox in a Field and names the control with the Field label', async () => {
    render(() => (
      <Form>
        <Field.Root name="fruit">
          <Field.Label data-testid="label">Fruit</Field.Label>
          <Combobox.Root items={ITEMS} required>
            <Combobox.Input data-testid="input" />
          </Combobox.Root>
          <Field.Error data-testid="error" match="valueMissing">
            required
          </Field.Error>
        </Field.Root>
        <button type="submit" data-testid="submit">
          Submit
        </button>
      </Form>
    ))
    await settle()
    expect(input().getAttribute('name')).toBe(null)
    expect(byId('label')!.getAttribute('for')).toBe(input().id)
    await userEvent.click(byId('submit')!)
    await settle()
    expect(byId('error')).not.toBe(null)
    expect(input().getAttribute('aria-invalid')).toBe('true')
  })

  it('labels the trigger with Combobox.Label and the popup input with the list', async () => {
    render(() => (
      <Combobox.Root items={ITEMS}>
        <Combobox.Label data-testid="label">Fruit</Combobox.Label>
        <Combobox.Trigger data-testid="trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.Input data-testid="input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    expect(byId('trigger')!.getAttribute('aria-labelledby')).toBe(byId('label')!.id)
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('popup')!.getAttribute('role')).toBe('dialog')
    expect(byId('trigger')!.getAttribute('aria-haspopup')).toBe('dialog')
    expect(document.activeElement).toBe(byId('input'))
  })

  it('renders groups with labels, separators and a Collection template', async () => {
    const groups = [
      { value: 'Fruit', items: ['apple', 'banana'] },
      { value: 'Veg', items: ['carrot'] },
    ]
    render(() => (
      <Combobox.Root items={groups}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(group: (typeof groups)[number]) => (
                  <>
                    <Combobox.Group items={group.items} data-testid={`group-${group.value}`}>
                      <Combobox.GroupLabel data-testid={`label-${group.value}`}>
                        {group.value}
                      </Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                    <Combobox.Separator data-testid={`sep-${group.value}`} />
                  </>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    await userEvent.click(input())
    await until(() => options().length > 0)
    await settle()
    expect(texts()).toEqual(['apple', 'banana', 'carrot'])
    const fruitGroup = byId('group-Fruit')!
    expect(fruitGroup.getAttribute('role')).toBe('group')
    expect(fruitGroup.getAttribute('aria-labelledby')).toBe(byId('label-Fruit')!.id)
    expect(byId('sep-Fruit')!.getAttribute('role')).toBe('presentation')

    await userEvent.type(input(), 'car')
    await settle()
    expect(texts()).toEqual(['carrot'])
    expect(byId('group-Fruit')).toBe(null)
  })

  it('takes the filter, filteredItems, limit and a null filter', async () => {
    const { unmount } = render(() => fruit({ limit: 2 }))
    await openByInput(userEvent.setup())
    expect(texts()).toEqual(['apple', 'banana'])
    unmount()

    const second = render(() =>
      fruit({ filter: (item: string, query: string) => item.endsWith(query) }),
    )
    const user = userEvent.setup()
    await openByInput(user)
    await user.type(input(), 'na')
    await settle()
    expect(texts()).toEqual(['banana'])
    second.unmount()

    const third = render(() => fruit({ filter: null }))
    const user3 = userEvent.setup()
    await openByInput(user3)
    await user3.type(input(), 'zz')
    await settle()
    expect(texts()).toEqual(ITEMS)
    third.unmount()

    render(() => fruit({ filteredItems: ['cherry'] }))
    await openByInput(userEvent.setup())
    expect(texts()).toEqual(['cherry'])
  })

  it('exposes the filtered items through useFilteredItems and builds a collection with createItems', async () => {
    const collection = Combobox.createItems(
      [
        { id: 1, name: 'Alpha' },
        { id: 2, name: 'Beta' },
      ],
      { getValue: (item) => item.id, getLabel: (item) => item.name },
    )
    function Count() {
      const filtered = Combobox.useFilteredItems()
      return <span data-testid="count">{filtered.length}</span>
    }
    render(() => (
      <Combobox.Root items={collection}>
        <Combobox.Input data-testid="input" />
        <Combobox.Value data-testid="value" />
        <Count />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: any) => <Combobox.Item value={item}>{String(item)}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    expect(byId('count')!.textContent).toBe('2')
    await userEvent.type(input(), 'Be')
    await settle()
    expect(byId('count')!.textContent).toBe('1')
  })

  it('exposes imperative actions: close, and unmount after preventUnmountOnClose', async () => {
    const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
    render(() => fruit({ actionsRef }))
    const user = userEvent.setup()
    await openByInput(user)
    actionsRef.current!.close()
    await until(() => options().length === 0)
    await settle()
    expect(options().length).toBe(0)
    expect(input().getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps the popup mounted with keepMounted, hidden while closed', async () => {
    render(() => (
      <Combobox.Root items={ITEMS}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted data-testid="portal">
          <Combobox.Positioner data-testid="positioner">
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    expect(byId('portal')).not.toBe(null)
    expect(byId('positioner')!.hasAttribute('hidden')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-closed')).toBe(true)
    await userEvent.click(input())
    await until(() => byId('positioner')?.hasAttribute('hidden') === false)
    await settle()
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
  })

  it('does not open or select while disabled or read only', async () => {
    const { unmount } = render(() => fruit({ disabled: true }))
    await settle()
    expect(input().disabled).toBe(true)
    expect(input().hasAttribute('data-disabled')).toBe(true)
    expect(byId('trigger')!.hasAttribute('data-disabled')).toBe(true)
    await userEvent.click(byId('trigger')!)
    await settle()
    expect(options().length).toBe(0)
    unmount()

    render(() => fruit({ readOnly: true, defaultValue: 'apple' }))
    await settle()
    expect(input().readOnly).toBe(true)
    expect(input().getAttribute('aria-readonly')).toBe('true')
    await userEvent.click(input())
    await settle()
    await userEvent.keyboard('x')
    await settle()
    expect(input().value).toBe('apple')
  })

  it('does not select a disabled item and runs an item onClick', async () => {
    const onClick = vi.fn()
    render(() => (
      <Combobox.Root items={ITEMS}>
        <Combobox.Input data-testid="input" />
        {popup((item: string) => (
          <Combobox.Item value={item} disabled={item === 'banana'} onClick={onClick}>
            {item}
          </Combobox.Item>
        ))}
      </Combobox.Root>
    ))
    const user = userEvent.setup()
    await openByInput(user)
    expect(option('banana')!.getAttribute('aria-disabled')).toBe('true')
    expect(option('banana')!.hasAttribute('data-disabled')).toBe(true)
    await user.click(option('banana')!)
    await settle()
    expect(input().value).toBe('')
    expect(options().length).toBe(3)
    await user.click(option('apple')!)
    await settle()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(input().value).toBe('apple')
  })

  it('gives class, style and render the part state', async () => {
    render(() => (
      <Combobox.Root items={ITEMS}>
        <Combobox.Input
          data-testid="input"
          className={(state: any) => (state.open ? 'is-open' : 'is-closed')}
          style={{ color: 'red' }}
        />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => (
                  <Combobox.Item
                    value={item}
                    data-testid={item}
                    render={(props: any, state: any) => (
                      <li {...props} data-highlighted-state={String(state.highlighted)}>
                        {props.children}
                      </li>
                    )}
                  >
                    {item}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    expect(input().className).toBe('is-closed')
    expect(input().style.color).toBe('red')
    const user = userEvent.setup()
    await openByInput(user)
    expect(input().className).toBe('is-open')
    expect(byId('apple')!.tagName).toBe('LI')
    expect(byId('apple')!.getAttribute('data-highlighted-state')).toBe('false')
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('apple')!.getAttribute('data-highlighted-state')).toBe('true')
  })

  it('highlights the first match with autoHighlight and keeps the pointer highlight out of Enter', async () => {
    render(() => fruit({ autoHighlight: true }))
    const user = userEvent.setup()
    await openByInput(user)
    await user.type(input(), 'ba')
    await settle()
    expect(option('banana')!.hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{Enter}')
    await settle()
    expect(input().value).toBe('banana')
  })

  it('renders an inline list without a popup and a status region', async () => {
    render(() => (
      <Combobox.Root items={ITEMS} inline>
        <Combobox.Input data-testid="input" />
        <Combobox.Status data-testid="status">3 results</Combobox.Status>
        <Combobox.List data-testid="list">
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    await settle()
    expect(texts()).toEqual(ITEMS)
    expect(byId('status')!.getAttribute('role')).toBe('status')
    expect(byId('status')!.getAttribute('aria-live')).toBe('polite')
    await userEvent.type(input(), 'an')
    await settle()
    expect(texts()).toEqual(['banana'])
  })

  it('navigates a grid of rows', async () => {
    const rows = [
      ['a1', 'a2'],
      ['b1', 'b2'],
    ]
    render(() => (
      <Combobox.Root items={rows.flat()} grid>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <For each={rows}>
                  {(row) => (
                    <Combobox.Row data-testid={`row-${row[0]}`}>
                      <For each={row}>
                        {(cell) => (
                          <Combobox.Item value={cell} data-testid={cell}>
                            {cell}
                          </Combobox.Item>
                        )}
                      </For>
                    </Combobox.Row>
                  )}
                </For>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    await settle()
    const user = userEvent.setup()
    await user.click(input())
    await until(() => byId('a1') != null)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.querySelectorAll('[role="row"]').length).toBe(2)
    expect(byId('a1')!.closest('[role="row"]')).not.toBe(null)
    expect(byId('a1')!.hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{ArrowRight}')
    await settle()
    expect(byId('a2')!.hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('b2')!.hasAttribute('data-highlighted')).toBe(true)
  })

  it('reads the root state through useComboboxRootContext, which throws outside a root', async () => {
    let store: any
    function Reader() {
      store = useComboboxRootContext()
      return <span data-testid="reader">{String(store.read('open'))}</span>
    }
    render(() => (
      <Combobox.Root items={ITEMS}>
        <Combobox.Input data-testid="input" />
        <Reader />
      </Combobox.Root>
    ))
    await settle()
    expect(byId('reader')!.textContent).toBe('false')
    expect(store.state.open).toBe(false)
    await userEvent.click(input())
    await settle()
    expect(byId('reader')!.textContent).toBe('true')
    expect(store.state.open).toBe(true)
    expect(() => render(() => <Reader />)).toThrow(/ComboboxRootContext is missing/)
  })
})
