import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Autocomplete } from '../src/autocomplete'
import { flush, render, screen, waitFor } from './helpers'

const FRUITS = ['apple', 'banana', 'cherry']

describe('Autocomplete smoke', () => {
  it('filters with the typed text and fills the input from an item', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Autocomplete],
      template: `
        <ng-container hamurAutocompleteRoot [items]="items" (valueChange)="onValueChange($event)">
          <input hamurAutocompleteInput data-testid="input" />
          <ng-template hamurAutocompletePortal>
            <div hamurAutocompletePositioner>
              <div hamurAutocompletePopup>
                <div hamurAutocompleteList data-testid="list">
                  <ng-template hamurAutocompleteCollection let-item>
                    <div hamurAutocompleteItem [value]="item" [attr.data-testid]="'item-' + item">
                      {{ item }}
                    </div>
                  </ng-template>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      items = FRUITS
      onValueChange = (event: { value: string }) => onValueChange(event.value)
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input')
    await user.type(input, 'ch')
    await waitFor(() => expect(screen.getByTestId('item-cherry')).toBeVisible())
    expect(screen.queryByTestId('item-apple')).toBe(null)
    expect(onValueChange).toHaveBeenLastCalledWith('ch')
    await user.click(screen.getByTestId('item-cherry'))
    await waitFor(() => expect(input).toHaveValue('cherry'))
  })
  // Upstream's Autocomplete.Value renders its text without an element.
  it('renders the value on an ng-container as text, with no element around it', async () => {
    @Component({
      imports: [Autocomplete],
      template: `
        <ng-container hamurAutocompleteRoot [items]="items" [value]="value()">
          <input hamurAutocompleteInput />
          <p data-testid="value">Text: <ng-container hamurAutocompleteValue></ng-container></p>
        </ng-container>
      `,
    })
    class Host {
      items = FRUITS
      value = signal('ch')
    }
    const { component } = await render(Host)
    const paragraph = screen.getByTestId('value')
    expect(paragraph.textContent).toBe('Text: ch')
    expect(paragraph.children).toHaveLength(0)
    component.value.set('')
    await flush()
    expect(paragraph.textContent).toBe('Text: ')
    component.value.set('apple')
    await flush()
    expect(paragraph.textContent).toBe('Text: apple')
  })
})
