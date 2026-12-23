// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'

async function loadAvatar() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/avatar')
  const { bindPart } = await import('../../src/primitive')
  return { ...k, kernel, ...module, bindPart }
}

interface FakeImage {
  complete: boolean
  naturalWidth: number
  onload: (() => void) | null
  onerror: (() => void) | null
  src: string
}

describe('avatarPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadAvatar>>
  const images: FakeImage[] = []
  const OriginalImage = window.Image
  let cached = false
  beforeAll(async () => {
    s = await loadAvatar()
  })
  beforeEach(() => {
    cached = false
    images.length = 0
    window.Image = function FakeImage() {
      let src = ''
      const image = {
        complete: false,
        naturalWidth: 0,
        onload: null,
        onerror: null,
        get src() {
          return src
        },
        set src(value: string) {
          src = value
          if (cached) Object.assign(image, { complete: true, naturalWidth: 1 })
        },
      }
      images.push(image)
      return image
    } as unknown as typeof window.Image
  })
  afterEach(() => {
    window.Image = OriginalImage
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const create = (env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.avatarPrimitive, { host: s.testHost.host(env) })
  const parts = (instance: ReturnType<typeof create>, image = {}, fallback = {}) => ({
    root: s.testHost.render(instance, 'root'),
    image: s.testHost.render(instance, 'image', image),
    fallback: s.testHost.render(instance, 'fallback', fallback),
  })
  const api = (instance: ReturnType<typeof create>) =>
    instance.api as import('../../src/avatar').AvatarApi

  it('has a root, an image and a fallback, the latter two the `avatar` capability`s', () => {
    expect(s.avatarTags).toEqual({ root: 'span', image: 'img', fallback: 'span' })
    const { root, image, fallback } = s.avatarPrimitive.slots
    expect(root.names).toEqual(['data-slot'])
    expect(image.names).toEqual([
      'data-slot',
      'data-loading',
      'data-error',
      'aria-hidden',
      'data-starting-style',
      'data-ending-style',
      'crossOrigin',
      'referrerPolicy',
      'sizes',
      'srcSet',
      'src',
    ])
    expect(fallback.names).toEqual(['data-slot'])
    expect(Object.keys(image.props)).toEqual([
      'src',
      'srcSet',
      'sizes',
      'crossOrigin',
      'referrerPolicy',
      'keepMounted',
      'onLoadingStatusChange',
    ])
    expect(fallback.props).toMatchObject({ delay: { kind: 'number', default: 0 } })
    expect(image.props.keepMounted).toMatchObject({ kind: 'boolean', default: false })
    expect(Object.keys(image.on)).toEqual(['load', 'error'])
    expect(s.avatarPrimitive.capabilities).toEqual({
      avatar: { name: 'avatar', slots: ['image', 'fallback'] },
    })
  })

  it('renders the fallback and no image on the server, and a kept image hidden', () => {
    const instance = create('server')
    const { root, image, fallback } = parts(instance, { src: 'a.png' })
    expect(root.result.state).toEqual({ imageLoadingStatus: 'idle' })
    expect(image.result.present).toBe(false)
    expect(fallback.result.present).toBe(true)
    expect(s.testHost.render(instance, 'fallback', { delay: 100 }).result.present).toBe(false)
    const kept = create('server')
    const keptImage = s.testHost.render(kept, 'image', { src: 'a.png', keepMounted: true })
    expect(keptImage.result.present).toBe(true)
    expect(keptImage.result.attrs).toMatchObject({ 'aria-hidden': 'true', src: 'a.png' })
    expect(keptImage.result.attrs['data-loading']).toBe(undefined)
  })

  it('preloads, shows the image once loaded with its enter, and reports each status once', async () => {
    const instance = create()
    const onLoadingStatusChange = vi.fn()
    const { root, image, fallback } = parts(instance, { src: 'a.png', onLoadingStatusChange })
    api(instance).image()
    expect(images.map((one) => one.src)).toEqual(['a.png'])
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading']])
    expect(fallback.result.present).toBe(true)
    images[0].onload!()
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
    expect(image.result.present).toBe(true)
    expect(image.result.attrs['data-starting-style']).toBe('')
    expect(image.result.state).toEqual({
      imageLoadingStatus: 'loaded',
      transitionStatus: 'starting',
    })
    expect(fallback.result.present).toBe(false)
    expect(root.result.state).toEqual({ imageLoadingStatus: 'loaded' })
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(image.result.attrs['data-starting-style']).toBe(undefined)
  })

  it('evaluates each part once per status change', () => {
    const instance = create()
    const { root, image, fallback } = parts(instance, { src: 'a.png' })
    api(instance).image()
    const before = [root.renders, image.renders, fallback.renders]
    images[0].onerror!()
    expect([root.renders, image.renders, fallback.renders]).toEqual(before.map((n) => n + 1))
  })

  it('stays silent on a swap between two cached images, and sets `idle` on unmount', () => {
    cached = true
    const instance = create()
    const onLoadingStatusChange = vi.fn()
    const { image, fallback } = parts(instance, { src: 'a.png', onLoadingStatusChange })
    const stop = api(instance).image()
    const unmount = api(instance).mountImage()
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
    expect(image.result.present).toBe(true)
    stop()
    image.unmount()
    s.testHost.render(instance, 'image', { src: 'b.png', onLoadingStatusChange })
    api(instance).image()
    expect(images.map((one) => one.src)).toEqual(['a.png', 'b.png'])
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
    unmount()
    expect(instance.state.imageLoadingStatus).toBe('idle')
    expect(fallback.result.present).toBe(true)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
  })

  it('reports nothing again when the Image unmounts and mounts again before it loads', () => {
    const instance = create()
    const onLoadingStatusChange = vi.fn()
    parts(instance, { src: 'a.png', onLoadingStatusChange })
    const stop = api(instance).image()
    const unmount = api(instance).mountImage()
    stop()
    unmount()
    expect(instance.state.imageLoadingStatus).toBe('idle')
    api(instance).image()
    api(instance).mountImage()
    images[1].onload!()
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
  })

  it('ignores the old source once stopped', () => {
    const instance = create()
    parts(instance, { src: 'a.png' })
    const stop = api(instance).image()
    stop()
    images[0].onload!()
    expect(instance.state.imageLoadingStatus).toBe('loading')
  })

  it('exits the image when it stops being loaded, at once without animations', () => {
    vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
    const instance = create()
    const { image } = parts(instance, { src: 'a.png' })
    api(instance).image()
    images[0].onload!()
    const element = document.createElement('img')
    const unbind = s.bindPart(instance, 'image', element, {}, { presence: false })
    api(instance).setStatus('error')
    expect(image.result.present).toBe(false)
    expect(image.result.state.transitionStatus).toBe(undefined)
    unbind()
  })

  it('shows the fallback after `delay`, and keeps it once shown', () => {
    vi.useFakeTimers()
    const instance = create()
    const fallback = s.testHost.render(instance, 'fallback', { delay: 100 })
    const stop = api(instance).fallback()
    vi.advanceTimersByTime(99)
    expect(fallback.result.present).toBe(false)
    vi.advanceTimersByTime(1)
    expect(fallback.result.present).toBe(true)
    stop()
    fallback.unmount()
    const again = s.testHost.render(instance, 'fallback', { delay: 500 })
    api(instance).fallback()
    expect(again.result.present).toBe(true)
  })

  it('cancels the delay on stop, and clears it on destroy', () => {
    vi.useFakeTimers()
    const instance = create()
    const fallback = s.testHost.render(instance, 'fallback', { delay: 100 })
    api(instance).fallback()()
    vi.advanceTimersByTime(100)
    expect(fallback.result.present).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reads a `keepMounted` element`s status and its load events through bindPart', () => {
    const instance = create()
    const onLoadingStatusChange = vi.fn()
    const props = { src: 'a.png', keepMounted: true, onLoadingStatusChange }
    const image = s.testHost.render(instance, 'image', props)
    const element = document.createElement('img')
    element.src = 'a.png'
    const unbind = s.bindPart(instance, 'image', element, props, { presence: false })
    expect(api(instance).image()).toBeTypeOf('function')
    expect(images).toHaveLength(0)
    expect(image.result.attrs).toMatchObject({ 'data-loading': '', 'aria-hidden': 'true' })
    const onLoad = vi.fn((event: Event & { preventBaseUIHandler?: () => void }) =>
      event.preventBaseUIHandler!(),
    )
    unbind.update({ ...props, onLoad })
    element.dispatchEvent(new Event('load'))
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(instance.state.imageLoadingStatus).toBe('loading')
    unbind.update(props)
    element.dispatchEvent(new Event('load'))
    expect(image.result.attrs['data-loading']).toBe(undefined)
    expect(image.result.attrs['aria-hidden']).toBe(undefined)
    expect(image.result.state.transitionStatus).toBe('starting')
    element.dispatchEvent(new Event('error'))
    expect(image.result.attrs['data-error']).toBe('')
    expect(image.result.present).toBe(true)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded'], ['error']])
    unbind()
  })

  it('reads a `keepMounted` image`s load events through the Root when its element is not bound', () => {
    const instance = create()
    const onLoadingStatusChange = vi.fn()
    const props = { src: 'a.png', keepMounted: true, onLoadingStatusChange }
    s.testHost.render(instance, 'image', props)
    const root = document.createElement('span')
    const image = root.appendChild(document.createElement('img'))
    image.src = 'a.png'
    const unbindRoot = s.bindPart(instance, 'root', root, {}, { presence: false })
    api(instance).image()
    image.dispatchEvent(new Event('load'))
    expect(instance.state.imageLoadingStatus).toBe('loaded')
    const unbindImage = s.bindPart(instance, 'image', image, props, { presence: false })
    api(instance).setStatus('loading')
    root.dispatchEvent(new Event('error'))
    image.dispatchEvent(new Event('error'))
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded'], ['loading'], ['error']])
    unbindImage()
    unbindRoot()
    image.dispatchEvent(new Event('load'))
    expect(instance.state.imageLoadingStatus).toBe('error')
  })

  it('keeps its runtime when destroyed and kept again in the same task', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const instance = create()
    const fallback = s.testHost.render(instance, 'fallback', { delay: 100 })
    instance.keep()
    api(instance).fallback()
    instance.destroy()
    api(instance).fallback()
    instance.keep()
    await Promise.resolve()
    vi.advanceTimersByTime(100)
    expect(fallback.result.present).toBe(true)
    instance.destroy()
    await Promise.resolve()
    expect(vi.getTimerCount()).toBe(0)
  })
})
