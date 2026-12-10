// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { bindPart } from '../../src/primitive'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** jsdom lays nothing out: every element is 400 by 300 and every image a loaded 1,200 by 800. */
const layout = () => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(1200)
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(800)
}

describe('imageCropperPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let cropper: typeof import('../../src/image-cropper')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    cropper = await import('../../src/image-cropper')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(cropper.imageCropperPrimitive, {
      host: k.testHost.host(),
      options: { name: 'crop', ...options },
    })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }
  /** A Root with its hidden input, a Viewport holding the Image and the Area, and the Status. */
  const crop = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const root = render(instance, 'root', 'div').element
    const input = render(instance, 'hiddenInput', 'input').element as HTMLInputElement
    const viewport = render(instance, 'viewport', 'div', {}, root).element
    const image = render(instance, 'image', 'img', { src: 'photo.png' }, viewport).element
    const area = render(instance, 'area', 'div', {}, viewport)
    render(instance, 'instructions', 'span', {}, area.element)
    const handle = render(instance, 'handle', 'div', { position: 'right' }, area.element)
    const status = render(instance, 'status', 'div', {}, root).element
    return { instance, root, input, viewport, image, area, handle, status }
  }

  it('renders the Root as a named group and holds back the Area until the image is measured', async () => {
    const { root, image, area, input, status } = crop()
    await flush()
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Image cropper')
    expect(image.getAttribute('src')).toBe('photo.png')
    expect(image.getAttribute('draggable')).toBe('false')
    expect(area.element.isConnected).toBe(false)
    expect(input.getAttribute('type')).toBe('hidden')
    expect(input.getAttribute('value')).toBe('')
    expect(status.getAttribute('role')).toBe('status')
  })

  it('makes the automatic crop once the Viewport and the Image are measured', async () => {
    layout()
    const onValueChange = vi.fn()
    const { root, area, input } = crop({ onValueChange })
    await flush()
    expect(root.hasAttribute('data-ready')).toBe(true)
    expect(area.element.isConnected).toBe(true)
    expect(area.element.getAttribute('role')).toBe('slider')
    expect(area.element.getAttribute('aria-describedby')).toBe('instructions-generated')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('initial')
    expect(JSON.parse(input.getAttribute('value')!)).toMatchObject(onValueChange.mock.calls[0][0])
  })

  it('moves the crop with an arrow key on the Area and handles no key on an edge Handle', async () => {
    layout()
    const onValueChange = vi.fn()
    const { area, handle } = crop({ onValueChange })
    await flush()
    const before = onValueChange.mock.calls.at(-1)![0]
    const key = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    area.element.dispatchEvent(key)
    expect(key.defaultPrevented).toBe(true)
    expect(onValueChange.mock.calls.at(-1)![0].x).toBeGreaterThan(before.x)
    expect(area.element.hasAttribute('data-focus-visible')).toBe(true)
    const calls = onValueChange.mock.calls.length
    const handleKey = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    })
    handle.element.dispatchEvent(handleKey)
    expect(handleKey.defaultPrevented).toBe(false)
    expect(onValueChange).toHaveBeenCalledTimes(calls)
  })

  it('hides every Handle from the accessibility tree with no role and no tab index', async () => {
    layout()
    const { instance, area, handle } = crop()
    await flush()
    const corner = render(instance, 'handle', 'div', { position: 'top-left' }, area.element)
    await flush()
    for (const element of [handle.element, corner.element]) {
      expect(element.hasAttribute('tabindex')).toBe(false)
      expect(element.hasAttribute('role')).toBe(false)
      expect(element.getAttribute('aria-hidden')).toBe('true')
    }
    expect(handle.element.hasAttribute('data-edge')).toBe(true)
    expect(corner.element.hasAttribute('data-corner')).toBe(true)
  })

  it('warns for two Handles at one position once both are in the document', async () => {
    layout()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { instance, area } = crop()
    await flush()
    const detached = document.createElement('div')
    const first = document.createElement('div')
    const second = document.createElement('div')
    detached.append(first, second)
    const unbinds = [first, second].map((element) =>
      bindPart(instance as never, 'handle', element, { position: 'bottom' }),
    )
    expect(warn).not.toHaveBeenCalled()
    area.element.append(detached)
    ;(instance.api as unknown as { controller: { update(): void } }).controller.update()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('bottom')
    for (const unbind of unbinds) unbind()
  })

  it('assigns the actions while the Root is bound', async () => {
    const actionsRef = { current: null as unknown }
    const instance = create({ actionsRef })
    const root = render(instance, 'root', 'div')
    await flush()
    expect(typeof (actionsRef.current as { reset: unknown }).reset).toBe('function')
    root.unmount()
    expect(actionsRef.current).toBe(null)
  })
})
