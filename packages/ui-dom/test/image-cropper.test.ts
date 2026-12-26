// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_IMAGE_CROPPER_LABELS } from '@hamur/ui-core'
import type { ImageCropperCrop, ImageCropperHandlePosition } from '@hamur/ui-core'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import {
  CROP_IMAGE_CIRCLE_JPEG_ERROR,
  CROP_IMAGE_EMPTY_ERROR,
  IMAGE_CROPPER_NOT_LOADED_ERROR,
  ImageCropperController,
  cropImage,
  getCroppedImageSize,
} from '../src'
import type { ImageCropperControllerParams } from '../src'

/**
 * The DOM glue of Image Cropper without a framework. A small adapter holds the props, stubs the
 * image's natural size (1,200 by 800) and the Viewport's box (400 by 300, so 3 image px per CSS
 * px), routes the keys of the Area and the edge Handles to the controller as the adapters do, and
 * plays the application for a controlled value.
 */

const isJSDOM = /jsdom/.test(navigator.userAgent)

const controllers: ImageCropperController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
  resetWarnings()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

interface Options extends Partial<ImageCropperControllerParams> {
  controlled?: boolean
  cancel?: boolean
  loaded?: boolean
  html?: string
}

const EDGES = ['top', 'right', 'bottom', 'left'] as const
const HANDLES: ImageCropperHandlePosition[] = [
  ...EDGES,
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]

function stubBox(element: HTMLElement, width: number, height: number) {
  Object.defineProperty(element, 'clientWidth', { configurable: true, get: () => width })
  Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => height })
}

function stubImage(image: HTMLImageElement, width: number, height: number, complete = true) {
  Object.defineProperty(image, 'naturalWidth', { configurable: true, get: () => width })
  Object.defineProperty(image, 'naturalHeight', { configurable: true, get: () => height })
  Object.defineProperty(image, 'complete', { configurable: true, get: () => complete })
}

function setup(options: Options = {}) {
  const { controlled, cancel, loaded = true, html, ...overrides } = options
  document.body.innerHTML =
    html ??
    '<form id="form"><div id="viewport"><img id="image" alt="Photo" src="photo.png"><div id="area">' +
      HANDLES.map((position) => `<div data-handle="${position}"></div>`).join('') +
      '</div></div><div id="status"></div><input id="input" type="hidden"></form>' +
      '<button id="outside">Outside</button>'
  const viewport = document.getElementById('viewport') as HTMLElement
  const image = document.getElementById('image') as HTMLImageElement
  const area = document.getElementById('area') as HTMLElement
  const status = document.getElementById('status') as HTMLElement
  const input = document.getElementById('input') as HTMLInputElement
  area.tabIndex = 0
  stubBox(viewport, 400, 300)
  stubImage(image, 1200, 800, loaded)
  const handles = Object.fromEntries(
    HANDLES.map((position) => [
      position,
      document.querySelector(`[data-handle="${position}"]`) as HTMLElement,
    ]),
  ) as Record<ImageCropperHandlePosition, HTMLElement>

  const onValueChange = vi.fn((value: ImageCropperCrop | null, details: any) => {
    if (cancel) {
      details.cancel()
      return
    }
    if (controlled) {
      params.value = value
    }
  })
  const onValueCommitted = vi.fn()
  const onZoomChange = vi.fn((zoom: number) => {
    if (params.zoom !== undefined) {
      params.zoom = zoom
    }
  })
  const onRotationChange = vi.fn()
  const onFlipChange = vi.fn()
  const onLoadingStatusChange = vi.fn()
  const params: ImageCropperControllerParams = {
    value: controlled ? null : undefined,
    defaultValue: null,
    zoom: undefined,
    defaultZoom: 1,
    rotation: undefined,
    defaultRotation: 0,
    flip: undefined,
    defaultFlip: 'none',
    src: 'photo.png',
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
    zoomStep: 0.1,
    step: 1,
    largeStep: 10,
    wheelZoom: 'ctrl',
    pinchZoom: true,
    disabled: false,
    readOnly: false,
    labels: DEFAULT_IMAGE_CROPPER_LABELS,
    locale: 'en-US',
    onValueChange,
    onValueCommitted,
    onZoomChange,
    onRotationChange,
    onFlipChange,
    onLoadingStatusChange,
    ...overrides,
  }
  const controller = new ImageCropperController(() => params)
  controllers.push(controller)
  // The adapter re-applies the props after each render; here, after each change it reports.
  controller.subscribe(() => {})
  controller.setViewportElement(viewport)
  controller.setImageElement(image)
  controller.setAreaElement(area)
  controller.setStatusElement(status)
  controller.setInputElement(input)
  HANDLES.forEach((position) => {
    if (handles[position]) {
      controller.setHandleElement(position, handles[position])
    }
  })
  area.addEventListener('keydown', (event) => controller.handleKeyDown(event, 'area'))
  area.addEventListener('keyup', (event) => controller.handleKeyUp(event))
  EDGES.filter((edge) => handles[edge]).forEach((edge) => {
    handles[edge].tabIndex = -1
    handles[edge].addEventListener('keydown', (event) => controller.handleKeyDown(event, edge))
    handles[edge].addEventListener('keyup', (event) => controller.handleKeyUp(event))
  })
  controller.connect()
  controller.update()

  const value = () => controller.getSnapshot().model.value
  const rerender = (next: Partial<ImageCropperControllerParams> = {}) => {
    Object.assign(params, next)
    controller.update()
  }
  const key = (target: HTMLElement, init: KeyboardEventInit) => {
    target.focus()
    const down = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    const prevented = !target.dispatchEvent(down)
    controller.update()
    return prevented
  }
  return {
    controller,
    params,
    viewport,
    image,
    area,
    status,
    input,
    handles,
    value,
    rerender,
    key,
    onValueChange,
    onValueCommitted,
    onZoomChange,
    onRotationChange,
    onFlipChange,
    onLoadingStatusChange,
  }
}

function keyUp(target: HTMLElement, init: KeyboardEventInit) {
  target.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, ...init }))
}

function wheel(target: EventTarget, init: WheelEventInit) {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

function preventReset(event: Event) {
  event.preventDefault()
}

function pointer(
  type: string,
  target: EventTarget,
  init: { clientX: number; clientY: number; pointerId?: number; shiftKey?: boolean },
) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init })
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  return !target.dispatchEvent(event)
}

function reasons(spy: { mock: { calls: any[][] } }) {
  return spy.mock.calls.map((call) => call[1].reason)
}

const initial = { x: 120, y: 80, width: 960, height: 640 }

describe('ImageCropperController', () => {
  describe('initial crop', () => {
    it('reports the 0.8 centred crop with initial once the image and the Viewport are measured', () => {
      const { value, onValueChange, onValueCommitted } = setup()
      expect(value()).toEqual(initial)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const details = onValueChange.mock.calls[0][1]
      expect(details.reason).toBe('initial')
      expect(details.corrected).toBe(false)
      expect(details.imageSize).toEqual({ width: 1200, height: 800 })
      expect(details.outputSize).toEqual({ width: 1200, height: 800 })
      expect(details.percent).toEqual({ x: 10, y: 10, width: 80, height: 80 })
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('honours a locked ratio and a circle', () => {
      expect(setup({ aspectRatio: 1 }).value()).toEqual({ x: 280, y: 80, width: 640, height: 640 })
      expect(setup({ shape: 'circle' }).value()).toEqual({ x: 280, y: 80, width: 640, height: 640 })
    })

    it('keeps a defaultValue inside the image without reporting it', () => {
      const crop = { x: 10, y: 20, width: 300, height: 200 }
      const { value, onValueChange } = setup({ defaultValue: crop })
      expect(value()).toEqual(crop)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('clamps a defaultValue past the image and reports it with initial and corrected', () => {
      const { value, onValueChange } = setup({
        defaultValue: { x: 1100, y: 0, width: 300, height: 200 },
      })
      expect(value()).toEqual({ x: 900, y: 0, width: 300, height: 200 })
      expect(onValueChange.mock.calls[0][1].reason).toBe('initial')
      expect(onValueChange.mock.calls[0][1].corrected).toBe(true)
    })

    it('reports nothing before the image has loaded', () => {
      const { value, onValueChange, onLoadingStatusChange } = setup({ loaded: false })
      expect(value()).toBe(null)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onLoadingStatusChange.mock.calls.map((call) => call[0])).toEqual(['loading'])
    })
  })

  describe('the image', () => {
    it('reports loading then loaded, and error on an error event', () => {
      const { image, onLoadingStatusChange, controller } = setup({ loaded: false })
      stubImage(image, 1200, 800, true)
      image.dispatchEvent(new Event('load'))
      expect(onLoadingStatusChange.mock.calls.map((call) => call[0])).toEqual(['loading', 'loaded'])
      expect(controller.getSnapshot().model.ready).toBe(true)
      image.dispatchEvent(new Event('error'))
      expect(onLoadingStatusChange).toHaveBeenLastCalledWith('error')
      expect(controller.getSnapshot().model.ready).toBe(false)
    })

    it('announces the error at once and a load still pending after 500 ms', () => {
      vi.useFakeTimers()
      const { image, status } = setup({ loaded: false })
      vi.advanceTimersByTime(499)
      expect(status.textContent).toBe('')
      vi.advanceTimersByTime(1)
      expect(status.textContent).toBe('Loading image')
      image.dispatchEvent(new Event('error'))
      expect(status.textContent).toBe('The image could not be loaded')
    })

    it('creates one object URL for a Blob and revokes it on a src change and on dispose', () => {
      const create = vi.fn(() => 'blob:one')
      const revoke = vi.fn()
      Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
      const blob = new Blob(['x'], { type: 'image/png' })
      const { controller, rerender } = setup({ src: blob })
      expect(create).toHaveBeenCalledTimes(1)
      expect(controller.getSnapshot().src).toBe('blob:one')
      rerender()
      expect(create).toHaveBeenCalledTimes(1)
      rerender({ src: 'other.png' })
      expect(revoke).toHaveBeenCalledWith('blob:one')
      expect(controller.getSnapshot().src).toBe('other.png')
      rerender({ src: new Blob(['y']) })
      create.mockReturnValue('blob:two')
      controller.dispose()
      expect(revoke).toHaveBeenCalledTimes(2)
    })

    it('creates no object URL for a string src', () => {
      const create = vi.fn(() => 'blob:one')
      Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() })
      setup()
      expect(create).not.toHaveBeenCalled()
    })

    it('returns uncontrolled state to its defaults with image-change when the src changes', () => {
      const { image, rerender, value, onValueChange, area, key, onZoomChange } = setup()
      key(area, { key: 'ArrowRight', shiftKey: true })
      key(area, { key: '+' })
      expect(value()).toEqual({ ...initial, x: 150 })
      onValueChange.mockClear()
      onZoomChange.mockClear()
      rerender({ src: 'next.png' })
      image.dispatchEvent(new Event('load'))
      expect(value()).toEqual(initial)
      expect(reasons(onValueChange)).toEqual(['image-change'])
      expect(onZoomChange).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ reason: 'image-change' }),
      )
    })

    it('keeps a controlled value across a src change', () => {
      const { image, rerender, value, onValueChange } = setup({ controlled: true })
      rerender({ value: { x: 0, y: 0, width: 600, height: 400 } })
      onValueChange.mockClear()
      rerender({ src: 'next.png' })
      image.dispatchEvent(new Event('load'))
      expect(value()).toEqual({ x: 0, y: 0, width: 600, height: 400 })
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('keys on the Area', () => {
    it('moves by the step floored at one CSS px, and Shift by the large step', () => {
      const { area, key, value, onValueChange } = setup()
      onValueChange.mockClear()
      expect(key(area, { key: 'ArrowRight' })).toBe(true)
      expect(value()).toEqual({ ...initial, x: 123 })
      key(area, { key: 'ArrowDown', shiftKey: true })
      expect(value()).toEqual({ ...initial, x: 123, y: 110 })
      key(area, { key: 'PageUp' })
      expect(value()).toEqual({ ...initial, x: 123, y: 80 })
      key(area, { key: 'End' })
      expect(value()).toEqual({ ...initial, x: 240, y: 80 })
      key(area, { key: 'Home' })
      expect(value()).toEqual({ ...initial, x: 0, y: 80 })
      expect(new Set(reasons(onValueChange))).toEqual(new Set(['keyboard']))
    })

    it('prevents a key at a bound and reports nothing', () => {
      const { area, key, onValueChange, onValueCommitted } = setup({
        defaultValue: { x: 0, y: 0, width: 300, height: 200 },
      })
      expect(key(area, { key: 'ArrowLeft' })).toBe(true)
      keyUp(area, { key: 'ArrowLeft' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('ignores a key that bubbled from a Handle and a key with Ctrl or Meta', () => {
      const { area, handles, key, value } = setup()
      area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      expect(value()).toEqual({ ...initial, x: 123 })
      handles['top-left'].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
      expect(key(area, { key: 'ArrowRight', ctrlKey: true })).toBe(false)
      expect(value()).toEqual({ ...initial, x: 123 })
    })

    it('resizes with Alt and the arrows, anchored at the top-left', () => {
      const { area, key, value } = setup()
      expect(key(area, { key: 'ArrowLeft', altKey: true })).toBe(true)
      expect(value()).toEqual({ ...initial, width: 957 })
      key(area, { key: 'ArrowUp', altKey: true, shiftKey: true })
      expect(value()).toEqual({ ...initial, width: 957, height: 610 })
    })

    it('resizes both sides with a locked ratio', () => {
      const { area, key, value } = setup({ aspectRatio: 1 })
      key(area, { key: 'ArrowLeft', altKey: true })
      expect(value()).toEqual({ x: 280, y: 80, width: 637, height: 637 })
    })

    it('zooms with + and - about the Area without changing the value in free mode', () => {
      const { area, key, value, onZoomChange, onValueChange, controller } = setup()
      onValueChange.mockClear()
      expect(key(area, { key: '=' })).toBe(true)
      expect(onZoomChange).toHaveBeenLastCalledWith(
        1.1,
        expect.objectContaining({ reason: 'keyboard' }),
      )
      expect(controller.getSnapshot().model.state.zoom).toBe(1.1)
      key(area, { key: '_' })
      expect(controller.getSnapshot().model.state.zoom).toBe(1)
      expect(key(area, { key: '-' })).toBe(true)
      expect(onZoomChange).toHaveBeenCalledTimes(2)
      expect(value()).toEqual(initial)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('changes the value with the zoom in fixedArea and leaves Alt and the arrows alone', () => {
      const { area, key, value, onValueChange } = setup({ fixedArea: true })
      expect(value()).toEqual(initial)
      onValueChange.mockClear()
      key(area, { key: '+' })
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(value()!.width).toBe(872)
      expect(key(area, { key: 'ArrowRight', altKey: true })).toBe(false)
    })

    it('does not prevent the value keys when read-only, and still zooms in free mode', () => {
      const { area, key, value, controller } = setup({ readOnly: true })
      expect(key(area, { key: 'ArrowRight' })).toBe(false)
      expect(key(area, { key: 'ArrowRight', altKey: true })).toBe(false)
      expect(value()).toEqual(initial)
      expect(key(area, { key: '+' })).toBe(true)
      expect(controller.getSnapshot().model.state.zoom).toBe(1.1)
    })

    it('does not zoom when read-only in fixedArea', () => {
      const { area, key } = setup({ readOnly: true, fixedArea: true })
      expect(key(area, { key: '+' })).toBe(false)
    })

    it('handles no key when disabled', () => {
      const { area, key, value } = setup({ disabled: true })
      expect(key(area, { key: 'ArrowRight' })).toBe(false)
      expect(value()).toEqual(initial)
    })

    it('moves the crop physically in a right-to-left document', () => {
      document.documentElement.dir = 'rtl'
      const { area, key, value } = setup()
      key(area, { key: 'ArrowLeft' })
      expect(value()).toEqual({ ...initial, x: 117 })
      document.documentElement.dir = ''
    })
  })

  describe('keys on the edge Handles', () => {
    it('moves that edge on its axis and leaves the other arrows alone', () => {
      const { handles, key, value } = setup()
      expect(key(handles.top, { key: 'ArrowUp' })).toBe(true)
      expect(value()).toEqual({ x: 120, y: 77, width: 960, height: 643 })
      expect(key(handles.top, { key: 'ArrowLeft' })).toBe(false)
      key(handles.right, { key: 'End' })
      expect(value()).toEqual({ x: 120, y: 77, width: 1080, height: 643 })
      key(handles.bottom, { key: 'PageDown' })
      expect(value()).toEqual({ x: 120, y: 77, width: 1080, height: 673 })
      expect(key(handles.left, { key: 'PageDown' })).toBe(false)
    })

    it('gives each edge the range it can reach', () => {
      const { controller } = setup()
      const { edges } = controller.getSnapshot().model
      expect(edges!.top).toEqual({ now: 80, min: 0, max: 648, size: 640 })
      expect(edges!.right).toEqual({ now: 1080, min: 192, max: 1200, size: 960 })
    })
  })

  describe('commit', () => {
    it('commits once on the keyup of held keys', () => {
      const { area, key, onValueChange, onValueCommitted } = setup()
      onValueChange.mockClear()
      key(area, { key: 'ArrowRight' })
      key(area, { key: 'ArrowRight' })
      key(area, { key: 'ArrowRight' })
      expect(onValueChange).toHaveBeenCalledTimes(3)
      expect(onValueCommitted).not.toHaveBeenCalled()
      keyUp(area, { key: 'ArrowRight' })
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(onValueCommitted.mock.calls[0][0]).toEqual({ ...initial, x: 129 })
      expect(onValueCommitted.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('commits after 300 ms without a keyup, and on blur', () => {
      vi.useFakeTimers()
      const { area, key, onValueCommitted } = setup()
      key(area, { key: 'ArrowRight' })
      vi.advanceTimersByTime(299)
      expect(onValueCommitted).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      key(area, { key: 'ArrowRight' })
      ;(document.getElementById('outside') as HTMLElement).focus()
      expect(onValueCommitted).toHaveBeenCalledTimes(2)
    })
  })

  describe('pointer', () => {
    it('moves the crop on an Area drag and commits once on pointerup', () => {
      const { area, value, onValueChange, onValueCommitted, controller } = setup()
      onValueChange.mockClear()
      pointer('pointerdown', area, { clientX: 100, clientY: 100 })
      expect(document.activeElement).toBe(area)
      expect(controller.getSnapshot().model.state.gesture).toBe('move')
      pointer('pointermove', area, { clientX: 130, clientY: 100 })
      expect(value()).toEqual({ ...initial, x: 210 })
      pointer('pointermove', area, { clientX: 200, clientY: 100 })
      expect(value()).toEqual({ ...initial, x: 240 })
      pointer('pointerup', area, { clientX: 200, clientY: 100 })
      expect(new Set(reasons(onValueChange))).toEqual(new Set(['drag']))
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(controller.getSnapshot().model.state.gesture).toBe(null)
    })

    it('resizes from a corner with the opposite corner anchored', () => {
      const { handles, value, controller } = setup()
      pointer('pointerdown', handles['bottom-right'], { clientX: 360, clientY: 256 })
      expect(controller.getSnapshot().model.state.gesture).toBe('resize')
      pointer('pointermove', handles['bottom-right'], { clientX: 330, clientY: 236 })
      expect(value()).toEqual({ x: 120, y: 80, width: 870, height: 580 })
      pointer('pointerup', handles['bottom-right'], { clientX: 330, clientY: 236 })
    })

    it('focuses the Area for a press on an edge or a corner Handle', () => {
      const { handles, area } = setup()
      ;(document.getElementById('outside') as HTMLElement).focus()
      pointer('pointerdown', handles.left, { clientX: 40, clientY: 150 })
      expect(document.activeElement).toBe(area)
      pointer('pointerup', handles.left, { clientX: 40, clientY: 150 })
      ;(document.getElementById('outside') as HTMLElement).focus()
      pointer('pointerdown', handles['top-left'], { clientX: 40, clientY: 43 })
      expect(document.activeElement).toBe(area)
      pointer('pointerup', handles['top-left'], { clientX: 40, clientY: 43 })
    })

    it('restores the value on Escape with escape-key and stops the Escape', () => {
      const { area, value, onValueChange, onValueCommitted } = setup()
      const outer = vi.fn()
      document.addEventListener('keydown', outer)
      pointer('pointerdown', area, { clientX: 100, clientY: 100 })
      pointer('pointermove', area, { clientX: 130, clientY: 100 })
      onValueChange.mockClear()
      const escape = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      })
      area.dispatchEvent(escape)
      expect(escape.defaultPrevented).toBe(true)
      expect(outer).not.toHaveBeenCalled()
      expect(value()).toEqual(initial)
      expect(reasons(onValueChange)).toEqual(['escape-key'])
      pointer('pointerup', area, { clientX: 130, clientY: 100 })
      expect(onValueCommitted).not.toHaveBeenCalled()
      const later = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      area.dispatchEvent(later)
      expect(later.defaultPrevented).toBe(false)
      expect(outer).toHaveBeenCalledTimes(1)
      document.removeEventListener('keydown', outer)
    })

    it('restores the value on pointercancel with none', () => {
      const { area, value, onValueChange } = setup()
      pointer('pointerdown', area, { clientX: 100, clientY: 100 })
      pointer('pointermove', area, { clientX: 130, clientY: 100 })
      onValueChange.mockClear()
      pointer('pointercancel', area, { clientX: 130, clientY: 100 })
      expect(value()).toEqual(initial)
      expect(reasons(onValueChange)).toEqual(['none'])
    })

    it('centres the crop on a click on the Viewport with track-press, and not past 4 px', () => {
      const { viewport, value, onValueChange, onValueCommitted } = setup()
      onValueChange.mockClear()
      pointer('pointerdown', viewport, { clientX: 300, clientY: 150 })
      pointer('pointermove', viewport, { clientX: 304, clientY: 150 })
      pointer('pointerup', viewport, { clientX: 304, clientY: 150 })
      expect(onValueChange).not.toHaveBeenCalled()
      pointer('pointerdown', viewport, { clientX: 300, clientY: 150 })
      pointer('pointerup', viewport, { clientX: 301, clientY: 150 })
      expect(value()).toEqual({ ...initial, x: 240 })
      expect(reasons(onValueChange)).toEqual(['track-press'])
      expect(onValueCommitted.mock.calls[0][1].reason).toBe('track-press')
    })

    it('pans the image in fixedArea and moves the value the other way', () => {
      const { viewport, value, controller } = setup({ fixedArea: true })
      pointer('pointerdown', viewport, { clientX: 200, clientY: 150 })
      pointer('pointermove', viewport, { clientX: 190, clientY: 150 })
      expect(controller.getSnapshot().model.state.gesture).toBe('pan')
      expect(value()).toEqual({ ...initial, x: 150 })
      pointer('pointerup', viewport, { clientX: 190, clientY: 150 })
    })

    it('pans the view when zoomed in free mode without changing the value', () => {
      const { viewport, area, key, value, controller, onValueChange } = setup()
      key(area, { key: '+' })
      onValueChange.mockClear()
      const before = controller.getSnapshot().model.view!.origin
      pointer('pointerdown', viewport, { clientX: 10, clientY: 10 })
      pointer('pointermove', viewport, { clientX: 20, clientY: 10 })
      expect(controller.getSnapshot().model.view!.origin.x).toBeCloseTo(before.x + 10)
      pointer('pointerup', viewport, { clientX: 20, clientY: 10 })
      expect(value()).toEqual(initial)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('starts no gesture when disabled or for a secondary button', () => {
      const { area, value } = setup({ disabled: true })
      pointer('pointerdown', area, { clientX: 100, clientY: 100 })
      pointer('pointermove', area, { clientX: 130, clientY: 100 })
      expect(value()).toEqual(initial)
    })

    it('prevents a native image drag', () => {
      const { image } = setup()
      const drag = new Event('dragstart', { bubbles: true, cancelable: true })
      image.dispatchEvent(drag)
      expect(drag.defaultPrevented).toBe(true)
    })
  })

  describe('pinch', () => {
    it('zooms about the midpoint with pinch and restores a drag a second pointer cancels', () => {
      const { area, viewport, value, onValueChange, controller } = setup({ fixedArea: true })
      pointer('pointerdown', area, { clientX: 150, clientY: 150, pointerId: 1 })
      pointer('pointermove', area, { clientX: 140, clientY: 150, pointerId: 1 })
      onValueChange.mockClear()
      pointer('pointerdown', viewport, { clientX: 250, clientY: 150, pointerId: 2 })
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(value()).toEqual(initial)
      expect(controller.getSnapshot().model.state.gesture).toBe('pinch')
      pointer('pointermove', viewport, { clientX: 300, clientY: 150, pointerId: 2 })
      expect(controller.getSnapshot().model.state.zoom).toBeGreaterThan(1)
      expect(reasons(onValueChange).at(-1)).toBe('pinch')
    })

    it('ignores a foreign cancel and drops the pending commit on disable', () => {
      vi.useFakeTimers()
      const { viewport, controller, rerender, onValueCommitted } = setup()
      const first = { clientX: 150, clientY: 150, pointerId: 1 }
      const second = { ...first, clientX: 250, pointerId: 2 }
      pointer('pointerdown', viewport, first)
      pointer('pointerdown', viewport, second)
      pointer('pointercancel', viewport, { ...first, pointerId: 3 })
      expect(controller.getSnapshot().model.state.gesture).toBe('pinch')
      pointer('pointermove', viewport, { ...second, clientX: 300 })
      rerender({ disabled: true })
      rerender({ disabled: false })
      expect(controller.getSnapshot().model.state.gesture).toBeNull()
      pointer('pointerup', viewport, second)
      vi.advanceTimersByTime(301)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('commits 300 ms after the pinch ends', () => {
      vi.useFakeTimers()
      const { viewport, onValueCommitted } = setup({ fixedArea: true })
      pointer('pointerdown', viewport, { clientX: 150, clientY: 150, pointerId: 1 })
      pointer('pointerdown', viewport, { clientX: 250, clientY: 150, pointerId: 2 })
      pointer('pointermove', viewport, { clientX: 300, clientY: 150, pointerId: 2 })
      pointer('pointerup', viewport, { clientX: 300, clientY: 150, pointerId: 2 })
      pointer('pointerup', viewport, { clientX: 150, clientY: 150, pointerId: 1 })
      expect(onValueCommitted).not.toHaveBeenCalled()
      vi.advanceTimersByTime(300)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(onValueCommitted.mock.calls[0][1].reason).toBe('pinch')
    })
  })

  describe('wheel', () => {
    it('lets a plain wheel scroll and zooms on Ctrl or Meta', () => {
      const { viewport, controller, onZoomChange } = setup()
      expect(wheel(viewport, { deltaY: -100 })).toBe(false)
      expect(onZoomChange).not.toHaveBeenCalled()
      expect(wheel(viewport, { deltaY: -100, ctrlKey: true })).toBe(true)
      expect(controller.getSnapshot().model.state.zoom).toBeCloseTo(1.1)
      expect(wheel(viewport, { deltaY: -100, metaKey: true })).toBe(true)
      expect(onZoomChange.mock.calls[0][1].reason).toBe('wheel')
    })

    it('zooms on any wheel with always and on none with never', () => {
      expect(wheel(setup({ wheelZoom: 'always' }).viewport, { deltaY: -100 })).toBe(true)
      expect(wheel(setup({ wheelZoom: 'never' }).viewport, { deltaY: -100, ctrlKey: true })).toBe(
        false,
      )
    })

    it('takes a Ctrl wheel at the zoom limit too, and leaves a plain one to the page', () => {
      const { viewport, onZoomChange } = setup({ wheelZoom: 'always' })
      expect(wheel(viewport, { deltaY: 100 })).toBe(false)
      expect(wheel(viewport, { deltaY: 100, ctrlKey: true })).toBe(true)
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('leaves a horizontal wheel to the browser with Ctrl or Meta too', () => {
      const { viewport, onZoomChange } = setup()
      expect(wheel(viewport, { deltaX: 100, deltaY: 0, ctrlKey: true })).toBe(false)
      expect(wheel(viewport, { deltaX: 100, deltaY: 0, metaKey: true })).toBe(false)
      expect(onZoomChange).not.toHaveBeenCalled()
    })

    it('reads a line delta as 16 px', () => {
      const { viewport, controller } = setup()
      wheel(viewport, { deltaY: -1, deltaMode: 1, ctrlKey: true })
      expect(controller.getSnapshot().model.state.zoom).toBeCloseTo(1.1 ** 0.16)
    })

    it('commits 300 ms after the last wheel when the value changed', () => {
      vi.useFakeTimers()
      const { viewport, onValueCommitted } = setup({ fixedArea: true })
      wheel(viewport, { deltaY: -100, ctrlKey: true, clientX: 200, clientY: 150 })
      vi.advanceTimersByTime(200)
      wheel(viewport, { deltaY: -100, ctrlKey: true, clientX: 200, clientY: 150 })
      vi.advanceTimersByTime(299)
      expect(onValueCommitted).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(onValueCommitted.mock.calls[0][1].reason).toBe('wheel')
    })
  })

  describe('controlled state', () => {
    it('does not change the value until the prop does, and keeps it on cancel', () => {
      const { area, key, value, params, controller } = setup({ controlled: true })
      expect(value()).toEqual(initial)
      params.onValueChange = vi.fn()
      key(area, { key: 'ArrowRight' })
      expect(value()).toEqual(initial)
      controller.update()
      expect(value()).toEqual(initial)
      const canceled = setup({ cancel: true, defaultValue: initial })
      canceled.key(canceled.area, { key: 'ArrowRight' })
      expect(canceled.value()).toEqual(initial)
    })

    it('does not report the application its own value, zoom, rotation or flip', () => {
      const { rerender, onValueChange, onZoomChange, onRotationChange, onFlipChange, value } =
        setup({ controlled: true, zoom: 1 })
      onValueChange.mockClear()
      rerender({ value: { x: 0, y: 0, width: 300, height: 200 } })
      expect(value()).toEqual({ x: 0, y: 0, width: 300, height: 200 })
      rerender({ zoom: 2 })
      rerender({ rotation: 0, flip: 'none' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onZoomChange).not.toHaveBeenCalled()
      expect(onRotationChange).not.toHaveBeenCalled()
      expect(onFlipChange).not.toHaveBeenCalled()
    })

    it('reports a clamped value with corrected', () => {
      const { rerender, onValueChange, value } = setup({ controlled: true })
      onValueChange.mockClear()
      rerender({ value: { x: 1100, y: 0, width: 300, height: 200 } })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ x: 900, y: 0, width: 300, height: 200 })
      expect(onValueChange.mock.calls[0][1].corrected).toBe(true)
      expect(value()).toEqual({ x: 900, y: 0, width: 300, height: 200 })
    })

    it('reports transform-change with the centre kept when the rotation changes', () => {
      const { rerender, onValueChange, value } = setup({
        defaultValue: { x: 0, y: 0, width: 200, height: 100 },
        rotation: 0,
      })
      rerender({ rotation: 90 })
      expect(reasons(onValueChange)).toEqual(['transform-change'])
      expect(value()).toEqual({ x: 600, y: 50, width: 200, height: 100 })
      expect(onValueChange.mock.calls[0][1].outputSize).toEqual({ width: 800, height: 1200 })
    })

    it('moves the zoom with a value prop in fixedArea, reported with none', () => {
      const { rerender, onZoomChange } = setup({ controlled: true, fixedArea: true })
      rerender({ value: { x: 0, y: 0, width: 480, height: 320 } })
      expect(onZoomChange).toHaveBeenCalledWith(2, expect.objectContaining({ reason: 'none' }))
    })
  })

  describe('Status', () => {
    it('announces a zoom, rotation and flip from the props after 500 ms, once', () => {
      vi.useFakeTimers()
      const { rerender, status } = setup({ zoom: 1, rotation: 0, flip: 'none' })
      rerender({ zoom: 2 })
      vi.advanceTimersByTime(499)
      expect(status.textContent).toBe('')
      vi.advanceTimersByTime(1)
      expect(status.textContent).toBe('Zoom 200 percent')
      rerender({ rotation: 90 })
      vi.advanceTimersByTime(500)
      expect(status.textContent).toBe('Rotated 90 degrees')
      rerender({ flip: 'horizontal' })
      vi.advanceTimersByTime(500)
      expect(status.textContent).toBe('flipped horizontally')
    })

    it('does not announce a change made with the keys', () => {
      vi.useFakeTimers()
      const { area, key, status } = setup()
      vi.advanceTimersByTime(500)
      status.textContent = ''
      key(area, { key: 'ArrowRight' })
      key(area, { key: '+' })
      vi.advanceTimersByTime(1000)
      expect(status.textContent).toBe('')
    })
  })

  describe('form reset', () => {
    // In a browser the image, which has no file, fails while the reset is awaited.
    it.skipIf(!isJSDOM)(
      'restores the defaults with form-reset unless the reset is prevented',
      async () => {
        const { area, key, value, onValueChange } = setup()
        const form = document.getElementById('form') as HTMLFormElement
        key(area, { key: 'ArrowRight' })
        onValueChange.mockClear()
        form.addEventListener('reset', preventReset)
        form.reset()
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(onValueChange).not.toHaveBeenCalled()
        form.removeEventListener('reset', preventReset)
        form.reset()
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(value()).toEqual(initial)
        expect(reasons(onValueChange)).toEqual(['form-reset'])
      },
    )
  })

  describe('actions', () => {
    it('sets the value and resets with imperative-action', () => {
      const { controller, value, onValueChange } = setup()
      onValueChange.mockClear()
      controller.actions.setValue({ x: 0, y: 0, width: 100, height: 100 })
      expect(value()).toEqual({ x: 0, y: 0, width: 100, height: 100 })
      controller.actions.reset()
      expect(value()).toEqual(initial)
      expect(reasons(onValueChange)).toEqual(['imperative-action', 'imperative-action'])
    })

    it('gives the details, null before the image is measured', () => {
      expect(setup({ loaded: false }).controller.actions.getDetails()).toBe(null)
      const details = setup().controller.actions.getDetails()!
      expect(details.crop).toEqual(initial)
      expect(details.rotation).toBe(0)
      expect(details.flip).toBe('none')
    })

    it('rejects toBlob before the image has loaded', async () => {
      const { controller } = setup({ loaded: false })
      await expect(controller.actions.toBlob()).rejects.toThrow(IMAGE_CROPPER_NOT_LOADED_ERROR)
    })
  })

  describe('development warnings', () => {
    it('warns about an image without alt and a circle with another ratio', () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      setup({
        shape: 'circle',
        aspectRatio: 2,
        html: '<div id="viewport"><img id="image" src="photo.png"><div id="area"></div></div><div id="status"></div><input id="input">',
      })
      const messages = spy.mock.calls.map((call) => String(call[0]))
      expect(messages.some((message) => message.includes('has no `alt`'))).toBe(true)
      expect(messages.some((message) => message.includes('`shape="circle"`'))).toBe(true)
    })
  })
})

describe('cropImage', () => {
  it('rejects a null or empty value', async () => {
    await expect(cropImage('photo.png', { value: null })).rejects.toThrow(CROP_IMAGE_EMPTY_ERROR)
    await expect(
      cropImage('photo.png', { value: { x: 0, y: 0, width: 0, height: 10 } }),
    ).rejects.toThrow(CROP_IMAGE_EMPTY_ERROR)
  })

  it('rejects a circle as JPEG without a background', async () => {
    await expect(
      cropImage('photo.png', {
        value: { x: 0, y: 0, width: 10, height: 10 },
        shape: 'circle',
        type: 'image/jpeg',
      }),
    ).rejects.toThrow(CROP_IMAGE_CIRCLE_JPEG_ERROR)
  })

  it('rejects with the abort reason of an aborted signal', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(
      cropImage('photo.png', {
        value: { x: 0, y: 0, width: 10, height: 10 },
        signal: controller.signal,
      }),
    ).rejects.toHaveProperty('name', 'AbortError')
  })

  it.each([
    { width: 400, height: 1 },
    { width: 1, height: 400 },
  ])('caps the output area for a $width by $height crop', ({ width, height }) => {
    const size = getCroppedImageSize({ x: 0, y: 0, width, height }, { maxArea: 100 })
    expect(size.width * size.height).toBe(100)
    expect(Math.min(size.width, size.height)).toBe(1)
  })

  it('scales the output down to maxWidth, maxHeight and maxArea keeping the ratio', () => {
    const value = { x: 0, y: 0, width: 6000, height: 4000 }
    expect(getCroppedImageSize(value)).toEqual({ width: 5017, height: 3344 })
    expect(getCroppedImageSize(value, { maxWidth: 600 })).toEqual({ width: 600, height: 400 })
    expect(getCroppedImageSize(value, { maxHeight: 100 })).toEqual({ width: 150, height: 100 })
    expect(getCroppedImageSize({ x: 0, y: 0, width: 300, height: 1 }, { maxWidth: 10 })).toEqual({
      width: 10,
      height: 1,
    })
    expect(getCroppedImageSize({ x: 0, y: 0, width: 5000, height: 4000 })).toEqual({
      width: 4579,
      height: 3663,
    })
  })
})
