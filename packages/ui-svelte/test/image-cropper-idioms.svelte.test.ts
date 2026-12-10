import { flushSync, mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import ImageCropperAuditFixture from './fixtures/ImageCropperAuditFixture.svelte'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

const restore: (() => void)[] = []
beforeAll(() => {
  if (isBrowser) return
  const define = (proto: object, key: string, get: (this: HTMLElement) => unknown) => {
    const before = Object.getOwnPropertyDescriptor(proto, key)
    Object.defineProperty(proto, key, { configurable: true, get })
    restore.push(() =>
      before ? Object.defineProperty(proto, key, before) : delete (proto as any)[key],
    )
  }
  define(HTMLImageElement.prototype, 'naturalWidth', () => 200)
  define(HTMLImageElement.prototype, 'naturalHeight', () => 100)
  define(HTMLImageElement.prototype, 'complete', () => true)
  define(HTMLElement.prototype, 'clientWidth', function () {
    return parseFloat(this.style.width) || 0
  })
  define(HTMLElement.prototype, 'clientHeight', function () {
    return parseFloat(this.style.height) || 0
  })
})
afterAll(() => {
  for (const undo of restore.splice(0)) undo()
})

class Ref<T> {
  current: T | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function render(props: Record<string, any> = {}, ready = true) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(ImageCropperAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  const view = {
    container,
    seen,
    get,
    hidden: () => container.querySelector<HTMLInputElement>('input[type="hidden"]')!,
    json: () =>
      JSON.parse(container.querySelector<HTMLInputElement>('input[type="hidden"]')!.value),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async key(name: string, init: KeyboardEventInit = {}) {
      const area = get('area')
      area.focus()
      area.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
      area.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, ...init }))
      await settle()
    },
    async click(id: string) {
      get(id).click()
      await settle()
    },
  }
  if (ready) {
    for (let attempt = 0; attempt < 40 && !get('root')?.hasAttribute('data-ready'); attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 25))
      await tick()
    }
  }
  return view
}

const CROP = { x: 20, y: 10, width: 100, height: 50 }

describe('ImageCropper: structure', () => {
  it('renders the Root as a named group and the hidden input after it', async () => {
    const view = await render({ root: { id: 'cropper', name: 'avatar', defaultValue: CROP } })
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(root.id).toBe('cropper')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Image cropper')
    expect(root.hasAttribute('data-ready')).toBe(true)
    expect(root.getAttribute('data-shape')).toBe('rectangle')
    const input = root.nextElementSibling as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.type).toBe('hidden')
    expect(input.name).toBe('avatar')
    expect(view.json()).toMatchObject({ ...CROP, rotation: 0, flip: 'none', zoom: 1 })
  })

  it('renders the Viewport, the Image and the Status region', async () => {
    const view = await render({ root: { defaultValue: CROP } })
    expect(view.get('viewport').tagName).toBe('DIV')
    expect(view.get('viewport').hasAttribute('data-ready')).toBe(true)
    const image = view.get('image') as HTMLImageElement
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('draggable')).toBe('false')
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
    expect(image.getAttribute('alt')).toBe('Photo')
    expect(image.style.transform).toMatch(/matrix\(|translate|scale/)
    const status = view.get('status')
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.textContent).toBe('')
  })

  it('renders the Area as a slider with its instructions last and described by them', async () => {
    const view = await render({ root: { defaultValue: CROP } })
    const area = view.get('area')
    expect(area.getAttribute('role')).toBe('slider')
    expect(area.tabIndex).toBe(0)
    expect(area.getAttribute('aria-roledescription')).toBe('crop area')
    expect(area.getAttribute('aria-label')).toBe('Crop area')
    expect(area.getAttribute('aria-valuenow')).toBe('20')
    expect(area.getAttribute('aria-valuetext')).toMatch(/100 by 50 pixels/)
    expect(area.getAttribute('aria-keyshortcuts')).toBeTruthy()
    const instructions = area.lastElementChild as HTMLElement
    expect(instructions.tagName).toBe('SPAN')
    expect(instructions.id).not.toBe('')
    expect(instructions.textContent).toBe(
      'Arrow keys move the crop. Alt and arrow keys resize it. Plus and minus zoom.',
    )
    expect(area.getAttribute('aria-describedby')).toBe(instructions.id)
    expect(area.style.touchAction).toBe('none')
  })

  it('renders the Grid and the eight Handles inside the Area', async () => {
    const view = await render({ root: { defaultValue: CROP }, grid: { rows: 4, columns: 2 } })
    const grid = view.get('grid')
    expect(grid.getAttribute('aria-hidden')).toBe('true')
    expect(grid.getAttribute('data-rows')).toBe('4')
    expect(grid.getAttribute('data-columns')).toBe('2')
    expect(grid.style.getPropertyValue('--grid-rows')).toBe('4')
    expect(grid.style.getPropertyValue('--grid-columns')).toBe('2')
    for (const position of ['top', 'right', 'bottom', 'left']) {
      const handle = view.get(`handle-${position}`)
      expect(handle.getAttribute('data-position')).toBe(position)
      expect(handle.hasAttribute('data-edge')).toBe(true)
      expect(handle.hasAttribute('data-corner')).toBe(false)
      expect(handle.hasAttribute('role')).toBe(false)
      expect(handle.hasAttribute('tabindex')).toBe(false)
      expect(handle.getAttribute('aria-hidden')).toBe('true')
    }
    for (const position of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
      const handle = view.get(`handle-${position}`)
      expect(handle.hasAttribute('data-corner')).toBe(true)
      expect(handle.hasAttribute('data-edge')).toBe(false)
      expect(handle.hasAttribute('tabindex')).toBe(false)
      expect(handle.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('renders no Handle with a fixed area', async () => {
    const fixed = await render({ root: { defaultValue: CROP, fixedArea: true } })
    expect(fixed.container.querySelector('[data-position]')).toBeNull()
    expect(fixed.get('area').hasAttribute('data-fixed')).toBe(true)
    expect(fixed.get('root').hasAttribute('data-fixed')).toBe(true)
    expect(fixed.get('area').lastElementChild!.textContent).toBe(
      'Arrow keys move the crop. Plus and minus zoom.',
    )
  })

  it('renders no Area while there is no image', async () => {
    const view = await render({ root: { defaultValue: CROP }, image: { src: undefined } }, false)
    expect(view.get('area')).toBeNull()
    expect(view.get('root').hasAttribute('data-ready')).toBe(false)
    expect(view.hidden()).not.toBeNull()
  })

  it('writes the shape and the state attributes', async () => {
    const view = await render({
      root: { defaultValue: CROP, shape: 'circle', aspectRatio: 1, defaultFlip: 'horizontal' },
    })
    expect(view.get('root').getAttribute('data-shape')).toBe('circle')
    expect(view.get('area').getAttribute('data-shape')).toBe('circle')
    expect(view.get('image').hasAttribute('data-flip-horizontal')).toBe(true)
    expect(view.get('image').hasAttribute('data-flip-vertical')).toBe(false)
    expect(view.json().flip).toBe('horizontal')
    expect(view.get('viewport').hasAttribute('data-zoomed')).toBe(false)
  })

  it('texts the names from labels', async () => {
    const view = await render({
      root: {
        defaultValue: CROP,
        labels: { root: 'Zuschnitt', area: 'Bereich', areaRoleDescription: 'x' },
      },
    })
    expect(view.get('root').getAttribute('aria-label')).toBe('Zuschnitt')
    expect(view.get('area').getAttribute('aria-label')).toBe('Bereich')
    expect(view.get('area').getAttribute('aria-roledescription')).toBe('x')
  })
})

describe('ImageCropper: value', () => {
  it('picks a centred crop with the initial reason when there is no value', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    expect(onValueChange).toHaveBeenCalled()
    const [value, details] = onValueChange.mock.calls[0]
    expect(details.reason).toBe('initial')
    expect(value.width).toBeGreaterThan(0)
    expect(view.json()).toMatchObject({ x: value.x, y: value.y })
    expect(view.get('area').getAttribute('aria-valuenow')).toBe(String(value.x))
  })

  it('moves the crop with the arrow keys and commits on key up', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({ root: { defaultValue: CROP, onValueChange, onValueCommitted } })
    onValueChange.mockClear()
    await view.key('ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toMatchObject({ x: 21, y: 10, width: 100, height: 50 })
    expect(details.reason).toBe('keyboard')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0][0]).toMatchObject({ x: 21 })
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('21')
    expect(view.json().x).toBe(21)
    expect(view.get('area').hasAttribute('data-focus-visible')).toBe(true)
  })

  it('follows a controlled value and stays when the parent does not accept the move', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: CROP, onValueChange } })
    onValueChange.mockClear()
    await view.key('ArrowDown')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('20')
    expect(view.json().y).toBe(10)
    await view.update({ root: { value: { ...CROP, x: 40 }, onValueChange } })
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('40')
    expect(view.json().x).toBe(40)
  })

  it('zooms with the keys and reports the zoom', async () => {
    const onZoomChange = vi.fn()
    const view = await render({ root: { defaultValue: CROP, onZoomChange } })
    await view.key('+')
    expect(onZoomChange).toHaveBeenCalledTimes(1)
    expect(onZoomChange.mock.calls[0][0]).toBeGreaterThan(1)
    expect(view.json().zoom).toBeGreaterThan(1)
    expect(view.get('viewport').hasAttribute('data-zoomed')).toBe(true)
  })

  it('takes a controlled zoom, rotation and flip and reports their changes', async () => {
    const onRotationChange = vi.fn()
    const onFlipChange = vi.fn()
    const view = await render({
      root: {
        defaultValue: CROP,
        zoom: 2,
        rotation: 90,
        flip: 'vertical',
        onRotationChange,
        onFlipChange,
      },
    })
    expect(view.json()).toMatchObject({ zoom: 2, rotation: 90, flip: 'vertical' })
    expect(view.get('image').hasAttribute('data-flip-vertical')).toBe(true)
    await view.update({ root: { defaultValue: CROP, zoom: 3, rotation: 180, flip: 'both' } })
    expect(view.json()).toMatchObject({ zoom: 3, rotation: 180, flip: 'both' })
    expect(view.get('image').hasAttribute('data-flip-horizontal')).toBe(true)
    expect(view.get('image').hasAttribute('data-flip-vertical')).toBe(true)
  })

  it('applies the options of a later render to the controller', async () => {
    const view = await render({ root: { defaultValue: CROP, step: 1 } })
    await view.key('ArrowRight')
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('21')
    await view.update({ root: { defaultValue: CROP, step: 5 } })
    await view.key('ArrowRight')
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('26')
  })

  it('does not change the crop when disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const disabled = await render({ root: { defaultValue: CROP, disabled: true, onValueChange } })
    onValueChange.mockClear()
    expect(disabled.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(disabled.get('area').getAttribute('aria-disabled')).toBe('true')
    expect(disabled.get('area').hasAttribute('tabindex')).toBe(false)
    expect(disabled.hidden().disabled).toBe(true)
    await disabled.key('ArrowRight')
    const readOnly = await render({ root: { defaultValue: CROP, readOnly: true, onValueChange } })
    expect(readOnly.get('root').hasAttribute('data-readonly')).toBe(true)
    expect(readOnly.get('area').getAttribute('aria-readonly')).toBe('true')
    await readOnly.key('ArrowRight')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(readOnly.get('area').getAttribute('aria-valuenow')).toBe('20')
  })
})

describe('ImageCropper: image and actions', () => {
  it('reports the loading status of the image', async () => {
    const onLoadingStatusChange = vi.fn()
    const view = await render({ root: { defaultValue: CROP }, image: { onLoadingStatusChange } })
    expect(onLoadingStatusChange.mock.calls.map((call) => call[0])).toEqual(['loading', 'loaded'])
    expect(view.get('image').hasAttribute('data-loading')).toBe(false)
    fireEvent.error(view.get('image'))
    await settle()
    expect(onLoadingStatusChange.mock.calls.at(-1)![0]).toBe('error')
    expect(view.get('image').hasAttribute('data-error')).toBe(true)
    expect(view.get('root').hasAttribute('data-error')).toBe(true)
  })

  it('assigns actionsRef and clears it on unmount', async () => {
    const actionsRef = new Ref<any>()
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: CROP, actionsRef, onValueChange } })
    expect(actionsRef.current).not.toBeNull()
    expect(Object.keys(actionsRef.current).sort()).toEqual(
      expect.arrayContaining(['getDetails', 'reset', 'setValue', 'toBlob', 'toCanvas']),
    )
    expect(actionsRef.current.getDetails().crop).toMatchObject({ x: 20, y: 10 })
    actionsRef.current.setValue({ x: 30, y: 15, width: 80, height: 40 })
    await settle()
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('30')
    expect(view.json()).toMatchObject({ x: 30, y: 15, width: 80, height: 40 })
    actionsRef.current.reset()
    await settle()
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('20')
    for (const app of apps.splice(0)) unmount(app)
    expect(actionsRef.current).toBeNull()
  })

  it('follows a new actionsRef', async () => {
    const first = new Ref<any>()
    const second = new Ref<any>()
    const view = await render({ root: { defaultValue: CROP, actionsRef: first } })
    expect(first.current).not.toBeNull()
    await view.update({ root: { defaultValue: CROP, actionsRef: second } })
    expect(first.current).toBeNull()
    expect(second.current).not.toBeNull()
  })

  it('assigns inputRef to the hidden input', async () => {
    const inputRef = new Ref<HTMLInputElement>()
    const view = await render({ root: { defaultValue: CROP, inputRef } })
    expect(inputRef.current).toBe(view.hidden())
    for (const app of apps.splice(0)) unmount(app)
    expect(inputRef.current).toBeNull()
  })
})

describe('ImageCropper: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({ root: { defaultValue: CROP } })
    const refs = view.seen.refs
    expect(refs.root).toBe(view.get('root'))
    expect(refs.viewport).toBe(view.get('viewport'))
    expect(refs.image).toBe(view.get('image'))
    expect(refs.area).toBe(view.get('area'))
    expect(refs.grid).toBe(view.get('grid'))
    expect(refs.status).toBe(view.get('status'))
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        defaultValue: CROP,
        class: (state: any) => (state.ready ? 'is-ready' : 'is-waiting'),
        style: (state: any) => (state.ready ? 'color: red' : undefined),
        'data-extra': 'x',
        title: 'Root',
      },
      area: { class: 'area-class', style: 'opacity: 0.5', 'aria-label': 'Mine' },
      viewport: { class: ['a', { b: true }] },
    })
    expect(view.get('root').className).toBe('is-ready')
    expect(view.get('root').style.color).toBe('red')
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    expect(view.get('root').title).toBe('Root')
    expect(view.get('area').className).toBe('area-class')
    expect(view.get('area').style.opacity).toBe('0.5')
    expect(view.get('area').style.touchAction).toBe('none')
    expect(view.get('area').getAttribute('aria-label')).toBe('Mine')
    expect(view.get('viewport').className).toBe('a b')
  })

  it('renders a part through the render snippet with its props and state', async () => {
    for (const part of ['root', 'viewport', 'image', 'area']) {
      const view = await render({ root: { defaultValue: CROP }, renderPart: part })
      const element = view.get(part)
      expect(element.tagName).toBe(part === 'image' ? 'I' : 'I')
      expect(element.hasAttribute('data-rendered')).toBe(true)
      expect(element.hasAttribute('data-testid')).toBe(true)
    }
    const view = await render({ root: { defaultValue: CROP }, renderPart: 'area' })
    expect(view.get('area').getAttribute('role')).toBe('slider')
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('20')
    expect(view.get('area').getAttribute('data-rendered')).toBe('false')
  })

  it('calls the author handlers of the Root and the Area', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({
      root: { defaultValue: CROP, onclick },
      area: { onkeydown },
    })
    view.get('root').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.key('ArrowRight')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('21')
  })

  it('throws for a part outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(ImageCropperAuditFixture, { target: container, props: { variant: 'orphan' } }),
      )
    }).toThrow(
      'Base UI: ImageCropperRootContext is missing. ImageCropper parts must be placed within <ImageCropper.Root>.',
    )
  })
})

describe('ImageCropper: Field and Form', () => {
  it('names the Root by the Field label and describes the Area by the Field description', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: CROP } })
    const root = view.get('root')
    const label = view.get('label')
    expect(label.id).not.toBe('')
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(view.get('area').getAttribute('aria-labelledby')).toBe(label.id)
    expect(view.get('area').hasAttribute('aria-label')).toBe(false)
    const describedBy = view.get('area').getAttribute('aria-describedby')!.split(' ')
    expect(describedBy).toContain(view.get('description').id)
    expect(view.hidden().name).toBe('avatar')
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('names the Root by its own aria-labelledby without a Field', async () => {
    const view = await render({ root: { defaultValue: CROP, 'aria-labelledby': 'outside' } })
    expect(view.get('root').getAttribute('aria-labelledby')).toBe('outside')
    expect(view.get('root').hasAttribute('aria-label')).toBe(false)
  })

  it('sets the Field focused, dirty and touched', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: CROP } })
    const root = view.get('root')
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(false)
    view.get('area').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await view.key('ArrowRight')
    expect(root.hasAttribute('data-dirty')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('does not touch the Field while focus moves inside the Root', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: CROP } })
    view.get('area').focus()
    await settle()
    view.get('handle-top').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
  })

  it('disables the control with the Field', async () => {
    const view = await render({
      variant: 'field',
      field: { disabled: true },
      root: { defaultValue: CROP },
    })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('area').getAttribute('aria-disabled')).toBe('true')
    expect(view.hidden().disabled).toBe(true)
  })

  it('submits the crop in a Form and restores it on reset', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', root: { defaultValue: CROP }, onFormSubmit })
    await view.key('ArrowRight')
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('21')
    await view.click('submit')
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0].avatar).toMatchObject({ x: 21, y: 10 })
    await view.click('reset')
    expect(view.get('area').getAttribute('aria-valuenow')).toBe('20')
  })
})

describe('ImageCropper: development warnings', () => {
  it('warns once when the Image has no alt', async () => {
    await render({ root: { defaultValue: CROP }, image: { alt: undefined } })
    expect(errors.splice(0).map((args) => String(args[0]))).toEqual([
      expect.stringContaining('ImageCropper.Image` has no `alt`'),
    ])
  })
})
