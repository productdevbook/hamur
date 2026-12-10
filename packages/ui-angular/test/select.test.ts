import { Component, signal } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { Select } from '../src/select'
import type { SelectItems, SelectOpenChangeEvent, SelectValueChangeEvent } from '../src/select'
import { flush, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurSelectRoot
    [value]="value()" [defaultValue]="defaultValue" [multiple]="multiple" [name]="name"
    [items]="items" [open]="open()" [disabled]="disabled"
    (valueChange)="onValueChange($event)" (openChange)="onOpenChange($event)">
    <div hamurSelectLabel data-testid="label">Fruit</div>
    <button hamurSelectTrigger data-testid="trigger">
      <span hamurSelectValue data-testid="value" placeholder="Pick a fruit"></span>
      <span hamurSelectIcon data-testid="icon"></span>
    </button>
    <ng-template hamurSelectPortal>
      <div hamurSelectBackdrop data-testid="backdrop"></div>
      <div hamurSelectPositioner data-testid="positioner" [alignItemWithTrigger]="false">
        <div hamurSelectPopup data-testid="popup">
          <div hamurSelectArrow data-testid="arrow"></div>
          <div hamurSelectScrollUpArrow data-testid="scroll-up" [keepMounted]="true"></div>
          <div hamurSelectList data-testid="list">
            <div hamurSelectGroup data-testid="group">
              <div hamurSelectGroupLabel data-testid="group-label">Fruits</div>
              <div hamurSelectItem value="apple" data-testid="apple">
                <span hamurSelectItemIndicator data-testid="indicator"></span>
                <span hamurSelectItemText>Apple</span>
              </div>
              <div hamurSelectItem value="banana" data-testid="banana">
                <span hamurSelectItemIndicator></span>
                <span hamurSelectItemText>Banana</span>
              </div>
            </div>
            <div hamurSelectSeparator data-testid="separator"></div>
            <div hamurSelectItem value="cherry" data-testid="cherry" [disabled]="true">Cherry</div>
          </div>
          <div hamurSelectScrollDownArrow data-testid="scroll-down" [keepMounted]="true"></div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(
  options: {
    defaultValue?: unknown
    multiple?: boolean
    name?: string
    items?: SelectItems
    disabled?: boolean
  } = {},
) {
  const onValueChange = vi.fn()
  const onOpenChange = vi.fn()
  @Component({ imports: [Select], template: TEMPLATE })
  class Host {
    value = signal<unknown>(undefined)
    open = signal<boolean | undefined>(undefined)
    defaultValue = options.defaultValue ?? null
    multiple = options.multiple ?? false
    name = options.name
    items = options.items
    disabled = options.disabled ?? false
    onValueChange = (event: SelectValueChangeEvent) => {
      onValueChange(event.value, event.details)
      if (this.value() !== undefined) {
        this.value.set(event.value)
      }
    }
    onOpenChange = (event: SelectOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onValueChange, onOpenChange }
}

/** A mouse press of an item: the events it fires in a browser, one after the other without yielding. */
function press(element: Element) {
  domFireEvent.pointerDown(element, { pointerType: 'mouse', button: 0 })
  domFireEvent.mouseDown(element, { button: 0 })
  domFireEvent.pointerUp(element, { pointerType: 'mouse', button: 0 })
  domFireEvent.mouseUp(element, { button: 0 })
  domFireEvent.click(element, { button: 0, detail: 1 })
}

describe('Select smoke', () => {
  it('renders every part with its attributes and ARIA', async () => {
    const { Host } = create({ defaultValue: 'apple' })
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('role', 'combobox')
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(screen.getByTestId('value')).toHaveTextContent('apple')
    expect(screen.getByTestId('icon')).toHaveTextContent('▼')
    expect(screen.queryByTestId('popup')).toBe(null)

    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('data-popup-open')
    // `Select.List` carries the listbox semantics, the popup is presentational.
    const list = screen.getByTestId('list')
    expect(list).toHaveAttribute('role', 'listbox')
    expect(screen.getByTestId('popup')).toHaveAttribute('role', 'presentation')
    expect(trigger).toHaveAttribute('aria-controls', list.id)
    expect(screen.getByTestId('positioner')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('group')).toHaveAttribute(
      'aria-labelledby',
      screen.getByTestId('group-label').id,
    )
    expect(screen.getByTestId('separator')).toHaveAttribute('role', 'presentation')
    const apple = screen.getByTestId('apple')
    expect(apple).toHaveAttribute('role', 'option')
    expect(apple).toHaveAttribute('aria-selected', 'true')
    expect(apple).toHaveAttribute('data-selected')
    expect(screen.getByTestId('banana')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('cherry')).toHaveAttribute('data-disabled')
    // Only a selected item shows its indicator.
    expect(screen.getByTestId('indicator')).toHaveTextContent('✔️')
    expect(screen.getByTestId('banana').querySelector('[data-testid]')).toBe(null)
    expect(screen.getByTestId('scroll-up')).toHaveTextContent('▲')
    expect(screen.getByTestId('scroll-down')).toHaveTextContent('▼')
  })

  it('selects an item with a click, closes and reports both changes', async () => {
    const { Host, onValueChange, onOpenChange } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.getByTestId('value')).toHaveTextContent('Pick a fruit')
    expect(trigger).toHaveAttribute('data-placeholder')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('banana')).toBeVisible())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    await user.click(screen.getByTestId('banana'))
    expect(onValueChange).toHaveBeenCalledWith(
      'banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
    // The items stay in the document, hidden, once the trigger has had focus.
    await waitFor(() => expect(screen.getByTestId('positioner')).not.toBeVisible())
    expect(screen.getByTestId('value')).toHaveTextContent('banana')
    expect(trigger).not.toHaveAttribute('data-placeholder')
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'item-press' }),
    )
  })

  it("restores the positioner's own styles once the popup closes", async () => {
    const { Host } = create()
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('banana')).toBeVisible())
    const positioner = screen.getByTestId('positioner')
    // What an item-aligned placement writes to the positioner.
    positioner.style.marginTop = '10px'
    positioner.style.height = '200px'
    positioner.style.maxHeight = 'none'
    await user.keyboard('{Escape}')
    await waitFor(() => expect(positioner).not.toBeVisible())
    expect(positioner.style.marginTop).toBe('')
    expect(positioner.style.height).toBe('')
    expect(positioner.style.maxHeight).toBe('')
  })

  it('submits the value through a hidden input', async () => {
    const { Host } = create({ defaultValue: 'apple', name: 'fruit' })
    const { container } = await render(Host)
    const input = container.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(input).not.toBe(null)
    expect(input.value).toBe('apple')
    expect(input).toHaveAttribute('aria-hidden', 'true')
  })

  it('labels the value from the items', async () => {
    const { Host } = create({
      defaultValue: 'apple',
      items: { apple: 'Apple fruit', banana: 'Banana fruit' },
    })
    await render(Host)
    expect(screen.getByTestId('value')).toHaveTextContent('Apple fruit')
  })

  it('does not open when disabled', async () => {
    const { Host, onOpenChange } = create({ disabled: true })
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-disabled')
  })

  // React renders between two discrete events. Input that arrives back to back in one task (a
  // script, a fast test driver) starts each press from what the previous one set, in both the
  // controlled and the uncontrolled form.
  describe('back-to-back input in one task', () => {
    it('toggles items of a multiple select pressed in one task', async () => {
      const { Host, onValueChange } = create({ multiple: true, defaultValue: [] })
      await render(Host)
      domFireEvent.mouseDown(screen.getByTestId('trigger'), { button: 0 })
      domFireEvent.click(screen.getByTestId('trigger'))
      await waitFor(() => expect(screen.getByTestId('apple')).toBeVisible())
      press(screen.getByTestId('apple'))
      press(screen.getByTestId('banana'))
      press(screen.getByTestId('apple'))
      expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([
        ['apple'],
        ['apple', 'banana'],
        ['banana'],
      ])
      await flush()
      expect(screen.getByTestId('value')).toHaveTextContent('banana')
    })

    it('keeps the controlled value of presses made in one task', async () => {
      const { Host, onValueChange } = create({ multiple: true })
      const { component } = await render(Host)
      component.value.set([])
      await flush()
      // A parent that applies the change in its handler: the input catches up on the next pass.
      domFireEvent.mouseDown(screen.getByTestId('trigger'), { button: 0 })
      domFireEvent.click(screen.getByTestId('trigger'))
      await waitFor(() => expect(screen.getByTestId('apple')).toBeVisible())
      press(screen.getByTestId('apple'))
      press(screen.getByTestId('banana'))
      expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([
        ['apple'],
        ['apple', 'banana'],
      ])
      await flush()
      expect(component.value()).toEqual(['apple', 'banana'])
    })
  })
})
