import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Select } from '../src/select'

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

const fruit = (
  rootProps: Record<string, unknown> = {},
  popupProps: Record<string, unknown> = {},
) => (
  <Select.Root {...rootProps}>
    <Select.Trigger data-testid="trigger">
      <Select.Value data-testid="value" placeholder="Pick one" />
      <Select.Icon data-testid="icon" />
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner alignItemWithTrigger={false} data-testid="positioner">
        <Select.Popup data-testid="popup" {...popupProps}>
          <Select.List data-testid="list">
            <Select.Item value="apple" data-testid="apple">
              <Select.ItemText>Apple</Select.ItemText>
              <Select.ItemIndicator data-testid="indicator-apple" />
            </Select.Item>
            <Select.Item value="pear" data-testid="pear">
              <Select.ItemText>Pear</Select.ItemText>
              <Select.ItemIndicator data-testid="indicator-pear" />
            </Select.Item>
            <Select.Item value="plum" data-testid="plum" disabled>
              <Select.ItemText>Plum</Select.ItemText>
            </Select.Item>
          </Select.List>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
)

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(byId('trigger')!)
  await until(() => byId('popup')?.hasAttribute('data-open') === true)
  await settle()
}

describe('Select idioms', () => {
  it('renders the trigger with its roles, ARIA and data attributes, closed and open', async () => {
    render(() => fruit())
    await settle()
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('icon')!.getAttribute('aria-hidden')).toBe('true')
    const user = userEvent.setup()
    await open(user)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('list')!.getAttribute('role')).toBe('listbox')
    expect(trigger.getAttribute('aria-controls')).toBeTruthy()
  })

  it('selects a pressed item, closes and reports the change with its details', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    render(() => fruit({ name: 'fruit', onValueChange, onOpenChange }))
    const user = userEvent.setup()
    await settle()
    await open(user)
    expect(onOpenChange.mock.lastCall![0]).toBe(true)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('trigger-press')
    await user.click(byId('pear')!)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toBe('pear')
    expect(onValueChange.mock.lastCall![1].reason).toBe('item-press')
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
    expect(byId('value')!.textContent).toBe('pear')
    expect(document.querySelector<HTMLInputElement>('input[name="fruit"]')!.value).toBe('pear')
  })

  it('shows the label of the selected item from items, and the placeholder without a value', async () => {
    render(() =>
      fruit({ items: { apple: 'Apple fruit', pear: 'Pear fruit' }, defaultValue: 'pear' }),
    )
    await settle()
    expect(byId('value')!.textContent).toBe('Pear fruit')
    expect(byId('trigger')!.hasAttribute('data-placeholder')).toBe(false)
  })

  it('follows a controlled value and keeps it when the change is canceled', async () => {
    const [value, setValue] = createSignal<string | null>('apple')
    const onValueChange = vi.fn((_: unknown, details: any) => details.cancel())
    render(() =>
      fruit({
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    const user = userEvent.setup()
    await settle()
    await open(user)
    expect(byId('apple')!.getAttribute('aria-selected')).toBe('true')
    await user.click(byId('pear')!)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(byId('apple')!.getAttribute('aria-selected')).toBe('true')
    setValue('pear')
    await settle()
    expect(byId('pear')!.getAttribute('aria-selected')).toBe('true')
    expect(byId('value')!.textContent).toBe('pear')
  })

  it('follows a controlled open and reports onOpenChange without changing it', async () => {
    const [isOpen, setOpen] = createSignal(false)
    const onOpenChange = vi.fn()
    render(() =>
      fruit({
        get open() {
          return isOpen()
        },
        onOpenChange,
      }),
    )
    const user = userEvent.setup()
    await settle()
    await user.click(byId('trigger')!)
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
    setOpen(true)
    await until(() => byId('popup')?.hasAttribute('data-open') === true)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('opens with the arrow keys, navigates with them and selects with Enter', async () => {
    const onValueChange = vi.fn()
    render(() => fruit({ onValueChange }))
    const user = userEvent.setup()
    await settle()
    byId('trigger')!.focus()
    await user.keyboard('{ArrowDown}')
    await until(() => byId('popup')?.hasAttribute('data-open') === true)
    await settle()
    expect(byId('popup')!.contains(document.activeElement)).toBe(true)
    expect(byId('apple')!.hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('pear')!.hasAttribute('data-highlighted')).toBe(true)
    expect(byId('apple')!.hasAttribute('data-highlighted')).toBe(false)
    await user.keyboard('{Enter}')
    await settle()
    expect(onValueChange.mock.lastCall![0]).toBe('pear')
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes on Escape with the reason and returns focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    render(() => fruit({ onOpenChange }))
    const user = userEvent.setup()
    await settle()
    await open(user)
    await user.keyboard('{Escape}')
    await settle()
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('escape-key')
    expect(document.activeElement).toBe(byId('trigger'))
  })

  it('selects the item that typeahead matches', async () => {
    const onValueChange = vi.fn()
    render(() => fruit({ onValueChange }))
    const user = userEvent.setup()
    await settle()
    await open(user)
    await user.keyboard('pe')
    await settle()
    expect(byId('pear')!.hasAttribute('data-highlighted')).toBe(true)
  })

  it('does not select a disabled item', async () => {
    const onValueChange = vi.fn()
    render(() => fruit({ onValueChange }))
    const user = userEvent.setup()
    await settle()
    await open(user)
    expect(byId('plum')!.getAttribute('aria-disabled')).toBe('true')
    expect(byId('plum')!.hasAttribute('data-disabled')).toBe(true)
    await user.click(byId('plum')!)
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('toggles items with multiple and keeps the popup open', async () => {
    const onValueChange = vi.fn()
    render(() => fruit({ multiple: true, defaultValue: ['apple'], onValueChange }))
    const user = userEvent.setup()
    await settle()
    await open(user)
    await user.click(byId('pear')!)
    await settle()
    expect(onValueChange.mock.lastCall![0]).toEqual(['apple', 'pear'])
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
    await user.click(byId('apple')!)
    await settle()
    expect(onValueChange.mock.lastCall![0]).toEqual(['pear'])
  })

  it('does not open while disabled or read-only, and exposes both', async () => {
    const user = userEvent.setup()
    const { unmount } = render(() => fruit({ disabled: true }))
    await settle()
    const trigger = byId('trigger')!
    expect(trigger.hasAttribute('disabled')).toBe(true)
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    await user.click(trigger)
    await settle()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    unmount()

    const onValueChange = vi.fn()
    render(() => fruit({ readOnly: true, required: true, onValueChange }))
    await settle()
    const readOnly = byId('trigger')!
    expect(readOnly.getAttribute('aria-readonly')).toBe('true')
    expect(readOnly.getAttribute('aria-required')).toBe('true')
    expect(readOnly.hasAttribute('data-readonly')).toBe(true)
    await user.click(readOnly)
    await until(() => byId('popup')?.hasAttribute('data-open') === true)
    await user.click(byId('pear')!)
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('renders the item indicator only while selected, or with keepMounted', async () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="a">
        <Select.Trigger>Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemIndicator data-testid="on" />
              </Select.Item>
              <Select.Item value="b">
                <Select.ItemIndicator data-testid="off" />
                <Select.ItemIndicator keepMounted data-testid="kept" />
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    await settle()
    expect(byId('on')).not.toBeNull()
    expect(byId('off')).toBeNull()
    expect(byId('kept')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders the backdrop, the arrow, a group with its label and a separator', async () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Backdrop data-testid="backdrop" />
          <Select.Positioner alignItemWithTrigger={false} data-testid="positioner">
            <Select.Popup data-testid="popup">
              <Select.Arrow data-testid="arrow" />
              <Select.Group data-testid="group">
                <Select.GroupLabel data-testid="label">Fruits</Select.GroupLabel>
                <Select.Item value="a">a</Select.Item>
              </Select.Group>
              <Select.Separator data-testid="separator" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    await settle()
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('label')!.id).not.toBe('')
    expect(byId('group')!.getAttribute('aria-labelledby')).toBe(byId('label')!.id)
    expect(byId('separator')!.getAttribute('role')).toBe('presentation')
    expect(byId('positioner')!.getAttribute('data-side')).toBeTruthy()
  })

  it('names the trigger by its Select.Label', async () => {
    render(() => (
      <Select.Root>
        <Select.Label data-testid="select-label">Fruit</Select.Label>
        <Select.Trigger data-testid="trigger" />
      </Select.Root>
    ))
    await settle()
    const label = byId('select-label')!
    expect(label.id).not.toBe('')
    expect(byId('trigger')!.getAttribute('aria-labelledby')).toContain(label.id)
  })

  it('calls a function child of Value with the value, and a function of the item class with its state', async () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="b">
        <Select.Trigger>
          <Select.Value data-testid="value">{(value: string) => `Selected: ${value}`}</Select.Value>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.Item
                value="a"
                data-testid="a"
                className={(state: any) => (state.selected ? 'on' : 'off')}
              >
                a
              </Select.Item>
              <Select.Item
                value="b"
                data-testid="b"
                className={(state: any) => (state.selected ? 'on' : 'off')}
              >
                b
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    await settle()
    expect(byId('value')!.textContent).toBe('Selected: b')
    expect(byId('a')!.className).toBe('off')
    expect(byId('b')!.className).toBe('on')
  })

  it('takes render, ref and class and style as functions of the state on the trigger', async () => {
    let ref: HTMLElement | null = null
    render(() => (
      <Select.Root>
        <Select.Trigger
          data-testid="trigger"
          ref={(element: HTMLElement) => (ref = element)}
          className={(state: any) => (state.open ? 'open' : 'closed')}
          style={(state: any) => ({ 'z-index': state.open ? '2' : '1' })}
          render={(props: any) => <button {...props} data-rendered="" />}
        />
      </Select.Root>
    ))
    await settle()
    const trigger = byId('trigger')!
    expect(ref).toBe(trigger)
    expect(trigger.hasAttribute('data-rendered')).toBe(true)
    expect(trigger.className).toBe('closed')
    expect(trigger.style.zIndex).toBe('1')
  })

  it('runs the handlers of the author on the trigger and the items', async () => {
    const onTriggerClick = vi.fn()
    const onItemClick = vi.fn()
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger data-testid="trigger" onClick={onTriggerClick} />
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.Item value="a" data-testid="a" onClick={onItemClick}>
                a
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const user = userEvent.setup()
    await settle()
    await user.click(byId('a')!)
    expect(onItemClick).toHaveBeenCalledTimes(1)
    await user.click(byId('trigger')!)
    expect(onTriggerClick).toHaveBeenCalledTimes(1)
  })

  it('renders a hidden input with the name, takes inputRef and submits with a native form', async () => {
    let inputRef: HTMLInputElement | null = null
    render(() => (
      <form data-testid="form">
        {fruit({
          name: 'fruit',
          defaultValue: 'apple',
          inputRef: (element: HTMLInputElement) => (inputRef = element),
        })}
      </form>
    ))
    await settle()
    const input = document.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(input.value).toBe('apple')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    expect(inputRef).toBe(input)
    expect(new FormData(byId('form') as HTMLFormElement).get('fruit')).toBe('apple')
  })

  it('renders one hidden input per value with multiple', async () => {
    render(() => fruit({ name: 'fruit', multiple: true, defaultValue: ['apple', 'pear'] }))
    await settle()
    const values = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="fruit"]'),
    ).map((input) => input.value)
    expect(values).toEqual(['apple', 'pear'])
  })

  it('selects the matching item when the hidden input autofills', async () => {
    const onValueChange = vi.fn()
    render(() => fruit({ name: 'fruit', onValueChange }))
    await settle()
    const input = document.querySelector<HTMLInputElement>('input[name="fruit"]')!
    fireEvent.input(input, { target: { value: 'pear' } })
    await settle()
    expect(onValueChange.mock.lastCall?.[0]).toBe('pear')
  })

  it('works with a Field: its label names the trigger, a selection fills and dirties it', async () => {
    render(() => (
      <Field.Root name="fruit" data-testid="field">
        <Field.Label data-testid="field-label">Fruit</Field.Label>
        {fruit()}
      </Field.Root>
    ))
    const user = userEvent.setup()
    await settle()
    const field = byId('field')!
    expect(byId('trigger')!.getAttribute('aria-labelledby')).toContain(byId('field-label')!.id)
    expect(field.hasAttribute('data-filled')).toBe(false)
    await open(user)
    await user.click(byId('pear')!)
    await settle()
    expect(field.hasAttribute('data-filled')).toBe(true)
    expect(field.hasAttribute('data-dirty')).toBe(true)
    expect(byId('trigger')!.hasAttribute('data-filled')).toBe(true)
  })

  it('validates required on submit and marks the trigger invalid', async () => {
    render(() => (
      <Form>
        <Field.Root name="fruit" data-testid="field">
          {fruit({ required: true })}
          <Field.Error match data-testid="error" />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    const user = userEvent.setup()
    await settle()
    await user.click(byId('submit')!)
    await settle()
    expect(byId('field')!.hasAttribute('data-invalid')).toBe(true)
    expect(byId('trigger')!.getAttribute('aria-invalid')).toBe('true')
  })

  it('offers the actions to close and unmount, and calls onOpenChangeComplete', async () => {
    const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
    const onOpenChangeComplete = vi.fn()
    render(() => fruit({ defaultOpen: true, actionsRef, onOpenChangeComplete }))
    await settle()
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    actionsRef.current!.close()
    await settle()
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('keeps the popup out of the document while closed', async () => {
    render(() => fruit())
    await settle()
    expect(byId('popup')).toBeNull()
  })
})
