// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

describe('the duration of a MediaPlayer whose media reports none', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let player: typeof import('../../src/media-player-primitive')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    player = await import('../../src/media-player-primitive')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
  })

  const setup = (own: number, options: Record<string, unknown>) => {
    const instance = k.kernel.createInstance(player.mediaPlayerPrimitive as never, {
      host: k.testHost.host(),
      options,
    }) as any
    const root = mount(instance, 'root', { tag: 'div' })
    unmounts.push(root.unmount)
    const handle = mount(instance, 'media', { tag: 'audio', container: () => root.element })
    unmounts.push(handle.unmount)
    const media = handle.element as HTMLAudioElement
    const report = (duration: number) => {
      Object.defineProperty(media, 'duration', { configurable: true, value: duration })
      media.dispatchEvent(new Event('durationchange'))
    }
    report(own)
    instance.hydrated()
    return {
      instance,
      media,
      report,
      duration: () => player.getMediaPlayerSnapshot(instance.state, instance.options).duration,
    }
  }

  it.each([{ own: Infinity }, { own: NaN }])('is the prop for $own', ({ own }) => {
    expect(setup(own, { duration: 12 }).duration()).toBe(12)
    expect(setup(own, {}).duration()).toBe(own)
    expect(setup(own, { duration: 0 }).duration()).toBe(own)
  })

  it("is the element's once it has one", () => {
    const { report, duration } = setup(Infinity, { duration: 12 })
    expect(duration()).toBe(12)
    report(11.5)
    expect(duration()).toBe(11.5)
  })

  it('follows a new prop', () => {
    const { instance, duration } = setup(Infinity, { duration: 12 })
    instance.update({ duration: 20 })
    instance.api.sync()
    expect(duration()).toBe(20)
  })

  it('limits defaultCurrentTime', () => {
    const { media } = setup(Infinity, { duration: 12, defaultCurrentTime: 30 })
    media.dispatchEvent(new Event('loadedmetadata'))
    expect(media.currentTime).toBe(12)
  })
})
