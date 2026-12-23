// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadAnimatedImage() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/animated-image')
  const { reset } = await import('@hamur/ui-utils/warn')
  return { ...k, kernel, ...module, reset }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function stubMotion(reduce: boolean) {
  const listeners = new Set<() => void>()
  const list = {
    matches: reduce,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  window.matchMedia = ((query: string) => {
    expect(query).toBe('(prefers-reduced-motion: reduce)')
    return list
  }) as never
  return {
    listeners,
    turn(value: boolean) {
      list.matches = value
      for (const listener of Array.from(listeners)) listener()
    },
  }
}

describe('animatedImagePrimitive', () => {
  let s: Awaited<ReturnType<typeof loadAnimatedImage>>
  const unmounts: (() => void)[] = []
  const matchMedia = window.matchMedia
  beforeAll(async () => {
    s = await loadAnimatedImage()
  })
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    window.matchMedia = matchMedia
    vi.restoreAllMocks()
    s.reset()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.animatedImagePrimitive, { host: s.testHost.host(), options })
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const render = (
    options: Record<string, unknown> = {},
    image: Record<string, unknown> = {},
    control: Record<string, unknown> = {},
  ) => {
    const instance = create(options)
    const props = { src: 'cat.gif', ...image }
    const button = part(instance, 'playControl', { tag: 'button', props: control }).element
    const picture = document.createElement('picture')
    document.body.append(picture)
    const source = part(instance, 'source', {
      tag: 'source',
      props: { stillSrc: image.stillSrc },
      container: () => picture,
    }).element
    const img = part(instance, 'image', { tag: 'img', props, container: () => picture })
      .element as HTMLImageElement
    const still = part(instance, 'still', { tag: 'canvas' }).element as HTMLCanvasElement
    const root = part(instance, 'root', { tag: 'div' })
    return { instance, button, source, img, still, root: root.element, unmountRoot: root.unmount }
  }
  const stubImage = (complete: boolean, naturalWidth: number) => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(complete)
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(naturalWidth)
    vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(naturalWidth / 2)
  }
  const stubCanvas = () => {
    const drawImage = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never)
    return drawImage
  }

  describe('PlayControl', () => {
    it('stops and plays, named by what a press does, with no pressed state', () => {
      const onPlayingChange = vi.fn()
      const { button, root, img } = render({ onPlayingChange })
      expect(root.hasAttribute('data-playing')).toBe(true)
      expect(button.getAttribute('aria-label')).toBe('Stop animation')
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-describedby')).toBe(img.id)

      button.click()
      expect(root.hasAttribute('data-playing')).toBe(false)
      expect(button.hasAttribute('data-playing')).toBe(false)
      expect(button.getAttribute('aria-label')).toBe('Play animation')
      expect(button.hasAttribute('aria-pressed')).toBe(false)
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
      const [playing, details] = onPlayingChange.mock.calls[0]
      expect(playing).toBe(false)
      expect(details.reason).toBe('trigger-press')
      expect(details.event.type).toBe('click')
      expect(details.trigger).toBe(button)

      button.click()
      expect(root.hasAttribute('data-playing')).toBe(true)
      expect(button.getAttribute('aria-label')).toBe('Stop animation')
    })

    it('takes its names from `labels`', () => {
      const { button } = render({ labels: { pause: 'Freeze' } })
      expect(button.getAttribute('aria-label')).toBe('Freeze')
      button.click()
      expect(button.getAttribute('aria-label')).toBe('Play animation')
    })

    it.each([
      { control: { 'aria-label': 'Cat' }, label: 'Cat' },
      { control: { 'aria-labelledby': 'cat' }, label: null },
      { control: { text: 'Cat' }, label: 'Stop animation' },
    ])('keeps the name of the app: $control', ({ control, label }) => {
      const { button } = render({}, {}, control)
      expect(button.getAttribute('aria-label')).toBe(label)
    })

    it('is named by its own text', async () => {
      const { button } = render()
      expect(button.getAttribute('aria-label')).toBe('Stop animation')
      button.textContent = 'Stop'
      await tick()
      expect(button.hasAttribute('aria-label')).toBe(false)
    })

    it('keeps a controlled `playing` and reports the press', () => {
      const onPlayingChange = vi.fn()
      const { button, root, instance } = render({ playing: true, onPlayingChange })
      button.click()
      expect(onPlayingChange.mock.calls.map(([value]) => value)).toEqual([false])
      expect(root.hasAttribute('data-playing')).toBe(true)
      instance.update({ playing: false } as never)
      expect(root.hasAttribute('data-playing')).toBe(false)
    })

    it('does not stop when the change is canceled', () => {
      const onPlayingChange = vi.fn((_: boolean, details: { cancel(): void }) => details.cancel())
      const { button, root } = render({ onPlayingChange })
      button.click()
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
      expect(root.hasAttribute('data-playing')).toBe(true)
    })
  })

  describe('actionsRef', () => {
    it('plays and stops, and is emptied with the Root', () => {
      const actionsRef = { current: null as { play(): void; pause(): void } | null }
      const onPlayingChange = vi.fn()
      const { root, unmountRoot } = render({ actionsRef, onPlayingChange })
      actionsRef.current!.pause()
      expect(root.hasAttribute('data-playing')).toBe(false)
      actionsRef.current!.pause()
      actionsRef.current!.play()
      expect(root.hasAttribute('data-playing')).toBe(true)
      expect(
        onPlayingChange.mock.calls.map(([playing, details]) => [playing, details.reason]),
      ).toEqual([
        [false, 'imperative-action'],
        [true, 'imperative-action'],
      ])
      unmountRoot()
      expect(actionsRef.current).toBe(null)
    })
  })

  describe('reduced motion', () => {
    it('starts stopped with no callback, and still plays on a press', () => {
      stubMotion(true)
      const onPlayingChange = vi.fn()
      const { root, button } = render({ onPlayingChange })
      expect(root.hasAttribute('data-playing')).toBe(false)
      expect(root.hasAttribute('data-reduced-motion')).toBe(true)
      expect(onPlayingChange).not.toHaveBeenCalled()
      button.click()
      expect(root.hasAttribute('data-playing')).toBe(true)
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
    })

    it('asks a controlled one to stop', () => {
      stubMotion(true)
      const onPlayingChange = vi.fn()
      const { root } = render({ playing: true, onPlayingChange })
      expect(
        onPlayingChange.mock.calls.map(([playing, details]) => [playing, details.reason]),
      ).toEqual([[false, 'initial']])
      expect(root.hasAttribute('data-playing')).toBe(true)
    })

    it('stops when the setting turns on and starts nothing when it turns off', () => {
      const motion = stubMotion(false)
      const onPlayingChange = vi.fn()
      const { root, unmountRoot } = render({ onPlayingChange })
      expect(root.hasAttribute('data-playing')).toBe(true)
      motion.turn(true)
      expect(root.hasAttribute('data-playing')).toBe(false)
      expect(onPlayingChange.mock.calls[0][1].reason).toBe('reduced-motion')
      motion.turn(false)
      expect(root.hasAttribute('data-reduced-motion')).toBe(false)
      expect(root.hasAttribute('data-playing')).toBe(false)
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
      expect(motion.listeners.size).toBe(1)
      unmountRoot()
      expect(motion.listeners.size).toBe(0)
    })
  })

  describe('stillSrc', () => {
    const sources = { srcSet: 'cat2.gif 2x', sizes: '50vw', stillSrc: 'cat.jpg' }

    it('takes the place of the source set while stopped, with no canvas', () => {
      const { img, button, still } = render({}, sources)
      const read = () => ['src', 'srcset', 'sizes'].map((name) => img.getAttribute(name))
      expect(read()).toEqual(['cat.gif', 'cat2.gif 2x', '50vw'])
      button.click()
      expect(read()).toEqual(['cat.jpg', null, null])
      expect(img.hasAttribute('style')).toBe(false)
      expect(still.isConnected).toBe(false)
      button.click()
      expect(read()).toEqual(['cat.gif', 'cat2.gif 2x', '50vw'])
    })

    it('has a reduced-motion source until the image is played', () => {
      const { source, button } = render({}, sources)
      expect(source.isConnected).toBe(true)
      expect(source.getAttribute('media')).toBe('(prefers-reduced-motion: reduce)')
      expect(source.getAttribute('srcset')).toBe('cat.jpg')
      button.click()
      expect(source.isConnected).toBe(true)
      button.click()
      expect(source.isConnected).toBe(false)
      button.click()
      expect(source.isConnected).toBe(false)
    })

    it('keeps the source under reduced motion until a press', async () => {
      stubMotion(true)
      const { source, button } = render({}, sources)
      await tick()
      expect(source.isConnected).toBe(true)
      button.click()
      expect(source.isConnected).toBe(false)
    })

    it('drops the source when the app plays on under reduced motion', async () => {
      stubMotion(true)
      const { source } = render({ playing: true }, sources)
      expect(source.isConnected).toBe(true)
      await tick()
      expect(source.isConnected).toBe(false)
    })

    it('keeps the source when the app stops a controlled one', async () => {
      stubMotion(true)
      const { source, instance } = render({ playing: true }, sources)
      instance.update({ playing: false } as never)
      await tick()
      expect(source.isConnected).toBe(true)
    })
  })

  describe('server', () => {
    const evaluate = (options: Record<string, unknown>, props: Record<string, unknown>) => {
      const instance = s.kernel.createInstance(s.animatedImagePrimitive, {
        host: s.testHost.host('server'),
        options,
      })
      return {
        image: instance.part('image', props).evaluate(props),
        source: instance.part('source', props).evaluate(props),
        still: instance.part('still').evaluate(),
      }
    }

    it.each([
      { options: {}, src: 'cat.gif', source: true },
      { options: { defaultPlaying: false }, src: 'cat.jpg', source: false },
      { options: { playing: false }, src: 'cat.jpg', source: false },
    ])('renders $src with $options', ({ options, src, source }) => {
      const parts = evaluate(options, { src: 'cat.gif', stillSrc: 'cat.jpg' })
      expect(parts.image.attrs.src).toBe(src)
      expect(parts.source.present).toBe(source)
      expect(parts.still.present).toBe(false)
    })

    it('renders the animated image and no picture parts without a still', () => {
      const parts = evaluate({ defaultPlaying: false }, { src: 'cat.gif' })
      expect(parts.image.attrs.src).toBe('cat.gif')
      expect(parts.image.attrs['data-loading']).toBe(undefined)
      expect(parts.source.present).toBe(false)
      expect(s.hasAnimatedImagePicture({})).toBe(false)
      expect(s.hasAnimatedImagePicture({ stillSrc: 'cat.jpg' })).toBe(true)
    })
  })

  describe('Still', () => {
    it('draws the first frame of an image that loaded before it was bound', () => {
      stubImage(true, 40)
      const drawImage = stubCanvas()
      const { img, still, button } = render()
      expect(still.isConnected).toBe(true)
      expect(still.getAttribute('aria-hidden')).toBe('true')
      expect(drawImage).toHaveBeenLastCalledWith(img, 0, 0, 40, 20)
      expect([still.width, still.height]).toEqual([40, 20])
      expect(still.hasAttribute('data-visible')).toBe(false)
      expect(still.style.visibility).toBe('hidden')
      expect(img.style.opacity).toBe('')

      button.click()
      expect(still.hasAttribute('data-visible')).toBe(true)
      expect(still.style.visibility).toBe('')
      expect(img.style.opacity).toBe('0')
      expect(img.hasAttribute('hidden')).toBe(false)
      expect(img.hasAttribute('aria-hidden')).toBe(false)

      button.click()
      expect(still.hasAttribute('data-visible')).toBe(false)
      expect(img.style.opacity).toBe('')
    })

    it('hides a stopped image until its first frame is drawn', () => {
      stubImage(false, 0)
      const drawImage = stubCanvas()
      const { img, still } = render({ defaultPlaying: false })
      expect(img.hasAttribute('data-loading')).toBe(true)
      expect(img.style.opacity).toBe('0')
      expect(still.hasAttribute('data-visible')).toBe(false)
      stubImage(true, 40)
      img.dispatchEvent(new Event('load'))
      expect(drawImage).toHaveBeenCalledTimes(1)
      expect(img.hasAttribute('data-loading')).toBe(false)
      expect(still.hasAttribute('data-visible')).toBe(true)
    })

    it('keeps the last frame while a new source loads, then draws the new one', async () => {
      stubImage(true, 40)
      const drawImage = stubCanvas()
      const { img, still } = render({ defaultPlaying: false })
      const drawn = drawImage.mock.calls.length
      stubImage(false, 0)
      img.setAttribute('src', 'dog.gif')
      await tick()
      expect(img.hasAttribute('data-loading')).toBe(true)
      expect(still.hasAttribute('data-visible')).toBe(true)
      expect(img.style.opacity).toBe('0')
      expect(drawImage).toHaveBeenCalledTimes(drawn)
      stubImage(true, 60)
      img.dispatchEvent(new Event('load'))
      expect(drawImage).toHaveBeenLastCalledWith(img, 0, 0, 60, 30)
    })

    it('leaves the image visible with no canvas after an error', () => {
      stubImage(false, 0)
      stubCanvas()
      const { img, still } = render({ defaultPlaying: false })
      expect(still.isConnected).toBe(true)
      img.dispatchEvent(new Event('error'))
      expect(still.isConnected).toBe(false)
      expect(img.hasAttribute('data-error')).toBe(true)
      expect(img.style.opacity).toBe('')
    })

    it('leaves the image visible when it cannot be drawn', () => {
      stubImage(true, 40)
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
      const { img, still, button } = render()
      button.click()
      expect(still.hasAttribute('data-visible')).toBe(false)
      expect(img.style.opacity).toBe('')
    })
  })

  describe('onLoadingStatusChange', () => {
    it('reports each status once', () => {
      stubImage(false, 0)
      const onLoadingStatusChange = vi.fn()
      const { img } = render({}, { stillSrc: 'cat.jpg', onLoadingStatusChange })
      expect(onLoadingStatusChange.mock.calls).toEqual([['loading']])
      img.dispatchEvent(new Event('load'))
      img.dispatchEvent(new Event('load'))
      expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
      img.dispatchEvent(new Event('error'))
      expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded'], ['error']])
    })
  })

  describe('warnings', () => {
    const warnings = () => vi.mocked(console.warn).mock.calls.map(([message]) => String(message))

    it('warns about an image that cannot be stopped, has no alt and no still', async () => {
      const instance = create()
      part(instance, 'image', { tag: 'img', props: { src: 'cat.gif' } })
      part(instance, 'root', { tag: 'div' })
      await tick()
      expect(warnings()).toHaveLength(3)
      expect(warnings()[0]).toContain('no AnimatedImage.PlayControl is rendered')
      expect(warnings()[1]).toContain('no `alt` attribute')
      expect(warnings()[2]).toContain('no AnimatedImage.Still is rendered')
    })

    it('warns about a PlayControl after the Image', async () => {
      const instance = create()
      const { element } = part(instance, 'image', {
        tag: 'img',
        props: { src: 'cat.gif', stillSrc: 'cat.jpg' },
      })
      element.setAttribute('alt', '')
      part(instance, 'playControl', { tag: 'button' })
      part(instance, 'root', { tag: 'div' })
      await tick()
      expect(warnings()).toHaveLength(1)
      expect(warnings()[0]).toContain('the PlayControl follows the Image')
    })

    it('does not warn about a complete one', async () => {
      const { img } = render()
      img.setAttribute('alt', '')
      await tick()
      expect(warnings()).toEqual([])
    })
  })
})
