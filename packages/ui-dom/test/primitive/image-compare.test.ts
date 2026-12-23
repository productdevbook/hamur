// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadImageCompare() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/image-compare')
  return { ...k, kernel, ...module }
}

const box = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect

const pointer = (
  target: EventTarget,
  type: string,
  { x = 0, y = 0, pointerType = 'mouse', buttons = 1, button = 0 } = {},
) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button,
    buttons,
  })
  Object.defineProperties(event, {
    pointerId: { value: 1 },
    pointerType: { value: pointerType },
    isPrimary: { value: true },
  })
  return target.dispatchEvent(event)
}
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )

describe('imageComparePrimitive', () => {
  let s: Awaited<ReturnType<typeof loadImageCompare>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadImageCompare()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const render = (options: Record<string, unknown> = {}, inputProps: object = {}) => {
    const changes: [number, string][] = []
    const commits: [number, string][] = []
    const instance = s.kernel.createInstance(s.imageComparePrimitive, {
      host: s.testHost.host(),
      options: {
        onValueChange: (value: number, details: { reason: string }) =>
          changes.push([value, details.reason]),
        onValueCommitted: (value: number, details: { reason: string }) =>
          commits.push([value, details.reason]),
        ...options,
      },
    })
    const root = part(instance, 'root', { tag: 'div' }).element
    const before = part(instance, 'before', { tag: 'div', container: () => root }).element
    const after = part(instance, 'after', { tag: 'div', container: () => root }).element
    const button = document.createElement('button')
    const field = document.createElement('input')
    after.append(button, field)
    const handle = part(instance, 'handle', { tag: 'div', container: () => root }).element
    const input = part(instance, 'input', {
      tag: 'input',
      props: { 'aria-label': 'Comparison', ...inputProps },
      container: () => handle,
    }).element as HTMLInputElement
    root.getBoundingClientRect = () => box(0, 0, 200, 100)
    handle.getBoundingClientRect = () => {
      const at = Number(input.value) * 2
      return box(at - 10, 40, 20, 20)
    }
    return { instance, root, before, after, handle, input, button, field, changes, commits }
  }

  it('renders the input as a range over 0 to 100 that controls both layers', () => {
    const { root, before, after, input } = render({ defaultValue: 25 })
    expect(root.style.getPropertyValue('--image-compare-position')).toBe('25%')
    expect(input.getAttribute('type')).toBe('range')
    expect(input.getAttribute('min')).toBe('0')
    expect(input.getAttribute('max')).toBe('100')
    expect(input.getAttribute('value')).toBe('25')
    expect(input.getAttribute('aria-valuetext')).toBe(
      new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'percent',
        unitDisplay: 'long',
      }).format(25),
    )
    expect(input.getAttribute('aria-controls')).toBe(`${before.id} ${after.id}`)
    expect(input.hasAttribute('aria-orientation')).toBe(false)
  })

  it('keeps both layers present at 0 and at 100', () => {
    const { before, after, instance } = render({ value: 0 })
    expect(before.isConnected && after.isConnected).toBe(true)
    instance.update({ value: 100 })
    expect(before.isConnected && after.isConnected).toBe(true)
  })

  it('moves to a mouse press off the Handle and commits on release', () => {
    const { root, before, changes, commits } = render()
    const unprevented = pointer(before, 'pointerdown', { x: 60 })
    expect(unprevented).toBe(false)
    expect(changes).toEqual([[30, 'track-press']])
    expect(root.hasAttribute('data-dragging')).toBe(true)
    expect(commits).toEqual([])
    pointer(document.body, 'pointerup', { x: 60, buttons: 0 })
    expect(commits).toEqual([[30, 'track-press']])
    expect(root.hasAttribute('data-dragging')).toBe(false)
  })

  it('focuses the input on a press without scrolling the page', () => {
    const { before, input } = render()
    const focus = vi.spyOn(input, 'focus')
    pointer(before, 'pointerdown', { x: 60 })
    expect(focus).toHaveBeenCalledWith(expect.objectContaining({ preventScroll: true }))
    pointer(document.body, 'pointerup', { x: 60, buttons: 0 })
  })

  it('does not jump on a press on the Handle and drags from where it was pressed', () => {
    const { handle, changes, commits } = render()
    pointer(handle, 'pointerdown', { x: 104 })
    expect(changes).toEqual([])
    pointer(document.body, 'pointermove', { x: 144 })
    expect(changes).toEqual([[70, 'drag']])
    pointer(document.body, 'pointerup', { x: 144, buttons: 0 })
    expect(commits).toEqual([[70, 'drag']])
  })

  it('moves nothing on a press on a button inside a layer', () => {
    const { button, root, changes } = render()
    pointer(button, 'pointerdown', { x: 160 })
    pointer(document.body, 'pointerup', { x: 160, buttons: 0 })
    expect(changes).toEqual([])
    expect(root.hasAttribute('data-dragging')).toBe(false)
  })

  it('moves a touch tap on the release only', () => {
    const { before, input, changes, commits } = render()
    const focus = vi.spyOn(input, 'focus')
    expect(pointer(before, 'pointerdown', { x: 40, pointerType: 'touch' })).toBe(true)
    expect(changes).toEqual([])
    pointer(document.body, 'pointerup', { x: 40, pointerType: 'touch', buttons: 0 })
    expect(changes).toEqual([[20, 'track-press']])
    expect(commits).toEqual([[20, 'track-press']])
    expect(focus).toHaveBeenCalled()
  })

  it('drags a touch that moves along the axis and not one that moves across it', () => {
    const { after, root, changes } = render()
    pointer(after, 'pointerdown', { x: 120, y: 20, pointerType: 'touch' })
    pointer(document.body, 'pointermove', { x: 122, y: 80, pointerType: 'touch' })
    expect(changes).toEqual([])
    expect(root.hasAttribute('data-dragging')).toBe(false)
    pointer(document.body, 'pointermove', { x: 160, y: 30, pointerType: 'touch' })
    expect(changes).toEqual([[80, 'drag']])
    expect(root.hasAttribute('data-dragging')).toBe(true)
  })

  it('commits nothing and keeps the value when the browser cancels a touch', () => {
    const { before, input, changes, commits } = render()
    pointer(before, 'pointerdown', { x: 40, pointerType: 'touch' })
    pointer(document.body, 'pointercancel', { pointerType: 'touch', buttons: 0 })
    pointer(document.body, 'pointerup', { x: 40, pointerType: 'touch', buttons: 0 })
    expect(changes).toEqual([])
    expect(commits).toEqual([])
    expect(input.getAttribute('value')).toBe('50')
  })

  it('reads the value from the inline end in a right-to-left direction', () => {
    const { before, changes } = render({ direction: 'rtl' })
    pointer(before, 'pointerdown', { x: 60 })
    expect(changes).toEqual([[70, 'track-press']])
  })

  it('reads the value down the Root when vertical', () => {
    const { before, changes, input } = render({ orientation: 'vertical' })
    expect(input.getAttribute('aria-orientation')).toBe('vertical')
    pointer(before, 'pointerdown', { y: 25 })
    expect(changes).toEqual([[25, 'track-press']])
  })

  it('follows a hovering mouse with moveOnHover, never a touch, and commits on leave', () => {
    const { root, after, changes, commits } = render({ moveOnHover: true })
    pointer(after, 'pointermove', { x: 130, buttons: 0 })
    pointer(after, 'pointermove', { x: 170, buttons: 0, pointerType: 'touch' })
    expect(changes).toEqual([[65, 'pointer']])
    expect(commits).toEqual([])
    pointer(root, 'pointerleave', { buttons: 0 })
    expect(commits).toEqual([[65, 'pointer']])
  })

  it('moves with the keys on its own input only', () => {
    const { input, field, changes, commits } = render()
    expect(key(field, 'ArrowLeft')).toBe(true)
    expect(changes).toEqual([])
    expect(key(input, 'ArrowLeft')).toBe(false)
    expect(changes).toEqual([[49, 'keyboard']])
    expect(commits).toEqual([[49, 'keyboard']])
  })

  it('reports a change of the input value with reason input-change', () => {
    const { input, changes, commits } = render()
    input.value = '33'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(changes).toEqual([[33, 'input-change']])
    expect(commits).toEqual([[33, 'input-change']])
  })

  it('keeps a controlled value the owner does not update', () => {
    const { input, root, changes } = render({ value: 30 })
    key(input, 'ArrowRight')
    expect(changes).toEqual([[31, 'keyboard']])
    expect(input.getAttribute('value')).toBe('30')
    expect(root.style.getPropertyValue('--image-compare-position')).toBe('30%')
  })

  it('asks again for a value the owner refused, on each press and each hover', () => {
    const { before, root, changes } = render({ value: 30, moveOnHover: true })
    for (let press = 0; press < 2; press += 1) {
      pointer(before, 'pointerdown', { x: 40 })
      pointer(document.body, 'pointermove', { x: 40 })
      pointer(document.body, 'pointerup', { x: 40, buttons: 0 })
    }
    expect(changes).toEqual([
      [20, 'track-press'],
      [20, 'track-press'],
    ])
    changes.length = 0
    for (let hover = 0; hover < 2; hover += 1) {
      pointer(before, 'pointermove', { x: 80, buttons: 0 })
      pointer(before, 'pointermove', { x: 80, buttons: 0 })
      root.dispatchEvent(new MouseEvent('pointerleave'))
    }
    expect(changes).toEqual([
      [40, 'pointer'],
      [40, 'pointer'],
    ])
  })

  it('ignores presses, keys and hover when disabled', () => {
    const { before, after, input, root, changes } = render({ disabled: true, moveOnHover: true })
    expect(input.hasAttribute('disabled')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    pointer(before, 'pointerdown', { x: 40 })
    pointer(document.body, 'pointerup', { x: 40, buttons: 0 })
    key(input, 'Home')
    pointer(after, 'pointermove', { x: 150, buttons: 0 })
    expect(changes).toEqual([])
  })

  it('warns in development when the input has no name', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render({}, { 'aria-label': undefined })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ImageCompare'))
  })
})
