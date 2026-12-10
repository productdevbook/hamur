import { createSignal, Errored, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { MediaPlayer } from '../src/media-player'

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}

const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const input = (container: Element, id: string) =>
  q(container, id).querySelector<HTMLInputElement>('input[type="range"]')!

function Player(props: {
  root?: Record<string, any>
  media?: Record<string, any>
  children?: JSX.Element
}) {
  return (
    <MediaPlayer.Root data-testid="root" {...props.root}>
      <MediaPlayer.Media data-testid="media" {...props.media} />
      <MediaPlayer.Controls data-testid="controls">
        <MediaPlayer.PlayButton data-testid="play" />
        <MediaPlayer.SeekButton data-testid="seek-back" amount={-10} />
        <MediaPlayer.SeekButton data-testid="seek-forward" />
        <MediaPlayer.Seek data-testid="seek">
          <MediaPlayer.SeekControl data-testid="seek-control">
            <MediaPlayer.SeekTrack data-testid="seek-track">
              <MediaPlayer.SeekBuffered data-testid="seek-buffered" />
              <MediaPlayer.SeekIndicator data-testid="seek-indicator" />
              <MediaPlayer.SeekThumb data-testid="seek-thumb" />
            </MediaPlayer.SeekTrack>
          </MediaPlayer.SeekControl>
        </MediaPlayer.Seek>
        <MediaPlayer.Time data-testid="time-current" />
        <MediaPlayer.Time data-testid="time-duration" type="duration" />
        <MediaPlayer.MuteButton data-testid="mute" />
        <MediaPlayer.Volume data-testid="volume" locale="en-US">
          <MediaPlayer.VolumeControl data-testid="volume-control">
            <MediaPlayer.VolumeTrack data-testid="volume-track">
              <MediaPlayer.VolumeIndicator data-testid="volume-indicator" />
              <MediaPlayer.VolumeThumb data-testid="volume-thumb" />
            </MediaPlayer.VolumeTrack>
          </MediaPlayer.VolumeControl>
        </MediaPlayer.Volume>
        <MediaPlayer.CaptionsButton data-testid="captions" />
        <MediaPlayer.PictureInPictureButton data-testid="pip" />
        <MediaPlayer.FullscreenButton data-testid="fullscreen" />
      </MediaPlayer.Controls>
      <MediaPlayer.Error data-testid="error" />
      {props.children}
    </MediaPlayer.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const result = container.textContent
  unmount()
  return result
}

describe('MediaPlayer idioms', () => {
  it('renders the Root as a group named "Media player", out of the Tab order, with the status region last', async () => {
    const { container } = render(() => <Player />)
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Media player')
    expect(root.getAttribute('tabindex')).toBe('-1')
    expect(root.hasAttribute('dir')).toBe(false)
    expect(root.hasAttribute('data-paused')).toBe(true)
    expect(root.hasAttribute('data-playing')).toBe(false)
    const status = root.lastElementChild!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.textContent).toBe('')
  })

  it('takes aria-label and aria-labelledby of the author in place of the default name', async () => {
    const { container, unmount } = render(() => <Player root={{ 'aria-label': 'Trailer' }} />)
    await settle()
    expect(q(container, 'root').getAttribute('aria-label')).toBe('Trailer')
    unmount()
    const second = render(() => (
      <>
        <span id="heading">Heading</span>
        <Player root={{ 'aria-labelledby': 'heading' }} />
      </>
    ))
    await settle()
    expect(q(second.container, 'root').getAttribute('aria-labelledby')).toBe('heading')
    expect(q(second.container, 'root').hasAttribute('aria-label')).toBe(false)
  })

  it('writes dir="rtl" under a right-to-left direction', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <Player />
      </DirectionProvider>
    ))
    await settle()
    expect(q(container, 'root').getAttribute('dir')).toBe('rtl')
  })

  it('renders the media element with its own attributes, as audio with render', async () => {
    const { container, unmount } = render(() => (
      <Player media={{ preload: 'none', 'data-extra': 'x', children: <track kind="captions" /> }} />
    ))
    await settle()
    const media = q(container, 'media')
    expect(media.tagName).toBe('VIDEO')
    expect(media.getAttribute('preload')).toBe('none')
    expect(media.getAttribute('data-extra')).toBe('x')
    expect(media.querySelector('track')).not.toBeNull()
    unmount()
    const audio = render(() => <Player media={{ render: (props: any) => <audio {...props} /> }} />)
    await settle()
    expect(q(audio.container, 'media').tagName).toBe('AUDIO')
  })

  it('renders the Controls as a div, idle only while playing without activity', async () => {
    const { container } = render(() => <Player />)
    await settle()
    const controls = q(container, 'controls')
    expect(controls.tagName).toBe('DIV')
    expect(controls.hasAttribute('role')).toBe(false)
    expect(controls.hasAttribute('data-idle')).toBe(false)
  })

  it('names each button by what a press does and keeps a disabled one focusable and aria-disabled', async () => {
    const { container } = render(() => <Player />)
    await settle()
    expect(q(container, 'play').getAttribute('aria-label')).toBe('Play')
    expect(q(container, 'seek-back').getAttribute('aria-label')).toMatch(/^Back /)
    expect(q(container, 'seek-forward').getAttribute('aria-label')).toMatch(/^Forward /)
    expect(q(container, 'mute').getAttribute('aria-label')).toBe('Mute')
    expect(q(container, 'captions').getAttribute('aria-label')).toBe('Show captions')
    expect(q(container, 'pip').getAttribute('aria-label')).toBe('Enter picture-in-picture')
    expect(q(container, 'fullscreen').getAttribute('aria-label')).toBe('Enter fullscreen')
    for (const id of ['play', 'seek-back', 'seek-forward', 'captions']) {
      const button = q(container, id)
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute('data-disabled')).toBe(true)
      expect(button.hasAttribute('disabled')).toBe(false)
    }
    expect(q(container, 'captions').hasAttribute('data-unavailable')).toBe(true)
    expect(q(container, 'mute').hasAttribute('aria-disabled')).toBe(false)
    expect(q(container, 'mute').hasAttribute('data-disabled')).toBe(false)
  })

  it('names a button by its text, an aria-label or an aria-labelledby of the author, and ignores aria-hidden text', async () => {
    const { container } = render(() => (
      <MediaPlayer.Root>
        <MediaPlayer.Media />
        <MediaPlayer.PlayButton data-testid="text">Start it</MediaPlayer.PlayButton>
        <MediaPlayer.MuteButton data-testid="label" aria-label="Silence" />
        <span id="muter">Quiet</span>
        <MediaPlayer.MuteButton data-testid="labelledby" aria-labelledby="muter" />
        <MediaPlayer.MuteButton data-testid="hidden">
          <span aria-hidden="true">x</span>
        </MediaPlayer.MuteButton>
      </MediaPlayer.Root>
    ))
    await settle()
    expect(q(container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(q(container, 'label').getAttribute('aria-label')).toBe('Silence')
    expect(q(container, 'labelledby').getAttribute('aria-labelledby')).toBe('muter')
    expect(q(container, 'labelledby').hasAttribute('aria-label')).toBe(false)
    expect(q(container, 'hidden').getAttribute('aria-label')).toBe('Mute')
  })

  it('keeps the disabled attribute of a button that is not focusableWhenDisabled', async () => {
    const { container } = render(() => (
      <MediaPlayer.Root>
        <MediaPlayer.Media />
        <MediaPlayer.PlayButton data-testid="play" focusableWhenDisabled={false} />
      </MediaPlayer.Root>
    ))
    await settle()
    const play = q(container, 'play')
    expect(play.hasAttribute('disabled')).toBe(true)
    expect(play.hasAttribute('aria-disabled')).toBe(false)
    expect(play.hasAttribute('data-disabled')).toBe(true)
  })

  it('mutes from the MuteButton, renames it and reports the change', async () => {
    const user = userEvent.setup()
    const onMutedChange = vi.fn()
    const { container } = render(() => <Player root={{ onMutedChange }} />)
    await settle()
    const mute = q(container, 'mute')
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(false)
    await user.click(mute)
    await settle()
    expect(
      q(container, 'media').hasAttribute('muted') || (q(container, 'media') as any).muted,
    ).toBe(true)
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(true)
    expect(mute.getAttribute('aria-label')).toBe('Unmute')
    expect(mute.hasAttribute('data-muted')).toBe(true)
    expect(onMutedChange).toHaveBeenCalledTimes(1)
    expect(onMutedChange.mock.calls[0][0]).toBe(true)
    expect(onMutedChange.mock.calls[0][1].reason).toBe('trigger-press')
    await user.click(mute)
    await settle()
    expect(mute.getAttribute('aria-label')).toBe('Mute')
  })

  it('cancels a change before it is written', async () => {
    const user = userEvent.setup()
    const { container } = render(() => (
      <Player root={{ onMutedChange: (_: boolean, details: any) => details.cancel() }} />
    ))
    await settle()
    await user.click(q(container, 'mute'))
    await settle()
    expect((q(container, 'media') as HTMLVideoElement).muted).toBe(false)
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(false)
  })

  it('writes defaultMuted and defaultVolume on mount and a controlled muted when it changes', async () => {
    const [muted, setMuted] = createSignal(true)
    const { container } = render(() => (
      <Player
        root={{
          defaultVolume: 0.5,
          get muted() {
            return muted()
          },
        }}
      />
    ))
    await settle()
    const media = q(container, 'media') as HTMLVideoElement
    expect(media.muted).toBe(true)
    expect(media.volume).toBe(0.5)
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(true)
    setMuted(false)
    await settle()
    expect(media.muted).toBe(false)
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(false)
  })

  it('follows a muted the element changed itself and writes a controlled one back', async () => {
    const onMutedChange = vi.fn()
    const { container } = render(() => <Player root={{ muted: false, onMutedChange }} />)
    await settle()
    const media = q(container, 'media') as HTMLVideoElement
    media.muted = true
    media.dispatchEvent(new Event('volumechange'))
    await settle()
    expect(onMutedChange).toHaveBeenCalled()
    expect(onMutedChange.mock.calls[0][0]).toBe(true)
    expect(onMutedChange.mock.calls[0][1].reason).toBe('media')
    expect(media.muted).toBe(false)
  })

  it('renders the seek and volume sliders with native inputs named "Seek" and "Volume"', async () => {
    const { container } = render(() => <Player />)
    await settle()
    const seek = input(container, 'seek-thumb')
    expect(seek.getAttribute('aria-label')).toBe('Seek')
    expect(seek.hasAttribute('aria-valuetext')).toBe(true)
    expect(seek.disabled).toBe(true)
    expect(q(container, 'seek').hasAttribute('data-disabled')).toBe(true)
    const volume = input(container, 'volume-thumb')
    expect(volume.getAttribute('aria-label')).toBe('Volume')
    expect(volume.getAttribute('aria-valuetext')).toBe('100%')
    expect(volume.disabled).toBe(false)
    expect(q(container, 'seek-buffered').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'seek-buffered').style.width).toBe('0%')
  })

  it('names the thumbs with the author labels and takes aria-valuetext of the author', async () => {
    const { container } = render(() => (
      <MediaPlayer.Root labels={{ seek: 'Position', volume: 'Loudness' }}>
        <MediaPlayer.Media />
        <MediaPlayer.Seek>
          <MediaPlayer.SeekControl>
            <MediaPlayer.SeekTrack>
              <MediaPlayer.SeekThumb data-testid="seek-thumb" aria-valuetext="somewhere" />
            </MediaPlayer.SeekTrack>
          </MediaPlayer.SeekControl>
        </MediaPlayer.Seek>
        <MediaPlayer.Volume>
          <MediaPlayer.VolumeControl>
            <MediaPlayer.VolumeTrack>
              <MediaPlayer.VolumeThumb data-testid="volume-thumb" aria-label="Level" />
            </MediaPlayer.VolumeTrack>
          </MediaPlayer.VolumeControl>
        </MediaPlayer.Volume>
      </MediaPlayer.Root>
    ))
    await settle()
    expect(input(container, 'seek-thumb').getAttribute('aria-label')).toBe('Position')
    expect(input(container, 'seek-thumb').getAttribute('aria-valuetext')).toBe('somewhere')
    expect(input(container, 'volume-thumb').getAttribute('aria-label')).toBe('Level')
  })

  it('takes no value, name or form on Seek and Volume, so a form submits no field', async () => {
    const { container } = render(() => (
      <form data-testid="form">
        <MediaPlayer.Root>
          <MediaPlayer.Media />
          <MediaPlayer.Seek {...({ name: 'position', value: 5 } as object)} data-testid="seek">
            <MediaPlayer.SeekControl>
              <MediaPlayer.SeekTrack>
                <MediaPlayer.SeekThumb />
              </MediaPlayer.SeekTrack>
            </MediaPlayer.SeekControl>
          </MediaPlayer.Seek>
        </MediaPlayer.Root>
      </form>
    ))
    await settle()
    const form = q(container, 'form') as HTMLFormElement
    expect(form.querySelector('[name="position"]')).toBeNull()
    expect(Array.from(new FormData(form).keys())).not.toContain('position')
  })

  it('renders Time as a time element: a hidden long form and aria-hidden digits', async () => {
    const { container } = render(() => <Player />)
    await settle()
    const time = q(container, 'time-duration')
    expect(time.tagName).toBe('TIME')
    expect(time.getAttribute('data-type')).toBe('duration')
    expect(time.hasAttribute('data-unknown')).toBe(true)
    expect(time.children).toHaveLength(2)
    expect(time.children[0].getAttribute('aria-hidden')).toBeNull()
    expect(time.children[0].getAttribute('style')).toContain('clip')
    expect(time.children[1].getAttribute('aria-hidden')).toBe('true')
    expect(time.children[1].textContent).toBe('--:--')
    expect(q(container, 'time-current').getAttribute('data-type')).toBe('current')
  })

  it('renders the two texts of a Time in place of its children', async () => {
    const { container } = render(() => (
      <MediaPlayer.Root>
        <MediaPlayer.Media />
        <MediaPlayer.Time data-testid="time" type="duration">
          {(state: any) => `${state.type}:${state.unknown}`}
        </MediaPlayer.Time>
      </MediaPlayer.Root>
    ))
    await settle()
    const time = q(container, 'time')
    expect(time.textContent).not.toContain('duration:')
    expect(time.children).toHaveLength(2)
    expect(time.children[1].textContent).toBe('--:--')
  })

  it('renders the Error only while the media reports one, and disables the controls', async () => {
    const onError = vi.fn()
    const { container } = render(() => <Player root={{ onError }} media={{ src: undefined }} />)
    await settle()
    expect(container.querySelector('[data-testid="error"]')).toBeNull()
    const media = q(container, 'media')
    Object.defineProperty(media, 'error', { configurable: true, value: { code: 4 } })
    media.dispatchEvent(new Event('error'))
    await settle()
    const error = q(container, 'error')
    expect(error.getAttribute('role')).toBe('alert')
    expect(error.textContent).toBe('The media format is not supported.')
    expect(q(container, 'root').hasAttribute('data-error')).toBe(true)
    expect(onError).toHaveBeenCalled()
    expect(onError.mock.calls[0][0]).toBe('unsupported')
    expect(q(container, 'play').getAttribute('aria-disabled')).toBe('true')
  })

  it('renders the children of the Error in place of its label', async () => {
    const { container } = render(() => (
      <MediaPlayer.Root>
        <MediaPlayer.Media data-testid="media" />
        <MediaPlayer.Error data-testid="error">Broken</MediaPlayer.Error>
      </MediaPlayer.Root>
    ))
    await settle()
    const media = q(container, 'media')
    Object.defineProperty(media, 'error', { configurable: true, value: { code: 2 } })
    media.dispatchEvent(new Event('error'))
    await settle()
    expect(q(container, 'error').textContent).toBe('Broken')
  })

  it('applies labels reactively and ignores an undefined entry', async () => {
    const [labels, setLabels] = createSignal<Record<string, string | undefined>>({
      play: undefined,
    })
    const { container } = render(() => (
      <Player
        root={{
          get labels() {
            return labels()
          },
        }}
      />
    ))
    await settle()
    expect(q(container, 'play').getAttribute('aria-label')).toBe('Play')
    setLabels({ play: 'Start' })
    await settle()
    expect(q(container, 'play').getAttribute('aria-label')).toBe('Start')
  })

  it('names the Root with labels.player', async () => {
    const { container } = render(() => <Player root={{ labels: { player: 'Clip' } }} />)
    await settle()
    expect(q(container, 'root').getAttribute('aria-label')).toBe('Clip')
  })

  it('disables every control with disabled, reactively', async () => {
    const [disabled, setDisabled] = createSignal(true)
    const { container } = render(() => (
      <Player
        root={{
          get disabled() {
            return disabled()
          },
        }}
      />
    ))
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(q(container, 'mute').getAttribute('aria-disabled')).toBe('true')
    expect(input(container, 'volume-thumb').disabled).toBe(true)
    setDisabled(false)
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(false)
    expect(q(container, 'mute').hasAttribute('aria-disabled')).toBe(false)
    expect(input(container, 'volume-thumb').disabled).toBe(false)
  })

  it('toggles mute with the M key inside the Root and not with keyboardShortcuts off', async () => {
    const user = userEvent.setup()
    const { container, unmount } = render(() => <Player />)
    await settle()
    q(container, 'root').focus()
    await user.keyboard('m')
    await settle()
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(true)
    unmount()
    const off = render(() => <Player root={{ keyboardShortcuts: false }} />)
    await settle()
    q(off.container, 'root').focus()
    await user.keyboard('m')
    await settle()
    expect(q(off.container, 'root').hasAttribute('data-muted')).toBe(false)
  })

  it('runs the author keydown handler before the shortcut', async () => {
    const user = userEvent.setup()
    const onKeyDown = vi.fn()
    const { container } = render(() => <Player root={{ onKeyDown }} />)
    await settle()
    q(container, 'root').focus()
    await user.keyboard('m')
    await settle()
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(q(container, 'root').hasAttribute('data-muted')).toBe(true)
  })

  it('takes class and style as functions of the state, a function child, handlers and refs', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const handler = vi.fn()
    const refs: HTMLElement[] = []
    const { container } = render(() => (
      <MediaPlayer.Root
        data-testid="root"
        className={(state: any) => (state.paused ? 'is-paused' : 'is-playing')}
        style={(state: any) => ({ '--paused': state.paused ? '1' : '0' })}
        ref={(element: HTMLElement) => refs.push(element)}
      >
        {(state: any) => (
          <>
            <span data-testid="paused">{String(state.paused)}</span>
            <MediaPlayer.Media />
            <MediaPlayer.MuteButton data-testid="mute" onClick={onClick} />
            <MediaPlayer.CaptionsButton data-testid="captions" focusableWhenDisabled={false}>
              Subtitles
            </MediaPlayer.CaptionsButton>
            <MediaPlayer.FullscreenButton data-testid="fullscreen" onClick={handler} />
          </>
        )}
      </MediaPlayer.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.className).toBe('is-paused')
    expect(root.style.getPropertyValue('--paused')).toBe('1')
    expect(refs).toContain(root)
    expect(q(container, 'paused').textContent).toBe('true')
    expect(q(container, 'captions').textContent).toBe('Subtitles')
    await user.click(q(container, 'mute'))
    await settle()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
    expect(root.hasAttribute('data-muted')).toBe(true)
    await user.click(q(container, 'fullscreen'))
    await settle()
    if (!q(container, 'fullscreen').hasAttribute('data-disabled')) {
      expect(handler).toHaveBeenCalledTimes(1)
      expect(handler.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
    }
  })

  it('exposes actionsRef while mounted', async () => {
    const actionsRef: { current: any } = { current: null }
    render(() => <Player root={{ actionsRef }} />)
    await settle()
    expect(actionsRef.current).not.toBeNull()
    for (const name of ['play', 'pause', 'togglePlaying', 'seek', 'seekBy']) {
      expect(typeof actionsRef.current[name]).toBe('function')
    }
  })

  it('logs the development checks once per Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const own = (needle: string) =>
        error.mock.calls.filter((call) => String(call[0]).includes(needle)).length
      const none = render(() => <MediaPlayer.Root />)
      await settle()
      expect(own('has no MediaPlayer.Media')).toBe(1)
      none.unmount()
      const two = render(() => (
        <MediaPlayer.Root>
          <MediaPlayer.Media />
          <MediaPlayer.Media />
        </MediaPlayer.Root>
      ))
      await settle()
      expect(own('more than one MediaPlayer.Media')).toBe(1)
      two.unmount()
      render(() => (
        <MediaPlayer.Root>
          <MediaPlayer.Media controls />
        </MediaPlayer.Root>
      ))
      await settle()
      expect(own('has the `controls` attribute')).toBe(1)
      expect(own('has no MediaPlayer.Media')).toBe(1)
    } finally {
      error.mockRestore()
    }
  })

  it.each([
    ['Media', () => <MediaPlayer.Media />],
    ['Controls', () => <MediaPlayer.Controls />],
    ['PlayButton', () => <MediaPlayer.PlayButton />],
    ['SeekButton', () => <MediaPlayer.SeekButton />],
    ['MuteButton', () => <MediaPlayer.MuteButton />],
    ['CaptionsButton', () => <MediaPlayer.CaptionsButton />],
    ['PictureInPictureButton', () => <MediaPlayer.PictureInPictureButton />],
    ['FullscreenButton', () => <MediaPlayer.FullscreenButton />],
    ['Time', () => <MediaPlayer.Time />],
    ['Error', () => <MediaPlayer.Error />],
  ])('throws for %s outside a Root', (part, node) => {
    expect(message(node)).toBe(
      `Base UI: MediaPlayer.${part} is rendered outside MediaPlayer.Root. ` +
        'Its state and actions come from the Root, so it cannot render. ' +
        `Place MediaPlayer.${part} inside MediaPlayer.Root.`,
    )
  })
})
