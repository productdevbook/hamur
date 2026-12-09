import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Autocomplete } from '../src/autocomplete'
import { fireEvent, render, screen, waitFor } from './helpers'

const popup = `<ng-template hamurAutocompletePortal>
  <div hamurAutocompletePositioner [className]="cls" data-testid="positioner">
    <div hamurAutocompletePopup [className]="cls" data-testid="popup">
      <div hamurAutocompleteEmpty data-testid="empty">None</div>
      <div hamurAutocompleteList [className]="cls" data-testid="list">
        <ng-template hamurAutocompleteCollection let-item>
          <div hamurAutocompleteItem [value]="item" [className]="itemCls" [attr.data-testid]="'item-' + item">{{ item }}</div>
        </ng-template>
      </div>
    </div>
  </div>
</ng-template>`

describe('Autocomplete idioms', () => {
  it('exposes the state through exportAs and applies className to the parts', async () => {
    @Component({
      imports: [Autocomplete],
      template: `<ng-container
        hamurAutocompleteRoot
        #r="hamurAutocompleteRoot"
        [items]="items"
        defaultValue="ap"
        readOnly
      >
        <div hamurAutocompleteInputGroup [className]="cls" data-testid="group">
          <input hamurAutocompleteInput [className]="cls" data-testid="input" />
          <button hamurAutocompleteTrigger [className]="cls" data-testid="trigger">
            <span hamurAutocompleteIcon data-testid="icon"></span>
          </button>
          <button
            hamurAutocompleteClear
            [className]="cls"
            [keepMounted]="true"
            data-testid="clear"
          ></button>
        </div>
        <div hamurAutocompleteStatus data-testid="status">Status</div>
        ${popup}
      </ng-container>`,
    })
    class Host {
      items = ['apple', 'banana']
      cls = () => 'x'
      itemCls = () => 'item'
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveValue('ap')
    expect(input).toHaveAttribute('aria-readonly', 'true')
    expect(input).toHaveClass('x')
    expect(screen.getByTestId('icon')).toHaveTextContent('▼')
    for (const id of ['group', 'trigger', 'clear']) {
      expect(screen.getByTestId(id)).toHaveClass('x')
    }
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('list')).toHaveClass('x')
    expect(screen.getByTestId('item-apple')).toHaveClass('item')
  })

  it('emits the typed value with its details, controlled or not, and the open change', async () => {
    const onValue = vi.fn()
    const onOpen = vi.fn()
    const value = signal('')
    @Component({
      imports: [Autocomplete],
      template: `<ng-container
        hamurAutocompleteRoot
        [items]="items"
        [value]="value()"
        (valueChange)="change($event)"
        (openChange)="onOpen($event.open, $event.details.reason)"
      >
        <input hamurAutocompleteInput data-testid="input" />
        ${popup}
      </ng-container>`,
    })
    class Host {
      items = ['apple', 'banana']
      cls = () => ''
      itemCls = () => ''
      value = value
      onOpen = onOpen
      change(event: { value: string; details: { reason: string } }) {
        onValue(event.value, event.details.reason)
        this.value.set(event.value)
      }
    }
    const { user } = await render(Host)
    await user.type(screen.getByTestId('input'), 'ba')
    expect(onValue).toHaveBeenLastCalledWith('ba', 'input-change')
    expect(onOpen).toHaveBeenCalledWith(true, 'input-change')
    await waitFor(() => expect(screen.getByTestId('item-banana')).toBeVisible())
    expect(screen.queryByTestId('item-apple')).toBe(null)
    await user.click(screen.getByTestId('item-banana'))
    expect(onValue).toHaveBeenLastCalledWith('banana', 'item-press')
    expect(screen.getByTestId('input')).toHaveValue('banana')
  })

  it('highlights the first item with autoHighlight and lists every item in mode none', async () => {
    @Component({
      imports: [Autocomplete],
      template: `<ng-container hamurAutocompleteRoot mode="none" autoHighlight [items]="items">
        <input hamurAutocompleteInput data-testid="input" />
        ${popup}
      </ng-container>`,
    })
    class Host {
      items = ['apple', 'banana']
      cls = () => ''
      itemCls = () => ''
    }
    const { user } = await render(Host)
    await user.type(screen.getByTestId('input'), 'ban')
    await waitFor(() => expect(screen.getByTestId('item-apple')).toBeVisible())
    expect(screen.getByTestId('item-banana')).toBeVisible()
    expect(screen.getByTestId('item-apple')).toHaveAttribute('data-highlighted')
  })

  it('submits the typed value from its input and keeps the highlight when asked', async () => {
    @Component({
      imports: [Autocomplete],
      template: `<ng-container
        hamurAutocompleteRoot
        name="q"
        form="f"
        required
        [items]="items"
        keepHighlight
      >
        <input hamurAutocompleteInput data-testid="input" />
      </ng-container>`,
    })
    class Host {
      items = ['apple']
    }
    const { container } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveAttribute('name', 'q')
    expect(input).toHaveAttribute('form', 'f')
    expect(input).toBeRequired()
    expect(container.querySelectorAll('input[name="q"]').length).toBe(1)
  })

  it('renders the value as text without an element and filters with a custom filter', async () => {
    @Component({
      imports: [Autocomplete],
      template: `<ng-container
        hamurAutocompleteRoot
        [items]="items"
        [filter]="startsWith"
        defaultValue="b"
      >
        <input hamurAutocompleteInput data-testid="input" />
        <p data-testid="text">Text: <ng-container hamurAutocompleteValue></ng-container></p>
        ${popup}
      </ng-container>`,
    })
    class Host {
      items = ['abc', 'bcd', 'cbe']
      cls = () => ''
      itemCls = () => ''
      startsWith = (item: string, query: string) => item.startsWith(query)
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('text').textContent).toBe('Text: b')
    await user.click(screen.getByTestId('input'))
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('item-bcd')).toBeVisible())
    expect(screen.queryByTestId('item-cbe')).toBe(null)
    expect(screen.queryByTestId('item-abc')).toBe(null)
  })

  it('throws upstream errors for a part outside its parent', async () => {
    @Component({ imports: [Autocomplete], template: `<button hamurAutocompleteTrigger>T</button>` })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
  })

  describe('asleep', () => {
    function autocompletes(count: number) {
      class Host {
        items = ['a', 'b']
        indexes = Array.from({ length: count }, (_, index) => index)
      }
      Component({
        selector: `autocomplete-asleep-${count}`,
        imports: [Autocomplete],
        template: `
          @for (index of indexes; track index) {
            <ng-container hamurAutocompleteRoot [items]="items">
              <input hamurAutocompleteInput [attr.data-testid]="'input-' + index" />
              <button hamurAutocompleteTrigger [attr.data-testid]="'trigger-' + index">Open</button>
              <ng-template hamurAutocompletePortal>
                <div hamurAutocompletePositioner>
                  <div hamurAutocompletePopup [attr.data-testid]="'popup-' + index">
                    <div hamurAutocompleteList>
                      <ng-template hamurAutocompleteCollection let-item>
                        <div hamurAutocompleteItem [value]="item">{{ item }}</div>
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
      const rendered = await render(autocompletes(count))
      const calls = added.mock.calls.length
      added.mockRestore()
      return { calls, ...rendered }
    }

    it('adds no document listener for 100 closed autocompletes, and the first press opens one', async () => {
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
