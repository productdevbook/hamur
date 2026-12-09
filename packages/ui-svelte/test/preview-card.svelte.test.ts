import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import PreviewCardDetachedFixture from './fixtures/PreviewCardDetachedFixture.svelte'
import PreviewCardFixture from './fixtures/PreviewCardFixture.svelte'
import PreviewCardViewportFixture from './fixtures/PreviewCardViewportFixture.svelte'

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

const mouse = (element: Element, type: string) =>
  element.dispatchEvent(
    new MouseEvent(type, { bubbles: true, composed: true, clientX: 5, clientY: 5 }),
  )
const pointer = (element: Element, type: string) =>
  element.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      pointerType: 'mouse',
      clientX: 5,
      clientY: 5,
    }),
  )
const hover = (element: Element) => {
  pointer(element, 'pointerenter')
  mouse(element, 'mouseenter')
  pointer(element, 'pointermove')
  mouse(element, 'mousemove')
}
const unhover = (element: Element) => {
  pointer(element, 'pointerleave')
  mouse(element, 'mouseleave')
}

describe('Svelte PreviewCard', () => {
  it('opens on hover, marks the trigger and the popup, and closes on leave', async () => {
    const onOpenChange = vi.fn()
    await render(PreviewCardFixture, { rootProps: { onOpenChange } })
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)

    hover(trigger)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-hover')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')

    unhover(trigger)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
  })

  it('does not mark the arrow instant when the card opens from focus', async () => {
    await render(PreviewCardViewportFixture)
    byId('trigger')!.focus()
    await until(() => byId('popup') != null)
    // The popup carries the focus instant type, so the card did open from focus.
    expect(byId('popup')!.getAttribute('data-instant')).toBe('focus')
    expect(byId('arrow')!.hasAttribute('data-instant')).toBe(false)
  })

  it('renders the current container of the viewport with data-current', async () => {
    await render(PreviewCardViewportFixture)
    byId('trigger')!.focus()
    await until(() => byId('popup') != null)
    const current = byId('viewport')!.querySelector('[data-current]')!
    expect(current.textContent).toContain('Preview')
    expect(current.getAttribute('data-current')).toBe('')
  })

  it('closes with Escape and reports the reason', async () => {
    const onOpenChange = vi.fn()
    await render(PreviewCardFixture, { rootProps: { defaultOpen: true, onOpenChange } })
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
  })

  it('does not open when the pointer leaves in the same task as it entered', async () => {
    const onOpenChange = vi.fn()
    await render(PreviewCardFixture, { rootProps: { onOpenChange }, delay: 30, closeDelay: 0 })
    const trigger = byId('trigger')!

    // Back-to-back input with no await between: the open delay is cancelled by the leave.
    hover(trigger)
    unhover(trigger)
    await new Promise((resolve) => setTimeout(resolve, 80))
    await settle()
    expect(onOpenChange).not.toHaveBeenCalledWith(true, expect.anything())
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
  })

  it('ends open when it re-enters in the same task as it left', async () => {
    await render(PreviewCardFixture, { rootProps: { defaultOpen: true }, closeDelay: 30 })
    await until(() => byId('popup') != null)
    const trigger = byId('trigger')!

    unhover(trigger)
    hover(trigger)
    await new Promise((resolve) => setTimeout(resolve, 80))
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('opens with a handle from a detached trigger and follows the payload', async () => {
    const onOpenChange = vi.fn()
    await render(PreviewCardDetachedFixture, { onOpenChange })
    expect(byId('popup')).toBe(null)

    hover(byId('trigger-a')!)
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('Alpha')
    expect(byId('trigger-a')!.hasAttribute('data-popup-open')).toBe(true)

    byId('open-b')!.click()
    await until(() => byId('popup')?.textContent === 'Beta')
    expect(byId('popup')!.textContent).toBe('Beta')
    expect(byId('trigger-b')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('trigger-a')!.hasAttribute('data-popup-open')).toBe(false)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })
})
