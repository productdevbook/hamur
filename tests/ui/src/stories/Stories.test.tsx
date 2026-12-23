import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { useFakeMedia, MEDIA_ERR } from '../media-player/fixtures'
import { stubReducedMotion } from '../neutral/media'
import { cssVariable, perform, reasons, settle, tick, values } from '../neutral/timing'
import { setPageHidden } from '../neutral/visibility'
import {
  DURATION,
  PROGRESS,
  Viewer,
  blur,
  click,
  current,
  dispatch,
  focus,
  focusByPointer,
  item,
  keyDown,
  muteButton,
  next,
  playControl,
  pointer,
  previous,
  root,
  segment,
  useScreen,
  useStoriesClock,
  video,
  viewport,
} from './fixtures'

/**
 * The behavior tests of Stories. Upstream has no story viewer, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * Time is the fake clock's and media elements are faked (`useFakeMedia`), so the same cases run in
 * jsdom and in a browser.
 */

const bar = (index: number) => cssVariable(segment(index), PROGRESS)
const playing = () => root().hasAttribute('data-playing')
const paused = () => root().hasAttribute('data-paused')

describe('<Stories />', () => {
  const { render, renderToString } = createRenderer()
  useStoriesClock()
  const media = useFakeMedia()
  const onScreen = useScreen()
  const fake = (index: number) => media().of(video(index))

  async function show(element: React.ReactElement<any>) {
    const result = await render(element)
    await settle()
    return result
  }

  /** Renders a video first and a timed item after it, and loads the video. */
  async function showVideo(rootProps: Record<string, any> = {}, duration?: number) {
    const result = await show(
      <Viewer rootProps={rootProps} stories={[{ video: true, duration }, {}]} />,
    )
    await fake(0).load({ duration: 10 })
    return result
  }

  describe('markup and names', () => {
    it('names the Root, the Items and the controls, and hides the Items that are not current', async () => {
      await show(<Viewer />)

      expect(screen.getByRole('group', { name: 'Lisbon' })).toBe(root())
      expect(root()).toHaveAttribute('aria-roledescription', 'stories')
      expect(item(0)).toHaveAttribute('role', 'group')
      expect(item(0)).toHaveAttribute('aria-label', 'Story 1 of 3')
      expect(item(2)).toHaveAttribute('aria-label', 'Story 3 of 3')
      expect(item(0)).not.toHaveAttribute('hidden')
      expect(item(1)).toHaveAttribute('hidden')
      expect(playControl()).toHaveAttribute('aria-label', 'Pause')
      expect(muteButton()).toHaveAttribute('aria-label', 'Unmute')
      expect(previous()).toHaveAttribute('aria-label', 'Previous story')
      expect(next()).toHaveAttribute('aria-label', 'Next story')
      for (const control of [playControl(), previous(), next()]) {
        expect(control).toHaveAttribute('aria-controls', viewport().id)
        expect(control).not.toHaveAttribute('aria-pressed')
      }
    })

    it('has no progressbar and hides the Progress from assistive technology', async () => {
      await show(<Viewer />)

      expect(screen.queryByRole('progressbar')).toBe(null)
      expect(screen.getByTestId('progress')).toHaveAttribute('aria-hidden', 'true')
    })

    it('takes every text from labels', async () => {
      await show(
        <Viewer
          rootProps={{
            labels: {
              roleDescription: 'hikayeler',
              item: '{index}/{count}',
              pause: 'Dur',
              unmute: 'Ses',
              previous: 'Geri',
              next: 'Ileri',
            },
          }}
        />,
      )

      expect(root()).toHaveAttribute('aria-roledescription', 'hikayeler')
      expect(item(1)).toHaveAttribute('aria-label', '2/3')
      expect(playControl()).toHaveAttribute('aria-label', 'Dur')
      expect(muteButton()).toHaveAttribute('aria-label', 'Ses')
      expect(previous()).toHaveAttribute('aria-label', 'Geri')
      expect(next()).toHaveAttribute('aria-label', 'Ileri')
    })

    it('marks the segments before the current one complete and the current one active', async () => {
      await show(<Viewer rootProps={{ defaultValue: 1 }} />)

      expect(current()).toBe(1)
      expect(segment(0)).toHaveAttribute('data-complete')
      expect(segment(0)).not.toHaveAttribute('data-active')
      expect(segment(1)).toHaveAttribute('data-active')
      expect(segment(1)).not.toHaveAttribute('data-complete')
      expect(segment(2)).not.toHaveAttribute('data-complete')
      expect(item(1)).toHaveAttribute('data-active')
      expect(segment(2)).toHaveAttribute('data-index', '2')
    })
  })

  describe('prop: duration', () => {
    it('advances at duration and not before, with reason autoplay', async () => {
      const onValueChange = vi.fn()
      await show(<Viewer rootProps={{ onValueChange }} />)

      await tick(DURATION - 1)
      expect(current()).toBe(0)
      await tick(1)

      expect(current()).toBe(1)
      expect(values(onValueChange)).toEqual([1])
      expect(reasons(onValueChange)).toEqual(['autoplay'])
    })

    it('lets the duration of an Item win over the Root', async () => {
      await show(<Viewer stories={[{ duration: 3200 }, {}]} />)

      await tick(DURATION)
      expect(current()).toBe(0)
      await tick(3200 - DURATION)

      expect(current()).toBe(1)
    })

    it('writes the progress on the current segment only', async () => {
      await show(<Viewer />)

      await tick(DURATION / 2)
      expect(bar(0)).toBe('0.5')
      expect(bar(1)).toBe('')
      await tick(DURATION / 2)

      expect(bar(0)).toBe('')
      expect(bar(1)).toBe('0')
    })

    it('starts an item when its images have loaded', async () => {
      const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get')
      complete.mockReturnValue(false)
      await show(<Viewer stories={[{ content: <img data-testid="photo" alt="" /> }, {}]} />)

      expect(root()).toHaveAttribute('data-loading')
      await tick(DURATION * 2)
      expect(current()).toBe(0)

      complete.mockReturnValue(true)
      await dispatch(screen.getByTestId('photo'), new Event('load'))
      expect(root()).not.toHaveAttribute('data-loading')
      await tick(DURATION)

      expect(current()).toBe(1)
      complete.mockRestore()
    })
  })

  describe('the end and the start', () => {
    it('calls onComplete once at the last item end and stays on it, full', async () => {
      const onComplete = vi.fn()
      await show(<Viewer rootProps={{ defaultValue: 2, onComplete }} />)

      await tick(DURATION)
      await tick(DURATION * 3)
      await click(next())

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].reason).toBe('autoplay')
      expect(current()).toBe(2)
      expect(bar(2)).toBe('1')
      expect(playing()).toBe(true)
    })

    it('calls onComplete with next-press for Next on the last item', async () => {
      const onComplete = vi.fn()
      await show(<Viewer rootProps={{ defaultValue: 2, onComplete }} />)

      await click(next())

      expect(onComplete.mock.calls.map((call) => call[0].reason)).toEqual(['next-press'])
      expect(bar(2)).toBe('1')
    })

    it('starts the last item over when a controlled playing goes back on after its end', async () => {
      const rootProps = { defaultValue: 2, playing: true }
      const { setProps } = await show(<Viewer rootProps={rootProps} />)
      await tick(DURATION)
      expect(bar(2)).toBe('1')

      await setProps({ rootProps: { ...rootProps, playing: false } })
      await settle()
      expect(bar(2)).toBe('1')
      await setProps({ rootProps })
      await settle()
      await tick(DURATION / 2)

      expect(Number(bar(2))).toBeGreaterThan(0.4)
      expect(Number(bar(2))).toBeLessThan(0.6)
    })

    it('starts the last item over when stopped and played again after its end', async () => {
      await show(<Viewer rootProps={{ defaultValue: 2 }} />)
      await tick(DURATION)
      expect(bar(2)).toBe('1')

      await click(playControl())
      await click(playControl())

      expect(bar(2)).toBe('0')
    })

    it('restarts the first item and calls onStartReached for Previous on it', async () => {
      const onStartReached = vi.fn()
      const onValueChange = vi.fn()
      await show(<Viewer rootProps={{ onStartReached, onValueChange }} />)
      await tick(DURATION / 2)
      expect(bar(0)).toBe('0.5')

      await click(previous())

      expect(bar(0)).toBe('0')
      expect(current()).toBe(0)
      expect(onStartReached.mock.calls.map((call) => call[0].reason)).toEqual(['previous-press'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('controlled', () => {
    it('follows value', async () => {
      const { setProps } = await show(<Viewer rootProps={{ value: 0 }} />)

      await setProps({ rootProps: { value: 2 } })
      await settle()

      expect(current()).toBe(2)
    })

    it('keeps a full bar and reports once while value does not follow', async () => {
      const onValueChange = vi.fn()
      await show(<Viewer rootProps={{ value: 0, onValueChange }} />)

      await tick(DURATION * 3)

      expect(current()).toBe(0)
      expect(bar(0)).toBe('1')
      expect(values(onValueChange)).toEqual([1])
    })

    it('stays where a canceled value change left it', async () => {
      await show(
        <Viewer rootProps={{ onValueChange: (_: number, details: any) => details.cancel() }} />,
      )

      await click(next())

      expect(current()).toBe(0)
    })

    it('follows playing', async () => {
      const { setProps } = await show(<Viewer rootProps={{ playing: false }} />)
      await tick(DURATION * 2)
      expect(current()).toBe(0)

      await setProps({ rootProps: { playing: true } })
      await settle()
      await tick(DURATION)

      expect(current()).toBe(1)
    })
  })

  describe('zones', () => {
    it('goes on and back with a tap and keeps playing', async () => {
      const onValueChange = vi.fn()
      await show(<Viewer rootProps={{ onValueChange }} />)

      await click(next())
      await click(next())
      await click(previous())

      expect(current()).toBe(1)
      expect(reasons(onValueChange)).toEqual(['next-press', 'next-press', 'previous-press'])
      expect(playing()).toBe(true)
      await tick(DURATION)
      expect(current()).toBe(2)
    })

    it.each([{ pointerType: 'mouse' }, { pointerType: 'touch' }, { pointerType: 'pen' }])(
      'holds while a $pointerType is down and does not navigate on the release of a hold',
      async ({ pointerType }) => {
        await show(<Viewer />)

        await pointer(next(), 'pointerdown', { pointerType })
        expect(paused()).toBe(true)
        expect(root()).not.toHaveAttribute('data-held')
        await tick(600)
        expect(root()).toHaveAttribute('data-held')
        await tick(DURATION * 2)
        expect(bar(0)).toBe('0')

        await pointer(next(), 'pointerup', { pointerType })
        await click(next())

        expect(current()).toBe(0)
        expect(root()).not.toHaveAttribute('data-held')
        expect(paused()).toBe(false)
      },
    )

    it('navigates on the release of a press shorter than a hold', async () => {
      await show(<Viewer />)

      await pointer(next(), 'pointerdown')
      await tick(100)
      await pointer(next(), 'pointerup')
      await click(next())

      expect(current()).toBe(1)
    })

    it('holds a press on the Viewport and resumes from the rest', async () => {
      await show(<Viewer />)
      await tick(DURATION / 2)

      await pointer(viewport(), 'pointerdown')
      await tick(DURATION * 2)
      expect(current()).toBe(0)
      await pointer(viewport(), 'pointerup')
      await tick(DURATION / 2 - 32)
      expect(current()).toBe(0)
      await tick(64)

      expect(current()).toBe(1)
    })

    it('lets go of a press that moves', async () => {
      await show(<Viewer />)

      await pointer(next(), 'pointerdown', { clientX: 0, clientY: 0 })
      await pointer(next(), 'pointermove', { clientX: 40, clientY: 0 })

      expect(paused()).toBe(false)
      await tick(600)
      expect(root()).not.toHaveAttribute('data-held')
    })

    it('opens no context menu and selects nothing during a touch', async () => {
      await show(<Viewer />)

      await pointer(next(), 'pointerdown')

      const init = { bubbles: true, cancelable: true }
      expect(await dispatch(next(), new MouseEvent('contextmenu', init))).toBe(false)
      expect(await dispatch(next(), new Event('selectstart', init))).toBe(false)
    })
  })

  describe('keyboard', () => {
    it.each([
      { direction: 'ltr', forward: 'ArrowRight', back: 'ArrowLeft' },
      { direction: 'rtl', forward: 'ArrowLeft', back: 'ArrowRight' },
    ])('steps with the arrows in $direction', async ({ direction, forward, back }) => {
      const onValueChange = vi.fn()
      await show(<Viewer rootProps={{ style: { direction }, onValueChange }} />)

      await keyDown(next(), { key: forward })
      await settle()
      expect(current()).toBe(1)
      await keyDown(next(), { key: back })
      await settle()

      expect(current()).toBe(0)
      expect(reasons(onValueChange)).toEqual(['keyboard', 'keyboard'])
    })

    it('leaves the arrows to an input, to a modifier and to the page outside', async () => {
      await show(
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Viewer extra={<input data-testid="reply" aria-label="Reply" />} />
        </div>,
      )

      await keyDown(screen.getByTestId('reply'), { key: 'ArrowRight' })
      await keyDown(next(), { key: 'ArrowRight', altKey: true })
      await keyDown(screen.getByTestId('outside'), { key: 'ArrowRight' })
      await keyDown(document.body, { key: 'ArrowRight' })
      await settle()

      expect(current()).toBe(0)
    })

    it('moves focus to the Viewport when a step hides the focused element', async () => {
      await show(
        <Viewer
          stories={[
            {
              content: (
                <a href="#more" data-testid="more">
                  More
                </a>
              ),
            },
            {},
          ]}
        />,
      )
      await focus(screen.getByTestId('more'))

      await keyDown(screen.getByTestId('more'), { key: 'ArrowRight' })
      await settle()

      expect(current()).toBe(1)
      expect(document.activeElement).toBe(viewport())
      expect(paused() || !playing()).toBe(true)
    })
  })

  describe('AutoplayControl', () => {
    it('stops and starts, is named by what a press does and reports autoplay-press', async () => {
      const onPlayingChange = vi.fn()
      await show(<Viewer rootProps={{ onPlayingChange }} />)

      await click(playControl())
      expect(playControl()).toHaveAttribute('aria-label', 'Play')
      expect(playing()).toBe(false)
      await tick(DURATION * 2)
      expect(current()).toBe(0)
      await click(playControl())
      await tick(DURATION)

      expect(current()).toBe(1)
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['autoplay-press', 'autoplay-press'])
    })

    it('stops for keyboard focus with reason focus-in and does not restart on leaving', async () => {
      const onPlayingChange = vi.fn()
      await show(<Viewer rootProps={{ onPlayingChange }} />)

      await focus(next())
      await blur(next())

      expect(playing()).toBe(false)
      expect(reasons(onPlayingChange)).toEqual(['focus-in'])
    })

    it('keeps playing through keyboard focus once the control started it', async () => {
      await show(<Viewer rootProps={{ defaultPlaying: false }} />)

      await focus(playControl())
      await click(playControl())
      await focus(next())

      expect(playing()).toBe(true)
      await tick(DURATION)
      expect(current()).toBe(1)
    })

    it('does not stop for the focus of a press', async () => {
      await show(<Viewer />)

      await focusByPointer(next())

      expect(playing()).toBe(true)
    })

    it('starts stopped under reduced motion with reason initial', async () => {
      stubReducedMotion(true)
      const onPlayingChange = vi.fn()
      await show(<Viewer rootProps={{ onPlayingChange }} />)

      await tick(DURATION * 2)

      expect(current()).toBe(0)
      expect(playControl()).toHaveAttribute('aria-label', 'Play')
      expect(reasons(onPlayingChange)).toEqual(['initial'])
    })
  })

  describe('holds', () => {
    afterEach(async () => {
      await setPageHidden(null)
    })

    it.each([
      {
        name: 'a hidden page',
        hold: () => setPageHidden(true),
        release: () => setPageHidden(false),
      },
      {
        name: 'a Root off the screen',
        hold: () => onScreen(false),
        release: () => onScreen(true),
      },
    ])('freezes for $name and resumes from the rest', async ({ hold, release }) => {
      await show(<Viewer />)
      await tick(DURATION / 2)

      await hold()
      expect(paused()).toBe(true)
      expect(playing()).toBe(true)
      await tick(DURATION * 3)
      expect(current()).toBe(0)
      await release()
      await tick(DURATION / 2 - 32)
      expect(current()).toBe(0)
      await tick(64)

      expect(current()).toBe(1)
    })

    it('freezes while focus is inside the Viewport', async () => {
      await show(
        <Viewer
          stories={[
            {
              content: (
                <a href="#more" data-testid="more">
                  More
                </a>
              ),
            },
            {},
          ]}
        />,
      )

      await focusByPointer(screen.getByTestId('more'))
      expect(playing()).toBe(true)
      await tick(DURATION * 2)
      expect(current()).toBe(0)
      await blur(screen.getByTestId('more'))
      await tick(DURATION)

      expect(current()).toBe(1)
    })

    it('does not undo a stop of the control when a hold ends', async () => {
      await show(<Viewer />)
      await click(playControl())

      await setPageHidden(true)
      await setPageHidden(false)
      await tick(DURATION * 2)

      expect(current()).toBe(0)
      expect(playing()).toBe(false)
    })

    it('does not hold under the pointer of a hover', async () => {
      await show(<Viewer />)

      await pointer(viewport(), 'pointerover', { pointerType: 'mouse' })
      await pointer(viewport(), 'pointerenter', { pointerType: 'mouse' })
      await tick(DURATION)

      expect(current()).toBe(1)
    })
  })

  describe('announcements', () => {
    it('announces the Viewport only while the items do not play', async () => {
      await show(<Viewer />)
      expect(viewport()).toHaveAttribute('aria-live', 'off')
      expect(viewport()).toHaveAttribute('aria-atomic', 'false')

      await click(playControl())

      expect(viewport()).toHaveAttribute('aria-live', 'polite')
    })
  })

  describe('prop: onItemSeen', () => {
    afterEach(async () => {
      await setPageHidden(null)
    })

    it('is called once per item', async () => {
      const onItemSeen = vi.fn()
      await show(<Viewer rootProps={{ onItemSeen }} />)

      await click(next())
      await click(previous())
      await click(next())

      expect(values(onItemSeen)).toEqual([0, 1])
      expect(reasons(onItemSeen)).toEqual(['none', 'none'])
    })

    it('waits for the page to be visible', async () => {
      await setPageHidden(true)
      const onItemSeen = vi.fn()
      await show(<Viewer rootProps={{ onItemSeen }} />)
      expect(onItemSeen).not.toHaveBeenCalled()

      await setPageHidden(false)
      await settle()

      expect(values(onItemSeen)).toEqual([0])
    })

    it('waits for the media of the item', async () => {
      const onItemSeen = vi.fn()
      await onScreen(false)
      await show(<Viewer rootProps={{ onItemSeen }} stories={[{ video: true }, {}]} />)
      await onScreen(true)
      expect(onItemSeen).not.toHaveBeenCalled()

      await fake(0).load({ duration: 10 })

      expect(values(onItemSeen)).toEqual([0])
    })
  })

  describe('media', () => {
    it('plays the video muted, draws its time and advances on ended, not after duration', async () => {
      await showVideo()
      expect(video(0).paused).toBe(false)
      expect(video(0).muted).toBe(true)

      await tick(DURATION * 2)
      expect(current()).toBe(0)
      await fake(0).advance(2.5)
      await tick(16)
      expect(bar(0)).toBe('0.25')
      await fake(0).end()

      expect(current()).toBe(1)
      expect(video(0).paused).toBe(true)
    })

    it('cuts the video at the duration of its Item', async () => {
      await showVideo({}, 4000)

      await fake(0).advance(4)
      await tick(16)
      await settle()

      expect(current()).toBe(1)
    })

    it('pauses the video that is left and starts it over when it is shown again', async () => {
      await showVideo()
      await fake(0).advance(3)

      await click(next())
      expect(video(0).paused).toBe(true)
      await click(previous())

      expect(video(0).currentTime).toBe(0)
      expect(video(0).paused).toBe(false)
    })

    it('pauses the video for a hold and plays it after', async () => {
      await showVideo()

      await pointer(viewport(), 'pointerdown')
      expect(video(0).paused).toBe(true)
      await pointer(viewport(), 'pointerup')

      expect(video(0).paused).toBe(false)
      expect(playing()).toBe(true)
    })

    it('is loading while the video waits for data', async () => {
      await showVideo()

      await fake(0).stall()
      expect(root()).toHaveAttribute('data-loading')
      expect(paused()).toBe(true)
      await fake(0).canPlay()

      expect(root()).not.toHaveAttribute('data-loading')
    })

    it('goes on by duration for an endless stream', async () => {
      await show(<Viewer stories={[{ video: true }, {}]} />)
      await fake(0).load({ duration: Infinity })

      await tick(DURATION)

      expect(current()).toBe(1)
    })

    it('goes on by duration for a video that fails', async () => {
      await show(<Viewer stories={[{ video: true }, {}]} />)

      await fake(0).fail(MEDIA_ERR.decode)
      await tick(DURATION)

      expect(current()).toBe(1)
    })

    it('mutes and tries again when play() with sound is rejected', async () => {
      const onMutedChange = vi.fn()
      await showVideo({ defaultPlaying: false, defaultMuted: false, onMutedChange })
      fake(0).playError = 'NotAllowedError'

      await click(playControl())
      await media().drain()
      await settle()

      expect(values(onMutedChange)).toEqual([true])
      expect(reasons(onMutedChange)).toEqual(['autoplay'])
      expect(video(0).paused).toBe(false)
      expect(playing()).toBe(true)
    })

    it('stops when muted play() is rejected too', async () => {
      const onPlayingChange = vi.fn()
      await showVideo({ defaultPlaying: false, onPlayingChange })
      fake(0).playError = 'NotAllowedError'

      await click(playControl())
      await media().drain()
      await settle()

      expect(values(onPlayingChange)).toEqual([true, false])
      expect(reasons(onPlayingChange)).toEqual(['autoplay-press', 'autoplay'])
      expect(playControl()).toHaveAttribute('aria-label', 'Play')
    })

    it('names the MuteButton by the sound where muted does not follow the block', async () => {
      const onMutedChange = vi.fn()
      await showVideo({ defaultPlaying: false, muted: false, onMutedChange })
      expect(muteButton()).toHaveAttribute('aria-label', 'Mute')
      fake(0).playError = 'NotAllowedError'

      await click(playControl())
      await media().drain()
      await settle()

      expect(video(0).muted).toBe(true)
      expect(video(0).paused).toBe(false)
      expect(muteButton()).toHaveAttribute('aria-label', 'Unmute')
      await click(muteButton())
      expect(values(onMutedChange)).toEqual([true, false])
      expect(video(0).muted).toBe(false)
      expect(muteButton()).toHaveAttribute('aria-label', 'Mute')
    })

    it('stays stopped where playing does not follow the block, until the control starts it', async () => {
      const onPlayingChange = vi.fn()
      const rootProps = { playing: false, onPlayingChange }
      const stories = [{ video: true }, {}]
      const { setProps } = await show(<Viewer rootProps={rootProps} stories={stories} />)
      await fake(0).load({ duration: 10 })
      fake(0).playError = 'NotAllowedError'

      await setProps({ rootProps: { ...rootProps, playing: true } })
      await media().drain()
      await settle()

      expect(playControl()).toHaveAttribute('aria-label', 'Play')
      expect(playing()).toBe(false)
      expect(video(0).paused).toBe(true)
      await click(playControl())
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(playControl()).toHaveAttribute('aria-label', 'Pause')
      expect(video(0).paused).toBe(false)
    })

    it('unmutes and mutes every video from the MuteButton', async () => {
      const onMutedChange = vi.fn()
      await show(
        <Viewer rootProps={{ onMutedChange }} stories={[{ video: true }, { video: true }]} />,
      )

      await click(muteButton())

      expect(video(0).muted).toBe(false)
      expect(video(1).muted).toBe(false)
      expect(muteButton()).toHaveAttribute('aria-label', 'Mute')
      expect(root()).not.toHaveAttribute('data-muted')
      expect(reasons(onMutedChange)).toEqual(['trigger-press'])

      await click(muteButton())

      expect(video(1).muted).toBe(true)
    })

    it('warns for a video with loop', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

      await show(<Viewer stories={[{ content: <video src="a.webm" loop /> }, {}]} />)

      expect(warn).toHaveBeenCalledWith(expect.stringContaining('has `loop`'))
      warn.mockRestore()
    })
  })

  describe('prop: actionsRef', () => {
    it('plays, pauses, steps and restarts with reason imperative-action', async () => {
      const actionsRef = { current: null as any }
      const onValueChange = vi.fn()
      const onPlayingChange = vi.fn()
      await show(<Viewer rootProps={{ actionsRef, onValueChange, onPlayingChange }} />)

      await perform(() => actionsRef.current.next())
      await settle()
      expect(current()).toBe(1)
      await perform(() => actionsRef.current.previous())
      await settle()
      expect(current()).toBe(0)
      await tick(DURATION / 2)
      await perform(() => actionsRef.current.restart())
      await settle()
      expect(bar(0)).toBe('0')
      await perform(() => actionsRef.current.pause())
      await settle()
      expect(playing()).toBe(false)
      await perform(() => actionsRef.current.play())
      await settle()

      expect(playing()).toBe(true)
      expect(reasons(onValueChange)).toEqual(['imperative-action', 'imperative-action'])
      expect(reasons(onPlayingChange)).toEqual(['imperative-action', 'imperative-action'])
    })
  })

  describe('server rendering', () => {
    it('renders the names, the current item and the controls, and plays once hydrated', async () => {
      const { container, hydrate } = await renderToString(
        <Viewer rootProps={{ defaultValue: 1 }} />,
      )

      const items = container.querySelectorAll('[data-testid^="item-"]')
      expect(Array.from(items, (element) => element.hasAttribute('hidden'))).toEqual([
        true,
        false,
        true,
      ])
      expect(items[1]).toHaveAttribute('aria-label', 'Story 2 of 3')
      expect(container.querySelector('[data-testid="segment-0"]')).toHaveAttribute('data-complete')
      expect(container.querySelector('[data-testid="play"]')).toHaveAttribute('aria-label', 'Pause')
      expect(container.querySelector('[data-testid="mute"]')).toHaveAttribute(
        'aria-label',
        'Unmute',
      )
      expect(container.innerHTML).not.toContain(PROGRESS)

      await hydrate()
      await settle()
      await tick(DURATION)

      expect(current()).toBe(2)
    })
  })

  describe('development warnings', () => {
    let warn: ReturnType<typeof vi.spyOn>
    beforeEach(() => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    })
    afterEach(() => {
      warn.mockRestore()
    })

    it.each([
      { control: false, warnings: 1 },
      { control: true, warnings: 0 },
    ])('warns $warnings times with control $control', async ({ control, warnings }) => {
      await show(<Viewer control={control} />)
      await tick(1)

      expect(
        warn.mock.calls.filter((call) => String(call[0]).includes('no AutoplayControl')),
      ).toHaveLength(warnings)
    })
  })
})
