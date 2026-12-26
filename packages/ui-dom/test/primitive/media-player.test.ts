// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadMediaPlayer() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const primitive = await import('../../src/media-player-primitive')
  return { ...k, kernel, ...primitive }
}

const mediaOf = (part: { element: Element } | undefined) => part!.element as HTMLMediaElement

describe('MediaPlayer through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadMediaPlayer>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadMediaPlayer()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const setup = (options: Record<string, unknown> = {}, { media = true } = {}) => {
    const instance = s.kernel.createInstance(s.mediaPlayerPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const root = render(instance, 'root', { tag: 'div' })
    const container = () => root.element
    const video = media ? render(instance, 'media', { tag: 'video', container }) : undefined
    const mute = render(instance, 'muteButton', { tag: 'button', container })
    const play = render(instance, 'playButton', { tag: 'button', container })
    instance.hydrated()
    return { instance, root: root.element, video, mute: mute.element, play: play.element }
  }

  it('renders the Root as a named group out of the Tab order, paused', () => {
    const { root } = setup()
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Media player')
    expect(root.getAttribute('tabindex')).toBe('-1')
    expect(root.hasAttribute('data-paused')).toBe(true)
  })

  it('mutes on a press and names the button by what a press does next', () => {
    const onMutedChange = vi.fn()
    const { root, video, mute } = setup({ onMutedChange })
    expect(mute.getAttribute('aria-label')).toBe('Mute')
    ;(mute as HTMLButtonElement).click()
    expect(mediaOf(video).muted).toBe(true)
    mediaOf(video).dispatchEvent(new Event('volumechange'))
    expect(onMutedChange.mock.lastCall?.[0]).toBe(true)
    expect(onMutedChange.mock.lastCall?.[1].reason).toBe('trigger-press')
    expect(root.hasAttribute('data-muted')).toBe(true)
    expect(mute.getAttribute('aria-label')).toBe('Unmute')
  })

  it("reads the media's own events while the Media is bound, and none after its unbind", () => {
    const { root, video } = setup()
    const element = mediaOf(video)
    element.muted = true
    element.dispatchEvent(new Event('volumechange'))
    expect(root.hasAttribute('data-muted')).toBe(true)
    video!.unmount()
    element.muted = false
    element.dispatchEvent(new Event('volumechange'))
    expect(root.hasAttribute('data-muted')).toBe(true)
  })

  it('seeks once when metadata is already available at attachment', () => {
    vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(1)
    vi.spyOn(HTMLMediaElement.prototype, 'duration', 'get').mockReturnValue(90)
    const { video } = setup({ defaultCurrentTime: 30 })
    const element = mediaOf(video)
    expect(element.currentTime).toBe(30)
    element.currentTime = 45
    element.dispatchEvent(new Event('loadedmetadata'))
    expect(element.currentTime).toBe(45)
  })

  it('reads settings from a replacement Media and disables controls in its absence', () => {
    const { instance, root, video, mute } = setup()
    const first = mediaOf(video)
    first.muted = true
    first.volume = 0.25
    first.dispatchEvent(new Event('volumechange'))
    video!.unmount()
    expect.soft(mute.getAttribute('aria-disabled')).toBe('true')
    render(instance, 'media', { tag: 'video', container: () => root })
    expect.soft(mute.getAttribute('aria-label')).toBe('Mute')
    expect(instance.state.snapshot?.volume).toBe(1)
  })

  it('writes controlled settings to a replacement Media', () => {
    const { instance, root, video } = setup({ volume: 0.3, muted: true })
    video!.unmount()
    const next = mediaOf(render(instance, 'media', { tag: 'video', container: () => root }))
    expect(next.volume).toBe(0.3)
    expect(next.muted).toBe(true)
  })

  it('toggles mute with the M key on the Root', () => {
    const { root, video } = setup()
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }))
    expect(mediaOf(video).muted).toBe(true)
  })

  it('keeps the buttons focusable and aria-disabled without a Media, and logs it once', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { instance, play } = setup({}, { media: false })
    ;(instance.api as unknown as { sync(): void }).sync()
    ;(instance.api as unknown as { sync(): void }).sync()
    expect(error).toHaveBeenCalledTimes(0)
    await Promise.resolve()
    expect(error).toHaveBeenCalledTimes(1)
    expect(error.mock.calls[0][0]).toMatch(/has no MediaPlayer\.Media/)
    expect(play.getAttribute('aria-disabled')).toBe('true')
    expect(play.hasAttribute('disabled')).toBe(false)
  })

  it('sets actionsRef while the Root is bound', () => {
    const actionsRef = { current: null as unknown }
    const { instance } = setup({ actionsRef })
    expect(actionsRef.current).toBe(
      (instance.api as unknown as { controller: { actions: unknown } }).controller.actions,
    )
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    expect(actionsRef.current).toBe(null)
  })
})
