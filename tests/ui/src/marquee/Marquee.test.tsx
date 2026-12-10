import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM, resetBrowserPointer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import {
  Actions,
  BASIC_PITCH,
  Basic,
  ControlAfter,
  Controlled,
  FitsOverflowOnly,
  Finite,
  GAP,
  GERMAN_LABELS,
  InPopover,
  InsideInert,
  Labels,
  NoControl,
  OverflowsOverflowOnly,
  Reverse,
  Rtl,
  SPEED,
  Tiny,
  Two,
  Vertical,
  VerticalNoSize,
  Wide,
  WithIds,
  animationOf,
  byTestId,
  clickLands,
  contents,
  copies,
  cssVariable,
  currentTimes,
  drawnOffset,
  durationSeconds,
  frames,
  holdWithMouse,
  links,
  nextFrame,
  original,
  parts,
  perform,
  pitch,
  playControl,
  ported,
  press,
  realWait,
  reasons,
  releaseMouse,
  root,
  seek,
  setReducedMotion,
  settle,
  stubReducedMotion,
  tick,
  untilCopies,
  untilMeasured,
  useWarningClock,
  values,
  viewport,
} from './fixtures'
import type { ActionsRef } from './fixtures'

const PAUSE = 'Pause scrolling'
const PLAY = 'Start scrolling'

const ariaAttributes = (element: Element) =>
  element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))

const spread = (times: number[]) => Math.max(...times) - Math.min(...times)

const stateClass = (state: any) =>
  `playing-${state.playing} paused-${state.paused} orientation-${state.orientation} ` +
  `reverse-${state.reverse} completed-${state.completed} reducedMotion-${state.reducedMotion}`

async function flushWarnings() {
  await tick(50)
  if (!isJSDOM) {
    await frames(3)
  }
}

async function untilAnimationTime(element: HTMLElement, from: number, elapsed: number) {
  for (
    let frame = 0;
    frame < 120 && Number(animationOf(element).currentTime) - from < elapsed;
    frame += 1
  ) {
    await nextFrame()
  }
}

async function until(condition: () => boolean, limit = 240) {
  for (let frame = 0; frame < limit && !condition(); frame += 1) {
    await nextFrame()
  }
}

function seamErrors(duration: number) {
  const frame = viewport().getBoundingClientRect()
  const boxes = contents().map((element) => element.getBoundingClientRect())
  const time = Number(animationOf(original()).currentTime)
  const expected = -((time % duration) / duration) * BASIC_PITCH
  const errors: string[] = []
  if (Math.abs(boxes[0].left - frame.left - expected) > 1) {
    errors.push(`at ${time}: original at ${boxes[0].left - frame.left}, expected ${expected}`)
  }
  for (let index = 1; index < boxes.length; index += 1) {
    const seam = boxes[index].left - boxes[index - 1].right
    if (Math.abs(seam - GAP) > 0.5) {
      errors.push(`at ${time}: seam ${index} is ${seam}`)
    }
  }
  if (boxes[0].left > frame.left + 0.5) {
    errors.push(`at ${time}: uncovered start ${boxes[0].left - frame.left}`)
  }
  if (boxes[boxes.length - 1].right < frame.right - 0.5) {
    errors.push(`at ${time}: uncovered end ${frame.right - boxes[boxes.length - 1].right}`)
  }
  return errors
}

describe.skipIf(!ported)('<Marquee />', () => {
  const { render, renderToString } = createRenderer()

  beforeEach(async () => {
    await resetBrowserPointer()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('markup', () => {
    it('renders the Root as a div with role="marquee" and aria-live="off", named by the heading', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'marquee')
      expect(root()).toHaveAttribute('aria-live', 'off')
      expect(root()).not.toHaveAttribute('aria-roledescription')
      expect(screen.getByRole('marquee', { name: 'Partners' })).toBe(root())
    })

    it('replaces the role with the role prop', async () => {
      await render(<Basic rootProps={{ role: 'region' }} />)

      expect(root()).toHaveAttribute('role', 'region')
      expect(screen.getByRole('region', { name: 'Partners' })).toBe(root())
    })

    it('renders the PlayControl as a button named "Pause scrolling" by aria-label, without aria-pressed, before the Viewport', async () => {
      await render(<Basic />)

      expect(playControl().tagName).toBe('BUTTON')
      expect(playControl()).toHaveAttribute('type', 'button')
      expect(playControl()).toHaveAttribute('aria-label', PAUSE)
      expect(screen.getByRole('button', { name: PAUSE })).toBe(playControl())
      expect(playControl()).not.toHaveAttribute('aria-pressed')
      expect(
        playControl().compareDocumentPosition(viewport()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('gives a PlayControl with text no aria-label', async () => {
      await render(<Basic controlText="Pause" />)

      expect(playControl()).not.toHaveAttribute('aria-label')
      expect(playControl()).toHaveAccessibleName('Pause')
    })

    it('keeps the app’s own aria-label on the PlayControl', async () => {
      await render(<Basic playControlProps={{ 'aria-label': 'Hold the partners' }} />)

      expect(playControl()).toHaveAccessibleName('Hold the partners')
    })

    it('renames the PlayControl with labels', async () => {
      await render(<Labels />)

      expect(playControl()).toHaveAccessibleName(GERMAN_LABELS.pause)
      await press(playControl())
      expect(playControl()).toHaveAccessibleName(GERMAN_LABELS.play)
    })

    it('gives the Viewport and the original Content no role and no ARIA', async () => {
      await render(<Basic />)

      expect(viewport().tagName).toBe('DIV')
      expect(ariaAttributes(viewport())).toEqual([])
      expect(ariaAttributes(original())).toEqual([])
    })

    it('renders the original as the Content’s element with data-index="0" and no data-copy', async () => {
      await render(<Basic />)

      expect(original().tagName).toBe('UL')
      expect(original()).toHaveAttribute('data-index', '0')
      expect(original()).not.toHaveAttribute('data-copy')
      expect(contents()[0]).toBe(original())
    })

    it.skipIf(!isJSDOM)(
      'draws no copies and sets animation-name none and --marquee-duration 0s before measurement',
      async () => {
        await render(<Basic />)

        expect(copies()).toHaveLength(0)
        expect(contents()).toHaveLength(1)
        expect(original().style.animationName).toBe('none')
        expect(cssVariable(viewport(), '--marquee-duration')).toBe('0s')
      },
    )

    it.each([
      {
        name: 'horizontal',
        Fixture: Basic,
        axis: 'overflowX',
        other: 'overflowY',
        direction: 'row',
      },
      {
        name: 'vertical',
        Fixture: Vertical,
        axis: 'overflowY',
        other: 'overflowX',
        direction: 'column',
      },
    ])(
      'lays out a $name Viewport inline: flex, clipped on its axis',
      async ({ Fixture, axis, other, direction }) => {
        await render(<Fixture />)

        const style = viewport().style as unknown as Record<string, string>
        expect(style.display).toBe('flex')
        expect(style.flexDirection).toBe(direction)
        expect(style[axis]).toBe('clip')
        expect(style[other]).toBe('visible')
      },
    )

    it('sets a zero minimum inline size on a horizontal Viewport and a zero minimum block size on a vertical one', async () => {
      const { unmount } = await render(<Basic />)
      expect(viewport().style.getPropertyValue('min-inline-size')).toMatch(/^0(px)?$/)
      unmount()

      await render(<Vertical />)
      expect(viewport().style.getPropertyValue('min-block-size')).toMatch(/^0(px)?$/)
    })

    it('gives the Content flex none, a max-content minimum size and backface-visibility hidden inline', async () => {
      await render(<Basic />)

      expect(original().style.flexGrow).toBe('0')
      expect(original().style.flexShrink).toBe('0')
      expect(original().style.getPropertyValue('min-inline-size')).toBe('max-content')
      expect(original().style.getPropertyValue('backface-visibility')).toBe('hidden')
    })

    it.each([
      { name: 'horizontal ltr', Fixture: Basic, translate: 'calc(-100% - var(--marquee-gap)) 0' },
      { name: 'horizontal rtl', Fixture: Rtl, translate: 'calc(100% + var(--marquee-gap)) 0' },
      { name: 'vertical', Fixture: Vertical, translate: '0 calc(-100% - var(--marquee-gap))' },
    ])('sets --marquee-translate for $name', async ({ Fixture, translate }) => {
      await render(<Fixture />)

      expect(cssVariable(viewport(), '--marquee-translate')).toBe(translate)
    })
  })

  describe('playback', () => {
    it('is playing at mount: data-playing on every part, no data-paused', async () => {
      await render(<Basic />)

      for (const part of parts()) {
        expect(part).toHaveAttribute('data-playing')
        expect(part).not.toHaveAttribute('data-paused')
      }
    })

    it('toggles playing with the PlayControl with reason trigger-press, its name following', async () => {
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)

      await press(playControl())
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press'])
      expect(playControl()).toHaveAccessibleName(PLAY)
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).not.toHaveAttribute('aria-pressed')

      await press(playControl())
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press', 'trigger-press'])
      expect(playControl()).toHaveAccessibleName(PAUSE)
      expect(root()).toHaveAttribute('data-playing')
    })

    it('keeps focus on the PlayControl pressed with Enter and Space', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onPlayingChange }} />)
      await act(async () => byTestId('before').focus())
      await user.keyboard('{Tab}')
      expect(playControl()).toHaveFocus()
      expect(values(onPlayingChange)).toEqual([false])

      await user.keyboard('{Enter}')
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange).at(-1)).toBe('trigger-press')
      expect(playControl()).toHaveFocus()

      await user.keyboard(' ')
      expect(values(onPlayingChange)).toEqual([false, true, false])
      expect(reasons(onPlayingChange).at(-1)).toBe('trigger-press')
      expect(playControl()).toHaveFocus()
      expect(playControl()).toHaveAccessibleName(PLAY)
    })

    it('holds on a mouse pointerenter without onPlayingChange and resumes on pointerleave', async () => {
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)
      expect(root()).not.toHaveAttribute('data-paused')

      await holdWithMouse(root())
      for (const part of parts()) {
        expect(part).toHaveAttribute('data-paused')
        expect(part).toHaveAttribute('data-playing')
      }
      expect(onPlayingChange).not.toHaveBeenCalled()

      await releaseMouse(root())
      expect(root()).not.toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('holds on a pen pointerenter', async () => {
      await render(<Basic />)

      await act(async () => {
        await fireEvent.pointerEnter(root(), { pointerType: 'pen' })
      })
      expect(root()).toHaveAttribute('data-paused')
    })

    it('does nothing on a touch pointerenter', async () => {
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)

      await act(async () => {
        await fireEvent.pointerEnter(root(), { pointerType: 'touch' })
      })
      expect(root()).not.toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it.each([
      { end: 'pointerup', fire: fireEvent.pointerUp },
      { end: 'pointercancel', fire: fireEvent.pointerCancel },
    ])('holds on a touch pointerdown until $end on the document', async ({ fire }) => {
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)

      await act(async () => {
        await fireEvent.pointerDown(links(original())[0], { pointerType: 'touch' })
      })
      expect(root()).toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')

      await act(async () => {
        await fire(document, { pointerType: 'touch' })
      })
      expect(root()).not.toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('stops with reason focus-in when keyboard focus enters the Root on the PlayControl; focus leaving starts nothing', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onPlayingChange }} />)
      await act(async () => byTestId('before').focus())
      expect(root()).toHaveAttribute('data-playing')

      await user.keyboard('{Tab}')
      expect(playControl()).toHaveFocus()
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['focus-in'])
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)

      await user.keyboard('{Shift>}{Tab}{/Shift}')
      expect(byTestId('before')).toHaveFocus()
      expect(values(onPlayingChange)).toEqual([false])
      expect(root()).not.toHaveAttribute('data-playing')
    })

    it('stops with reason focus-in when keyboard focus enters the Root on an item', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onPlayingChange }} />)
      await act(async () => byTestId('after').focus())
      expect(root()).toHaveAttribute('data-playing')

      await user.keyboard('{Shift>}{Tab}{/Shift}')
      expect(links(original())[3]).toHaveFocus()
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['focus-in'])
      expect(root()).not.toHaveAttribute('data-playing')
    })

    it('ignores keyboard focus and hover after the PlayControl started the motion', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onPlayingChange }} />)
      await act(async () => byTestId('before').focus())
      await user.keyboard('{Tab}')
      expect(values(onPlayingChange)).toEqual([false])

      await user.keyboard('{Enter}')
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['focus-in', 'trigger-press'])

      await holdWithMouse(root())
      expect(root()).not.toHaveAttribute('data-paused')
      await user.keyboard('{Shift>}{Tab}{/Shift}')
      await user.keyboard('{Tab}')
      await user.keyboard('{Tab}')
      expect(links(original())[0]).toHaveFocus()
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(root()).toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-paused')
    })

    it.skipIf(isJSDOM)('does not stop for focus brought by a pointer press', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onPlayingChange }} />)

      await user.click(playControl())
      expect(playControl()).toHaveFocus()
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press'])
    })

    it('plays and pauses through actionsRef with reason imperative-action', async () => {
      const onPlayingChange = vi.fn()
      const actionsRef: ActionsRef = { current: null }
      await render(<Actions actionsRef={actionsRef} rootProps={{ onPlayingChange }} />)

      await perform(() => actionsRef.current!.pause())
      expect(root()).not.toHaveAttribute('data-playing')
      await perform(() => actionsRef.current!.play())
      expect(root()).toHaveAttribute('data-playing')
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['imperative-action', 'imperative-action'])
    })

    it('keeps playing when the change is cancelled', async () => {
      const onPlayingChange = vi.fn((_playing: boolean, details: any) => details.cancel())
      await render(<Basic rootProps={{ onPlayingChange }} />)

      await press(playControl())
      expect(values(onPlayingChange)).toEqual([false])
      expect(root()).toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PAUSE)
    })

    it('stays as a controlled playing says when the app never updates it', async () => {
      const onPlayingChange = vi.fn()
      await render(<Controlled frozen onPlayingChange={onPlayingChange} />)

      await press(playControl())
      expect(values(onPlayingChange)).toEqual([false])
      expect(root()).toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PAUSE)
    })

    it('follows a controlled playing set from outside', async () => {
      const onPlayingChange = vi.fn()
      await render(<Controlled onPlayingChange={onPlayingChange} />)
      expect(root()).toHaveAttribute('data-playing')

      await press(byTestId('toggle-outside'))
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('starts paused with defaultPlaying false', async () => {
      await render(<Basic rootProps={{ defaultPlaying: false }} />)

      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)
    })

    it('keeps each Root’s playing its own', async () => {
      await render(<Two />)

      await press(playControl())
      expect(root()).not.toHaveAttribute('data-playing')
      expect(root('-2')).toHaveAttribute('data-playing')
      expect(playControl('-2')).toHaveAccessibleName(PAUSE)
    })
  })

  describe('reduced motion', () => {
    it('starts an uncontrolled Root paused under reduced motion at mount, data-reduced-motion on every part, and a press starts it', async () => {
      stubReducedMotion(true)
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)

      expect(root()).not.toHaveAttribute('data-playing')
      for (const part of parts()) {
        expect(part).toHaveAttribute('data-reduced-motion')
      }
      expect(playControl()).toHaveAccessibleName(PLAY)

      await press(playControl())
      expect(values(onPlayingChange).at(-1)).toBe(true)
      expect(reasons(onPlayingChange).at(-1)).toBe('trigger-press')
      expect(root()).toHaveAttribute('data-playing')
      expect(root()).toHaveAttribute('data-reduced-motion')
      expect(playControl()).toHaveAccessibleName(PAUSE)
    })

    it('calls a controlled Root’s onPlayingChange(false) with reason initial under reduced motion at mount', async () => {
      stubReducedMotion(true)
      const onPlayingChange = vi.fn()
      await render(<Controlled onPlayingChange={onPlayingChange} />)

      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['initial'])
      expect(root()).not.toHaveAttribute('data-playing')
    })

    it('plays without data-reduced-motion when the query does not match', async () => {
      stubReducedMotion(false)
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)

      expect(root()).toHaveAttribute('data-playing')
      for (const part of parts()) {
        expect(part).not.toHaveAttribute('data-reduced-motion')
      }
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('stops with reason reduced-motion when reduce turns on while mounted', async () => {
      stubReducedMotion(false)
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)
      expect(root()).toHaveAttribute('data-playing')

      await setReducedMotion(true)
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['reduced-motion'])
      expect(root()).not.toHaveAttribute('data-playing')
      expect(root()).toHaveAttribute('data-reduced-motion')
      expect(playControl()).toHaveAccessibleName(PLAY)
    })

    it('starts nothing when reduce turns off', async () => {
      stubReducedMotion(true)
      const onPlayingChange = vi.fn()
      await render(<Basic rootProps={{ onPlayingChange }} />)
      expect(root()).not.toHaveAttribute('data-playing')

      await setReducedMotion(false)
      expect(root()).not.toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-reduced-motion')
      expect(onPlayingChange).not.toHaveBeenCalled()
    })
  })

  describe('data attributes and state', () => {
    it('sets data-orientation="horizontal" on every part by default', async () => {
      await render(<Basic />)

      for (const part of parts()) {
        expect(part).toHaveAttribute('data-orientation', 'horizontal')
        expect(part).not.toHaveAttribute('data-reverse')
      }
    })

    it('sets data-orientation="vertical" on every part with orientation vertical', async () => {
      await render(<Vertical />)

      for (const part of parts()) {
        expect(part).toHaveAttribute('data-orientation', 'vertical')
      }
    })

    it('sets data-reverse on every part with reverse', async () => {
      await render(<Reverse />)

      for (const part of parts()) {
        expect(part).toHaveAttribute('data-reverse')
      }
    })

    it('passes the state to every part’s className function', async () => {
      await render(
        <Basic
          rootProps={{ className: stateClass }}
          playControlProps={{ className: stateClass }}
          viewportProps={{ className: stateClass }}
          contentProps={{ className: stateClass }}
        />,
      )
      const expected =
        'playing-true paused-false orientation-horizontal reverse-false completed-false reducedMotion-false'

      for (const part of parts()) {
        expect(part.className).toBe(expected)
      }
      await holdWithMouse(root())
      expect(original().className).toBe(expected.replace('paused-false', 'paused-true'))
      await press(playControl())
      expect(root().className).toContain('playing-false')
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it('warns once after a tick when no PlayControl is mounted', async () => {
      await expect(async () => {
        await render(<NoControl />)
        await flushWarnings()
      }).toWarnDev('PlayControl')

      await expect(async () => {
        await tick(1000)
      }).not.toWarnDev()
    })

    it('does not warn without a PlayControl when playing is controlled', async () => {
      await expect(async () => {
        await render(<Controlled control={false} />)
        await flushWarnings()
      }).not.toWarnDev()
    })

    it('does not warn without a PlayControl when the run lasts five seconds or less', async () => {
      await expect(async () => {
        await render(<NoControl rootProps={{ loopCount: 1, speed: 1000 }} />)
        await flushWarnings()
      }).not.toWarnDev()
    })

    it('does not warn for Basic', async () => {
      await expect(async () => {
        await render(<Basic />)
        await flushWarnings()
      }).not.toWarnDev()
    })

    it.each([
      {
        name: 'a PlayControl after the Viewport',
        Fixture: ControlAfter,
        props: {},
        message: /PlayControl/,
      },
      {
        name: 'a vertical Viewport with no block size',
        Fixture: VerticalNoSize,
        props: {},
        message: /vertical/i,
      },
      { name: 'an id inside the copied content', Fixture: WithIds, props: {}, message: /\bid\b/ },
      {
        name: 'a speed of 0',
        Fixture: Basic,
        props: { rootProps: { speed: 0 } },
        message: /speed/,
      },
      {
        name: 'a loopCount of -1',
        Fixture: Basic,
        props: { rootProps: { loopCount: -1 } },
        message: /loopCount/,
      },
    ])('warns once for $name', async ({ Fixture, props, message }) => {
      await expect(async () => {
        await render(<Fixture {...props} />)
        await flushWarnings()
      }).toWarnDev(message)
    })
  })

  describe('server rendering and hydration', () => {
    it('renders the Root, the named PlayControl, the Viewport and the original only, with animation-name none and --marquee-duration 0s', async () => {
      const { container } = await renderToString(<Basic />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(server('root')).toHaveAttribute('role', 'marquee')
      expect(server('root')).toHaveAttribute('aria-live', 'off')
      expect(server('play-control')).toHaveAttribute('aria-label', PAUSE)
      expect(cssVariable(server('viewport'), '--marquee-duration')).toBe('0s')
      const serverContents =
        server('viewport').querySelectorAll<HTMLElement>(':scope > [data-index]')
      expect(serverContents).toHaveLength(1)
      expect(serverContents[0]).toHaveAttribute('data-index', '0')
      expect(serverContents[0].style.animationName).toBe('none')
      expect(container.querySelector('[data-copy]')).toBe(null)
    })

    it('hydrates without a mismatch', async () => {
      const { hydrate } = await renderToString(<Basic />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(root()).toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PAUSE)
    })

    it('names the PlayControl "Start scrolling" under reduced motion only after hydration', async () => {
      stubReducedMotion(true)
      const { container, hydrate } = await renderToString(<Basic />)
      expect(container.querySelector('[data-testid="play-control"]')).toHaveAttribute(
        'aria-label',
        PAUSE,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(playControl()).toHaveAccessibleName(PLAY)
      expect(root()).not.toHaveAttribute('data-playing')
    })
  })

  describe('ids resolve to the original', () => {
    it('resolves an aria-labelledby inside an item to the original’s element', async () => {
      await expect(async () => {
        await render(<WithIds />)
        if (!isJSDOM) {
          await untilMeasured()
        }
        await realWait(20)
      }).toWarnDev(/\bid\b/)

      const named = links(original())[0]
      expect(original().contains(document.getElementById('partner-name'))).toBe(true)
      expect(named).toHaveAccessibleName('Acme')
      expect(screen.getByRole('link', { name: 'Acme' })).toBe(named)
    })
  })

  describe('unmount', () => {
    describe('with fake timers', () => {
      useWarningClock()

      it('fires no warning after unmount', async () => {
        const { unmount } = await render(<NoControl />)
        unmount()

        await expect(async () => {
          await tick(1000)
        }).not.toWarnDev()
      })
    })

    it('works in Strict Mode', async () => {
      await render(
        <React.StrictMode>
          <Basic />
        </React.StrictMode>,
      )

      expect(root()).toHaveAttribute('data-playing')
      await press(playControl())
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)
    })

    it.skipIf(isJSDOM)('measures, draws copies and moves in Strict Mode', async () => {
      await render(
        <React.StrictMode>
          <Basic />
        </React.StrictMode>,
      )

      await untilCopies(2)
      expect(animationOf(original()).playState).toBe('running')
    })

    it.skipIf(isJSDOM)('calls no onLoopComplete or onComplete after unmount', async () => {
      const onLoopComplete = vi.fn()
      const onComplete = vi.fn()
      const { unmount } = await render(<Finite rootProps={{ onLoopComplete, onComplete }} />)
      await untilMeasured()
      unmount()

      await realWait(900)
      expect(onLoopComplete).not.toHaveBeenCalled()
      expect(onComplete).not.toHaveBeenCalled()
    })
  })

  describe.skipIf(isJSDOM)('copies fill', () => {
    it('draws ceil(400 / 336) = 2 copies, aria-hidden, data-copy, data-index 1 and 2, and reads the gap', async () => {
      await render(<Basic />)

      await untilCopies(2)
      copies().forEach((copy, index) => {
        expect(copy.tagName).toBe('UL')
        expect(copy).toHaveAttribute('aria-hidden', 'true')
        expect(copy).toHaveAttribute('data-copy')
        expect(copy).toHaveAttribute('data-index', String(index + 1))
        expect(copy).not.toHaveAttribute('role')
      })
      expect(cssVariable(viewport(), '--marquee-gap')).toBe(`${GAP}px`)
    })

    it.each([
      { size: 800, expected: 3 },
      { size: 200, expected: 1 },
    ])('draws $expected copies in a Viewport resized to $size px', async ({ size, expected }) => {
      const { setProps } = await render(<Basic />)
      await untilCopies(2)

      await setProps({ viewportSize: size })
      await untilCopies(expected)
    })

    it('draws 1 copy of content wider than the Viewport', async () => {
      await render(<Wide />)

      await untilCopies(1)
    })

    it('stops at 50 copies and warns once', async () => {
      await expect(async () => {
        await render(<Tiny />)
        await untilCopies(50)
        await realWait(20)
      }).toWarnDev(/50/)

      expect(copies()).toHaveLength(50)
    })
  })

  describe.skipIf(isJSDOM)('content grows', () => {
    it('re-measures when an item is added: the copy count, --marquee-duration and the copies’ items follow', async () => {
      const { setProps } = await render(<Basic />)
      await untilCopies(2)
      expect(durationSeconds()).toBeCloseTo(BASIC_PITCH / SPEED, 2)

      await setProps({ count: 5 })
      await untilCopies(Math.ceil(400 / pitch(5)))
      expect(durationSeconds()).toBeCloseTo(pitch(5) / SPEED, 2)
      for (const copy of copies()) {
        expect(copy.querySelectorAll('li')).toHaveLength(5)
      }
    })
  })

  describe.skipIf(isJSDOM)('copies hidden', () => {
    it('sets tabindex="-1" on every tabbable element of a copy and leaves the original’s tabindex="0"', async () => {
      await render(<Basic firstTabIndex={0} />)
      await untilCopies(2)

      expect(links(original())[0]).toHaveAttribute('tabindex', '0')
      for (const link of links(original()).slice(1)) {
        expect(link).not.toHaveAttribute('tabindex')
      }
      for (const copy of copies()) {
        for (const link of links(copy)) {
          expect(link).toHaveAttribute('tabindex', '-1')
        }
      }
    })

    it('sets tabindex="-1" in every copy on a tabbable element added to the original later', async () => {
      const { setProps } = await render(<Basic />)
      await untilCopies(2)

      await setProps({ extraButton: true })
      await frames(3)
      expect(original().querySelector('button')).not.toHaveAttribute('tabindex')
      for (const copy of copies()) {
        expect(copy.querySelector('button')).toHaveAttribute('tabindex', '-1')
      }
    })

    it('walks the original’s four links with Tab and leaves the Root on the fifth', async () => {
      const { user } = await render(<Basic />)
      await untilCopies(2)
      await act(async () => playControl().focus())

      for (const link of links(original())) {
        await user.keyboard('{Tab}')
        expect(link).toHaveFocus()
      }
      await user.keyboard('{Tab}')
      expect(byTestId('after')).toHaveFocus()
    })

    it('takes the copies out of the Tab order once an inert ancestor is removed', async () => {
      const { user } = await render(<InsideInert />)
      await untilCopies(2)
      expect(byTestId('inert-wrapper')).toHaveAttribute('inert')

      await act(async () => byTestId('inert-wrapper').removeAttribute('inert'))
      await frames(3)
      expect(byTestId('inert-wrapper')).not.toHaveAttribute('inert')

      for (const copy of copies()) {
        const focusables = copy.querySelectorAll('a[href], button, input, [tabindex]')
        expect(focusables.length).toBeGreaterThan(0)
        for (const element of Array.from(focusables)) {
          expect(element).toHaveAttribute('tabindex', '-1')
        }
      }
      await act(async () => playControl().focus())
      for (const link of links(original())) {
        await user.keyboard('{Tab}')
        expect(link).toHaveFocus()
      }
      await user.keyboard('{Tab}')
      expect(byTestId('after')).toHaveFocus()
    })
  })

  describe.skipIf(isJSDOM)('copies clickable', () => {
    it('lets a click at the centre of a copy’s link reach it', async () => {
      await render(<Basic />)
      await untilCopies(2)
      await holdWithMouse(root())
      await frames(2)

      const link = links(copies()[0])[0]
      const box = link.getBoundingClientRect()
      const frame = viewport().getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(frame.left)
      expect(box.right).toBeLessThanOrEqual(frame.right)
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      expect(link.contains(hit)).toBe(true)
      expect(await clickLands(link)).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('copies own nodes', () => {
    it('gives each copy its own elements', async () => {
      await render(<Basic />)
      await untilCopies(2)

      const items = contents().flatMap((element) => Array.from(element.querySelectorAll('li')))
      expect(new Set(items).size).toBe(12)
      for (const element of contents()) {
        expect(element.querySelectorAll(':scope > li')).toHaveLength(4)
      }
    })
  })

  describe.skipIf(isJSDOM)('motion', () => {
    it('runs base-ui-marquee, linear, for 336 / 50 = 6.72 s once measured', async () => {
      await render(<Basic />)
      await untilMeasured()

      const animation = animationOf(original())
      expect(animation.animationName).toBe('base-ui-marquee')
      expect(animation.playState).toBe('running')
      expect(getComputedStyle(original()).animationTimingFunction).toBe('linear')
      expect(Number(animation.effect!.getComputedTiming().duration)).toBeCloseTo(
        (BASIC_PITCH / SPEED) * 1000,
        0,
      )
      expect(animation.effect!.getComputedTiming().iterations).toBe(Infinity)
    })

    it('moves toward the inline start by 10 px ± 2 over 200 ms', async () => {
      await render(<Basic />)
      await untilMeasured()

      const from = Number(animationOf(original()).currentTime)
      const before = drawnOffset(original())
      await untilAnimationTime(original(), from, 200)
      const elapsed = Number(animationOf(original()).currentTime) - from
      const moved = before - drawnOffset(original())

      expect(moved).toBeGreaterThan(0)
      expect(Math.abs(moved - (elapsed * SPEED) / 1000)).toBeLessThanOrEqual(2)
      expect(Math.abs(moved - 10)).toBeLessThanOrEqual(2 + ((elapsed - 200) * SPEED) / 1000)
    })

    it('holds still while hovered and resumes from the same position', async () => {
      await render(<Basic />)
      await untilMeasured()

      await holdWithMouse(root())
      await frames(2)
      const held = drawnOffset(original())
      await realWait(200)
      expect(animationOf(original()).playState).toBe('paused')
      expect(Math.abs(drawnOffset(original()) - held)).toBeLessThanOrEqual(0.5)

      await releaseMouse(root())
      const from = Number(animationOf(original()).currentTime)
      await untilAnimationTime(original(), from, 200)
      const elapsed = Number(animationOf(original()).currentTime) - from
      expect(
        Math.abs(held - drawnOffset(original()) - (elapsed * SPEED) / 1000),
      ).toBeLessThanOrEqual(2)
    })
  })

  describe.skipIf(isJSDOM)('copies in step', () => {
    it('keeps every Content’s currentTime within 1 ms, after mount and after a resize adds a copy', async () => {
      const { setProps } = await render(<Basic />)
      await untilCopies(2)
      expect(spread(currentTimes())).toBeLessThanOrEqual(1)

      await setProps({ viewportSize: 800 })
      await untilCopies(3)
      expect(spread(currentTimes())).toBeLessThanOrEqual(1)
    })
  })

  describe.skipIf(isJSDOM)('no jump', () => {
    it.each([
      {
        name: 'resize',
        change: { viewportSize: 800 },
        applied: () => copies().length === 3,
      },
      {
        name: 'speed',
        change: { rootProps: { speed: 100 } },
        applied: () => Math.abs(durationSeconds() - BASIC_PITCH / 100) < 0.01,
      },
      {
        name: 'reverse',
        change: { rootProps: { reverse: true } },
        applied: () => original().style.animationDirection === 'reverse',
      },
    ])(
      'keeps the drawn offset within 2 px across a $name, the copies in step',
      async ({ change, applied }) => {
        const { setProps } = await render(<Basic />)
        await untilCopies(2)
        await realWait(500)
        await holdWithMouse(root())
        await frames(2)
        const before = drawnOffset(original())
        expect(before).toBeLessThan(-10)

        await setProps(change)
        await until(applied)
        expect(applied()).toBe(true)
        await frames(2)

        expect(Math.abs(drawnOffset(original()) - before)).toBeLessThanOrEqual(2)
        expect(spread(currentTimes())).toBeLessThanOrEqual(1)
      },
    )
  })

  describe.skipIf(isJSDOM)('direction', () => {
    it('moves right in rtl, toward the inline start, with the copies on the left', async () => {
      await render(<Rtl />)
      await untilCopies(2)

      const from = Number(animationOf(original()).currentTime)
      const before = original().getBoundingClientRect().right
      await untilAnimationTime(original(), from, 200)
      expect(original().getBoundingClientRect().right - before).toBeGreaterThan(5)
      const start = original().getBoundingClientRect().left
      for (const copy of copies()) {
        expect(copy.getBoundingClientRect().right).toBeLessThanOrEqual(start - GAP + 1)
      }
    })

    it.each([
      { name: 'Basic moves left', Fixture: Basic, vertical: false, sign: -1 },
      { name: 'Reverse moves right', Fixture: Reverse, vertical: false, sign: 1 },
      { name: 'Vertical moves up', Fixture: Vertical, vertical: true, sign: -1 },
      {
        name: 'Vertical with reverse moves down',
        Fixture: (props: any) => <Vertical {...props} rootProps={{ reverse: true }} />,
        vertical: true,
        sign: 1,
      },
    ])('$name', async ({ Fixture, vertical, sign }) => {
      await render(<Fixture />)
      await untilMeasured()

      const from = Number(animationOf(original()).currentTime)
      const before = drawnOffset(original(), vertical)
      await untilAnimationTime(original(), from, 200)
      expect(sign * (drawnOffset(original(), vertical) - before)).toBeGreaterThan(5)
    })
  })

  describe.skipIf(isJSDOM)('seam covered', () => {
    it('keeps the pitch exact and the Viewport covered on every frame across a loop boundary', async () => {
      await render(<Basic />)
      await untilMeasured()
      const duration = (BASIC_PITCH / SPEED) * 1000

      seek(duration - 50)
      const errors: string[] = []
      let crossed = false
      for (let frame = 0; frame < 12; frame += 1) {
        await nextFrame()
        crossed ||= Number(animationOf(original()).currentTime) >= duration
        errors.push(...seamErrors(duration))
      }
      expect(crossed).toBe(true)
      expect(errors).toEqual([])
    })
  })

  describe.skipIf(isJSDOM)('loops and completion', () => {
    it('calls onLoopComplete with 1 and 2, then onPlayingChange(false) with reason complete, then onComplete once', async () => {
      const log: string[] = []
      await render(
        <Finite
          rootProps={{
            onLoopComplete: (count: number) => log.push(`loop ${count}`),
            onPlayingChange: (playing: boolean, details: any) =>
              log.push(`playing ${playing} ${details.reason}`),
            onComplete: () => log.push('complete'),
          }}
        />,
      )
      await untilMeasured()

      await until(() => log.includes('complete'))
      await frames(5)
      expect(log).toEqual(['loop 1', 'loop 2', 'playing false complete', 'complete'])
      for (const part of parts()) {
        expect(part).toHaveAttribute('data-completed')
        expect(part).not.toHaveAttribute('data-playing')
      }
      expect(playControl()).toHaveAccessibleName(PLAY)
    })

    it('calls no onLoopComplete while held across a boundary', async () => {
      const onLoopComplete = vi.fn()
      await render(<Finite rootProps={{ loopCount: 5, onLoopComplete }} />)
      await untilMeasured()

      await holdWithMouse(root())
      await realWait(800)
      expect(onLoopComplete).not.toHaveBeenCalled()

      await releaseMouse(root())
      await realWait(800)
      expect(onLoopComplete).toHaveBeenCalled()
    })

    it('restarts at position 0 on a PlayControl press after completion, hover then ignored', async () => {
      const onComplete = vi.fn()
      await render(<Finite rootProps={{ onComplete }} />)
      await untilMeasured()
      await until(() => onComplete.mock.calls.length > 0)
      expect(root()).toHaveAttribute('data-completed')

      await press(playControl())
      await frames(2)
      expect(root()).toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-completed')
      expect(Number(animationOf(original()).currentTime)).toBeLessThan(100)
      await holdWithMouse(root())
      expect(root()).not.toHaveAttribute('data-paused')
    })

    it('restarts at position 0 with actionsRef.restart() after completion', async () => {
      const onComplete = vi.fn()
      const actionsRef: ActionsRef = { current: null }
      await render(
        <Actions actionsRef={actionsRef} rootProps={{ loopCount: 2, speed: 1000, onComplete }} />,
      )
      await untilMeasured()
      await until(() => onComplete.mock.calls.length > 0)
      expect(root()).toHaveAttribute('data-completed')

      await perform(() => actionsRef.current!.restart())
      await frames(2)
      expect(root()).toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-completed')
      expect(Number(animationOf(original()).currentTime)).toBeLessThan(100)
    })

    it('seeks every Content to 0 with actionsRef.restart() mid-run', async () => {
      const actionsRef: ActionsRef = { current: null }
      await render(<Actions actionsRef={actionsRef} />)
      await untilCopies(2)
      await realWait(500)
      expect(Number(animationOf(original()).currentTime)).toBeGreaterThan(300)

      await perform(() => actionsRef.current!.restart())
      await frames(2)
      expect(Number(animationOf(original()).currentTime)).toBeLessThan(100)
      expect(spread(currentTimes())).toBeLessThanOrEqual(1)
    })
  })

  describe.skipIf(isJSDOM)('overflow only', () => {
    it('draws no copies and no motion while the content fits; the PlayControl is aria-disabled, focusable, and its press changes nothing', async () => {
      const onPlayingChange = vi.fn()
      await render(<FitsOverflowOnly rootProps={{ onPlayingChange }} />)
      await frames(10)

      expect(copies()).toHaveLength(0)
      expect(original().getAnimations()).toHaveLength(0)
      for (const part of parts()) {
        expect(part).not.toHaveAttribute('data-overflowing')
      }
      expect(playControl()).toHaveAttribute('aria-disabled', 'true')
      await press(playControl())
      expect(onPlayingChange).not.toHaveBeenCalled()
      await act(async () => playControl().focus())
      expect(playControl()).toHaveFocus()
    })

    it('draws copies and moves once the content grows past the Viewport', async () => {
      const { setProps } = await render(<FitsOverflowOnly />)
      await frames(10)
      expect(copies()).toHaveLength(0)

      await setProps({ count: 8 })
      await untilCopies(1)
      expect(animationOf(original()).playState).toBe('running')
      for (const part of parts()) {
        expect(part).toHaveAttribute('data-overflowing')
      }
      expect(playControl()).not.toHaveAttribute('aria-disabled')
    })

    it('sets data-overflowing on every part of content that overflows from mount', async () => {
      await render(<OverflowsOverflowOnly />)
      await untilCopies(1)

      for (const part of parts()) {
        expect(part).toHaveAttribute('data-overflowing')
      }
    })
  })

  describe.skipIf(isJSDOM)('focus reveal', () => {
    it('brings a focused item outside the Viewport fully inside, without scrolling the Viewport', async () => {
      await render(<Basic />)
      await untilCopies(2)
      await press(playControl())
      expect(root()).not.toHaveAttribute('data-playing')

      seek((200 / BASIC_PITCH) * (BASIC_PITCH / SPEED) * 1000)
      await frames(2)
      const third = links(original())[2]
      const frame = viewport().getBoundingClientRect()
      expect(third.getBoundingClientRect().left).toBeLessThan(frame.left)

      await act(async () => third.focus())
      await frames(3)
      const box = third.getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(frame.left - 0.5)
      expect(box.right).toBeLessThanOrEqual(frame.right + 0.5)
      expect(viewport().scrollLeft).toBe(0)
      expect(spread(currentTimes())).toBeLessThanOrEqual(1)
    })
  })

  describe.skipIf(isJSDOM)('inside a popup', () => {
    it('closes a Popover holding a running Marquee without waiting for it: its animations are infinite and end with the popup', async () => {
      await render(<InPopover />)
      await untilMeasured()
      const popup = byTestId('popover')
      const animations = contents().map(animationOf)
      expect(animations).toHaveLength(3)
      for (const animation of animations) {
        expect(animation.playState).toBe('running')
        expect(animation.effect!.getComputedTiming().iterations).toBe(Infinity)
      }
      const inPopup = popup.getAnimations({ subtree: true })
      for (const animation of animations) {
        expect(inPopup).toContain(animation)
      }

      await press(byTestId('popover-trigger'))
      await until(() => screen.queryByTestId('popover') === null, 60)
      expect(screen.queryByTestId('popover')).toBe(null)
      for (const animation of animations) {
        expect(animation.playState).toBe('idle')
      }
      expect(
        document
          .getAnimations()
          .filter((animation) => (animation as CSSAnimation).animationName === 'base-ui-marquee'),
      ).toEqual([])
    })
  })

  describe.skipIf(isJSDOM)('off screen', () => {
    it('keeps the timeline running while scrolled out of view', async () => {
      await render(
        <div data-testid="scroller" style={{ height: '120px', overflow: 'auto' }}>
          <Basic />
          <div style={{ height: '2000px' }} />
        </div>,
      )
      await untilMeasured()
      const scroller = byTestId('scroller')

      const from = Number(animationOf(original()).currentTime)
      const startedAt = performance.now()
      scroller.scrollTop = 1500
      await realWait(500)
      scroller.scrollTop = 0
      await nextFrame()
      const advanced = Number(animationOf(original()).currentTime) - from
      const elapsed = performance.now() - startedAt

      expect(advanced).toBeGreaterThanOrEqual(450)
      expect(Math.abs(advanced - elapsed)).toBeLessThanOrEqual(50)
    })
  })

  describe.skipIf(isJSDOM)('main thread busy', () => {
    it('advances currentTime by 300 ms across a 300 ms synchronous loop', async () => {
      await render(<Basic />)
      await untilMeasured()

      const from = Number(animationOf(original()).currentTime)
      const startedAt = performance.now()
      while (performance.now() - startedAt < 300) {
        Math.sqrt(startedAt)
      }
      await nextFrame()

      expect(Number(animationOf(original()).currentTime) - from).toBeGreaterThanOrEqual(280)
    })
  })
})
