import { beforeEach, describe, expect, it, vi } from 'vitest'
import { h, markRaw } from 'vue'
import { Tooltip } from '../../src/tooltip'
import { act, isJSDOM, render, screen, waitFor } from './helpers'

// Handles that travel through reactive test props must not be proxied by Vue.
const createRawHandle = <Payload = unknown>() => markRaw(Tooltip.createHandle<Payload>())

const text = (value: string) => () => value

async function resetBrowserPointer() {
  if (!isJSDOM) {
    const { userEvent: browserUserEvent } = await import('vitest/browser')
    await browserUserEvent.unhover(document.body)
  }
}

// Slimmed (BN-356) to the title only this translation covers: the neutral run skips it
// (`packages/ui-vue/test/neutral/divergences.ts`); the rest of upstream's file runs there.
describe('<Tooltip.Root />', () => {
  // Tests here leave the real pointer resting on a trigger, which the next render would put a
  // fresh trigger under, opening the tooltip before the test interacts.
  beforeEach(resetBrowserPointer)

  beforeEach(async () => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true

    await act(async () => {
      document.body.click()
    })

    // Wait for all tooltips to unmount (`expect` is not allowed outside test blocks)
    await waitFor(() => {
      const tooltips = document.querySelectorAll('[data-open]')
      if (tooltips.length > 0) {
        throw new Error(`${tooltips.length} tooltips still mounted`)
      }
    })
  })

  describe.skipIf(isJSDOM)('handle-backed root ownership', () => {
    // The upstream test renders outside `act` to keep the browser's native ordering of a queued
    // "lost trigger" microtask and the trigger's store migration; Vue mounts without `act`.
    it('keeps a default-open root open while a detached trigger migrates after the initial commit', async () => {
      const handle = createRawHandle()
      const onOpenChange = vi.fn()

      await render(() => [
        h(
          Tooltip.Root,
          { handle, defaultOpen: true, defaultTriggerId: 'trigger', onOpenChange },
          () =>
            h(Tooltip.Portal, null, () =>
              h(Tooltip.Positioner, null, () =>
                h(Tooltip.Popup, { 'data-testid': 'default-open-content' }, text('Content')),
              ),
            ),
        ),
        h(Tooltip.Trigger, { handle, id: 'trigger' }, text('Trigger')),
      ])

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Trigger' })).toHaveAttribute('data-popup-open')
      })

      expect(handle.isOpen).toBe(true)
      expect(
        document.querySelector('[data-testid="default-open-content"]')?.hasAttribute('data-open') ??
          false,
      ).toBe(true)
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })
})
