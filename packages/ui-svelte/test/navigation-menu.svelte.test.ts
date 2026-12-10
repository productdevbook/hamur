import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import NavigationMenuFixture from './fixtures/NavigationMenuFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render<Props extends Record<string, any>>(
  component: Component<Props>,
  props: Props = {} as Props,
) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
}

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

const key = (element: Element, name: string) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )

describe('Svelte NavigationMenu', () => {
  it('opens on click, moves the content into the viewport and closes on a second click', async () => {
    const onValueChange = vi.fn()
    await render(NavigationMenuFixture, { rootProps: { onValueChange, delay: 1000 } })
    const trigger = byId('trigger-overview')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(byId('content-overview')).toBe(null)

    trigger.click()
    await until(() => byId('content-overview') != null)

    expect(onValueChange.mock.calls[0][0]).toBe('overview')
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('icon')!.hasAttribute('data-popup-open')).toBe(true)
    // The content is rendered by its item and sits in the viewport.
    expect(byId('viewport')!.contains(byId('content-overview'))).toBe(true)
    expect(byId('popup')!.contains(byId('viewport'))).toBe(true)
    expect(byId('root')!.contains(byId('content-overview'))).toBe(false)
    expect(trigger.getAttribute('aria-controls')).toBe(byId('popup')!.id)

    // A click soon after the menu opened keeps it open only when a hover opened it; a press does not.
    trigger.click()
    await until(() => trigger.getAttribute('aria-expanded') === 'false')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps the item a click switched to open, also for presses in one task', async () => {
    const onValueChange = vi.fn()
    await render(NavigationMenuFixture, { rootProps: { onValueChange, delay: 0 } })
    const first = byId('trigger-overview')!
    const second = byId('trigger-handbook')!

    first.click()
    await until(() => first.getAttribute('aria-expanded') === 'true')

    // Back-to-back input in one task: the item opened by the press re-renders its trigger before
    // the click interaction runs, and the press must not read it as already active.
    second.click()
    first.click()
    await settle()
    await until(() => first.getAttribute('aria-expanded') === 'true')

    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(second.getAttribute('aria-expanded')).toBe('false')
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([
      'overview',
      'handbook',
      'overview',
    ])
  })

  it('opens a vertical menu in RTL mode with the mirrored arrow key', async () => {
    await render(NavigationMenuFixture, { rtl: true, rootProps: { orientation: 'vertical' } })
    const trigger = byId('trigger-overview')!
    trigger.focus()

    key(trigger, 'ArrowRight')
    await settle()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    key(trigger, 'ArrowLeft')
    await until(() => byId('link-quick-start') != null)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    // The positioner shows once it is positioned.
    await until(() => byId('positioner')!.style.opacity !== '0')
    expect(byId('positioner')!.style.opacity).not.toBe('0')
  })

  it('switches items, reports the direction and keeps one item active', async () => {
    await render(NavigationMenuFixture, {})
    const first = byId('trigger-overview')!
    const second = byId('trigger-handbook')!
    // Layout is not computed, so the triggers need positions for the direction.
    first.getBoundingClientRect = () => new DOMRect(0, 0, 80, 20)
    second.getBoundingClientRect = () => new DOMRect(100, 0, 80, 20)

    first.click()
    await until(() => byId('content-overview') != null)
    expect(byId('content-overview')!.hasAttribute('data-activation-direction')).toBe(false)

    second.click()
    await until(() => second.getAttribute('aria-expanded') === 'true')
    expect(first.getAttribute('aria-expanded')).toBe('false')
    await until(() => byId('content-handbook') != null)
    expect(byId('content-handbook')!.getAttribute('data-activation-direction')).toBe('right')
  })

  it('closes with Escape and returns focus to the trigger', async () => {
    const onOpenChangeComplete = vi.fn()
    await render(NavigationMenuFixture, { rootProps: { onOpenChangeComplete } })
    const trigger = byId('trigger-overview')!
    trigger.focus()
    trigger.click()
    await until(() => byId('content-overview') != null)

    key(trigger, 'Escape')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => byId('content-overview') == null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
  })

  it('follows a controlled value and reports the request', async () => {
    const onValueChange = vi.fn()
    await render(NavigationMenuFixture, { rootProps: { value: null, onValueChange } })
    const trigger = byId('trigger-overview')!

    trigger.click()
    await settle()

    // The request is reported; the menu stays closed until the value changes.
    expect(onValueChange.mock.calls[0][0]).toBe('overview')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes through the actions ref', async () => {
    const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
    await render(NavigationMenuFixture, { rootProps: { actionsRef } })
    byId('trigger-overview')!.click()
    await until(() => byId('content-overview') != null)

    actionsRef.current!.close()
    await until(() => byId('content-overview') == null)
    expect(byId('trigger-overview')!.getAttribute('aria-expanded')).toBe('false')
  })
})
