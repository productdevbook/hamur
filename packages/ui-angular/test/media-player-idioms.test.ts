import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { MediaPlayer } from '../src/media-player'
import type { MediaPlayerActions } from '../src/media-player'
import { flush, render, screen, waitFor, withState } from './helpers'

const mediaOf = () => screen.getByTestId('media') as HTMLVideoElement

function define(media: HTMLMediaElement, values: Record<string, unknown>) {
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(media, key, { configurable: true, get: () => value })
  }
}

const CONTROLS = `
  <div hamurMediaPlayerControls data-testid="controls">
    <button hamurMediaPlayerPlayButton data-testid="play"></button>
    <button hamurMediaPlayerSeekButton [amount]="-10" data-testid="seek-back"></button>
    <button hamurMediaPlayerSeekButton data-testid="seek-forward"></button>
    <div hamurMediaPlayerSeek data-testid="seek">
      <div hamurMediaPlayerSeekControl data-testid="seek-control">
        <div hamurMediaPlayerSeekTrack data-testid="seek-track">
          <div hamurMediaPlayerSeekBuffered data-testid="buffered"></div>
          <div hamurMediaPlayerSeekIndicator data-testid="seek-indicator"></div>
          <div hamurMediaPlayerSeekThumb data-testid="seek-thumb"></div>
        </div>
      </div>
    </div>
    <time hamurMediaPlayerTime data-testid="time"></time>
    <time hamurMediaPlayerTime type="duration" data-testid="duration"></time>
    <button hamurMediaPlayerMuteButton data-testid="mute"></button>
    <div hamurMediaPlayerVolume data-testid="volume">
      <div hamurMediaPlayerVolumeControl data-testid="volume-control">
        <div hamurMediaPlayerVolumeTrack data-testid="volume-track">
          <div hamurMediaPlayerVolumeIndicator data-testid="volume-indicator"></div>
          <div hamurMediaPlayerVolumeThumb data-testid="volume-thumb"></div>
        </div>
      </div>
    </div>
    <button hamurMediaPlayerCaptionsButton data-testid="captions"></button>
    <button hamurMediaPlayerPictureInPictureButton data-testid="pip"></button>
    <button hamurMediaPlayerFullscreenButton data-testid="fullscreen"></button>
  </div>`

const MEDIA = `<video hamurMediaPlayerMedia src="talk.mp4" preload="none" data-testid="media"></video>`

describe('MediaPlayer idioms', () => {
  it('exposes the Root and a button through exportAs with their state', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<div hamurMediaPlayerRoot #mp="hamurMediaPlayerRoot" aria-label="Talk" disabled>
          ${MEDIA}
          <button
            hamurMediaPlayerPlayButton
            #play="hamurMediaPlayerPlayButton"
            data-testid="play"
          ></button>
          <button
            hamurMediaPlayerMuteButton
            #mute="hamurMediaPlayerMuteButton"
            data-testid="mute"
          ></button>
        </div>
        <output data-testid="out"
          >{{ mp.state().disabled }}|{{ mp.state().paused }}|{{ mp.state().muted }}|{{
            play.state().paused
          }}|{{ play.state().playing }}|{{ play.state().disabled }}|{{ mute.state().muted }}</output
        >`,
    })
    class Host {}
    await render(Host)
    await waitFor(() =>
      expect(screen.getByTestId('out').textContent).toBe('true|true|false|true|false|true|false'),
    )
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [MediaPlayer],
      template: `<div
        hamurMediaPlayerRoot
        aria-label="Talk"
        class="r1"
        [class.r2]="true"
        data-extra="root"
        [attr.data-bound]="color()"
        [style.color]="color()"
        data-testid="root"
      >
        <video
          hamurMediaPlayerMedia
          src="talk.mp4"
          preload="none"
          class="m1"
          data-extra="media"
          [style.color]="color()"
          data-testid="media"
        ></video>
        <div
          hamurMediaPlayerControls
          class="k1"
          data-extra="controls"
          [style.color]="color()"
          data-testid="controls"
        >
          <button
            hamurMediaPlayerPlayButton
            class="p1"
            data-extra="play"
            [style.color]="color()"
            data-testid="play"
          ></button>
          <button
            hamurMediaPlayerSeekButton
            class="p1"
            data-extra="seek-button"
            [style.color]="color()"
            data-testid="seek-button"
          ></button>
          <button
            hamurMediaPlayerMuteButton
            class="p1"
            data-extra="mute"
            [style.color]="color()"
            data-testid="mute"
          ></button>
          <button
            hamurMediaPlayerCaptionsButton
            class="p1"
            data-extra="captions"
            [style.color]="color()"
            data-testid="captions"
          ></button>
          <button
            hamurMediaPlayerPictureInPictureButton
            class="p1"
            data-extra="pip"
            [style.color]="color()"
            data-testid="pip"
          ></button>
          <button
            hamurMediaPlayerFullscreenButton
            class="p1"
            data-extra="fullscreen"
            [style.color]="color()"
            data-testid="fullscreen"
          ></button>
          <div
            hamurMediaPlayerSeek
            class="s1"
            data-extra="seek"
            [style.color]="color()"
            data-testid="seek"
          >
            <div
              hamurMediaPlayerSeekControl
              class="s1"
              data-extra="seek-control"
              [style.color]="color()"
              data-testid="seek-control"
            >
              <div
                hamurMediaPlayerSeekTrack
                class="s1"
                data-extra="seek-track"
                [style.color]="color()"
                data-testid="seek-track"
              >
                <div
                  hamurMediaPlayerSeekBuffered
                  class="s1"
                  data-extra="buffered"
                  [style.color]="color()"
                  data-testid="buffered"
                ></div>
                <div
                  hamurMediaPlayerSeekIndicator
                  class="s1"
                  data-extra="seek-indicator"
                  [style.color]="color()"
                  data-testid="seek-indicator"
                ></div>
                <div
                  hamurMediaPlayerSeekThumb
                  class="s1"
                  data-extra="seek-thumb"
                  [style.color]="color()"
                  data-testid="seek-thumb"
                ></div>
              </div>
            </div>
          </div>
          <time
            hamurMediaPlayerTime
            class="t1"
            data-extra="time"
            [style.color]="color()"
            data-testid="time"
          ></time>
          <div
            hamurMediaPlayerVolume
            class="v1"
            data-extra="volume"
            [style.color]="color()"
            data-testid="volume"
          >
            <div
              hamurMediaPlayerVolumeControl
              class="v1"
              data-extra="volume-control"
              [style.color]="color()"
              data-testid="volume-control"
            >
              <div
                hamurMediaPlayerVolumeTrack
                class="v1"
                data-extra="volume-track"
                [style.color]="color()"
                data-testid="volume-track"
              >
                <div
                  hamurMediaPlayerVolumeIndicator
                  class="v1"
                  data-extra="volume-indicator"
                  [style.color]="color()"
                  data-testid="volume-indicator"
                ></div>
                <div
                  hamurMediaPlayerVolumeThumb
                  class="v1"
                  data-extra="volume-thumb"
                  [style.color]="color()"
                  data-testid="volume-thumb"
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('r1', 'r2')
    expect(root).toHaveAttribute('data-extra', 'root')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('aria-label', 'Talk')
    expect(root).toHaveAttribute('role', 'group')
    expect(root.style.color).toBe('red')
    for (const [id, className] of [
      ['media', 'm1'],
      ['controls', 'k1'],
      ['play', 'p1'],
      ['seek-button', 'p1'],
      ['mute', 'p1'],
      ['captions', 'p1'],
      ['pip', 'p1'],
      ['fullscreen', 'p1'],
      ['seek', 's1'],
      ['seek-control', 's1'],
      ['seek-track', 's1'],
      ['buffered', 's1'],
      ['seek-indicator', 's1'],
      ['seek-thumb', 's1'],
      ['time', 't1'],
      ['volume', 'v1'],
      ['volume-control', 'v1'],
      ['volume-track', 'v1'],
      ['volume-indicator', 'v1'],
      ['volume-thumb', 'v1'],
    ] as const) {
      const element = screen.getByTestId(id)
      expect(element, id).toHaveClass(className)
      expect(element, id).toHaveAttribute('data-extra', id)
      expect(element.style.color, id).toBe('red')
    }

    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(root).toHaveClass('r1', 'r2')
    for (const id of ['play', 'seek', 'seek-thumb', 'time', 'volume-thumb', 'media']) {
      expect(screen.getByTestId(id).style.color, id).toBe('blue')
    }
  })

  it('takes the function forms of className and styleFn with the part state', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<div
        hamurMediaPlayerRoot
        aria-label="Talk"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        ${MEDIA}
        <button hamurMediaPlayerPlayButton [className]="playClass" data-testid="play"></button>
        <button hamurMediaPlayerMuteButton [className]="muteClass" data-testid="mute"></button>
        <time
          hamurMediaPlayerTime
          type="remaining"
          [className]="timeClass"
          [styleFn]="timeStyle"
          data-testid="time"
        ></time>
      </div>`,
    })
    class Host {
      rootClass = (state: { paused: boolean; muted: boolean }) =>
        `root-${state.paused ? 'paused' : 'playing'}-${state.muted ? 'muted' : 'loud'}`
      rootStyle = (state: { paused: boolean }) => ({ color: state.paused ? 'gray' : 'black' })
      playClass = withState((state: { paused: boolean; playing: boolean }) =>
        state.paused && !state.playing ? 'play-paused' : 'play-playing',
      )
      muteClass = withState((state: { muted: boolean }) => (state.muted ? 'mute-on' : 'mute-off'))
      timeClass = (state: { type: string; unknown: boolean }) =>
        `time-${state.type}-${state.unknown ? 'unknown' : 'known'}`
      timeStyle = (state: { unknown: boolean }) => ({ opacity: state.unknown ? '0.5' : '1' })
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('root-paused-loud')
    expect(screen.getByTestId('root').style.color).toBe('gray')
    expect(screen.getByTestId('play')).toHaveClass('play-paused')
    expect(screen.getByTestId('mute')).toHaveClass('mute-off')
    expect(screen.getByTestId('time')).toHaveClass('time-remaining-unknown')
    expect(screen.getByTestId('time').style.opacity).toBe('0.5')

    await user.click(screen.getByTestId('mute'))
    await waitFor(() => expect(screen.getByTestId('mute')).toHaveClass('mute-on'))
    expect(screen.getByTestId('root')).toHaveClass('root-paused-muted')
    expect(mediaOf().muted).toBe(true)
  })

  it('renders only its own spans in a Time and drops the template content', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<div hamurMediaPlayerRoot aria-label="Talk">
        ${MEDIA}
        <time hamurMediaPlayerTime data-testid="time">author <b>content</b></time>
      </div>`,
    })
    class Host {}
    await render(Host)
    const time = screen.getByTestId('time')
    expect(time.textContent).not.toContain('author')
    expect(time.querySelector('b')).toBe(null)
    expect(Array.from(time.children).map((child) => child.tagName)).toEqual(['SPAN', 'SPAN'])
    expect(time.childNodes).toHaveLength(2)
  })

  it('reads boolean and number inputs as attributes, and names the buttons', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<div
        hamurMediaPlayerRoot
        aria-label="Talk"
        defaultVolume="0.5"
        defaultMuted
        disabled
        seekStep="5"
        idleTimeout="0"
        defaultPlaybackRate="2"
        data-testid="root"
      >
        ${MEDIA}
        <button hamurMediaPlayerPlayButton data-testid="play"></button>
        <button hamurMediaPlayerMuteButton data-testid="mute">Silence</button>
        <button hamurMediaPlayerSeekButton [amount]="-10" data-testid="seek-back"></button>
        <button hamurMediaPlayerFullscreenButton aria-label="Big" data-testid="fullscreen"></button>
        <button
          hamurMediaPlayerCaptionsButton
          [focusableWhenDisabled]="false"
          data-testid="captions"
        ></button>
      </div>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(mediaOf().volume).toBe(0.5))
    expect(mediaOf().muted).toBe(true)
    expect(mediaOf().defaultPlaybackRate).toBe(2)
    expect(screen.getByTestId('play')).toHaveAttribute('aria-label')
    expect(screen.getByTestId('mute')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('seek-back').getAttribute('aria-label')).toMatch(/10/)
    expect(screen.getByTestId('fullscreen')).toHaveAttribute('aria-label', 'Big')
    expect(screen.getByTestId('root')).toHaveAttribute('data-muted')
    expect(screen.getByTestId('mute')).toHaveAttribute('data-muted')
    expect(screen.getByTestId('play')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('play')).not.toBeDisabled()
    expect(screen.getByTestId('captions')).toBeDisabled()
  })

  it('emits its outputs with their details, which can cancel, and acts on keyboard shortcuts', async () => {
    const onMutedChange = vi.fn()
    const onVolumeChange = vi.fn()
    const onPlaybackRateChange = vi.fn()
    const onDurationChange = vi.fn()
    const actionsRef: { current: MediaPlayerActions | null } = { current: null }
    @Component({
      imports: [MediaPlayer],
      template: `<div
        hamurMediaPlayerRoot
        aria-label="Talk"
        [actionsRef]="actionsRef"
        (mutedChange)="mutedChange($event)"
        (volumeChange)="onVolumeChange($event)"
        (playbackRateChange)="onPlaybackRateChange($event)"
        (durationChange)="onDurationChange($event)"
        data-testid="root"
      >
        ${MEDIA} ${CONTROLS}
      </div>`,
    })
    class Host {
      actionsRef = actionsRef
      cancel = true
      onVolumeChange = onVolumeChange
      onPlaybackRateChange = onPlaybackRateChange
      onDurationChange = onDurationChange
      mutedChange(event: { muted: boolean; details: { cancel(): void } }) {
        onMutedChange(event)
        if (this.cancel) event.details.cancel()
      }
    }
    const { user, component } = await render(Host)
    await waitFor(() => expect(actionsRef.current).not.toBe(null))
    expect(typeof actionsRef.current!.seek).toBe('function')

    await user.click(screen.getByTestId('mute'))
    expect(onMutedChange).toHaveBeenCalledTimes(1)
    expect(onMutedChange.mock.calls[0][0].muted).toBe(true)
    expect(onMutedChange.mock.calls[0][0].details.reason).toBe('trigger-press')
    expect(mediaOf().muted).toBe(false)

    component.cancel = false
    await user.click(screen.getByTestId('mute'))
    expect(mediaOf().muted).toBe(true)
    await waitFor(() => expect(screen.getByTestId('mute')).toHaveAttribute('data-muted'))

    mediaOf().volume = 0.25
    mediaOf().dispatchEvent(new Event('volumechange'))
    await flush()
    expect(onVolumeChange.mock.lastCall![0].volume).toBe(0.25)

    mediaOf().playbackRate = 1.5
    mediaOf().dispatchEvent(new Event('ratechange'))
    await flush()
    expect(onPlaybackRateChange.mock.lastCall![0].playbackRate).toBe(1.5)

    define(mediaOf(), { duration: 90 })
    mediaOf().dispatchEvent(new Event('durationchange'))
    await flush()
    expect(onDurationChange.mock.lastCall![0].duration).toBe(90)

    screen.getByTestId('root').focus()
    await user.keyboard('m')
    await waitFor(() => expect(mediaOf().muted).toBe(false))
  })

  it('reads the Seek and Volume from the media, names their thumbs, and ends with a status region', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<div hamurMediaPlayerRoot aria-label="Talk" data-testid="root">
        ${MEDIA} ${CONTROLS}
      </div>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('seek')).toHaveAttribute('data-disabled'))
    const seekInput = screen.getByTestId('seek-thumb').querySelector('input')!
    const volumeInput = screen.getByTestId('volume-thumb').querySelector('input')!
    expect(seekInput).toHaveAttribute('aria-label', 'Seek')
    expect(volumeInput).toHaveAttribute('aria-label', 'Volume')
    expect(volumeInput).toHaveAttribute('max', '1')
    expect(screen.getByTestId('time')).toHaveAttribute('data-type', 'current')
    expect(screen.getByTestId('duration')).toHaveAttribute('data-type', 'duration')
    expect(screen.getByTestId('duration')).toHaveAttribute('data-unknown')

    define(mediaOf(), {
      duration: 100,
      readyState: 4,
      seekable: { length: 1, start: () => 0, end: () => 100 },
    })
    mediaOf().dispatchEvent(new Event('loadedmetadata'))
    mediaOf().dispatchEvent(new Event('durationchange'))
    await waitFor(() => expect(seekInput).toHaveAttribute('max', '100'))
    expect(screen.getByTestId('seek')).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('duration')).not.toHaveAttribute('data-unknown')
    expect(screen.getByTestId('duration')).toHaveAttribute('datetime')

    const root = screen.getByTestId('root')
    const status = root.lastElementChild as HTMLElement
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(root.querySelectorAll('[role=status]').length).toBe(1)
  })

  it('shows its Error only while the media has one', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<div
        hamurMediaPlayerRoot
        aria-label="Talk"
        (error)="onError($event)"
        data-testid="root"
      >
        ${MEDIA}
        <div hamurMediaPlayerError class="e1" data-testid="error"></div>
      </div>`,
    })
    class Host {
      reports: unknown[] = []
      onError(event: unknown) {
        this.reports.push(event)
      }
    }
    const { component } = await render(Host)
    expect(screen.queryByTestId('error')).toBe(null)
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-error')

    define(mediaOf(), { error: { code: 4, message: 'bad' } })
    mediaOf().dispatchEvent(new Event('error'))
    await waitFor(() => expect(screen.getByTestId('error')).toBeInTheDocument())
    expect(screen.getByTestId('error')).toHaveAttribute('role', 'alert')
    expect(screen.getByTestId('error')).toHaveClass('e1')
    expect(screen.getByTestId('error').textContent!.trim().length).toBeGreaterThan(0)
    expect(screen.getByTestId('root')).toHaveAttribute('data-error')
    expect(component.reports.length).toBe(1)
  })

  it('throws outside the Root', async () => {
    @Component({
      imports: [MediaPlayer],
      template: `<button hamurMediaPlayerPlayButton></button>`,
    })
    class Bare {}
    await expect(render(Bare)).rejects.toThrow(
      /MediaPlayer\.PlayButton is rendered outside MediaPlayer\.Root/,
    )

    @Component({
      imports: [MediaPlayer],
      template: `<time hamurMediaPlayerTime></time>`,
    })
    class BareTime {}
    await expect(render(BareTime)).rejects.toThrow(
      /MediaPlayer\.Time is rendered outside MediaPlayer\.Root/,
    )
  })
})
