import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { ImageCropper } from '../src/image-cropper'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const IMAGE =
  'data:image/svg+xml,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"/>')

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []

function patch(target: object, key: string, descriptor: PropertyDescriptor) {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, ...descriptor })
  return () => {
    if (previous) Object.defineProperty(target, key, previous)
    else Reflect.deleteProperty(target, key)
  }
}

beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
  if (!isBrowser) {
    cleanups.push(
      patch(HTMLImageElement.prototype, 'complete', { get: () => true }),
      patch(HTMLImageElement.prototype, 'naturalWidth', { get: () => 1200 }),
      patch(HTMLImageElement.prototype, 'naturalHeight', { get: () => 800 }),
      patch(Element.prototype, 'clientWidth', { get: () => 400 }),
      patch(Element.prototype, 'clientHeight', { get: () => 300 }),
    )
  }
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await nextTick()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const ready = async (container: Element) => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await settle()
    await wait(20)
    if (container.querySelector('[role="slider"][data-shape]')) {
      await settle()
      return
    }
  }
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const flagged = (element: Element, name: string) => element.hasAttribute(name)
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const release = async (element: Element, name: string) => {
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}

const POSITIONS = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const

const cropper = (
  rootProps: Record<string, unknown> = {},
  imageProps: Record<string, unknown> = {},
  handleProps: Record<string, unknown> = {},
) =>
  h(ImageCropper.Root, { 'data-testid': 'root', name: 'crop', ...rootProps }, () => [
    h(
      ImageCropper.Viewport,
      { 'data-testid': 'viewport', style: { width: '400px', height: '300px' } },
      () => [
        h(ImageCropper.Image, {
          'data-testid': 'image',
          src: IMAGE,
          alt: 'Photo',
          ...imageProps,
        }),
        h(ImageCropper.Area, { 'data-testid': 'area' }, () => [
          h(ImageCropper.Grid, { 'data-testid': 'grid' }),
          ...POSITIONS.map((position) =>
            h(ImageCropper.Handle, {
              position,
              'data-testid': `handle-${position}`,
              ...handleProps,
            }),
          ),
        ]),
      ],
    ),
    h(ImageCropper.Status, { 'data-testid': 'status' }),
  ])

const hiddenInput = (container: Element) =>
  byId(container, 'root').nextElementSibling as HTMLInputElement
const formValue = (container: Element) => JSON.parse(hiddenInput(container).value)

const render = () =>
  h('div', [cropper({ defaultValue: { x: 100, y: 50, width: 600, height: 400 } })])

describe('ImageCropper: the idioms of the ImageCropper before the primitive', () => {
  it('renders the Root as a named group with the hidden input after it and the Status inside', async () => {
    const container = mount(() => cropper())
    await ready(container)
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Image cropper')
    expect(root.getAttribute('data-shape')).toBe('rectangle')
    expect(flagged(root, 'data-ready')).toBe(true)
    const input = hiddenInput(container)
    expect(input.tagName).toBe('INPUT')
    expect(input.type).toBe('hidden')
    expect(input.name).toBe('crop')
    const status = byId(container, 'status')
    expect(status.parentElement).toBe(root)
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
  })

  it('renders the Viewport and the Image with crossorigin before src, and the Image undraggable', async () => {
    const container = mount(() => cropper({}, { crossOrigin: 'anonymous' }))
    await ready(container)
    const viewport = byId(container, 'viewport')
    expect(viewport.tagName).toBe('DIV')
    expect(flagged(viewport, 'data-ready')).toBe(true)
    expect(viewport.style.touchAction).toBe('none')
    const image = byId(container, 'image')
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('draggable')).toBe('false')
    expect(image.getAttribute('alt')).toBe('Photo')
    expect(image.getAttribute('crossorigin')).toBe('anonymous')
    const names = [...image.attributes].map((attribute) => attribute.name)
    expect(names.indexOf('crossorigin')).toBeLessThan(names.indexOf('src'))
    expect(image.getAttribute('src')).toBe(IMAGE)
    expect(image.style.transform).toBeTruthy()
  })

  it('holds the Area back until the image and the Viewport are measured, then makes the crop', async () => {
    const container = mount(() => cropper())
    expect(byId(container, 'area')).toBeNull()
    await ready(container)
    expect(byId(container, 'area')).toBeTruthy()
    expect(formValue(container)).toEqual({
      x: 120,
      y: 80,
      width: 960,
      height: 640,
      rotation: 0,
      flip: 'none',
      zoom: 1,
    })
  })

  it('names the Area a slider that holds the Grid, the Handles and its instructions last', async () => {
    const container = mount(() => cropper())
    await ready(container)
    const area = byId(container, 'area')
    expect(area.tagName).toBe('DIV')
    expect(area.getAttribute('role')).toBe('slider')
    expect(area.getAttribute('tabindex')).toBe('0')
    expect(area.getAttribute('aria-valuetext')).toBeTruthy()
    expect(area.getAttribute('aria-roledescription')).toBeTruthy()
    const instructions = area.lastElementChild as HTMLElement
    expect(instructions.tagName).toBe('SPAN')
    expect(instructions.id).toBeTruthy()
    expect(instructions.textContent).toBeTruthy()
    expect(area.getAttribute('aria-describedby')).toBe(instructions.id)
    expect(flagged(area, 'data-fixed')).toBe(false)
    expect(area.getAttribute('data-shape')).toBe('rectangle')
    const grid = byId(container, 'grid')
    expect(grid.getAttribute('aria-hidden')).toBe('true')
    expect(grid.getAttribute('data-rows')).toBe('3')
    expect(grid.getAttribute('data-columns')).toBe('3')
    expect(grid.style.getPropertyValue('--grid-rows')).toBe('3')
  })

  it('renders eight Handles hidden from the accessibility tree, with no role and no tab index', async () => {
    const container = mount(() => cropper())
    await ready(container)
    for (const position of POSITIONS) {
      const handle = byId(container, `handle-${position}`)
      expect(handle.getAttribute('data-position')).toBe(position)
      const edge = ['top', 'right', 'bottom', 'left'].includes(position)
      expect(flagged(handle, 'data-edge')).toBe(edge)
      expect(flagged(handle, 'data-corner')).toBe(!edge)
      expect(handle.getAttribute('tabindex')).toBe(null)
      expect(handle.getAttribute('role')).toBe(null)
      expect(handle.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('renders no Handle and marks the Area fixed with fixedArea', async () => {
    const container = mount(() => cropper({ fixedArea: true }))
    await ready(container)
    expect(byId(container, 'handle-top')).toBeNull()
    expect(flagged(byId(container, 'area'), 'data-fixed')).toBe(true)
    expect(flagged(byId(container, 'root'), 'data-fixed')).toBe(true)
  })

  it('reports the automatic crop, then a key move, with valueChange, then update:value, and commits on keyup', async () => {
    const changes: [unknown, string][] = []
    const updates: unknown[] = []
    const commits: [unknown, string][] = []
    const container = mount(() =>
      cropper({
        onValueChange: (value: unknown, details: { reason: string }) =>
          changes.push([value, details.reason]),
        'onUpdate:value': (value: unknown) => updates.push(value),
        onValueCommitted: (value: unknown, details: { reason: string }) =>
          commits.push([value, details.reason]),
      }),
    )
    await ready(container)
    expect(changes.map(([, reason]) => reason)).toEqual(['initial'])
    expect(updates).toEqual([{ x: 120, y: 80, width: 960, height: 640 }])
    const area = byId(container, 'area')
    await key(area, 'ArrowLeft')
    expect(changes.at(-1)![1]).toBe('keyboard')
    const moved = (changes.at(-1)![0] as { x: number }).x
    expect(moved).toBeLessThan(120)
    expect((updates.at(-1) as { x: number }).x).toBe(moved)
    expect(formValue(container).x).toBe(moved)
    expect(commits.length).toBe(0)
    await release(area, 'ArrowLeft')
    expect(commits.length).toBe(1)
    expect(commits[0][1]).toBe('keyboard')
    expect((commits[0][0] as { x: number }).x).toBe(moved)
  })

  it('honors a canceled valueChange and keeps the crop', async () => {
    const container = mount(() =>
      cropper({
        defaultValue: { x: 100, y: 50, width: 600, height: 400 },
        onValueChange: (_: unknown, details: { reason: string; cancel(): void }) => {
          if (details.reason === 'keyboard') details.cancel()
        },
      }),
    )
    await ready(container)
    await key(byId(container, 'area'), 'ArrowRight')
    expect(formValue(container).x).toBe(100)
  })

  it('does not move on a key while readOnly or disabled', async () => {
    const container = mount(() => [
      cropper({ defaultValue: { x: 100, y: 50, width: 600, height: 400 }, readOnly: true }),
    ])
    await ready(container)
    await key(byId(container, 'area'), 'ArrowRight')
    expect(formValue(container).x).toBe(100)
    expect(flagged(byId(container, 'root'), 'data-readonly')).toBe(true)
    expect(flagged(byId(container, 'area'), 'data-readonly')).toBe(true)
  })

  it('zooms with the plus key, reports zoomChange then update:zoom, and submits the zoom', async () => {
    const zooms: number[] = []
    const updates: number[] = []
    const container = mount(() =>
      cropper({
        onZoomChange: (zoom: number) => zooms.push(zoom),
        'onUpdate:zoom': (zoom: number) => updates.push(zoom),
      }),
    )
    await ready(container)
    await key(byId(container, 'area'), '+')
    expect(zooms.length).toBe(1)
    expect(zooms[0]).toBeGreaterThan(1)
    expect(updates).toEqual(zooms)
    expect(formValue(container).zoom).toBe(zooms[0])
    expect(flagged(byId(container, 'viewport'), 'data-zoomed')).toBe(true)
  })

  it('follows a controlled zoom, rotation and flip', async () => {
    const zoom = ref(2)
    const rotation = ref(90)
    const flip = ref('horizontal')
    const container = mount(() =>
      cropper({ zoom: zoom.value, rotation: rotation.value, flip: flip.value }),
    )
    await ready(container)
    expect(formValue(container)).toMatchObject({ zoom: 2, rotation: 90, flip: 'horizontal' })
    expect(flagged(byId(container, 'image'), 'data-flip-horizontal')).toBe(true)
    flip.value = 'vertical'
    zoom.value = 3
    rotation.value = 0
    await ready(container)
    await settle()
    expect(formValue(container)).toMatchObject({ zoom: 3, rotation: 0, flip: 'vertical' })
    expect(flagged(byId(container, 'image'), 'data-flip-vertical')).toBe(true)
    expect(flagged(byId(container, 'image'), 'data-flip-horizontal')).toBe(false)
  })

  it('follows v-model:value after the app changes it', async () => {
    const model = ref<unknown>({ x: 100, y: 50, width: 600, height: 400 })
    const container = mount(() =>
      cropper({
        value: model.value,
        'onUpdate:value': (next: unknown) => (model.value = next),
      }),
    )
    await ready(container)
    await key(byId(container, 'area'), 'ArrowRight')
    const moved = (model.value as { x: number }).x
    expect(moved).toBeGreaterThan(100)
    expect(formValue(container).x).toBe(moved)
    model.value = { x: 200, y: 100, width: 500, height: 300 }
    await settle()
    expect(formValue(container)).toMatchObject({ x: 200, y: 100, width: 500, height: 300 })
  })

  it('sets and reads the crop through actionsRef and clears it with the Root', async () => {
    const actions: { current: any } = { current: null }
    const changes: [unknown, string][] = []
    const container = mount(() =>
      cropper({
        actionsRef: actions,
        onValueChange: (value: unknown, details: { reason: string }) =>
          changes.push([value, details.reason]),
      }),
    )
    await ready(container)
    expect(actions.current).toBeTruthy()
    actions.current.setValue({ x: 10, y: 20, width: 300, height: 200 })
    await settle()
    expect(changes.at(-1)).toEqual([{ x: 10, y: 20, width: 300, height: 200 }, 'imperative-action'])
    expect(actions.current.getDetails()).toMatchObject({ crop: { x: 10, y: 20 } })
    actions.current.reset()
    await settle()
    expect(formValue(container).x).toBe(120)
  })

  it('tells the Image onLoadingStatusChange and the Root data-loading', async () => {
    const statuses: string[] = []
    const container = mount(() =>
      cropper({}, { onLoadingStatusChange: (status: string) => statuses.push(status) }),
    )
    await ready(container)
    expect(statuses[0]).toBe('loading')
    expect(statuses.at(-1)).toBe('loaded')
    expect(flagged(byId(container, 'root'), 'data-loading')).toBe(false)
    expect(flagged(byId(container, 'image'), 'data-loading')).toBe(false)
  })

  it('shows a Blob through an object URL and revokes it on unmount', async () => {
    const create = vi.fn(() => IMAGE)
    const revoke = vi.fn()
    cleanups.push(
      patch(URL, 'createObjectURL', { writable: true, value: create }),
      patch(URL, 'revokeObjectURL', { writable: true, value: revoke }),
    )
    const blob = new Blob(['x'], { type: 'image/png' })
    const container = mount(() => cropper({}, { src: blob }))
    await ready(container)
    expect(create).toHaveBeenCalledWith(blob)
    expect(byId(container, 'image').getAttribute('src')).toBe(IMAGE)
    const app = cleanups.pop()
    app?.()
    expect(revoke).toHaveBeenCalledWith(IMAGE)
  })

  it('is named by the Field label and described by the instructions and the Field description, takes the name, and touches and dirties its Field', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'avatar' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Avatar'),
        cropper({ name: 'own' }),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Crop your avatar'),
        h('button', { 'data-testid': 'outside' }),
      ]),
    )
    await ready(container)
    const field = byId(container, 'field')
    const label = byId(container, 'label')
    const root = byId(container, 'root')
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    expect(root.hasAttribute('aria-label')).toBe(false)
    const area = byId(container, 'area')
    expect(area.getAttribute('aria-labelledby')).toContain(label.id)
    const describedBy = area.getAttribute('aria-describedby')!.split(' ')
    expect(describedBy).toContain((area.lastElementChild as HTMLElement).id)
    expect(describedBy).toContain(byId(container, 'description').id)
    expect(hiddenInput(container).name).toBe('avatar')
    expect(flagged(field, 'data-filled')).toBe(true)
    expect(flagged(field, 'data-dirty')).toBe(false)
    area.focus()
    await settle()
    expect(flagged(field, 'data-focused')).toBe(true)
    await key(area, 'ArrowRight')
    expect(flagged(field, 'data-dirty')).toBe(true)
    expect(flagged(field, 'data-touched')).toBe(false)
    byId(container, 'outside').focus()
    await settle()
    expect(flagged(field, 'data-touched')).toBe(true)
    expect(flagged(field, 'data-focused')).toBe(false)
  })

  it('keeps an author aria-labelledby on the Root unless a Field label names it', async () => {
    const container = mount(() => [
      h('span', { id: 'title' }, 'Profile photo'),
      cropper({ 'aria-labelledby': 'title' }),
    ])
    await ready(container)
    const root = byId(container, 'root')
    expect(root.getAttribute('aria-labelledby')).toBe('title')
    expect(root.hasAttribute('aria-label')).toBe(false)
  })

  it('disables the Root, the Area and the hidden input with disabled', async () => {
    const container = mount(() => cropper({ disabled: true }))
    await ready(container)
    expect(flagged(byId(container, 'root'), 'data-disabled')).toBe(true)
    expect(flagged(byId(container, 'area'), 'data-disabled')).toBe(true)
    expect(flagged(byId(container, 'handle-top'), 'data-disabled')).toBe(true)
    expect(hiddenInput(container).disabled).toBe(true)
  })

  it('takes class, style, render, id and inputRef like any part, and exposes the Root element as $el', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    let input: HTMLInputElement | null = null
    const container = mount(() =>
      h(
        ImageCropper.Root,
        {
          'data-testid': 'root',
          ref: element,
          id: 'cropper',
          class: 'a',
          style: { opacity: '0.5' },
          inputRef: (el: HTMLInputElement | null) => (input = el),
        },
        () =>
          h(ImageCropper.Viewport, { 'data-testid': 'viewport', render: h('section'), class: 'b' }),
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.id).toBe('cropper')
    expect(root.classList.contains('a')).toBe(true)
    expect(root.style.opacity).toBe('0.5')
    expect(element.value?.$el).toBe(root)
    expect(input).toBe(hiddenInput(container))
    const viewport = byId(container, 'viewport')
    expect(viewport.tagName).toBe('SECTION')
    expect(viewport.classList.contains('b')).toBe(true)
  })

  it('warns for an Image with no alt and for two Handles at one position', async () => {
    const warn = vi.mocked(console.warn)
    const error = vi.mocked(console.error)
    warn.mockImplementation(() => {})
    error.mockImplementation(() => {})
    const container = mount(() =>
      h(ImageCropper.Root, { name: 'crop' }, () =>
        h(ImageCropper.Viewport, { style: { width: '400px', height: '300px' } }, () => [
          h(ImageCropper.Image, { src: IMAGE }),
          h(ImageCropper.Area, null, () => [
            h(ImageCropper.Handle, { position: 'left' }),
            h(ImageCropper.Handle, { position: 'left' }),
          ]),
        ]),
      ),
    )
    await ready(container)
    const text = [...warn.mock.calls, ...error.mock.calls].flat().map(String).join('\n')
    expect(text).toMatch(/alt/)
    expect(text).toMatch(/position="left"/)
    warn.mockClear()
    error.mockClear()
  })

  it('throws for a part outside a Root', () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(ImageCropper.Viewport) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('ImageCropperRootContext is missing')
    logs.forEach((log) => (log as { mockClear?(): void }).mockClear?.())
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="Image cropper"')
    expect(html).toContain('name="crop"')
    expect(html).toContain('role="status"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await ready(container)
    expect(flagged(byId(container, 'root'), 'data-ready')).toBe(true)
    expect(formValue(container)).toMatchObject({ x: 100, y: 50, width: 600, height: 400 })
  })
})
