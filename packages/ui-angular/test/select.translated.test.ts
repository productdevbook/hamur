/**
 * Upstream Select tests the neutral run cannot execute (listed in `neutral/divergences.ts`), by
 * hand, with the same assertions.
 */
import { Component } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Select } from '../src/select'
import { flush, render, screen, waitFor } from './helpers'

/** React Testing Library's `fireEvent.blur` also fires the bubbling `focusout` that React listens to. */
function blur(element: Element, init?: FocusEventInit) {
  domFireEvent.focusOut(element, init)
  domFireEvent.blur(element, init)
}

describe('Select, upstream tests translated by hand', () => {
  describe('<Select.Root /> Field', () => {
    // The events are fired without yielding, as upstream's are: the focus manager ignores a
    // focus-out that follows another one in the same task, and the first one's microtask is what
    // consumes that mark.
    it('validates when the popup is blurred', async () => {
      const validate = vi.fn(() => 'error')
      @Component({
        imports: [Field, Select],
        template: `
          <div hamurFieldRoot validationMode="onBlur" [validate]="validate">
            <ng-container hamurSelectRoot>
              <button hamurSelectTrigger data-testid="trigger"></button>
              <ng-template hamurSelectPortal>
                <div hamurSelectPositioner>
                  <div hamurSelectPopup>
                    <div hamurSelectItem value="1">Option 1</div>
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

      const listbox = screen.getByRole('listbox')

      blur(trigger, { relatedTarget: listbox })
      domFireEvent.focus(listbox)

      blur(listbox, { relatedTarget: outside })
      domFireEvent.focus(outside)

      await waitFor(() => {
        expect(validate.mock.calls.length).toBe(1)
      })
    })
  })

  describe('<Select.ScrollArrow />', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    function stubScroller(node: HTMLElement, scrollTop: number) {
      Object.defineProperty(node, 'scrollTop', {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = value
        },
      })
      Object.defineProperty(node, 'scrollHeight', { value: 400, configurable: true })
      Object.defineProperty(node, 'clientHeight', { value: 200, configurable: true })
    }

    async function renderPopupScroller(initialScrollTop: number) {
      @Component({
        imports: [Select],
        template: `
          <ng-container hamurSelectRoot [open]="true">
            <button hamurSelectTrigger>Open</button>
            <ng-template hamurSelectPortal>
              <div hamurSelectPositioner [alignItemWithTrigger]="false">
                <div hamurSelectPopup data-testid="popup">
                  <div hamurSelectScrollUpArrow [keepMounted]="true" data-testid="up"></div>
                  <div hamurSelectScrollDownArrow [keepMounted]="true" data-testid="down"></div>
                </div>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {}
      await render(Host)
      stubScroller(screen.getByTestId('popup'), initialScrollTop)
      const downArrow = screen.getByTestId('down')
      const upArrow = screen.getByTestId('up')
      Object.defineProperty(downArrow, 'offsetHeight', { value: 0, configurable: true })
      Object.defineProperty(upArrow, 'offsetHeight', { value: 0, configurable: true })
      return { downArrow, upArrow }
    }

    it.each(['up' as const, 'down' as const])(
      'reflects scrollability on the %s arrow when the popup has no registered items',
      async (direction) => {
        const { downArrow, upArrow } = await renderPopupScroller(100)
        const arrow = direction === 'down' ? downArrow : upArrow

        domFireEvent.mouseMove(arrow, { movementX: 0, movementY: direction === 'down' ? 1 : -1 })
        vi.advanceTimersByTime(40)
        await flush()

        // Mid-scroller with nothing to step through: the arrow still reports that more content
        // lies beyond it rather than silently disappearing.
        expect(arrow).toHaveAttribute('data-visible')
      },
    )
  })
})
