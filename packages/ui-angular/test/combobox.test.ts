import { Component, signal } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { Combobox } from '../src/combobox'
import type {
  ComboboxInputValueChangeEvent,
  ComboboxOpenChangeEvent,
  ComboboxValueChangeEvent,
} from '../src/combobox'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

const FRUITS = ['apple', 'banana', 'cherry']

const chipsOpen = `<div hamurComboboxChips data-testid="chips">
        @for (chip of chips(); track chip) {
          <div hamurComboboxChip data-testid="chip">
            {{ chip }}
            <button hamurComboboxChipRemove data-testid="chip-remove">x</button>
          </div>
        }`

const template = (multiple: boolean) => `
  <ng-container hamurComboboxRoot
    [items]="items" [multiple]="multiple" [name]="name" [value]="value()" [defaultValue]="defaultValue"
    [disabled]="disabled"
    (valueChange)="onValueChange($event)" (openChange)="onOpenChange($event)"
    (inputValueChange)="onInputValueChange($event)">
    <div hamurComboboxInputGroup data-testid="group">
      ${multiple ? chipsOpen : ''}
        <input hamurComboboxInput data-testid="input" />
      ${multiple ? '</div>' : ''}
      <button hamurComboboxClear data-testid="clear" [keepMounted]="true"></button>
      <button hamurComboboxTrigger data-testid="trigger"><span hamurComboboxIcon data-testid="icon"></span></button>
    </div>
    <div hamurComboboxStatus data-testid="status">Status</div>
    <ng-template hamurComboboxPortal>
      <div hamurComboboxBackdrop data-testid="backdrop"></div>
      <div hamurComboboxPositioner data-testid="positioner">
        <div hamurComboboxPopup data-testid="popup">
          <div hamurComboboxArrow data-testid="arrow"></div>
          <div hamurComboboxEmpty data-testid="empty">No results</div>
          <div hamurComboboxList data-testid="list">
            <ng-template hamurComboboxCollection let-item>
              <div hamurComboboxItem [value]="item" [attr.data-testid]="'item-' + item">
                <span hamurComboboxItemIndicator></span>{{ item }}
              </div>
            </ng-template>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(
  options: { multiple?: boolean; defaultValue?: unknown; name?: string; disabled?: boolean } = {},
) {
  const onValueChange = vi.fn()
  const onOpenChange = vi.fn()
  const onInputValueChange = vi.fn()
  class Host {
    items = FRUITS
    multiple = options.multiple ?? false
    defaultValue = options.defaultValue ?? (options.multiple ? [] : null)
    name = options.name
    disabled = options.disabled ?? false
    value = signal<unknown>(undefined)
    chips = signal<string[]>([])
    onValueChange = (event: ComboboxValueChangeEvent) => {
      onValueChange(event.value, event.details)
      if (this.value() !== undefined) {
        this.value.set(event.value)
      }
      if (this.multiple) {
        this.chips.set(event.value)
      }
    }
    onOpenChange = (event: ComboboxOpenChangeEvent) => onOpenChange(event.open, event.details)
    onInputValueChange = (event: ComboboxInputValueChangeEvent) =>
      onInputValueChange(event.value, event.details)
  }
  Component({
    imports: [Combobox],
    template: template(options.multiple ?? false),
  })(Host)
  return { Host, onValueChange, onOpenChange, onInputValueChange }
}

/** A mouse press of an item: the events it fires in a browser, one after the other without yielding. */
function press(element: Element) {
  domFireEvent.pointerDown(element, { pointerType: 'mouse', button: 0, isPrimary: true })
  domFireEvent.mouseDown(element, { button: 0 })
  domFireEvent.pointerUp(element, { pointerType: 'mouse', button: 0 })
  domFireEvent.mouseUp(element, { button: 0 })
  domFireEvent.click(element, { button: 0, detail: 1 })
}

/** Lets promise callbacks run without yielding to a task (where change detection would run). */
async function microtasks() {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve()
  }
}

describe('Combobox smoke', () => {
  it('renders the parts with their attributes and ARIA', async () => {
    const { Host } = create({ defaultValue: 'banana' })
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveValue('banana')
    expect(input).toHaveAttribute('role', 'combobox')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(input).toHaveAttribute('aria-autocomplete', 'list')
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('status')).toHaveAttribute('role', 'status')
    expect(screen.getByTestId('icon')).toHaveTextContent('▼')
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-haspopup', 'listbox')

    await user.click(input)
    await waitFor(() => expect(screen.getByTestId('list')).toBeVisible())
    expect(input).toHaveAttribute('aria-expanded', 'true')
    expect(input).toHaveAttribute('aria-controls', screen.getByTestId('list').id)
    expect(screen.getByTestId('list')).toHaveAttribute('role', 'listbox')
    expect(screen.getByTestId('popup')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('item-banana')).toHaveAttribute('role', 'option')
    expect(screen.getByTestId('item-banana')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('item-apple')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
  })

  it('filters the items as the input changes and selects an item', async () => {
    const { Host, onValueChange, onInputValueChange } = create()
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.click(input)
    await waitFor(() => expect(screen.getByTestId('item-cherry')).toBeVisible())
    await user.type(input, 'an')
    await waitFor(() => expect(screen.queryByTestId('item-apple')).toBe(null))
    expect(screen.getByTestId('item-banana')).toBeVisible()
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'an',
      expect.objectContaining({ reason: 'input-change' }),
    )
    await user.click(screen.getByTestId('item-banana'))
    expect(onValueChange).toHaveBeenCalledWith(
      'banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
    await waitFor(() => expect(input).toHaveValue('banana'))
    // The popup unmounts once it has closed.
    await waitFor(() => expect(screen.queryByTestId('positioner')).toBe(null))
  })

  it('shows the empty part when no item matches', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.click(input)
    await waitFor(() => expect(screen.getByTestId('item-apple')).toBeVisible())
    expect(screen.getByTestId('empty')).toBeEmptyDOMElement()
    await user.type(input, 'zzz')
    await waitFor(() => expect(screen.getByTestId('empty')).toHaveTextContent('No results'))
    expect(screen.getByTestId('input')).toHaveAttribute('data-list-empty')
  })

  it('clears the input and the value with the clear button', async () => {
    const { Host, onValueChange } = create({ defaultValue: 'cherry' })
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveValue('cherry')
    await user.click(screen.getByTestId('clear'))
    expect(onValueChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'clear-press' }),
    )
    await waitFor(() => expect(input).toHaveValue(''))
  })

  it('submits the value through a hidden input', async () => {
    const { Host } = create({ defaultValue: 'apple', name: 'fruit' })
    const { container } = await render(Host)
    const hidden = container.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(hidden).not.toBe(null)
    expect(hidden.value).toBe('apple')
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
  })

  it('renders chips for a multiple selection and removes one', async () => {
    const { Host, onValueChange } = create({ multiple: true, defaultValue: ['apple', 'banana'] })
    const { component, user } = await render(Host)
    component.chips.set(['apple', 'banana'])
    await flush()
    expect(screen.getByTestId('chips')).toHaveAttribute('role', 'toolbar')
    expect(screen.getAllByTestId('chip')).toHaveLength(2)
    await user.click(screen.getAllByTestId('chip-remove')[0])
    expect(onValueChange).toHaveBeenCalledWith(
      ['banana'],
      expect.objectContaining({ reason: 'chip-remove-press' }),
    )
    await waitFor(() => expect(screen.getAllByTestId('chip')).toHaveLength(1))
  })

  // React renders between two discrete events. Input that arrives back to back in one task (a
  // script, a fast test driver) starts each event from what the previous one set.
  describe('back-to-back input in one task', () => {
    it('filters by the text of the last of two input events', async () => {
      const { Host, onInputValueChange } = create()
      const { user } = await render(Host)
      const input = screen.getByTestId('input') as HTMLInputElement
      await user.click(input)
      await waitFor(() => expect(screen.getByTestId('item-cherry')).toBeVisible())
      input.value = 'b'
      domFireEvent.input(input, { target: { value: 'b' }, inputType: 'insertText' })
      input.value = 'ba'
      domFireEvent.input(input, { target: { value: 'ba' }, inputType: 'insertText' })
      expect(onInputValueChange.mock.calls.map(([value]) => value)).toEqual(['b', 'ba'])
      await waitFor(() => expect(screen.queryByTestId('item-apple')).toBe(null))
      expect(input).toHaveValue('ba')
      expect(screen.getByTestId('item-banana')).toBeVisible()
    })

    it('toggles items of a multiple selection pressed in one task', async () => {
      const { Host, onValueChange } = create({ multiple: true })
      const { user } = await render(Host)
      await user.click(screen.getByTestId('input'))
      await waitFor(() => expect(screen.getByTestId('item-apple')).toBeVisible())
      press(screen.getByTestId('item-apple'))
      press(screen.getByTestId('item-banana'))
      press(screen.getByTestId('item-apple'))
      expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([
        ['apple'],
        ['apple', 'banana'],
        ['banana'],
      ])
    })
  })

  // React renders a hover highlight and an item press before the pointer's next event. Zoneless
  // change detection renders in the next frame; the highlight then landed in the frame that adds
  // the chip and moves the popup, and Chrome's `pointerleave` from the moved item cleared it.
  describe('rendering before the next task', () => {
    it('renders the hover highlight and the chip of a pressed item without waiting for a frame', async () => {
      const { Host } = create({ multiple: true })
      const { user } = await render(Host)
      const input = screen.getByTestId('input')
      await user.click(input)
      await waitFor(() => expect(screen.getByTestId('item-apple')).toBeVisible())
      const apple = screen.getByTestId('item-apple')
      expect(apple).not.toHaveAttribute('data-highlighted')
      expect(screen.queryAllByTestId('chip')).toHaveLength(0)

      domFireEvent.pointerMove(apple, { pointerType: 'mouse' })
      domFireEvent.mouseMove(apple)
      await microtasks()
      expect(apple).toHaveAttribute('data-highlighted')
      expect(input).toHaveAttribute('aria-activedescendant', apple.id)

      press(apple)
      await microtasks()
      expect(screen.getAllByTestId('chip')).toHaveLength(1)
      expect(input).toHaveAttribute('aria-activedescendant', apple.id)
    })

    // Upstream unmounts with `flushSync` once the exit animations finish, in the frame's animation
    // callbacks. Rendered a frame later, the removal landed in a positioner's resize observer
    // callback, and WebKit reported a `ResizeObserver loop`.
    it.skipIf(isJSDOM)('removes the Clear in the frame its exit animations finish in', async () => {
      @Component({
        imports: [Combobox],
        template: `
          <ng-container hamurComboboxRoot [items]="items" [defaultValue]="'apple'">
            <input hamurComboboxInput data-testid="input" />
            <button hamurComboboxClear data-testid="clear">x</button>
          </ng-container>
        `,
      })
      class Host {
        items = FRUITS
      }
      await render(Host)
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
      const clear = screen.getByTestId('clear')
      domFireEvent.click(clear)
      await microtasks()
      expect(clear).toHaveAttribute('data-ending-style')
      // Requested after the exit's own frame callback, so it runs in the same frame, after it.
      const connected = await new Promise<boolean>((resolve) => {
        requestAnimationFrame(() => resolve(clear.isConnected))
      })
      expect(connected).toBe(false)
    })
  })
  // Upstream's Combobox.Value renders its text without an element.
  it('renders the value on an ng-container as text, with no element around it', async () => {
    @Component({
      imports: [Combobox],
      template: `
        <ng-container hamurComboboxRoot [items]="items" [value]="value()">
          <input hamurComboboxInput data-testid="input" />
          <p data-testid="value">
            Value: <ng-container hamurComboboxValue placeholder="none"></ng-container>
          </p>
        </ng-container>
      `,
    })
    class Host {
      items = FRUITS
      value = signal<string | null>(null)
    }
    const { component } = await render(Host)
    const paragraph = screen.getByTestId('value')
    expect(paragraph.textContent!.trim()).toBe('Value: none')
    expect(paragraph.children).toHaveLength(0)
    component.value.set('banana')
    await flush()
    expect(paragraph.textContent!.trim()).toBe('Value: banana')
    expect(paragraph.children).toHaveLength(0)
  })

  it('renders the value on a span inside the span', async () => {
    @Component({
      imports: [Combobox],
      template: `
        <ng-container hamurComboboxRoot [items]="items" defaultValue="cherry">
          <input hamurComboboxInput />
          <span hamurComboboxValue data-testid="value"></span>
        </ng-container>
      `,
    })
    class Host {
      items = FRUITS
    }
    await render(Host)
    expect(screen.getByTestId('value')).toHaveTextContent('cherry')
  })

  it('gives the dismiss button its visually hidden style every time the popup opens', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    const dismiss = () => input.previousElementSibling as HTMLElement | null
    await user.click(input)
    await waitFor(() => expect(screen.getByTestId('list')).toBeVisible())
    expect(dismiss()).toHaveAttribute('aria-label', 'Dismiss')
    expect(dismiss()!.style.position).toBe('absolute')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('positioner')).toBe(null))
    expect(dismiss()).toBe(null)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('list')).toBeVisible())
    expect(dismiss()).toHaveAttribute('aria-label', 'Dismiss')
    expect(dismiss()!.style.position).toBe('absolute')
    expect(dismiss()!.style.clipPath).toBe('inset(50%)')
  })
})
