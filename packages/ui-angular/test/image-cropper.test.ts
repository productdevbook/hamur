import { Component, signal } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ImageCropperCrop } from '@hamur/ui-core'
import { Field } from '../src/field'
import { ImageCropper } from '../src/image-cropper'
import type { ImageCropperRootActions } from '../src/image-cropper'
import { act, fireEvent, flush, render, screen } from './helpers'

const restores: Array<() => void> = []

function stub(target: object, key: string, get: (this: any) => unknown) {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, get })
  restores.push(() => {
    if (previous) {
      Object.defineProperty(target, key, previous)
    } else {
      Reflect.deleteProperty(target, key)
    }
  })
}

afterEach(() => {
  restores.splice(0).forEach((restore) => restore())
})

const isViewport = (node: Element) => node.getAttribute('data-testid') === 'viewport'

/**
 * jsdom has no layout and no `ResizeObserver`: the Viewport is 400 by 300 from the start, and the
 * 1,200 by 800 image loads when `load()` fires its event.
 */
function stubLayout() {
  const element = Element.prototype
  const clientWidth = Object.getOwnPropertyDescriptor(element, 'clientWidth')!.get!
  const clientHeight = Object.getOwnPropertyDescriptor(element, 'clientHeight')!.get!
  stub(element, 'clientWidth', function () {
    return isViewport(this) ? 400 : clientWidth.call(this)
  })
  stub(element, 'clientHeight', function () {
    return isViewport(this) ? 300 : clientHeight.call(this)
  })
}

async function load() {
  const image = screen.getByTestId('image') as HTMLImageElement
  stub(image, 'naturalWidth', () => 1200)
  stub(image, 'naturalHeight', () => 800)
  stub(image, 'complete', () => true)
  await act(() => image.dispatchEvent(new Event('load')))
  await flush()
}

const INITIAL = { x: 120, y: 80, width: 960, height: 640 }

describe('ImageCropper smoke', () => {
  it('renders the parts, mounts the Area once measured, moves on keys and submits the JSON', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const onLoadingStatusChange = vi.fn()
    @Component({
      imports: [ImageCropper, Field],
      template: `<form data-testid="form">
        <div hamurFieldRoot name="avatar">
          <label hamurFieldLabel data-testid="label">Avatar</label>
          <div
            hamurImageCropperRoot
            data-testid="root"
            (valueChange)="onValueChange($event)"
            (valueCommitted)="onValueCommitted($event)"
          >
            <div hamurImageCropperViewport data-testid="viewport">
              <img
                hamurImageCropperImage
                data-testid="image"
                src="/photo.png"
                alt="A photo"
                crossOrigin="anonymous"
                (loadingStatusChange)="onLoadingStatusChange($event)"
              />
              <div hamurImageCropperArea data-testid="area">
                <div hamurImageCropperGrid data-testid="grid" rows="2"></div>
                <div hamurImageCropperHandle position="top" data-testid="top"></div>
                <div hamurImageCropperHandle position="top-left" data-testid="top-left"></div>
              </div>
            </div>
            <div hamurImageCropperStatus data-testid="status"></div>
          </div>
        </div>
      </form>`,
    })
    class Host {
      onValueChange = onValueChange
      onValueCommitted = onValueCommitted
      onLoadingStatusChange = onLoadingStatusChange
    }
    stubLayout()
    await render(Host)
    const root = screen.getByTestId('root')
    const image = screen.getByTestId('image')
    const label = screen.getByTestId('label')

    expect(root).toHaveAttribute('role', 'group')
    expect(root).toHaveAttribute('aria-labelledby', label.id)
    expect(root).toHaveAttribute('data-loading')
    expect(root).not.toHaveAttribute('baseimagecropperroot')
    expect(image).toHaveAttribute('src', '/photo.png')
    expect(image).toHaveAttribute('crossorigin', 'anonymous')
    expect(image).toHaveAttribute('draggable', 'false')
    expect(screen.getByTestId('status')).toHaveAttribute('role', 'status')
    expect(screen.queryByTestId('area')).toBe(null)
    expect(onLoadingStatusChange.mock.calls.map((call) => call[0])).toEqual(['loading'])
    const hidden = root.nextElementSibling as HTMLInputElement
    expect(hidden.type).toBe('hidden')
    expect(hidden.name).toBe('avatar')
    expect(hidden.value).toBe('')

    await load()
    expect(onLoadingStatusChange.mock.lastCall![0]).toBe('loaded')
    expect(root).toHaveAttribute('data-ready')
    expect(root).toHaveAttribute('data-filled')
    expect(onValueChange.mock.lastCall![0].value).toEqual(INITIAL)
    expect(onValueChange.mock.lastCall![0].details.reason).toBe('initial')

    const area = screen.getByTestId('area')
    expect(area).toHaveAttribute('role', 'slider')
    expect(area).toHaveAttribute('aria-labelledby', label.id)
    expect(area).toHaveAttribute('aria-valuenow', '120')
    expect(area.lastElementChild!.textContent).toBe(
      'Arrow keys move the crop. Alt and arrow keys resize it. Plus and minus zoom.',
    )
    expect(area.getAttribute('aria-describedby')).toBe(area.lastElementChild!.id)
    expect(screen.getByTestId('grid')).toHaveAttribute('data-rows', '2')
    expect(screen.getByTestId('top')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('top')).not.toHaveAttribute('role')
    expect(screen.getByTestId('top')).not.toHaveAttribute('tabindex')
    expect(screen.getByTestId('top-left')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('top-left')).not.toHaveAttribute('tabindex')

    area.focus()
    const notPrevented = await fireEvent.keyDown(area, { key: 'ArrowRight' })
    expect(notPrevented).toBe(false)
    await fireEvent.keyUp(area, { key: 'ArrowRight' })
    expect(onValueChange.mock.lastCall![0].value).toEqual({ ...INITIAL, x: 123 })
    expect(onValueChange.mock.lastCall![0].details.reason).toBe('keyboard')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(area).toHaveAttribute('aria-valuenow', '123')
    expect(JSON.parse(hidden.value)).toEqual({
      ...INITIAL,
      x: 123,
      rotation: 0,
      flip: 'none',
      zoom: 1,
    })
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('avatar')).toBe(
      hidden.value,
    )
  })

  it('follows controlled value, zoom, rotation and flip, and exposes the actions', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div
        hamurImageCropperRoot
        data-testid="root"
        [actionsRef]="actionsRef"
        [value]="value()"
        [zoom]="zoom()"
        [rotation]="rotation()"
        [flip]="flip()"
        (valueChange)="value.set($event.value)"
        (zoomChange)="zoom.set($event.zoom)"
        (rotationChange)="rotation.set($event.rotation)"
        (flipChange)="flip.set($event.flip)"
      >
        <div hamurImageCropperViewport data-testid="viewport">
          <img hamurImageCropperImage data-testid="image" src="/photo.png" alt="" />
          <div hamurImageCropperArea data-testid="area">
            <div hamurImageCropperHandle position="top" data-testid="top"></div>
          </div>
        </div>
      </div>`,
    })
    class Host {
      actionsRef: { current: ImageCropperRootActions | null } = { current: null }
      value = signal<ImageCropperCrop | null>(null)
      zoom = signal(1)
      rotation = signal(0)
      flip = signal<'none' | 'horizontal' | 'vertical' | 'both'>('none')
    }
    stubLayout()
    const { component } = await render(Host)
    const actions = component.actionsRef.current!
    expect(actions.getDetails()).toBe(null)
    await expect(actions.toBlob()).rejects.toThrow(
      'Base UI: ImageCropper cannot export before its image has loaded.',
    )

    await load()
    const root = screen.getByTestId('root')
    expect(root).not.toHaveAttribute('data-fixed')
    expect(screen.getByTestId('top')).toHaveAttribute('data-position', 'top')
    expect(screen.getByTestId('area')).toHaveAttribute('aria-valuenow', '120')
    expect(component.value()).toEqual(INITIAL)

    component.rotation.set(90)
    await flush()
    expect(actions.getDetails()!.rotation).toBe(90)
    expect((root.nextElementSibling as HTMLInputElement).value).toContain('"rotation":90')

    component.zoom.set(2)
    await flush()
    expect(actions.getDetails()!.zoom).toBe(2)
    expect(screen.getByTestId('viewport')).toHaveAttribute('data-zoomed')

    await act(() => actions.reset())
    await flush()
    expect(component.zoom()).toBe(1)
    expect(component.rotation()).toBe(0)
    expect(component.flip()).toBe('none')
  })
})
