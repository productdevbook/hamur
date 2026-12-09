import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { Dialog } from '../src/dialog'
import { FloatingPanel } from '../src/floating-panel'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLElement | undefined

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
})

const byTestId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const settle = () => act(async () => new Promise((resolve) => requestAnimationFrame(resolve)))

async function render(element: React.ReactElement) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(element))
  await settle()
}

// BN-584: the dialog runtime gets the top layer from Dialog and Drawer; FloatingPanel passes none.
describe.skipIf(typeof HTMLElement.prototype.showPopover !== 'function')(
  'a Popup without its Portal',
  () => {
    it('joins the top layer in a Dialog', async () => {
      await render(
        <Dialog.Root defaultOpen>
          <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
        </Dialog.Root>,
      )
      expect(byTestId('popup').matches(':popover-open')).toBe(true)
    })

    it('stays in place in a FloatingPanel', async () => {
      await render(
        <FloatingPanel.Root defaultOpen>
          <FloatingPanel.Popup data-testid="popup">Content</FloatingPanel.Popup>
        </FloatingPanel.Root>,
      )
      expect(byTestId('popup')).not.toBe(null)
      expect(byTestId('popup').hasAttribute('popover')).toBe(false)
    })
  },
)
