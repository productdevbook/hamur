/**
 * Translation of `rebinds owner-document listeners once across empty store cycles` of
 * `ToastViewport.test.tsx`, which portals the viewport into an iframe with
 * `ReactDOM.createPortal` (a `Teleport` here). Assertions are upstream's.
 */
import { describe, expect, it, vi } from 'vitest'
import { Teleport, defineComponent, h } from 'vue'
import { Toast } from '../../src/toast'
import { act, isJSDOM, render, screen, waitFor } from './helpers'

const List = defineComponent({
  setup() {
    const manager = Toast.useToastManager()
    return () =>
      manager.toasts.map((toastItem) =>
        h(Toast.Root, { key: toastItem.id, toast: toastItem, 'data-testid': 'root' }, () => [
          h(Toast.Title, { 'data-testid': 'title' }),
          h(Toast.Description, { 'data-testid': 'description' }),
          h(Toast.Close, { 'aria-label': 'close-press' }),
          h(Toast.Action, { 'data-testid': 'action' }),
        ]),
      )
  },
})

describe('<Toast.Viewport />', () => {
  it.skipIf(!isJSDOM)(
    'rebinds owner-document listeners once across empty store cycles',
    async () => {
      const iframe = document.createElement('iframe')
      document.body.appendChild(iframe)
      const iframeWindow = iframe.contentWindow
      const iframeDocument = iframe.contentDocument
      if (!iframeWindow || !iframeDocument) {
        throw new Error('Expected iframe window and document.')
      }
      const iframeGlobal = iframeWindow as Window & typeof globalThis

      const portalContainer = iframeDocument.createElement('div')
      iframeDocument.body.appendChild(portalContainer)
      const addWindowListener = vi.spyOn(iframeWindow, 'addEventListener')
      const removeWindowListener = vi.spyOn(iframeWindow, 'removeEventListener')
      const addDocumentListener = vi.spyOn(iframeDocument, 'addEventListener')
      const removeDocumentListener = vi.spyOn(iframeDocument, 'removeEventListener')
      const liveWindowListeners = (type: string) =>
        addWindowListener.mock.calls.filter((call) => call[0] === type).length -
        removeWindowListener.mock.calls.filter((call) => call[0] === type).length

      const Controls = defineComponent({
        setup() {
          const manager = Toast.useToastManager()
          return () => [
            h(
              'button',
              { type: 'button', onClick: () => manager.add({ title: 'title' }) },
              'add alternate toast',
            ),
            h(
              'button',
              { type: 'button', onClick: () => manager.close(manager.toasts[0]?.id) },
              'close alternate toast',
            ),
          ]
        },
      })

      try {
        const { user } = await render(() =>
          h(Toast.Provider, { timeout: 0 }, () => [
            h(Teleport, { to: portalContainer }, [
              h(Toast.Viewport, { 'data-testid': 'alternate-viewport' }, () => h(List)),
            ]),
            h(Controls),
          ]),
        )

        const add = screen.getByRole('button', { name: 'add alternate toast' })
        const close = screen.getByRole('button', { name: 'close alternate toast' })

        await user.click(add)
        await waitFor(() =>
          expect(iframeDocument.querySelector('[data-testid="root"]')).not.toBe(null),
        )

        expect(addWindowListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1)
        expect(liveWindowListeners('blur')).toBe(1)
        expect(liveWindowListeners('focus')).toBe(1)
        expect(
          addDocumentListener.mock.calls.filter(([type]) => type === 'pointerdown'),
        ).toHaveLength(1)

        await act(async () => {
          iframeWindow.dispatchEvent(new iframeGlobal.KeyboardEvent('keydown', { key: 'F6' }))
        })
        expect(iframeDocument.activeElement).toBe(
          iframeDocument.querySelector('[data-testid="alternate-viewport"]'),
        )

        await user.click(close)
        await waitFor(() => expect(iframeDocument.querySelector('[data-testid="root"]')).toBe(null))
        expect(removeWindowListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(
          1,
        )
        // Window focus tracking stays attached while the viewport is empty.
        expect(liveWindowListeners('blur')).toBe(1)
        expect(liveWindowListeners('focus')).toBe(1)
        expect(
          removeDocumentListener.mock.calls.filter(([type]) => type === 'pointerdown'),
        ).toHaveLength(1)

        await user.click(add)
        await waitFor(() =>
          expect(iframeDocument.querySelector('[data-testid="root"]')).not.toBe(null),
        )
        expect(addWindowListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(2)
        expect(liveWindowListeners('blur')).toBe(1)
        expect(liveWindowListeners('focus')).toBe(1)
        expect(
          addDocumentListener.mock.calls.filter(([type]) => type === 'pointerdown'),
        ).toHaveLength(2)
      } finally {
        addWindowListener.mockRestore()
        removeWindowListener.mockRestore()
        addDocumentListener.mockRestore()
        removeDocumentListener.mockRestore()
        iframe.remove()
      }
    },
  )
})
