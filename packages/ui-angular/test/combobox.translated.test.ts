/**
 * Upstream Combobox tests the neutral run cannot execute (listed in `neutral/divergences.ts`), by
 * hand, with the same assertions.
 */
import { Component } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { Combobox } from '../src/combobox'
import { Field } from '../src/field'
import { flush, render, screen, waitFor } from './helpers'

/** React Testing Library's `fireEvent.blur` also fires the bubbling `focusout` that React listens to. */
function blur(element: Element, init?: FocusEventInit) {
  domFireEvent.focusOut(element, init)
  domFireEvent.blur(element, init)
}

describe('Combobox, upstream tests translated by hand', () => {
  describe('<Combobox.Root /> Field', () => {
    // The events are fired without yielding, as upstream's are: the focus manager ignores a
    // focus-out that follows another one in the same task, and the first one's microtask is what
    // consumes that mark.
    it('validates when the popup is blurred', async () => {
      const validate = vi.fn(() => 'error')
      @Component({
        imports: [Field, Combobox],
        template: `
          <div hamurFieldRoot validationMode="onBlur" [validate]="validate">
            <ng-container hamurComboboxRoot>
              <button hamurComboboxTrigger data-testid="trigger"></button>
              <ng-template hamurComboboxPortal>
                <div hamurComboboxPositioner>
                  <div hamurComboboxPopup>
                    <div hamurComboboxList>
                      <div hamurComboboxItem value="1">Option 1</div>
                    </div>
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
          <button data-testid="outside">Outside</button>
        `,
      })
      class Host {
        validate = validate
      }
      await render(Host)

      const trigger = screen.getByTestId('trigger')
      const outside = screen.getByTestId('outside')

      domFireEvent.focus(trigger)
      domFireEvent.focusIn(trigger)
      domFireEvent.click(trigger)
      await flush()

      const popup = screen.getByRole('dialog')

      blur(trigger, { relatedTarget: popup })
      domFireEvent.focus(popup)

      blur(popup, { relatedTarget: outside })
      domFireEvent.focus(outside)

      await waitFor(() => {
        expect(validate.mock.calls.length).toBe(1)
      })
      // The store commits the close before the Field's state updates land.
      await waitFor(() => {
        expect(trigger).toHaveAttribute('data-touched', '')
      })
      expect(trigger).not.toHaveAttribute('data-focused')
      expect(trigger).toHaveAttribute('aria-invalid', 'true')
    })
  })
})
