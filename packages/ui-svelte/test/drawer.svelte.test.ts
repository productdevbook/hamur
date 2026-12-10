import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import DrawerFixture from './fixtures/DrawerFixture.svelte'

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

/** The popup measures its size with `offsetHeight`, which jsdom does not lay out. */
function sizePopup(height = 200) {
  Object.defineProperty(byId('popup')!, 'offsetHeight', { configurable: true, value: height })
}

let clock = 1000
function pointer(element: Element, type: string, x: number, y: number) {
  clock += 16
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    button: type === 'pointermove' ? -1 : 0,
    buttons: type === 'pointerup' ? 0 : 1,
    clientX: x,
    clientY: y,
  })
  Object.defineProperty(event, 'timeStamp', { value: clock })
  element.dispatchEvent(event)
}

describe('Svelte Drawer', () => {
  it('opens from the trigger, labels the popup and reports the indent as active', async () => {
    const onOpenChange = vi.fn()
    await render(DrawerFixture, { rootProps: { onOpenChange } })
    expect(byId('popup')).toBe(null)
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
    expect(byId('indent-background')!.hasAttribute('data-inactive')).toBe(true)

    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-labelledby')).toBe(document.querySelector('h2')!.id)
    expect(popup.getAttribute('data-swipe-direction')).toBe('down')
    expect(popup.style.getPropertyValue('--drawer-swipe-strength')).toBe('1')
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    await until(() => byId('indent')!.hasAttribute('data-active'))
    expect(byId('indent')!.hasAttribute('data-active')).toBe(true)
    expect(byId('indent-background')!.hasAttribute('data-active')).toBe(true)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    await until(() => byId('indent')!.hasAttribute('data-inactive'))
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
  })

  it('stops composite navigation keys at the popup', async () => {
    const handleKeyDown = vi.fn()
    await render(DrawerFixture, {
      rootProps: { defaultOpen: true, modal: false },
      onWrapKeyDown: handleKeyDown,
    })
    await until(() => byId('popup') != null)
    expect(byId('wrap')!.contains(byId('popup'))).toBe(true)

    const field = byId('field')!
    field.focus()
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await settle()
    expect(handleKeyDown).not.toHaveBeenCalled()

    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    await settle()
    expect(handleKeyDown).toHaveBeenCalledTimes(1)
  })

  it('dismisses with a pointer swipe whose events arrive in the same task', async () => {
    const onOpenChange = vi.fn()
    await render(DrawerFixture, { rootProps: { defaultOpen: true, onOpenChange } })
    await until(() => byId('popup') != null)
    sizePopup()
    const viewport = byId('viewport')!
    const popup = byId('popup')!
    const originalElementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => popup

    try {
      // No await between the events: the swipe state must not depend on a flush in between.
      pointer(viewport, 'pointerdown', 100, 100)
      pointer(viewport, 'pointermove', 100, 140)
      pointer(viewport, 'pointermove', 100, 200)
      pointer(viewport, 'pointerup', 100, 200)
    } finally {
      document.elementFromPoint = originalElementFromPoint
    }

    await until(() => byId('popup') == null)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('swipe')
    expect(byId('popup')).toBe(null)
  })

  it('keeps the drawer open when a swipe is too short, and marks it while it moves', async () => {
    const onOpenChange = vi.fn()
    await render(DrawerFixture, { rootProps: { defaultOpen: true, onOpenChange } })
    await until(() => byId('popup') != null)
    sizePopup()
    const viewport = byId('viewport')!
    const popup = byId('popup')!
    const originalElementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => popup

    try {
      pointer(viewport, 'pointerdown', 100, 100)
      pointer(viewport, 'pointermove', 100, 130)
      await settle()
      expect(byId('backdrop')!.hasAttribute('data-swiping')).toBe(true)
      expect(popup.hasAttribute('data-swiping')).toBe(true)

      pointer(viewport, 'pointermove', 100, 104)
      pointer(viewport, 'pointerup', 100, 104)
      await settle()
    } finally {
      document.elementFromPoint = originalElementFromPoint
    }

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(byId('popup')).not.toBe(null)
    expect(byId('backdrop')!.hasAttribute('data-swiping')).toBe(false)
  })

  it('clears a text selection inside the popup when a pointer swipe starts', async () => {
    await render(DrawerFixture, { rootProps: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    sizePopup()
    const text = byId('text')!
    const textNode = text.firstChild!
    const selection = window.getSelection()!
    const range = document.createRange()
    range.setStart(textNode, 0)
    range.setEnd(textNode, 5)
    selection.removeAllRanges()
    selection.addRange(range)
    expect(selection.isCollapsed).toBe(false)

    const originalElementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => byId('popup')
    try {
      pointer(byId('viewport')!, 'pointerdown', 100, 100)
      pointer(byId('viewport')!, 'pointermove', 100, 140)
    } finally {
      document.elementFromPoint = originalElementFromPoint
    }

    expect(selection.isCollapsed).toBe(true)
  })

  it('opens from the swipe area and follows the gesture', async () => {
    const onOpenChange = vi.fn()
    await render(DrawerFixture, {
      rootProps: { onOpenChange, swipeDirection: 'down' },
      swipeArea: true,
    })
    const area = byId('swipe-area')!
    expect(area.getAttribute('data-swipe-direction')).toBe('up')
    expect(area.hasAttribute('data-closed')).toBe(true)

    pointer(area, 'pointerdown', 100, 300)
    pointer(area, 'pointermove', 100, 280)
    pointer(area, 'pointermove', 100, 150)
    await until(() => byId('popup') != null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('swipe')
    sizePopup()
    pointer(area, 'pointerup', 100, 150)
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('moves to the default snap point when the drawer closes', async () => {
    const onSnapPointChange = vi.fn()
    await render(DrawerFixture, {
      rootProps: {
        defaultOpen: true,
        snapPoints: [0.5, 1],
        defaultSnapPoint: 1,
        onSnapPointChange,
      },
    })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(true)

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(onSnapPointChange).toHaveBeenCalledTimes(1)
    expect(onSnapPointChange.mock.calls[0][0]).toBe(1)
    expect(onSnapPointChange.mock.calls[0][1].reason).toBe('close-press')
  })
})
