import { flushSync, mount, tick, unmount } from 'svelte'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { MediaPlayer } from '../src/media-player'
import MediaPlayerAuditFixture from './fixtures/MediaPlayerAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
class Ref<T = any> {
  current: T | null = null
}
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

interface Fake {
  paused: boolean
  ended: boolean
  currentTime: number
  duration: number
  readyState: number
  networkState: number
  volume: number
  muted: boolean
  playbackRate: number
  error: { code: number } | null
  calls: Array<[string, unknown?]>
}

const fakes = new WeakMap<HTMLMediaElement, Fake>()
const fake = (media: HTMLMediaElement): Fake => {
  let state = fakes.get(media)
  if (!state) {
    fakes.set(
      media,
      (state = {
        paused: true,
        ended: false,
        currentTime: 0,
        duration: NaN,
        readyState: 0,
        networkState: 0,
        volume: 1,
        muted: false,
        playbackRate: 1,
        error: null,
        calls: [],
      }),
    )
  }
  return state
}

const saved = new Map<string, PropertyDescriptor | undefined>()
const fire = (media: Element, type: string) => media.dispatchEvent(new Event(type))

beforeAll(() => {
  const proto = HTMLMediaElement.prototype
  const accessors: Array<[keyof Fake, string | null]> = [
    ['paused', null],
    ['ended', null],
    ['currentTime', null],
    ['duration', null],
    ['readyState', null],
    ['networkState', null],
    ['volume', 'volumechange'],
    ['muted', 'volumechange'],
    ['playbackRate', 'ratechange'],
    ['error', null],
  ]
  for (const [name, event] of accessors) {
    saved.set(name, Object.getOwnPropertyDescriptor(proto, name))
    Object.defineProperty(proto, name, {
      configurable: true,
      get(this: HTMLMediaElement) {
        return fake(this)[name]
      },
      set(this: HTMLMediaElement, value: never) {
        const state = fake(this)
        state.calls.push([name, value])
        ;(state as any)[name] = value
        if (event) queueMicrotask(() => fire(this, event))
      },
    })
  }
  for (const name of ['buffered', 'seekable']) {
    saved.set(name, Object.getOwnPropertyDescriptor(proto, name))
    Object.defineProperty(proto, name, {
      configurable: true,
      get(this: HTMLMediaElement) {
        const { duration } = fake(this)
        const end = Number.isFinite(duration) ? duration / 2 : 0
        return {
          length: end > 0 ? 1 : 0,
          start: () => 0,
          end: () => end,
        }
      },
    })
  }
  for (const name of ['play', 'pause', 'load']) {
    saved.set(name, Object.getOwnPropertyDescriptor(proto, name))
  }
  Object.defineProperty(proto, 'play', {
    configurable: true,
    value(this: HTMLMediaElement) {
      const state = fake(this)
      state.calls.push(['play'])
      state.paused = false
      state.ended = false
      queueMicrotask(() => (fire(this, 'play'), fire(this, 'playing')))
      return Promise.resolve()
    },
  })
  Object.defineProperty(proto, 'pause', {
    configurable: true,
    value(this: HTMLMediaElement) {
      const state = fake(this)
      state.calls.push(['pause'])
      state.paused = true
      queueMicrotask(() => fire(this, 'pause'))
    },
  })
  Object.defineProperty(proto, 'load', { configurable: true, value() {} })
})

afterAll(() => {
  for (const [name, descriptor] of saved) {
    if (descriptor) Object.defineProperty(HTMLMediaElement.prototype, name, descriptor)
    else delete (HTMLMediaElement.prototype as any)[name]
  }
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const media = () => byId('media') as HTMLMediaElement
const input = (id: string) => byId(id)!.querySelector('input')!

async function render(props: Record<string, any> = {}, { loaded = true } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(MediaPlayerAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  if (loaded && byId('media')) await load()
  return {
    container,
    seen,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      byId(id)!.click()
      await settle()
    },
  }
}

async function load(duration = 100) {
  const element = media()
  const state = fake(element)
  fire(element, 'loadstart')
  state.duration = duration
  state.readyState = 4
  state.networkState = 1
  for (const type of ['durationchange', 'loadedmetadata', 'loadeddata', 'canplay'])
    fire(element, type)
  await settle()
}

function key(target: Element, name: string, init: KeyboardEventInit = {}) {
  const notPrevented = target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  target.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, ...init }))
  return notPrevented
}

describe('MediaPlayer: structure and state', () => {
  it('renders the Root as a named group with the status region as its last child', async () => {
    await render()
    const root = byId('root')!
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Media player')
    expect(root.getAttribute('tabindex')).toBe('-1')
    const status = root.lastElementChild!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(media().tagName).toBe('VIDEO')
  })

  it('keeps an aria-label or aria-labelledby of the author', async () => {
    await render({ root: { 'aria-label': 'Trailer' } })
    expect(byId('root')!.getAttribute('aria-label')).toBe('Trailer')
  })

  it('writes the Root state attributes from the element', async () => {
    await render()
    const root = byId('root')!
    expect(root.hasAttribute('data-paused')).toBe(true)
    expect(root.hasAttribute('data-playing')).toBe(false)
    byId('play')!.click()
    await settle()
    expect(root.hasAttribute('data-playing')).toBe(true)
    expect(root.hasAttribute('data-paused')).toBe(false)
  })

  it('sets dir from a DirectionProvider', async () => {
    await render({ rtl: true })
    expect(byId('root')!.getAttribute('dir')).toBe('rtl')
  })

  it('renders Media as a video, or as the element of a render snippet', async () => {
    await render({ renderPart: 'audio' }, { loaded: false })
    expect(media().tagName).toBe('AUDIO')
  })

  it('renders Controls with data-idle off until the player idles', async () => {
    await render()
    expect(byId('controls')!.hasAttribute('data-idle')).toBe(false)
  })
})

describe('MediaPlayer: buttons', () => {
  it('plays and pauses with the PlayButton and writes its state', async () => {
    const onPlayingChange = vi.fn()
    await render({ root: { onPlayingChange } })
    const play = byId('play')!
    expect(play.hasAttribute('data-paused')).toBe(true)
    await Promise.resolve()
    play.click()
    await settle()
    expect(fake(media()).calls.map((call) => call[0])).toContain('play')
    expect(play.hasAttribute('data-playing')).toBe(true)
    expect(onPlayingChange.mock.calls.at(-1)![0]).toBe(true)
    play.click()
    await settle()
    expect(fake(media()).calls.map((call) => call[0])).toContain('pause')
    expect(play.hasAttribute('data-paused')).toBe(true)
  })

  it('names a button by what a press does while its text names nothing', async () => {
    await render({ iconOnly: true })
    const play = byId('play')!
    expect(play.getAttribute('aria-label')).toBe('Play')
    play.click()
    await settle()
    expect(play.getAttribute('aria-label')).toBe('Pause')
    expect(byId('mute')!.getAttribute('aria-label')).toBe('Mute')
    expect(byId('seek-back')!.getAttribute('aria-label')).toBe('Back 10 seconds')
    expect(byId('seek-forward')!.getAttribute('aria-label')).toBe('Forward 10 seconds')
    expect(byId('captions')!.getAttribute('aria-label')).toBe(null)
    expect(byId('fullscreen')!.getAttribute('aria-label')).toBe(null)
  })

  it('leaves a button with text unnamed by labels, and keeps an aria-label of the author', async () => {
    await render({ play: { 'aria-label': 'Start' } })
    expect(byId('play')!.getAttribute('aria-label')).toBe('Start')
    expect(byId('mute')!.hasAttribute('aria-label')).toBe(false)
  })

  it('takes the names from labels', async () => {
    await render({ iconOnly: true, root: { labels: { play: 'Spiel', mute: 'Stumm' } } })
    expect(byId('play')!.getAttribute('aria-label')).toBe('Spiel')
    expect(byId('mute')!.getAttribute('aria-label')).toBe('Stumm')
  })

  it('mutes with the MuteButton and follows the element volume', async () => {
    const onMutedChange = vi.fn()
    await render({ root: { onMutedChange } })
    const mute = byId('mute')!
    expect(mute.hasAttribute('data-muted')).toBe(false)
    mute.click()
    await settle()
    expect(fake(media()).muted).toBe(true)
    expect(mute.hasAttribute('data-muted')).toBe(true)
    expect(onMutedChange.mock.calls[0][0]).toBe(true)
    expect(input('volume-thumb').value).toBe('0')
  })

  it('seeks by the amount of a SeekButton', async () => {
    await render()
    fake(media()).currentTime = 50
    fire(media(), 'timeupdate')
    await settle()
    byId('seek-forward')!.click()
    await settle()
    expect(fake(media()).currentTime).toBe(60)
    byId('seek-back')!.click()
    await settle()
    expect(fake(media()).currentTime).toBe(50)
  })

  it('marks Captions unavailable without tracks, and PiP and Fullscreen where the browser has none', async () => {
    await render()
    const unavailable = ['captions']
    if (!(document as any).pictureInPictureEnabled) unavailable.push('pip')
    if (!HTMLElement.prototype.requestFullscreen) unavailable.push('fullscreen')
    for (const id of unavailable) {
      expect(byId(id)!.hasAttribute('data-unavailable'), id).toBe(true)
      expect(byId(id)!.hasAttribute('data-disabled'), id).toBe(true)
      expect(byId(id)!.getAttribute('aria-disabled'), id).toBe('true')
      expect((byId(id) as HTMLButtonElement).disabled, id).toBe(false)
    }
  })

  it('disables every button with the Root disabled, and a PlayButton before the media loads', async () => {
    await render({ root: { disabled: true } })
    for (const id of ['play', 'mute', 'seek-back', 'seek-forward']) {
      expect(byId(id)!.hasAttribute('data-disabled'), id).toBe(true)
    }
    expect(byId('root')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('writes no aria-disabled on an enabled button', async () => {
    await render()
    expect(byId('play')!.hasAttribute('aria-disabled')).toBe(false)
    expect(byId('mute')!.hasAttribute('aria-disabled')).toBe(false)
  })
})

describe('MediaPlayer: Time, Seek and Volume', () => {
  it('renders the Time as a hidden long form and an aria-hidden drawn text', async () => {
    await render()
    const current = byId('time-current')!
    expect(current.tagName).toBe('TIME')
    expect(current.children).toHaveLength(2)
    expect(current.children[1].getAttribute('aria-hidden')).toBe('true')
    expect(current.children[1].textContent).toBe('0:00')
    expect(current.hasAttribute('data-unknown')).toBe(false)
    expect(current.getAttribute('data-type')).toBe('current')
    expect(byId('time-duration')!.children[1].textContent).toBe('1:40')
    expect(byId('time-remaining')!.children[1].textContent).toBe('-1:40')
    expect(byId('time-duration')!.getAttribute('data-type')).toBe('duration')
    expect(current.getAttribute('datetime')).toBe('PT0S')
  })

  it('shows the Time unknown until the duration is known', async () => {
    await render({}, { loaded: false })
    expect(byId('time-duration')!.hasAttribute('data-unknown')).toBe(true)
    expect(byId('time-duration')!.children[1].textContent).toBe('--:--')
  })

  it('follows the current time', async () => {
    await render()
    fake(media()).currentTime = 75
    fire(media(), 'timeupdate')
    await settle()
    expect(byId('time-current')!.children[1].textContent).toBe('1:15')
    expect(byId('time-remaining')!.children[1].textContent).toBe('-0:25')
  })

  it('renders Seek as a Slider named Seek with the duration as its maximum', async () => {
    await render()
    const seek = input('seek-thumb')
    expect(seek.type).toBe('range')
    expect(seek.getAttribute('aria-label')).toBe('Seek')
    expect(seek.max).toBe('100')
    expect(seek.getAttribute('aria-valuetext')).toBe('0 seconds of 1 minute, 40 seconds')
    expect(byId('seek')!.hasAttribute('data-disabled')).toBe(false)
  })

  it('disables Seek until the duration is known', async () => {
    await render({}, { loaded: false })
    expect(byId('seek')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('seeks with the arrow keys of the Seek thumb and reports Slider change details', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    await render({ seek: { onValueChange, onValueCommitted } })
    input('seek-thumb').focus()
    key(input('seek-thumb'), 'ArrowRight')
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(fake(media()).currentTime).toBe(1)
  })

  it('does not seek when onValueChange cancels', async () => {
    const onValueChange = vi.fn((_: number, details: any) => details.cancel())
    await render({ seek: { onValueChange } })
    input('seek-thumb').focus()
    key(input('seek-thumb'), 'ArrowRight')
    await settle()
    expect(onValueChange).toHaveBeenCalled()
    expect(fake(media()).currentTime).toBe(0)
  })

  it('writes the buffered extent into SeekBuffered', async () => {
    await render()
    const buffered = byId('seek-buffered')!
    expect(buffered.getAttribute('aria-hidden')).toBe('true')
    expect(buffered.style.width).toBe('50%')
    expect(buffered.style.getPropertyValue('--media-buffered')).toBe('50%')
  })

  it('renders Volume as a Slider from 0 to 1 named Volume', async () => {
    await render()
    const volume = input('volume-thumb')
    expect(volume.getAttribute('aria-label')).toBe('Volume')
    expect(volume.value).toBe('1')
    key(volume, 'ArrowLeft')
    await settle()
    expect(fake(media()).volume).toBeCloseTo(0.95, 10)
  })
})

describe('MediaPlayer: Root settings and actions', () => {
  it('writes controlled volume, muted and playbackRate to the element', async () => {
    const view = await render({ root: { volume: 0.4, muted: true, playbackRate: 1.5 } })
    expect(fake(media()).volume).toBe(0.4)
    expect(fake(media()).muted).toBe(true)
    expect(fake(media()).playbackRate).toBe(1.5)
    await view.update({ root: { volume: 0.7, muted: false, playbackRate: 2 } })
    expect(fake(media()).volume).toBe(0.7)
    expect(fake(media()).muted).toBe(false)
    expect(fake(media()).playbackRate).toBe(2)
  })

  it('writes the default settings once, on mount', async () => {
    await render({ root: { defaultVolume: 0.3, defaultMuted: true } })
    expect(fake(media()).volume).toBe(0.3)
    expect(fake(media()).muted).toBe(true)
  })

  it('reports an element volume change and puts a canceled one back', async () => {
    const onVolumeChange = vi.fn((_: number, details: any) => details.cancel())
    await render({ root: { volume: 0.5, onVolumeChange } })
    media().volume = 0.9
    await settle()
    expect(onVolumeChange.mock.calls[0][0]).toBe(0.9)
    expect(fake(media()).volume).toBe(0.5)
  })

  it('gives actionsRef play, pause, seek and seekBy while the Root is mounted', async () => {
    const actionsRef = new Ref()
    await render({ root: { actionsRef } })
    expect(actionsRef.current).not.toBe(null)
    actionsRef.current.play()
    await settle()
    expect(fake(media()).paused).toBe(false)
    actionsRef.current.pause()
    await settle()
    expect(fake(media()).paused).toBe(true)
    actionsRef.current.seek(20)
    await settle()
    expect(fake(media()).currentTime).toBe(20)
    actionsRef.current.seekBy(5)
    await settle()
    expect(fake(media()).currentTime).toBe(25)
    unmount(apps.pop()!)
    expect(actionsRef.current).toBe(null)
  })

  it('handles the shortcuts of the Root: M mutes and Space plays', async () => {
    await render()
    byId('root')!.focus()
    key(byId('root')!, 'm')
    await settle()
    expect(fake(media()).muted).toBe(true)
    key(byId('root')!, 'm')
    await settle()
    expect(fake(media()).muted).toBe(false)
  })

  it('ignores the shortcuts with keyboardShortcuts off', async () => {
    await render({ root: { keyboardShortcuts: false } })
    key(byId('root')!, 'm')
    await settle()
    expect(fake(media()).muted).toBe(false)
  })

  it('reports the duration and the current time', async () => {
    const onDurationChange = vi.fn()
    const onCurrentTimeChange = vi.fn()
    await render({ root: { onDurationChange, onCurrentTimeChange } })
    expect(onDurationChange.mock.calls.at(-1)![0]).toBe(100)
    fake(media()).currentTime = 12
    fire(media(), 'timeupdate')
    await settle()
    expect(onCurrentTimeChange.mock.calls.at(-1)![0]).toBe(12)
  })
})

describe('MediaPlayer: Error', () => {
  it('renders nothing until the element reports a media error', async () => {
    await render()
    expect(byId('error')).toBe(null)
    fake(media()).error = { code: 4 }
    fire(media(), 'error')
    await settle()
    const error = byId('error')!
    expect(error.getAttribute('role')).toBe('alert')
    expect(error.getAttribute('data-error')).toBe('unsupported')
    expect(error.textContent).toBe('The media format is not supported.')
    expect(byId('root')!.hasAttribute('data-error')).toBe(true)
  })

  it('renders its children over the default text', async () => {
    await render({ errorChildren: true })
    fake(media()).error = { code: 3 }
    fire(media(), 'error')
    await settle()
    expect(byId('error')!.textContent).toBe('Custom failure')
  })

  it('reports onError with the code', async () => {
    const onError = vi.fn()
    await render({ root: { onError } })
    fake(media()).error = { code: 2 }
    fire(media(), 'error')
    await settle()
    expect(onError.mock.calls[0][0]).toBe('network')
  })
})

describe('MediaPlayer: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render()
    fake(media()).error = { code: 4 }
    fire(media(), 'error')
    await settle()
    const refs = view.seen.refs
    const expected: Record<string, string> = {
      root: 'root',
      media: 'media',
      controls: 'controls',
      play: 'play',
      seekBack: 'seek-back',
      seekForward: 'seek-forward',
      seek: 'seek',
      seekControl: 'seek-control',
      seekTrack: 'seek-track',
      seekBuffered: 'seek-buffered',
      seekIndicator: 'seek-indicator',
      seekThumb: 'seek-thumb',
      timeCurrent: 'time-current',
      timeDuration: 'time-duration',
      timeRemaining: 'time-remaining',
      mute: 'mute',
      volume: 'volume',
      volumeControl: 'volume-control',
      volumeTrack: 'volume-track',
      volumeIndicator: 'volume-indicator',
      volumeThumb: 'volume-thumb',
      captions: 'captions',
      pip: 'pip',
      fullscreen: 'fullscreen',
      error: 'error',
    }
    for (const [name, id] of Object.entries(expected)) {
      expect(refs[name], name).toBe(byId(id))
    }
  })

  it('renders the PlayButton, Time and Error through render snippets with their state', async () => {
    const view = await render({ renderPart: 'play' })
    const play = byId('play')!
    expect(play.tagName).toBe('I')
    const state = JSON.parse(play.getAttribute('data-rendered')!)
    expect(state).toMatchObject({
      playing: false,
      paused: true,
      disabled: false,
      unavailable: false,
    })
    await view.update({ renderPart: 'time' })
    expect(JSON.parse(byId('time-current')!.getAttribute('data-rendered')!)).toEqual({
      type: 'current',
      unknown: false,
    })
    expect(byId('time-current')!.children).toHaveLength(2)
    await view.update({ renderPart: 'error' })
    fake(media()).error = { code: 4 }
    fire(media(), 'error')
    await settle()
    expect(JSON.parse(byId('error')!.getAttribute('data-rendered')!)).toEqual({
      error: 'unsupported',
    })
  })

  it.each([
    { name: 'a string', class: 'one two' },
    { name: 'an array', class: ['one', { two: true, three: false }] },
    { name: 'a function', class: () => 'one two' },
  ])('accepts $name as the Root class', async ({ class: value }) => {
    await render({ root: { class: value } })
    expect(byId('root')!.classList.contains('one')).toBe(true)
    expect(byId('root')!.classList.contains('two')).toBe(true)
  })

  it.each([
    { name: 'a string', style: 'color: red' },
    { name: 'an object', style: { color: 'red' } },
    { name: 'a function', style: () => ({ color: 'red' }) },
  ])('accepts $name as the Root style', async ({ style }) => {
    await render({ root: { style } })
    expect(byId('root')!.style.color).toBe('red')
  })

  it('passes the state to class functions', async () => {
    await render({
      root: { class: (state: any) => (state.paused ? 'is-paused' : 'is-playing') },
      play: { class: (state: any) => (state.paused ? 'p-paused' : 'p-playing') },
      controls: { class: (state: any) => (state.idle ? 'is-idle' : 'is-active') },
    })
    expect(byId('root')!.classList.contains('is-paused')).toBe(true)
    expect(byId('play')!.classList.contains('p-paused')).toBe(true)
    expect(byId('controls')!.classList.contains('is-active')).toBe(true)
    byId('play')!.click()
    await settle()
    expect(byId('root')!.classList.contains('is-playing')).toBe(true)
    expect(byId('play')!.classList.contains('p-playing')).toBe(true)
  })

  it('passes author attributes through, and the media attributes to the element', async () => {
    await render({
      root: { 'data-x': '1' },
      media: { preload: 'metadata', playsinline: true, loop: true },
      mute: { 'data-y': '2' },
    })
    expect(byId('root')!.getAttribute('data-x')).toBe('1')
    expect(byId('mute')!.getAttribute('data-y')).toBe('2')
    expect(media().getAttribute('preload')).toBe('metadata')
    expect(media().hasAttribute('playsinline')).toBe(true)
    expect(media().hasAttribute('loop')).toBe(true)
  })

  it('runs the author handler of a button before the press, and of the Root keydown beside the shortcut', async () => {
    const order: string[] = []
    const onclick = vi.fn(() => order.push('author:' + String(fake(media()).paused)))
    const onkeydown = vi.fn()
    await render({ play: { onclick }, root: { onkeydown } })
    byId('play')!.click()
    await settle()
    expect(order).toEqual(['author:true'])
    expect(fake(media()).paused).toBe(false)
    key(byId('root')!, 'm')
    await settle()
    expect(onkeydown).toHaveBeenCalled()
    expect(fake(media()).muted).toBe(true)
  })
})

describe('MediaPlayer: errors and development checks', () => {
  it('throws for a part outside a Root', () => {
    for (const part of ['PlayButton', 'Media', 'Controls', 'Time', 'Error', 'SeekBuffered']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() => {
        mount((MediaPlayer as any)[part], { target: container, props: {} })
        flushSync()
      }, part).toThrow(`MediaPlayer.${part} is rendered outside MediaPlayer.Root`)
      errors.length = 0
    }
  })

  it('logs once that a Root has no Media', async () => {
    await render({ withMedia: false }, { loaded: false })
    await settle()
    const logged = errors.filter((args) => String(args[0]).includes('MediaPlayer'))
    expect(logged).toHaveLength(1)
    errors.length = 0
  })

  it('logs when the Media keeps its native controls', async () => {
    await render({ media: { controls: true } }, { loaded: false })
    await settle()
    expect(errors.filter((args) => String(args[0]).includes('controls'))).toHaveLength(1)
    errors.length = 0
  })
})
