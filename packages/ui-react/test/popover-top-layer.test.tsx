import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Popover } from '../src/popover'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLElement | undefined

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  vi.restoreAllMocks()
})

const byTestId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const settle = () => act(async () => new Promise((resolve) => requestAnimationFrame(resolve)))

// Decision 91: one `showPopover()` per open, though StrictMode binds the parts twice.
describe.skipIf(typeof HTMLElement.prototype.showPopover !== 'function')(
  'Popover in place in the top layer',
  () => {
    it.each([
      { name: 'StrictMode', mode: 'visible' as const },
      { name: 'StrictMode and <Activity>', mode: 'activity' as const },
    ])('shows the Positioner once per open under $name', async ({ mode }) => {
      const show = vi.spyOn(HTMLElement.prototype, 'showPopover')
      const hide = vi.spyOn(HTMLElement.prototype, 'hidePopover')
      const popover = (
        <Popover.Root>
          <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Root>
      )
      container = document.createElement('div')
      document.body.append(container)
      root = createRoot(container)
      await act(async () =>
        root!.render(
          <React.StrictMode>
            {mode === 'activity' ? (
              <React.Activity mode="visible">{popover}</React.Activity>
            ) : (
              popover
            )}
          </React.StrictMode>,
        ),
      )

      await act(async () => byTestId('trigger').click())
      await settle()
      expect(byTestId('positioner').matches(':popover-open')).toBe(true)
      expect(show).toHaveBeenCalledTimes(1)

      await act(async () => byTestId('trigger').click())
      await settle()
      expect(byTestId('positioner').matches(':popover-open')).toBe(false)
      expect(hide).toHaveBeenCalledTimes(1)

      await act(async () => byTestId('trigger').click())
      await settle()
      expect(show).toHaveBeenCalledTimes(2)
    })
  },
)
