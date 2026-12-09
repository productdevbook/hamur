import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  Controlled,
  Cropper,
  IMAGE,
  INITIAL,
  LARGE,
  PORTRAIT,
  area,
  current,
  dispatchKeyDown,
  focus,
  formValue,
  hiddenInput,
  imageBlob,
  imageSrc,
  json,
  loadImage,
  measure,
  press,
  queryArea,
  reasons,
  root,
  setupLayout,
  spyObjectUrls,
  valueText,
  values,
  viewport,
  wait,
} from './fixtures'

const styled = { className: 'custom', style: { color: 'red' } }

/** Maps an output-space point back to the source image for a rotation in degrees (decision 4). */
function toSource(
  point: { x: number; y: number },
  rotation: number,
  output: { width: number; height: number },
) {
  const radians = (-rotation * Math.PI) / 180
  const dx = point.x - output.width / 2
  const dy = point.y - output.height / 2
  return {
    x: dx * Math.cos(radians) - dy * Math.sin(radians) + IMAGE.width / 2,
    y: dx * Math.sin(radians) + dy * Math.cos(radians) + IMAGE.height / 2,
  }
}

/**
 * ImageCropper.Root: the markup and the data attributes before and after the image is ready, the
 * value as an integer rectangle with its details, the automatic initial crop, a controlled and an
 * uncontrolled value, zoom, rotation and flip, the app's own changes and corrections, the crop
 * across a transform, the constraints, a `src` change, `readOnly` and `disabled`, `actionsRef`,
 * `labels` and `locale`, the server render and hydration, and the development warnings of the
 * Root. Decisions 3 to 8, 29 to 32, 34 to 38, 40, 47, 52, 56 and the "Props per part", "State and
 * data attributes", "Events and reasons", SSR and "Development warnings" sections of
 * `docs/design/log/image-cropper.md` (Neutral test suite groups 1, 3, 8, 9, 10, 13, 14, 15, 16).
 */
describe('<ImageCropper.Root />', () => {
  setupLayout()
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a div with role group named by labels.root', async () => {
      await render(<Cropper />)
      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'group')
      expect(root()).toHaveAttribute('aria-label', 'Image cropper')
      expect(root()).not.toHaveAttribute('aria-roledescription')
      expect(root()).not.toHaveAttribute('aria-live')
    })

    it('is named by Field.Label instead of labels.root inside a Field', async () => {
      await render(
        <Field.Root name="avatar">
          <Field.Label data-testid="label">Avatar</Field.Label>
          <Cropper rootProps={{ name: undefined }} />
        </Field.Root>,
      )
      const label = screen.getByTestId('label')
      expect(label.id).not.toBe('')
      expect(root()).toHaveAttribute('aria-labelledby', label.id)
      expect(root()).not.toHaveAttribute('aria-label')
      expect(root()).toHaveAccessibleName('Avatar')
    })

    it('has no role application on the Root, the Viewport or the Area', async () => {
      await render(<Cropper />)
      await measure()
      expect(root()).not.toHaveAttribute('role', 'application')
      expect(viewport()).not.toHaveAttribute('role')
      expect(area()).toHaveAttribute('role', 'slider')
    })

    it('sets data-loading until the image loads, then data-ready', async () => {
      await render(<Cropper />)
      expect(root()).toHaveAttribute('data-loading')
      expect(root()).not.toHaveAttribute('data-ready')
      expect(viewport()).not.toHaveAttribute('data-ready')
      await measure()
      expect(root()).not.toHaveAttribute('data-loading')
      expect(root()).toHaveAttribute('data-ready')
      expect(viewport()).toHaveAttribute('data-ready')
    })

    it.each([
      { name: 'rectangle', shape: undefined, expected: 'rectangle' },
      { name: 'circle', shape: 'circle', expected: 'circle' },
    ])('writes data-shape $name on the Root and the Area', async ({ shape, expected }) => {
      await render(<Cropper rootProps={{ shape }} />)
      await measure()
      expect(root()).toHaveAttribute('data-shape', expected)
      expect(area()).toHaveAttribute('data-shape', expected)
    })

    it('sets data-fixed on the Root and the Area only with fixedArea', async () => {
      const { unmount } = await render(<Cropper />)
      await measure()
      expect(root()).not.toHaveAttribute('data-fixed')
      expect(area()).not.toHaveAttribute('data-fixed')
      unmount()
      await render(<Cropper rootProps={{ fixedArea: true }} />)
      await measure()
      expect(root()).toHaveAttribute('data-fixed')
      expect(area()).toHaveAttribute('data-fixed')
    })

    it.each([
      { name: 'Root', prop: 'rootProps', testId: 'root' },
      { name: 'Viewport', prop: 'viewportProps', testId: 'viewport' },
      { name: 'Image', prop: 'imageProps', testId: 'image' },
      { name: 'Area', prop: 'areaProps', testId: 'area' },
      { name: 'Grid', prop: 'gridProps', testId: 'grid' },
      { name: 'Status', prop: 'statusProps', testId: 'status' },
    ])('passes className and style to $name', async ({ prop, testId }) => {
      await render(<Cropper {...{ [prop]: styled }} />)
      await measure()
      expect(screen.getByTestId(testId)).toHaveClass('custom')
      expect(screen.getByTestId(testId).style.color).toBe('red')
    })

    it('renders the Root as the element render gives', async () => {
      await render(<Cropper rootProps={{ render: <section /> }} />)
      expect(root().tagName).toBe('SECTION')
      expect(root()).toHaveAttribute('role', 'group')
      expect(root()).toContainElement(viewport())
    })
  })

  describe('initial crop', () => {
    it('has a null value before the image is measured, then the 0.8 centred crop with initial', async () => {
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ onValueChange }} />)
      expect(hiddenInput()!.value).toBe('')
      expect(queryArea()).toBe(null)
      expect(onValueChange).not.toHaveBeenCalled()
      await measure()
      expect(values(onValueChange)).toEqual([INITIAL])
      expect(reasons(onValueChange)).toEqual(['initial'])
      expect(current()).toEqual(INITIAL)
    })

    it('gives the details of the value: floats, percent, sizes, zoom, rotation and flip', async () => {
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ onValueChange }} />)
      await measure()
      const [value, details] = onValueChange.mock.calls[0]
      expect(value).toEqual(INITIAL)
      expect(details.crop).toEqual(INITIAL)
      expect(details.percent).toEqual({ x: 10, y: 10, width: 80, height: 80 })
      expect(details.imageSize).toEqual(IMAGE)
      expect(details.outputSize).toEqual(IMAGE)
      expect(details.zoom).toBe(1)
      expect(details.rotation).toBe(0)
      expect(details.flip).toBe('none')
      expect(details.corrected).toBe(false)
    })

    it.each([
      {
        name: 'aspectRatio 2',
        rootProps: { aspectRatio: 2 },
        expected: { x: 120, y: 160, width: 960, height: 480 },
      },
      {
        name: 'aspectRatio 1',
        rootProps: { aspectRatio: 1 },
        expected: { x: 280, y: 80, width: 640, height: 640 },
      },
      {
        name: 'shape circle',
        rootProps: { shape: 'circle' },
        expected: { x: 280, y: 80, width: 640, height: 640 },
      },
      {
        name: 'initialCoverage 0.5',
        rootProps: { initialCoverage: 0.5 },
        expected: { x: 300, y: 200, width: 600, height: 400 },
      },
    ])('fits the automatic crop for $name', async ({ rootProps, expected }) => {
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ ...rootProps, onValueChange }} />)
      await measure()
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['initial'])
    })

    it('fits the automatic crop in the rotated image', async () => {
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ defaultRotation: 90, onValueChange }} />)
      await measure()
      expect(values(onValueChange)).toEqual([{ x: 80, y: 120, width: 640, height: 960 }])
      expect(onValueChange.mock.calls[0][1].outputSize).toEqual(PORTRAIT)
    })

    it('uses a defaultValue from the first render and reports nothing when it fits', async () => {
      const onValueChange = vi.fn()
      const defaultValue = { x: 10, y: 20, width: 300, height: 200 }
      await render(<Cropper rootProps={{ defaultValue, onValueChange }} />)
      expect(formValue()).toEqual(JSON.parse(json(defaultValue)))
      await measure()
      expect(current()).toEqual(defaultValue)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('clamps a defaultValue once the image is measured, with initial and corrected', async () => {
      const onValueChange = vi.fn()
      await render(
        <Cropper
          rootProps={{ defaultValue: { x: 1000, y: 0, width: 400, height: 300 }, onValueChange }}
        />,
      )
      expect(current()).toEqual({ x: 1000, y: 0, width: 400, height: 300 })
      await measure()
      expect(values(onValueChange)).toEqual([{ x: 800, y: 0, width: 400, height: 300 }])
      expect(reasons(onValueChange)).toEqual(['initial'])
      expect(onValueChange.mock.calls[0][1].corrected).toBe(true)
      expect(current()).toEqual({ x: 800, y: 0, width: 400, height: 300 })
    })
  })

  describe('prop: value', () => {
    it('does not change a controlled value until the prop does', async () => {
      const onValueChange = vi.fn()
      const value = { x: 100, y: 100, width: 500, height: 400 }
      const { setProps } = await render(
        <Cropper size={LARGE} rootProps={{ value, onValueChange }} />,
      )
      await measure()
      expect(onValueChange).not.toHaveBeenCalled()
      await focus(area())
      await press(area(), 'ArrowRight')
      expect(values(onValueChange)).toEqual([{ ...value, x: 101 }])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(area()).toHaveAttribute('aria-valuenow', '100')
      await setProps({ size: LARGE, rootProps: { value: { ...value, x: 101 }, onValueChange } })
      expect(area()).toHaveAttribute('aria-valuenow', '101')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('follows a parent that stores every change', async () => {
      await render(
        <Controlled initial={{ x: 100, y: 100, width: 500, height: 400 }} size={LARGE} />,
      )
      await measure()
      await focus(area())
      await press(area(), 'ArrowDown')
      await press(area(), 'ArrowDown')
      expect(current()).toEqual({ x: 100, y: 102, width: 500, height: 400 })
    })

    it('does not report the app’s own value back', async () => {
      const onValueChange = vi.fn()
      const value = { x: 100, y: 100, width: 500, height: 400 }
      const { setProps } = await render(<Cropper rootProps={{ value, onValueChange }} />)
      await measure()
      await setProps({
        rootProps: { value: { x: 0, y: 0, width: 600, height: 300 }, onValueChange },
      })
      expect(current()).toEqual({ x: 0, y: 0, width: 600, height: 300 })
      expect(area()).toHaveAttribute('aria-valuenow', '0')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reports a value the app gave outside the bounds as corrected', async () => {
      const onValueChange = vi.fn()
      const value = { x: 100, y: 100, width: 500, height: 400 }
      const { setProps } = await render(<Cropper rootProps={{ value, onValueChange }} />)
      await measure()
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({
        rootProps: { value: { x: 1000, y: 100, width: 500, height: 400 }, onValueChange },
      })
      expect(values(onValueChange)).toEqual([{ x: 700, y: 100, width: 500, height: 400 }])
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(onValueChange.mock.calls[0][1].corrected).toBe(true)
    })

    it('keeps the value when the handler calls cancel()', async () => {
      const onValueChange = vi.fn(
        (_value: unknown, details: { reason: string; cancel(): void }) => {
          if (details.reason === 'keyboard') {
            details.cancel()
          }
        },
      )
      await render(<Cropper size={LARGE} rootProps={{ onValueChange }} />)
      await measure()
      await focus(area())
      await press(area(), 'ArrowRight')
      expect(values(onValueChange).at(-1)).toEqual({ ...INITIAL, x: 121 })
      expect(current()).toEqual(INITIAL)
      expect(area()).toHaveAttribute('aria-valuenow', '120')
    })

    it('rounds the edges of a fractional crop half up and gives the floats in details.crop', async () => {
      const onValueChange = vi.fn()
      // Zooming a fixed Area by 1.1 about its centre gives a crop of 960 / 1.1 by 640 / 1.1.
      await render(<Cropper size={LARGE} rootProps={{ fixedArea: true, onValueChange }} />)
      await measure()
      await focus(area())
      await press(area(), '+')
      const [value, details] = onValueChange.mock.calls.at(-1)!
      expect(details.reason).toBe('keyboard')
      const left = details.crop.x
      const top = details.crop.y
      const right = details.crop.x + details.crop.width
      const bottom = details.crop.y + details.crop.height
      expect(Number.isInteger(left)).toBe(false)
      expect(value).toEqual({
        x: Math.round(left),
        y: Math.round(top),
        width: Math.round(right) - Math.round(left),
        height: Math.round(bottom) - Math.round(top),
      })
    })
  })

  describe('zoom, rotation and flip', () => {
    it.each([
      { name: 'zoom', prop: 'zoom', callback: 'onZoomChange', from: 2, to: 3 },
      { name: 'rotation', prop: 'rotation', callback: 'onRotationChange', from: 0, to: 90 },
      { name: 'flip', prop: 'flip', callback: 'onFlipChange', from: 'none', to: 'vertical' },
    ])('does not report the app’s own $name back', async ({ prop, callback, from, to }) => {
      const spy = vi.fn()
      const { setProps } = await render(<Cropper rootProps={{ [prop]: from, [callback]: spy }} />)
      await measure()
      await setProps({ rootProps: { [prop]: to, [callback]: spy } })
      expect(formValue()[prop]).toBe(to)
      expect(spy).not.toHaveBeenCalled()
    })

    it('does not change a controlled zoom until the prop does', async () => {
      const onZoomChange = vi.fn()
      const { setProps } = await render(<Cropper rootProps={{ zoom: 2, onZoomChange }} />)
      await measure()
      await focus(area())
      await press(area(), '+')
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(2.1)
      expect(onZoomChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(formValue().zoom).toBe(2)
      await setProps({ rootProps: { zoom: 2.1, onZoomChange } })
      expect(formValue().zoom).toBeCloseTo(2.1)
      expect(onZoomChange).toHaveBeenCalledTimes(1)
    })

    it('keeps the zoom when onZoomChange calls cancel()', async () => {
      const onZoomChange = vi.fn((_zoom: number, details: { cancel(): void }) => details.cancel())
      await render(<Cropper rootProps={{ defaultZoom: 2, onZoomChange }} />)
      await measure()
      await focus(area())
      await press(area(), '+')
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(formValue().zoom).toBe(2)
      expect(viewport()).toHaveAttribute('data-zoomed')
    })

    it('leaves the value as it was when a fixedArea zoom change is cancelled', async () => {
      const onValueChange = vi.fn()
      const onZoomChange = vi.fn((_zoom: number, details: { cancel(): void }) => details.cancel())
      await render(<Cropper rootProps={{ fixedArea: true, onValueChange, onZoomChange }} />)
      await measure()
      const before = current()
      onValueChange.mockClear()
      await focus(area())
      await press(area(), '+')
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(current()).toEqual(before)
    })

    it('sets data-zoomed on the Viewport while zoom is above 1', async () => {
      const { setProps } = await render(<Cropper rootProps={{ zoom: 1 }} />)
      await measure()
      expect(viewport()).not.toHaveAttribute('data-zoomed')
      await setProps({ rootProps: { zoom: 1.5 } })
      expect(viewport()).toHaveAttribute('data-zoomed')
    })

    it.each([
      { name: 'above maxZoom', zoom: 9, expected: 5 },
      { name: 'below minZoom', zoom: 0.5, expected: 1 },
    ])('clamps a zoom prop $name', async ({ zoom, expected }) => {
      await render(<Cropper rootProps={{ zoom }} />)
      await measure()
      expect(formValue().zoom).toBe(expected)
    })

    it.each([
      {
        name: 'rotation 90',
        change: { rotation: 90 },
        expected: { x: 550, y: 150, width: 200, height: 100 },
      },
      {
        name: 'rotation -90',
        change: { rotation: -90 },
        expected: { x: 50, y: 950, width: 200, height: 100 },
      },
      {
        name: 'rotation 180',
        change: { rotation: 180 },
        expected: { x: 900, y: 600, width: 200, height: 100 },
      },
      {
        name: 'flip horizontal',
        change: { flip: 'horizontal' },
        expected: { x: 900, y: 100, width: 200, height: 100 },
      },
      {
        name: 'flip vertical',
        change: { flip: 'vertical' },
        expected: { x: 100, y: 600, width: 200, height: 100 },
      },
      {
        name: 'flip both',
        change: { flip: 'both' },
        expected: { x: 900, y: 600, width: 200, height: 100 },
      },
    ])(
      'moves the crop with the image point under its centre for $name, keeping its size',
      async ({ change, expected }) => {
        const onValueChange = vi.fn()
        const defaultValue = { x: 100, y: 100, width: 200, height: 100 }
        const { setProps } = await render(<Cropper rootProps={{ defaultValue, onValueChange }} />)
        await measure()
        expect(current()).toEqual(defaultValue)
        await setProps({ rootProps: { defaultValue, onValueChange, ...change } })
        expect(values(onValueChange)).toEqual([expected])
        expect(reasons(onValueChange)).toEqual(['transform-change'])
        expect(current()).toEqual(expected)
      },
    )

    it('re-derives the value in fixedArea when the rotation changes', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Cropper rootProps={{ fixedArea: true, onValueChange }} />)
      await measure()
      const before = current()
      onValueChange.mockClear()
      await setProps({ rootProps: { fixedArea: true, onValueChange, rotation: 90 } })
      expect(onValueChange).toHaveBeenCalled()
      expect(reasons(onValueChange).at(-1)).toBe('transform-change')
      expect(current()).not.toEqual(before)
      expect(onValueChange.mock.calls.at(-1)![1].outputSize).toEqual(PORTRAIT)
    })

    it('mirrors the crop along the screen for a screen flip after a rotation', async () => {
      // getImageCropperScreenFlip({ rotation: 90, flip: 'none' }, 'horizontal') toggles the
      // horizontal flip and negates the rotation: a mirror of what the screen shows (decision 29).
      const onValueChange = vi.fn()
      const defaultValue = { x: 100, y: 100, width: 200, height: 100 }
      const { setProps } = await render(
        <Cropper rootProps={{ rotation: 90, flip: 'none', defaultValue, onValueChange }} />,
      )
      await measure()
      expect(current()).toEqual(defaultValue)
      await setProps({
        rootProps: { rotation: -90, flip: 'horizontal', defaultValue, onValueChange },
      })
      expect(current()).toEqual({ x: 500, y: 100, width: 200, height: 100 })
      expect(reasons(onValueChange).every((reason) => reason === 'transform-change')).toBe(true)
    })

    it.each([
      { name: '270 as -90', rotation: 270, expected: -90 },
      { name: '-180 as 180', rotation: -180, expected: 180 },
      { name: '450 as 90', rotation: 450, expected: 90 },
    ])(
      'normalises a rotation of $name in details and the form value',
      async ({ rotation, expected }) => {
        const onValueChange = vi.fn()
        // Off-centre, so the crop moves (and is reported) under every one of these rotations.
        const defaultValue = { x: 100, y: 100, width: 200, height: 100 }
        const { setProps } = await render(
          <Cropper rootProps={{ rotation: 0, defaultValue, onValueChange }} />,
        )
        await measure()
        await setProps({ rootProps: { rotation, defaultValue, onValueChange } })
        expect(onValueChange.mock.calls.at(-1)![1].rotation).toBe(expected)
        expect(formValue().rotation).toBe(expected)
      },
    )

    it('crops a non-right angle inside the rotated image’s bounding box', async () => {
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ defaultRotation: 30, onValueChange }} />)
      await measure()
      const { outputSize } = onValueChange.mock.calls[0][1]
      const radians = Math.PI / 6
      expect(outputSize.width).toBeCloseTo(1200 * Math.cos(radians) + 800 * Math.sin(radians), 0)
      expect(outputSize.height).toBeCloseTo(1200 * Math.sin(radians) + 800 * Math.cos(radians), 0)
    })
  })

  describe('prop: restrictToImage', () => {
    const box = { x: 0, y: 0, width: 1439, height: 1292 }

    it('keeps the four corners inside a rotated image by default', async () => {
      const onValueChange = vi.fn()
      await render(
        <Cropper rootProps={{ defaultRotation: 30, defaultValue: box, onValueChange }} />,
      )
      await measure()
      const [value, details] = onValueChange.mock.calls[0]
      expect(details.corrected).toBe(true)
      const corners = [
        { x: value.x, y: value.y },
        { x: value.x + value.width, y: value.y },
        { x: value.x, y: value.y + value.height },
        { x: value.x + value.width, y: value.y + value.height },
      ]
      corners.forEach((corner) => {
        const source = toSource(corner, 30, details.outputSize)
        expect(source.x).toBeGreaterThan(-1)
        expect(source.x).toBeLessThan(IMAGE.width + 1)
        expect(source.y).toBeGreaterThan(-1)
        expect(source.y).toBeLessThan(IMAGE.height + 1)
      })
    })

    it('lets the crop extend past the rotated image with restrictToImage false', async () => {
      const onValueChange = vi.fn()
      await render(
        <Cropper
          rootProps={{
            defaultRotation: 30,
            defaultValue: box,
            restrictToImage: false,
            onValueChange,
          }}
        />,
      )
      await measure()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(box)
    })
  })

  describe('constraints', () => {
    it('stops a resize at maxWidth', async () => {
      await render(<Cropper size={LARGE} rootProps={{ maxWidth: 965 }} />)
      await measure()
      await focus(area())
      await press(area(), 'ArrowRight', { altKey: true, shiftKey: true })
      expect(current().width).toBe(965)
      await press(area(), 'ArrowRight', { altKey: true })
      expect(current().width).toBe(965)
    })

    it('stops a resize at maxHeight', async () => {
      await render(<Cropper size={LARGE} rootProps={{ maxHeight: 645 }} />)
      await measure()
      await focus(area())
      await press(area(), 'ArrowDown', { altKey: true, shiftKey: true })
      expect(current().height).toBe(645)
    })

    it.each([
      {
        name: 'minWidth',
        rootProps: { minWidth: 955 },
        key: 'ArrowLeft',
        side: 'width',
        expected: 955,
      },
      {
        name: 'minHeight',
        rootProps: { minHeight: 635 },
        key: 'ArrowUp',
        side: 'height',
        expected: 635,
      },
    ])('stops a resize at $name', async ({ rootProps, key, side, expected }) => {
      await render(<Cropper size={LARGE} rootProps={rootProps} />)
      await measure()
      await focus(area())
      await press(area(), key, { altKey: true, shiftKey: true })
      expect(current()[side as 'width' | 'height']).toBe(expected)
    })

    it('stops a resize at the screen floor of 24 CSS px', async () => {
      // A third of a CSS px per image px: the floor is 72 image px and the step 3 (decision 16).
      await render(<Cropper rootProps={{ defaultValue: { x: 0, y: 0, width: 75, height: 75 } }} />)
      await measure()
      await focus(area())
      await press(area(), 'ArrowLeft', { altKey: true })
      expect(current().width).toBe(72)
      await press(area(), 'ArrowLeft', { altKey: true })
      expect(current().width).toBe(72)
    })

    it('keeps the ratio inside aspectRatio { min, max }', async () => {
      await render(
        <Cropper
          size={LARGE}
          rootProps={{
            aspectRatio: { min: 1, max: 2 },
            defaultValue: { x: 0, y: 0, width: 650, height: 640 },
          }}
        />,
      )
      await measure()
      await focus(area())
      await press(area(), 'ArrowLeft', { altKey: true, shiftKey: true })
      await press(area(), 'ArrowLeft', { altKey: true, shiftKey: true })
      const crop = current()
      expect(crop.width / crop.height).toBeGreaterThanOrEqual(1 - 1 / crop.height)
    })

    it('keeps a locked ratio of 1 for shape circle', async () => {
      await render(<Cropper size={LARGE} rootProps={{ shape: 'circle' }} />)
      await measure()
      await focus(area())
      await press(area(), 'ArrowRight', { altKey: true, shiftKey: true })
      const crop = current()
      expect(crop.width).toBe(650)
      expect(crop.height).toBe(650)
    })
  })

  describe('prop: src', () => {
    it('returns uncontrolled state to its defaults with image-change', async () => {
      const onValueChange = vi.fn()
      const onZoomChange = vi.fn()
      const { setProps } = await render(
        <Cropper size={LARGE} rootProps={{ onValueChange, onZoomChange }} />,
      )
      await measure()
      await focus(area())
      await press(area(), 'ArrowRight')
      await press(area(), '+')
      expect(current()).toEqual({ ...INITIAL, x: 121 })
      expect(formValue().zoom).toBeCloseTo(1.1)
      onValueChange.mockClear()
      onZoomChange.mockClear()
      await setProps({
        size: LARGE,
        rootProps: { onValueChange, onZoomChange },
        imageProps: { src: imageSrc(PORTRAIT, 1) },
      })
      await measure({ image: PORTRAIT })
      await waitFor(() => {
        expect(current()).toEqual({ x: 80, y: 120, width: 640, height: 960 })
      })
      expect(reasons(onValueChange).at(-1)).toBe('image-change')
      expect(values(onZoomChange)).toEqual([1])
      expect(reasons(onZoomChange)).toEqual(['image-change'])
      expect(formValue().zoom).toBe(1)
    })

    it('keeps a controlled value and clamps it to the new image with corrected', async () => {
      const onValueChange = vi.fn()
      const value = { x: 600, y: 100, width: 500, height: 400 }
      const { setProps } = await render(<Cropper rootProps={{ value, onValueChange }} />)
      await measure()
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({
        rootProps: { value, onValueChange },
        imageProps: { src: imageSrc(PORTRAIT, 1) },
      })
      await measure({ image: PORTRAIT })
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalled()
      })
      expect(values(onValueChange).at(-1)).toEqual({ x: 300, y: 100, width: 500, height: 400 })
      expect(onValueChange.mock.calls.at(-1)![1].corrected).toBe(true)
    })

    it('keeps a controlled rotation across a src change', async () => {
      const onRotationChange = vi.fn()
      const { setProps } = await render(<Cropper rootProps={{ rotation: 90, onRotationChange }} />)
      await measure()
      await setProps({
        rootProps: { rotation: 90, onRotationChange },
        imageProps: { src: imageSrc(IMAGE, 1) },
      })
      await measure()
      expect(formValue().rotation).toBe(90)
      expect(onRotationChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: readOnly', () => {
    it('keeps the Area focusable with aria-readonly and data-readonly', async () => {
      await render(<Cropper rootProps={{ readOnly: true }} />)
      await measure()
      expect(area()).toHaveAttribute('tabindex', '0')
      expect(area()).toHaveAttribute('aria-readonly', 'true')
      expect(root()).toHaveAttribute('data-readonly')
      expect(area()).toHaveAttribute('data-readonly')
    })

    it('does not move, resize or prevent the keys that would change the value', async () => {
      const onValueChange = vi.fn()
      await render(<Cropper size={LARGE} rootProps={{ readOnly: true, onValueChange }} />)
      await measure()
      onValueChange.mockClear()
      await focus(area())
      expect(await press(area(), 'ArrowRight')).toBe(true)
      expect(await press(area(), 'ArrowRight', { altKey: true })).toBe(true)
      expect(await press(area(), 'Home')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(INITIAL)
    })

    it('still zooms with + in free mode, a view that leaves the value', async () => {
      const onZoomChange = vi.fn()
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ readOnly: true, onZoomChange, onValueChange }} />)
      await measure()
      onValueChange.mockClear()
      await focus(area())
      expect(await press(area(), '+')).toBe(false)
      expect(values(onZoomChange)[0]).toBeCloseTo(1.1)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not zoom in fixedArea, where the zoom moves the value', async () => {
      const onZoomChange = vi.fn()
      await render(<Cropper rootProps={{ readOnly: true, fixedArea: true, onZoomChange }} />)
      await measure()
      await focus(area())
      expect(await press(area(), '+')).toBe(true)
      expect(onZoomChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: disabled', () => {
    it('takes the Area out of the Tab order with aria-disabled', async () => {
      await render(<Cropper rootProps={{ disabled: true }} />)
      await measure()
      expect(area()).not.toHaveAttribute('tabindex')
      expect(area()).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-disabled')
      expect(area()).toHaveAttribute('data-disabled')
    })

    it('handles no key', async () => {
      const onValueChange = vi.fn()
      const onZoomChange = vi.fn()
      await render(<Cropper rootProps={{ disabled: true, onValueChange, onZoomChange }} />)
      await measure()
      onValueChange.mockClear()
      expect(await dispatchKeyDown(area(), 'ArrowRight')).toBe(true)
      expect(await dispatchKeyDown(area(), '+')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('is disabled by Field.Root', async () => {
      await render(
        <Field.Root disabled>
          <Cropper />
        </Field.Root>,
      )
      await measure()
      expect(area()).not.toHaveAttribute('tabindex')
      expect(area()).toHaveAttribute('aria-disabled', 'true')
      expect(hiddenInput()).toBeDisabled()
    })
  })

  describe('prop: actionsRef', () => {
    it('sets a clamped value with imperative-action', async () => {
      const actionsRef: { current: any } = { current: null }
      const onValueChange = vi.fn()
      await render(<Cropper rootProps={{ actionsRef, onValueChange }} />)
      await measure()
      onValueChange.mockClear()
      await act(() => actionsRef.current.setValue({ x: 1100, y: 0, width: 200, height: 100 }))
      expect(values(onValueChange)).toEqual([{ x: 1000, y: 0, width: 200, height: 100 }])
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
      expect(current()).toEqual({ x: 1000, y: 0, width: 200, height: 100 })
    })

    it('resets the crop, zoom, rotation and flip with imperative-action', async () => {
      const actionsRef: { current: any } = { current: null }
      const onValueChange = vi.fn()
      const onZoomChange = vi.fn()
      const onRotationChange = vi.fn()
      const onFlipChange = vi.fn()
      await render(
        <Cropper
          rootProps={{
            actionsRef,
            defaultZoom: 2,
            defaultRotation: 90,
            defaultFlip: 'horizontal',
            defaultValue: { x: 0, y: 0, width: 100, height: 100 },
            onValueChange,
            onZoomChange,
            onRotationChange,
            onFlipChange,
          }}
        />,
      )
      await measure()
      expect(formValue()).toEqual({
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        rotation: 90,
        flip: 'horizontal',
        zoom: 2,
      })
      onValueChange.mockClear()
      await act(() => actionsRef.current.reset())
      expect(formValue()).toEqual(JSON.parse(json(INITIAL)))
      expect(values(onValueChange).at(-1)).toEqual(INITIAL)
      expect(reasons(onValueChange).at(-1)).toBe('imperative-action')
      expect(values(onZoomChange)).toEqual([1])
      expect(reasons(onZoomChange)).toEqual(['imperative-action'])
      expect(values(onRotationChange)).toEqual([0])
      expect(reasons(onRotationChange)).toEqual(['imperative-action'])
      expect(values(onFlipChange)).toEqual(['none'])
      expect(reasons(onFlipChange)).toEqual(['imperative-action'])
    })

    it('gives null details before the image is measured, then the current details', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Cropper rootProps={{ actionsRef, defaultZoom: 2 }} />)
      expect(actionsRef.current.getDetails()).toBe(null)
      await measure()
      const details = actionsRef.current.getDetails()
      expect(details.crop).toEqual(INITIAL)
      expect(details.percent).toEqual({ x: 10, y: 10, width: 80, height: 80 })
      expect(details.imageSize).toEqual(IMAGE)
      expect(details.outputSize).toEqual(IMAGE)
      expect(details.zoom).toBe(2)
      expect(details.rotation).toBe(0)
      expect(details.flip).toBe('none')
    })

    it.each([
      { name: 'toBlob', call: (actions: any) => actions.toBlob() },
      {
        name: 'toCanvas',
        call: (actions: any) => actions.toCanvas(document.createElement('canvas')),
      },
    ])('rejects $name before the image has loaded', async ({ call }) => {
      const actionsRef: { current: any } = { current: null }
      await render(<Cropper rootProps={{ actionsRef }} />)
      expect(root()).toHaveAttribute('data-loading')
      await expect(call(actionsRef.current)).rejects.toThrow(
        'Base UI: ImageCropper cannot export before its image has loaded.',
      )
    })
  })

  describe('prop: labels', () => {
    it('replaces the names and the value text', async () => {
      await render(
        <Cropper
          rootProps={{
            labels: {
              root: 'Photo editor',
              area: 'Photo crop',
              areaRoleDescription: 'crop frame',
              areaValueText: '{width}×{height} at {x},{y}',
            },
          }}
        />,
      )
      await measure()
      expect(root()).toHaveAttribute('aria-label', 'Photo editor')
      expect(area()).toHaveAttribute('aria-label', 'Photo crop')
      expect(area()).toHaveAttribute('aria-roledescription', 'crop frame')
      expect(area()).toHaveAttribute('aria-valuetext', '960×640 at 120,80')
    })

    it('ignores an undefined override', async () => {
      await render(<Cropper rootProps={{ labels: { area: undefined, root: undefined } }} />)
      await measure()
      expect(root()).toHaveAttribute('aria-label', 'Image cropper')
      expect(area()).toHaveAttribute('aria-label', 'Crop area')
    })

    it.each([
      { name: 'the runtime default', locale: undefined },
      { name: 'de-DE', locale: 'de-DE' },
    ])('formats the numbers of the value text with the locale of $name', async ({ locale }) => {
      const defaultValue = { x: 0, y: 0, width: 1200, height: 800 }
      await render(<Cropper rootProps={{ locale, defaultValue, defaultZoom: 1.5 }} />)
      await measure()
      expect(area()).toHaveAttribute(
        'aria-valuetext',
        valueText(
          defaultValue,
          [`zoom ${new Intl.NumberFormat(locale).format(150)} percent`],
          locale,
        ),
      )
    })
  })

  describe('server rendering', () => {
    const defaultValue = { x: 10, y: 20, width: 300, height: 200 }

    it('renders the Root, the hidden input, the Viewport, the Image and an empty Status', async () => {
      const { container } = await renderToString(
        <Cropper rootProps={{ defaultValue }} imageProps={{ crossOrigin: 'anonymous' }} />,
      )
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
      expect(server('root')).toHaveAttribute('role', 'group')
      expect(server('root')).toHaveAttribute('aria-label', 'Image cropper')
      expect(server('root')).not.toHaveAttribute('data-ready')
      const input = container.querySelector<HTMLInputElement>('input[name="crop"]')!
      expect(input.type).toBe('hidden')
      expect(input.value).toBe(json(defaultValue))
      expect(server('viewport')).not.toBe(null)
      expect(server('viewport')!.style.getPropertyValue('--crop-x')).toBe('')
      const img = server('image') as HTMLImageElement
      expect(img.getAttribute('src')).toBe(imageSrc())
      expect(img).toHaveAttribute('alt', 'A photo')
      expect(img).toHaveAttribute('crossorigin', 'anonymous')
      expect(img.style.transform).toBe('')
      expect(server('status')).toHaveAttribute('role', 'status')
      expect(server('status')!.textContent).toBe('')
      expect(server('area')).toBe(null)
      expect(server('grid')).toBe(null)
      expect(container.querySelector('[data-testid^="handle-"]')).toBe(null)
    })

    it('renders no src for a Blob on the server', async () => {
      const blob = await imageBlob()
      const { container } = await renderToString(<Cropper imageProps={{ src: blob }} />)
      expect(container.querySelector('[data-testid="image"]')).not.toHaveAttribute('src')
    })

    it('hydrates without a mismatch, a warning or an error, then mounts the Area', async () => {
      const { container, hydrate } = await renderToString(<Cropper rootProps={{ defaultValue }} />)
      const img = container.querySelector('[data-testid="image"]')
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(container.querySelector('[data-testid="image"]')).toBe(img)
      expect(queryArea()).toBe(null)
      await measure()
      expect(area()).toHaveAttribute('aria-valuenow', '10')
      expect(current()).toEqual(defaultValue)
    })

    it('counts an image already complete at hydration', async () => {
      const { container, hydrate } = await renderToString(<Cropper rootProps={{ defaultValue }} />)
      expect(container.querySelector('[data-testid="area"]')).toBe(null)
      await loadImage()
      await hydrate()
      await waitFor(() => {
        expect(queryArea()).not.toBe(null)
      })
      expect(root()).toHaveAttribute('data-ready')
    })

    it('sets the object URL of a Blob after hydration', async () => {
      const urls = spyObjectUrls()
      const blob = await imageBlob()
      const { container, hydrate } = await renderToString(<Cropper imageProps={{ src: blob }} />)
      expect(urls.create).not.toHaveBeenCalled()
      await hydrate()
      await waitFor(() => {
        expect(container.querySelector('[data-testid="image"]')).toHaveAttribute('src')
      })
      expect(urls.create).toHaveBeenCalledWith(blob)
    })
  })

  describe('development warnings', () => {
    it('warns that shape circle ignores an aspectRatio other than 1', async () => {
      await expect(async () => {
        await render(<Cropper rootProps={{ shape: 'circle', aspectRatio: 2 }} />)
        await wait(20)
      }).toWarnDev('aspectRatio')
    })

    it.each([
      {
        name: 'minWidth above maxWidth',
        rootProps: { minWidth: 500, maxWidth: 400 },
        text: 'minWidth',
      },
      {
        name: 'minHeight above maxHeight',
        rootProps: { minHeight: 500, maxHeight: 400 },
        text: 'minHeight',
      },
      {
        name: 'aspectRatio.min above aspectRatio.max',
        rootProps: { aspectRatio: { min: 2, max: 1 } },
        text: 'aspectRatio',
      },
    ])('warns for $name', async ({ rootProps, text }) => {
      await expect(async () => {
        await render(<Cropper rootProps={rootProps} />)
        await wait(20)
      }).toWarnDev(text)
    })

    it('lets the min win over its max', async () => {
      await expect(async () => {
        await render(<Cropper size={LARGE} rootProps={{ minWidth: 980, maxWidth: 900 }} />)
        await measure()
      }).toWarnDev('minWidth')
      expect(current().width).toBeGreaterThanOrEqual(980)
    })

    it('does not warn for a circle with aspectRatio 1', async () => {
      await expect(async () => {
        await render(<Cropper rootProps={{ shape: 'circle', aspectRatio: 1 }} />)
        await wait(20)
      }).not.toWarnDev()
    })
  })
})
