import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { getHotkeyKeys, isValidHotkey, matchesHotkey, registerHotkey } from '../src/hotkeys'
import { flush, render, screen } from './helpers'

const press = (target: Element, init: KeyboardEventInit) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, ...init }))

describe('Hotkeys smoke', () => {
  it('registers from a component after render and stops when it is destroyed', async () => {
    const callback = vi.fn()
    const shown = signal(true)

    @Component({
      selector: 'hotkey-host',
      template: `<span data-testid="host"></span>`,
    })
    class HotkeyHost {
      private release: (() => void) | null = null

      constructor() {
        afterNextRender(() => {
          this.release = registerHotkey('Control+K', callback)
        })
        inject(DestroyRef).onDestroy(() => this.release?.())
      }
    }

    @Component({
      imports: [HotkeyHost],
      template: `
        <button data-testid="button">Button</button>
        @if (shown()) {
          <hotkey-host />
        }
      `,
    })
    class Page {
      readonly shown = shown
    }

    await render(Page)
    const button = screen.getByTestId('button')

    press(button, { key: 'k', code: 'KeyK', ctrlKey: true })
    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback.mock.calls[0][0]).toBeInstanceOf(KeyboardEvent)

    shown.set(false)
    await flush()
    press(button, { key: 'k', code: 'KeyK', ctrlKey: true })
    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('writes aria-keyshortcuts on a control read from the host element', async () => {
    @Component({
      template: `<button data-testid="control">Open</button>`,
    })
    class Page {
      private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
      private release: (() => void) | null = null

      constructor() {
        afterNextRender(() => {
          const control = this.host.querySelector('button') ?? undefined
          this.release = registerHotkey('Control+K', () => {}, { control })
        })
        inject(DestroyRef).onDestroy(() => this.release?.())
      }
    }

    const { unmount } = await render(Page)
    const control = screen.getByTestId('control')
    expect(control.getAttribute('aria-keyshortcuts')).toMatch(/^Control\+k$/i)

    unmount()
    expect(control.hasAttribute('aria-keyshortcuts')).toBe(false)
  })

  it('exports the pure functions with the platform filled in', () => {
    expect(isValidHotkey('Mod+K')).toBe(true)
    expect(isValidHotkey('Mod+')).toBe(false)
    expect(getHotkeyKeys('Mod+K', { apple: false })[0]).toHaveLength(2)
    expect(getHotkeyKeys('Mod+K', { apple: false })[0][0]).toBe('Control')
    expect(getHotkeyKeys('Mod+K', { apple: true })[0][0]).toBe('Meta')
    expect(
      matchesHotkey(
        new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true }),
        'Control+K',
      ),
    ).toBe(true)
  })
})
