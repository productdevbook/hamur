import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act } from '@mui/internal-test-utils'
// The output helpers are dom's named exports; the adapters do not re-export them (decision 43).
import { cropImage, drawCroppedImage } from '../../../../packages/ui-dom/src/image-cropper'
import {
  Cropper,
  INITIAL,
  QUADRANTS_URL,
  type Crop,
  type Size,
  image,
  measure,
  quadrantCanvas,
  setupLayout,
} from './fixtures'

const TAINTED =
  'Base UI: ImageCropper could not export the cropped image because the image is cross-origin and the canvas is not origin-clean.'
const CIRCLE_JPEG =
  'Base UI: cropImage cannot draw a circular crop as image/jpeg without a background.'
const UNDECODABLE = 'Base UI: cropImage could not decode the image.'
const EMPTY_CROP = 'Base UI: cropImage needs a crop at least 1 pixel wide and high.'

type Rgba = [number, number, number, number]

/** The pixels of a canvas, a Blob or an image element, drawn at their own size. */
async function pixelsOf(source: Blob | CanvasImageSource) {
  const bitmap = source instanceof Blob ? await createImageBitmap(source) : null
  const drawable = (bitmap ?? source) as CanvasImageSource & { width: number; height: number }
  const width = bitmap?.width ?? (drawable as HTMLImageElement).naturalWidth ?? drawable.width
  const height = bitmap?.height ?? (drawable as HTMLImageElement).naturalHeight ?? drawable.height
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(drawable, 0, 0)
  bitmap?.close()
  const data = context.getImageData(0, 0, width, height).data
  return {
    width,
    height,
    at(x: number, y: number): Rgba {
      const index = (Math.floor(y) * width + Math.floor(x)) * 4
      return [data[index], data[index + 1], data[index + 2], data[index + 3]]
    },
  }
}

const close = (a: Rgba, b: Rgba, tolerance = 24) =>
  a.every((channel, index) => Math.abs(channel - b[index]) <= tolerance)

/** A JPEG of the quadrant image (120 by 80 stored) with an EXIF Orientation tag. */
async function exifJpeg(orientation: number) {
  const jpeg = await new Promise<Blob>((resolve) => {
    quadrantCanvas({ width: 120, height: 80 }).toBlob((blob) => resolve(blob!), 'image/jpeg', 1)
  })
  const bytes = new Uint8Array(await jpeg.arrayBuffer())
  // APP1: "Exif\0\0", a big-endian TIFF header and one IFD entry, 0x0112 SHORT = orientation.
  const app1 = new Uint8Array([
    0xff,
    0xe1,
    0x00,
    0x22,
    0x45,
    0x78,
    0x69,
    0x66,
    0x00,
    0x00,
    0x4d,
    0x4d,
    0x00,
    0x2a,
    0x00,
    0x00,
    0x00,
    0x08,
    0x00,
    0x01,
    0x01,
    0x12,
    0x00,
    0x03,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    orientation,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
  ])
  return new Blob([bytes.slice(0, 2), app1, bytes.slice(2)], { type: 'image/jpeg' })
}

/** The test server under its other host name, for a cross-origin image. */
async function crossOriginUrl() {
  const url = new URL(QUADRANTS_URL, window.location.href)
  const hosts = url.hostname === 'localhost' ? ['127.0.0.1', '[::1]'] : ['localhost']
  for (const host of hosts) {
    const candidate = new URL(url.href)
    candidate.hostname = host
    try {
      await fetch(candidate.href, { mode: 'no-cors' })
      return candidate.href
    } catch {
      // Not listening on this address.
    }
  }
  throw new Error(`The test server is not reachable under another host name than ${url.host}.`)
}

/** The transformed image's size for a rotation in degrees (decision 30). */
function outputSize(size: Size, rotation: number): Size {
  const radians = (rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(radians))
  const sin = Math.abs(Math.sin(radians))
  return {
    width: size.width * cos + size.height * sin,
    height: size.width * sin + size.height * cos,
  }
}

/** The transformed image drawn the reference way: flip, then rotate clockwise about the centre. */
function referenceCanvas(source: HTMLCanvasElement, rotation: number, flip: string) {
  const output = outputSize({ width: source.width, height: source.height }, rotation)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(output.width)
  canvas.height = Math.ceil(output.height)
  const context = canvas.getContext('2d')!
  context.translate(output.width / 2, output.height / 2)
  context.rotate((rotation * Math.PI) / 180)
  context.scale(
    flip === 'horizontal' || flip === 'both' ? -1 : 1,
    flip === 'vertical' || flip === 'both' ? -1 : 1,
  )
  context.drawImage(source, -source.width / 2, -source.height / 2)
  return { canvas, output }
}

const source = () => quadrantCanvas({ width: 1200, height: 800 })

/**
 * The output helpers and `actionsRef.toBlob` and `toCanvas`: the size of the output and its caps,
 * the circle, the EXIF orientation, the tainted canvas, the decode and abort failures, and the
 * source rectangle under every rotation and flip against a reference rasterisation. Decisions 4,
 * 33, 43, 44, 56 and the "Output helpers" section of `docs/design/log/image-cropper.md` (Chromium
 * group 6).
 */
describe.skipIf(isJSDOM)('ImageCropper output', () => {
  setupLayout()
  const { render } = createRenderer()

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('cropImage', () => {
    it('gives a PNG Blob of the value’s size by default', async () => {
      const blob = await cropImage(source(), { value: INITIAL })
      expect(blob.type).toBe('image/png')
      const pixels = await pixelsOf(blob)
      expect([pixels.width, pixels.height]).toEqual([960, 640])
    })

    it.each([
      { name: 'maxArea', options: { maxArea: 153_600 }, expected: [480, 320] },
      { name: 'maxWidth', options: { maxWidth: 480 }, expected: [480, 320] },
      { name: 'maxHeight', options: { maxHeight: 160 }, expected: [240, 160] },
      {
        name: 'the smallest of the three',
        options: { maxWidth: 480, maxHeight: 100, maxArea: 153_600 },
        expected: [150, 100],
      },
    ])('scales the output down by $name keeping the ratio', async ({ options, expected }) => {
      const pixels = await pixelsOf(await cropImage(source(), { value: INITIAL, ...options }))
      expect([pixels.width, pixels.height]).toEqual(expected)
    })

    it('caps the output at maxArea 16,777,216 px by default', async () => {
      const big = quadrantCanvas({ width: 5000, height: 4000 })
      const pixels = await pixelsOf(
        await cropImage(big, { value: { x: 0, y: 0, width: 5000, height: 4000 } }),
      )
      expect(pixels.width * pixels.height).toBeLessThanOrEqual(16_777_216)
      expect(pixels.width / pixels.height).toBeCloseTo(1.25, 2)
    })

    it('never multiplies the output by devicePixelRatio', async () => {
      vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(3)
      const pixels = await pixelsOf(await cropImage(source(), { value: INITIAL }))
      expect([pixels.width, pixels.height]).toEqual([960, 640])
    })

    it('draws the pixels of the crop', async () => {
      // 600, 400 is the corner of the four quadrants: red, green / blue, yellow around it.
      const pixels = await pixelsOf(
        await cropImage(source(), { value: { x: 500, y: 300, width: 200, height: 200 } }),
      )
      expect(close(pixels.at(50, 50), [255, 0, 0, 255])).toBe(true)
      expect(close(pixels.at(150, 50), [0, 255, 0, 255])).toBe(true)
      expect(close(pixels.at(50, 150), [0, 0, 255, 255])).toBe(true)
      expect(close(pixels.at(150, 150), [255, 255, 0, 255])).toBe(true)
    })

    it('makes the corners of a circle transparent in a PNG', async () => {
      const pixels = await pixelsOf(
        await cropImage(source(), {
          value: { x: 0, y: 0, width: 200, height: 200 },
          shape: 'circle',
        }),
      )
      expect(pixels.at(2, 2)[3]).toBe(0)
      expect(pixels.at(197, 197)[3]).toBe(0)
      expect(pixels.at(100, 100)[3]).toBe(255)
    })

    it('rejects a circle as JPEG without a background', async () => {
      await expect(
        cropImage(source(), { value: INITIAL, shape: 'circle', type: 'image/jpeg' }),
      ).rejects.toThrow(CIRCLE_JPEG)
    })

    it('fills the background first for a circle as JPEG', async () => {
      const blob = await cropImage(source(), {
        value: { x: 0, y: 0, width: 200, height: 200 },
        shape: 'circle',
        type: 'image/jpeg',
        background: '#ffffff',
      })
      expect(blob.type).toBe('image/jpeg')
      const pixels = await pixelsOf(blob)
      expect(close(pixels.at(2, 2), [255, 255, 255, 255])).toBe(true)
    })

    it('rejects a Blob it cannot decode', async () => {
      const blob = new Blob(['not an image'], { type: 'image/png' })
      await expect(cropImage(blob, { value: INITIAL })).rejects.toThrow(UNDECODABLE)
    })

    it.each([
      { name: 'null', value: null },
      { name: 'zero wide', value: { x: 0, y: 0, width: 0, height: 10 } },
      { name: 'under 1 px high', value: { x: 0, y: 0, width: 10, height: 0.5 } },
    ])('rejects a $name value', async ({ value }) => {
      await expect(cropImage(source(), { value: value as Crop })).rejects.toThrow(EMPTY_CROP)
    })

    it('rejects with an AbortError for an aborted signal', async () => {
      const controller = new AbortController()
      controller.abort()
      await expect(
        cropImage(source(), { value: INITIAL, signal: controller.signal }),
      ).rejects.toMatchObject({ name: 'AbortError' })
    })

    it('closes the bitmap it decoded', async () => {
      const closeSpy = vi.spyOn(ImageBitmap.prototype, 'close')
      await cropImage(source(), { value: INITIAL })
      expect(closeSpy).toHaveBeenCalled()
    })

    it('draws on a canvas with drawCroppedImage, setting its size', async () => {
      const canvas = document.createElement('canvas')
      await drawCroppedImage(canvas, source(), {
        value: { x: 500, y: 300, width: 200, height: 100 },
      })
      expect([canvas.width, canvas.height]).toEqual([200, 100])
      const pixels = await pixelsOf(canvas)
      expect(close(pixels.at(50, 50), [255, 0, 0, 255])).toBe(true)
    })

    describe('the source rectangle', () => {
      it.each(
        [0, 90, 180, 270, 30].flatMap((rotation) =>
          ['none', 'horizontal', 'vertical', 'both'].map((flip) => ({
            name: `${rotation} degrees, flip ${flip}`,
            rotation,
            flip,
          })),
        ),
      )('matches the reference rasterisation at $name', async ({ rotation, flip }) => {
        const small = quadrantCanvas({ width: 120, height: 80 })
        const { canvas, output } = referenceCanvas(small, rotation, flip)
        const value = {
          x: Math.round(output.width * 0.3),
          y: Math.round(output.height * 0.3),
          width: Math.round(output.width * 0.4),
          height: Math.round(output.height * 0.4),
        }
        const drawn = await pixelsOf(await cropImage(small, { value, rotation, flip }))
        const reference = await pixelsOf(canvas)
        expect([drawn.width, drawn.height]).toEqual([value.width, value.height])
        let compared = 0
        for (let y = 1; y < value.height - 1; y += 2) {
          for (let x = 1; x < value.width - 1; x += 2) {
            const expected = reference.at(value.x + x, value.y + y)
            const uniform = [-1, 0, 1].every((dy) =>
              [-1, 0, 1].every((dx) =>
                close(reference.at(value.x + x + dx, value.y + y + dy), expected, 2),
              ),
            )
            if (uniform) {
              compared += 1
              expect(close(drawn.at(x, y), expected), `pixel ${x}, ${y}`).toBe(true)
            }
          }
        }
        expect(compared).toBeGreaterThan(100)
      })
    })
  })

  describe('actionsRef', () => {
    it('gives toBlob the current value, rotation, flip and shape', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Cropper rootProps={{ actionsRef }} />)
      await measure()
      const blob = await actionsRef.current.toBlob()
      expect(blob).toBeInstanceOf(Blob)
      expect(blob.type).toBe('image/png')
      const pixels = await pixelsOf(blob)
      expect([pixels.width, pixels.height]).toEqual([960, 640])
    })

    it('passes the options of toBlob through', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Cropper rootProps={{ actionsRef }} />)
      await measure()
      const blob = await actionsRef.current.toBlob({ type: 'image/jpeg', maxWidth: 480 })
      expect(blob.type).toBe('image/jpeg')
      const pixels = await pixelsOf(blob)
      expect([pixels.width, pixels.height]).toEqual([480, 320])
    })

    it('draws the crop on a canvas with toCanvas', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(
        <Cropper
          rootProps={{ actionsRef, defaultValue: { x: 500, y: 300, width: 200, height: 200 } }}
        />,
      )
      await measure()
      const canvas = document.createElement('canvas')
      await actionsRef.current.toCanvas(canvas)
      expect([canvas.width, canvas.height]).toEqual([200, 200])
      const pixels = await pixelsOf(canvas)
      expect(close(pixels.at(50, 50), [255, 0, 0, 255])).toBe(true)
      expect(close(pixels.at(150, 150), [255, 255, 0, 255])).toBe(true)
    })

    it('draws a rotated crop with toBlob', async () => {
      const actionsRef: { current: any } = { current: null }
      // Rotated 90 degrees clockwise, the red top-left quadrant lands at x 400 to 800 and the blue
      // bottom-left one at x 0 to 400, both from y 0 to 600.
      await render(
        <Cropper
          rootProps={{
            actionsRef,
            defaultRotation: 90,
            defaultValue: { x: 300, y: 0, width: 200, height: 200 },
          }}
        />,
      )
      await measure()
      const pixels = await pixelsOf(await actionsRef.current.toBlob())
      expect(close(pixels.at(150, 50), [255, 0, 0, 255])).toBe(true)
      expect(close(pixels.at(50, 50), [0, 0, 255, 255])).toBe(true)
    })

    it('rejects toBlob with the tainted-canvas message for a cross-origin image without crossOrigin', async () => {
      const actionsRef: { current: any } = { current: null }
      const src = await crossOriginUrl()
      await render(<Cropper rootProps={{ actionsRef }} imageProps={{ src }} />)
      await measure()
      expect(image()).not.toHaveAttribute('crossorigin')
      const error = await actionsRef.current.toBlob().then(
        () => null,
        (reason: unknown) => reason as Error & { cause?: { name?: string } },
      )
      expect(error).not.toBe(null)
      expect(error!.message).toContain(TAINTED)
      expect(error!.cause?.name).toBe('SecurityError')
    })

    it('draws a cross-origin image served with CORS when crossOrigin is anonymous', async () => {
      const actionsRef: { current: any } = { current: null }
      const src = await crossOriginUrl()
      await render(
        <Cropper rootProps={{ actionsRef }} imageProps={{ crossOrigin: 'anonymous', src }} />,
      )
      await measure()
      const pixels = await pixelsOf(await actionsRef.current.toBlob())
      expect([pixels.width, pixels.height]).toEqual([48, 32])
    })
  })

  describe('EXIF orientation', () => {
    it.each([1, 2, 3, 4, 5, 6, 7, 8].map((orientation) => ({ orientation })))(
      'agrees between the shown image, the value and the drawn pixels for orientation $orientation',
      async ({ orientation }) => {
        const blob = await exifJpeg(orientation)
        const onValueChange = vi.fn()
        const actionsRef: { current: any } = { current: null }
        await render(
          <Cropper rootProps={{ actionsRef, onValueChange }} imageProps={{ src: blob }} />,
        )
        await measure()
        const shown = await pixelsOf(image())
        const swapped = orientation >= 5
        expect([shown.width, shown.height]).toEqual(swapped ? [80, 120] : [120, 80])
        const { imageSize } = onValueChange.mock.calls[0][1]
        expect(imageSize).toEqual({ width: shown.width, height: shown.height })
        const full = { x: 0, y: 0, width: shown.width, height: shown.height }
        await act(() => actionsRef.current.setValue(full))
        const drawn = await pixelsOf(await actionsRef.current.toBlob())
        expect([drawn.width, drawn.height]).toEqual([shown.width, shown.height])
        const quarterX = shown.width / 4
        const quarterY = shown.height / 4
        ;[
          [quarterX, quarterY],
          [quarterX * 3, quarterY],
          [quarterX, quarterY * 3],
          [quarterX * 3, quarterY * 3],
        ].forEach(([x, y]) => {
          expect(close(drawn.at(x, y), shown.at(x, y), 32), `pixel ${x}, ${y}`).toBe(true)
        })
        const direct = await pixelsOf(await cropImage(blob, { value: full }))
        expect(close(direct.at(quarterX, quarterY), shown.at(quarterX, quarterY), 32)).toBe(true)
      },
    )
  })
})
