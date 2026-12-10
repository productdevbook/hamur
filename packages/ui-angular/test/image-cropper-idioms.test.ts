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
    if (previous) Object.defineProperty(target, key, previous)
    else Reflect.deleteProperty(target, key)
  })
}

afterEach(() => {
  restores.splice(0).forEach((restore) => restore())
})

const isViewport = (node: Element) => node.getAttribute('data-testid') === 'viewport'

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

const PARTS = `
  <div hamurImageCropperViewport data-testid="viewport">
    <img hamurImageCropperImage data-testid="image" src="/photo.png" alt="A photo" />
    <div hamurImageCropperArea data-testid="area">
      <div hamurImageCropperGrid data-testid="grid"></div>
      <div hamurImageCropperHandle position="top" data-testid="top"></div>
      <div hamurImageCropperHandle position="bottom-right" data-testid="bottom-right"></div>
    </div>
  </div>
  <div hamurImageCropperStatus data-testid="status"></div>`

describe('ImageCropper idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div
        hamurImageCropperRoot
        #r="hamurImageCropperRoot"
        readOnly
        fixedArea
        shape="circle"
        data-testid="root"
      >
        <div hamurImageCropperViewport #v="hamurImageCropperViewport" data-testid="viewport">
          <img
            hamurImageCropperImage
            #i="hamurImageCropperImage"
            data-testid="image"
            src="/p.png"
            alt=""
          />
          <div hamurImageCropperArea #a="hamurImageCropperArea" data-testid="area">
            <div hamurImageCropperGrid #g="hamurImageCropperGrid"></div>
            <div hamurImageCropperHandle #h="hamurImageCropperHandle" position="top"></div>
          </div>
        </div>
        <div hamurImageCropperStatus #s="hamurImageCropperStatus"></div>
        <output data-testid="out"
          >{{ r.state().readOnly }}|{{ r.state().fixed }}|{{ r.state().shape }}|{{
            r.state().loading
          }}</output
        >
        <output data-testid="parts"
          >{{ a != null }}|{{ g != null }}|{{ h != null }}|{{ v != null }}|{{ s != null }}</output
        >
      </div>`,
    })
    class Host {}
    stubLayout()
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|true|circle|true')
    expect(screen.getByTestId('parts').textContent).toBe('true|true|true|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [ImageCropper],
      template: `<div
        hamurImageCropperRoot
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div hamurImageCropperViewport class="v" title="viewport" data-testid="viewport">
          <img
            hamurImageCropperImage
            class="i"
            title="image"
            data-testid="image"
            src="/p.png"
            alt=""
          />
          <div hamurImageCropperArea class="ar" title="area" data-testid="area">
            <div hamurImageCropperGrid class="g" title="grid" data-testid="grid"></div>
            <div
              hamurImageCropperHandle
              class="h"
              title="handle"
              position="top"
              data-testid="top"
            ></div>
          </div>
        </div>
        <div hamurImageCropperStatus class="s" title="status" data-testid="status"></div>
      </div>`,
    })
    class Host {
      color = color
    }
    stubLayout()
    await render(Host)
    await load()
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    for (const [id, cls] of [
      ['viewport', 'v'],
      ['image', 'i'],
      ['area', 'ar'],
      ['grid', 'g'],
      ['top', 'h'],
      ['status', 's'],
    ] as const) {
      expect(screen.getByTestId(id)).toHaveClass(cls)
    }
    for (const id of ['viewport', 'image', 'area', 'grid', 'status']) {
      expect(screen.getByTestId(id)).toHaveAttribute('title', id)
    }
    expect(screen.getByTestId('top')).toHaveAttribute('title', 'handle')
    expect(root).not.toHaveAttribute('baseimagecropperroot')
    expect(screen.getByTestId('area')).not.toHaveAttribute('baseimagecropperarea')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div
        hamurImageCropperRoot
        [className]="cls"
        [styleFn]="sty"
        fixedArea
        data-testid="root"
      >
        <div
          hamurImageCropperViewport
          [className]="ready"
          [styleFn]="readyStyle"
          data-testid="viewport"
        >
          <img
            hamurImageCropperImage
            [className]="imageCls"
            data-testid="image"
            src="/p.png"
            alt=""
          />
          <div
            hamurImageCropperArea
            [className]="fixedCls"
            [styleFn]="fixedStyle"
            data-testid="area"
          >
            <div hamurImageCropperGrid [className]="gridCls" data-testid="grid" rows="2"></div>
          </div>
        </div>
      </div>`,
    })
    class Host {
      cls = (state: { fixed: boolean; ready: boolean }) => `fixed-${state.fixed}-${state.ready}`
      sty = (state: { fixed: boolean }) => ({ '--fixed': String(state.fixed) })
      ready = (state: { ready: boolean }) => `ready-${state.ready}`
      readyStyle = (state: { zoomed?: boolean; ready: boolean }) => ({
        '--ready': String(state.ready),
      })
      imageCls = (state: { loading: boolean }) => `loading-${state.loading}`
      fixedCls = (state: { fixed: boolean; focusVisible: boolean }) =>
        `area-${state.fixed}-${state.focusVisible}`
      fixedStyle = (state: { fixed: boolean }) => ({ '--area': String(state.fixed) })
      gridCls = (state: { rows?: number }) => `grid-${state.rows}`
    }
    stubLayout()
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('fixed-true-false')
    expect(root.style.getPropertyValue('--fixed')).toBe('true')
    expect(screen.getByTestId('viewport')).toHaveClass('ready-false')
    expect(screen.getByTestId('image')).toHaveClass('loading-true')
    await load()
    expect(root).toHaveClass('fixed-true-true')
    expect(screen.getByTestId('viewport')).toHaveClass('ready-true')
    expect(screen.getByTestId('viewport').style.getPropertyValue('--ready')).toBe('true')
    expect(screen.getByTestId('image')).toHaveClass('loading-false')
    expect(screen.getByTestId('area')).toHaveClass('area-true-false')
    expect(screen.getByTestId('area').style.getPropertyValue('--area')).toBe('true')
    expect(screen.getByTestId('grid')).toHaveClass('grid-2')
  })

  it('reads the boolean, number and string inputs as attributes and as bindings', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div
          hamurImageCropperRoot
          name="attrs"
          fixedArea
          readOnly
          disabled
          shape="circle"
          defaultFlip="horizontal"
          defaultRotation="90"
          defaultZoom="2"
          minZoom="0.5"
          maxZoom="8"
          data-testid="attrs"
        >
          ${PARTS}
        </div>
        <div
          hamurImageCropperRoot
          [name]="'bound'"
          [fixedArea]="false"
          [readOnly]="false"
          [disabled]="false"
          [shape]="shape"
          data-testid="bound"
        >
          <div hamurImageCropperViewport data-testid="viewport2"></div>
        </div>`,
    })
    class Host {
      shape = 'rectangle' as const
    }
    stubLayout()
    await render(Host)
    const attrs = screen.getByTestId('attrs')
    expect(attrs).toHaveAttribute('data-fixed')
    expect(attrs).toHaveAttribute('data-readonly')
    expect(attrs).toHaveAttribute('data-disabled')
    expect(attrs).toHaveAttribute('data-shape', 'circle')
    const bound = screen.getByTestId('bound')
    expect(bound).not.toHaveAttribute('data-fixed')
    expect(bound).not.toHaveAttribute('data-readonly')
    expect(bound).not.toHaveAttribute('data-disabled')
    expect(bound).toHaveAttribute('data-shape', 'rectangle')
    const hidden = attrs.nextElementSibling as HTMLInputElement
    expect(hidden.type).toBe('hidden')
    expect(hidden.name).toBe('attrs')
    expect(hidden).toBeDisabled()
    expect((bound.nextElementSibling as HTMLInputElement).name).toBe('bound')
  })

  it('emits the changes with their reasons and keeps a canceled one out', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const onZoomChange = vi.fn()
    @Component({
      imports: [ImageCropper],
      template: `<div
        hamurImageCropperRoot
        [actionsRef]="actionsRef"
        (valueChange)="onValueChange($event)"
        (valueCommitted)="onValueCommitted($event)"
        (zoomChange)="onZoomChange($event)"
        data-testid="root"
      >
        ${PARTS}
      </div>`,
    })
    class Host {
      actionsRef: { current: ImageCropperRootActions | null } = { current: null }
      onValueChange = onValueChange
      onValueCommitted = onValueCommitted
      onZoomChange = onZoomChange
    }
    stubLayout()
    const { component } = await render(Host)
    await load()
    expect(onValueChange.mock.lastCall![0].value).toEqual(INITIAL)
    expect(onValueChange.mock.lastCall![0].details.reason).toBe('initial')
    expect(onValueChange.mock.lastCall![0].details.cancel).toBeTypeOf('function')
    const area = screen.getByTestId('area')
    area.focus()
    await fireEvent.keyDown(area, { key: 'ArrowDown' })
    await fireEvent.keyUp(area, { key: 'ArrowDown' })
    expect(onValueChange.mock.lastCall![0].value).toEqual({ ...INITIAL, y: 83 })
    expect(onValueChange.mock.lastCall![0].details.reason).toBe('keyboard')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.lastCall![0].value).toEqual({ ...INITIAL, y: 83 })
    await fireEvent.keyDown(area, { key: '+' })
    await fireEvent.keyUp(area, { key: '+' })
    expect(onZoomChange.mock.lastCall![0].zoom).toBeGreaterThan(1)
    expect(onZoomChange.mock.lastCall![0].details.reason).toBe('keyboard')
    expect(component.actionsRef.current!.getDetails()!.zoom).toBeGreaterThan(1)
  })

  it('does not apply a value change that is canceled', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div hamurImageCropperRoot (valueChange)="cancel($event)" data-testid="root">
        ${PARTS}
      </div>`,
    })
    class Host {
      cancel(event: { details: { reason: string; cancel(): void } }) {
        if (event.details.reason === 'keyboard') event.details.cancel()
      }
    }
    stubLayout()
    await render(Host)
    await load()
    const area = screen.getByTestId('area')
    expect(area).toHaveAttribute('aria-valuenow', '120')
    area.focus()
    await fireEvent.keyDown(area, { key: 'ArrowRight' })
    await fireEvent.keyUp(area, { key: 'ArrowRight' })
    expect(area).toHaveAttribute('aria-valuenow', '120')
  })

  it('takes defaultValue and the initial coverage, and ignores a later defaultValue', async () => {
    const start = signal<ImageCropperCrop | null>({ x: 0, y: 0, width: 400, height: 400 })
    @Component({
      imports: [ImageCropper],
      template: `<div hamurImageCropperRoot [defaultValue]="start()" data-testid="root">
        ${PARTS}
      </div>`,
    })
    class Host {
      start = start
    }
    stubLayout()
    await render(Host)
    await load()
    const area = screen.getByTestId('area')
    expect(area).toHaveAttribute('aria-valuenow', '0')
    start.set({ x: 100, y: 100, width: 400, height: 400 })
    await flush()
    expect(area).toHaveAttribute('aria-valuenow', '0')
  })

  it('names the Root from the Field, then the authored aria-labelledby, then its labels', async () => {
    @Component({
      imports: [ImageCropper, Field],
      template: `<div hamurFieldRoot name="photo">
          <label hamurFieldLabel data-testid="label">Photo</label>
          <div hamurImageCropperRoot data-testid="field-root">${PARTS}</div>
        </div>
        <span id="outside">Outside</span>
        <div hamurImageCropperRoot aria-labelledby="outside" data-testid="labelled">
          <div hamurImageCropperViewport></div>
        </div>
        <div hamurImageCropperRoot [labels]="{ root: 'Crop it' }" data-testid="labels">
          <div hamurImageCropperViewport></div>
        </div>
        <div hamurImageCropperRoot data-testid="plain">
          <div hamurImageCropperViewport></div>
        </div>`,
    })
    class Host {}
    stubLayout()
    await render(Host)
    const label = screen.getByTestId('label')
    expect(screen.getByTestId('field-root')).toHaveAttribute('aria-labelledby', label.id)
    expect(screen.getByTestId('field-root')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('labelled')).toHaveAttribute('aria-labelledby', 'outside')
    expect(screen.getByTestId('labelled')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('labels')).toHaveAttribute('aria-label', 'Crop it')
    expect(screen.getByTestId('plain')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('plain').getAttribute('aria-label')).toBeTruthy()
  })

  it('follows the Field: the value, the hidden input, filled, dirty and reset', async () => {
    @Component({
      imports: [ImageCropper, Field],
      template: `<form data-testid="form">
        <div hamurFieldRoot name="avatar" data-testid="field">
          <div hamurImageCropperRoot data-testid="root">${PARTS}</div>
          <div hamurFieldError data-testid="error">Required</div>
        </div>
        <button type="reset" data-testid="reset">Reset</button>
      </form>`,
    })
    class Host {}
    stubLayout()
    await render(Host)
    const root = screen.getByTestId('root')
    const hidden = root.nextElementSibling as HTMLInputElement
    expect(hidden.name).toBe('avatar')
    expect(hidden.value).toBe('')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
    await load()
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    expect(root).toHaveAttribute('data-filled')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-dirty')
    const area = screen.getByTestId('area')
    area.focus()
    await fireEvent.keyDown(area, { key: 'ArrowRight' })
    await fireEvent.keyUp(area, { key: 'ArrowRight' })
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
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
    area.blur()
    await flush()
    expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
    expect(root).toHaveAttribute('data-touched')
  })

  it('describes the Area by its instructions and the Field messages, and shows focus-visible', async () => {
    @Component({
      imports: [ImageCropper, Field],
      template: `<div hamurFieldRoot name="avatar">
        <div hamurImageCropperRoot data-testid="root">${PARTS}</div>
        <p hamurFieldDescription data-testid="description">Pick a crop</p>
      </div>`,
    })
    class Host {}
    stubLayout()
    await render(Host)
    await load()
    const area = screen.getByTestId('area')
    const instructions = area.lastElementChild as HTMLElement
    expect(instructions.tagName).toBe('SPAN')
    expect(instructions.textContent).toBe(
      'Arrow keys move the crop. Alt and arrow keys resize it. Plus and minus zoom.',
    )
    expect(instructions.id).toBeTruthy()
    const describedBy = area.getAttribute('aria-describedby')!.split(' ')
    expect(describedBy).toContain(instructions.id)
    expect(describedBy).toContain(screen.getByTestId('description').id)
    expect(area).not.toHaveAttribute('data-focus-visible')
    area.focus()
    await fireEvent.keyDown(area, { key: 'ArrowRight' })
    await fireEvent.keyUp(area, { key: 'ArrowRight' })
    expect(area).toHaveAttribute('data-focus-visible')
    area.blur()
    await flush()
    expect(area).not.toHaveAttribute('data-focus-visible')
  })

  it('sets the Image source: a string, a Blob through its object URL, the CORS attributes and the status', async () => {
    const created: string[] = []
    const revoked: string[] = []
    const createObjectURL = URL.createObjectURL
    const revokeObjectURL = URL.revokeObjectURL
    URL.createObjectURL = () => {
      const url = `blob:test/${created.length}`
      created.push(url)
      return url
    }
    URL.revokeObjectURL = (url) => void revoked.push(url)
    restores.push(() => {
      URL.createObjectURL = createObjectURL
      URL.revokeObjectURL = revokeObjectURL
    })
    const onStatus = vi.fn()
    const src = signal<string | Blob>('/one.png')
    @Component({
      imports: [ImageCropper],
      template: `<div hamurImageCropperRoot data-testid="root">
        <div hamurImageCropperViewport data-testid="viewport">
          <img
            hamurImageCropperImage
            data-testid="image"
            [src]="src()"
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            alt=""
            (loadingStatusChange)="onStatus($event)"
          />
        </div>
      </div>`,
    })
    class Host {
      src = src
      onStatus = onStatus
    }
    stubLayout()
    await render(Host)
    const image = screen.getByTestId('image')
    expect(image).toHaveAttribute('src', '/one.png')
    expect(image).toHaveAttribute('crossorigin', 'anonymous')
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(image).toHaveAttribute('draggable', 'false')
    expect(onStatus.mock.calls.map((call) => call[0])).toEqual(['loading'])
    src.set(new Blob(['x'], { type: 'image/png' }))
    await flush()
    expect(image.getAttribute('src')).toBe(created.at(-1))
    src.set('/two.png')
    await flush()
    expect(image).toHaveAttribute('src', '/two.png')
    expect(revoked.length).toBeGreaterThan(0)
  })

  it('places the Handles by position, drops them with fixedArea and hides every Handle', async () => {
    const fixed = signal(false)
    const position = signal<'top' | 'left'>('top')
    @Component({
      imports: [ImageCropper],
      template: `<div hamurImageCropperRoot [fixedArea]="fixed()" data-testid="root">
        <div hamurImageCropperViewport data-testid="viewport">
          <img hamurImageCropperImage data-testid="image" src="/p.png" alt="" />
          <div hamurImageCropperArea data-testid="area">
            <div hamurImageCropperHandle [position]="position()" data-testid="edge"></div>
            <div hamurImageCropperHandle position="top-left" data-testid="corner"></div>
          </div>
        </div>
      </div>`,
    })
    class Host {
      fixed = fixed
      position = position
    }
    stubLayout()
    await render(Host)
    await load()
    const edge = screen.getByTestId('edge')
    expect(edge).toHaveAttribute('aria-hidden', 'true')
    expect(edge).not.toHaveAttribute('role')
    expect(edge).toHaveAttribute('data-position', 'top')
    expect(edge).toHaveAttribute('data-edge')
    expect(edge).not.toHaveAttribute('tabindex')
    const corner = screen.getByTestId('corner')
    expect(corner).toHaveAttribute('aria-hidden', 'true')
    expect(corner).toHaveAttribute('data-corner')
    expect(corner).not.toHaveAttribute('tabindex')
    position.set('left')
    await flush()
    expect(edge).toHaveAttribute('data-position', 'left')
    fixed.set(true)
    await flush()
    expect(screen.getByTestId('root')).toHaveAttribute('data-fixed')
    expect(screen.queryByTestId('edge')).toBe(null)
    expect(screen.queryByTestId('corner')).toBe(null)
    fixed.set(false)
    await flush()
    expect(screen.getByTestId('edge')).toHaveAttribute('data-position', 'left')
  })

  it('draws the Grid with its rows and columns, and the Status as a polite live region', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div hamurImageCropperRoot data-testid="root">
        <div hamurImageCropperViewport data-testid="viewport">
          <img hamurImageCropperImage data-testid="image" src="/p.png" alt="" />
          <div hamurImageCropperArea data-testid="area">
            <div hamurImageCropperGrid data-testid="grid" rows="4" [columns]="5"></div>
            <div hamurImageCropperGrid data-testid="plain"></div>
          </div>
        </div>
        <div hamurImageCropperStatus data-testid="status"></div>
      </div>`,
    })
    class Host {}
    stubLayout()
    await render(Host)
    await load()
    const grid = screen.getByTestId('grid')
    expect(grid).toHaveAttribute('aria-hidden', 'true')
    expect(grid).toHaveAttribute('data-rows', '4')
    expect(grid).toHaveAttribute('data-columns', '5')
    expect(grid.style.getPropertyValue('--grid-rows')).toBe('4')
    expect(grid.style.getPropertyValue('--grid-columns')).toBe('5')
    expect(screen.getByTestId('plain')).toHaveAttribute('data-rows', '3')
    expect(screen.getByTestId('plain')).toHaveAttribute('data-columns', '3')
    const status = screen.getByTestId('status')
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-atomic', 'true')
  })

  it('follows controlled zoom, rotation and flip and exposes the actions', async () => {
    const zoom = signal(1)
    const rotation = signal(0)
    const flip = signal<'none' | 'horizontal' | 'vertical' | 'both'>('none')
    @Component({
      imports: [ImageCropper],
      template: `<div
        hamurImageCropperRoot
        data-testid="root"
        [actionsRef]="actionsRef"
        [zoom]="zoom()"
        [rotation]="rotation()"
        [flip]="flip()"
        (zoomChange)="zoom.set($event.zoom)"
        (rotationChange)="rotation.set($event.rotation)"
        (flipChange)="flip.set($event.flip)"
      >
        ${PARTS}
      </div>`,
    })
    class Host {
      actionsRef: { current: ImageCropperRootActions | null } = { current: null }
      zoom = zoom
      rotation = rotation
      flip = flip
    }
    stubLayout()
    const { component } = await render(Host)
    expect(Object.keys(component.actionsRef.current!).sort()).toEqual([
      'getDetails',
      'reset',
      'setValue',
      'toBlob',
      'toCanvas',
    ])
    await load()
    const hidden = screen.getByTestId('root').nextElementSibling as HTMLInputElement
    rotation.set(180)
    flip.set('horizontal')
    zoom.set(3)
    await flush()
    expect(JSON.parse(hidden.value)).toMatchObject({ rotation: 180, flip: 'horizontal', zoom: 3 })
    expect(screen.getByTestId('image')).toHaveAttribute('data-flip-horizontal')
    expect(screen.getByTestId('viewport')).toHaveAttribute('data-zoomed')
    component.actionsRef.current!.setValue({ x: 10, y: 10, width: 200, height: 200 })
    await flush()
    expect(component.actionsRef.current!.getDetails()!.crop).toMatchObject({ x: 10, y: 10 })
    await act(() => component.actionsRef.current!.reset())
    expect(zoom()).toBe(1)
    expect(rotation()).toBe(0)
    expect(flip()).toBe('none')
  })

  it('receives the hidden input through inputRef and removes it with the Root', async () => {
    const seen: Array<HTMLInputElement | null> = []
    @Component({
      imports: [ImageCropper],
      template: `@if (shown()) {
        <div hamurImageCropperRoot [inputRef]="ref" name="x" data-testid="root">${PARTS}</div>
      }`,
    })
    class Host {
      shown = signal(true)
      ref = (element: HTMLInputElement | null) => void seen.push(element)
    }
    stubLayout()
    const { component } = await render(Host)
    const hidden = screen.getByTestId('root').nextElementSibling as HTMLInputElement
    expect(seen.at(-1)).toBe(hidden)
    component.shown.set(false)
    await flush()
    expect(hidden.isConnected).toBe(false)
    expect(seen.at(-1)).toBe(null)
  })

  it('throws when a part is outside a Root', async () => {
    @Component({
      imports: [ImageCropper],
      template: `<div hamurImageCropperViewport></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      'ImageCropper parts must be placed within <ImageCropper.Root>.',
    )
  })
})
