import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { TransferList } from '../src/transfer-list'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const type = async (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
const listOf = (container: Element, side: string) =>
  container.querySelector<HTMLElement>(`[role="listbox"][data-side="${side}"]`)!
const shown = (container: Element, side: string) =>
  [...listOf(container, side).querySelectorAll<HTMLElement>('[role="option"]')].map(
    (option) => option.dataset.value,
  )
const selected = (container: Element, side: string) =>
  [...listOf(container, side).querySelectorAll<HTMLElement>('[role="option"]')]
    .filter((option) => option.getAttribute('aria-selected') === 'true')
    .map((option) => option.dataset.value)
const item = (container: Element, value: string) =>
  container.querySelector<HTMLElement>(`[role="option"][data-value="${value}"]`)!
const hidden = (container: Element) =>
  [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    .filter((input) => input.name === 'upgrades')
    .map((input) => input.value)

const ITEMS = ['Sunroof', 'Tow hitch', 'Leather seats', 'Roof rack', 'Fog lights']

function optionOf(value: string, itemProps: Record<string, unknown> = {}) {
  return (
    <TransferList.Item value={value} data-value={value} {...itemProps}>
      <TransferList.ItemText data-testid={`text-${value}`}>{value}</TransferList.ItemText>
      <TransferList.ItemIndicator data-testid={`indicator-${value}`} />
    </TransferList.Item>
  )
}

function transfer(
  rootProps: Record<string, unknown> = {},
  parts: {
    list?: Record<string, unknown>
    item?: Record<string, unknown>
    filter?: Record<string, unknown>
    reorder?: boolean
  } = {},
) {
  return (
    <TransferList.Root
      data-testid="root"
      aria-label="Upgrades"
      name="upgrades"
      items={ITEMS}
      {...rootProps}
    >
      <TransferList.Source data-testid="source">
        <TransferList.Label data-testid="source-label">Available</TransferList.Label>
        <TransferList.Filter data-testid="source-filter" {...parts.filter} />
        <TransferList.List data-testid="source-list" {...parts.list}>
          {(value: string) => optionOf(value, parts.item)}
        </TransferList.List>
        <TransferList.Empty data-testid="source-empty">Nothing left</TransferList.Empty>
      </TransferList.Source>
      <TransferList.Action action="moveToTarget" data-testid="add">
        Add
      </TransferList.Action>
      <TransferList.Action action="moveAllToTarget" data-testid="add-all">
        <svg aria-hidden="true" width="8" height="8" />
      </TransferList.Action>
      <TransferList.Action action="moveToSource" data-testid="remove">
        Remove
      </TransferList.Action>
      <TransferList.Action action="moveAllToSource" data-testid="remove-all">
        <svg aria-hidden="true" width="8" height="8" />
      </TransferList.Action>
      {parts.reorder ? (
        <>
          <TransferList.Action action="moveUp" data-testid="up">
            Up
          </TransferList.Action>
          <TransferList.Action action="moveDown" data-testid="down">
            Down
          </TransferList.Action>
        </>
      ) : null}
      <TransferList.Target data-testid="target">
        <TransferList.Label data-testid="target-label">Chosen</TransferList.Label>
        <TransferList.Filter data-testid="target-filter" />
        <TransferList.List data-testid="target-list">
          {(value: string) => optionOf(value, parts.item)}
        </TransferList.List>
        <TransferList.Empty data-testid="target-empty">Nothing chosen</TransferList.Empty>
      </TransferList.Target>
    </TransferList.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

const warnings = (spy: ReturnType<typeof vi.spyOn>, text: string): string[] =>
  spy.mock.calls
    .map((call: unknown[]) => String(call[0]))
    .filter((entry: string) => entry.includes(text))

const nonButtonAction = (nativeButton: boolean) => (
  <TransferList.Root aria-label="Upgrades" items={ITEMS}>
    <TransferList.Source>
      <TransferList.List aria-label="Available" />
    </TransferList.Source>
    <TransferList.Action
      action="moveToTarget"
      nativeButton={nativeButton}
      render={(props: any) => <div {...props} />}
    >
      Add
    </TransferList.Action>
    <TransferList.Target>
      <TransferList.List aria-label="Chosen" />
    </TransferList.Target>
  </TransferList.Root>
)

describe('TransferList idioms', () => {
  beforeEach(() => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
    reset()
  })

  it('renders a named group with a listbox per side, labelled by its Label', async () => {
    const { container } = render(() => transfer())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Upgrades')
    for (const side of ['source', 'target']) {
      const part = q(container, side)
      expect(part.tagName).toBe('DIV')
      expect(part.getAttribute('data-side')).toBe(side)
      const list = listOf(container, side)
      expect(list.getAttribute('aria-multiselectable')).toBe('true')
      expect(list.getAttribute('aria-labelledby')).toBe(q(container, `${side}-label`).id)
      expect(q(container, `${side}-label`).id).not.toBe('')
      expect(q(container, `${side}-label`).getAttribute('data-side')).toBe(side)
      expect(q(container, `${side}-filter`).getAttribute('type')).toBe('search')
      expect(q(container, `${side}-filter`).getAttribute('aria-controls')).toBe(list.id)
    }
    expect(shown(container, 'source')).toEqual(ITEMS)
    expect(shown(container, 'target')).toEqual([])
    expect(selected(container, 'source')).toEqual([])
    expect(item(container, 'Sunroof').getAttribute('aria-selected')).toBe('false')
  })

  it('renders the live status region as the last child of the Root, empty', async () => {
    const { container } = render(() => transfer())
    await settle()
    const status = q(container, 'root').querySelector('[role="status"]')!
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')
    const kids = [...q(container, 'root').children].filter((child) => child.tagName !== 'INPUT')
    expect(kids.at(-1)).toBe(status)
  })

  it('describes the empty chosen List by its Empty, which drops away with the first item', async () => {
    const { container } = render(() => transfer())
    await settle()
    const target = listOf(container, 'target')
    const empty = q(container, 'target-empty')
    expect(empty.hasAttribute('role')).toBe(false)
    expect(empty.id).not.toBe('')
    expect(target.getAttribute('aria-describedby')).toBe(empty.id)
    expect(target.getAttribute('tabindex')).toBe('0')
    expect(target.hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'target').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'source-empty')).toBeNull()
    await press(item(container, 'Sunroof'))
    await press(q(container, 'add'))
    expect(q(container, 'target-empty')).toBeNull()
    expect(target.hasAttribute('aria-describedby')).toBe(false)
    expect(target.hasAttribute('tabindex')).toBe(false)
    expect(target.hasAttribute('data-empty')).toBe(false)
  })

  it('selects items on a press, shows the indicator and reports the List selection', async () => {
    const onSelectionChange = vi.fn()
    const { container } = render(() => transfer({}, { list: { onSelectionChange } }))
    await settle()
    expect(q(container, 'indicator-Sunroof')).toBeNull()
    await press(item(container, 'Sunroof'))
    await press(item(container, 'Roof rack'))
    expect(selected(container, 'source')).toEqual(['Sunroof', 'Roof rack'])
    expect(item(container, 'Sunroof').hasAttribute('data-selected')).toBe(true)
    expect(q(container, 'indicator-Sunroof').textContent).toBe('✔️')
    expect(onSelectionChange).toHaveBeenCalledTimes(2)
    expect(onSelectionChange.mock.calls[1][0]).toEqual(['Sunroof', 'Roof rack'])
    await press(item(container, 'Sunroof'))
    expect(selected(container, 'source')).toEqual(['Roof rack'])
    expect(q(container, 'indicator-Sunroof')).toBeNull()
  })

  it('starts a List at its defaultSelection, so the Actions apply and a form reset brings it back', async () => {
    const { container } = render(() => (
      <form data-testid="form">
        {transfer({}, { list: { defaultSelection: ['Sunroof', 'Fog lights'] } })}
        <button type="reset">Reset</button>
      </form>
    ))
    await settle()
    expect(selected(container, 'source')).toEqual(['Sunroof', 'Fog lights'])
    expect(q(container, 'add').getAttribute('aria-disabled')).toBe('false')
    await press(item(container, 'Sunroof'))
    expect(selected(container, 'source')).toEqual(['Fog lights'])
    ;(q(container, 'form') as HTMLFormElement).reset()
    await settle()
    expect(selected(container, 'source')).toEqual(['Sunroof', 'Fog lights'])
  })

  it('applies an Action to the selection, reports the move and submits the chosen items', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => transfer({ onValueChange }))
    await settle()
    expect(q(container, 'add').getAttribute('aria-disabled')).toBe('true')
    expect(q(container, 'add').getAttribute('type')).toBe('button')
    await press(item(container, 'Tow hitch'))
    await press(item(container, 'Sunroof'))
    expect(q(container, 'add').getAttribute('aria-disabled')).not.toBe('true')
    await press(q(container, 'add'))
    expect(shown(container, 'target')).toEqual(['Sunroof', 'Tow hitch'])
    expect(shown(container, 'source')).toEqual(['Leather seats', 'Roof rack', 'Fog lights'])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toEqual(['Sunroof', 'Tow hitch'])
    expect(details.action).toBe('moveToTarget')
    expect(details.items).toEqual(['Sunroof', 'Tow hitch'])
    expect(details.from).toBe('source')
    expect(details.to).toBe('target')
    expect(details.reason).toBe('trigger-press')
    expect(hidden(container)).toEqual(['Sunroof', 'Tow hitch'])
    expect(q(container, 'root').querySelector('[role="status"]')!.textContent).toBe(
      '2 items moved to Chosen',
    )
    expect(q(container, 'add').getAttribute('aria-disabled')).toBe('true')
  })

  it('moves everything with the move-all Actions and names the icon-only ones', async () => {
    const { container } = render(() => transfer())
    await settle()
    expect(q(container, 'add-all').getAttribute('aria-label')).toBe('Move all to Chosen')
    expect(q(container, 'remove-all').getAttribute('aria-label')).toBe('Move all to Available')
    expect(q(container, 'add').hasAttribute('aria-label')).toBe(false)
    await press(q(container, 'add-all'))
    expect(shown(container, 'source')).toEqual([])
    expect(shown(container, 'target')).toEqual(ITEMS)
    expect(q(container, 'source-empty')).not.toBeNull()
    await press(q(container, 'remove-all'))
    expect(shown(container, 'target')).toEqual([])
    expect(shown(container, 'source')).toEqual(ITEMS)
  })

  it('moves the focused item with Enter and Delete, and never submits', async () => {
    const { container } = render(() => transfer({ defaultValue: ['Fog lights'] }))
    await settle()
    const first = item(container, 'Sunroof')
    first.focus()
    await key(first, 'Enter')
    expect(shown(container, 'target')).toEqual(['Fog lights', 'Sunroof'])
    const chosen = item(container, 'Sunroof')
    chosen.focus()
    await key(chosen, 'Delete')
    expect(shown(container, 'target')).toEqual(['Fog lights'])
    expect(shown(container, 'source')).toContain('Sunroof')
  })

  it('keeps a controlled value until the app writes it, and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal<string[]>(['Roof rack'])
    const onValueChange = vi.fn((next: string[], details: { cancel(): void }) => {
      if (next.includes('Fog lights')) details.cancel()
      else setValue(next)
    })
    const { container } = render(() =>
      transfer({
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    expect(shown(container, 'target')).toEqual(['Roof rack'])
    await press(item(container, 'Sunroof'))
    await press(q(container, 'add'))
    expect(shown(container, 'target')).toEqual(['Roof rack', 'Sunroof'])
    await press(item(container, 'Fog lights'))
    await press(q(container, 'add'))
    expect(shown(container, 'target')).toEqual(['Roof rack', 'Sunroof'])
    expect(onValueChange).toHaveBeenCalledTimes(2)
    setValue(['Tow hitch'])
    await settle()
    expect(shown(container, 'target')).toEqual(['Tow hitch'])
    expect(hidden(container)).toEqual(['Tow hitch'])
  })

  it('starts at defaultValue and follows the items', async () => {
    const [items, setItems] = createSignal(ITEMS)
    const { container } = render(() =>
      transfer({
        defaultValue: ['Sunroof'],
        get items() {
          return items()
        },
      }),
    )
    await settle()
    expect(shown(container, 'target')).toEqual(['Sunroof'])
    expect(shown(container, 'source')).toEqual([
      'Tow hitch',
      'Leather seats',
      'Roof rack',
      'Fog lights',
    ])
    setItems([...ITEMS, 'Spoiler'])
    await settle()
    expect(shown(container, 'source')).toContain('Spoiler')
  })

  it('exposes move through actionsRef as an object, a callback and an array', async () => {
    const object: { current: { move(action: string): boolean } | null } = { current: null }
    let called: { move(action: string): boolean } | null = null
    const callback = (actions: { move(action: string): boolean } | null) => {
      called = actions
    }
    const { container } = render(() => transfer({ actionsRef: [object, callback] }))
    await settle()
    expect(object.current).not.toBeNull()
    expect(called).toBe(object.current)
    expect(object.current!.move('moveToTarget')).toBe(false)
    await press(item(container, 'Sunroof'))
    expect(object.current!.move('moveToTarget')).toBe(true)
    await settle()
    expect(shown(container, 'target')).toEqual(['Sunroof'])
  })

  it('filters a side as the query is typed, reports it and clears it with Escape', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => transfer({}, { filter: { onValueChange } }))
    await settle()
    const filter = q(container, 'source-filter') as HTMLInputElement
    expect(filter.hasAttribute('data-filtered')).toBe(false)
    await type(filter, 'ro')
    expect(shown(container, 'source')).toEqual(['Sunroof', 'Roof rack'])
    expect(filter.value).toBe('ro')
    expect(filter.getAttribute('data-filtered')).toBe('')
    expect(q(container, 'source').hasAttribute('data-filtered')).toBe(true)
    expect(listOf(container, 'source').hasAttribute('data-filtered')).toBe(true)
    expect(onValueChange.mock.calls[0][0]).toBe('ro')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    await type(filter, 'zzz')
    expect(shown(container, 'source')).toEqual([])
    expect(q(container, 'source-empty').getAttribute('data-filtered')).toBe('')
    await key(filter, 'Escape')
    expect(filter.value).toBe('')
    expect(shown(container, 'source')).toEqual(ITEMS)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
  })

  it('moves focus from the Filter to the first shown item with ArrowDown', async () => {
    const { container } = render(() => transfer())
    await settle()
    const filter = q(container, 'source-filter') as HTMLInputElement
    await type(filter, 'o')
    filter.focus()
    await key(filter, 'ArrowDown')
    expect(document.activeElement).toBe(item(container, shown(container, 'source')[0]!))
  })

  it('follows a controlled Filter value and starts at defaultValue', async () => {
    const [query, setQuery] = createSignal('rack')
    const { container } = render(() =>
      transfer(
        {},
        {
          filter: {
            get value() {
              return query()
            },
            onValueChange: setQuery,
          },
        },
      ),
    )
    await settle()
    expect(shown(container, 'source')).toEqual(['Roof rack'])
    setQuery('hitch')
    await settle()
    expect(shown(container, 'source')).toEqual(['Tow hitch'])
    expect((q(container, 'source-filter') as HTMLInputElement).value).toBe('hitch')
    const other = render(() => transfer({}, { filter: { defaultValue: 'fog' } }))
    await settle()
    expect(shown(other.container, 'source')).toEqual(['Fog lights'])
  })

  it('takes a custom filter and itemToStringLabel, and submits itemToStringValue', async () => {
    type Car = { id: number; name: string }
    const cars: Car[] = [
      { id: 1, name: 'Coupe' },
      { id: 2, name: 'Estate' },
      { id: 3, name: 'Convertible' },
    ]
    const { container } = render(() => (
      <TransferList.Root
        aria-label="Cars"
        name="cars"
        items={cars}
        defaultValue={[cars[1]!]}
        itemToStringLabel={(car: Car) => car.name}
        itemToStringValue={(car: Car) => String(car.id)}
        filter={(car: Car, query: string) => car.name.startsWith(query)}
      >
        <TransferList.Source>
          <TransferList.Filter data-testid="filter" />
          <TransferList.List aria-label="Cars">
            {(car: Car) => (
              <TransferList.Item value={car} data-value={car.name}>
                {car.name}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
        <TransferList.Target>
          <TransferList.List aria-label="Chosen cars">
            {(car: Car) => (
              <TransferList.Item value={car} data-value={car.name}>
                {car.name}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Target>
      </TransferList.Root>
    ))
    await settle()
    expect(shown(container, 'source')).toEqual(['Coupe', 'Convertible'])
    expect(shown(container, 'target')).toEqual(['Estate'])
    await type(q(container, 'filter') as HTMLInputElement, 'Cou')
    expect(shown(container, 'source')).toEqual(['Coupe'])
    expect(
      [
        ...container.querySelectorAll<HTMLInputElement>(
          'input[type="hidden"][name]:not([name=""])',
        ),
      ].map((input) => `${input.name}=${input.value}`),
    ).toEqual(['cars=2'])
  })

  it('reorders the chosen items with Alt+Arrow keys and the move Actions', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      transfer(
        { defaultValue: ['Roof rack', 'Sunroof', 'Fog lights'], reorderable: true, onValueChange },
        { reorder: true },
      ),
    )
    await settle()
    expect(q(container, 'up').getAttribute('aria-disabled')).toBe('true')
    const rack = item(container, 'Roof rack')
    rack.focus()
    await key(rack, 'ArrowDown', { altKey: true })
    expect(shown(container, 'target')).toEqual(['Sunroof', 'Roof rack', 'Fog lights'])
    expect(onValueChange.mock.calls[0][1].action).toBe('moveDown')
    await press(item(container, 'Fog lights'))
    await press(q(container, 'up'))
    expect(shown(container, 'target')).toEqual(['Sunroof', 'Fog lights', 'Roof rack'])
    expect(hidden(container)).toEqual(['Sunroof', 'Fog lights', 'Roof rack'])
  })

  it('does not reorder without reorderable', async () => {
    const { container } = render(() => transfer({ defaultValue: ['Roof rack', 'Sunroof'] }))
    await settle()
    const rack = item(container, 'Roof rack')
    rack.focus()
    await key(rack, 'ArrowDown', { altKey: true })
    expect(shown(container, 'target')).toEqual(['Roof rack', 'Sunroof'])
  })

  it('leaves a disabled item unselectable and unmoved', async () => {
    const { container } = render(() =>
      transfer({ isItemDisabled: (value: string) => value === 'Tow hitch' }),
    )
    await settle()
    const hitch = item(container, 'Tow hitch')
    expect(hitch.getAttribute('aria-disabled')).toBe('true')
    expect(hitch.hasAttribute('data-disabled')).toBe(true)
    await press(hitch)
    expect(selected(container, 'source')).toEqual([])
    await press(q(container, 'add-all'))
    expect(shown(container, 'source')).toEqual(['Tow hitch'])
  })

  it('ignores presses and disables the Actions while disabled or read-only', async () => {
    const disabled = render(() => transfer({ disabled: true }))
    await settle()
    expect(q(disabled.container, 'root').getAttribute('aria-disabled')).toBe('true')
    expect(q(disabled.container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(listOf(disabled.container, 'source').getAttribute('aria-disabled')).toBe('true')
    expect(q(disabled.container, 'add-all').getAttribute('aria-disabled')).toBe('true')
    expect(item(disabled.container, 'Sunroof').getAttribute('tabindex')).toBe('-1')
    expect(q(disabled.container, 'source-filter').hasAttribute('disabled')).toBe(true)
    await press(item(disabled.container, 'Sunroof'))
    expect(selected(disabled.container, 'source')).toEqual([])
    disabled.unmount()
    const readOnly = render(() => transfer({ readOnly: true }))
    await settle()
    expect(q(readOnly.container, 'root').hasAttribute('data-readonly')).toBe(true)
    expect(listOf(readOnly.container, 'source').getAttribute('aria-readonly')).toBe('true')
    expect(q(readOnly.container, 'add-all').getAttribute('aria-disabled')).toBe('true')
    await press(q(readOnly.container, 'add-all'))
    expect(shown(readOnly.container, 'target')).toEqual([])
  })

  it('puts aria-required on the chosen List and blocks a form submit with nothing chosen', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const { container } = render(() => (
      <form data-testid="form" onSubmit={onSubmit}>
        {transfer({ required: true })}
        <button type="submit" data-testid="submit">
          Send
        </button>
      </form>
    ))
    await settle()
    expect(q(container, 'root').hasAttribute('aria-required')).toBe(false)
    expect(q(container, 'root').hasAttribute('data-required')).toBe(true)
    expect(listOf(container, 'target').getAttribute('aria-required')).toBe('true')
    expect(listOf(container, 'source').hasAttribute('aria-required')).toBe(false)
    const form = q(container, 'form') as HTMLFormElement
    expect(form.checkValidity()).toBe(false)
    await press(item(container, 'Sunroof'))
    await press(q(container, 'add'))
    expect(form.checkValidity()).toBe(true)
    expect(new FormData(form).getAll('upgrades')).toEqual(['Sunroof'])
  })

  it('submits no entry while the chosen List is empty, and restores defaultValue on a form reset', async () => {
    const { container } = render(() => (
      <form data-testid="form">
        {transfer({ defaultValue: ['Fog lights'] })}
        <button type="reset" data-testid="reset">
          Reset
        </button>
      </form>
    ))
    await settle()
    const form = q(container, 'form') as HTMLFormElement
    expect(new FormData(form).getAll('upgrades')).toEqual(['Fog lights'])
    await press(item(container, 'Sunroof'))
    await press(q(container, 'add'))
    expect(new FormData(form).getAll('upgrades')).toEqual(['Fog lights', 'Sunroof'])
    form.reset()
    await settle()
    expect(shown(container, 'target')).toEqual(['Fog lights'])
    expect(new FormData(form).getAll('upgrades')).toEqual(['Fog lights'])
  })

  it('is named by a Field label and by a Fieldset legend, and takes the Field name', async () => {
    const field = render(() => (
      <Field.Root name="extras" data-testid="field">
        <Field.Label
          data-testid="field-label"
          nativeLabel={false}
          render={(props: any) => <div {...props} />}
        >
          Extras
        </Field.Label>
        {transfer({ 'aria-label': undefined, name: undefined })}
      </Field.Root>
    ))
    await settle()
    expect(q(field.container, 'root').getAttribute('aria-labelledby')).toBe(
      q(field.container, 'field-label').id,
    )
    await press(item(field.container, 'Sunroof'))
    await press(q(field.container, 'add'))
    expect(
      [
        ...field.container.querySelectorAll<HTMLInputElement>(
          'input[type="hidden"][name]:not([name=""])',
        ),
      ].map((input) => `${input.name}=${input.value}`),
    ).toEqual(['extras=Sunroof'])
    expect(q(field.container, 'root').hasAttribute('data-filled')).toBe(true)
    field.unmount()
    const fieldset = render(() => (
      <Fieldset.Root>
        <Fieldset.Legend data-testid="legend">Extras</Fieldset.Legend>
        {transfer({ 'aria-label': undefined })}
      </Fieldset.Root>
    ))
    await settle()
    expect(q(fieldset.container, 'root').getAttribute('aria-labelledby')).toBe(
      q(fieldset.container, 'legend').id,
    )
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <TransferList.Root
        aria-label="Upgrades"
        items={ITEMS}
        defaultValue={['Sunroof']}
        data-testid="root"
        className={(state: { dragging: boolean }) => (state.dragging ? 'drag' : 'rest')}
        style={(state: { disabled: boolean }) => ({ opacity: state.disabled ? '0.5' : '1' })}
      >
        <TransferList.Source
          data-testid="source"
          className={(state: { side: string; empty: boolean }) =>
            `side-${state.side}-${state.empty}`
          }
        >
          <TransferList.List data-testid="source-list">
            {(value: string) => (
              <TransferList.Item
                value={value}
                data-value={value}
                className={(state: { selected: boolean; side: string }) =>
                  `item-${state.side}-${state.selected}`
                }
              >
                {(state: { selected: boolean }) => `${value}:${state.selected}`}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
        <TransferList.Action
          action="moveToTarget"
          data-testid="add"
          className={(state: { action: string; disabled: boolean }) =>
            `act-${state.action}-${state.disabled}`
          }
          render={(props: any, state: { disabled: boolean }) => (
            <button {...props} data-render={String(state.disabled)} />
          )}
        >
          Add
        </TransferList.Action>
        <TransferList.Target data-testid="target">
          <TransferList.Label
            data-testid="target-label"
            className={(state: { side: string }) => `label-${state.side}`}
          >
            Chosen
          </TransferList.Label>
          <TransferList.List aria-label="Chosen" data-testid="target-list">
            {(value: string) => (
              <TransferList.Item value={value} data-value={value}>
                {value}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Target>
      </TransferList.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('rest')
    expect(q(container, 'root').style.opacity).toBe('1')
    expect(q(container, 'source').className).toBe('side-source-false')
    expect(q(container, 'target-label').className).toBe('label-target')
    expect(item(container, 'Tow hitch').className).toBe('item-source-false')
    expect(item(container, 'Tow hitch').textContent).toBe('Tow hitch:false')
    expect(q(container, 'add').className).toBe('act-moveToTarget-true')
    expect(q(container, 'add').getAttribute('data-render')).toBe('true')
    await press(item(container, 'Tow hitch'))
    expect(item(container, 'Tow hitch').className).toBe('item-source-true')
    expect(item(container, 'Tow hitch').textContent).toBe('Tow hitch:true')
    expect(q(container, 'add').className).toBe('act-moveToTarget-false')
    expect(q(container, 'add').getAttribute('data-render')).toBe('false')
  })

  it('gives a List className and style a function of its state', async () => {
    const { container } = render(() =>
      transfer(
        {},
        {
          list: {
            className: (state: { side: string; empty: boolean; filtered: boolean }) =>
              `list-${state.side}-${state.empty}-${state.filtered}`,
            style: (state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' }),
          },
        },
      ),
    )
    await settle()
    const source = listOf(container, 'source')
    expect(source.className).toBe('list-source-false-false')
    expect(source.style.opacity).toBe('1')
    await type(q(container, 'source-filter') as HTMLInputElement, 'zzz')
    expect(source.className).toBe('list-source-true-true')
    expect(source.style.opacity).toBe('0.5')
  })

  it('merges the author attributes and handlers and calls refs with the elements', async () => {
    const refs: Record<string, unknown> = {}
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = render(() => (
      <TransferList.Root
        aria-label="Upgrades"
        items={ITEMS}
        data-testid="root"
        id="mine"
        ref={(element: HTMLElement) => (refs.root = element)}
      >
        <TransferList.Source ref={(element: HTMLElement) => (refs.source = element)}>
          <TransferList.Filter
            data-testid="filter"
            aria-label="Search upgrades"
            placeholder="Search"
            onKeyDown={onKeyDown}
            ref={(element: HTMLElement) => (refs.filter = element)}
          />
          <TransferList.List
            aria-label="Available"
            aria-describedby="hint"
            ref={(element: HTMLElement) => (refs.list = element)}
          >
            {(value: string) => (
              <TransferList.Item
                value={value}
                data-value={value}
                onClick={onClick}
                ref={(element: HTMLElement) => (refs[value] = element)}
              >
                {value}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
        <TransferList.Target>
          <TransferList.List aria-label="Chosen" />
        </TransferList.Target>
      </TransferList.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.id).toBe('mine')
    expect(refs.root).toBe(root)
    expect(refs.source).toBe(q(container, 'root').firstElementChild)
    expect(refs.list).toBe(listOf(container, 'source'))
    expect(refs.Sunroof).toBe(item(container, 'Sunroof'))
    expect(refs.filter).toBe(q(container, 'filter'))
    expect(q(container, 'filter').getAttribute('placeholder')).toBe('Search')
    expect(q(container, 'filter').getAttribute('aria-label')).toBe('Search upgrades')
    expect(listOf(container, 'source').getAttribute('aria-label')).toBe('Available')
    expect(listOf(container, 'source').getAttribute('aria-describedby')).toBe('hint')
    await press(item(container, 'Sunroof'))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(selected(container, 'source')).toEqual(['Sunroof'])
    await key(q(container, 'filter'), 'ArrowDown')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('keeps an ItemIndicator mounted with keepMounted and writes its state attributes', async () => {
    const { container } = render(() => (
      <TransferList.Root aria-label="Upgrades" items={ITEMS}>
        <TransferList.Source>
          <TransferList.List aria-label="Available">
            {(value: string) => (
              <TransferList.Item value={value} data-value={value}>
                <TransferList.ItemIndicator
                  keepMounted
                  data-testid={`indicator-${value}`}
                  className={(state: { selected: boolean }) => `ind-${state.selected}`}
                >
                  yes
                </TransferList.ItemIndicator>
                {value}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
        <TransferList.Target>
          <TransferList.List aria-label="Chosen" />
        </TransferList.Target>
      </TransferList.Root>
    ))
    await settle()
    const indicator = q(container, 'indicator-Sunroof')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.className).toBe('ind-false')
    await press(item(container, 'Sunroof'))
    expect(q(container, 'indicator-Sunroof').className).toBe('ind-true')
  })

  it('makes items draggable with allowDrag, and not a disabled one', async () => {
    const off = render(() => transfer())
    await settle()
    expect(item(off.container, 'Sunroof').hasAttribute('draggable')).toBe(false)
    off.unmount()
    const { container } = render(() =>
      transfer({ allowDrag: true, isItemDisabled: (value: string) => value === 'Tow hitch' }),
    )
    await settle()
    expect(item(container, 'Sunroof').getAttribute('draggable')).toBe('true')
    expect(item(container, 'Tow hitch').getAttribute('draggable')).not.toBe('true')
    expect(item(container, 'Sunroof').getAttribute('data-side')).toBe('source')
    expect(item(container, 'Sunroof').hasAttribute('data-dragging')).toBe(false)
  })

  it('sets aria-posinset and aria-setsize on the items of a virtualized List', async () => {
    const { container } = render(() => (
      <TransferList.Root aria-label="Upgrades" items={ITEMS}>
        <TransferList.Source>
          <TransferList.List aria-label="Available" virtualized>
            {(value: string, index: number) => (
              <TransferList.Item value={value} index={index} data-value={value}>
                {value}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
        <TransferList.Target>
          <TransferList.List aria-label="Chosen" />
        </TransferList.Target>
      </TransferList.Root>
    ))
    await settle()
    expect(item(container, 'Roof rack').getAttribute('aria-posinset')).toBe('4')
    expect(item(container, 'Roof rack').getAttribute('aria-setsize')).toBe('5')
  })

  it('warns once for a List with no accessible name, a Root with no name and an unhandled controlled value', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <TransferList.Root items={ITEMS} value={[]}>
        <TransferList.Source>
          <TransferList.Filter />
          <TransferList.List />
        </TransferList.Source>
        <TransferList.Target>
          <TransferList.List aria-label="Chosen" />
        </TransferList.Target>
      </TransferList.Root>
    ))
    await new Promise((resolve) => setTimeout(resolve, 50))
    await settle()
    const list = warnings(warnSpy, 'A Listbox has no accessible name')
    const group = warnings(warnSpy, 'TransferList.Root')
    const filter = warnings(warnSpy, 'TransferList.Filter')
    const unhandled = warnings(warnSpy, 'onValueChange')
    warnSpy.mockRestore()
    expect(list).toHaveLength(1)
    expect(group.filter((text) => text.includes('accessible name'))).toHaveLength(1)
    expect(filter).toHaveLength(1)
    expect(unhandled).toHaveLength(1)
  })

  it('warns when an Action is missing and when a part sits outside a side', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <TransferList.Root aria-label="Upgrades" items={ITEMS}>
        <TransferList.Source>
          <TransferList.List aria-label="Available" />
        </TransferList.Source>
        <TransferList.Target>
          <TransferList.List aria-label="Chosen" />
        </TransferList.Target>
        <TransferList.Label data-testid="loose-label">Loose</TransferList.Label>
      </TransferList.Root>
    ))
    await new Promise((resolve) => setTimeout(resolve, 50))
    await settle()
    const none = warnings(warnSpy, 'TransferList.Action')
    const outside = warnings(warnSpy, 'TransferList.Label')
    warnSpy.mockRestore()
    expect(none).toHaveLength(1)
    expect(outside).toHaveLength(1)
  })

  it('warns once when the value switches from uncontrolled to controlled', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const [value, setValue] = createSignal<string[] | undefined>(undefined)
    render(() =>
      transfer({
        get value() {
          return value()
        },
        onValueChange: () => {},
      }),
    )
    await settle()
    setValue(['Sunroof'])
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    const switched = warnings(errorSpy, 'controlled value state of TransferList')
    errorSpy.mockRestore()
    expect(switched).toHaveLength(1)
  })

  it('warns once when a List selection switches from uncontrolled to controlled', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const [selection, setSelection] = createSignal<string[] | undefined>(undefined)
    render(() =>
      transfer(
        {},
        {
          list: {
            get selection() {
              return selection()
            },
            onSelectionChange: () => {},
          },
        },
      ),
    )
    await settle()
    setSelection(['Sunroof'])
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    const switched = warnings(errorSpy, 'controlled selection state of')
    errorSpy.mockRestore()
    expect(switched).toHaveLength(1)
    expect(switched[0]).toContain('TransferList')
  })

  it('warns once when a Filter value switches from uncontrolled to controlled', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const [query, setQuery] = createSignal<string | undefined>(undefined)
    render(() =>
      transfer(
        {},
        {
          filter: {
            get value() {
              return query()
            },
            onValueChange: () => {},
          },
        },
      ),
    )
    await settle()
    setQuery('ro')
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    const switched = warnings(errorSpy, 'controlled value state of')
    errorSpy.mockRestore()
    expect(switched).toHaveLength(1)
    expect(switched[0]).toContain('TransferList')
  })

  it('warns once when an Action renders a non-button with nativeButton on, and not with it off', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const on = render(() => nonButtonAction(true))
    await settle()
    const mismatched = warnings(errorSpy, 'expected a native <button>')
    on.unmount()
    const off = render(() => nonButtonAction(false))
    await settle()
    const matched = warnings(errorSpy, 'expected a')
    errorSpy.mockRestore()
    off.unmount()
    expect(mismatched).toHaveLength(1)
    expect(matched).toHaveLength(1)
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [
      () => <TransferList.Source />,
      () => <TransferList.Target />,
      () => <TransferList.Action action="moveToTarget" />,
      () => <TransferList.Filter />,
      () => <TransferList.List />,
      () => <TransferList.Empty />,
      () => <TransferList.Item value="a" />,
    ]) {
      expect(message(part)).toBe(
        'Base UI: TransferListRootContext is missing. TransferList parts must be placed within <TransferList.Root>.',
      )
    }
  })

  it('throws for an Item outside a List', () => {
    expect(
      message(() => (
        <TransferList.Root aria-label="Upgrades" items={ITEMS}>
          <TransferList.Source>
            <TransferList.Item value="Sunroof" />
          </TransferList.Source>
        </TransferList.Root>
      )),
    ).toContain('RootContext is missing')
  })
})
