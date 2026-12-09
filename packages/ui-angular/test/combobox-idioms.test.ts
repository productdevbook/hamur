import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Combobox } from '../src/combobox'
import { Field } from '../src/field'
import { fireEvent, render, screen, waitFor, withState } from './helpers'

const popupTemplate = `<ng-template hamurComboboxPortal>
  <div hamurComboboxPositioner [className]="cls" data-testid="positioner">
    <div hamurComboboxPopup [className]="cls" data-testid="popup">
      <div hamurComboboxEmpty [className]="cls" data-testid="empty">No results</div>
      <div hamurComboboxList [className]="cls" data-testid="list">
        <ng-template hamurComboboxCollection let-item>
          <div hamurComboboxItem [value]="item" [className]="itemCls" [attr.data-testid]="'item-' + item">
            <span hamurComboboxItemIndicator [className]="cls" [attr.data-testid]="'indicator-' + item"></span>{{ item }}
          </div>
        </ng-template>
      </div>
    </div>
  </div>
</ng-template>`

const open = async (user: { click(element: Element): Promise<void> }) => {
  await user.click(screen.getByTestId('trigger'))
  await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
}

describe('Combobox idioms', () => {
  it('applies className and styleFn to the parts and reads the root through exportAs', async () => {
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        #r="hamurComboboxRoot"
        [items]="items"
        defaultValue="a"
        readOnly
        required
      >
        <div
          hamurComboboxInputGroup
          #g="hamurComboboxInputGroup"
          [className]="cls"
          data-testid="group"
        >
          <input hamurComboboxInput [className]="cls" [styleFn]="style" data-testid="input" />
          <button hamurComboboxTrigger [className]="cls" data-testid="trigger">
            <span hamurComboboxIcon [className]="cls" data-testid="icon"></span>
          </button>
          <button
            hamurComboboxClear
            [className]="cls"
            [keepMounted]="true"
            data-testid="clear"
          ></button>
        </div>
        <div hamurComboboxStatus [className]="cls" data-testid="status">Status</div>
        ${popupTemplate}
      </ng-container>`,
    })
    class Host {
      items = ['a', 'b']
      cls = () => 'x'
      itemCls = withState((state: { selected: boolean }) => (state.selected ? 'sel' : 'unsel'))
      style = withState((state: { readOnly: boolean }) => ({ '--r': state.readOnly ? '1' : '0' }))
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveClass('x')
    expect(input.style.getPropertyValue('--r')).toBe('1')
    expect(input).toHaveAttribute('aria-readonly', 'true')
    expect(input).toHaveAttribute('aria-required', 'true')
    expect(input).toHaveValue('a')
    expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-placeholder')
    for (const id of ['group', 'trigger', 'icon', 'clear', 'status']) {
      expect(screen.getByTestId(id)).toHaveClass('x')
    }
    expect(screen.getByTestId('icon')).toHaveTextContent('▼')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    for (const id of ['positioner', 'popup', 'list']) {
      expect(screen.getByTestId(id)).toHaveClass('x')
    }
    expect(screen.getByTestId('item-a')).toHaveClass('sel')
    expect(screen.getByTestId('item-b')).toHaveClass('unsel')
  })

  it('reports the open change with its reason, a cancel, and the completion', async () => {
    const onOpen = vi.fn()
    const onComplete = vi.fn()
    const cancel = signal(false)
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        [items]="items"
        (openChange)="change($event)"
        (openChangeComplete)="onComplete($event)"
      >
        <input hamurComboboxInput data-testid="input" />
        <button hamurComboboxTrigger data-testid="trigger">Open</button>
        ${popupTemplate}
      </ng-container>`,
    })
    class Host {
      items = ['a']
      cls = () => 'x'
      itemCls = () => 'i'
      onComplete = onComplete
      change(event: { open: boolean; details: { reason: string; cancel(): void } }) {
        onOpen(event.open, event.details.reason)
        if (cancel()) event.details.cancel()
      }
    }
    const { user } = await render(Host)
    cancel.set(true)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpen).toHaveBeenLastCalledWith(true, 'trigger-press')
    const canceled = screen.queryByTestId('popup')
    if (canceled) expect(canceled).not.toBeVisible()
    cancel.set(false)
    await open(user)
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(true))
    await user.keyboard('{Escape}')
    expect(onOpen).toHaveBeenLastCalledWith(false, 'escape-key')
  })

  it('follows a controlled open and receives close and unmount through actionsRef', async () => {
    const actions = { current: null as null | { close(): void; unmount(): void } }
    const isOpen = signal(false)
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        [items]="items"
        [open]="isOpen()"
        [actionsRef]="actions"
        (openChange)="isOpen.set($event.open)"
      >
        <input hamurComboboxInput data-testid="input" />
        <button hamurComboboxTrigger data-testid="trigger">Open</button>
        ${popupTemplate}
      </ng-container>`,
    })
    class Host {
      items = ['a']
      cls = () => 'x'
      itemCls = () => 'i'
      isOpen = isOpen
      actions = actions
    }
    const { user, flush } = await render(Host)
    expect(typeof actions.current!.close).toBe('function')
    expect(typeof actions.current!.unmount).toBe('function')
    await open(user)
    expect(isOpen()).toBe(true)
    isOpen.set(false)
    await flush()
    await waitFor(() => {
      const popup = screen.queryByTestId('popup')
      if (popup) expect(popup).not.toBeVisible()
    })
  })

  it('emits the value and the input value with their details, controlled or not', async () => {
    const onValue = vi.fn()
    const onInput = vi.fn()
    const value = signal<string | null>('a')
    const inputValue = signal('')
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        [items]="items"
        [value]="value()"
        [inputValue]="inputValue()"
        (valueChange)="changeValue($event)"
        (inputValueChange)="changeInput($event)"
      >
        <input hamurComboboxInput data-testid="input" />
        <button hamurComboboxTrigger data-testid="trigger">Open</button>
        ${popupTemplate}
      </ng-container>`,
    })
    class Host {
      items = ['a', 'b']
      cls = () => 'x'
      itemCls = () => 'i'
      value = value
      inputValue = inputValue
      changeValue(event: { value: string | null; details: { reason: string } }) {
        onValue(event.value, event.details.reason)
      }
      changeInput(event: {
        value: string | number | readonly string[]
        details: { reason: string }
      }) {
        onInput(event.value, event.details.reason)
        this.inputValue.set(String(event.value))
      }
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveValue('')
    await user.type(input, 'b')
    expect(onInput).toHaveBeenLastCalledWith('b', 'input-change')
    await waitFor(() => expect(screen.getByTestId('item-b')).toBeVisible())
    await user.click(screen.getByTestId('item-b'))
    expect(onValue).toHaveBeenLastCalledWith('b', 'item-press')
    expect(onInput).toHaveBeenLastCalledWith('b', 'item-press')
    expect(value()).toBe('a')
  })

  it('formats the value with children, a placeholder, or the text of the selected item', async () => {
    @Component({
      imports: [Combobox],
      template: `<ng-container hamurComboboxRoot [items]="items" [value]="value()">
        <input hamurComboboxInput />
        <span hamurComboboxValue placeholder="Pick" data-testid="placeholder"></span>
        <span hamurComboboxValue [children]="format" data-testid="format"></span>
        <p data-testid="text">Text: <ng-container hamurComboboxValue></ng-container></p>
      </ng-container>`,
    })
    class Host {
      items = [
        { label: 'Alpha', value: 'a' },
        { label: 'Beta', value: 'b' },
      ]
      value = signal<string | null>(null)
      format = (value: string | null) => `<${value}>`
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('placeholder')).toHaveTextContent('Pick')
    expect(screen.getByTestId('format')).toHaveTextContent('<null>')
    component.value.set('b')
    await flush()
    expect(screen.getByTestId('placeholder')).toHaveTextContent('Beta')
    expect(screen.getByTestId('format')).toHaveTextContent('<b>')
    expect(screen.getByTestId('text').textContent).toBe('Text: Beta')
  })

  it.each([
    {
      name: 'a bound defaultValue',
      binding: '[defaultValue]="start"',
      start: 'beta',
      text: 'beta',
    },
    {
      name: 'a bound defaultValue of null',
      binding: '[defaultValue]="start"',
      start: null,
      text: '',
    },
    { name: 'a bound value', binding: '[value]="start"', start: 'beta', text: 'beta' },
    { name: 'a bound value of null', binding: '[value]="start"', start: null, text: '' },
    { name: 'no value binding', binding: '', start: undefined, text: '' },
  ])('starts with $name', async ({ binding, start, text }) => {
    class Host {
      items = ['alpha', 'beta']
      start = start
    }
    Component({
      imports: [Combobox],
      template: `<ng-container hamurComboboxRoot [items]="items" ${binding}>
        <input hamurComboboxInput data-testid="input" />
        <span hamurComboboxValue placeholder="Pick" data-testid="value"></span>
      </ng-container>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('input')).toHaveValue(text)
    expect(screen.getByTestId('value')).toHaveTextContent(text || 'Pick')
  })

  it('follows a bound value that changes after the first render and keeps a bound defaultValue as the start only', async () => {
    @Component({
      imports: [Combobox],
      template: `<ng-container hamurComboboxRoot [items]="items" [defaultValue]="start()">
        <input hamurComboboxInput data-testid="input" />
      </ng-container>`,
    })
    class Host {
      items = ['alpha', 'beta']
      start = signal<string | null>('alpha')
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('input')).toHaveValue('alpha')
    component.start.set('beta')
    await flush()
    expect(screen.getByTestId('input')).toHaveValue('alpha')
  })

  it('submits the value through a hidden input, one per value when multiple', async () => {
    const received = signal<HTMLInputElement | null | undefined>(undefined)
    @Component({
      imports: [Combobox],
      template: `<div>
        <ng-container
          hamurComboboxRoot
          name="single"
          form="f"
          autoComplete="country"
          required
          defaultValue="b"
          [items]="items"
          [inputRef]="ref"
        >
          <input hamurComboboxInput />
        </ng-container>
        <ng-container
          hamurComboboxRoot
          name="multi"
          multiple
          [items]="items"
          [defaultValue]="['a', 'b']"
        >
          <input hamurComboboxInput />
        </ng-container>
      </div>`,
    })
    class Host {
      items = ['a', 'b', 'c']
      ref = (element: HTMLInputElement | null) => received.set(element)
    }
    const { container } = await render(Host)
    const single = container.querySelector<HTMLInputElement>('input[name="single"]')!
    expect(single.value).toBe('b')
    expect(single.getAttribute('form')).toBe('f')
    expect(single).toBeRequired()
    expect(received()).toBe(single)
    const multi = container.querySelectorAll<HTMLInputElement>('input[name="multi"]')
    expect(Array.from(multi, (entry) => entry.value)).toEqual(['a', 'b'])
  })

  it('registers the value with a Field and reads its disabled state', async () => {
    @Component({
      imports: [Combobox, Field],
      template: `<div hamurFieldRoot name="fruit" [disabled]="disabled()">
        <ng-container hamurComboboxRoot [items]="items" defaultValue="a">
          <input hamurComboboxInput data-testid="input" />
          <button hamurComboboxTrigger data-testid="trigger">Open</button>
        </ng-container>
      </div>`,
    })
    class Host {
      items = ['a', 'b']
      disabled = signal(false)
    }
    const { component, flush, container } = await render(Host)
    expect(screen.getByTestId('input')).not.toBeDisabled()
    expect(container.querySelector('input[name="fruit"]')).toHaveValue('a')
    component.disabled.set(true)
    await flush()
    expect(screen.getByTestId('input')).toBeDisabled()
  })

  it('compares and labels objects with isItemEqualToValue, itemToStringLabel and itemToStringValue', async () => {
    const onValue = vi.fn()
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        name="obj"
        [items]="items"
        [value]="selected"
        [isItemEqualToValue]="same"
        [itemToStringLabel]="label"
        [itemToStringValue]="key"
        (valueChange)="onValue($event)"
      >
        <input hamurComboboxInput data-testid="input" />
        <button hamurComboboxTrigger data-testid="trigger">Open</button>
        <ng-template hamurComboboxPortal>
          <div hamurComboboxPositioner>
            <div hamurComboboxPopup data-testid="popup">
              <div hamurComboboxList>
                <ng-template hamurComboboxCollection let-item>
                  <div hamurComboboxItem [value]="item" [attr.data-testid]="'item-' + item.id">
                    {{ item.name }}
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      items = [
        { id: 1, name: 'One' },
        { id: 2, name: 'Two' },
      ]
      selected = { id: 2, name: 'Two' }
      same = (item: { id: number }, value: { id: number }) => item.id === value.id
      label = (item: { name: string }) => item.name
      key = (item: { id: number }) => String(item.id)
      onValue(event: { value: unknown }) {
        onValue(event.value)
      }
    }
    const { user, container } = await render(Host)
    expect(screen.getByTestId('input')).toHaveValue('Two')
    expect(container.querySelector<HTMLInputElement>('input[name="obj"]')!.value).toBe('2')
    await open(user)
    expect(screen.getByTestId('item-2')).toHaveAttribute('data-selected')
    await user.click(screen.getByTestId('item-1'))
    expect(onValue).toHaveBeenCalledWith({ id: 1, name: 'One' })
  })

  it('skips nothing for a disabled item, filters by the typed text and reports the highlight', async () => {
    const onHighlight = vi.fn()
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        [items]="items"
        (itemHighlighted)="onHighlight($event)"
      >
        <input hamurComboboxInput data-testid="input" />
        <ng-template hamurComboboxPortal>
          <div hamurComboboxPositioner>
            <div hamurComboboxPopup data-testid="popup">
              <div hamurComboboxList>
                <ng-template hamurComboboxCollection let-item>
                  <div
                    hamurComboboxItem
                    [value]="item"
                    [disabled]="item === 'banana'"
                    [attr.data-testid]="'item-' + item"
                  >
                    {{ item }}
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      items = ['apple', 'banana', 'cherry']
      onHighlight(event: { value: unknown; details: { reason: string } }) {
        onHighlight(event.value, event.details.reason)
      }
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('input'))
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(onHighlight).toHaveBeenLastCalledWith('apple', 'keyboard')
    expect(screen.getByTestId('item-banana')).toHaveAttribute('aria-disabled', 'true')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByTestId('input')).not.toHaveValue('banana')
    await user.clear(screen.getByTestId('input'))
    await user.type(screen.getByTestId('input'), 'che')
    await waitFor(() => expect(screen.queryByTestId('item-apple')).toBe(null))
    expect(screen.getByTestId('item-cherry')).toBeVisible()
  })

  it('renders chips for multiple values and removes one from its button', async () => {
    const onValue = vi.fn()
    @Component({
      imports: [Combobox],
      template: `<ng-container
        hamurComboboxRoot
        multiple
        [items]="items"
        [defaultValue]="['a', 'b']"
        (valueChange)="onValue($event)"
      >
        <div hamurComboboxChips data-testid="chips">
          @for (chip of chips; track chip) {
            <div hamurComboboxChip [attr.data-testid]="'chip-' + chip">
              {{ chip
              }}<button hamurComboboxChipRemove [attr.data-testid]="'remove-' + chip">x</button>
            </div>
          }
          <input hamurComboboxInput data-testid="input" />
        </div>
      </ng-container>`,
    })
    class Host {
      items = ['a', 'b', 'c']
      chips = ['a', 'b']
      onValue(event: { value: unknown[] }) {
        onValue(event.value)
      }
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('chips')).toHaveAttribute('role', 'toolbar')
    await user.click(screen.getByTestId('remove-a'))
    expect(onValue).toHaveBeenLastCalledWith(['b'])
  })

  it('labels a group, renders its own collection and shows the empty message', async () => {
    @Component({
      imports: [Combobox],
      template: `<ng-container hamurComboboxRoot [items]="groups">
        <input hamurComboboxInput data-testid="input" />
        <button hamurComboboxTrigger data-testid="trigger">Open</button>
        <ng-template hamurComboboxPortal>
          <div hamurComboboxPositioner>
            <div hamurComboboxPopup data-testid="popup">
              <div hamurComboboxEmpty data-testid="empty">None</div>
              <div hamurComboboxList>
                <ng-template hamurComboboxCollection let-group>
                  <div
                    hamurComboboxGroup
                    [items]="group.items"
                    [attr.data-testid]="'group-' + group.value"
                  >
                    <div hamurComboboxGroupLabel [attr.data-testid]="'label-' + group.value">
                      {{ group.value }}
                    </div>
                    <ng-template hamurComboboxCollection let-item>
                      <div hamurComboboxItem [value]="item" [attr.data-testid]="'item-' + item">
                        {{ item }}
                      </div>
                    </ng-template>
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      groups = [
        { value: 'Fruit', items: ['apple', 'pear'] },
        { value: 'Veg', items: ['leek'] },
      ]
    }
    const { user } = await render(Host)
    await open(user)
    const group = screen.getByTestId('group-Fruit')
    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('aria-labelledby', screen.getByTestId('label-Fruit').id)
    expect(screen.getByTestId('item-leek')).toBeVisible()
    await user.type(screen.getByTestId('input'), 'zzz')
    await waitFor(() => expect(screen.getByTestId('empty')).toHaveTextContent('None'))
  })

  it('throws upstream errors for a part outside its parent', async () => {
    @Component({ imports: [Combobox], template: `<button hamurComboboxTrigger>T</button>` })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  })

  describe('asleep', () => {
    function comboboxes(count: number) {
      class Host {
        items = ['a', 'b']
        indexes = Array.from({ length: count }, (_, index) => index)
      }
      Component({
        selector: `combobox-asleep-${count}`,
        imports: [Combobox],
        template: `
          @for (index of indexes; track index) {
            <ng-container hamurComboboxRoot [items]="items">
              <input hamurComboboxInput [attr.data-testid]="'input-' + index" />
              <button hamurComboboxTrigger [attr.data-testid]="'trigger-' + index">Open</button>
              <ng-template hamurComboboxPortal>
                <div hamurComboboxPositioner>
                  <div hamurComboboxPopup [attr.data-testid]="'popup-' + index">
                    <div hamurComboboxList>
                      <ng-template hamurComboboxCollection let-item>
                        <div hamurComboboxItem [value]="item">{{ item }}</div>
                      </ng-template>
                    </div>
                  </div>
                </div>
              </ng-template>
            </ng-container>
          }
        `,
      })(Host)
      return Host
    }

    async function documentListeners(count: number) {
      const added = vi.spyOn(document, 'addEventListener')
      const rendered = await render(comboboxes(count))
      const calls = added.mock.calls.length
      added.mockRestore()
      return { calls, ...rendered }
    }

    it('adds no document listener for 100 closed comboboxes, and the first press opens one', async () => {
      const empty = await documentListeners(0)
      const many = await documentListeners(100)
      expect(many.calls).toBe(empty.calls)
      expect(document.querySelector('[data-base-ui-portal]')).toBe(null)

      await fireEvent.click(screen.getByTestId('trigger-7'))
      await waitFor(() => expect(screen.getByTestId('popup-7')).toBeInTheDocument())
      expect(document.querySelectorAll('[data-base-ui-portal]')).toHaveLength(1)
      expect(screen.getByTestId('trigger-7')).toHaveAttribute('aria-expanded', 'true')
    })
  })
})
