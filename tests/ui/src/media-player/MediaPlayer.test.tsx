import { composingKey } from '../neutral/composingKey'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import {
  Audio,
  Basic,
  CAPTIONS,
  Controlled,
  DESCRIPTIONS,
  MEDIA_ERR,
  MediaPlayer,
  NoTracks,
  SUBTITLES,
  Server,
  TwoPlayers,
  WithMenu,
  announced,
  button,
  controls,
  digitalTime,
  dragSeek,
  drawn,
  focus,
  longTime,
  media,
  minusSign,
  percent,
  ported,
  press,
  pressKey,
  queryError,
  reasons,
  region,
  renderedAttributeNames,
  root,
  seek,
  seekBuffered,
  seekInput,
  settle,
  spoken,
  stubSeekRect,
  stubVolumeRect,
  tick,
  time,
  timeSeparator,
  useFakeMedia,
  values,
  volume,
  volumeInput,
  watchRegion,
} from './fixtures'

/**
 * The behavior tests of Media Player. Upstream has no media player, so this file is the spec
 * (decision 64, `docs/design/log/media-player.md`: the 69 rows, the API and the neutral suite
 * plan): it is written once in the neutral form and runs on every adapter that has the port and
 * on the React mirror; an adapter without it skips the file (`ported`).
 *
 * The media element is faked (`useFakeMedia`, see `fixtures.tsx`): a test renders a player, then
 * plays the browser's part through `fake()` (`load`, `advance`, `end`, `nativePause`, ...), with
 * the events in the HTML order. Calls the component makes are logged with the event being
 * dispatched at the time, so "within the press" is `during: 'click'`. Expected texts are derived
 * with `Intl` in the runtime's locale (`longTime`, `digitalTime`, `percent`), never written out.
 * The Volume that cannot be set (row 29) needs a document whose check has not run yet, so it has
 * its own file, `MediaPlayer.volume-unavailable.test.tsx`.
 */

const BUTTONS = [
  'play',
  'seek-back',
  'seek-forward',
  'mute',
  'captions',
  'pip',
  'fullscreen',
] as const

const ROOT_ATTRIBUTES = [
  'data-playing',
  'data-paused',
  'data-ended',
  'data-loading',
  'data-waiting',
  'data-seeking',
  'data-error',
  'data-muted',
  'data-fullscreen',
  'data-picture-in-picture',
  'data-captions',
  'data-idle',
  'data-live',
  'data-disabled',
]

const rootAttributes = (element: Element = root()) =>
  ROOT_ATTRIBUTES.filter((name) => element.hasAttribute(name))

const seekValueText = (current: number, duration: number) =>
  `${longTime(current)} of ${longTime(duration)}`

const modes = () =>
  Object.fromEntries(Array.from(media().textTracks as any, (track: any) => [track.id, track.mode]))

const focusRoot = () => focus(root())

const preventDefault = (event: Event) => event.preventDefault()

const wait = (milliseconds: number) =>
  act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })

describe.skipIf(!ported)('<MediaPlayer />', () => {
  const { render, renderToString } = createRenderer()
  const environment = useFakeMedia()
  const fake = (suffix = '') => environment().of(media(suffix))

  /** The browser picks the server-rendered video's source before the client hydrates. */
  async function startSourceSelection(container: Element) {
    environment().of(container.querySelector('video')!)
    await settle()
  }

  /** Renders `element` and loads its media (300 s by default). */
  async function renderLoaded(
    element: any,
    options?: Parameters<ReturnType<typeof fake>['load']>[0],
  ) {
    const result = await render(element)
    await fake().load(options)
    return result
  }

  /** Renders, loads and plays from the PlayButton. */
  async function renderPlaying(element: any) {
    const result = await renderLoaded(element)
    await press(button('play'))
    return result
  }

  describe('semantics', () => {
    it('renders the Root as a group named "Media player", out of the Tab order', async () => {
      await render(<Basic />)

      expect(root()).toHaveAttribute('role', 'group')
      expect(root()).toHaveAccessibleName('Media player')
      expect(root()).toHaveAttribute('tabindex', '-1')
      expect(root().tagName).toBe('DIV')
    })

    it('replaces the name with an aria-label prop', async () => {
      await render(<Basic rootProps={{ 'aria-label': 'Keynote' }} />)

      expect(root()).toHaveAccessibleName('Keynote')
    })

    it('lets an aria-labelledby prop name the Root', async () => {
      await render(
        <div>
          <h2 id="talk-title">The talk</h2>
          <Basic rootProps={{ 'aria-labelledby': 'talk-title' }} />
        </div>,
      )

      expect(root()).toHaveAccessibleName('The talk')
      expect(root()).not.toHaveAttribute('aria-label')
    })

    it('renders the app media element with its own attributes and children', async () => {
      await render(<Basic mediaProps={{ preload: 'none', poster: 'poster.png' }} />)

      expect(media().tagName).toBe('VIDEO')
      expect(media()).toHaveAttribute('src', 'talk.mp4')
      expect(media()).toHaveAttribute('preload', 'none')
      expect(media()).toHaveAttribute('poster', 'poster.png')
      expect(media().querySelectorAll('track')).toHaveLength(3)
      expect(media()).not.toHaveAttribute('controls')
    })

    it('renders an audio element with render', async () => {
      await render(<Audio />)

      expect(media().tagName).toBe('AUDIO')
    })

    it('renders Controls as a div with no role', async () => {
      await render(<Basic />)

      expect(controls().tagName).toBe('DIV')
      expect(controls()).not.toHaveAttribute('role')
    })

    it.each(BUTTONS.map((name) => ({ name })))(
      'renders $name as a native button with type="button" and no aria-pressed',
      async ({ name }) => {
        await renderLoaded(<Basic />)

        expect(button(name).tagName).toBe('BUTTON')
        expect(button(name)).toHaveAttribute('type', 'button')
        expect(button(name)).not.toHaveAttribute('aria-pressed')
      },
    )

    it.each([
      { name: 'play', label: 'Play' },
      { name: 'seek-back', label: `Back ${longTime(10)}` },
      { name: 'seek-forward', label: `Forward ${longTime(10)}` },
      { name: 'mute', label: 'Mute' },
      { name: 'captions', label: 'Show captions' },
      { name: 'pip', label: 'Enter picture-in-picture' },
      { name: 'fullscreen', label: 'Enter fullscreen' },
    ] as const)('names an icon-only $name "$label"', async ({ name, label }) => {
      await renderLoaded(<Basic />)

      expect(button(name)).toHaveAccessibleName(label)
      expect(button(name)).toHaveAttribute('aria-label', label)
    })

    it('names a button with text by its text, without an aria-label', async () => {
      await render(<Basic playProps={{ children: 'Start' }} />)

      expect(button('play')).toHaveAccessibleName('Start')
      expect(button('play')).not.toHaveAttribute('aria-label')
    })

    it('replaces the name with an aria-label prop on a button', async () => {
      await render(<Basic muteProps={{ 'aria-label': 'Sound' }} />)

      expect(button('mute')).toHaveAccessibleName('Sound')
    })

    it('lets an aria-labelledby prop on a button win', async () => {
      await render(
        <div>
          <span id="mute-label">Silence</span>
          <Basic muteProps={{ 'aria-labelledby': 'mute-label' }} />
        </div>,
      )

      expect(button('mute')).toHaveAccessibleName('Silence')
      expect(button('mute')).not.toHaveAttribute('aria-label')
    })

    it('names the seek and volume sliders "Seek" and "Volume"', async () => {
      await renderLoaded(<Basic />)

      expect(screen.getByRole('slider', { name: 'Seek' })).toBe(seekInput())
      expect(screen.getByRole('slider', { name: 'Volume' })).toBe(volumeInput())
      expect(seekInput()).toHaveAttribute('type', 'range')
    })

    it('says the time of the duration as the seek value text', async () => {
      await renderLoaded(<Basic />)
      await fake().nativeSeek(90)

      expect(seekInput()).toHaveAttribute('aria-valuetext', seekValueText(90, 300))
    })

    it('says whole seconds, the current time and the duration rounded down', async () => {
      await renderLoaded(<Basic />, { duration: 300.8 })
      await fake().nativeSeek(90.9)

      expect(seekInput()).toHaveAttribute('aria-valuetext', seekValueText(90, 300))
    })

    it('says the current time alone while the duration is unknown', async () => {
      await render(<Basic />)

      expect(seekInput()).toHaveAttribute('aria-valuetext', longTime(0))
    })

    it('replaces the seek value text with getAriaValueText', async () => {
      const getAriaValueText = vi.fn(() => 'Halfway')
      await renderLoaded(<Basic seekThumbProps={{ getAriaValueText }} />)

      expect(seekInput()).toHaveAttribute('aria-valuetext', 'Halfway')
    })

    it('replaces the seek value text with an aria-valuetext prop', async () => {
      await renderLoaded(<Basic seekThumbProps={{ 'aria-valuetext': 'Chapter 1' }} />)

      expect(seekInput()).toHaveAttribute('aria-valuetext', 'Chapter 1')
    })

    it('says the volume as a percent of the locale', async () => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 0.5 }} />)

      expect(volumeInput()).toHaveAttribute('aria-valuetext', percent(0.5))
      expect(volumeInput()).toHaveAttribute('aria-valuenow', '0.5')
    })

    it('renders SeekBuffered as an aria-hidden div', async () => {
      await render(<Basic />)

      expect(seekBuffered().tagName).toBe('DIV')
      expect(seekBuffered()).toHaveAttribute('aria-hidden', 'true')
    })

    it('renders Time as a time element with aria-hidden digits and a hidden long form', async () => {
      await renderLoaded(<Basic />)
      await fake().nativeSeek(90)

      const current = time('current')
      expect(current.tagName).toBe('TIME')
      expect(current).not.toHaveAttribute('role')
      expect(current).not.toHaveAttribute('aria-live')
      expect(current).toHaveAttribute('data-type', 'current')
      expect(drawn('current')).toBe(digitalTime(90))
      expect(spoken('current')).toBe(`${longTime(90)} elapsed`)
      expect(current).toHaveAttribute('datetime', 'PT1M30S')
    })

    it('renders the status region as the last child: polite, atomic and empty', async () => {
      await renderLoaded(<Basic />)

      expect(region()).toHaveAttribute('role', 'status')
      expect(region()).toHaveAttribute('aria-live', 'polite')
      expect(region()).toHaveAttribute('aria-atomic', 'true')
      expect(announced()).toBe('')
    })

    it('applies labels and ignores an undefined entry', async () => {
      await renderLoaded(
        <Basic rootProps={{ labels: { player: 'Lecteur', mute: 'Couper', play: undefined } }} />,
      )

      expect(root()).toHaveAccessibleName('Lecteur')
      expect(button('mute')).toHaveAccessibleName('Couper')
      expect(button('play')).toHaveAccessibleName('Play')
    })

    it('fills labels.seekForward and labels.seekValue with the long forms', async () => {
      await renderLoaded(
        <Basic
          rootProps={{
            labels: { seekForward: 'Skip {time}', seekValue: '{current} / {duration}' },
          }}
        />,
      )

      expect(button('seek-forward')).toHaveAccessibleName(`Skip ${longTime(10)}`)
      expect(seekInput()).toHaveAttribute('aria-valuetext', `${longTime(0)} / ${longTime(300)}`)
    })
  })

  describe('error', () => {
    it('renders nothing while there is no error', async () => {
      await renderLoaded(<Basic />)

      expect(queryError()).toBe(null)
    })

    it.each([
      { code: MEDIA_ERR.aborted, error: 'aborted', label: 'errorAborted' },
      { code: MEDIA_ERR.network, error: 'network', label: 'errorNetwork' },
      { code: MEDIA_ERR.decode, error: 'decode', label: 'errorDecode' },
      { code: MEDIA_ERR.unsupported, error: 'unsupported', label: 'errorUnsupported' },
    ])('renders an alert with labels.$label for a $error error', async ({ code, error, label }) => {
      const onError = vi.fn()
      await render(<Basic rootProps={{ onError, labels: { [label]: `Failed: ${error}` } }} />)

      await fake().fail(code)

      expect(screen.getByRole('alert')).toBe(queryError())
      expect(queryError()).toHaveTextContent(`Failed: ${error}`)
      expect(values(onError)).toEqual([error])
      expect(reasons(onError)).toEqual(['media'])
    })

    it('renders an English default text for each code', async () => {
      await render(<Basic />)

      await fake().fail(MEDIA_ERR.network)

      expect(queryError()?.textContent?.trim()).not.toBe('')
    })

    it("renders the app's children in place of the label", async () => {
      await render(<Basic errorProps={{ children: 'This video cannot be played.' }} />)

      await fake().fail(MEDIA_ERR.decode)

      expect(queryError()).toHaveTextContent('This video cannot be played.')
    })

    it('sets data-error and disables PlayButton, SeekButton and Seek', async () => {
      await renderLoaded(<Basic />)
      expect(seekInput()).not.toBeDisabled()

      await fake().fail(MEDIA_ERR.network)

      expect(root()).toHaveAttribute('data-error')
      expect(button('play')).toHaveAttribute('aria-disabled', 'true')
      expect(button('seek-forward')).toHaveAttribute('aria-disabled', 'true')
      expect(seekInput()).toBeDisabled()
      expect(button('mute')).not.toHaveAttribute('aria-disabled')
    })

    it.each(['loadstart', 'emptied'])('clears the error on %s', async (type) => {
      await render(<Basic />)
      await fake().fail(MEDIA_ERR.network)
      expect(queryError()).not.toBe(null)

      await act(async () => {
        fake().error = null
        media().dispatchEvent(new Event(type))
      })
      await settle()

      expect(queryError()).toBe(null)
      expect(root()).not.toHaveAttribute('data-error')
    })
  })

  describe('play and pause', () => {
    it('calls play() once, within the click', async () => {
      await renderLoaded(<Basic />)

      await press(button('play'))

      expect(fake().callsOf('play')).toEqual([expect.objectContaining({ during: 'click' })])
    })

    it('changes the name on the play event, not on the press', async () => {
      await renderLoaded(<Basic />)
      fake().holdPlay = true

      await press(button('play'))

      expect(fake().callsOf('play')).toHaveLength(1)
      expect(button('play')).toHaveAccessibleName('Play')
      expect(root()).toHaveAttribute('data-paused')

      await fake().releasePlay()

      expect(button('play')).toHaveAccessibleName('Pause')
      expect(root()).toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-paused')
      expect(button('play')).toHaveAttribute('data-playing')
    })

    it('reports onPlayingChange after the element played, with trigger-press', async () => {
      const onPlayingChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayingChange }} />)

      await press(button('play'))

      expect(values(onPlayingChange)).toEqual([true])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press'])
    })

    it('calls pause() when playing and reports it with trigger-press', async () => {
      const onPlayingChange = vi.fn()
      await renderPlaying(<Basic rootProps={{ onPlayingChange }} />)

      await press(button('play'))

      expect(fake().callsOf('pause')).toHaveLength(1)
      expect(values(onPlayingChange)).toEqual([true, false])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press', 'trigger-press'])
      expect(button('play')).toHaveAccessibleName('Play')
      expect(root()).toHaveAttribute('data-paused')
    })

    it('follows a play and a pause the element made itself, with reason media', async () => {
      const onPlayingChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayingChange }} />)

      await fake().nativePlay()
      expect(button('play')).toHaveAccessibleName('Pause')
      await fake().nativePause()

      expect(button('play')).toHaveAccessibleName('Play')
      expect(values(onPlayingChange)).toEqual([true, false])
      expect(reasons(onPlayingChange)).toEqual(['media', 'media'])
    })

    it('calls onPlayError with a NotAllowedError and stays paused', async () => {
      const onPlayError = vi.fn()
      const onPlayingChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayError, onPlayingChange }} />)
      fake().playError = 'NotAllowedError'

      await press(button('play'))

      expect(onPlayError).toHaveBeenCalledTimes(1)
      expect(onPlayError.mock.calls[0][0]).toBeInstanceOf(DOMException)
      expect(onPlayError.mock.calls[0][0].name).toBe('NotAllowedError')
      expect(onPlayError.mock.calls[0][1].reason).toBe('trigger-press')
      expect(onPlayingChange).not.toHaveBeenCalled()
      expect(button('play')).toHaveAccessibleName('Play')
      expect(root()).toHaveAttribute('data-paused')
    })

    it('calls onPlayError with a NotSupportedError', async () => {
      const onPlayError = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayError }} />)
      fake().playError = 'NotSupportedError'

      await press(button('play'))

      expect(onPlayError.mock.calls.map((call) => call[0].name)).toEqual(['NotSupportedError'])
    })

    it('reports a native play after a rejected play() with reason media', async () => {
      const onPlayingChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayingChange }} />)
      fake().playError = 'NotAllowedError'
      await press(button('play'))
      expect(onPlayingChange).not.toHaveBeenCalled()

      await fake().nativePlay()

      expect(values(onPlayingChange)).toEqual([true])
      expect(reasons(onPlayingChange)).toEqual(['media'])
    })

    it('ignores the AbortError of a play() a pause interrupted', async () => {
      const onPlayError = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayError }} />, { readyState: 1 })

      await press(button('play'))
      expect(root()).toHaveAttribute('data-waiting')
      expect(button('play')).toHaveAccessibleName('Pause')
      await press(button('play'))

      expect(fake().callsOf('pause')).toHaveLength(1)
      expect(onPlayError).not.toHaveBeenCalled()
      expect(button('play')).toHaveAccessibleName('Play')
    })

    it('reports the end with media, sets data-ended and says "Play"', async () => {
      const onPlayingChange = vi.fn()
      await renderPlaying(<Basic rootProps={{ onPlayingChange }} />)

      await fake().end()

      expect(values(onPlayingChange)).toEqual([true, false])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press', 'media'])
      expect(root()).toHaveAttribute('data-ended')
      expect(button('play')).toHaveAttribute('data-ended')
      expect(button('play')).toHaveAccessibleName('Play')
    })

    it('plays from the start when pressed after the end', async () => {
      await renderPlaying(<Basic />)
      await fake().end()

      await press(button('play'))

      expect(fake().callsOf('play')).toHaveLength(2)
      expect(media().currentTime).toBe(0)
      expect(root()).not.toHaveAttribute('data-ended')
      expect(root()).toHaveAttribute('data-playing')
    })

    it('disables the PlayButton without a source, focusable and aria-disabled', async () => {
      await render(<Basic src={null} />)

      await press(button('play'))

      expect(button('play')).toHaveAttribute('aria-disabled', 'true')
      expect(button('play')).toHaveAttribute('data-disabled')
      expect(button('play')).not.toHaveAttribute('disabled')
      expect(fake().callsOf('play')).toEqual([])
      await focus(button('play'))
      expect(button('play')).toHaveFocus()
    })

    it('keeps the other players playing (several players)', async () => {
      await render(<TwoPlayers />)
      await fake().load()
      await fake('-2').load()

      await press(button('play'))
      await press(button('play', '-2'))

      expect(root()).toHaveAttribute('data-playing')
      expect(root('-2')).toHaveAttribute('data-playing')
      expect(fake().callsOf('pause')).toEqual([])
    })
  })

  describe('loading states', () => {
    it('sets data-loading while a source has no metadata yet', async () => {
      await render(<Basic />)

      expect(root()).toHaveAttribute('data-loading')

      await fake().load()

      expect(root()).not.toHaveAttribute('data-loading')
    })

    it('sets no data-loading without a source', async () => {
      await render(<Basic src={null} />)

      expect(root()).not.toHaveAttribute('data-loading')
    })

    it('sets data-waiting from waiting until playing', async () => {
      await renderPlaying(<Basic />)

      await fake().stall()
      expect(root()).toHaveAttribute('data-waiting')

      await fake().canPlay()
      expect(root()).not.toHaveAttribute('data-waiting')
    })

    it.each(['playing', 'pause', 'emptied', 'seeked', 'canplay'])(
      'clears data-waiting on %s',
      async (type) => {
        await renderPlaying(<Basic />)
        await fake().stall()
        expect(root()).toHaveAttribute('data-waiting')

        await act(async () => {
          media().dispatchEvent(new Event(type))
        })
        await settle()

        expect(root()).not.toHaveAttribute('data-waiting')
      },
    )

    it('sets data-seeking from seeking until seeked', async () => {
      environment().set({ holdSeeks: true })
      await renderLoaded(<Basic />)

      await press(button('seek-forward'))
      expect(root()).toHaveAttribute('data-seeking')

      await fake().completeSeek()
      expect(root()).not.toHaveAttribute('data-seeking')
    })

    it('reports onDurationChange with media', async () => {
      const onDurationChange = vi.fn()
      await render(<Basic rootProps={{ onDurationChange }} />)

      await fake().load({ duration: 120 })

      expect(values(onDurationChange).at(-1)).toBe(120)
      expect(reasons(onDurationChange).at(-1)).toBe('media')
    })

    it('reports onCurrentTimeChange with media during playback', async () => {
      const onCurrentTimeChange = vi.fn()
      await renderPlaying(<Basic rootProps={{ onCurrentTimeChange }} />)

      await fake().advance(4)

      expect(values(onCurrentTimeChange).at(-1)).toBe(4)
      expect(reasons(onCurrentTimeChange).at(-1)).toBe('media')
    })
  })

  describe('settings', () => {
    it('keeps the muted attribute and a remembered volume without x or defaultX', async () => {
      environment().set({ initialVolume: 0.4 })
      await renderLoaded(<Basic mediaProps={{ muted: true }} />)

      expect(media().muted).toBe(true)
      expect(media().volume).toBe(0.4)
      expect(fake().callsOf('volume')).toEqual([])
      expect(button('mute')).toHaveAccessibleName('Unmute')
      expect(root()).toHaveAttribute('data-muted')
    })

    it('writes defaultVolume, defaultMuted and defaultPlaybackRate on mount', async () => {
      await render(
        <Basic rootProps={{ defaultVolume: 0.5, defaultMuted: true, defaultPlaybackRate: 1.5 }} />,
      )

      expect(media().volume).toBe(0.5)
      expect(media().muted).toBe(true)
      expect(media().playbackRate).toBe(1.5)
    })

    it('reports a volume the element changed itself once, with reason media', async () => {
      const onVolumeChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onVolumeChange }} />)

      await fake().nativeVolume(0.4)

      expect(values(onVolumeChange)).toEqual([0.4])
      expect(reasons(onVolumeChange)).toEqual(['media'])
      expect(volumeInput()).toHaveAttribute('aria-valuenow', '0.4')
    })

    it('reports a rate the element changed itself, with reason media', async () => {
      const onPlaybackRateChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlaybackRateChange }} />)

      await fake().nativeRate(2)

      expect(values(onPlaybackRateChange)).toEqual([2])
      expect(reasons(onPlaybackRateChange)).toEqual(['media'])
    })

    it('calls onMutedChange before writing, and cancel() skips the write', async () => {
      const onMutedChange = vi.fn((_value: boolean, details: any) => {
        expect(media().muted).toBe(false)
        details.cancel()
      })
      await renderLoaded(<Basic rootProps={{ onMutedChange }} />)

      await press(button('mute'))

      expect(values(onMutedChange)).toEqual([true])
      expect(reasons(onMutedChange)).toEqual(['trigger-press'])
      expect(fake().callsOf('muted')).toEqual([])
      expect(media().muted).toBe(false)
      expect(button('mute')).toHaveAccessibleName('Mute')
    })

    it('writes the previous value back when a media change is canceled', async () => {
      const onVolumeChange = vi.fn((_value: number, details: any) => details.cancel())
      await renderLoaded(<Basic rootProps={{ onVolumeChange }} />)

      await fake().nativeVolume(0.2)

      expect(media().volume).toBe(1)
      expect(values(onVolumeChange)).toEqual([0.2])
    })

    it('writes controlled values on mount and when the props change', async () => {
      await render(<Controlled initial={{ volume: 0.6, muted: false, playbackRate: 1.25 }} />)
      expect(media().volume).toBe(0.6)
      expect(media().playbackRate).toBe(1.25)

      await press(screen.getByTestId('set-volume'))
      await press(screen.getByTestId('set-muted'))
      await press(screen.getByTestId('set-rate'))

      expect(media().volume).toBe(0.3)
      expect(media().muted).toBe(true)
      expect(media().playbackRate).toBe(2)
    })

    it('only calls the callback for a part change of a controlled value', async () => {
      const onChange = vi.fn()
      await renderLoaded(<Controlled frozen onChange={onChange} />)

      await press(button('mute'))

      expect(onChange).toHaveBeenCalledWith('muted', true, expect.anything())
      expect(
        fake()
          .callsOf('muted')
          .map((call) => call.value),
      ).not.toContain(true)
      expect(media().muted).toBe(false)
      expect(button('mute')).toHaveAccessibleName('Mute')
    })

    it('stores a part change of a controlled value that the app follows', async () => {
      await renderLoaded(<Controlled />)

      await press(button('mute'))

      expect(media().muted).toBe(true)
      expect(button('mute')).toHaveAccessibleName('Unmute')
    })

    it('writes a controlled value back after a media change the app does not follow', async () => {
      const onChange = vi.fn()
      await renderLoaded(<Controlled frozen initial={{ volume: 0.3 }} onChange={onChange} />)

      await fake().nativeVolume(0.8)
      await settle()

      expect(onChange).toHaveBeenCalledWith('volume', 0.8, expect.anything())
      expect(media().volume).toBe(0.3)
    })

    it.each([
      { given: 1.5, written: 1 },
      { given: -0.5, written: 0 },
    ])('clamps a controlled volume of $given to $written', async ({ given, written }) => {
      await render(<Controlled initial={{ volume: given }} />)

      expect(media().volume).toBe(written)
    })

    it('does not report its own writes of a controlled rate as a media change', async () => {
      const onChange = vi.fn()
      await renderLoaded(<Controlled onChange={onChange} />)

      await press(screen.getByTestId('set-rate'))
      await settle()

      expect(fake().callsOf('playbackRate').at(-1)?.value).toBe(2)
      expect(onChange.mock.calls.filter((call) => call[0] === 'playbackRate')).toEqual([])
    })

    it('writes the rate to defaultPlaybackRate too, so a new source keeps it', async () => {
      await renderLoaded(<Controlled />)

      await press(screen.getByTestId('set-rate'))
      expect(media().defaultPlaybackRate).toBe(2)
      await fake().reload()
      await fake().load()

      expect(media().playbackRate).toBe(2)
    })

    it('keeps the old rate and logs an error for an unsupported rate', async () => {
      environment().set({ unsupportedRates: [2] })
      await renderLoaded(<Controlled initial={{ playbackRate: 1.5 }} />)

      await expect(async () => {
        await press(screen.getByTestId('set-rate'))
      }).toErrorDev(/^Base UI: /)

      expect(media().playbackRate).toBe(1.5)
    })

    it('applies defaultCurrentTime once, at the first loadedmetadata', async () => {
      await render(<Basic rootProps={{ defaultCurrentTime: 30 }} />)
      expect(media().currentTime).toBe(0)

      await fake().load()
      expect(media().currentTime).toBe(30)

      await fake().reload()
      await fake().load()
      expect(media().currentTime).toBe(0)
    })

    it('clamps defaultCurrentTime to the duration', async () => {
      await render(<Basic rootProps={{ defaultCurrentTime: 500 }} />)

      await fake().load({ duration: 120 })

      expect(
        fake()
          .callsOf('currentTime')
          .map((call) => call.value),
      ).toEqual([120])
      expect(media().currentTime).toBe(120)
    })
  })

  describe('actionsRef', () => {
    it('plays and pauses with imperative-action', async () => {
      const actionsRef = { current: null as any }
      const onPlayingChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ actionsRef, onPlayingChange }} />)

      await act(async () => {
        await actionsRef.current.play()
      })
      await settle()
      expect(root()).toHaveAttribute('data-playing')
      await act(async () => {
        actionsRef.current.pause()
      })
      await settle()

      expect(values(onPlayingChange)).toEqual([true, false])
      expect(reasons(onPlayingChange)).toEqual(['imperative-action', 'imperative-action'])
    })

    it('toggles playing', async () => {
      const actionsRef = { current: null as any }
      await renderLoaded(<Basic rootProps={{ actionsRef }} />)

      await act(async () => {
        await actionsRef.current.togglePlaying()
      })
      await settle()
      expect(root()).toHaveAttribute('data-playing')

      await act(async () => {
        await actionsRef.current.togglePlaying()
      })
      await settle()
      expect(root()).toHaveAttribute('data-paused')
    })

    it('returns the rejection of play() to the caller', async () => {
      const actionsRef = { current: null as any }
      await renderLoaded(<Basic rootProps={{ actionsRef }} />)
      fake().playError = 'NotAllowedError'

      let caught: any = null
      await act(async () => {
        await actionsRef.current.play().catch((error: unknown) => {
          caught = error
        })
      })

      expect(caught?.name).toBe('NotAllowedError')
    })

    it('seeks to a time and by a delta, clamped', async () => {
      const actionsRef = { current: null as any }
      const onCurrentTimeChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ actionsRef, onCurrentTimeChange }} />)

      await act(async () => {
        actionsRef.current.seek(100)
      })
      await settle()
      expect(media().currentTime).toBe(100)
      expect(reasons(onCurrentTimeChange).at(-1)).toBe('imperative-action')

      await act(async () => {
        actionsRef.current.seekBy(-150)
      })
      await settle()
      expect(media().currentTime).toBe(0)

      await act(async () => {
        actionsRef.current.seek(1000)
      })
      await settle()
      expect(media().currentTime).toBe(300)
    })

    it('requests and exits fullscreen and picture-in-picture', async () => {
      const actionsRef = { current: null as any }
      await renderLoaded(<Basic rootProps={{ actionsRef }} />)

      await act(async () => {
        await actionsRef.current.requestFullscreen()
      })
      await settle()
      expect(environment().callsOf('requestFullscreen', root())).toHaveLength(1)
      expect(root()).toHaveAttribute('data-fullscreen')
      await act(async () => {
        await actionsRef.current.exitFullscreen()
      })
      await settle()
      expect(root()).not.toHaveAttribute('data-fullscreen')

      await act(async () => {
        await actionsRef.current.requestPictureInPicture()
      })
      await settle()
      expect(root()).toHaveAttribute('data-picture-in-picture')
      await act(async () => {
        await actionsRef.current.exitPictureInPicture()
      })
      await settle()
      expect(root()).not.toHaveAttribute('data-picture-in-picture')
    })
  })

  describe('seek', () => {
    it('is disabled before metadata, with max 1', async () => {
      await render(<Basic />)

      expect(seekInput()).toBeDisabled()
      expect(seek()).toHaveAttribute('data-disabled')
      expect(seekInput()).toHaveAttribute('max', '1')
      expect(button('seek-forward')).toHaveAttribute('aria-disabled', 'true')
      expect(button('seek-back')).toHaveAttribute('aria-disabled', 'true')
    })

    it('is enabled after metadata: min 0, max the duration, step 1, value currentTime', async () => {
      await renderLoaded(<Basic />)

      expect(seekInput()).not.toBeDisabled()
      expect(seekInput()).toHaveAttribute('min', '0')
      expect(seekInput()).toHaveAttribute('max', '300')
      expect(seekInput()).toHaveAttribute('step', '1')
      expect(seekInput()).toHaveAttribute('aria-valuenow', '0')
      expect(button('seek-forward')).not.toHaveAttribute('aria-disabled')
    })

    it('follows timeupdate', async () => {
      await renderPlaying(<Basic />)

      await fake().advance(12)

      expect(seekInput()).toHaveAttribute('aria-valuenow', '12')
    })

    it('stays disabled without a seekable range', async () => {
      await renderLoaded(<Basic />, { seekable: [] })

      expect(seekInput()).toBeDisabled()
    })

    it('sets data-live and stays disabled for an infinite duration', async () => {
      await renderLoaded(<Basic />, { duration: Infinity, seekable: [[0, 60]] })

      expect(root()).toHaveAttribute('data-live')
      expect(seekInput()).toBeDisabled()
      expect(button('seek-forward')).toHaveAttribute('aria-disabled', 'true')
      expect(time('duration')).toHaveAttribute('data-unknown')
      expect(time('remaining')).toHaveAttribute('data-unknown')
    })

    it('takes Slider Root props: orientation', async () => {
      await renderLoaded(<Basic seekProps={{ orientation: 'vertical' }} />)

      expect(seekInput()).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('passes onValueChange and onValueCommitted through', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await renderLoaded(<Basic seekProps={{ onValueChange, onValueCommitted }} />)

      await focus(seekInput())
      await pressKey(seekInput(), 'ArrowRight')

      expect(values(onValueChange)).toEqual([1])
      expect(values(onValueCommitted)).toEqual([1])
    })

    it.each([
      { key: 'ArrowRight', init: {}, to: 91 },
      { key: 'ArrowUp', init: {}, to: 91 },
      { key: 'ArrowLeft', init: {}, to: 89 },
      { key: 'ArrowRight', init: { shiftKey: true }, to: 100 },
      { key: 'PageUp', init: {}, to: 100 },
      { key: 'PageDown', init: {}, to: 80 },
      { key: 'Home', init: {}, to: 0 },
      { key: 'End', init: {}, to: 300 },
    ])('moves to $to with $key $init on the thumb', async ({ key, init, to }) => {
      const onCurrentTimeChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onCurrentTimeChange }} />)
      await fake().nativeSeek(90)
      await focus(seekInput())

      await pressKey(seekInput(), key, init)

      expect(media().currentTime).toBe(to)
      expect(fake().calls.at(-1)).toEqual(
        expect.objectContaining({ name: 'currentTime', value: to }),
      )
      expect(reasons(onCurrentTimeChange).at(-1)).toBe('keyboard')
      expect(seekInput()).toHaveAttribute('aria-valuenow', String(to))
    })

    it('seeks on a track press, in whole seconds (2.5.7)', async () => {
      const onCurrentTimeChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onCurrentTimeChange }} />)
      stubSeekRect()

      await dragSeek(120.4, [])

      expect(media().currentTime).toBe(120)
      expect(reasons(onCurrentTimeChange).at(-1)).toBe('track-press')
    })

    it('seeks on each move of a drag with currentTime where there is no fastSeek', async () => {
      await renderLoaded(<Basic />)
      stubSeekRect()

      await dragSeek(100, [150, 200], { release: false })

      expect(
        fake()
          .callsOf('currentTime')
          .map((call) => call.value),
      ).toEqual(expect.arrayContaining([100, 150, 200]))
      expect(media().currentTime).toBe(200)
    })

    it('seeks on each move with fastSeek where it exists and commits with currentTime', async () => {
      environment().set({ fastSeek: true })
      await renderLoaded(<Basic />)
      stubSeekRect()

      await dragSeek(100, [150, 200], { release: false })
      expect(
        fake()
          .callsOf('fastSeek')
          .map((call) => call.value),
      ).toEqual(expect.arrayContaining([150, 200]))
      expect(fake().callsOf('currentTime')).toEqual([])

      await act(async () => {
        await fireEvent.pointerUp(document.body, { buttons: 1, clientX: 200, pointerId: 1 })
      })
      await settle()

      expect(fake().calls.at(-1)).toEqual(
        expect.objectContaining({ name: 'currentTime', value: 200 }),
      )
    })

    it('does not move the thumb on timeupdate during a drag, and does after it', async () => {
      await renderPlaying(<Basic />)
      stubSeekRect()

      await dragSeek(100, [150], { release: false })
      await fake().advance(10)
      expect(seekInput()).toHaveAttribute('aria-valuenow', '150')

      await act(async () => {
        await fireEvent.pointerUp(document.body, { buttons: 1, clientX: 150, pointerId: 1 })
      })
      await settle()
      await fake().advance(3)

      expect(seekInput()).toHaveAttribute('aria-valuenow', '153')
    })

    it('does not pause playback during a drag', async () => {
      await renderPlaying(<Basic />)
      stubSeekRect()

      await dragSeek(100, [150, 200])

      expect(fake().callsOf('pause')).toEqual([])
      expect(root()).toHaveAttribute('data-playing')
    })

    it('reports onCurrentTimeChange with drag after a drag', async () => {
      const onCurrentTimeChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onCurrentTimeChange }} />)
      stubSeekRect()

      await dragSeek(100, [150, 200], { release: false })

      expect(reasons(onCurrentTimeChange).at(-1)).toBe('drag')
      expect(values(onCurrentTimeChange).at(-1)).toBe(200)
    })

    it('takes no name, form or format on Seek and Volume, so a form submits no field', async () => {
      const getAriaValueText = vi.fn(() => 'Loud')
      const formProps = { form: 'other-form', format: { style: 'percent' } }
      await renderLoaded(
        <div>
          <form data-testid="form">
            <Basic
              rootProps={{ defaultVolume: 0.5 }}
              seekProps={{ ...formProps, name: 'seek' }}
              volumeProps={{ ...formProps, name: 'volume' }}
              volumeThumbProps={{ getAriaValueText }}
            />
          </form>
          <form id="other-form" data-testid="other-form" />
        </div>,
      )

      expect(Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement))).toEqual([])
      expect(Array.from(new FormData(screen.getByTestId('other-form') as HTMLFormElement))).toEqual(
        [],
      )
      expect(seekInput()).not.toHaveAttribute('name')
      expect(seekInput()).not.toHaveAttribute('form')
      expect(volumeInput()).not.toHaveAttribute('name')
      expect(volumeInput()).not.toHaveAttribute('form')
      expect(getAriaValueText).toHaveBeenLastCalledWith(new Intl.NumberFormat().format(0.5), 0.5, 0)
      expect(volumeInput()).toHaveAttribute('aria-valuetext', 'Loud')
    })
  })

  describe('SeekButton', () => {
    it.each([
      { name: 'seek-forward', from: 90, to: 100 },
      { name: 'seek-back', from: 90, to: 80 },
      { name: 'seek-forward', from: 295, to: 300 },
      { name: 'seek-back', from: 4, to: 0 },
    ] as const)('$name moves from $from to $to', async ({ name, from, to }) => {
      const onCurrentTimeChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onCurrentTimeChange }} />)
      await fake().nativeSeek(from)

      await press(button(name))

      expect(media().currentTime).toBe(to)
      expect(fake().callsOf('currentTime').at(-1)?.value).toBe(to)
      expect(values(onCurrentTimeChange).at(-1)).toBe(to)
      expect(reasons(onCurrentTimeChange).at(-1)).toBe('trigger-press')
    })

    it('takes amount, named by its long form', async () => {
      await renderLoaded(<Basic seekButtonProps={{ amount: 90 }} />)

      await press(button('seek-forward'))

      expect(button('seek-forward')).toHaveAccessibleName(`Forward ${longTime(90)}`)
      expect(media().currentTime).toBe(90)
    })
  })

  describe('volume', () => {
    it('is 0 and says "Muted" while muted', async () => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 0.7 }} />)
      expect(volumeInput()).toHaveAttribute('aria-valuenow', '0.7')

      await press(button('mute'))

      expect(volumeInput()).toHaveAttribute('aria-valuenow', '0')
      expect(volumeInput()).toHaveAttribute('aria-valuetext', 'Muted')
    })

    it('unmutes when moved above 0 while muted, with reasons on both callbacks', async () => {
      const onVolumeChange = vi.fn()
      const onMutedChange = vi.fn()
      await renderLoaded(
        <Basic
          rootProps={{ defaultVolume: 0.7, defaultMuted: true, onVolumeChange, onMutedChange }}
        />,
      )
      await focus(volumeInput())

      await pressKey(volumeInput(), 'ArrowRight')

      expect(media().muted).toBe(false)
      expect(media().volume).toBe(0.05)
      expect(reasons(onMutedChange)).toEqual(['keyboard'])
      expect(reasons(onVolumeChange)).toEqual(['keyboard'])
      expect(button('mute')).toHaveAccessibleName('Mute')
    })

    it('sets volume 0 and leaves muted as it is when moved to 0', async () => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 0.05 }} />)
      await focus(volumeInput())

      await pressKey(volumeInput(), 'ArrowLeft')

      expect(media().volume).toBe(0)
      expect(media().muted).toBe(false)
      expect(fake().callsOf('muted')).toEqual([])
    })

    it('moves by 0.05 with arrows and 0.1 with Page keys', async () => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 0.5 }} />)
      await focus(volumeInput())

      await pressKey(volumeInput(), 'ArrowRight')
      expect(media().volume).toBeCloseTo(0.55, 10)
      await pressKey(volumeInput(), 'PageDown')
      expect(media().volume).toBeCloseTo(0.45, 10)
      expect(volumeInput()).toHaveAttribute('step', '0.05')
    })

    it('restores the last non-zero volume when unmuting at 0', async () => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 0.6 }} />)
      await fake().nativeVolume(0)
      await press(button('mute'))
      expect(media().muted).toBe(true)

      await press(button('mute'))

      expect(media().muted).toBe(false)
      expect(media().volume).toBe(0.6)
    })

    it('restores volume 1 when unmuting at 0 without a non-zero volume seen', async () => {
      environment().set({ initialVolume: 0 })
      await renderLoaded(<Basic mediaProps={{ muted: true }} />)

      await press(button('mute'))

      expect(media().muted).toBe(false)
      expect(media().volume).toBe(1)
    })

    it('follows a native mute in the MuteButton name and data-muted', async () => {
      await renderLoaded(<Basic />)

      await fake().nativeVolume(1, true)

      expect(button('mute')).toHaveAccessibleName('Unmute')
      expect(button('mute')).toHaveAttribute('data-muted')
      expect(root()).toHaveAttribute('data-muted')
    })

    it('takes a vertical orientation', async () => {
      await renderLoaded(<Basic volumeProps={{ orientation: 'vertical' }} />)

      expect(volumeInput()).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('sets the volume on a track press', async () => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 1 }} />)
      stubVolumeRect()

      await act(async () => {
        await fireEvent.pointerDown(screen.getByTestId('volume-control'), {
          buttons: 1,
          clientX: 40,
          pointerId: 1,
        })
      })
      await act(async () => {
        await fireEvent.pointerUp(document.body, { buttons: 1, clientX: 40, pointerId: 1 })
      })
      await settle()

      expect(media().volume).toBeCloseTo(0.4, 10)
      expect(volume()).not.toHaveAttribute('data-unavailable')
    })
  })

  describe('captions', () => {
    it('shows the first captions track and hides it again', async () => {
      const onTextTrackChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onTextTrackChange }} />)
      expect(modes()).toEqual({ en: 'disabled', es: 'disabled', desc: 'disabled' })

      await press(button('captions'))

      expect(modes()).toEqual({ en: 'showing', es: 'disabled', desc: 'disabled' })
      expect(button('captions')).toHaveAccessibleName('Hide captions')
      expect(button('captions')).toHaveAttribute('data-showing')
      expect(root()).toHaveAttribute('data-captions')
      expect(values(onTextTrackChange)).toEqual(['en'])
      expect(reasons(onTextTrackChange)).toEqual(['trigger-press'])

      await press(button('captions'))

      expect(modes()).toEqual({ en: 'disabled', es: 'disabled', desc: 'disabled' })
      expect(button('captions')).toHaveAccessibleName('Show captions')
      expect(root()).not.toHaveAttribute('data-captions')
      expect(values(onTextTrackChange)).toEqual(['en', null])
    })

    it('shows the last shown track on the next press', async () => {
      await renderLoaded(<Basic rootProps={{ defaultTextTrack: 'es' }} />)
      expect(modes().es).toBe('showing')

      await press(button('captions'))
      expect(modes().es).toBe('disabled')
      await press(button('captions'))

      expect(modes()).toEqual({ en: 'disabled', es: 'showing', desc: 'disabled' })
    })

    it('shows the first subtitles track when there is no captions track', async () => {
      await renderLoaded(<Basic tracks={[DESCRIPTIONS, SUBTITLES]} />)

      await press(button('captions'))

      expect(modes().es).toBe('showing')
    })

    it('shows the textTrack prop and disables the other caption and subtitle tracks', async () => {
      await render(<Controlled initial={{ textTrack: 'en' }} />)
      ;(media().textTracks as any).getTrackById('desc').mode = 'hidden'
      await settle()
      expect(modes()).toEqual({ en: 'showing', es: 'disabled', desc: 'hidden' })

      await press(screen.getByTestId('set-track'))

      expect(modes()).toEqual({ en: 'disabled', es: 'showing', desc: 'hidden' })
    })

    it('reports the caption and subtitle tracks on mount and on addtrack', async () => {
      const onTextTracksChange = vi.fn()
      const { setProps } = await render(
        <Basic rootProps={{ onTextTracksChange }} tracks={[CAPTIONS, DESCRIPTIONS]} />,
      )
      expect(values(onTextTracksChange).at(-1)).toEqual([
        { id: 'en', kind: 'captions', label: 'English', language: 'en' },
      ])

      await setProps({ tracks: [CAPTIONS, DESCRIPTIONS, SUBTITLES] })
      await settle()

      expect(values(onTextTracksChange).at(-1)).toEqual([
        { id: 'en', kind: 'captions', label: 'English', language: 'en' },
        { id: 'es', kind: 'subtitles', label: 'Español', language: 'es' },
      ])
    })

    it('keys a track without an id by its position', async () => {
      const onTextTracksChange = vi.fn()
      const onTextTrackChange = vi.fn()
      await renderLoaded(
        <Basic
          rootProps={{ onTextTracksChange, onTextTrackChange }}
          tracks={[DESCRIPTIONS, { kind: 'captions', label: 'Français', srclang: 'fr' }]}
        />,
      )

      await press(button('captions'))

      expect(values(onTextTracksChange).at(-1)).toEqual([
        { id: 'track-1', kind: 'captions', label: 'Français', language: 'fr' },
      ])
      expect(values(onTextTrackChange)).toEqual(['track-1'])
    })

    it('reads the browser automatic selection on mount', async () => {
      await renderLoaded(<Basic tracks={[{ ...CAPTIONS, default: true }, SUBTITLES]} />)

      expect(root()).toHaveAttribute('data-captions')
      expect(button('captions')).toHaveAccessibleName('Hide captions')
    })

    it('applies a null defaultTextTrack over the automatic selection', async () => {
      await renderLoaded(
        <Basic rootProps={{ defaultTextTrack: null }} tracks={[{ ...CAPTIONS, default: true }]} />,
      )

      expect(modes().en).toBe('disabled')
      expect(root()).not.toHaveAttribute('data-captions')
    })

    it('applies a defaultTextTrack once its track exists', async () => {
      const { setProps } = await render(
        <Basic rootProps={{ defaultTextTrack: 'es' }} tracks={[CAPTIONS]} />,
      )

      await setProps({ tracks: [CAPTIONS, SUBTITLES] })
      await settle()

      expect(modes()).toEqual({ en: 'disabled', es: 'showing' })
    })

    it('reports a track change the Root did not cause with media', async () => {
      const onTextTrackChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onTextTrackChange }} />)

      await fake().nativeShowTrack('es')

      expect(values(onTextTrackChange)).toEqual(['es'])
      expect(reasons(onTextTrackChange)).toEqual(['media'])
      expect(button('captions')).toHaveAccessibleName('Hide captions')
    })

    it('cancel() in onTextTrackChange skips the mode write', async () => {
      const onTextTrackChange = vi.fn((_value: unknown, details: any) => details.cancel())
      await renderLoaded(<Basic rootProps={{ onTextTrackChange }} />)

      await press(button('captions'))

      expect(modes().en).toBe('disabled')
      expect(button('captions')).toHaveAccessibleName('Show captions')
    })

    it('is unavailable without a captions or subtitles track', async () => {
      await renderLoaded(<NoTracks />)

      await press(button('captions'))

      expect(button('captions')).toHaveAttribute('data-unavailable')
      expect(button('captions')).toHaveAttribute('aria-disabled', 'true')
      expect(modes().desc).toBe('disabled')
    })
  })

  describe('keyboard', () => {
    it.each([
      { key: ' ', check: () => expect(root()).toHaveAttribute('data-playing') },
      { key: 'k', check: () => expect(root()).toHaveAttribute('data-playing') },
      { key: 'K', check: () => expect(root()).toHaveAttribute('data-playing') },
      { key: 'm', check: () => expect(media().muted).toBe(true) },
      { key: 'M', check: () => expect(media().muted).toBe(true) },
      { key: 'f', check: () => expect(root()).toHaveAttribute('data-fullscreen') },
      { key: 'c', check: () => expect(root()).toHaveAttribute('data-captions') },
      { key: 'ArrowRight', check: () => expect(media().currentTime).toBe(95) },
      { key: 'ArrowLeft', check: () => expect(media().currentTime).toBe(85) },
      { key: 'ArrowUp', check: () => expect(media().volume).toBeCloseTo(0.55, 10) },
      { key: 'ArrowDown', check: () => expect(media().volume).toBeCloseTo(0.45, 10) },
      { key: 'Home', check: () => expect(media().currentTime).toBe(0) },
      { key: 'End', check: () => expect(media().currentTime).toBe(300) },
      { key: '0', check: () => expect(media().currentTime).toBe(0) },
      { key: '5', check: () => expect(media().currentTime).toBe(150) },
      { key: '9', check: () => expect(media().currentTime).toBe(270) },
    ])('acts on "$key" on the Root and prevents it', async ({ key, check }) => {
      await renderLoaded(<Basic rootProps={{ defaultVolume: 0.5 }} />)
      await fake().nativeSeek(90)
      await focusRoot()

      const notPrevented = await pressKey(root(), key)

      expect(notPrevented).toBe(false)
      check()
    })

    it('uses the keyboard reason and calls play() within the keydown', async () => {
      const onPlayingChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPlayingChange }} />)
      await focusRoot()

      await pressKey(root(), 'k')

      expect(fake().callsOf('play')).toEqual([expect.objectContaining({ during: 'keydown' })])
      expect(reasons(onPlayingChange)).toEqual(['keyboard'])
    })

    it('acts on a key with focus on a control', async () => {
      await renderLoaded(<Basic />)
      await focus(button('mute'))

      const notPrevented = await pressKey(button('mute'), 'k')

      expect(notPrevented).toBe(false)
      expect(root()).toHaveAttribute('data-playing')
    })

    it('takes seekStep and volumeStep', async () => {
      await renderLoaded(
        <Basic rootProps={{ seekStep: 15, volumeStep: 0.2, defaultVolume: 0.5 }} />,
      )
      await focusRoot()

      await pressKey(root(), 'ArrowRight')
      await pressKey(root(), 'ArrowUp')

      expect(media().currentTime).toBe(15)
      expect(media().volume).toBeCloseTo(0.7, 10)
    })

    it('presses only the button for Space on a button', async () => {
      const { user } = await renderLoaded(<Basic />)
      await focus(button('mute'))

      await user.keyboard(' ')
      await settle()

      expect(media().muted).toBe(true)
      expect(fake().callsOf('play')).toEqual([])
    })

    it('presses only the PlayButton for Space on it', async () => {
      const { user } = await renderLoaded(<Basic />)
      await focus(button('play'))

      await user.keyboard(' ')
      await settle()

      expect(fake().callsOf('play')).toHaveLength(1)
      expect(fake().callsOf('pause')).toEqual([])
      expect(root()).toHaveAttribute('data-playing')
    })

    it.each([{ modifier: 'ctrlKey' }, { modifier: 'metaKey' }, { modifier: 'altKey' }])(
      'handles nothing with $modifier',
      async ({ modifier }) => {
        await renderLoaded(<Basic />)
        await focusRoot()

        const notPrevented = await pressKey(root(), 'm', { [modifier]: true })

        expect(notPrevented).toBe(true)
        expect(media().muted).toBe(false)
      },
    )

    it('handles nothing while composing', async () => {
      await renderLoaded(<Basic />)
      await focusRoot()

      expect(composingKey(root(), 'm')).toBe(true)
      const notPrevented = await pressKey(root(), 'm', { isComposing: true })

      expect(notPrevented).toBe(true)
      expect(media().muted).toBe(false)
    })

    it('handles nothing when the key was already prevented', async () => {
      await renderLoaded(<Basic extra={<span data-testid="stopper" tabIndex={0} />} />)
      const stopper = screen.getByTestId('stopper')
      stopper.addEventListener('keydown', preventDefault)
      onTestFinished(() => stopper.removeEventListener('keydown', preventDefault))
      await focus(stopper)

      const notPrevented = await pressKey(stopper, 'm')

      expect(notPrevented).toBe(false)
      expect(media().muted).toBe(false)
    })

    it.each([
      { name: 'a text field', extra: <input data-testid="target" aria-label="Note" /> },
      { name: 'a textarea', extra: <textarea data-testid="target" aria-label="Note" /> },
      {
        name: 'a select',
        extra: (
          <select data-testid="target" aria-label="Quality">
            <option>Auto</option>
          </select>
        ),
      },
      {
        name: 'a contenteditable',
        extra: <div data-testid="target" contentEditable aria-label="Note" />,
      },
      {
        name: 'a listbox',
        extra: <div data-testid="target" role="listbox" tabIndex={0} aria-label="Chapters" />,
      },
      {
        name: 'a menu item',
        extra: <div data-testid="target" role="menuitemradio" tabIndex={0} aria-checked="false" />,
      },
    ])('handles nothing in $name', async ({ extra }) => {
      await renderLoaded(<Basic extra={extra} />)
      const target = screen.getByTestId('target')
      await focus(target)

      const notPrevented = await pressKey(target, 'm')

      expect(notPrevented).toBe(true)
      expect(media().muted).toBe(false)
    })

    it.each([' ', 'k'])('does not handle %j while the media has an error', async (key) => {
      await renderLoaded(<Basic />)
      await fake().fail(MEDIA_ERR.network)
      await focusRoot()

      const notPrevented = await pressKey(root(), key)

      expect(notPrevented).toBe(true)
      expect(fake().callsOf('play')).toEqual([])
    })

    it('handles nothing on a slider input', async () => {
      await renderLoaded(<Basic />)
      await focus(seekInput())

      const notPrevented = await pressKey(seekInput(), 'm')

      expect(notPrevented).toBe(true)
      expect(media().muted).toBe(false)
    })

    it("leaves a slider's keys to the slider", async () => {
      await renderLoaded(<Basic />)
      await fake().nativeSeek(90)
      await focus(seekInput())

      await pressKey(seekInput(), 'ArrowRight')

      expect(media().currentTime).toBe(91)
    })

    it('leaves the media element with controls alone', async () => {
      await expect(async () => {
        await renderLoaded(<Basic mediaProps={{ controls: true, tabIndex: 0 }} />)
      }).toErrorDev(/controls/)
      await focus(media())

      const notPrevented = await pressKey(media(), 'k')

      expect(notPrevented).toBe(true)
      expect(fake().callsOf('play')).toEqual([])
    })

    it('handles nothing in an open menu inside the player', async () => {
      const { user } = await renderLoaded(<WithMenu />)
      await fake().nativeSeek(90)

      await user.click(screen.getByTestId('rate-trigger'))
      const item = await screen.findByTestId('rate-1.5')
      await focus(item)
      await pressKey(item, 'ArrowRight')
      await pressKey(item, 'm')

      expect(media().currentTime).toBe(90)
      expect(media().muted).toBe(false)
    })

    it('handles nothing with keyboardShortcuts false', async () => {
      await renderLoaded(<Basic rootProps={{ keyboardShortcuts: false }} />)
      await focusRoot()

      const notPrevented = await pressKey(root(), 'm')

      expect(notPrevented).toBe(true)
      expect(media().muted).toBe(false)
    })

    it.each([
      { key: 'c', element: <NoTracks />, loaded: true },
      { key: 'ArrowRight', element: <Basic />, loaded: false },
      { key: '5', element: <Basic />, loaded: false },
      { key: 'Home', element: <Basic />, loaded: false },
    ])(
      'neither handles nor prevents "$key" while its action is unavailable',
      async ({ key, element, loaded }) => {
        await (loaded ? renderLoaded(element) : render(element))
        await focusRoot()

        const notPrevented = await pressKey(root(), key)

        expect(notPrevented).toBe(true)
        expect(media().currentTime).toBe(0)
      },
    )

    it('neither handles nor prevents "f" where fullscreen is unavailable', async () => {
      environment().set({ requestFullscreen: false })
      await renderLoaded(<Audio />)
      await focusRoot()

      const notPrevented = await pressKey(root(), 'f')

      expect(notPrevented).toBe(true)
    })

    it('sets dir from DirectionProvider and keeps ArrowLeft and ArrowRight physical in RTL', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <Basic />
        </DirectionProvider>,
      )
      await fake().load()
      await fake().nativeSeek(90)
      await focusRoot()

      await pressKey(root(), 'ArrowLeft')

      expect(root()).toHaveAttribute('dir', 'rtl')
      expect(media().currentTime).toBe(85)
    })

    it('reaches only the player with focus', async () => {
      await render(<TwoPlayers />)
      await fake().load()
      await fake('-2').load()
      await focus(root('-2'))

      await pressKey(root('-2'), 'm')

      expect(media('-2').muted).toBe(true)
      expect(media().muted).toBe(false)
    })

    it('lets the app replace a key with onKeyDown and preventBaseUIHandler', async () => {
      const onKeyDown = vi.fn((event: any) => {
        if (event.key === 'm') {
          event.preventBaseUIHandler()
        }
      })
      await renderLoaded(<Basic rootProps={{ onKeyDown }} />)
      await focusRoot()

      await pressKey(root(), 'm')
      await pressKey(root(), 'k')

      expect(onKeyDown).toHaveBeenCalled()
      expect(media().muted).toBe(false)
      expect(root()).toHaveAttribute('data-playing')
    })

    it('sets no aria-keyshortcuts', async () => {
      await renderLoaded(<Basic />)

      expect(root().querySelector('[aria-keyshortcuts]')).toBe(null)
      expect(root()).not.toHaveAttribute('aria-keyshortcuts')
    })
  })

  describe('focus', () => {
    it('focuses the Root on a press of the video, so the keys then work', async () => {
      await renderLoaded(
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Basic />
        </div>,
      )
      await focus(screen.getByTestId('outside'))

      await act(async () => {
        await fireEvent.pointerDown(media(), { pointerId: 1, buttons: 1 })
      })

      expect(root()).toHaveFocus()
      await pressKey(root(), 'm')
      expect(media().muted).toBe(true)
    })

    it('focuses the Root on a press of the Controls background', async () => {
      await renderLoaded(<Basic />)

      await act(async () => {
        await fireEvent.pointerDown(controls(), { pointerId: 1, buttons: 1 })
      })

      expect(root()).toHaveFocus()
    })

    it('leaves focus inside the Root where it is', async () => {
      await renderLoaded(<Basic />)
      await focus(button('mute'))

      await act(async () => {
        await fireEvent.pointerDown(media(), { pointerId: 1, buttons: 1 })
      })

      expect(button('mute')).toHaveFocus()
    })

    it('keeps a pressed control for its own focus', async () => {
      await renderLoaded(
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Basic />
        </div>,
      )
      await focus(screen.getByTestId('outside'))

      await act(async () => {
        await fireEvent.pointerDown(button('mute'), { pointerId: 1, buttons: 1 })
      })

      expect(root()).not.toHaveFocus()
    })

    it('keeps focus on a control the media changes disable', async () => {
      await renderLoaded(<Basic />)
      await focus(button('play'))

      await fake().fail(MEDIA_ERR.network)

      expect(button('play')).toHaveAttribute('aria-disabled', 'true')
      expect(button('play')).toHaveFocus()
    })
  })

  describe('status region', () => {
    it('announces what a shortcut did', async () => {
      await renderLoaded(<Basic />)
      const messages = watchRegion(region())
      await focus(root())

      await pressKey(root(), 'm')
      await pressKey(root(), 'm')
      await pressKey(root(), 'k')
      await pressKey(root(), 'k')
      await pressKey(root(), 'c')
      await pressKey(root(), 'c')
      await pressKey(root(), 'f')
      await pressKey(root(), 'f')

      expect(messages()).toEqual([
        'Muted',
        'Unmuted',
        'Playing',
        'Paused',
        'Captions on',
        'Captions off',
        'Fullscreen',
        'Exit fullscreen',
      ])
    })

    it('announces nothing for a button press or a slider key', async () => {
      await renderLoaded(<Basic />)
      const messages = watchRegion(region())

      await press(button('mute'))
      await press(button('play'))
      await press(button('captions'))
      await focus(seekInput())
      await pressKey(seekInput(), 'ArrowRight')
      await focus(volumeInput())
      await pressKey(volumeInput(), 'ArrowLeft')

      expect(messages()).toEqual([])
    })

    it('announces the same message again as a new one', async () => {
      await renderLoaded(<Basic />)
      await focus(root())
      const messages = watchRegion(region())

      await pressKey(root(), 'k')
      await pressKey(root(), 'k')
      await pressKey(root(), 'k')

      expect(messages().filter((message) => message === 'Playing')).toHaveLength(2)
    })

    describe('held seek and volume keys', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      })

      afterEach(() => {
        vi.useRealTimers()
      })

      it('says the position once, 300 ms after the last seek key', async () => {
        await renderLoaded(<Basic />)
        await fake().nativeSeek(90)
        await focus(root())
        const messages = watchRegion(region())

        await pressKey(root(), 'ArrowRight')
        await pressKey(root(), 'ArrowRight')
        await tick(200)
        await pressKey(root(), 'ArrowRight')
        await tick(299)
        expect(messages()).toEqual([])

        await tick(1)

        expect(messages()).toEqual([longTime(105)])
      })

      it('says the volume once, 300 ms after the last volume key', async () => {
        await renderLoaded(<Basic rootProps={{ defaultVolume: 0.5 }} />)
        await focus(root())
        const messages = watchRegion(region())

        await pressKey(root(), 'ArrowUp')
        await pressKey(root(), 'ArrowUp')
        await tick(299)
        expect(messages()).toEqual([])

        await tick(1)

        expect(messages()).toEqual([`Volume ${percent(0.6)}`])
      })

      it('says the position a digit key seeks to', async () => {
        await renderLoaded(<Basic />)
        await focus(root())
        const messages = watchRegion(region())

        await pressKey(root(), '5')
        await tick(300)

        expect(messages()).toEqual([longTime(150)])
      })
    })
  })

  describe('fullscreen', () => {
    it('requests fullscreen on the Root within the click', async () => {
      const onFullscreenChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onFullscreenChange }} />)

      await press(button('fullscreen'))

      expect(environment().callsOf('requestFullscreen')).toEqual([
        expect.objectContaining({ target: root(), during: 'click' }),
      ])
      expect(root()).toHaveAttribute('data-fullscreen')
      expect(button('fullscreen')).toHaveAttribute('data-fullscreen')
      expect(button('fullscreen')).toHaveAccessibleName('Exit fullscreen')
      expect(values(onFullscreenChange)).toEqual([true])
      expect(reasons(onFullscreenChange)).toEqual(['trigger-press'])
    })

    it('exits through document.exitFullscreen', async () => {
      const onFullscreenChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onFullscreenChange }} />)
      await press(button('fullscreen'))

      await press(button('fullscreen'))

      expect(environment().callsOf('exitFullscreen', document)).toHaveLength(1)
      expect(root()).not.toHaveAttribute('data-fullscreen')
      expect(button('fullscreen')).toHaveAccessibleName('Enter fullscreen')
      expect(values(onFullscreenChange)).toEqual([true, false])
    })

    it('counts the media as fullscreen and exits it', async () => {
      const onFullscreenChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onFullscreenChange }} />)

      await environment().enterFullscreenNatively(media())
      expect(root()).toHaveAttribute('data-fullscreen')
      expect(reasons(onFullscreenChange)).toEqual(['media'])

      await press(button('fullscreen'))

      expect(environment().callsOf('exitFullscreen', document)).toHaveLength(1)
      expect(environment().callsOf('requestFullscreen')).toEqual([])
    })

    it('does not count another fullscreen element', async () => {
      await renderLoaded(
        <div>
          <div data-testid="other" />
          <Basic />
        </div>,
      )

      await environment().enterFullscreenNatively(screen.getByTestId('other'))
      expect(root()).not.toHaveAttribute('data-fullscreen')
      await press(button('fullscreen'))

      expect(environment().callsOf('requestFullscreen')).toEqual([
        expect.objectContaining({ target: root() }),
      ])
    })

    it('follows the browser leaving fullscreen', async () => {
      await renderLoaded(<Basic />)
      await press(button('fullscreen'))

      await environment().exitFullscreenNatively()

      expect(root()).not.toHaveAttribute('data-fullscreen')
    })

    it('leaves the state as it was when the request is denied', async () => {
      environment().set({ fullscreenAllowed: false })
      const onFullscreenChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onFullscreenChange }} />)

      await press(button('fullscreen'))

      expect(environment().callsOf('requestFullscreen')).toHaveLength(1)
      expect(root()).not.toHaveAttribute('data-fullscreen')
      expect(button('fullscreen')).toHaveAccessibleName('Enter fullscreen')
      expect(onFullscreenChange).not.toHaveBeenCalled()
    })

    it('calls webkitEnterFullscreen on the video without requestFullscreen', async () => {
      environment().set({ requestFullscreen: false, webkitEnterFullscreen: true })
      const onFullscreenChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onFullscreenChange }} />)

      await press(button('fullscreen'))

      expect(fake().callsOf('webkitEnterFullscreen')).toEqual([
        expect.objectContaining({ during: 'click' }),
      ])
      expect(root()).toHaveAttribute('data-fullscreen')

      await act(async () => {
        ;(media() as any).webkitExitFullscreen()
      })
      await settle()

      expect(root()).not.toHaveAttribute('data-fullscreen')
      expect(values(onFullscreenChange)).toEqual([true, false])
    })

    it('is unavailable without either API', async () => {
      environment().set({ requestFullscreen: false })
      await renderLoaded(<Basic />)

      expect(button('fullscreen')).toHaveAttribute('data-unavailable')
      expect(button('fullscreen')).toHaveAttribute('aria-disabled', 'true')
    })

    it('keeps focus where it is', async () => {
      await renderLoaded(<Basic />)
      await focus(button('fullscreen'))

      await press(button('fullscreen'))

      expect(button('fullscreen')).toHaveFocus()
    })
  })

  describe('picture-in-picture', () => {
    it('requests picture-in-picture on the video within the click', async () => {
      const onPictureInPictureChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPictureInPictureChange }} />)

      await press(button('pip'))

      expect(fake().callsOf('requestPictureInPicture')).toEqual([
        expect.objectContaining({ during: 'click' }),
      ])
      expect(root()).toHaveAttribute('data-picture-in-picture')
      expect(button('pip')).toHaveAttribute('data-picture-in-picture')
      expect(button('pip')).toHaveAccessibleName('Exit picture-in-picture')
      expect(values(onPictureInPictureChange)).toEqual([true])
      expect(reasons(onPictureInPictureChange)).toEqual(['trigger-press'])
    })

    it('exits through document.exitPictureInPicture', async () => {
      const onPictureInPictureChange = vi.fn()
      await renderLoaded(<Basic rootProps={{ onPictureInPictureChange }} />)
      await press(button('pip'))

      await press(button('pip'))

      expect(environment().callsOf('exitPictureInPicture', document)).toHaveLength(1)
      expect(root()).not.toHaveAttribute('data-picture-in-picture')
      expect(values(onPictureInPictureChange)).toEqual([true, false])
    })

    it.each([
      { name: 'an audio element', element: <Audio />, options: {} },
      {
        name: 'pictureInPictureEnabled false',
        element: <Basic />,
        options: { pictureInPictureEnabled: false },
      },
      {
        name: 'disablePictureInPicture',
        element: <Basic mediaProps={{ disablePictureInPicture: true }} />,
        options: {},
      },
    ])('is unavailable with $name', async ({ element, options }) => {
      environment().set(options)
      await renderLoaded(element)

      await press(button('pip'))

      expect(button('pip')).toHaveAttribute('data-unavailable')
      expect(button('pip')).toHaveAttribute('aria-disabled', 'true')
      expect(fake().callsOf('requestPictureInPicture')).toEqual([])
    })
  })

  describe('idle', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('sets data-idle on Root and Controls after 2000 ms playing without movement', async () => {
      await renderPlaying(<Basic />)

      await tick(1999)
      expect(root()).not.toHaveAttribute('data-idle')

      await tick(1)

      expect(root()).toHaveAttribute('data-idle')
      expect(controls()).toHaveAttribute('data-idle')
    })

    it('leaves idle on pointer movement and a key inside the Root', async () => {
      await renderPlaying(<Basic />)
      await tick(2000)
      expect(root()).toHaveAttribute('data-idle')

      await act(async () => {
        await fireEvent.pointerMove(media(), { pointerId: 1 })
      })
      expect(root()).not.toHaveAttribute('data-idle')

      await focus(root())
      await tick(2000)
      expect(root()).toHaveAttribute('data-idle')
      await act(async () => {
        await fireEvent.keyDown(root(), { key: 'Shift' })
      })
      expect(root()).not.toHaveAttribute('data-idle')
    })

    it('is never idle while paused', async () => {
      await renderLoaded(<Basic />)

      await tick(5000)

      expect(root()).not.toHaveAttribute('data-idle')
    })

    it('leaves idle when playback pauses', async () => {
      await renderPlaying(<Basic />)
      await tick(2000)
      expect(root()).toHaveAttribute('data-idle')

      await fake().nativePause()

      expect(root()).not.toHaveAttribute('data-idle')
    })

    it('is never idle while the pointer is over Controls', async () => {
      await renderPlaying(<Basic />)

      await act(async () => {
        await fireEvent.pointerEnter(controls(), { pointerId: 1 })
        await fireEvent.pointerOver(controls(), { pointerId: 1 })
      })
      await tick(5000)
      expect(root()).not.toHaveAttribute('data-idle')

      await act(async () => {
        await fireEvent.pointerLeave(controls(), { pointerId: 1 })
        await fireEvent.pointerOut(controls(), { pointerId: 1 })
      })
      await tick(2000)

      expect(root()).toHaveAttribute('data-idle')
    })

    it('takes idleTimeout, and 0 is never idle', async () => {
      const { setProps } = await renderPlaying(<Basic rootProps={{ idleTimeout: 500 }} />)
      await tick(500)
      expect(root()).toHaveAttribute('data-idle')

      await setProps({ rootProps: { idleTimeout: 0 } })
      await act(async () => {
        await fireEvent.pointerMove(media(), { pointerId: 1 })
      })
      await tick(10000)

      expect(root()).not.toHaveAttribute('data-idle')
    })

    it('is never idle while disabled', async () => {
      await render(<Basic rootProps={{ disabled: true }} />)
      await fake().load()
      await fake().nativePlay()

      await tick(5000)

      expect(root()).not.toHaveAttribute('data-idle')
    })

    it.skipIf(isJSDOM)('is never idle while a control has :focus-visible', async () => {
      await renderPlaying(<Basic />)
      await act(async () => {
        await fireEvent.keyDown(document.body, { key: 'Tab' })
        button('mute').focus()
      })
      expect(button('mute').matches(':focus-visible')).toBe(true)

      await tick(5000)

      expect(root()).not.toHaveAttribute('data-idle')
    })
  })

  describe('idle with a popup', () => {
    it('is never idle while a menu opened from inside is open', async () => {
      const { user } = await renderPlaying(<WithMenu rootProps={{ idleTimeout: 100 }} />)

      await user.click(screen.getByTestId('rate-trigger'))
      await screen.findByTestId('rate-popup')
      await act(async () => {
        await fireEvent.pointerLeave(controls(), { pointerId: 1 })
        await fireEvent.pointerOut(controls(), { pointerId: 1 })
      })
      await act(async () => {
        ;(document.activeElement as HTMLElement | null)?.blur()
      })
      await wait(300)

      expect(screen.getByTestId('rate-popup')).toBeInTheDocument()
      expect(root()).not.toHaveAttribute('data-idle')

      await user.keyboard('{Escape}')
      await act(async () => {
        await fireEvent.pointerLeave(controls(), { pointerId: 1 })
        await fireEvent.pointerOut(controls(), { pointerId: 1 })
      })
      await act(async () => {
        ;(document.activeElement as HTMLElement | null)?.blur()
      })
      await wait(300)

      expect(root()).toHaveAttribute('data-idle')
    })
  })

  describe('rate menu', () => {
    it('renders the menu inside the Root and sets the rate from it', async () => {
      const { user } = await renderLoaded(<WithMenu />)

      await user.click(screen.getByTestId('rate-trigger'))
      const popup = await screen.findByTestId('rate-popup')
      expect(root().contains(popup)).toBe(true)
      await user.click(screen.getByTestId('rate-1.5'))
      await settle()

      expect(media().playbackRate).toBe(1.5)
      expect(media().defaultPlaybackRate).toBe(1.5)
    })
  })

  describe('time', () => {
    it.each([
      { at: 0, current: 0, remaining: 300 },
      { at: 0.5, current: 0, remaining: 300 },
      { at: 59.5, current: 59, remaining: 241 },
      { at: 90, current: 90, remaining: 210 },
    ])(
      'shows current $current and remaining $remaining at $at s of 300',
      async ({ at, current, remaining }) => {
        await renderLoaded(<Basic />)
        await fake().nativeSeek(at)

        expect(drawn('current')).toBe(digitalTime(current))
        expect(spoken('current')).toBe(`${longTime(current)} elapsed`)
        expect(drawn('duration')).toBe(digitalTime(300))
        expect(spoken('duration')).toBe(`${longTime(300)} total`)
        expect(drawn('remaining')).toBe(`${minusSign()}${digitalTime(remaining)}`)
        expect(spoken('remaining')).toBe(`${longTime(remaining)} remaining`)
      },
    )

    it('writes the HTML duration string in datetime', async () => {
      await renderLoaded(<Basic />)
      await fake().nativeSeek(90)

      expect(time('current')).toHaveAttribute('datetime', 'PT1M30S')
      expect(time('duration')).toHaveAttribute('datetime', 'PT5M')
      expect(time('remaining')).toHaveAttribute('datetime', 'PT3M30S')
      expect(time('duration')).toHaveAttribute('data-type', 'duration')
      expect(time('remaining')).toHaveAttribute('data-type', 'remaining')
    })

    it('shows hours for the whole video once the duration reaches an hour', async () => {
      await renderLoaded(<Basic />, { duration: 3600 })
      await fake().nativeSeek(65)

      expect(drawn('current')).toBe(digitalTime(65, { hours: true }))
      expect(drawn('duration')).toBe(digitalTime(3600, { hours: true }))
      expect(spoken('duration')).toBe(`${longTime(3600)} total`)
    })

    it('never wraps hours at 24', async () => {
      await renderLoaded(<Basic />, { duration: 90061 })

      expect(drawn('duration')).toBe(digitalTime(90061, { hours: true }))
      expect(spoken('duration')).toBe(`${longTime(90061)} total`)
    })

    it('uses the separator of the locale prop', async () => {
      await renderLoaded(<Basic rootProps={{ locale: 'fi' }} />)
      await fake().nativeSeek(90)

      expect(timeSeparator('fi')).not.toBe(timeSeparator('en-US'))
      expect(drawn('current')).toBe(digitalTime(90, { locale: 'fi' }))
      expect(spoken('current')).toBe(`${longTime(90, 'fi')} elapsed`)
    })

    it('draws and says an unknown duration', async () => {
      await render(<Basic />)

      expect(time('duration')).toHaveAttribute('data-unknown')
      expect(drawn('duration')).toBe('--:--')
      expect(spoken('duration')).toBe('Unknown duration')
      expect(time('remaining')).toHaveAttribute('data-unknown')
      expect(drawn('current')).toBe(digitalTime(0))
      expect(time('current')).not.toHaveAttribute('data-unknown')

      await fake().load()

      expect(time('duration')).not.toHaveAttribute('data-unknown')
    })
  })

  describe('disabled', () => {
    it('disables every control, focusable and aria-disabled, and the shortcuts', async () => {
      await renderLoaded(<Basic rootProps={{ disabled: true }} />)

      for (const name of BUTTONS) {
        expect(button(name)).toHaveAttribute('aria-disabled', 'true')
        expect(button(name)).toHaveAttribute('data-disabled')
      }
      expect(seekInput()).toBeDisabled()
      expect(volumeInput()).toBeDisabled()
      expect(root()).toHaveAttribute('data-disabled')
      await press(button('play'))
      await focus(root())
      const notPrevented = await pressKey(root(), 'm')

      expect(notPrevented).toBe(true)
      expect(fake().callsOf('play')).toEqual([])
      expect(media().muted).toBe(false)
    })

    it('follows the element playing through its own means', async () => {
      await renderLoaded(<Basic rootProps={{ disabled: true }} />)

      await fake().nativePlay()

      expect(root()).toHaveAttribute('data-playing')
    })
  })

  describe('data attributes and state', () => {
    it('sets the Root attributes of a fresh, paused player', async () => {
      await renderLoaded(<Basic />)

      expect(rootAttributes()).toEqual(['data-paused'])
    })

    it('sets the Root attributes of a playing, muted player with captions', async () => {
      await renderPlaying(<Basic />)
      await press(button('mute'))
      await press(button('captions'))

      expect(rootAttributes()).toEqual(['data-playing', 'data-muted', 'data-captions'])
    })

    it('passes the state to className', async () => {
      const className = vi.fn((state: any) => (state.playing ? 'is-playing' : 'is-paused'))
      await renderLoaded(<Basic rootProps={{ className }} />)
      expect(root()).toHaveClass('is-paused')

      await press(button('play'))

      expect(root()).toHaveClass('is-playing')
      expect(className.mock.calls.at(-1)?.[0]).toEqual(
        expect.objectContaining({
          playing: true,
          paused: false,
          ended: false,
          duration: 300,
          currentTime: 0,
          muted: false,
          volume: 1,
          playbackRate: 1,
          textTrack: null,
          fullscreen: false,
          pictureInPicture: false,
          idle: false,
          live: false,
          disabled: false,
          error: null,
        }),
      )
    })

    it('sets the button state attributes and passes the button state', async () => {
      const className = vi.fn((state: any) => (state.muted ? 'muted' : 'audible'))
      await renderLoaded(<Basic muteProps={{ className }} />)

      await press(button('mute'))

      expect(button('mute')).toHaveClass('muted')
      expect(className.mock.calls.at(-1)?.[0]).toEqual(
        expect.objectContaining({ muted: true, disabled: false, unavailable: false }),
      )
    })

    it('sets the buffered end as width and --media-buffered', async () => {
      await renderLoaded(<Basic />, {
        buffered: [
          [0, 30],
          [60, 120],
        ],
      })
      await fake().nativeSeek(90)

      expect(seekBuffered().style.width).toBe('40%')
      expect(seekBuffered().style.getPropertyValue('--media-buffered').trim()).toBe('40%')

      await fake().nativeSeek(45)

      expect(seekBuffered().style.width).toBe('10%')
    })

    it('sets the buffered end as height when vertical', async () => {
      await renderLoaded(<Basic seekProps={{ orientation: 'vertical' }} />, {
        buffered: [[0, 150]],
      })

      expect(seekBuffered().style.height).toBe('50%')
    })

    it('sets 0 % buffered before metadata', async () => {
      await render(<Basic />)

      expect(seekBuffered().style.width).toBe('0%')
    })

    it('follows progress', async () => {
      await renderLoaded(<Basic />)

      await fake().progress([[0, 75]])

      expect(seekBuffered().style.width).toBe('25%')
    })
  })

  describe('dev checks', () => {
    it('logs one error for the controls attribute on the media', async () => {
      await expect(async () => {
        await render(<Basic mediaProps={{ controls: true }} />)
      }).toErrorDev(
        "Base UI: MediaPlayer.Media has the `controls` attribute. The browser's controls and " +
          "MediaPlayer's parts both show and both handle the keys. Remove `controls` from the media element.",
      )
    })

    it('logs one error without a Media', async () => {
      await expect(async () => {
        await render(<Basic noMedia />)
      }).toErrorDev(
        'Base UI: MediaPlayer.Root has no MediaPlayer.Media. The controls have no media element ' +
          'to act on and stay disabled. Render one MediaPlayer.Media inside MediaPlayer.Root.',
      )
      expect(button('play')).toHaveAttribute('aria-disabled', 'true')
    })

    it('logs one error with two Media', async () => {
      await expect(async () => {
        await render(<Basic secondMedia />)
      }).toErrorDev(
        'Base UI: MediaPlayer.Root has more than one MediaPlayer.Media. Only the first is ' +
          'controlled, so the others play without the controls. Render one MediaPlayer.Media per ' +
          'MediaPlayer.Root.',
      )
    })

    it('logs the check once per Root, not on a later render', async () => {
      let rendered: any
      await expect(async () => {
        rendered = await render(<Basic noMedia />)
      }).toErrorDev(/no MediaPlayer\.Media/)

      await expect(async () => {
        await rendered.setProps({ rootProps: { 'aria-label': 'Again' } })
        await settle()
      }).not.toErrorDev()
    })
  })

  describe('server rendering', () => {
    it('renders the Media as written with its data-slot, the Root paused and the duration unknown', async () => {
      const { container } = await renderToString(<Server />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(renderedAttributeNames(server('media')).toSorted()).toEqual(
        ['data-slot', 'data-testid', 'poster', 'preload', 'src'].toSorted(),
      )
      expect(server('media')).toHaveAttribute('data-slot', 'media-player-media')
      expect(server('root')).toHaveAttribute('data-paused')
      expect(server('root')).toHaveAttribute('role', 'group')
      expect(server('seek-thumb').querySelector('input')).toBeDisabled()
      expect(server('time-duration')).toHaveAttribute('data-unknown')
      expect(server('play')).toHaveAttribute('aria-label', 'Play')
      expect(server('mute')).toHaveAttribute('aria-label', 'Mute')
      for (const name of BUTTONS) {
        expect(server(name)).not.toHaveAttribute('data-unavailable')
      }
    })

    it('says "Unmute" on the server with defaultMuted', async () => {
      const { container } = await renderToString(<Server rootProps={{ defaultMuted: true }} />)

      expect(container.querySelector('[data-testid="mute"]')).toHaveAttribute(
        'aria-label',
        'Unmute',
      )
    })

    it('hydrates without a warning or an error', async () => {
      const { container, hydrate } = await renderToString(<Server />)
      await startSourceSelection(container)

      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
    })

    it('reads the element after hydration', async () => {
      environment().set({ pictureInPictureEnabled: false })
      const { container, hydrate } = await renderToString(<Server />)
      await startSourceSelection(container)

      await hydrate()
      await settle()

      expect(button('pip')).toHaveAttribute('data-unavailable')
      expect(root()).toHaveAttribute('data-loading')
    })
  })

  describe('parts', () => {
    it('exports every part of row 1', () => {
      expect(Object.keys(MediaPlayer).toSorted()).toEqual(
        [
          'Root',
          'Media',
          'Controls',
          'PlayButton',
          'SeekButton',
          'Seek',
          'SeekControl',
          'SeekTrack',
          'SeekBuffered',
          'SeekIndicator',
          'SeekThumb',
          'Time',
          'MuteButton',
          'Volume',
          'VolumeControl',
          'VolumeTrack',
          'VolumeIndicator',
          'VolumeThumb',
          'CaptionsButton',
          'PictureInPictureButton',
          'FullscreenButton',
          'Error',
        ].toSorted(),
      )
    })

    it('renders the smallest player, Root and Media', async () => {
      await render(
        <MediaPlayer.Root data-testid="root">
          <MediaPlayer.Media data-testid="media" src="talk.mp4" />
        </MediaPlayer.Root>,
      )
      await fake().load()

      expect(root()).toHaveAttribute('data-paused')
      expect(region()).toHaveAttribute('role', 'status')
    })
  })
})
