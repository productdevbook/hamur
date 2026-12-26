import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { Dialog } from '@base-ui/react/dialog'
import { reasons, settle, tick, useWarningClock } from '../neutral/timing'
import {
  DIRECTIONS,
  SECOND,
  View,
  byId,
  content,
  drag,
  key,
  offset,
  picture,
  pointer,
  press,
  resizeViewport,
  root,
  status,
  tap,
  touchAction,
  useLayout,
  viewport,
  wheel,
  zoom,
} from './fixtures'

/**
 * The behavior tests of ZoomableView. Upstream has no zoomable view, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 */

const ZOOMED = { rootProps: { defaultZoom: 2 } }

const disabled = (id: string) => byId(id).getAttribute('aria-disabled') === 'true'

describe('<ZoomableView />', () => {
  const { render, renderToString } = createRenderer()
  useLayout()

  describe('markup', () => {
    it('names the Viewport, describes it and tells its keys', async () => {
      await render(<View />)

      const box = screen.getByRole('group', { name: 'Picture' })
      expect(box).toBe(viewport())
      expect(box).toHaveAttribute('tabindex', '0')
      expect(box).toHaveAttribute('aria-roledescription', 'zoomable view')
      expect(box).toHaveAttribute('aria-keyshortcuts', '+ - 0')
      expect(box).toHaveAccessibleDescription(
        'Press plus and minus to zoom, zero to fit, and the arrow keys to pan while zoomed.',
      )
    })

    it('takes the labels of the app', async () => {
      await render(
        <View
          rootProps={{
            labels: {
              viewport: 'Floor plan',
              zoomIn: 'Closer',
              panLeft: 'West',
              value: 'x{percent}',
            },
          }}
        />,
      )

      expect(viewport()).toHaveAttribute('aria-label', 'Floor plan')
      expect(byId('zoom-in')).toHaveAttribute('aria-label', 'Closer')
      expect(byId('zoom-out')).toHaveAttribute('aria-label', 'Zoom out')
      expect(byId('pan-left')).toHaveAttribute('aria-label', 'West')
      expect(byId('value')).toHaveTextContent('x100')
    })

    it('leaves the name to aria-labelledby', async () => {
      await render(
        <div>
          <h2 id="plan-title">Floor plan</h2>
          <View viewportProps={{ 'aria-labelledby': 'plan-title' }} />
        </div>,
      )

      expect(screen.getByRole('group', { name: 'Floor plan' })).toBe(viewport())
      expect(viewport()).not.toHaveAttribute('aria-label')
    })

    it('renders named buttons that control the Viewport, never disabled natively', async () => {
      await render(<View />)

      const names = {
        'zoom-in': 'Zoom in',
        'zoom-out': 'Zoom out',
        reset: 'Reset zoom',
        'pan-up': 'Pan up',
        'pan-down': 'Pan down',
        'pan-left': 'Pan left',
        'pan-right': 'Pan right',
      }
      for (const [id, name] of Object.entries(names)) {
        const button = byId(id)
        expect(button.tagName).toBe('BUTTON')
        expect(button).toHaveAttribute('type', 'button')
        expect(button).toHaveAttribute('aria-label', name)
        expect(button).toHaveAttribute('aria-controls', viewport().id)
        expect(button).not.toHaveAttribute('disabled')
      }
      expect(viewport().id).not.toBe('')
    })

    it('writes the zoom, the pan and the state', async () => {
      await render(<View />)

      expect(zoom()).toBe(1)
      expect(offset()).toEqual({ x: 0, y: 0 })
      expect(byId('value')).toHaveTextContent('100%')
      expect(root()).not.toHaveAttribute('data-zoomed')

      await press('zoom-in')

      expect(zoom()).toBe(1.5)
      expect(byId('value')).toHaveTextContent('150%')
      expect(root()).toHaveAttribute('data-zoomed')
      expect(viewport()).toHaveAttribute('data-zoomed')
    })
  })

  describe('buttons', () => {
    it('zooms in and out by the step and reports the reason', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ onZoomChange }} />)

      await press('zoom-in')
      await press('zoom-in')
      await press('zoom-out')

      expect(zoom()).toBe(1.5)
      expect(onZoomChange.mock.calls.map((call) => call[0])).toEqual([1.5, 2, 1.5])
      expect(reasons(onZoomChange)).toEqual(['trigger-press', 'trigger-press', 'trigger-press'])
    })

    it('fits again with Reset', async () => {
      await render(<View {...ZOOMED} />)
      await press('pan-left')

      await press('reset')

      expect(zoom()).toBe(1)
      expect(offset()).toEqual({ x: 0, y: 0 })
      expect(root()).not.toHaveAttribute('data-zoomed')
    })

    it('centres with Reset a content that is at its smallest zoom', async () => {
      await render(<View rootProps={{ minZoom: 2 }} />)
      expect(disabled('reset')).toBe(true)

      await press('pan-left')
      expect(offset()).toEqual({ x: 75, y: 0 })
      expect(disabled('reset')).toBe(false)
      await press('reset')

      expect(zoom()).toBe(2)
      expect(offset()).toEqual({ x: 0, y: 0 })
      expect(disabled('reset')).toBe(true)
    })

    it('marks a button with nothing to do and ignores its press', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ maxZoom: 1.5, onZoomChange }} />)

      expect(disabled('zoom-out')).toBe(true)
      expect(disabled('reset')).toBe(true)
      expect(disabled('zoom-in')).toBe(false)
      for (const direction of DIRECTIONS) expect(disabled(`pan-${direction}`)).toBe(true)

      await press('zoom-out')
      await press('reset')
      expect(onZoomChange).not.toHaveBeenCalled()

      await press('zoom-in')

      expect(disabled('zoom-in')).toBe(true)
      expect(byId('zoom-in')).toHaveAttribute('data-disabled')
      expect(disabled('zoom-out')).toBe(false)
      expect(disabled('reset')).toBe(false)
      await press('zoom-in')
      expect(onZoomChange).toHaveBeenCalledTimes(1)
    })

    it('ignores a button with the disabled prop', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ onZoomChange }} buttonProps={{ disabled: true }} />)

      await press('zoom-in')

      expect(disabled('zoom-in')).toBe(true)
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('pans by a quarter of the Viewport and stops at each edge', async () => {
      const onPanChange = vi.fn()
      await render(<View rootProps={{ defaultZoom: 2, onPanChange }} />)

      await press('pan-left')
      expect(offset()).toEqual({ x: 75, y: 0 })
      await press('pan-up')
      expect(offset()).toEqual({ x: 75, y: 50 })
      expect(onPanChange.mock.calls[0][0]).toEqual({ x: 75, y: 0 })
      expect(reasons(onPanChange)).toEqual(['trigger-press', 'trigger-press'])

      for (const id of ['pan-left', 'pan-up', 'pan-left', 'pan-up']) await press(id)
      expect(offset()).toEqual({ x: 150, y: 100 })
      expect(disabled('pan-left')).toBe(true)
      expect(disabled('pan-up')).toBe(true)
      expect(disabled('pan-right')).toBe(false)
      expect(disabled('pan-down')).toBe(false)

      for (let count = 0; count < 5; count += 1) {
        await press('pan-right')
        await press('pan-down')
      }
      expect(offset()).toEqual({ x: -150, y: -100 })
      expect(disabled('pan-right')).toBe(true)
      expect(disabled('pan-down')).toBe(true)
      expect(disabled('pan-left')).toBe(false)
      expect(disabled('pan-up')).toBe(false)
    })
  })

  describe('keys', () => {
    it('zooms with plus and minus and fits with zero', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ onZoomChange }} />)

      expect(composingKey(viewport(), '+')).toBe(true)
      expect(await key(viewport(), '+')).toBe(false)
      await key(viewport(), '=')
      expect(zoom()).toBe(2)
      await key(viewport(), '-')
      expect(zoom()).toBe(1.5)
      await key(viewport(), '0')
      expect(zoom()).toBe(1)
      expect(reasons(onZoomChange)).toEqual(['keyboard', 'keyboard', 'keyboard', 'keyboard'])
    })

    it('leaves the arrows, Home, End and Escape to the page when fitted', async () => {
      await render(<View />)

      for (const name of [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
        'Escape',
      ]) {
        expect(await key(viewport(), name), name).toBe(true)
      }
    })

    it('pans a zoomed content with the arrows, Home and End', async () => {
      await render(<View {...ZOOMED} />)

      expect(await key(viewport(), 'ArrowLeft')).toBe(false)
      expect(offset()).toEqual({ x: 30, y: 0 })
      await key(viewport(), 'ArrowUp')
      expect(offset()).toEqual({ x: 30, y: 20 })
      await key(viewport(), 'ArrowRight')
      await key(viewport(), 'ArrowDown')
      expect(offset()).toEqual({ x: 0, y: 0 })
      await key(viewport(), 'Home')
      expect(offset()).toEqual({ x: 150, y: 0 })
      await key(viewport(), 'End')
      expect(offset()).toEqual({ x: -150, y: 0 })
    })

    it('leaves a key with a modifier to the browser', async () => {
      await render(<View />)

      for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
        expect(await key(viewport(), '+', { [modifier]: true }), modifier).toBe(true)
      }
      expect(zoom()).toBe(1)
    })

    it('ignores the keys of a field inside the Content', async () => {
      await render(
        <View>
          <input data-testid="field" aria-label="Note" />
        </View>,
      )

      expect(await key(byId('field'), '+')).toBe(true)
      expect(zoom()).toBe(1)

      await key(viewport(), '+')
      expect(zoom()).toBe(1.5)
    })

    it('fits on the first Escape in a Dialog and closes on the second', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup aria-label="Plan">
              <View {...ZOOMED} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await act(async () => {
        viewport().focus()
      })

      await user.keyboard('[Escape]')
      expect(zoom()).toBe(1)
      expect(onOpenChange).not.toHaveBeenCalled()

      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
    })
  })

  describe('a Dialog around a zoom the app keeps', () => {
    it('closes on the second Escape', async () => {
      const onZoomChange = vi.fn()
      const { user } = await render(
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup aria-label="Plan">
              <View rootProps={{ zoom: 2, onZoomChange }} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await act(async () => {
        viewport().focus()
      })

      await user.keyboard('[Escape]')
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).not.toBe(null)

      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
    })
  })

  describe('announcements', () => {
    it('says the zoom once after a button, a key and a double click', async () => {
      const { user } = await render(<View />)
      expect(status()).toBe('')

      await press('zoom-in')
      expect(status()).toBe('150%')
      await key(viewport(), '+')
      expect(status()).toBe('200%')
      await user.dblClick(viewport())
      expect(status()).toBe('100%')
    })

    it('says nothing for the wheel, a pinch or a pan', async () => {
      await render(<View />)

      await wheel(-100, { ctrlKey: true })
      await pointer('down', 100, 100)
      await pointer('down', 200, 100, SECOND)
      await pointer('move', 250, 100, SECOND)
      await pointer('up', 250, 100, SECOND)
      await pointer('up', 100, 100)
      await press('pan-left')

      expect(zoom()).toBeGreaterThan(1.5)
      expect(offset().x).not.toBe(0)
      expect(status()).toBe('')
    })

    it('is silent with an empty zoomStatus', async () => {
      await render(<View rootProps={{ labels: { zoomStatus: '' } }} />)

      await press('zoom-in')

      expect(status()).toBe('')
      expect(byId('value')).toHaveTextContent('150%')
    })
  })

  describe('drag', () => {
    it('pans a zoomed content inside its edges', async () => {
      const onPanChange = vi.fn()
      await render(<View rootProps={{ defaultZoom: 2, onPanChange }} />)

      await drag(-40, -30)
      expect(offset()).toEqual({ x: -40, y: -30 })
      expect(reasons(onPanChange).at(-1)).toBe('drag')

      await drag(1000, 1000)
      expect(offset()).toEqual({ x: 150, y: 100 })
      await drag(-1000, -1000)
      expect(offset()).toEqual({ x: -150, y: -100 })
    })

    it('is marked while it moves', async () => {
      await render(<View {...ZOOMED} />)

      await pointer('down', 150, 100)
      await pointer('move', 110, 100)
      expect(root()).toHaveAttribute('data-panning')
      expect(viewport()).toHaveAttribute('data-panning')

      await pointer('up', 110, 100)
      expect(root()).not.toHaveAttribute('data-panning')
    })

    it('takes no drag when fitted', async () => {
      await render(<View />)

      await pointer('down', 150, 100)
      await pointer('move', 60, 40)

      expect(root()).not.toHaveAttribute('data-panning')
      expect(offset()).toEqual({ x: 0, y: 0 })
    })

    it('waits for 8 pixels before it pans', async () => {
      await render(<View {...ZOOMED} />)

      await pointer('down', 150, 100)
      await pointer('move', 145, 100)

      expect(offset()).toEqual({ x: 0, y: 0 })
      expect(root()).not.toHaveAttribute('data-panning')
    })
  })

  describe('pinch', () => {
    it('zooms about the point between the fingers', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ onZoomChange }} />)

      await pointer('down', 200, 100)
      await pointer('down', 250, 100, SECOND)
      expect(root()).toHaveAttribute('data-pinching')
      await pointer('move', 175, 100)
      await pointer('move', 275, 100, SECOND)

      expect(zoom()).toBe(2)
      expect(offset()).toEqual({ x: -75, y: 0 })
      expect(reasons(onZoomChange).at(-1)).toBe('pinch')

      await pointer('up', 275, 100, SECOND)
      expect(root()).not.toHaveAttribute('data-pinching')
    })

    it('takes over a pan when a second finger lands', async () => {
      await render(<View {...ZOOMED} />)

      await pointer('down', 150, 100)
      await pointer('move', 110, 100)
      expect(root()).toHaveAttribute('data-panning')

      await pointer('down', 210, 100, SECOND)
      expect(root()).toHaveAttribute('data-pinching')
      expect(root()).not.toHaveAttribute('data-panning')
      await pointer('move', 310, 100, SECOND)

      expect(zoom()).toBe(4)
    })

    it('ends where it is on pointercancel', async () => {
      await render(<View />)
      await pointer('down', 100, 100)
      await pointer('down', 200, 100, SECOND)
      await pointer('move', 250, 100, SECOND)
      const reached = zoom()

      await pointer('cancel', 250, 100, SECOND)

      expect(root()).not.toHaveAttribute('data-pinching')
      await pointer('move', 290, 100, SECOND)
      await pointer('move', 20, 100)
      expect(zoom()).toBe(reached)
      expect(reached).toBeGreaterThan(1)
    })

    it('takes no pinch without pinchZoom', async () => {
      await render(<View rootProps={{ pinchZoom: false }} />)

      await pointer('down', 100, 100)
      await pointer('down', 200, 100, SECOND)
      await pointer('move', 250, 100, SECOND)

      expect(zoom()).toBe(1)
      expect(root()).not.toHaveAttribute('data-pinching')
    })
  })

  describe('double tap and double click', () => {
    it('zooms about the point and back', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ onZoomChange }} />)

      await tap(225, 100)
      await tap(225, 100)
      expect(zoom()).toBe(2)
      expect(offset()).toEqual({ x: -75, y: 0 })
      expect(reasons(onZoomChange)).toEqual(['pointer'])

      await tap(225, 100)
      await tap(225, 100)
      expect(zoom()).toBe(1)
    })

    it('zooms with a double click of a mouse', async () => {
      const { user } = await render(<View />)

      await user.dblClick(viewport())

      expect(zoom()).toBe(2)
    })

    it('does nothing without doubleTapZoom', async () => {
      const { user } = await render(<View rootProps={{ doubleTapZoom: false }} />)

      await tap(225, 100)
      await tap(225, 100)
      await user.dblClick(viewport())

      expect(zoom()).toBe(1)
    })
  })

  describe('wheel', () => {
    useWarningClock()

    it('zooms with Ctrl or Cmd and keeps the wheel from the browser at a limit too', async () => {
      const onZoomChange = vi.fn()
      await render(<View rootProps={{ maxZoom: 1.5, onZoomChange }} />)

      expect(await wheel(-100, { ctrlKey: true })).toBe(false)
      expect(zoom()).toBe(1.5)
      expect(reasons(onZoomChange)).toEqual(['wheel'])
      expect(await wheel(-100, { metaKey: true })).toBe(false)
      expect(await wheel(-100, { ctrlKey: true })).toBe(false)
      expect(onZoomChange).toHaveBeenCalledTimes(1)
    })

    it('leaves a plain wheel to the page when fitted', async () => {
      await render(<View />)

      expect(await wheel(-100)).toBe(true)
      expect(zoom()).toBe(1)
    })

    it('pans a zoomed content and leaves the next turn at its edge to the page', async () => {
      await render(<View {...ZOOMED} />)

      expect(await wheel(40)).toBe(false)
      expect(offset()).toEqual({ x: 0, y: -40 })
      expect(await wheel(400)).toBe(false)
      expect(offset()).toEqual({ x: 0, y: -100 })
      expect(await wheel(40)).toBe(false)

      await tick(300)

      expect(await wheel(40)).toBe(true)
      expect(offset()).toEqual({ x: 0, y: -100 })
    })

    it('zooms with a plain wheel with wheelZoom "always"', async () => {
      await render(<View rootProps={{ wheelZoom: 'always' }} />)

      expect(await wheel(-100)).toBe(false)
      expect(zoom()).toBe(1.5)
    })

    it('leaves the Ctrl wheel to the browser with wheelZoom "never"', async () => {
      await render(<View rootProps={{ wheelZoom: 'never' }} />)

      expect(await wheel(-100, { ctrlKey: true })).toBe(true)
      expect(zoom()).toBe(1)
    })
  })

  describe('touch-action', () => {
    it('leaves one finger to the page when fitted and takes it while zoomed', async () => {
      await render(<View />)
      expect(touchAction()).toBe('pan-x pan-y')

      await press('zoom-in')
      expect(touchAction()).toBe('none')

      await press('reset')
      expect(touchAction()).toBe('pan-x pan-y')
    })

    it('keeps the pinch of the browser without pinchZoom', async () => {
      await render(<View rootProps={{ pinchZoom: false }} />)
      expect(touchAction()).toBe('manipulation')

      await press('zoom-in')
      expect(touchAction()).toBe('pinch-zoom')
    })
  })

  describe('prop: zoom', () => {
    it('follows the app and announces a step once it is applied', async () => {
      const onZoomChange = vi.fn()
      const { setProps } = await render(<View rootProps={{ zoom: 1, onZoomChange }} />)

      await press('zoom-in')
      expect(onZoomChange.mock.calls.map((call) => call[0])).toEqual([1.5])
      expect(zoom()).toBe(1)
      expect(status()).toBe('')

      await setProps({ rootProps: { zoom: 1.5, onZoomChange } })
      await settle()

      expect(zoom()).toBe(1.5)
      expect(status()).toBe('150%')
    })

    it('keeps the zoom and the pan of a canceled change', async () => {
      const onZoomChange = vi.fn((_: number, details: { cancel(): void }) => details.cancel())
      await render(<View rootProps={{ onZoomChange }} />)

      await tap(225, 100)
      await tap(225, 100)

      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(zoom()).toBe(1)
      expect(offset()).toEqual({ x: 0, y: 0 })
      expect(status()).toBe('')
    })

    it('keeps a zoom of the app inside the limits', async () => {
      await render(<View rootProps={{ zoom: 9, maxZoom: 3 }} />)

      expect(zoom()).toBe(3)
      expect(byId('value')).toHaveTextContent('300%')
    })
  })

  describe('prop: actionsRef', () => {
    it('zooms, pans and resets with the reason imperative-action', async () => {
      const actionsRef: { current: any } = { current: null }
      const onZoomChange = vi.fn()
      const { unmount } = await render(<View rootProps={{ actionsRef, onZoomChange }} />)
      const run = (call: () => void) =>
        act(async () => {
          call()
        })

      await run(() => actionsRef.current.zoomTo(2, { x: 225, y: 100 }))
      expect(zoom()).toBe(2)
      expect(offset()).toEqual({ x: -75, y: 0 })
      await run(() => actionsRef.current.panBy(10, 5))
      expect(offset()).toEqual({ x: -65, y: 5 })
      await run(() => actionsRef.current.zoomIn())
      expect(zoom()).toBe(2.5)
      await run(() => actionsRef.current.zoomOut())
      expect(zoom()).toBe(2)
      await run(() => actionsRef.current.reset())
      expect(zoom()).toBe(1)
      expect(new Set(reasons(onZoomChange))).toEqual(new Set(['imperative-action']))

      unmount()
      await settle()
      expect(actionsRef.current).toBe(null)
    })
  })

  describe('prop: disabled', () => {
    it('takes no gesture, key or button, and follows a change', async () => {
      const onZoomChange = vi.fn()
      const { setProps } = await render(
        <View rootProps={{ disabled: true, defaultZoom: 2, onZoomChange }} />,
      )

      expect(viewport()).not.toHaveAttribute('tabindex')
      expect(viewport()).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-disabled')
      expect(touchAction()).toBe('')
      expect(disabled('zoom-in')).toBe(true)
      expect(disabled('pan-left')).toBe(true)
      await press('zoom-in')
      await drag(-40, 0)
      expect(await wheel(-100, { ctrlKey: true })).toBe(true)
      expect(onZoomChange).not.toHaveBeenCalled()
      expect(offset()).toEqual({ x: 0, y: 0 })

      await setProps({ rootProps: { disabled: false, defaultZoom: 2, onZoomChange } })
      await settle()

      expect(viewport()).toHaveAttribute('tabindex', '0')
      expect(touchAction()).toBe('none')
      await press('zoom-in')
      expect(zoom()).toBe(2.5)
    })
  })

  describe('content', () => {
    it('fits a new image again', async () => {
      const onZoomChange = vi.fn()
      const rootProps = { defaultZoom: 2, onZoomChange }
      const { setProps } = await render(<View rootProps={rootProps} image={picture('#8ab')} />)
      expect(content().tagName).toBe('IMG')
      await press('pan-left')

      await setProps({ image: picture('#ab8') })

      await waitFor(() => {
        expect(zoom()).toBe(1)
      })
      expect(offset()).toEqual({ x: 0, y: 0 })
      expect(reasons(onZoomChange)).toEqual(['image-change'])
    })

    it('keeps the pan inside the edges when the Viewport grows', async () => {
      const onPanChange = vi.fn()
      await render(<View rootProps={{ defaultZoom: 2, onPanChange }} />)
      await key(viewport(), 'End')
      expect(offset().x).toBe(-150)

      await resizeViewport(400)

      await waitFor(() => {
        expect(offset().x).toBe(-50)
      })
      expect(reasons(onPanChange).at(-1)).toBe('container-resize')
    })
  })

  describe('server rendering', () => {
    it('renders the fitted content with no touch-action', async () => {
      const { container } = await renderToString(<View />)

      const part = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
      expect(part('content').style.getPropertyValue('--zoomable-view-zoom')).toBe('1')
      expect(part('value').textContent).toBe('100%')
      expect(part('viewport').getAttribute('style')).not.toContain('touch-action')
      expect(part('root')).not.toHaveAttribute('data-zoomed')
      expect(part('zoom-out')).toHaveAttribute('aria-disabled', 'true')
    })

    it('hydrates a zoomed view', async () => {
      const { container, hydrate } = await renderToString(<View {...ZOOMED} />)
      const served = container.querySelector<HTMLElement>('[data-testid="root"]')!
      expect(served).toHaveAttribute('data-zoomed')
      expect(served.textContent).toContain('200%')

      await hydrate()
      await settle()

      expect(touchAction()).toBe('none')
      await press('pan-left')
      expect(offset()).toEqual({ x: 75, y: 0 })
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    it('moves the content of a zoomed view with the variables', async () => {
      const sheet = document.createElement('style')
      sheet.textContent = `[data-testid="content"] {
        transform: translate(var(--zoomable-view-pan-x), var(--zoomable-view-pan-y))
          scale(var(--zoomable-view-zoom));
      }`
      document.head.append(sheet)
      try {
        await render(<View {...ZOOMED} />)
        for (let count = 0; count < 4; count += 1) await press('pan-left')

        const box = viewport().getBoundingClientRect()
        expect(content().getBoundingClientRect().left).toBeCloseTo(box.left)
      } finally {
        sheet.remove()
      }
    })
  })
})
