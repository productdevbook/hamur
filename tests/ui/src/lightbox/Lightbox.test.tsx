import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { setReducedMotion, stubReducedMotion } from '../neutral/media'
import { realWait } from '../neutral/timing'
import { setPageHidden } from '../neutral/visibility'
import { Gallery, ITEMS, byId, drag, key, loaded, reasons } from './fixtures'

/**
 * Lightbox: the viewer a Trigger opens at its index, the item controls and keys, the status, the
 * zoom, the gestures, the Thumbnails, focus on close and the server render. The decision of
 * `docs/design/log/lightbox-research.md`.
 */
describe('Lightbox', () => {
  const { render, renderToString } = createRenderer()

  describe('opening', () => {
    it('opens at the index of the pressed Trigger, as a modal dialog named by the label', async () => {
      const onOpenChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onOpenChange, onValueChange }} />)
      expect(screen.queryByRole('dialog')).toBe(null)
      await user.click(byId('trigger-2'))
      const dialog = screen.getByRole('dialog')
      expect(dialog).toBe(byId('popup'))
      expect(dialog).toHaveAttribute('aria-modal', 'true')
      expect(dialog).toHaveAttribute('aria-label', 'Image viewer')
      expect(reasons(onOpenChange)).toEqual(['trigger-press'])
      expect(onValueChange.mock.calls[0][0]).toBe(2)
      expect(byId('value')).toHaveTextContent('3 of 4')
      expect(byId('trigger-2')).toHaveAttribute('data-current')
      expect(byId('trigger-2')).toHaveAttribute('aria-haspopup', 'dialog')
    })

    it('ignores composing arrows on the popup', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-1'))
      await fireEvent.keyDown(byId('popup'), { key: 'ArrowRight', isComposing: true })
      expect(byId('value')).toHaveTextContent('2 of 4')
    })

    it('opens again at the index of another Trigger after closing', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-1'))
      await key(byId('popup'), 'ArrowRight')
      expect(byId('value')).toHaveTextContent('3 of 4')
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
      await user.click(byId('trigger-3'))
      await waitFor(() => {
        expect(byId('value')).toHaveTextContent('4 of 4')
      })
    })

    it('refreshes the description when the current item is replaced in place', async () => {
      const rootProps = { defaultOpen: true, value: 1 }
      const { setProps } = await render(<Gallery rootProps={rootProps} />)
      const popup = byId('popup')
      const description = () => document.getElementById(popup.getAttribute('aria-describedby')!)
      expect(description()).toHaveTextContent('Image 2 of 4: A hill')

      const items = ITEMS.map((item, index) => (index === 1 ? { ...item, alt: 'A valley' } : item))
      await setProps({ rootProps: { ...rootProps, items } })
      expect(byId('image-1')).toHaveAttribute('alt', 'A valley')
      expect(description()).toHaveTextContent('Image 2 of 4: A valley')
    })

    it('describes the Popup by the position of the item shown', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-1'))
      const id = byId('popup').getAttribute('aria-describedby')!
      await waitFor(() => {
        expect(document.getElementById(id)).toHaveTextContent('Image 2 of 4: A hill')
      })
    })

    it('makes every Slide but the current one inert and names the Slides by position', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-1'))
      expect(byId('slide-0')).toHaveAttribute('inert')
      expect(byId('slide-1')).not.toHaveAttribute('inert')
      expect(byId('slide-1')).toHaveAttribute('role', 'group')
      expect(byId('slide-1')).toHaveAttribute('aria-roledescription', 'slide')
      expect(byId('slide-1')).toHaveAttribute('aria-label', '2 of 4')
      expect(byId('image-1')).toHaveAttribute('alt', 'A hill')
      expect(byId('image-1')).toHaveAttribute('src', ITEMS[1].src)
      expect(byId('image-1').getAttribute('aria-describedby')).toBe(byId('caption-1').id)
    })
  })

  describe('changing the item', () => {
    it.each(['radio', 'range'])('leaves the arrows to a %s inside a slide', async (type) => {
      await render(<Gallery rootProps={{ defaultOpen: true }} />)
      const input = document.createElement('input')
      input.type = type
      byId('slide-0').append(input)
      await key(input, 'ArrowRight')
      expect(byId('value')).toHaveTextContent('1 of 4')
    })

    it('moves with the arrows, Home and End, and stops at the ends without loop', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onValueChange }} />)
      await user.click(byId('trigger-0'))
      expect(byId('previous')).toHaveAttribute('aria-disabled', 'true')
      await key(byId('popup'), 'ArrowRight')
      expect(byId('value')).toHaveTextContent('2 of 4')
      await key(byId('popup'), 'End')
      expect(byId('value')).toHaveTextContent('4 of 4')
      expect(byId('next')).toHaveAttribute('aria-disabled', 'true')
      await key(byId('popup'), 'ArrowRight')
      expect(byId('value')).toHaveTextContent('4 of 4')
      await key(byId('popup'), 'Home')
      expect(byId('value')).toHaveTextContent('1 of 4')
      expect(reasons(onValueChange).slice(1)).toEqual(['keyboard', 'keyboard', 'keyboard'])
    })

    it('reports completion after moving to the next slide while open', async () => {
      const onValueChangeComplete = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onValueChangeComplete }} />)
      await user.click(byId('trigger-0'))
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalledWith(0))
      onValueChangeComplete.mockClear()
      await user.click(byId('next'))
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalledWith(1))
      expect(onValueChangeComplete).toHaveBeenCalledTimes(1)
    })

    it('goes round with loop, from Previous and Next', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ loop: true, onValueChange }} />)
      await user.click(byId('trigger-0'))
      await user.click(byId('previous'))
      expect(byId('value')).toHaveTextContent('4 of 4')
      await user.click(byId('next'))
      expect(byId('value')).toHaveTextContent('1 of 4')
      expect(reasons(onValueChange).slice(1)).toEqual(['previous-press', 'next-press'])
    })

    it('announces the item shown in the status region', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-0'))
      await user.click(byId('next'))
      const status = byId('popup').querySelector('[role="status"]')!
      await waitFor(() => {
        expect(status).toHaveTextContent('Image 2 of 4: A hill')
      })
    })

    it('follows a controlled value', async () => {
      function Controlled() {
        const [value, setValue] = React.useState(1)
        return (
          <React.Fragment>
            <Gallery rootProps={{ value, onValueChange: setValue, defaultOpen: true }} />
            <button type="button" data-testid="set" onClick={() => setValue(3)}>
              Set
            </button>
          </React.Fragment>
        )
      }
      const { user } = await render(<Controlled />)
      expect(byId('value')).toHaveTextContent('2 of 4')
      await key(byId('popup'), 'ArrowRight')
      expect(byId('value')).toHaveTextContent('3 of 4')
      await act(async () => {
        byId('set').click()
      })
      expect(byId('value')).toHaveTextContent('4 of 4')
      expect(user).toBeDefined()
    })

    it('reveals the next slide on the left during a rightward RTL swipe', async () => {
      await render(<Gallery rootProps={{ defaultOpen: true, defaultValue: 1 }} />)
      byId('popup').style.direction = 'rtl'
      let transform = ''
      byId('viewport').addEventListener(
        'pointerup',
        () => {
          transform = byId('slide-2').style.transform
        },
        { capture: true, once: true },
      )
      await drag(120, 0)
      expect(byId('value')).toHaveTextContent('3 of 4')
      expect(transform).toContain('-100%')
    })

    it('changes the item with a swipe and closes with a swipe down', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onOpenChange }} />)
      await user.click(byId('trigger-1'))
      await drag(-120, 0)
      expect(byId('value')).toHaveTextContent('3 of 4')
      await drag(0, 240)
      expect(reasons(onOpenChange)).toEqual(['trigger-press', 'swipe'])
    })
  })

  describe('slideshow', () => {
    const played = (spy: { mock: { calls: unknown[][] } }) =>
      reasons(spy).filter((reason) => reason === 'autoplay').length

    it('requests a controlled stop only once per opening under reduced motion', async () => {
      stubReducedMotion(true)
      onTestFinished(() => vi.unstubAllGlobals())
      const onPlayingChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ playing: true, onPlayingChange }} />)

      await user.click(byId('trigger-0'))
      expect(reasons(onPlayingChange)).toEqual(['reduced-motion'])
    })

    it('stops a running slideshow when reduced motion turns on', async () => {
      stubReducedMotion(false)
      onTestFinished(() => vi.unstubAllGlobals())
      const onPlayingChange = vi.fn()
      const rootProps = { defaultOpen: true, defaultPlaying: true, onPlayingChange }
      await render(<Gallery rootProps={rootProps} />)

      await setReducedMotion(true)
      expect(reasons(onPlayingChange)).toEqual(['reduced-motion'])
      expect(byId('popup')).not.toHaveAttribute('data-playing')
    })

    it('holds a slideshow opened on a hidden page until the page is shown', async () => {
      await setPageHidden(true)
      onTestFinished(() => setPageHidden(null))
      const onValueChange = vi.fn()
      const rootProps = {
        defaultOpen: true,
        defaultPlaying: true,
        autoplayInterval: 40,
        onValueChange,
      }
      await render(<Gallery rootProps={rootProps} />)
      await realWait(120)
      expect(played(onValueChange)).toBe(0)

      await setPageHidden(false)
      await waitFor(() => expect(played(onValueChange)).toBeGreaterThan(0))
    })

    it('goes on after onValueChange cancels a change', async () => {
      const onValueChange = vi.fn((_value: number, details: any) => {
        if (played(onValueChange) === 1) details.cancel()
      })
      const rootProps = { defaultPlaying: true, autoplayInterval: 40, loop: true, onValueChange }
      const { user } = await render(<Gallery rootProps={rootProps} />)
      await user.click(byId('trigger-1'))
      await waitFor(() => {
        expect(played(onValueChange)).toBeGreaterThan(2)
      })
    })

    it('asks again for an item a controlled value did not take', async () => {
      const onValueChange = vi.fn()
      const asked = () =>
        onValueChange.mock.calls
          .filter(([, details]) => details.reason === 'autoplay')
          .map(([value]) => value)
      function Held() {
        const [value, setValue] = React.useState(0)
        const rootProps = {
          value,
          defaultPlaying: true,
          autoplayInterval: 40,
          loop: true,
          onValueChange: (next: number, details: any) => {
            onValueChange(next, details)
            if (asked().length > 1) setValue(next)
          },
        }
        return <Gallery rootProps={rootProps} />
      }
      const { user } = await render(<Held />)
      await user.click(byId('trigger-0'))
      await waitFor(() => {
        expect(asked().slice(0, 3)).toEqual([1, 1, 2])
      })
    })

    it('plays when it is open from the start', async () => {
      const onValueChange = vi.fn()
      const rootProps = { defaultPlaying: true, autoplayInterval: 40, loop: true, onValueChange }
      await render(<Gallery rootProps={{ ...rootProps, defaultOpen: true }} />)
      await waitFor(() => {
        expect(played(onValueChange)).toBeGreaterThan(2)
      })
    })

    it('announces the item Next shows when it is open from the start', async () => {
      const { user } = await render(<Gallery rootProps={{ defaultOpen: true }} />)
      await user.click(byId('next'))
      expect(byId('value')).toHaveTextContent('2 of 4')
      await waitFor(() => {
        expect(byId('popup').querySelector('[role="status"]')).toHaveTextContent(
          'Image 2 of 4: A hill',
        )
      })
    })
  })

  describe('zoom', () => {
    it('announces the zoom chosen by the app after a zoom step', async () => {
      const appliedZoom = 2
      function Controlled() {
        const [zoom, setZoom] = React.useState(1)
        const rootProps = { defaultOpen: true, zoom, onZoomChange: () => setZoom(appliedZoom) }
        return <Gallery rootProps={rootProps} />
      }
      const { user } = await render(<Controlled />)
      await loaded(0)
      await user.click(byId('zoom-in'))
      expect(byId('image-0').style.getPropertyValue('--lightbox-zoom')).toBe('2')
      await waitFor(() => {
        expect(byId('popup').querySelector('[role="status"]')).toHaveTextContent('200%')
      })
    })

    it('updates the image transform when the controlled zoom changes', async () => {
      let setZoom!: (zoom: number) => void
      function Controlled() {
        const [zoom, update] = React.useState(1)
        setZoom = update
        return <Gallery rootProps={{ defaultOpen: true, zoom }} />
      }
      await render(<Controlled />)
      await act(async () => setZoom(2))
      expect(byId('image-0').style.getPropertyValue('--lightbox-zoom')).toBe('2')
    })

    // A browser decodes the fixture's images on its own, so only jsdom holds an image loading.
    it.skipIf(!isJSDOM)('keeps the zoom buttons disabled until the image has loaded', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-0'))
      expect(byId('zoom-in')).toHaveAttribute('aria-disabled', 'true')
      await loaded(0)
      expect(byId('zoom-in')).toHaveAttribute('aria-disabled', 'false')
      expect(byId('zoom-out')).toHaveAttribute('aria-disabled', 'true')
    })

    it('zooms with the buttons and the keys and resets when the item changes', async () => {
      const onZoomChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onZoomChange }} />)
      await user.click(byId('trigger-0'))
      await loaded(0)
      await user.click(byId('zoom-in'))
      expect(onZoomChange.mock.calls[0][0]).toBe(1.5)
      expect(byId('popup')).toHaveAttribute('data-zoomed')
      await key(byId('popup'), '+')
      expect(onZoomChange.mock.calls[1][0]).toBe(2)
      await key(byId('popup'), 'ArrowRight')
      expect(byId('value')).toHaveTextContent('1 of 4')
      await key(byId('popup'), '0')
      expect(byId('popup')).not.toHaveAttribute('data-zoomed')
      await user.click(byId('zoom-in'))
      await user.click(byId('next'))
      await waitFor(() => {
        expect(byId('popup')).not.toHaveAttribute('data-zoomed')
      })
    })
  })

  describe('thumbnails', () => {
    it('marks the current Thumbnail and shows the item of a pressed one', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onValueChange }} />)
      await user.click(byId('trigger-0'))
      expect(screen.getByRole('toolbar', { name: 'Thumbnails' })).toBe(byId('thumbnails'))
      expect(byId('thumbnail-0')).toHaveAttribute('aria-current', 'true')
      expect(byId('thumbnail-0')).toHaveAttribute('tabindex', '0')
      expect(byId('thumbnail-1')).toHaveAttribute('tabindex', '-1')
      await user.click(byId('thumbnail-2'))
      expect(byId('value')).toHaveTextContent('3 of 4')
      expect(byId('thumbnail-2')).toHaveAttribute('aria-current', 'true')
      expect(byId('thumbnail-0')).not.toHaveAttribute('aria-current')
      expect(reasons(onValueChange).at(-1)).toBe('item-press')
    })

    it('moves focus along the Thumbnails with the arrows without changing the item', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-0'))
      await act(async () => {
        byId('thumbnail-0').focus()
      })
      await fireEvent.keyDown(byId('thumbnail-0'), { key: 'ArrowRight', isComposing: true })
      expect(document.activeElement).toBe(byId('thumbnail-0'))
      await key(byId('thumbnail-0'), 'ArrowRight')
      expect(document.activeElement).toBe(byId('thumbnail-1'))
      expect(byId('value')).toHaveTextContent('1 of 4')
    })
  })

  describe('closing', () => {
    it('closes on Escape and moves focus to the Trigger of the item shown', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-0'))
      await key(byId('popup'), 'ArrowRight')
      await key(byId('popup'), 'ArrowRight')
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
      await waitFor(() => {
        expect(document.activeElement).toBe(byId('trigger-2'))
      })
    })

    it('closes on Escape after Next reaches the last item', async () => {
      const { user } = await render(<Gallery />)
      await user.click(byId('trigger-2'))
      await user.click(byId('next'))
      expect(byId('value')).toHaveTextContent('4 of 4')
      expect(byId('next')).toHaveAttribute('data-disabled')
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null)
      })
    })

    it('closes from the Close button, named by the label', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Gallery rootProps={{ onOpenChange }} />)
      await user.click(byId('trigger-0'))
      expect(byId('close')).toHaveAttribute('aria-label', 'Close')
      await user.click(byId('close'))
      expect(reasons(onOpenChange)).toEqual(['trigger-press', 'close-press'])
    })
  })

  describe('server render', () => {
    it('writes no reference to an element the server does not render', async () => {
      const html = await renderToString(<Gallery rootProps={{ defaultOpen: true }} />)
      const container = document.createElement('div')
      container.innerHTML = html
      for (const element of container.querySelectorAll(
        '[aria-describedby],[aria-labelledby],[aria-controls]',
      )) {
        for (const name of ['aria-describedby', 'aria-labelledby', 'aria-controls']) {
          const ids = element.getAttribute(name)?.split(/\s+/).filter(Boolean) ?? []
          for (const id of ids) expect(container.querySelector(`[id="${id}"]`)).not.toBe(null)
        }
      }
    })
  })
})
