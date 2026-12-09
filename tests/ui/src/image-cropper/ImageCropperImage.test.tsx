import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { waitFor } from '@mui/internal-test-utils'
import {
  BROKEN_SRC,
  Cropper,
  IMAGE,
  PORTRAIT,
  failImage,
  image,
  imageBlob,
  imageSrc,
  measure,
  queryArea,
  root,
  setupLayout,
  spyObjectUrls,
  status,
  wait,
} from './fixtures'

/**
 * ImageCropper.Image: the markup and the inline styles written before and after the image is
 * ready, the loading status (`onLoadingStatusChange`, `data-loading`, `data-error`, no Area on an
 * error), a Blob `src` with its object URL created after mount and revoked on change and unmount,
 * the flip data attributes, and the warning for a missing `alt`. Decisions 39, 52, 57 and the
 * "Props per part", "State and data attributes" and "Development warnings" sections of
 * `docs/design/log/image-cropper.md` (Neutral test suite groups 1, 2 and 16).
 */
describe('<ImageCropper.Image />', () => {
  setupLayout()
  const { render } = createRenderer()

  describe('markup', () => {
    it('renders an img with draggable false and the app’s alt', async () => {
      await render(<Cropper />)
      expect(image().tagName).toBe('IMG')
      expect(image()).toHaveAttribute('draggable', 'false')
      expect(image()).toHaveAttribute('alt', 'A photo')
      expect(image()).toHaveAttribute('src', imageSrc())
      expect(image()).not.toHaveAttribute('aria-hidden')
      expect(image()).not.toHaveAttribute('decoding')
    })

    it('writes crossorigin before src and passes referrerPolicy through', async () => {
      await render(
        <Cropper imageProps={{ crossOrigin: 'anonymous', referrerPolicy: 'no-referrer' }} />,
      )
      const names = image().getAttributeNames()
      expect(image()).toHaveAttribute('crossorigin', 'anonymous')
      expect(names.indexOf('crossorigin')).toBeLessThan(names.indexOf('src'))
      expect(image()).toHaveAttribute('referrerpolicy', 'no-referrer')
    })

    it('writes the position, the orientation and the resets inline, with no transform before ready', async () => {
      await render(<Cropper />)
      const style = image().style
      expect(style.position).toBe('absolute')
      expect(style.left).toBe('0px')
      expect(style.top).toBe('0px')
      expect(style.maxWidth).toBe('none')
      expect(style.getPropertyValue('image-orientation')).toBe('from-image')
      expect(style.getPropertyValue('user-select')).toBe('none')
      expect(style.transform).toBe('')
    })

    it('writes the size and the transform once ready', async () => {
      await render(<Cropper />)
      await measure()
      const style = image().style
      expect(style.transform).not.toBe('')
      expect(style.transformOrigin.replace(/px/g, '')).toBe('0 0')
      expect(Number.parseFloat(style.width)).toBeGreaterThan(0)
      expect(Number.parseFloat(style.height)).toBeGreaterThan(0)
    })

    it.each([
      { name: 'none', flip: 'none', horizontal: false, vertical: false },
      { name: 'horizontal', flip: 'horizontal', horizontal: true, vertical: false },
      { name: 'vertical', flip: 'vertical', horizontal: false, vertical: true },
      { name: 'both', flip: 'both', horizontal: true, vertical: true },
    ])('writes the flip data attributes for flip $name', async ({ flip, horizontal, vertical }) => {
      await render(<Cropper rootProps={{ defaultFlip: flip }} />)
      await measure()
      expect(image().hasAttribute('data-flip-horizontal')).toBe(horizontal)
      expect(image().hasAttribute('data-flip-vertical')).toBe(vertical)
    })
  })

  describe('loading status', () => {
    it('reports loading, then loaded, with data-loading until then', async () => {
      const onLoadingStatusChange = vi.fn()
      await render(<Cropper imageProps={{ onLoadingStatusChange }} />)
      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('loading')
      })
      expect(onLoadingStatusChange).not.toHaveBeenCalledWith('loaded')
      expect(image()).toHaveAttribute('data-loading')
      expect(root()).toHaveAttribute('data-loading')
      await measure()
      expect(onLoadingStatusChange.mock.calls.map((call) => call[0])).toEqual(['loading', 'loaded'])
      expect(image()).not.toHaveAttribute('data-loading')
      expect(root()).not.toHaveAttribute('data-loading')
    })

    it('reports error, sets data-error, renders no Area and says so in the Status', async () => {
      const onLoadingStatusChange = vi.fn()
      await render(<Cropper imageProps={{ src: BROKEN_SRC, onLoadingStatusChange }} />)
      expect(root()).not.toHaveAttribute('data-error')
      await failImage()
      expect(onLoadingStatusChange.mock.calls.at(-1)![0]).toBe('error')
      expect(image()).toHaveAttribute('data-error')
      expect(root()).toHaveAttribute('data-error')
      expect(root()).not.toHaveAttribute('data-loading')
      await wait(50)
      expect(queryArea()).toBe(null)
      await waitFor(() => {
        expect(status().textContent?.replace(/\u2060/g, '')).toBe('The image could not be loaded')
      })
    })

    it('loads again after a src change', async () => {
      const onLoadingStatusChange = vi.fn()
      const { setProps } = await render(<Cropper imageProps={{ onLoadingStatusChange }} />)
      await measure()
      onLoadingStatusChange.mockClear()
      await setProps({ imageProps: { onLoadingStatusChange, src: imageSrc(PORTRAIT, 1) } })
      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('loading')
      })
      expect(image()).toHaveAttribute('data-loading')
      await measure({ image: PORTRAIT })
      await waitFor(() => {
        expect(onLoadingStatusChange.mock.calls.at(-1)![0]).toBe('loaded')
      })
      expect(image()).not.toHaveAttribute('data-loading')
    })
  })

  describe('a Blob src', () => {
    it('keeps one object URL live, the src, and revokes it on a src change and on unmount', async () => {
      // React's StrictMode runs the mount effects twice, which creates and revokes one more URL:
      // the test counts the URLs still live (created and not revoked), not the calls.
      const urls = spyObjectUrls()
      const live = () => {
        const revoked = urls.revoke.mock.calls.map((call) => call[0])
        return urls.create.mock.results
          .map((result) => result.value as string)
          .filter((url) => !revoked.includes(url))
      }
      const first = await imageBlob(IMAGE)
      const second = await imageBlob(PORTRAIT, 1)
      const { setProps, unmount } = await render(<Cropper imageProps={{ src: first }} />)
      await waitFor(() => {
        expect(image()).toHaveAttribute('src')
      })
      expect(urls.create.mock.calls.every((call) => call[0] === first)).toBe(true)
      const firstUrl = image().getAttribute('src')!
      expect(live()).toEqual([firstUrl])
      await measure()

      await setProps({ imageProps: { src: second } })
      await waitFor(() => {
        expect(urls.create).toHaveBeenLastCalledWith(second)
      })
      await waitFor(() => {
        expect(image().getAttribute('src')).not.toBe(firstUrl)
      })
      const secondUrl = image().getAttribute('src')!
      expect(urls.revoke).toHaveBeenCalledWith(firstUrl)
      expect(live()).toEqual([secondUrl])

      unmount()
      expect(urls.revoke).toHaveBeenLastCalledWith(secondUrl)
      expect(live()).toEqual([])
    })

    it('does not create an object URL for a string src', async () => {
      const urls = spyObjectUrls()
      const { unmount } = await render(<Cropper />)
      await measure()
      unmount()
      expect(urls.create).not.toHaveBeenCalled()
      expect(urls.revoke).not.toHaveBeenCalled()
    })

    it('crops a Blob image once it loads', async () => {
      spyObjectUrls()
      const onValueChange = vi.fn()
      await render(
        <Cropper rootProps={{ onValueChange }} imageProps={{ src: await imageBlob() }} />,
      )
      await measure()
      expect(onValueChange.mock.calls[0][0]).toEqual({ x: 120, y: 80, width: 960, height: 640 })
    })
  })

  describe('development warnings', () => {
    it('warns for an Image without an alt attribute', async () => {
      await expect(async () => {
        await render(<Cropper imageProps={{ alt: undefined }} />)
        await wait(20)
      }).toWarnDev('alt')
    })

    it('accepts an empty alt', async () => {
      await expect(async () => {
        await render(<Cropper imageProps={{ alt: '' }} />)
        await wait(20)
      }).not.toWarnDev()
      expect(image()).toHaveAttribute('alt', '')
    })
  })
})
