import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VoiceRecorder } from '@base-ui/react/voice-recorder'
import { createRenderer, isJSDOM } from '#test-utils'
import { shadowContainer } from '../neutral/shadow'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { afterReset } from '../neutral/formReset'
import {
  DESCRIPTION,
  ERROR,
  FakeAudioContext,
  FakeRecorder,
  InDialog,
  InForm,
  InPlayer,
  InPrompt,
  LABEL,
  Recorder,
  announced,
  audio,
  cancelButton,
  click,
  errorPart,
  fileInput,
  focus,
  heights,
  installMedia,
  key,
  pauseButton,
  pointer,
  recording,
  root,
  statusOf,
  time,
  trigger,
  wait,
  waveform,
} from './fixtures'

/**
 * The behavior tests of Voice Recorder, written once and run on every adapter. Parts are found by
 * `data-testid`, so a broken accessible name fails its own test only.
 */

const calls = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
const reasons = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[1].reason)

describe('<VoiceRecorder />', () => {
  const { render, renderToString } = createRenderer()
  let media: ReturnType<typeof installMedia>

  beforeEach(() => {
    media = installMedia()
  })

  afterEach(() => {
    media.restore()
  })

  const reach = (status: string) => waitFor(() => expect(statusOf()).toBe(status))
  const says = (text: string) => waitFor(() => expect(announced()).toBe(text))

  /** Starts a take and records for `milliseconds` of the take's clock. */
  async function record(milliseconds = 2000) {
    await click(trigger())
    await reach('recording')
    media.advance(milliseconds)
  }

  async function take(milliseconds = 2000) {
    await record(milliseconds)
    await click(trigger())
    await reach('recorded')
  }

  /** Every track of the take is stopped and its meter closed. */
  function released(index = 0) {
    expect(media.streams[index].track.stop).toHaveBeenCalled()
    expect(FakeAudioContext.made[index].close).toHaveBeenCalledTimes(1)
  }

  describe('the parts', () => {
    it('renders a named group, three named buttons and a timer, idle', async () => {
      await render(<Recorder />)

      expect(root()).toHaveAttribute('role', 'group')
      expect(root()).toHaveAccessibleName('Voice message')
      expect(statusOf()).toBe('idle')
      expect(trigger()).toHaveAccessibleName('Record voice message')
      expect(trigger()).toHaveAttribute('aria-pressed', 'false')
      expect(trigger()).toHaveAttribute('type', 'button')
      expect(trigger()).not.toHaveAttribute('aria-disabled')
      expect(pauseButton()).toHaveAccessibleName('Pause recording')
      expect(pauseButton()).toHaveAttribute('aria-disabled', 'true')
      expect(cancelButton()).toHaveAccessibleName('Discard recording')
      expect(cancelButton()).toHaveAttribute('aria-disabled', 'true')
      expect(time()).toHaveAttribute('role', 'timer')
      expect(time()).toHaveAttribute('data-type', 'elapsed')
      expect(audio()).toBeNull()
      expect(errorPart()).toBeNull()
      expect(screen.getByTestId('status')).toHaveAttribute('role', 'status')
      expect(announced()).toBe('')
      expect(media.getUserMedia).not.toHaveBeenCalled()
    })

    it('renders the Time as a hidden long form and drawn digits', async () => {
      await render(<Recorder />)

      expect(time().firstElementChild).toHaveTextContent('0 seconds recorded')
      expect(time().lastElementChild).toHaveTextContent('0:00')
      expect(time().lastElementChild).toHaveAttribute('aria-hidden', 'true')
    })

    it('draws a flat waveform of `bars` rects, hidden from assistive technology', async () => {
      await render(<Recorder rootProps={{ bars: 4 }} />)

      expect(waveform()).toHaveAttribute('aria-hidden', 'true')
      expect(waveform()).toHaveAttribute('viewBox', '0 0 4 100')
      expect(heights()).toEqual([4, 4, 4, 4])
    })

    it('has a file input as the Root’s last child, out of the tab order', async () => {
      await render(<Recorder />)

      expect(root().lastElementChild).toBe(fileInput())
      expect(fileInput()).toHaveAttribute('tabindex', '-1')
      expect(fileInput()).toHaveAttribute('aria-hidden', 'true')
    })

    it('lets the text of a button name it, and `labels` name the others', async () => {
      await render(
        <VoiceRecorder.Root data-testid="root" labels={{ root: 'Memo', cancel: 'Delete memo' }}>
          <VoiceRecorder.Trigger data-testid="trigger">Record a memo</VoiceRecorder.Trigger>
          <VoiceRecorder.Cancel data-testid="cancel" />
        </VoiceRecorder.Root>,
      )

      expect(root()).toHaveAccessibleName('Memo')
      expect(trigger()).toHaveAccessibleName('Record a memo')
      expect(trigger()).not.toHaveAttribute('aria-label')
      expect(cancelButton()).toHaveAccessibleName('Delete memo')
    })
  })

  describe('a take', () => {
    it('records between two presses and gives the file, its duration and its peaks', async () => {
      const onValueChange = vi.fn()
      const onStatusChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange, onStatusChange, bars: 4 }} />)

      await record(2000)
      expect(media.getUserMedia).toHaveBeenCalledWith({ audio: true })
      expect(trigger()).toHaveAttribute('aria-pressed', 'true')
      expect(trigger()).toHaveAccessibleName('Record voice message')
      expect(pauseButton()).not.toHaveAttribute('aria-disabled')
      expect(cancelButton()).not.toHaveAttribute('aria-disabled')
      await waitFor(() =>
        expect(root().style.getPropertyValue('--voice-recorder-level')).toBe('0.5'),
      )
      await waitFor(() => expect(heights()).toContain(50))
      await waitFor(() => expect(time().lastElementChild).toHaveTextContent('0:02'))

      await click(trigger())
      await reach('recorded')

      expect(onValueChange).toHaveBeenCalledTimes(1)
      const [value, details] = onValueChange.mock.calls[0]
      expect(value.file).toBeInstanceOf(File)
      expect(value.file.name).toBe('voice-message.webm')
      expect(value.file.type).toBe('audio/webm;codecs=opus')
      expect(value.duration).toBeGreaterThanOrEqual(2)
      expect(value.duration).toBeLessThan(3)
      expect(value.peaks).toHaveLength(4)
      expect(Math.max(...value.peaks)).toBe(0.5)
      expect(details.reason).toBe('trigger-press')
      expect(calls(onStatusChange)).toEqual(['requesting', 'recording', 'stopping', 'recorded'])
      expect(trigger()).toHaveAttribute('aria-pressed', 'false')
      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      expect(pauseButton()).toHaveAttribute('aria-disabled', 'true')
      expect(cancelButton()).not.toHaveAttribute('aria-disabled')
      expect(root().style.getPropertyValue('--voice-recorder-level')).toBe('')
      expect(audio()).toHaveAttribute('src', 'blob:voice-1')
      await says('Recording stopped, 2 seconds')
      released()
    })

    it('does not ask again while the permission request is open', async () => {
      media.holdRequests()
      await render(<Recorder />)

      await click(trigger())
      expect(statusOf()).toBe('requesting')
      await click(trigger())
      expect(media.getUserMedia).toHaveBeenCalledTimes(1)
      await media.requests[0].grant()
      await reach('recording')
    })

    it('does not start over a recording', async () => {
      await render(<Recorder />)
      await take()

      await click(trigger())

      expect(statusOf()).toBe('recorded')
      expect(media.getUserMedia).toHaveBeenCalledTimes(1)
    })

    it('pauses and goes on, leaving the pause out of the duration', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange }} />)
      await record(1000)

      await click(pauseButton())
      expect(statusOf()).toBe('paused')
      expect(pauseButton()).toHaveAccessibleName('Resume recording')
      expect(trigger()).toHaveAttribute('aria-pressed', 'true')
      await says('Paused')
      media.advance(5000)

      await click(pauseButton())
      expect(statusOf()).toBe('recording')
      await says('Recording resumed')
      media.advance(1000)
      await click(trigger())
      await reach('recorded')

      expect(calls(onValueChange)[0].duration).toBeGreaterThanOrEqual(2)
      expect(calls(onValueChange)[0].duration).toBeLessThan(3)
    })

    it('records in the first supported format of `mimeType`, with the constraints and bit rate', async () => {
      const constraints = { noiseSuppression: false }
      await render(
        <Recorder
          rootProps={{ mimeType: ['audio/mp4', 'audio/webm'], bitsPerSecond: 32000, constraints }}
        />,
      )

      await record()

      expect(media.getUserMedia).toHaveBeenCalledWith({ audio: constraints })
      expect(FakeRecorder.made[0].options).toEqual({
        mimeType: 'audio/webm',
        audioBitsPerSecond: 32000,
      })
    })

    it('drops a take under `minDuration` with no error', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange, minDuration: 5 }} />)

      await record(1000)
      await click(trigger())
      await reach('idle')

      expect(onValueChange).not.toHaveBeenCalled()
      expect(errorPart()).toBeNull()
      await says('Recording discarded')
      released()
    })

    it('stops at `maxDuration`, keeps the take and warns once before it', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange, maxDuration: 1.6, warningTime: 1 }} />)
      await click(trigger())
      await reach('recording')
      const messages: string[] = []
      const observer = new MutationObserver(() => messages.push(announced()))
      observer.observe(screen.getByTestId('status'), {
        childList: true,
        characterData: true,
        subtree: true,
      })

      await waitFor(() => expect(statusOf()).toBe('recorded'), { timeout: 4000 })
      await says('Time limit reached')
      observer.disconnect()

      expect(reasons(onValueChange)).toEqual(['limit'])
      expect(new Set(messages.filter((message) => message.endsWith(' left')))).toEqual(
        new Set(['1 second left']),
      )
      released()
    })

    it('shows the time left with `type="remaining"`', async () => {
      await render(
        <Recorder rootProps={{ maxDuration: 90 }} options={{ timeProps: { type: 'remaining' } }} />,
      )

      expect(time()).toHaveAttribute('data-type', 'remaining')
      expect(time().lastElementChild).toHaveTextContent('1:30')
      expect(time().firstElementChild).toHaveTextContent('1 minute, 30 seconds left')
    })

    it('shows the mute of the microphone', async () => {
      await render(<Recorder />)
      await record()
      const { track } = media.streams[0]

      track.muted = true
      await act(async () => {
        track.dispatchEvent(new Event('mute'))
      })
      expect(root()).toHaveAttribute('data-muted', '')
      track.muted = false
      await act(async () => {
        track.dispatchEvent(new Event('unmute'))
      })
      expect(root()).not.toHaveAttribute('data-muted')
    })

    it('records without a waveform where the browser has no AudioContext', async () => {
      media.define(window, 'AudioContext', undefined)
      await render(<Recorder rootProps={{ bars: 3 }} />)

      await record()
      await wait(250)

      expect(heights()).toEqual([4, 4, 4])
      await click(trigger())
      await reach('recorded')
    })
  })

  describe('discarding', () => {
    it('discards a take with Cancel, releases the microphone and focuses the Trigger', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange }} />)
      await record()
      await focus(cancelButton())

      await click(cancelButton())

      expect(statusOf()).toBe('idle')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveFocus()
      await says('Recording discarded')
      released()
    })

    it('discards a recording with Cancel and revokes its URL', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange }} />)
      await take()

      await click(cancelButton())

      expect(statusOf()).toBe('idle')
      expect(reasons(onValueChange)).toEqual(['trigger-press', 'cancel-press'])
      expect(calls(onValueChange)[1]).toBeNull()
      expect(audio()).toBeNull()
      expect(media.revoke).toHaveBeenCalledWith('blob:voice-1')
    })

    it('stops the tracks of a permission granted after the request was canceled', async () => {
      media.holdRequests()
      await render(<Recorder />)
      await click(trigger())

      await click(cancelButton())
      expect(statusOf()).toBe('idle')
      await media.requests[0].grant()

      expect(media.streams[0].track.stop).toHaveBeenCalled()
      expect(FakeRecorder.made).toHaveLength(0)
      expect(statusOf()).toBe('idle')
    })

    it('releases the microphone when it unmounts during a take', async () => {
      const { unmount } = await render(<Recorder />)
      await record()

      await act(async () => {
        await unmount()
      })

      await waitFor(() => expect(media.streams[0].track.stop).toHaveBeenCalled())
      expect(FakeAudioContext.made[0].close).toHaveBeenCalled()
    })

    it('releases the microphone when the page is hidden', async () => {
      await render(<Recorder />)
      await record()

      await act(async () => {
        window.dispatchEvent(new Event('pagehide'))
      })

      expect(statusOf()).toBe('idle')
      released()
    })

    it('drops the take when `onValueChange` cancels it', async () => {
      await render(
        <Recorder rootProps={{ onValueChange: (_: unknown, details: any) => details.cancel() }} />,
      )

      await record()
      await click(trigger())

      await reach('idle')
      expect(audio()).toBeNull()
      released()
    })
  })

  describe('errors', () => {
    it.each([
      {
        name: 'NotAllowedError',
        error: 'not-allowed',
        text: 'Microphone access is blocked. Allow it in the browser settings and try again.',
      },
      { name: 'NotFoundError', error: 'not-found', text: 'No microphone was found.' },
      {
        name: 'NotReadableError',
        error: 'in-use',
        text: 'The microphone is not available. Another app may be using it.',
      },
    ])(
      'shows $error for a $name, and clears it on the next start',
      async ({ name, error, text }) => {
        const onError = vi.fn()
        media.holdRequests()
        await render(<Recorder rootProps={{ onError }} />)
        await click(trigger())

        await media.requests[0].refuse(name)

        expect(statusOf()).toBe('idle')
        expect(root()).toHaveAttribute('data-error', error)
        expect(errorPart()).toHaveAttribute('role', 'alert')
        expect(errorPart()).toHaveTextContent(text)
        expect(calls(onError)).toEqual([error])
        await click(trigger())
        expect(errorPart()).toBeNull()
      },
    )

    it.each([
      {
        why: 'there is no MediaRecorder',
        key: 'MediaRecorder',
        value: undefined,
        error: 'unsupported',
      },
      {
        why: 'the context is not secure',
        key: 'isSecureContext',
        value: false,
        error: 'insecure-context',
      },
    ])('is unsupported when $why, before any press', async ({ key: name, value, error }) => {
      media.define(window, name, value)
      await render(<Recorder />)

      expect(statusOf()).toBe('unsupported')
      expect(errorPart()).toHaveAttribute('data-error', error)
      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      await click(trigger())
      expect(media.getUserMedia).not.toHaveBeenCalled()
    })

    it('reports an empty recording as an error, not as a value', async () => {
      const onValueChange = vi.fn()
      FakeRecorder.content = ''
      await render(<Recorder rootProps={{ onValueChange }} />)

      await record()
      await click(trigger())

      await waitFor(() => expect(root()).toHaveAttribute('data-error', 'empty'))
      expect(statusOf()).toBe('idle')
      expect(onValueChange).not.toHaveBeenCalled()
      released()
    })

    it('keeps what was recorded when the device goes away', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ onValueChange }} />)
      await record()

      await act(async () => {
        media.streams[0].track.dispatchEvent(new Event('ended'))
      })

      await reach('recorded')
      expect(reasons(onValueChange)).toEqual(['device-ended'])
      released()
    })
  })

  describe('Escape', () => {
    it('stops and keeps the take, and leaves a Dialog around it open', async () => {
      const onOpenChange = vi.fn()
      await render(<InDialog onOpenChange={onOpenChange} />)
      await record()
      await focus(trigger())

      await key('keydown', 'Escape')

      await reach('recorded')
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dialog')).toBeInTheDocument()
    })

    it('closes the Dialog when nothing records', async () => {
      const onOpenChange = vi.fn()
      await render(<InDialog onOpenChange={onOpenChange} />)
      await focus(trigger())

      await key('keydown', 'Escape')

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled())
    })

    it('gives up a permission request', async () => {
      media.holdRequests()
      await render(<Recorder />)
      await focus(trigger())
      await click(trigger())

      await key('keydown', 'Escape')

      expect(statusOf()).toBe('idle')
    })
  })

  describe('announcements and focus', () => {
    it('announces the start to a reader who is not on the Trigger', async () => {
      await render(<Recorder />)

      await record()

      await says('Recording')
    })

    it('leaves the start to the pressed state when the Trigger has focus', async () => {
      await render(<Recorder />)
      await focus(trigger())

      await record()
      await wait(100)

      expect(announced()).toBe('')
      expect(trigger()).toHaveFocus()
    })

    it('keeps focus on the Trigger through start and stop', async () => {
      await render(<Recorder />)
      await focus(trigger())

      await take()

      expect(trigger()).toHaveFocus()
    })

    it('moves focus from Pause to the Trigger when the take ends', async () => {
      await render(<Recorder rootProps={{ maxDuration: 0.3, minDuration: 0 }} />)
      await click(trigger())
      await reach('recording')
      await focus(pauseButton())

      await reach('recorded')

      expect(trigger()).toHaveFocus()
    })

    it('takes no focus on mount', async () => {
      await render(<Recorder />)

      expect(root().contains(document.activeElement)).toBe(false)
    })
  })

  describe('prop: mode="hold"', () => {
    const hold = (rootProps: Record<string, any> = {}, triggerProps?: Record<string, any>) =>
      render(<Recorder rootProps={{ mode: 'hold', ...rootProps }} options={{ triggerProps }} />)

    async function press() {
      await pointer('pointerdown')
      await reach('recording')
    }

    it('marks the Trigger, which takes no touch scrolling', async () => {
      await hold()

      expect(trigger()).toHaveAttribute('data-mode', 'hold')
      expect(trigger().style.touchAction).toBe('none')
    })

    it('records while held and stops on the release', async () => {
      const onValueChange = vi.fn()
      await hold({ onValueChange })
      await press()
      expect(root()).toHaveAttribute('data-holding', '')
      media.advance(600)

      await pointer('pointerup')

      await reach('recorded')
      expect(reasons(onValueChange)).toEqual(['release'])
    })

    it('stays on after a release sooner than 500 ms, and the next press stops it', async () => {
      await hold({ minDuration: 0 })
      await press()

      await pointer('pointerup')
      expect(statusOf()).toBe('recording')
      expect(root()).not.toHaveAttribute('data-holding')
      media.advance(1000)
      await click(trigger())

      await reach('recorded')
    })

    it('toggles on a click with no press behind it', async () => {
      await hold()

      await take()

      expect(statusOf()).toBe('recorded')
    })

    it('discards on a release after a slide toward the inline start', async () => {
      const onValueChange = vi.fn()
      await hold({ onValueChange })
      await press()
      media.advance(600)

      await pointer('pointermove', 62, 100)
      expect(Number(root().style.getPropertyValue('--voice-recorder-cancel-progress'))).toBeCloseTo(
        38 / 75,
        2,
      )
      expect(root()).not.toHaveAttribute('data-cancel-armed')
      await pointer('pointermove', 20, 100)
      expect(root()).toHaveAttribute('data-cancel-armed', '')
      await pointer('pointerup', 20, 100)

      expect(statusOf()).toBe('idle')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root().style.getPropertyValue('--voice-recorder-cancel-progress')).toBe('')
      released()
    })

    it('keeps the take after sliding back', async () => {
      await hold()
      await press()
      media.advance(600)

      await pointer('pointermove', 20, 100)
      await pointer('pointermove', 100, 100)
      expect(root()).not.toHaveAttribute('data-cancel-armed')
      await pointer('pointerup')

      await reach('recorded')
    })

    it('mirrors the discard slide right to left', async () => {
      await hold({}, { style: { direction: 'rtl' } })
      await press()

      await pointer('pointermove', 20, 100)
      expect(root()).not.toHaveAttribute('data-cancel-armed')
      await pointer('pointermove', 180, 100)
      expect(root()).toHaveAttribute('data-cancel-armed', '')
    })

    it('locks on a slide up, so the release does not stop it', async () => {
      await hold()
      await press()
      media.advance(600)

      await pointer('pointermove', 100, 40)
      expect(root()).not.toHaveAttribute('data-holding')
      expect(root().style.getPropertyValue('--voice-recorder-lock-progress')).toBe('')
      await pointer('pointerup', 100, 40)
      await wait(50)

      expect(statusOf()).toBe('recording')
    })

    it('goes on hands-free after a pointercancel', async () => {
      await hold()
      await press()
      media.advance(600)

      await pointer('pointercancel')

      expect(statusOf()).toBe('recording')
      expect(root()).not.toHaveAttribute('data-holding')
    })

    it('goes on hands-free after the window loses focus', async () => {
      await hold()
      await press()
      media.advance(600)

      await act(async () => {
        window.dispatchEvent(new FocusEvent('blur'))
      })

      expect(statusOf()).toBe('recording')
      expect(root()).not.toHaveAttribute('data-holding')
    })

    it('stays on when the permission comes after the release', async () => {
      media.holdRequests()
      await hold()
      await pointer('pointerdown')
      media.advance(900)
      await pointer('pointerup')

      await media.requests[0].grant()

      await reach('recording')
      expect(root()).not.toHaveAttribute('data-holding')
    })

    it.each([
      { name: 'Enter', value: 'Enter' },
      { name: 'Space', value: ' ' },
    ])('records while $name is held, its repeats ignored', async ({ value }) => {
      await hold()
      await focus(trigger())
      await key('keydown', value)
      await reach('recording')
      await key('keydown', value, { repeat: true })
      expect(statusOf()).toBe('recording')
      media.advance(600)

      await key('keyup', value)

      await reach('recorded')
    })

    it('latches a short key press', async () => {
      await hold()
      await focus(trigger())
      await key('keydown', 'Enter')
      await reach('recording')

      await key('keyup', 'Enter')

      expect(statusOf()).toBe('recording')
    })
  })

  describe('prop: disabled', () => {
    it('does nothing', async () => {
      await render(<Recorder rootProps={{ disabled: true }} />)

      await click(trigger())

      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-disabled', '')
      expect(media.getUserMedia).not.toHaveBeenCalled()
    })

    it('stops and keeps a take in progress', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Recorder rootProps={{ onValueChange }} />)
      await record()

      await setProps({ rootProps: { onValueChange, disabled: true } })

      await reach('recorded')
      expect(reasons(onValueChange)).toEqual(['disabled'])
    })
  })

  describe('the value', () => {
    it('shows a `defaultValue` as a recording', async () => {
      await render(<Recorder rootProps={{ defaultValue: recording(75), bars: 4 }} />)

      expect(statusOf()).toBe('recorded')
      expect(time().lastElementChild).toHaveTextContent('1:15')
      expect(heights()).toEqual([20, 80, 100, 40])
      await waitFor(() => expect(audio()!.getAttribute('src')).toMatch(/^blob:voice-/))
    })

    it('follows a controlled `value`', async () => {
      const { setProps } = await render(<Recorder rootProps={{ value: null }} />)

      await setProps({ rootProps: { value: recording() } })
      await reach('recorded')
      await setProps({ rootProps: { value: null } })
      await reach('idle')
      expect(audio()).toBeNull()
    })

    it('stays idle when a controlled value does not take the take', async () => {
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ value: null, onValueChange }} />)

      await record()
      await click(trigger())

      await reach('idle')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(audio()).toBeNull()
    })

    it('gives the recording’s duration to a Media Player that plays its Audio', async () => {
      await render(<InPlayer value={recording(12)} />)

      await waitFor(() =>
        expect(screen.getByTestId('player-media').getAttribute('src')).toMatch(/^blob:voice-/),
      )
      expect(screen.getByTestId('player-media').tagName).toBe('AUDIO')
      expect(screen.getByTestId('player-duration')).toHaveTextContent('0:12')
    })

    it('runs `start`, `pause`, `resume`, `stop` and `cancel` from `actionsRef`', async () => {
      const actions: { current: any } = { current: null }
      const onValueChange = vi.fn()
      await render(<Recorder rootProps={{ actionsRef: actions, onValueChange }} />)

      await act(async () => actions.current.start())
      await reach('recording')
      media.advance(1000)
      await act(async () => actions.current.pause())
      expect(statusOf()).toBe('paused')
      await act(async () => actions.current.resume())
      expect(statusOf()).toBe('recording')
      await act(async () => actions.current.stop())
      await reach('recorded')
      await act(async () => actions.current.cancel())
      expect(statusOf()).toBe('idle')
      expect(reasons(onValueChange)).toEqual(['imperative-action', 'imperative-action'])
    })
  })

  describe('in a Field and a Form', () => {
    it('leaves focus on a help link inside the label', async () => {
      await render(<Recorder options={{ field: true }} />)
      const link = document.createElement('a')
      link.href = '#help'
      link.textContent = 'Help'
      screen.getByTestId('label').append(link)
      link.focus()
      await click(link)
      expect(link).toHaveFocus()
    })

    it('focuses the control from a Field label inside a shadow root', async () => {
      const { shadow, container } = shadowContainer()
      const { user } = await render(<Recorder options={{ field: true }} />, { container })
      await user.click(container.querySelector<HTMLElement>('[data-testid="label"]')!)
      expect(shadow.activeElement).toBe(container.querySelector('[data-testid="trigger"]'))
    })

    it('is named by the Field label, which focuses the Trigger, and is described', async () => {
      const { user } = await render(<Recorder options={{ field: true, description: true }} />)

      expect(root()).toHaveAccessibleName(LABEL)
      expect(trigger()).toHaveAccessibleDescription(DESCRIPTION)
      await user.click(screen.getByTestId('label'))
      expect(trigger()).toHaveFocus()
    })

    it('takes `disabled` from the Field', async () => {
      await render(<Recorder options={{ field: { disabled: true } }} />)

      await click(trigger())

      expect(root()).toHaveAttribute('data-disabled', '')
      expect(media.getUserMedia).not.toHaveBeenCalled()
    })

    it('gives the recording to onFormSubmit under the Field name', async () => {
      const onFormSubmit = vi.fn()
      await render(<InForm options={{ field: { name: 'message' } }} onFormSubmit={onFormSubmit} />)
      await take()

      await click(screen.getByRole('button', { name: 'Send' }))

      await waitFor(() => expect(onFormSubmit).toHaveBeenCalledTimes(1))
      expect(calls(onFormSubmit)[0].message.file.name).toBe('voice-message.webm')
    })

    it('refuses to submit an empty `required` recorder', async () => {
      const onFormSubmit = vi.fn()
      await render(
        <InForm
          rootProps={{ required: true }}
          options={{ field: { name: 'message' }, error: { match: 'valueMissing' } }}
          onFormSubmit={onFormSubmit}
        />,
      )

      await click(screen.getByRole('button', { name: 'Send' }))

      await waitFor(() => expect(screen.getByTestId('field-error')).toHaveTextContent(ERROR))
      expect(onFormSubmit).not.toHaveBeenCalled()
    })

    it('discards on a form reset, a take in progress included', async () => {
      const onValueChange = vi.fn()
      await render(<InForm rootProps={{ onValueChange }} />)
      await record()

      await click(screen.getByRole('button', { name: 'Reset' }))
      await afterReset()

      expect(statusOf()).toBe('idle')
      released()
      await take()
      await click(screen.getByRole('button', { name: 'Reset' }))
      await afterReset()
      await reach('idle')
      expect(reasons(onValueChange)).toEqual(['trigger-press', 'form-reset'])
    })

    // jsdom has no DataTransfer, so only a browser can put a file into the input.
    it.skipIf(isJSDOM)(
      'sends the file with a native submit, and is invalid while recording',
      async () => {
        await render(<InForm rootProps={{ name: 'message', required: true }} />)
        const form = screen.getByTestId('form') as HTMLFormElement
        expect(form.checkValidity()).toBe(false)

        await record()
        expect(fileInput().validationMessage).toBe('Stop the recording first.')
        await click(trigger())
        await reach('recorded')

        expect(form.checkValidity()).toBe(true)
        const sent = new FormData(form).get('message') as File
        expect(sent.name).toBe('voice-message.webm')
        expect(sent.type).toBe('audio/webm;codecs=opus')
      },
    )
  })

  describe('in a Prompt Input', () => {
    it('sends the recording as a file of the message and clears it', async () => {
      const onSubmit = vi.fn()
      await render(<InPrompt onSubmit={onSubmit} />)
      await take()

      await click(screen.getByRole('button', { name: 'Send' }))

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      expect(calls(onSubmit)[0].files.map((file: File) => file.name)).toEqual([
        'voice-message.webm',
      ])
      await reach('idle')
    })

    it('does not send while it records', async () => {
      const onSubmit = vi.fn()
      await render(<InPrompt onSubmit={onSubmit} />)
      await record()

      await click(screen.getByRole('button', { name: 'Send' }))
      await wait(50)

      expect(onSubmit).not.toHaveBeenCalled()
      expect(statusOf()).toBe('recording')
    })

    it('puts the recording back when the send fails', async () => {
      const submitAction = vi.fn(() => Promise.reject(new Error('offline')))
      await render(<InPrompt submitAction={submitAction} />)
      await take()

      await click(screen.getByRole('button', { name: 'Send' }))

      await waitFor(() => expect(submitAction).toHaveBeenCalled())
      await reach('recorded')
      expect(audio()).not.toBeNull()
    })
  })

  describe('server rendering', () => {
    it('renders the idle group with no Audio and no Error, and becomes usable on hydration', async () => {
      const { container, hydrate } = await renderToString(<Recorder rootProps={{ bars: 3 }} />)
      const find = (id: string) => container.querySelector(`[data-testid="${id}"]`)

      expect(find('root')).toHaveAttribute('data-status', 'idle')
      expect(find('trigger')).toHaveAttribute('aria-label', 'Record voice message')
      expect(find('time')).toHaveTextContent('0 seconds recorded0:00')
      expect(find('waveform')!.querySelectorAll('rect')).toHaveLength(3)
      expect(find('audio')).toBeNull()
      expect(find('error')).toBeNull()
      expect(container.querySelector('input[type="file"]')).not.toBeNull()

      await hydrate()
      await take()
      expect(audio()).not.toBeNull()
    })
  })
})
