import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Composite } from '../src/composite'
import type { CompositeRootHighlightedIndexChangeEvent } from '../src/composite'
import { render, screen, waitFor } from './helpers'

const press = () =>
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
  )

describe('Composite smoke', () => {
  it('moves from the index the previous key set, with keys pressed back to back on a controlled Root', async () => {
    const onChange = vi.fn()
    @Component({
      selector: 'composite-controlled-host',
      imports: [Composite],
      template: `
        <div
          hamurCompositeRoot
          [highlightedIndex]="index()"
          (highlightedIndexChange)="onChange($event)"
        >
          <div hamurCompositeItem data-testid="item-0">A</div>
          <div hamurCompositeItem data-testid="item-1">B</div>
          <div hamurCompositeItem data-testid="item-2">C</div>
          <div hamurCompositeItem data-testid="item-3">D</div>
          <div hamurCompositeItem data-testid="item-4">E</div>
        </div>
      `,
    })
    class Host {
      index = signal(0)
      onChange = (event: CompositeRootHighlightedIndexChangeEvent) => {
        onChange(event.index)
        this.index.set(event.index)
      }
    }
    await render(Host)
    screen.getByTestId('item-0').focus()
    press()
    press()
    press()
    press()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([1, 2, 3, 4])
    await waitFor(() => expect(screen.getByTestId('item-4')).toHaveFocus())
    expect(screen.getByTestId('item-4')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('item-0')).toHaveAttribute('tabindex', '-1')
  })
})
