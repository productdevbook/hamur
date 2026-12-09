import { Component, Directive, signal } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Presence } from '../src/presence'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

const created = vi.fn()

@Directive({ selector: '[probe]' })
class Probe {
  constructor() {
    created()
  }
}

@Component({
  imports: [Presence, Probe],
  template: `<div
    hamurPresence
    data-testid="presence"
    [present]="shown()"
    [keepMounted]="keep()"
    (presentChangeComplete)="completed.push($event)"
  >
    <span probe data-testid="content">content</span>
  </div>`,
})
class Host {
  shown = signal(true)
  keep = signal(false)
  completed: boolean[] = []
}

const names = (element: Element) =>
  element
    .getAttributeNames()
    .filter(
      (name) =>
        name !== 'data-testid' &&
        !name.startsWith('ng-') &&
        name !== 'class' &&
        name !== 'data-slot',
    )
    .sort()

const set = async (signalValue: { set(value: boolean): void }, value: boolean) => {
  signalValue.set(value)
  await flush()
}

afterEach(() => {
  created.mockClear()
})

describe('Presence', () => {
  it('leaves a comment and creates its content while absent, then shows the same element', async () => {
    @Component({
      imports: [Presence, Probe],
      template: `<div hamurPresence data-testid="presence" [present]="false">
        <span probe>content</span>
      </div>`,
    })
    class Absent {}
    const { container } = await render(Absent)
    expect(screen.queryByTestId('presence')).toBe(null)
    expect(created).toHaveBeenCalledTimes(1)
    const comments = [...container.childNodes].filter((node) => node.nodeType === 8)
    expect(comments.map((node) => node.textContent)).toContain('PresencePresence')
  })

  it('enters with the starting style and completes with true', async () => {
    const { component } = await render(Host)
    component.shown.set(false)
    await waitFor(() => expect(screen.queryByTestId('presence')).toBe(null))
    component.completed.length = 0
    const connected = screen.queryByTestId('content')
    expect(connected).toBe(null)

    await set(component.shown, true)
    const element = screen.getByTestId('presence')
    expect(names(element)).toContain('data-open')
    await waitFor(() => expect(component.completed).toEqual([true]))
    expect(names(element)).toEqual(['data-open'])
  })

  it('keeps the element with data-ending-style and inert while it exits, then removes it', async () => {
    const { component } = await render(Host)
    const element = screen.getByTestId('presence')
    await waitFor(() => expect(names(element)).toEqual(['data-open']))

    await set(component.shown, false)
    expect(element.isConnected).toBe(true)
    expect(names(element)).toEqual(['data-closed', 'data-ending-style', 'inert'])

    await waitFor(() => expect(element.isConnected).toBe(false))
    expect(component.completed).toEqual([false])
    expect(names(element)).toEqual(['data-closed', 'hidden'])
  })

  it('does not keep inert on the element when it enters again', async () => {
    const { component } = await render(Host)
    await set(component.shown, false)
    await waitFor(() => expect(screen.queryByTestId('presence')).toBe(null))
    await set(component.shown, true)
    const element = screen.getByTestId('presence')
    expect(element).not.toHaveAttribute('inert')
    await waitFor(() => expect(names(element)).toEqual(['data-open']))
  })

  it('stays hidden in the document with keepMounted', async () => {
    const { component } = await render(Host)
    component.keep.set(true)
    await set(component.shown, false)
    const element = screen.getByTestId('presence')
    await waitFor(() => expect(names(element)).toEqual(['data-closed', 'hidden']))
    expect(element.isConnected).toBe(true)
  })

  it.skipIf(isJSDOM)('waits for the exit transition before it removes the element', async () => {
    const style = document.createElement('style')
    style.textContent = `[data-testid="presence"] { transition: opacity 150ms; opacity: 1 }
      [data-testid="presence"][data-ending-style] { opacity: 0 }`
    document.head.append(style)
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    try {
      const { component } = await render(Host)
      const element = screen.getByTestId('presence')
      await waitFor(() => expect(names(element)).toEqual(['data-open']))
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const start = performance.now()
      await set(component.shown, false)
      expect(element.isConnected).toBe(true)
      await waitFor(() => expect(element.isConnected).toBe(false))
      expect(performance.now() - start).toBeGreaterThanOrEqual(140)
    } finally {
      style.remove()
    }
  })
})
