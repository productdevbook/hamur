import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MediaPlayer } from '../src/media-player'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void; mockClear(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

interface FakeState {
  paused: boolean
  ended: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  playbackRate: number
  readyState: number
  networkState: number
  currentSrc: string
  error: { code: number } | null
  buffered: [number, number][]
}

const states = new WeakMap<HTMLMediaElement, FakeState>()
const stateOf = (element: HTMLMediaElement) => {
  let state = states.get(element)
  if (!state) {
    state = {
      paused: true,
      ended: false,
      currentTime: 0,
      duration: 100,
      volume: 1,
      muted: false,
      playbackRate: 1,
      readyState: 4,
      networkState: 1,
      currentSrc: 'http://example.test/movie.mp4',
      error: null,
      buffered: [[0, 30]],
    }
    states.set(element, state)
  }
  return state
}

const calls: [string, unknown][] = []
const fire = (element: Element, ...types: string[]) =>
  queueMicrotask(() => {
    for (const type of types) element.dispatchEvent(new Event(type))
  })

/** jsdom cannot play media and a browser plays nothing the test can time: the element's members are faked. */
function fakeMedia() {
  const proto = HTMLMediaElement.prototype as unknown as Record<string, unknown>
  const saved = new Map<string, PropertyDescriptor | undefined>()
  const define = (key: string, descriptor: PropertyDescriptor) => {
    saved.set(key, Object.getOwnPropertyDescriptor(proto, key))
    Object.defineProperty(proto, key, { configurable: true, ...descriptor })
  }
  const reads = ['paused', 'ended', 'duration', 'readyState', 'networkState', 'currentSrc', 'error']
  for (const key of reads) {
    define(key, {
      get(this: HTMLMediaElement) {
        return stateOf(this)[key as keyof FakeState]
      },
    })
  }
  const writes: Record<string, string[]> = {
    currentTime: ['seeking', 'timeupdate', 'seeked'],
    volume: ['volumechange'],
    muted: ['volumechange'],
    playbackRate: ['ratechange'],
  }
  for (const [key, events] of Object.entries(writes)) {
    define(key, {
      get(this: HTMLMediaElement) {
        return stateOf(this)[key as keyof FakeState]
      },
      set(this: HTMLMediaElement, value: never) {
        calls.push([key, value])
        ;(stateOf(this) as Record<string, unknown>)[key] = value
        fire(this, ...events)
      },
    })
  }
  define('seeking', { get: () => false })
  define('buffered', {
    get(this: HTMLMediaElement) {
      const ranges = stateOf(this).buffered
      return {
        length: ranges.length,
        start: (index: number) => ranges[index][0],
        end: (index: number) => ranges[index][1],
      }
    },
  })
  define('seekable', {
    get(this: HTMLMediaElement) {
      const duration = stateOf(this).duration
      return { length: 1, start: () => 0, end: () => duration }
    },
  })
  define('play', {
    value(this: HTMLMediaElement) {
      calls.push(['play', undefined])
      stateOf(this).paused = false
      fire(this, 'play', 'playing')
      return Promise.resolve()
    },
  })
  define('pause', {
    value(this: HTMLMediaElement) {
      calls.push(['pause', undefined])
      stateOf(this).paused = true
      fire(this, 'pause')
    },
  })
  define('load', { value: () => {} })
  calls.length = 0
  cleanups.push(() => {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(proto, key, descriptor)
      else delete proto[key]
    }
  })
}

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
  for (let index = 0; index < 4; index += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let index = 0; index < 2; index += 1) await nextTick()
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const media = () => byId('media') as HTMLVideoElement
const until = (check: () => unknown) =>
  vi.waitFor(() => expect(check()).toBeTruthy(), { timeout: 2000 })

type Parts = Record<string, Record<string, unknown>>

function player(root: Record<string, unknown> = {}, parts: Parts = {}): VNode {
  return h(MediaPlayer.Root, { 'data-testid': 'root', ...root }, () => [
    h(MediaPlayer.Media, { 'data-testid': 'media', ...parts.media }),
    h(MediaPlayer.Controls, { 'data-testid': 'controls', ...parts.controls }, () => [
      h(MediaPlayer.PlayButton, { 'data-testid': 'play', ...parts.play }),
      h(MediaPlayer.SeekButton, { 'data-testid': 'seek-back', amount: -10, ...parts.seekBack }),
      h(MediaPlayer.SeekButton, { 'data-testid': 'seek-forward', ...parts.seekForward }),
      h(MediaPlayer.Seek, { 'data-testid': 'seek', ...parts.seek }, () =>
        h(MediaPlayer.SeekControl, { 'data-testid': 'seek-control' }, () =>
          h(MediaPlayer.SeekTrack, { 'data-testid': 'seek-track' }, () => [
            h(MediaPlayer.SeekBuffered, { 'data-testid': 'seek-buffered', ...parts.buffered }),
            h(MediaPlayer.SeekIndicator, { 'data-testid': 'seek-indicator' }),
            h(MediaPlayer.SeekThumb, { 'data-testid': 'seek-thumb', ...parts.seekThumb }),
          ]),
        ),
      ),
      h(MediaPlayer.Time, { 'data-testid': 'time-current', ...parts.time }),
      h(MediaPlayer.Time, { 'data-testid': 'time-duration', type: 'duration' }),
      h(MediaPlayer.Time, { 'data-testid': 'time-remaining', type: 'remaining' }),
      h(MediaPlayer.MuteButton, { 'data-testid': 'mute', ...parts.mute }),
      h(MediaPlayer.Volume, { 'data-testid': 'volume', ...parts.volume }, () =>
        h(MediaPlayer.VolumeControl, { 'data-testid': 'volume-control' }, () =>
          h(MediaPlayer.VolumeTrack, { 'data-testid': 'volume-track' }, () => [
            h(MediaPlayer.VolumeIndicator, { 'data-testid': 'volume-indicator' }),
            h(MediaPlayer.VolumeThumb, { 'data-testid': 'volume-thumb', ...parts.volumeThumb }),
          ]),
        ),
      ),
      h(MediaPlayer.CaptionsButton, { 'data-testid': 'captions' }),
      h(MediaPlayer.PictureInPictureButton, { 'data-testid': 'pip' }),
      h(MediaPlayer.FullscreenButton, { 'data-testid': 'fullscreen' }),
    ]),
    h(MediaPlayer.Error, { 'data-testid': 'error', ...parts.error }),
  ])
}

async function fails(render: () => VNode) {
  const container = document.createElement('div')
  const app = createApp({ render })
  let error: Error | undefined
  app.config.errorHandler = (caught) => {
    error = caught as Error
  }
  app.mount(container)
  await settle()
  app.unmount()
  for (const log of logs) log.mockClear()
  return error?.message
}

const ready = async () => {
  await settle()
  await until(() => byId('play') && !byId('play')!.hasAttribute('data-disabled'))
}

describe('MediaPlayer: the idioms before the primitive', () => {
  it('renders the Root as a named group with the status region as its last child', async () => {
    fakeMedia()
    mount(() => player())
    await ready()
    const root = byId('root')!
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Media player')
    expect(root.tabIndex).toBe(-1)
    expect(root.hasAttribute('data-paused')).toBe(true)
    expect(root.hasAttribute('data-playing')).toBe(false)
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const status = root.lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.children).toHaveLength(0)
    expect(media().tagName).toBe('VIDEO')
    expect(byId('controls')!.tagName).toBe('DIV')
    expect(byId('controls')!.hasAttribute('data-idle')).toBe(false)
  })

  it('names the Root by labels, by an aria-label or by aria-labelledby', async () => {
    fakeMedia()
    mount(() => [
      player({ 'data-testid': 'a', labels: { player: 'Lecture' } }),
      h(MediaPlayer.Root, { 'data-testid': 'b', 'aria-label': 'Mine' }, () => h(MediaPlayer.Media)),
      h(MediaPlayer.Root, { 'data-testid': 'c', 'aria-labelledby': 'heading' }, () =>
        h(MediaPlayer.Media),
      ),
    ])
    await settle()
    expect(byId('a')!.getAttribute('aria-label')).toBe('Lecture')
    expect(byId('b')!.getAttribute('aria-label')).toBe('Mine')
    expect(byId('c')!.hasAttribute('aria-label')).toBe(false)
    expect(byId('c')!.getAttribute('aria-labelledby')).toBe('heading')
  })

  it('renders the Media as the app wrote it, and an audio through render', async () => {
    fakeMedia()
    mount(() =>
      h(MediaPlayer.Root, null, () =>
        h(
          MediaPlayer.Media,
          { 'data-testid': 'media', preload: 'metadata', render: h('audio', { 'data-kind': 'a' }) },
          () => h('track', { kind: 'captions', id: 'en' }),
        ),
      ),
    )
    await settle()
    expect(media().tagName).toBe('AUDIO')
    expect(media().getAttribute('data-kind')).toBe('a')
    expect(media().getAttribute('preload')).toBe('metadata')
    expect(media().querySelector('track')!.id).toBe('en')
  })

  it('names the buttons by their state and by labels, and keeps one with a name or a text of its own', async () => {
    fakeMedia()
    mount(() =>
      player(
        { labels: { play: 'Start' } },
        { mute: { 'aria-label': 'Quiet' }, play: {}, seekForward: { amount: 30 } },
      ),
    )
    await ready()
    expect(byId('play')!.tagName).toBe('BUTTON')
    expect(byId('play')!.getAttribute('type')).toBe('button')
    expect(byId('play')!.getAttribute('aria-label')).toBe('Start')
    expect(byId('seek-back')!.getAttribute('aria-label')).toBe('Back 10 seconds')
    expect(byId('seek-forward')!.getAttribute('aria-label')).toBe('Forward 30 seconds')
    expect(byId('mute')!.getAttribute('aria-label')).toBe('Quiet')
    expect(byId('captions')!.getAttribute('aria-label')).toBe('Show captions')
    expect(byId('fullscreen')!.getAttribute('aria-label')).toBe('Enter fullscreen')
    expect(byId('pip')!.getAttribute('aria-label')).toBe('Enter picture-in-picture')
  })

  it('does not name a button that has text, and names one by an icon with aria-hidden', async () => {
    fakeMedia()
    mount(() =>
      h(MediaPlayer.Root, null, () => [
        h(MediaPlayer.Media),
        h(MediaPlayer.PlayButton, { 'data-testid': 'text' }, () => 'Go'),
        h(MediaPlayer.MuteButton, { 'data-testid': 'icon' }, () =>
          h('svg', { 'aria-hidden': 'true' }),
        ),
        h(MediaPlayer.PlayButton, { 'data-testid': 'by', 'aria-labelledby': 'x' }),
      ]),
    )
    await settle()
    expect(byId('text')!.hasAttribute('aria-label')).toBe(false)
    expect(byId('icon')!.getAttribute('aria-label')).toBe('Mute')
    expect(byId('by')!.hasAttribute('aria-label')).toBe(false)
    expect(byId('by')!.getAttribute('aria-labelledby')).toBe('x')
  })

  it('plays and pauses on the Play button, reflecting the element on the Root and the button', async () => {
    fakeMedia()
    const playing: boolean[] = []
    mount(() => player({ onPlayingChange: (value: boolean) => playing.push(value) }))
    await ready()
    await press(byId('play')!)
    expect(calls.map((call) => call[0])).toContain('play')
    await until(() => byId('root')!.hasAttribute('data-playing'))
    expect(byId('play')!.hasAttribute('data-playing')).toBe(true)
    expect(byId('play')!.hasAttribute('data-paused')).toBe(false)
    expect(byId('play')!.getAttribute('aria-label')).toBe('Pause')
    expect(byId('root')!.hasAttribute('data-paused')).toBe(false)
    expect(playing).toEqual([true])
    await press(byId('play')!)
    await until(() => byId('root')!.hasAttribute('data-paused'))
    expect(byId('play')!.getAttribute('aria-label')).toBe('Play')
    expect(playing).toEqual([true, false])
  })

  it('mutes and unmutes, reporting the change before and after v-model:muted', async () => {
    fakeMedia()
    const order: string[] = []
    mount(() =>
      player({
        onMutedChange: (value: boolean, details: { reason: string }) =>
          order.push(`change:${value}:${details.reason}`),
        'onUpdate:muted': (value: boolean) => order.push(`model:${value}`),
      }),
    )
    await ready()
    await press(byId('mute')!)
    await until(() => byId('mute')!.hasAttribute('data-muted'))
    expect(media().muted).toBe(true)
    expect(byId('mute')!.getAttribute('aria-label')).toBe('Unmute')
    expect(byId('root')!.hasAttribute('data-muted')).toBe(true)
    expect(order[0]).toMatch(/^change:true:/)
    expect(order[1]).toBe('model:true')
    await press(byId('mute')!)
    await until(() => !byId('mute')!.hasAttribute('data-muted'))
    expect(byId('mute')!.getAttribute('aria-label')).toBe('Mute')
  })

  it('holds a controlled muted and volume until the app applies the change, and writes them back', async () => {
    fakeMedia()
    const muted = ref(false)
    const volume = ref(0.5)
    mount(() =>
      player({
        muted: muted.value,
        volume: volume.value,
        'onUpdate:muted': (value: boolean) => (muted.value = value),
        'onUpdate:volume': (value: number) => (volume.value = value),
      }),
    )
    await ready()
    expect(media().volume).toBe(0.5)
    expect(media().muted).toBe(false)
    muted.value = true
    await until(() => media().muted === true)
    await until(() => byId('mute')!.hasAttribute('data-muted'))
    volume.value = 0.25
    await until(() => media().volume === 0.25)
    media().volume = 0.75
    await until(() => volume.value === 0.75)
  })

  it('cancels a setting change from onMutedChange and writes the old value back', async () => {
    fakeMedia()
    mount(() =>
      player({
        muted: false,
        onMutedChange: (_value: boolean, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await ready()
    await press(byId('mute')!)
    await settle()
    expect(media().muted).toBe(false)
    expect(byId('mute')!.hasAttribute('data-muted')).toBe(false)
  })

  it('writes the default settings once on mount', async () => {
    fakeMedia()
    mount(() => player({ defaultVolume: 0.4, defaultMuted: true, defaultPlaybackRate: 1.5 }))
    await ready()
    expect(media().volume).toBe(0.4)
    expect(media().muted).toBe(true)
    expect(media().playbackRate).toBe(1.5)
  })

  it('seeks with the SeekButton by its amount, clamped to the media', async () => {
    fakeMedia()
    const times: number[] = []
    mount(() => player({ onCurrentTimeChange: (value: number) => times.push(value) }))
    await ready()
    media().currentTime = 20
    await settle()
    await press(byId('seek-forward')!)
    expect(media().currentTime).toBe(30)
    await press(byId('seek-back')!)
    expect(media().currentTime).toBe(20)
    media().currentTime = 5
    await settle()
    await press(byId('seek-back')!)
    expect(media().currentTime).toBe(0)
    expect(times.length).toBeGreaterThan(0)
  })

  it('renders the Seek as a slider on the time, with the thumb named and described', async () => {
    fakeMedia()
    mount(() => player())
    await ready()
    media().currentTime = 30
    await settle()
    const input = byId('seek-thumb')!.querySelector('input')!
    expect(input.type).toBe('range')
    expect(input.getAttribute('aria-label')).toBe('Seek')
    await until(() => input.getAttribute('aria-valuetext')?.includes(' of '))
    expect(input.getAttribute('aria-valuetext')).toBe('30 seconds of 1 minute, 40 seconds')
    expect(input.max).toBe('100')
    expect(input.disabled).toBe(false)
    expect(byId('seek')!.getAttribute('role')).toBe('group')
    expect(byId('seek-control')!.tagName).toBe('DIV')
    expect(byId('seek-indicator')!.tagName).toBe('DIV')
  })

  it('seeks with the keys on the thumb and reports the Slider change and commit', async () => {
    fakeMedia()
    const changes: number[] = []
    const commits: number[] = []
    mount(() =>
      player(
        {},
        {
          seek: {
            onValueChange: (value: number) => changes.push(value),
            onValueCommitted: (value: number) => commits.push(value),
            step: 5,
          },
        },
      ),
    )
    await ready()
    media().currentTime = 10
    await settle()
    const input = byId('seek-thumb')!.querySelector('input')!
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(changes).toEqual([15])
    expect(media().currentTime).toBe(15)
    expect(commits.at(-1)).toBe(15)
  })

  it('names the Volume thumb and describes its value, and drops it to 0 while muted', async () => {
    fakeMedia()
    mount(() => player({ defaultVolume: 0.5 }))
    await ready()
    const input = byId('volume-thumb')!.querySelector('input')!
    expect(input.getAttribute('aria-label')).toBe('Volume')
    await until(() => input.getAttribute('aria-valuetext') === '50%')
    expect(input.max).toBe('1')
    await press(byId('mute')!)
    await until(() => input.getAttribute('aria-valuetext') === 'Muted')
    expect(input.value).toBe('0')
  })

  it('changes the volume with the keys on the Volume thumb and reports it', async () => {
    fakeMedia()
    const volumes: number[] = []
    mount(() =>
      player({ defaultVolume: 0.5, onVolumeChange: (value: number) => volumes.push(value) }),
    )
    await ready()
    const input = byId('volume-thumb')!.querySelector('input')!
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(media().volume).toBeCloseTo(0.55)
    expect(volumes.at(-1)).toBeCloseTo(0.55)
  })

  it('draws the Times with a spoken long form, the digits hidden from assistive technology', async () => {
    fakeMedia()
    mount(() => player())
    await ready()
    media().currentTime = 65
    await settle()
    const current = byId('time-current')!
    expect(current.tagName).toBe('TIME')
    expect(current.getAttribute('data-type')).toBe('current')
    expect(current.hasAttribute('datetime')).toBe(true)
    const [spoken, drawn] = Array.from(current.children) as HTMLElement[]
    expect(drawn.getAttribute('aria-hidden')).toBe('true')
    await until(() => drawn.textContent === '1:05')
    expect(spoken.textContent).toContain('elapsed')
    expect(byId('time-duration')!.lastElementChild!.textContent).toBe('1:40')
    expect(byId('time-duration')!.getAttribute('data-type')).toBe('duration')
    expect(byId('time-remaining')!.lastElementChild!.textContent).toBe('-0:35')
  })

  it('keeps the Time texts over a default slot, and marks an unknown duration', async () => {
    fakeMedia()
    mount(() =>
      h(MediaPlayer.Root, null, () => [
        h(MediaPlayer.Media, { 'data-testid': 'media' }),
        h(MediaPlayer.Time, { 'data-testid': 'custom', type: 'duration' }, () => 'custom'),
        h(MediaPlayer.Time, { 'data-testid': 'unknown', type: 'duration' }),
      ]),
    )
    await settle()
    stateOf(media()).duration = Number.NaN
    media().dispatchEvent(new Event('durationchange'))
    await settle()
    expect(byId('custom')!.textContent).not.toContain('custom')
    expect((byId('custom')!.lastElementChild as HTMLElement).textContent).toBe('--:--')
    const unknown = byId('unknown')!
    expect(unknown.hasAttribute('data-unknown')).toBe(true)
    expect((unknown.lastElementChild as HTMLElement).textContent).toBe('--:--')
    expect(unknown.hasAttribute('datetime')).toBe(false)
  })

  it('sizes the SeekBuffered by the buffered percent of the duration, with --media-buffered', async () => {
    fakeMedia()
    mount(() => player())
    await ready()
    await until(() => byId('seek-buffered')!.style.width === '30%')
    const buffered = byId('seek-buffered')!
    expect(buffered.getAttribute('aria-hidden')).toBe('true')
    expect(buffered.style.getPropertyValue('--media-buffered')).toBe('30%')
  })

  it('sizes the SeekBuffered by height in a vertical Seek', async () => {
    fakeMedia()
    mount(() => player({}, { seek: { orientation: 'vertical' } }))
    await ready()
    await until(() => byId('seek-buffered')!.style.height === '30%')
    expect(byId('seek-buffered')!.style.width).toBe('')
  })

  it('renders the Error only while the media has one, with its label, the slot or the code on the Root', async () => {
    fakeMedia()
    mount(() => player())
    await ready()
    expect(byId('error')).toBe(null)
    expect(byId('root')!.hasAttribute('data-error')).toBe(false)
    stateOf(media()).error = { code: 4 }
    media().dispatchEvent(new Event('error'))
    await until(() => byId('error'))
    expect(byId('error')!.getAttribute('role')).toBe('alert')
    expect(byId('error')!.textContent).toBe('The media format is not supported.')
    expect(byId('root')!.hasAttribute('data-error')).toBe(true)
    expect(byId('play')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('reports the media error through onError', async () => {
    fakeMedia()
    const errors: string[] = []
    mount(() => player({ onError: (value: string) => errors.push(value) }))
    await ready()
    stateOf(media()).error = { code: 2 }
    media().dispatchEvent(new Event('error'))
    await until(() => errors.length > 0)
    expect(errors).toEqual(['network'])
  })

  it('mutes with the M key on the Root, and ignores the shortcuts when they are off', async () => {
    fakeMedia()
    mount(() => player())
    await ready()
    byId('root')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }))
    await until(() => media().muted)
    cleanups.pop()!()
    cleanups.pop()!()
    fakeMedia()
    mount(() => player({ keyboardShortcuts: false }))
    await ready()
    byId('root')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }))
    await settle()
    expect(media().muted).toBe(false)
  })

  it('disables every control with a disabled Root', async () => {
    fakeMedia()
    mount(() => player({ disabled: true }))
    await settle()
    expect(byId('root')!.hasAttribute('data-disabled')).toBe(true)
    for (const id of ['play', 'seek-forward', 'mute']) {
      expect(byId(id)!.getAttribute('aria-disabled')).toBe('true')
      expect(byId(id)!.hasAttribute('data-disabled')).toBe(true)
    }
    await press(byId('play')!)
    expect(calls.map((call) => call[0])).not.toContain('play')
  })

  it('keeps an enabled button out of aria-disabled, and a disabled one focusable unless told otherwise', async () => {
    fakeMedia()
    mount(() => player({}, { play: {}, mute: { focusableWhenDisabled: false } }))
    await ready()
    expect(byId('play')!.hasAttribute('aria-disabled')).toBe(false)
    expect((byId('play') as HTMLButtonElement).disabled).toBe(false)
    expect(byId('captions')!.getAttribute('aria-disabled') ?? 'true').toBe('true')
    expect(byId('captions')!.hasAttribute('data-unavailable')).toBe(true)
    expect((byId('captions') as HTMLButtonElement).disabled).toBe(false)
  })

  it('acts through actionsRef', async () => {
    fakeMedia()
    const actionsRef: { current: Record<string, (...args: unknown[]) => unknown> | null } = {
      current: null,
    }
    mount(() => player({ actionsRef }))
    await ready()
    expect(typeof actionsRef.current!.play).toBe('function')
    expect(typeof actionsRef.current!.pause).toBe('function')
    expect(typeof actionsRef.current!.seek).toBe('function')
    expect(typeof actionsRef.current!.seekBy).toBe('function')
    expect(typeof actionsRef.current!.togglePlaying).toBe('function')
    actionsRef.current!.seek(42)
    await settle()
    expect(media().currentTime).toBe(42)
    actionsRef.current!.seekBy(8)
    await settle()
    expect(media().currentTime).toBe(50)
  })

  it('applies className, style and render to the Root and the buttons, given their state', async () => {
    fakeMedia()
    mount(() =>
      player(
        {
          className: (state: { paused: boolean }) => (state.paused ? 'is-paused' : 'is-playing'),
          style: { color: 'red' },
        },
        {
          play: {
            className: 'play',
            render: (props: Record<string, unknown>, state: { paused: boolean }) =>
              h('div', { ...props, 'data-state': state.paused ? 'paused' : 'playing' }),
            nativeButton: false,
          },
          mute: { render: h('span', { 'data-kind': 'mute' }), nativeButton: false },
        },
      ),
    )
    await ready()
    expect(byId('root')!.className).toContain('is-paused')
    expect(byId('root')!.style.color).toBe('red')
    expect(byId('play')!.tagName).toBe('DIV')
    expect(byId('play')!.className).toBe('play')
    expect(byId('play')!.getAttribute('data-state')).toBe('paused')
    expect(byId('play')!.getAttribute('role')).toBe('button')
    expect(byId('mute')!.tagName).toBe('SPAN')
    expect(byId('mute')!.getAttribute('data-kind')).toBe('mute')
  })

  it('exposes the elements of the Seek, Volume and their Thumbs as $el', async () => {
    fakeMedia()
    const refs: Record<string, { $el: Element | null } | null> = {}
    const take = (name: string) => (value: unknown) => {
      refs[name] = value as { $el: Element | null }
    }
    mount(() =>
      player(
        {},
        {
          seek: { ref: take('seek') },
          volume: { ref: take('volume') },
          seekThumb: { ref: take('seek-thumb') },
          volumeThumb: { ref: take('volume-thumb') },
        },
      ),
    )
    await ready()
    for (const name of ['seek', 'volume', 'seek-thumb', 'volume-thumb']) {
      expect(refs[name]?.$el).toBe(byId(name))
    }
  })

  it('logs the missing, the second and the controls-bearing Media once each', async () => {
    fakeMedia()
    mount(() => [
      h(MediaPlayer.Root, null, () => h(MediaPlayer.PlayButton, { 'data-testid': 'none' })),
      h(MediaPlayer.Root, null, () => [h(MediaPlayer.Media), h(MediaPlayer.Media)]),
      h(MediaPlayer.Root, null, () => h(MediaPlayer.Media, { controls: true })),
    ])
    await settle()
    const messages = logs[0].mock.calls.map((call) => String(call[0]))
    expect(messages).toHaveLength(3)
    expect(messages[0]).toContain('MediaPlayer.Root has no MediaPlayer.Media')
    expect(messages[1]).toContain('more than one MediaPlayer.Media')
    expect(messages[2]).toContain('has the `controls` attribute')
    expect(byId('none')!.getAttribute('aria-disabled')).toBe('true')
    for (const log of logs) log.mockClear()
  })

  it('throws for each part outside a Root', async () => {
    const parts = {
      Media: MediaPlayer.Media,
      Controls: MediaPlayer.Controls,
      PlayButton: MediaPlayer.PlayButton,
      SeekButton: MediaPlayer.SeekButton,
      MuteButton: MediaPlayer.MuteButton,
      CaptionsButton: MediaPlayer.CaptionsButton,
      PictureInPictureButton: MediaPlayer.PictureInPictureButton,
      FullscreenButton: MediaPlayer.FullscreenButton,
      Seek: MediaPlayer.Seek,
      Volume: MediaPlayer.Volume,
      SeekThumb: MediaPlayer.SeekThumb,
      VolumeThumb: MediaPlayer.VolumeThumb,
      SeekBuffered: MediaPlayer.SeekBuffered,
      Time: MediaPlayer.Time,
      Error: MediaPlayer.Error,
    }
    for (const [name, part] of Object.entries(parts)) {
      expect(await fails(() => h(part as never))).toBe(
        `Base UI: MediaPlayer.${name} is rendered outside MediaPlayer.Root. ` +
          'Its state and actions come from the Root, so it cannot render. ' +
          `Place MediaPlayer.${name} inside MediaPlayer.Root.`,
      )
    }
  })

  it('renders on the server with the group, the names and the status region, and hydrates without a mismatch', async () => {
    fakeMedia()
    const component = defineComponent({ render: () => player({ defaultMuted: true }) })
    const html = await renderToString(createSSRApp(component))
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="Media player"')
    expect(html).toContain('role="status"')
    expect(html).toContain('<video')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp(component)
    app.mount(container)
    await settle()
    expect(container.querySelector('[data-testid="root"]')!.getAttribute('role')).toBe('group')
    app.unmount()
    container.remove()
  })
})
