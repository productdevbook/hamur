import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  CORNERS,
  Cropper,
  EDGES,
  INITIAL,
  TOUCH,
  area,
  centreOf,
  cssVar,
  current,
  drag,
  formValue,
  handle,
  image,
  inViewport,
  loadImage,
  measure,
  reasons,
  resize,
  root,
  setupLayout,
  stubPointerCapture,
  values,
  viewport,
  wait,
} from './fixtures'

const SCALE = 1 / 3

/** The rectangle of an element relative to the Viewport's padding box. */
function boxInViewport(element: Element) {
  const box = element.getBoundingClientRect()
  const frame = viewport().getBoundingClientRect()
  return {
    x: box.left - frame.left - viewport().clientLeft,
    y: box.top - frame.top - viewport().clientTop,
    width: box.width,
    height: box.height,
  }
}

const wheel = (init: Record<string, any>) =>
  fireEvent.wheel(viewport(), { deltaY: -100, deltaMode: 0, ...inViewport(100, 100), ...init })

/** The image point under a Viewport x, as a fraction of the shown image's width. */
const imageFractionAt = (x: number) => (x - cssVar('--image-x')) / cssVar('--image-width')

/**
 * ImageCropper.Viewport: its markup and CSS variables, and in a browser the layout (the Area and
 * the Image against the variables and the value, zoomed, rotated, flipped, padded, resized, in a
 * `<dialog>`), click-to-place, pan, the wheel with Ctrl or Cmd and `wheelZoom`, the two-pointer
 * pinch, and `touch-action`. Decisions 5, 22 to 27, 37, 42 and the "Props per part" and "Pointer
 * and touch" sections of `docs/design/log/image-cropper.md` (Chromium groups 1 to 5).
 */
describe('<ImageCropper.Viewport />', () => {
  setupLayout()
  const { render } = createRenderer()

  async function setup(rootProps: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const onZoomChange = vi.fn()
    const result = await render(
      <Cropper rootProps={{ onValueChange, onValueCommitted, onZoomChange, ...rootProps }} />,
    )
    await measure()
    onValueChange.mockClear()
    onValueCommitted.mockClear()
    return { ...result, onValueChange, onValueCommitted, onZoomChange }
  }

  describe('markup', () => {
    it('is a div with position relative and overflow hidden, and no role', async () => {
      await render(<Cropper />)
      expect(viewport().tagName).toBe('DIV')
      expect(viewport().style.position).toBe('relative')
      expect(viewport().style.overflow).toBe('hidden')
      expect(viewport()).not.toHaveAttribute('role')
    })

    it('writes no CSS variables before the image is ready', async () => {
      await render(<Cropper />)
      expect(viewport().style.getPropertyValue('--crop-x')).toBe('')
      expect(viewport().style.getPropertyValue('--image-width')).toBe('')
    })

    it('writes the crop and the image in Viewport px once ready', async () => {
      await render(<Cropper />)
      await measure()
      expect(cssVar('--image-x')).toBeCloseTo(0)
      expect(cssVar('--image-y')).toBeCloseTo((300 - 800 * SCALE) / 2)
      expect(cssVar('--image-width')).toBeCloseTo(400)
      expect(cssVar('--image-height')).toBeCloseTo(800 * SCALE)
      expect(cssVar('--crop-x')).toBeCloseTo(120 * SCALE)
      expect(cssVar('--crop-y')).toBeCloseTo((300 - 800 * SCALE) / 2 + 80 * SCALE)
      expect(cssVar('--crop-width')).toBeCloseTo(960 * SCALE)
      expect(cssVar('--crop-height')).toBeCloseTo(640 * SCALE)
      expect(Number(viewport().style.getPropertyValue('--image-zoom'))).toBe(1)
      expect(Number.parseFloat(viewport().style.getPropertyValue('--image-rotation'))).toBe(0)
    })

    it('writes the zoom and the rotation variables', async () => {
      await render(<Cropper rootProps={{ defaultZoom: 2, defaultRotation: 90 }} />)
      await measure()
      expect(Number(viewport().style.getPropertyValue('--image-zoom'))).toBe(2)
      expect(Number.parseFloat(viewport().style.getPropertyValue('--image-rotation'))).toBe(90)
    })

    it('keeps the image-space value when the Viewport resizes', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Cropper rootProps={{ onValueChange }} />)
      await measure()
      onValueChange.mockClear()
      expect(cssVar('--crop-width')).toBeCloseTo(320)
      await setProps({ rootProps: { onValueChange }, size: { width: 600, height: 300 } })
      await resize()
      await waitFor(() => {
        expect(cssVar('--crop-width')).toBeCloseTo(960 * 0.375)
      })
      expect(current()).toEqual(INITIAL)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reports container-resize when the screen floor forces a different crop', async () => {
      const onValueChange = vi.fn()
      const defaultValue = { x: 0, y: 0, width: 30, height: 30 }
      // 1,200 by 800 shows one image px per CSS px: a 30 px crop is above the 24 px floor.
      const { setProps } = await render(
        <Cropper size={{ width: 1200, height: 800 }} rootProps={{ defaultValue, onValueChange }} />,
      )
      await measure()
      expect(current()).toEqual(defaultValue)
      onValueChange.mockClear()
      // At a third of that the floor is 72 image px.
      await setProps({
        rootProps: { defaultValue, onValueChange },
        size: { width: 400, height: 300 },
      })
      await resize()
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalled()
      })
      expect(reasons(onValueChange)).toEqual(['container-resize'])
      expect(values(onValueChange)[0].width).toBe(72)
      expect(values(onValueChange)[0].height).toBe(72)
    })

    it('fits the content box of a padded Viewport', async () => {
      await render(
        <Cropper viewportProps={{ style: { padding: '20px', boxSizing: 'content-box' } }} />,
      )
      await measure()
      expect(cssVar('--image-x')).toBeCloseTo(20)
      expect(cssVar('--image-width')).toBeCloseTo(400)
      expect(cssVar('--crop-x')).toBeCloseTo(20 + 120 * SCALE)
    })
  })

  describe.skipIf(isJSDOM)('layout in a browser', () => {
    it.each([
      { name: 'zoom 1', rootProps: {} },
      { name: 'zoom 2', rootProps: { defaultZoom: 2 } },
      {
        name: 'zoom 1.5 with a small crop',
        rootProps: { defaultZoom: 1.5, defaultValue: { x: 300, y: 200, width: 300, height: 200 } },
      },
    ])(
      'places the Area at the CSS variables and the value through the view at $name',
      async ({ rootProps }) => {
        await render(<Cropper rootProps={rootProps} />)
        await measure()
        const crop = current()
        const scale = cssVar('--image-width') / 1200
        const box = boxInViewport(area())
        expect(box.x).toBeCloseTo(cssVar('--crop-x'), 0)
        expect(box.y).toBeCloseTo(cssVar('--crop-y'), 0)
        expect(box.width).toBeCloseTo(cssVar('--crop-width'), 0)
        expect(box.height).toBeCloseTo(cssVar('--crop-height'), 0)
        expect(cssVar('--crop-x')).toBeCloseTo(cssVar('--image-x') + crop.x * scale, 0)
        expect(cssVar('--crop-y')).toBeCloseTo(cssVar('--image-y') + crop.y * scale, 0)
        expect(cssVar('--crop-width')).toBeCloseTo(crop.width * scale, 0)
        const shown = boxInViewport(image())
        expect(shown.x).toBeCloseTo(cssVar('--image-x'), 0)
        expect(shown.width).toBeCloseTo(cssVar('--image-width'), 0)
      },
    )

    it.each([
      {
        name: 'rotation 90',
        rootProps: { defaultRotation: 90 },
        expected: { x: 100, y: 0, width: 200, height: 300 },
      },
      {
        name: 'rotation 180',
        rootProps: { defaultRotation: 180 },
        expected: { x: 0, y: 16.67, width: 400, height: 266.67 },
      },
      {
        name: 'flip horizontal',
        rootProps: { defaultFlip: 'horizontal' },
        expected: { x: 0, y: 16.67, width: 400, height: 266.67 },
      },
      {
        name: 'rotation 90 and flip vertical',
        rootProps: { defaultRotation: 90, defaultFlip: 'vertical' },
        expected: { x: 100, y: 0, width: 200, height: 300 },
      },
    ])(
      'contains the transformed Image in the Viewport for $name',
      async ({ rootProps, expected }) => {
        await render(<Cropper rootProps={rootProps} />)
        await measure()
        const shown = boxInViewport(image())
        expect(shown.x).toBeCloseTo(expected.x, 0)
        expect(shown.y).toBeCloseTo(expected.y, 0)
        expect(shown.width).toBeCloseTo(expected.width, 0)
        expect(shown.height).toBeCloseTo(expected.height, 0)
      },
    )

    it('shows the image mirrored for a horizontal flip', async () => {
      await render(<Cropper rootProps={{ defaultFlip: 'horizontal' }} />)
      await measure()
      expect(image()).toHaveAttribute('data-flip-horizontal')
      expect(image()).not.toHaveAttribute('data-flip-vertical')
      const matrix = new DOMMatrixReadOnly(getComputedStyle(image()).transform)
      expect(matrix.a).toBeLessThan(0)
      expect(matrix.d).toBeGreaterThan(0)
    })

    it('fits the content box of a padded Viewport', async () => {
      await render(
        <Cropper viewportProps={{ style: { padding: '20px', boxSizing: 'content-box' } }} />,
      )
      await measure()
      const shown = boxInViewport(image())
      expect(shown.x).toBeCloseTo(20, 0)
      expect(shown.width).toBeCloseTo(400, 0)
      expect(boxInViewport(area()).x).toBeCloseTo(20 + 40, 0)
    })

    it('keeps the value and moves the Area when the container resizes', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Cropper rootProps={{ onValueChange }} />)
      await measure()
      onValueChange.mockClear()
      expect(boxInViewport(area()).width).toBeCloseTo(320, 0)
      await setProps({ rootProps: { onValueChange }, size: { width: 600, height: 300 } })
      await resize()
      await waitFor(() => {
        expect(boxInViewport(area()).width).toBeCloseTo(360, 0)
      })
      expect(current()).toEqual(INITIAL)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('becomes ready inside a dialog opened after mount', async () => {
      await render(
        <dialog data-testid="native-dialog">
          <Cropper />
        </dialog>,
      )
      await loadImage()
      await wait(50)
      expect(root()).not.toHaveAttribute('data-ready')
      const dialog = screen.getByTestId<HTMLDialogElement>('native-dialog')
      await act(() => dialog.showModal())
      await waitFor(() => {
        expect(root()).toHaveAttribute('data-ready')
      })
      await waitFor(() => {
        expect(boxInViewport(area()).width).toBeCloseTo(320, 0)
      })
      await act(() => dialog.close())
    })
  })

  describe.skipIf(isJSDOM)('pointer in a browser', () => {
    let restoreCapture: () => void

    beforeEach(() => {
      restoreCapture = stubPointerCapture()
    })

    afterEach(() => {
      restoreCapture()
    })

    const small = { x: 100, y: 100, width: 300, height: 200 }

    it('centres the Area on a click outside it with track-press', async () => {
      const { onValueChange, onValueCommitted } = await setup({ defaultValue: small })
      const gesture = await drag(viewport(), inViewport(300, 150))
      await gesture.release()
      expect(values(onValueChange)).toEqual([{ x: 750, y: 300, width: 300, height: 200 }])
      expect(reasons(onValueChange)).toEqual(['track-press'])
      expect(values(onValueCommitted)).toEqual([{ x: 750, y: 300, width: 300, height: 200 }])
    })

    it('clamps a click-to-place at the bounds', async () => {
      const { onValueChange } = await setup({ defaultValue: small })
      const gesture = await drag(viewport(), inViewport(395, 280))
      await gesture.release()
      expect(values(onValueChange)).toEqual([{ x: 900, y: 600, width: 300, height: 200 }])
    })

    it('does not place the Area after a press that moved 4 CSS px or more', async () => {
      const { onValueChange } = await setup({ defaultValue: small })
      const gesture = await drag(viewport(), inViewport(300, 150))
      await gesture.move(3, 3)
      await gesture.release()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(small)
    })

    it('places the Area after a press that moved less than 4 CSS px', async () => {
      const { onValueChange } = await setup({ defaultValue: small })
      const gesture = await drag(viewport(), inViewport(300, 150))
      await gesture.move(2, 0)
      await gesture.release()
      expect(reasons(onValueChange)).toEqual(['track-press'])
    })

    it('does not place the Area in fixedArea', async () => {
      const { onValueChange } = await setup({ fixedArea: true })
      const gesture = await drag(viewport(), inViewport(10, 150))
      await gesture.release()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('focuses the Area on a press on the Viewport', async () => {
      await setup({ defaultValue: small })
      expect(document.activeElement).not.toBe(area())
      const gesture = await drag(viewport(), inViewport(300, 150))
      expect(document.activeElement).toBe(area())
      await gesture.release()
    })

    it('pans the image under a fixed Area, moving the value with drag', async () => {
      const { onValueChange, onValueCommitted } = await setup({ fixedArea: true })
      const before = current()
      const gesture = await drag(viewport(), inViewport(10, 150))
      await gesture.move(10, 0)
      expect(viewport()).toHaveAttribute('data-panning')
      expect(root()).toHaveAttribute('data-panning')
      expect(values(onValueChange).at(-1)).toEqual({ ...before, x: before.x - 30 })
      expect(reasons(onValueChange)).toEqual(['drag'])
      await gesture.release()
      expect(values(onValueCommitted)).toEqual([{ ...before, x: before.x - 30 }])
      expect(viewport()).not.toHaveAttribute('data-panning')
    })

    it('pans a zoomed image in free mode without changing the value', async () => {
      const { onValueChange } = await setup({
        defaultZoom: 2,
        defaultValue: { x: 0, y: 0, width: 300, height: 200 },
      })
      const imageX = cssVar('--image-x')
      const gesture = await drag(viewport(), inViewport(300, 150))
      await gesture.move(-50, 0)
      expect(viewport()).toHaveAttribute('data-panning')
      expect(cssVar('--image-x')).toBeCloseTo(imageX - 50, 0)
      await gesture.release()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('clamps the pan of a zoomed image to its edges', async () => {
      await setup({ defaultZoom: 2, defaultValue: { x: 0, y: 0, width: 300, height: 200 } })
      const gesture = await drag(viewport(), inViewport(300, 150))
      await gesture.move(1000, 0)
      expect(cssVar('--image-x')).toBeCloseTo(0, 0)
      await gesture.move(-2000, 0)
      expect(cssVar('--image-x') + cssVar('--image-width')).toBeCloseTo(400, 0)
      await gesture.release()
    })

    it('does not pan at zoom 1 in free mode', async () => {
      const { onValueChange } = await setup({ defaultValue: small })
      const imageX = cssVar('--image-x')
      const gesture = await drag(viewport(), inViewport(300, 150))
      await gesture.move(-50, 0)
      expect(viewport()).not.toHaveAttribute('data-panning')
      expect(cssVar('--image-x')).toBeCloseTo(imageX)
      await gesture.release()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('never lets the browser drag the Image', async () => {
      await setup()
      expect(image().draggable).toBe(false)
    })
  })

  describe.skipIf(isJSDOM)('touch-action', () => {
    it('is none on the Area and every Handle', async () => {
      await render(<Cropper />)
      await measure()
      expect(getComputedStyle(area()).touchAction).toBe('none')
      ;[...EDGES, ...CORNERS].forEach((position) => {
        expect(getComputedStyle(handle(position)).touchAction).toBe('none')
      })
    })

    it.each([
      { name: 'pinchZoom on', rootProps: {}, expected: 'none' },
      {
        name: 'pinchZoom off at zoom 1',
        rootProps: { pinchZoom: false },
        expected: 'pan-y pinch-zoom',
      },
      {
        name: 'pinchZoom off and zoomed',
        rootProps: { pinchZoom: false, defaultZoom: 2 },
        expected: 'none',
      },
      {
        name: 'pinchZoom off in fixedArea',
        rootProps: { pinchZoom: false, fixedArea: true },
        expected: 'none',
      },
    ])('is $expected on the Viewport with $name', async ({ rootProps, expected }) => {
      await render(<Cropper rootProps={rootProps} />)
      await measure()
      expect(getComputedStyle(viewport()).touchAction).toBe(expected)
    })
  })

  describe.skipIf(isJSDOM)('wheel', () => {
    it('does not prevent or zoom on a plain wheel', async () => {
      const { onZoomChange } = await setup()
      expect(await wheel({})).toBe(true)
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('lets a plain wheel scroll the page', async () => {
      const { userEvent } = await import('vitest/browser')
      await render(
        <div data-testid="scroller" style={{ height: '200px', overflow: 'auto' }}>
          <Cropper />
          <div style={{ height: '2000px' }} />
        </div>,
      )
      await measure()
      const scroller = screen.getByTestId('scroller')
      expect(scroller.scrollTop).toBe(0)
      await userEvent.wheel(viewport(), { delta: { y: 100 } })
      await waitFor(() => {
        expect(scroller.scrollTop).toBeGreaterThan(0)
      })
      expect(formValue().zoom).toBe(1)
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
    ])('prevents a $name wheel and zooms about the pointer', async ({ init }) => {
      const { onZoomChange, onValueChange } = await setup()
      const fraction = imageFractionAt(100)
      expect(await wheel(init)).toBe(false)
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(1.1)
      expect(onZoomChange.mock.calls[0][1].reason).toBe('wheel')
      expect(imageFractionAt(100)).toBeCloseTo(fraction, 3)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('zooms out on a positive deltaY', async () => {
      const { onZoomChange } = await setup({ defaultZoom: 2 })
      await wheel({ ctrlKey: true, deltaY: 100 })
      expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(2 / 1.1)
    })

    it('normalises deltaMode lines to 16 px', async () => {
      const { onZoomChange } = await setup()
      await wheel({ ctrlKey: true, deltaY: -3, deltaMode: 1 })
      expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(1.1 ** 0.48, 4)
    })

    it('prevents and zooms a plain wheel with wheelZoom always', async () => {
      const { onZoomChange } = await setup({ wheelZoom: 'always' })
      expect(await wheel({})).toBe(false)
      expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(1.1)
    })

    it('neither prevents nor zooms a Ctrl wheel with wheelZoom never', async () => {
      const { onZoomChange } = await setup({ wheelZoom: 'never' })
      expect(await wheel({ ctrlKey: true })).toBe(true)
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('keeps a Ctrl wheel from the browser at the zoom limit too', async () => {
      const { onZoomChange } = await setup({ defaultZoom: 5 })
      expect(await wheel({ ctrlKey: true })).toBe(false)
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('moves the value with wheel in fixedArea and commits 300 ms after the last event', async () => {
      const { onValueChange, onValueCommitted } = await setup({ fixedArea: true })
      await wheel({ ctrlKey: true })
      expect(reasons(onValueChange)).toEqual(['wheel'])
      await wait(100)
      await wheel({ ctrlKey: true })
      await wait(150)
      expect(onValueCommitted).not.toHaveBeenCalled()
      await wait(300)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(reasons(onValueCommitted)).toEqual(['wheel'])
      expect(values(onValueCommitted)[0]).toEqual(current())
    })
  })

  describe.skipIf(isJSDOM)('pinch', () => {
    let restoreCapture: () => void

    beforeEach(() => {
      restoreCapture = stubPointerCapture()
    })

    afterEach(() => {
      restoreCapture()
    })

    const second = { ...TOUCH, pointerId: 12, isPrimary: false }

    it('zooms about the midpoint of two touch pointers with pinch', async () => {
      const { onZoomChange } = await setup({
        defaultValue: { x: 0, y: 0, width: 150, height: 100 },
      })
      const fraction = imageFractionAt(200)
      const one = await drag(viewport(), inViewport(150, 150), TOUCH)
      const two = await drag(viewport(), inViewport(250, 150), second)
      await one.move(-50, 0)
      await two.move(50, 0)
      expect(onZoomChange.mock.calls.at(-1)![0]).toBeCloseTo(2)
      expect(onZoomChange.mock.calls.at(-1)![1].reason).toBe('pinch')
      expect(viewport()).toHaveAttribute('data-panning')
      expect(imageFractionAt(200)).toBeCloseTo(fraction, 2)
      await one.release()
      await two.release()
    })

    it('does not zoom with pinchZoom false', async () => {
      const { onZoomChange } = await setup({
        pinchZoom: false,
        defaultValue: { x: 0, y: 0, width: 150, height: 100 },
      })
      const one = await drag(viewport(), inViewport(150, 150), TOUCH)
      const two = await drag(viewport(), inViewport(250, 150), second)
      await one.move(-50, 0)
      await two.move(50, 0)
      expect(onZoomChange).not.toHaveBeenCalled()
      await one.release()
      await two.release()
    })

    it('restores a drag with none when a second pointer comes down, then pinches', async () => {
      const { onValueChange, onZoomChange } = await setup()
      const one = await drag(area(), centreOf(area()), TOUCH)
      await one.move(-10, 0)
      expect(current()).toEqual({ ...INITIAL, x: 90 })
      const two = await drag(viewport(), inViewport(300, 290), second)
      expect(values(onValueChange).at(-1)).toEqual(INITIAL)
      expect(reasons(onValueChange).at(-1)).toBe('none')
      await two.move(100, 100)
      expect(onZoomChange.mock.calls.at(-1)![1].reason).toBe('pinch')
      await one.release()
      await two.release()
    })

    it('commits 300 ms after the last pinch event in fixedArea', async () => {
      const { onValueChange, onValueCommitted } = await setup({ fixedArea: true })
      const one = await drag(viewport(), inViewport(10, 150), TOUCH)
      const two = await drag(viewport(), inViewport(390, 150), second)
      await one.move(-20, 0)
      await two.move(20, 0)
      await two.move(60, 0)
      expect(reasons(onValueChange).every((reason) => reason === 'pinch')).toBe(true)
      expect(onValueChange).toHaveBeenCalled()
      await wait(100)
      expect(onValueCommitted).not.toHaveBeenCalled()
      await wait(350)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(reasons(onValueCommitted)).toEqual(['pinch'])
      await one.release()
      await two.release()
    })
  })
})
