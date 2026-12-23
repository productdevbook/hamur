import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

describe('ContextMenu react', () => {
  it('opens on a long touch press and marks the area while it is pending', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    try {
      await act(async () =>
        root.render(
          <ContextMenu.Root>
            <ContextMenu.Trigger>Area</ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Item>Back</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>,
        ),
      )
      const area = container.firstElementChild!
      expect(area.hasAttribute('data-pressing')).toBe(false)
      const pointer = (type: string) =>
        act(async () => {
          area.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 1,
              pointerType: 'touch',
              isPrimary: true,
              clientX: 10,
              clientY: 10,
            }),
          )
        })

      await pointer('pointerdown')
      expect(area.getAttribute('data-pressing')).toBe('')
      await act(async () => {
        await vi.advanceTimersByTimeAsync(499)
      })
      expect(document.querySelector('[role="menu"]')).toBe(null)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })
      expect(document.querySelector('[role="menu"]')).not.toBe(null)
      expect(area.hasAttribute('data-pressing')).toBe(false)
      await pointer('pointerup')
    } finally {
      act(() => root.unmount())
      container.remove()
      vi.useRealTimers()
    }
  })
})
