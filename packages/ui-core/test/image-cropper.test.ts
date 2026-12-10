import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMAGE_CROPPER_LABELS,
  clampImageCropperCrop,
  clampImageCropperPan,
  getImageCropperAreaProps,
  getImageCropperConstraints,
  getImageCropperFormValue,
  getImageCropperGridProps,
  getImageCropperHandleProps,
  getImageCropperImageProps,
  getImageCropperInitialCrop,
  getImageCropperKeyAction,
  getImageCropperLabels,
  getImageCropperModel,
  getImageCropperOutputSize,
  getImageCropperPreviewStyle,
  getImageCropperPropWarnings,
  getImageCropperRootProps,
  getImageCropperScreenFlip,
  getImageCropperSourceMap,
  getImageCropperStatusMessage,
  getImageCropperStep,
  getImageCropperValueText,
  getImageCropperView,
  getImageCropperViewportProps,
  getImageCropperZoomRange,
  isImageCropperStatusReason,
  moveImageCropperCrop,
  normalizeImageCropperRotation,
  resizeImageCropperCrop,
  roundImageCropperCrop,
  transformImageCropperCrop,
} from '../src/image-cropper'
import type {
  ImageCropperKeyActionOptions,
  ImageCropperModelOptions,
  ImageCropperState,
} from '../src/image-cropper'
import { REASONS } from '../src/events'

const imageSize = { width: 1200, height: 800 }
const free = getImageCropperConstraints({ imageSize, rotation: 0 })
const square = getImageCropperConstraints({ imageSize, rotation: 0, aspectRatio: 1 })
const initial = { x: 120, y: 80, width: 960, height: 640 }

const options: ImageCropperModelOptions = {
  fixedArea: false,
  aspectRatio: undefined,
  shape: 'rectangle',
  minWidth: 1,
  minHeight: 1,
  maxWidth: Infinity,
  maxHeight: Infinity,
  restrictToImage: true,
  initialCoverage: 0.8,
  minZoom: 1,
  maxZoom: 5,
  step: 1,
  largeStep: 10,
  pinchZoom: true,
  disabled: false,
  readOnly: false,
}

function state(overrides: Partial<ImageCropperState> = {}): ImageCropperState {
  return {
    imageSize,
    viewport: { width: 400, height: 300, left: 0, top: 0 },
    crop: initial,
    zoom: 1,
    rotation: 0,
    flip: 'none',
    pan: { x: 0, y: 0 },
    loadingStatus: 'loaded',
    gesture: null,
    gestureHandle: null,
    ...overrides,
  }
}

function keyAction(overrides: Partial<ImageCropperKeyActionOptions>) {
  return getImageCropperKeyAction({
    key: 'ArrowRight',
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    part: 'area',
    fixedArea: false,
    readOnly: false,
    disabled: false,
    step: 1,
    largeStep: 10,
    ratio: undefined,
    ...overrides,
  })
}

describe('image-cropper', () => {
  it('adds the three reasons', () => {
    expect(REASONS.pinch).toBe('pinch')
    expect(REASONS.imageChange).toBe('image-change')
    expect(REASONS.transformChange).toBe('transform-change')
  })

  describe('the transform chain', () => {
    it('normalises the rotation to (-180, 180]', () => {
      expect(normalizeImageCropperRotation(180)).toBe(180)
      expect(normalizeImageCropperRotation(-180)).toBe(180)
      expect(normalizeImageCropperRotation(270)).toBe(-90)
      expect(normalizeImageCropperRotation(-450)).toBe(-90)
      expect(normalizeImageCropperRotation(720)).toBe(0)
    })

    it('swaps the sides at right angles and bounds the rotated image otherwise', () => {
      expect(getImageCropperOutputSize(imageSize, 90)).toEqual({ width: 800, height: 1200 })
      expect(getImageCropperOutputSize(imageSize, -180)).toEqual(imageSize)
      const size = getImageCropperOutputSize({ width: 100, height: 100 }, 45)
      expect(size.width).toBeCloseTo(141.421, 3)
    })

    it('maps a value to the source through flip then rotation', () => {
      const map = getImageCropperSourceMap(
        imageSize,
        { rotation: 90, flip: 'none' },
        { x: 0, y: 0, width: 100, height: 100 },
      )
      expect(map.outputSize).toEqual({ width: 800, height: 1200 })
      expect(map.source).toEqual({ x: 0, y: 700, width: 100, height: 100 })
      const flipped = getImageCropperSourceMap(
        imageSize,
        { rotation: 0, flip: 'horizontal' },
        { x: 0, y: 0, width: 100, height: 100 },
      )
      expect(flipped.source).toEqual({ x: 1100, y: 0, width: 100, height: 100 })
    })

    it('flips along the screen by toggling the flip and negating the rotation', () => {
      expect(getImageCropperScreenFlip({ rotation: 90, flip: 'none' }, 'horizontal')).toEqual({
        rotation: -90,
        flip: 'horizontal',
      })
      expect(getImageCropperScreenFlip({ rotation: 30, flip: 'both' }, 'vertical')).toEqual({
        rotation: -30,
        flip: 'horizontal',
      })
      expect(getImageCropperScreenFlip({ rotation: 0, flip: 'none' }, 'vertical')).toEqual({
        rotation: 0,
        flip: 'vertical',
      })
    })

    it('keeps the image point under the centre across a transform', () => {
      const crop = { x: 100, y: 100, width: 200, height: 100 }
      const turned = transformImageCropperCrop(
        crop,
        imageSize,
        { rotation: 0, flip: 'none' },
        { rotation: 90, flip: 'none' },
      )
      expect(turned).toEqual({ x: 550, y: 150, width: 200, height: 100 })
      const back = transformImageCropperCrop(
        turned,
        imageSize,
        { rotation: 90, flip: 'none' },
        { rotation: 0, flip: 'none' },
      )
      expect(back).toEqual(crop)
    })
  })

  describe('the solver', () => {
    it('makes the initial crop 0.8 of the largest rectangle of the ratio, centred', () => {
      expect(getImageCropperInitialCrop({ imageSize, rotation: 0, constraints: free })).toEqual(
        initial,
      )
      expect(getImageCropperInitialCrop({ imageSize, rotation: 0, constraints: square })).toEqual({
        x: 280,
        y: 80,
        width: 640,
        height: 640,
      })
      const turned = getImageCropperConstraints({ imageSize, rotation: 90 })
      expect(getImageCropperInitialCrop({ imageSize, rotation: 90, constraints: turned })).toEqual({
        x: 80,
        y: 120,
        width: 640,
        height: 960,
      })
    })

    it('keeps the initial crop inside the rotated image at a non-right angle', () => {
      const constraints = getImageCropperConstraints({ imageSize, rotation: 30 })
      const crop = getImageCropperInitialCrop({
        imageSize,
        rotation: 30,
        constraints,
        initialCoverage: 1,
      })
      expect(clampImageCropperCrop(crop, constraints).width).toBeCloseTo(crop.width, 6)
      expect(moveImageCropperCrop(crop, 0, 0, constraints)).toEqual(crop)
    })

    it('moves the crop and stops at a bound', () => {
      expect(moveImageCropperCrop(initial, 500, 0, free)).toEqual({ ...initial, x: 240 })
      expect(moveImageCropperCrop(initial, -500, -500, free)).toEqual({ ...initial, x: 0, y: 0 })
    })

    it('slides along the slanted edge of a rotated image', () => {
      const constraints = getImageCropperConstraints({ imageSize, rotation: 30 })
      const crop = { x: 600, y: 550, width: 100, height: 100 }
      const moved = moveImageCropperCrop(crop, 5000, 0, constraints)
      expect(moved.x).toBeGreaterThan(crop.x)
      expect(moved.y).not.toBe(crop.y)
    })

    it('resizes from a corner with the opposite corner anchored and stops at the bounds', () => {
      expect(resizeImageCropperCrop(initial, 'bottom-right', 500, 30, free)).toEqual({
        x: 120,
        y: 80,
        width: 1080,
        height: 670,
      })
      expect(resizeImageCropperCrop(initial, 'top-left', -500, -30, free)).toEqual({
        x: 0,
        y: 50,
        width: 1080,
        height: 670,
      })
    })

    it('keeps the min size and never moves the anchor', () => {
      expect(resizeImageCropperCrop(initial, 'left', 5000, 0, free)).toEqual({
        x: 1079,
        y: 80,
        width: 1,
        height: 640,
      })
    })

    it('changes the other side about the centre line for an edge with a locked ratio', () => {
      const crop = { x: 300, y: 200, width: 400, height: 400 }
      expect(resizeImageCropperCrop(crop, 'right', 100, 0, square)).toEqual({
        x: 300,
        y: 150,
        width: 500,
        height: 500,
      })
      expect(resizeImageCropperCrop(crop, 'right', 900, 0, square)).toEqual({
        x: 300,
        y: 0,
        width: 800,
        height: 800,
      })
    })

    it('keeps a given ratio on a free crop (Shift)', () => {
      const result = resizeImageCropperCrop(initial, 'bottom-right', 30, 300, free, { ratio: 1.5 })
      expect(result.width / result.height).toBeCloseTo(1.5, 9)
    })

    it('limits the ratio to a range', () => {
      const constraints = getImageCropperConstraints({
        imageSize,
        rotation: 0,
        aspectRatio: { max: 1 },
      })
      const result = resizeImageCropperCrop(
        { x: 0, y: 0, width: 400, height: 400 },
        'right',
        300,
        0,
        constraints,
      )
      expect(result.width).toBe(400)
    })

    it('applies the screen floor of 24 CSS px, capped at the image', () => {
      const floored = getImageCropperConstraints({ imageSize, rotation: 0, scale: 1 / 3 })
      expect(floored.minWidth).toBe(72)
      const tiny = getImageCropperConstraints({
        imageSize: { width: 10, height: 10 },
        rotation: 0,
        scale: 0.1,
      })
      expect(tiny.minWidth).toBe(10)
    })

    it('lets the min win over its max', () => {
      const constraints = getImageCropperConstraints({
        imageSize,
        rotation: 0,
        minWidth: 300,
        maxWidth: 100,
      })
      expect(constraints.maxWidth).toBe(300)
    })

    it('clamps a crop past the image to the image, keeping a locked ratio', () => {
      expect(clampImageCropperCrop({ x: -50, y: 700, width: 3000, height: 100 }, free)).toEqual({
        x: 0,
        y: 700,
        width: 1200,
        height: 100,
      })
      expect(clampImageCropperCrop({ x: 0, y: 0, width: 300, height: 100 }, square)).toEqual({
        x: 0,
        y: 0,
        width: 300,
        height: 300,
      })
    })

    it('lets the centre reach the edge when not restricted to the image', () => {
      const constraints = getImageCropperConstraints({
        imageSize,
        rotation: 0,
        restrictToImage: false,
      })
      expect(moveImageCropperCrop(initial, -5000, 0, constraints).x).toBe(-480)
    })
  })

  describe('rounding and steps', () => {
    it('rounds the edges half up and keeps the value inside the image', () => {
      expect(roundImageCropperCrop({ x: 0.5, y: 1.49, width: 10.2, height: 3 }, imageSize)).toEqual(
        { x: 1, y: 1, width: 10, height: 3 },
      )
      expect(roundImageCropperCrop({ x: 1190.6, y: 0, width: 10, height: 10 }, imageSize)).toEqual({
        x: 1190,
        y: 0,
        width: 10,
        height: 10,
      })
    })

    it('floors the step at one CSS px and the large step at ten', () => {
      expect(getImageCropperStep(1, 10, 1 / 15)).toEqual({ step: 15, largeStep: 150 })
      expect(getImageCropperStep(1, 10, 2)).toEqual({ step: 1, largeStep: 10 })
    })
  })

  describe('the view', () => {
    it('fits the transformed image in the content box at zoom 1', () => {
      const view = getImageCropperView({
        viewport: { width: 400, height: 300, left: 10, top: 10 },
        outputSize: imageSize,
        zoom: 1,
        pan: { x: 50, y: 0 },
        fixedArea: false,
        crop: initial,
        fixedSize: null,
      })
      expect(view.scale).toBeCloseTo(1 / 3)
      expect(view.pan).toEqual({ x: 0, y: 0 })
      expect(view.image.x).toBe(10)
      expect(view.area!.width).toBeCloseTo(320)
    })

    it('keeps a zoomed image from showing more empty Viewport than at zoom 1', () => {
      const viewport = { width: 400, height: 300, left: 0, top: 0 }
      expect(clampImageCropperPan({ x: 1000, y: 1000 }, viewport, imageSize, 2)).toEqual({
        x: 200,
        y: 150,
      })
    })

    it('raises the zoom minimum in fixedArea so the crop fits the image', () => {
      const range = getImageCropperZoomRange({
        fixedArea: true,
        minZoom: 0.1,
        maxZoom: 5,
        fixedSize: { width: 960, height: 640 },
        constraints: free,
        minWidth: 1,
        minHeight: 1,
      })
      expect(range.min).toBeCloseTo(0.8)
    })
  })

  describe('keys', () => {
    it('moves on the arrows, Home, End and the Page keys, physical', () => {
      expect(keyAction({ key: 'ArrowLeft' })).toEqual({ type: 'move', dx: -1, dy: 0 })
      expect(keyAction({ key: 'ArrowDown', shiftKey: true })).toEqual({
        type: 'move',
        dx: 0,
        dy: 10,
      })
      expect(keyAction({ key: 'PageUp' })).toEqual({ type: 'move', dx: 0, dy: -10 })
      expect(keyAction({ key: 'Home' })).toMatchObject({ type: 'move', dy: 0 })
    })

    it('resizes on Alt and the arrows in free mode only', () => {
      expect(keyAction({ key: 'ArrowRight', altKey: true })).toEqual({
        type: 'resize',
        handle: 'right',
        dx: 1,
        dy: 0,
      })
      expect(keyAction({ key: 'ArrowUp', altKey: true, ratio: 2 })).toEqual({
        type: 'resize',
        handle: 'bottom-right',
        dx: -2,
        dy: -1,
      })
      expect(keyAction({ key: 'ArrowRight', altKey: true, fixedArea: true })).toEqual({
        type: 'none',
      })
    })

    it('zooms on + = - _ unless read-only in fixedArea', () => {
      expect(keyAction({ key: '+' })).toEqual({ type: 'zoom', direction: 1 })
      expect(keyAction({ key: '_' })).toEqual({ type: 'zoom', direction: -1 })
      expect(keyAction({ key: '=', readOnly: true })).toEqual({ type: 'zoom', direction: 1 })
      expect(keyAction({ key: '=', readOnly: true, fixedArea: true })).toEqual({ type: 'none' })
    })

    it('handles nothing that changes the value when read-only, and nothing when disabled', () => {
      expect(keyAction({ readOnly: true })).toEqual({ type: 'none' })
      expect(keyAction({ disabled: true, key: '+' })).toEqual({ type: 'none' })
      expect(keyAction({ ctrlKey: true })).toEqual({ type: 'none' })
    })

    it('moves an edge on its own axis only', () => {
      expect(keyAction({ part: 'top', key: 'ArrowUp' })).toEqual({
        type: 'resize',
        handle: 'top',
        dx: 0,
        dy: -1,
      })
      expect(keyAction({ part: 'top', key: 'ArrowLeft' })).toEqual({ type: 'none' })
      expect(keyAction({ part: 'left', key: 'PageUp' })).toEqual({ type: 'none' })
      expect(keyAction({ part: 'bottom', key: 'PageDown' })).toEqual({
        type: 'resize',
        handle: 'bottom',
        dx: 0,
        dy: 10,
      })
    })
  })

  describe('texts', () => {
    it('says the rectangle, then the zoom, rotation and flip only when not default', () => {
      const labels = DEFAULT_IMAGE_CROPPER_LABELS
      const value = { x: 40, y: 12, width: 1200, height: 800 }
      expect(
        getImageCropperValueText({
          value,
          zoom: 1,
          rotation: 0,
          flip: 'none',
          labels,
          locale: 'en-US',
        }),
      ).toBe('1,200 by 800 pixels, 40 pixels from the left, 12 from the top')
      expect(
        getImageCropperValueText({
          value,
          zoom: 1.5,
          rotation: 270,
          flip: 'both',
          labels,
          locale: 'en-US',
        }),
      ).toBe(
        '1,200 by 800 pixels, 40 pixels from the left, 12 from the top, zoom 150 percent, ' +
          'rotated -90 degrees, flipped horizontally and vertically',
      )
    })

    it('formats the numbers with the locale', () => {
      expect(
        getImageCropperValueText({
          value: { x: 0, y: 0, width: 1200, height: 800 },
          zoom: 1,
          rotation: 0,
          flip: 'none',
          labels: DEFAULT_IMAGE_CROPPER_LABELS,
          locale: 'de-DE',
        }),
      ).toBe('1.200 by 800 pixels, 0 pixels from the left, 0 from the top')
    })

    it('ignores an undefined override', () => {
      const labels = getImageCropperLabels({ root: 'Avatar', area: undefined })
      expect(labels.root).toBe('Avatar')
      expect(labels.area).toBe('Crop area')
    })

    it('gives one Status message per cause and skips the reasons the focus speaks', () => {
      const base = {
        value: initial,
        zoom: 2,
        rotation: 90,
        flip: 'none' as const,
        labels: DEFAULT_IMAGE_CROPPER_LABELS,
        locale: 'en-US',
      }
      expect(getImageCropperStatusMessage('zoom', base)).toBe('Zoom 200 percent')
      expect(getImageCropperStatusMessage('rotation', base)).toBe('Rotated 90 degrees')
      expect(getImageCropperStatusMessage('flip', base)).toBe('not flipped')
      expect(isImageCropperStatusReason('keyboard')).toBe(false)
      expect(isImageCropperStatusReason('pinch')).toBe(false)
      expect(isImageCropperStatusReason('wheel')).toBe(true)
    })

    it('warns about a circle with another ratio and a min above its max', () => {
      expect(getImageCropperPropWarnings({ shape: 'circle', aspectRatio: 1 })).toEqual([])
      expect(getImageCropperPropWarnings({ shape: 'circle', aspectRatio: 2 })).toHaveLength(1)
      expect(getImageCropperPropWarnings({ minHeight: 20, maxHeight: 10 })).toHaveLength(1)
      expect(getImageCropperPropWarnings({ aspectRatio: { min: 2, max: 1 } })).toHaveLength(1)
    })
  })

  describe('props', () => {
    const model = getImageCropperModel(state(), options)

    it('names the Root group by the Field label or labels.root', () => {
      const labels = DEFAULT_IMAGE_CROPPER_LABELS
      expect(getImageCropperRootProps({ labels, labelledBy: undefined })).toEqual({
        role: 'group',
        'aria-labelledby': undefined,
        'aria-label': 'Image cropper',
      })
      expect(getImageCropperRootProps({ labels, labelledBy: 'l' })['aria-label']).toBe(undefined)
    })

    it('makes the Area a named slider over x with the shortcuts of the mode', () => {
      const props = getImageCropperAreaProps(model, {
        labels: DEFAULT_IMAGE_CROPPER_LABELS,
        labelledBy: undefined,
        describedBy: 'i',
      })
      expect(props).toMatchObject({
        role: 'slider',
        tabIndex: 0,
        'aria-roledescription': 'crop area',
        'aria-label': 'Crop area',
        'aria-valuemin': 0,
        'aria-valuemax': 240,
        'aria-valuenow': 120,
        'aria-describedby': 'i',
        'aria-keyshortcuts': 'Plus = - _ Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown',
      })
      expect(props['aria-orientation']).toBe(undefined)
      expect(props.style.touchAction).toBe('none')
      const fixed = getImageCropperModel(state(), { ...options, fixedArea: true, disabled: true })
      const fixedProps = getImageCropperAreaProps(fixed, {
        labels: DEFAULT_IMAGE_CROPPER_LABELS,
        labelledBy: 'l',
        describedBy: undefined,
      })
      expect(fixedProps['aria-keyshortcuts']).toBe('Plus = - _')
      expect(fixedProps.tabIndex).toBe(undefined)
      expect(fixedProps['aria-disabled']).toBe(true)
      expect(fixedProps['aria-label']).toBe(undefined)
    })

    it.each([{ position: 'top' }, { position: 'top-left' }] as const)(
      'hides the $position Handle with no role and no tab index',
      ({ position }) => {
        const props = getImageCropperHandleProps(position)
        expect(props['aria-hidden']).toBe(true)
        expect(props.role).toBe(undefined)
        expect(props.tabIndex).toBe(undefined)
        expect(props['aria-label']).toBe(undefined)
        expect(props.style.touchAction).toBe('none')
      },
    )

    it('writes the Viewport variables and its touch-action', () => {
      const props = getImageCropperViewportProps(model)
      expect(props.style).toMatchObject({
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none',
        '--crop-x': '40px',
        '--image-width': '400px',
        '--image-zoom': '1',
        '--image-rotation': '0deg',
      })
      const still = getImageCropperModel(state(), { ...options, pinchZoom: false })
      expect(getImageCropperViewportProps(still).style.touchAction).toBe('pan-y pinch-zoom')
    })

    it('writes the Image style without a transform before ready', () => {
      const before = getImageCropperImageProps(
        getImageCropperModel(state({ viewport: null }), options),
      )
      expect(before.draggable).toBe(false)
      expect(before.style.transform).toBe(undefined)
      expect(before.style.imageOrientation).toBe('from-image')
      expect(before.style.maxWidth).toBe('none')
      expect(getImageCropperImageProps(model).style.transform).toBe(
        'matrix(1, 0, 0, 1, 0, 16.6667)',
      )
    })

    it('hides the Grid and gives it its counts', () => {
      expect(getImageCropperGridProps(3, 4)).toMatchObject({
        'aria-hidden': true,
        style: { '--grid-rows': '3', '--grid-columns': '4', pointerEvents: 'none' },
      })
    })

    it('gives the value before measuring and no Area range', () => {
      const early = getImageCropperModel(
        state({ imageSize: null, viewport: null, loadingStatus: 'idle' }),
        options,
      )
      expect(early.ready).toBe(false)
      expect(early.value).toEqual(initial)
    })
  })

  describe('form value and preview', () => {
    it('serialises the value with the transform in order, empty for null', () => {
      expect(getImageCropperFormValue(null, { rotation: 0, flip: 'none', zoom: 1 })).toBe('')
      expect(getImageCropperFormValue(initial, { rotation: 270, flip: 'vertical', zoom: 2 })).toBe(
        '{"x":120,"y":80,"width":960,"height":640,"rotation":-90,"flip":"vertical","zoom":2}',
      )
    })

    it('places the image in a preview box', () => {
      const style = getImageCropperPreviewStyle(
        { crop: initial, imageSize, rotation: 0, flip: 'none' },
        { width: 96, height: 64 },
      )
      expect(style.width).toBeCloseTo(120)
      expect(style.transform).toBe('matrix(1, 0, 0, 1, -12, -8)')
    })
  })
})
