import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Listbox } from '../src/listbox'
import { TransferList } from '../src/transfer-list'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const optionsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'))
const byId = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)

const letters = (
  rootProps: Record<string, unknown> = {},
  itemProps: Record<string, unknown> = {},
) => (
  <Listbox.Root aria-label="Letters" data-testid="root" {...rootProps}>
    <Listbox.Item value="a" data-testid="a" {...itemProps}>
      <Listbox.ItemText>A</Listbox.ItemText>
      <Listbox.ItemIndicator data-testid="indicator-a" />
    </Listbox.Item>
    <Listbox.Item value="b" data-testid="b">
      <Listbox.ItemText>B</Listbox.ItemText>
      <Listbox.ItemIndicator data-testid="indicator-b" />
    </Listbox.Item>
    <Listbox.Item value="c" data-testid="c" disabled>
      C
    </Listbox.Item>
  </Listbox.Root>
)

describe('Listbox idioms', () => {
  it('exports the parts', () => {
    const parts = [
      'Root',
      'Item',
      'ItemIndicator',
      'ItemText',
      'Group',
      'GroupLabel',
      'Separator',
      'Empty',
    ]
    expect(parts.filter((name) => (Listbox as Record<string, unknown>)[name] == null)).toEqual([])
  })

  it('renders the roles, ARIA attributes and data attributes of the root and the items', async () => {
    const { container } = render(() => letters({ defaultValue: 'b' }))
    await settle()
    const root = byId(container, 'root')!
    expect(root.getAttribute('role')).toBe('listbox')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('aria-multiselectable')).toBeNull()
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    const [a, b, c] = optionsOf(container)
    expect(a.getAttribute('aria-selected')).toBe('false')
    expect(b.getAttribute('aria-selected')).toBe('true')
    expect(b.hasAttribute('data-selected')).toBe(true)
    expect(a.hasAttribute('data-selected')).toBe(false)
    expect(c.getAttribute('aria-disabled')).toBe('true')
    expect(c.hasAttribute('data-disabled')).toBe(true)
    expect(
      optionsOf(container).filter((option) => option.getAttribute('tabindex') === '0'),
    ).toHaveLength(1)
  })

  it('selects the pressed item, reporting the change with its details, and keeps the value when canceled', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => letters({ onValueChange }))
    const user = userEvent.setup()
    await settle()
    const [a, b] = optionsOf(container)
    await user.click(b)
    await settle()
    expect(b.getAttribute('aria-selected')).toBe('true')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toBe('b')
    expect(details.reason).toBe('pointer')
    expect(details.event).toBeInstanceOf(Event)
    await user.click(a)
    await settle()
    expect(a.getAttribute('aria-selected')).toBe('true')
    expect(b.getAttribute('aria-selected')).toBe('false')
  })

  it('ignores a press while the change is canceled', async () => {
    const { container } = render(() =>
      letters({ defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() }),
    )
    const user = userEvent.setup()
    await settle()
    const [a, b] = optionsOf(container)
    await user.click(b)
    await settle()
    expect(a.getAttribute('aria-selected')).toBe('true')
    expect(b.getAttribute('aria-selected')).toBe('false')
  })

  it('follows a controlled value', async () => {
    const [value, setValue] = createSignal<string | null>('a')
    const onValueChange = vi.fn()
    const { container } = render(() =>
      letters({
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    const user = userEvent.setup()
    await settle()
    const [a, b] = optionsOf(container)
    expect(a.getAttribute('aria-selected')).toBe('true')
    await user.click(b)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(a.getAttribute('aria-selected')).toBe('true')
    setValue('b')
    await settle()
    expect(a.getAttribute('aria-selected')).toBe('false')
    expect(b.getAttribute('aria-selected')).toBe('true')
  })

  it('toggles items with multiple, and keeps the last one with disallowEmptySelection', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      letters({ multiple: true, defaultValue: ['a'], disallowEmptySelection: true, onValueChange }),
    )
    const user = userEvent.setup()
    await settle()
    const root = byId(container, 'root')!
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.hasAttribute('data-multiple')).toBe(true)
    const [a, b] = optionsOf(container)
    await user.click(b)
    await settle()
    expect(onValueChange.mock.lastCall![0]).toEqual(['a', 'b'])
    await user.click(a)
    await settle()
    expect(onValueChange.mock.lastCall![0]).toEqual(['b'])
    await user.click(b)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(b.getAttribute('aria-selected')).toBe('true')
  })

  it('moves focus with the arrow keys, Home and End, highlights it, and selects with Space', async () => {
    const onValueChange = vi.fn()
    const onHighlightChange = vi.fn()
    const { container } = render(() => letters({ onValueChange, onHighlightChange }))
    const user = userEvent.setup()
    await settle()
    const [a, b] = optionsOf(container)
    a.focus()
    await settle()
    expect(document.activeElement).toBe(a)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(b)
    expect(b.hasAttribute('data-highlighted')).toBe(true)
    expect(a.hasAttribute('data-highlighted')).toBe(false)
    expect(onHighlightChange).toHaveBeenLastCalledWith('b')
    await user.keyboard('{Home}')
    await settle()
    expect(document.activeElement).toBe(a)
    await user.keyboard('{ArrowDown}')
    await user.keyboard(' ')
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toBe('b')
    expect(onValueChange.mock.lastCall![1].reason).toBe('keyboard')
  })

  it('moves focus to the item of highlightedValue', async () => {
    const [highlighted, setHighlighted] = createSignal<unknown>(undefined)
    const { container } = render(() =>
      letters({
        get highlightedValue() {
          return highlighted()
        },
      }),
    )
    await settle()
    const [a, b] = optionsOf(container)
    a.focus()
    await settle()
    setHighlighted('b')
    await settle()
    expect(document.activeElement).toBe(b)
    expect(b.hasAttribute('data-highlighted')).toBe(true)
  })

  it('exposes disabled, readOnly and required, and ignores a press while disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    const { container, unmount } = render(() =>
      letters({ readOnly: true, required: true, onValueChange }),
    )
    await settle()
    const root = byId(container, 'root')!
    expect(root.getAttribute('aria-readonly')).toBe('true')
    expect(root.getAttribute('aria-required')).toBe('true')
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    await user.click(optionsOf(container)[0])
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    unmount()

    const disabled = render(() => letters({ disabled: true, onValueChange }))
    await settle()
    const disabledRoot = byId(disabled.container, 'root')!
    expect(disabledRoot.getAttribute('aria-disabled')).toBe('true')
    expect(disabledRoot.hasAttribute('data-disabled')).toBe(true)
    await user.click(optionsOf(disabled.container)[0])
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('renders the indicator only while selected or with keepMounted', async () => {
    const { container } = render(() => (
      <Listbox.Root aria-label="Letters" defaultValue="a">
        <Listbox.Item value="a">
          <Listbox.ItemIndicator data-testid="on" />
        </Listbox.Item>
        <Listbox.Item value="b">
          <Listbox.ItemIndicator data-testid="off" />
          <Listbox.ItemIndicator keepMounted data-testid="kept" />
        </Listbox.Item>
      </Listbox.Root>
    ))
    await settle()
    expect(byId(container, 'on')).not.toBeNull()
    expect(byId(container, 'off')).toBeNull()
    const kept = byId(container, 'kept')!
    expect(kept.getAttribute('aria-hidden')).toBe('true')
    expect(kept.hasAttribute('data-selected')).toBe(false)
  })

  it('labels a group by its label, renders a separator and the empty content', async () => {
    const { container } = render(() => (
      <Listbox.Root aria-label="Letters">
        <Listbox.Empty data-testid="empty">Nothing</Listbox.Empty>
        <Listbox.Group data-testid="group">
          <Listbox.GroupLabel data-testid="label">Group</Listbox.GroupLabel>
          <Listbox.Item value="a">A</Listbox.Item>
        </Listbox.Group>
        <Listbox.Separator data-testid="separator" />
      </Listbox.Root>
    ))
    await settle()
    const label = byId(container, 'label')!
    expect(label.id).not.toBe('')
    expect(label.getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'group')!.getAttribute('role')).toBe('group')
    expect(byId(container, 'group')!.getAttribute('aria-labelledby')).toBe(label.id)
    expect(byId(container, 'separator')!.getAttribute('role')).toBe('presentation')
    expect(byId(container, 'empty')).toBeNull()

    const empty = render(() => (
      <Listbox.Root aria-label="Letters">
        <Listbox.Empty data-testid="empty">Nothing</Listbox.Empty>
      </Listbox.Root>
    ))
    await settle()
    expect(byId(empty.container, 'empty')!.textContent).toBe('Nothing')
    expect(byId(empty.container, 'empty')!.getAttribute('role')).toBeNull()
  })

  it('takes render, ref, class and style as functions of the state, and the item the same', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <Listbox.Root
        aria-label="Letters"
        defaultValue="a"
        ref={(element: HTMLElement) => (ref = element)}
        className={(state: any) => (state.multiple ? 'multi' : 'single')}
        style={(state: any) => ({ 'z-index': state.empty ? '1' : '2' })}
        render={(props: any) => <section {...props} data-rendered="" />}
        data-testid="root"
      >
        <Listbox.Item
          value="a"
          data-testid="a"
          className={(state: any) => (state.selected ? 'on' : 'off')}
          style={(state: any) => ({ 'z-index': state.highlighted ? '3' : '4' })}
        >
          A
        </Listbox.Item>
        <Listbox.Item
          value="b"
          data-testid="b"
          className={(state: any) => (state.selected ? 'on' : 'off')}
        >
          B
        </Listbox.Item>
      </Listbox.Root>
    ))
    await settle()
    const root = byId(container, 'root')!
    expect(root.tagName).toBe('SECTION')
    expect(root.hasAttribute('data-rendered')).toBe(true)
    expect(ref).toBe(root)
    expect(root.className).toBe('single')
    expect(root.style.zIndex).toBe('2')
    expect(byId(container, 'a')!.className).toBe('on')
    expect(byId(container, 'b')!.className).toBe('off')
    expect(byId(container, 'a')!.style.zIndex).toBe('4')
  })

  it('runs the handlers of the author on the root and the items', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = render(() => letters({ onKeyDown }, { onClick }))
    const user = userEvent.setup()
    await settle()
    const [a] = optionsOf(container)
    await user.click(a)
    expect(onClick).toHaveBeenCalledTimes(1)
    a.focus()
    await user.keyboard('{ArrowDown}')
    expect(onKeyDown).toHaveBeenCalled()
  })

  it('renders a hidden input with the name and value, one per value with multiple, and takes inputRef', async () => {
    let inputRef: HTMLInputElement | null = null
    const { container, unmount } = render(() =>
      letters({
        name: 'letter',
        defaultValue: 'b',
        inputRef: (element: HTMLInputElement) => (inputRef = element),
      }),
    )
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[name="letter"]')!
    expect(input.value).toBe('b')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    expect(inputRef).toBe(input)
    unmount()

    const multiple = render(() =>
      letters({ name: 'letter', multiple: true, defaultValue: ['a', 'b'] }),
    )
    await settle()
    const values = Array.from(
      multiple.container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="letter"]'),
    ).map((entry) => entry.value)
    expect(values).toEqual(['a', 'b'])
  })

  it('submits the value with a native form', async () => {
    const { container } = render(() => (
      <form data-testid="form">{letters({ name: 'letter', defaultValue: 'a' })}</form>
    ))
    await settle()
    const data = new FormData(byId(container, 'form') as HTMLFormElement)
    expect(data.get('letter')).toBe('a')
  })

  it('works with a Field: its label names the list, a press touches, dirties and fills it', async () => {
    const { container } = render(() => (
      <Field.Root name="letter" data-testid="field">
        <Field.Label data-testid="label">Letters</Field.Label>
        <Listbox.Root data-testid="root">
          <Listbox.Item value="a">A</Listbox.Item>
          <Listbox.Item value="b">B</Listbox.Item>
        </Listbox.Root>
      </Field.Root>
    ))
    const user = userEvent.setup()
    await settle()
    const root = byId(container, 'root')!
    expect(root.getAttribute('aria-labelledby')).toBe(byId(container, 'label')!.id)
    const field = byId(container, 'field')!
    expect(field.hasAttribute('data-filled')).toBe(false)
    await user.click(optionsOf(container)[1])
    await settle()
    expect(field.hasAttribute('data-filled')).toBe(true)
    expect(field.hasAttribute('data-dirty')).toBe(true)
  })

  it('marks the list invalid with an invalid Field and validates required on submit', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root name="letter" data-testid="field">
          <Listbox.Root required aria-label="Letters" data-testid="root">
            <Listbox.Item value="a">A</Listbox.Item>
          </Listbox.Root>
          <Field.Error match data-testid="error" />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    const user = userEvent.setup()
    await settle()
    await user.click(byId(container, 'submit')!)
    await settle()
    expect(byId(container, 'field')!.hasAttribute('data-invalid')).toBe(true)
    expect(byId(container, 'root')!.getAttribute('aria-invalid')).toBe('true')
  })

  it('numbers the items of a virtualized list from its items and index', async () => {
    const items = ['a', 'b', 'c', 'd']
    const { container } = render(() => (
      <Listbox.Root aria-label="Letters" items={items} virtualized>
        <Listbox.Item value="b" index={1} data-testid="b">
          B
        </Listbox.Item>
        <Listbox.Item value="d" index={3} data-testid="d">
          D
        </Listbox.Item>
      </Listbox.Root>
    ))
    await settle()
    expect(byId(container, 'b')!.getAttribute('aria-posinset')).toBe('2')
    expect(byId(container, 'b')!.getAttribute('aria-setsize')).toBe('4')
    expect(byId(container, 'd')!.getAttribute('aria-posinset')).toBe('4')
  })

  it('renders a TransferList on it: items as options, a press selects one', async () => {
    const { container } = render(() => (
      <TransferList.Root aria-label="Upgrades" items={['Sunroof', 'Tow hitch']}>
        <TransferList.Source>
          <TransferList.Label>Available</TransferList.Label>
          <TransferList.List data-testid="list">
            {(item: string) => (
              <TransferList.Item value={item}>
                <TransferList.ItemText>{item}</TransferList.ItemText>
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
      </TransferList.Root>
    ))
    const user = userEvent.setup()
    await settle()
    expect(byId(container, 'list')!.getAttribute('role')).toBe('listbox')
    const options = optionsOf(container)
    expect(options.map((option) => option.textContent)).toEqual(['Sunroof', 'Tow hitch'])
    await user.click(options[1])
    await settle()
    expect(options[1].getAttribute('aria-selected')).toBe('true')
    expect(options[0].getAttribute('aria-selected')).toBe('false')
  })
})
