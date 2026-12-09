import { afterEach, describe, expect, it, vi } from 'vitest'
import { Carousel } from '@base-ui/react/carousel'
import { createRenderer, enterWithMouse, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  SINGLE,
  TestCarousel,
  autoplayControl,
  next,
  reasons,
  root,
  setPageHidden,
  slide,
  stubReducedMotion,
  tick,
  untilMeasured,
  useRotationTimers,
  values,
  viewport,
} from './fixtures'

/**
 * Rotation: `autoplay`, `autoplayInterval`, the `playing` pair and Carousel.AutoplayControl, with
 * the APG's stop and hold rules. Decisions 7, 8, 9, 12, 13 and 19 of `docs/design/log/carousel.md`;
 * 5.2, 5.5 (Rotation) and 5.10 of `carousel-research.md`.
 *
 * Held (`data-paused`, timer frozen, `playing` unchanged): the pointer over the Root, a hidden page.
 * Stopped (`playing` false until the control is pressed): keyboard focus entering the Root, any
 * user navigation. jsdom counts every focus as focus-visible, so the jsdom tests press the control
 * with a click event that moves no focus, or with the keyboard.
 */

const INTERVAL = 5000

function Autoplay(props: { rootProps?: Record<string, any>; count?: number; control?: boolean }) {
  const { rootProps = {}, count = 3, control = true } = props
  return (
    <TestCarousel
      around
      count={count}
      autoplayControl={control}
      rootProps={{ autoplay: true, scrollBehavior: 'instant', ...rootProps }}
    />
  )
}

describe('Carousel autoplay', () => {
  const { render } = createRenderer()

  afterEach(async () => {
    vi.unstubAllGlobals()
    await setPageHidden(null)
  })

  describe('<Carousel.AutoplayControl />', () => {
    it('is not rendered without autoplay', async () => {
      await render(<TestCarousel autoplayControl />)
      expect(screen.queryByTestId('autoplay-control')).toBe(null)
    })

    it('is a button named "Stop automatic slide show" while rotating, without aria-pressed', async () => {
      await render(<Autoplay />)
      expect(autoplayControl().tagName).toBe('BUTTON')
      expect(autoplayControl()).toHaveAttribute('type', 'button')
      expect(screen.getByRole('button', { name: 'Stop automatic slide show' })).toBe(
        autoplayControl(),
      )
      expect(autoplayControl()).not.toHaveAttribute('aria-pressed')
      expect(autoplayControl()).toHaveAttribute('aria-controls', viewport().id)
      expect(autoplayControl()).toHaveAttribute('data-playing')
      expect(root()).toHaveAttribute('data-playing')
    })

    it('stops and restarts rotation when pressed, with reason autoplay-press, switching its name', async () => {
      const onPlayingChange = vi.fn()
      await render(<Autoplay rootProps={{ onPlayingChange }} />)
      await fireEvent.click(autoplayControl())
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['autoplay-press'])
      expect(autoplayControl()).toHaveAccessibleName('Start automatic slide show')
      expect(autoplayControl()).not.toHaveAttribute('aria-pressed')
      expect(autoplayControl()).not.toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-playing')

      await fireEvent.click(autoplayControl())
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['autoplay-press', 'autoplay-press'])
      expect(autoplayControl()).toHaveAccessibleName('Stop automatic slide show')
      expect(root()).toHaveAttribute('data-playing')
    })

    it('keeps the name its text gives it', async () => {
      await render(
        <Carousel.Root aria-label="Featured" autoplay>
          <Carousel.AutoplayControl data-testid="autoplay-control">Pause</Carousel.AutoplayControl>
          <Carousel.Viewport>
            <Carousel.Slide>One</Carousel.Slide>
            <Carousel.Slide>Two</Carousel.Slide>
          </Carousel.Viewport>
        </Carousel.Root>,
      )
      expect(autoplayControl()).toHaveAccessibleName('Pause')
    })

    it('warns in development when autoplay is on and no AutoplayControl is rendered', async () => {
      await expect(async () => {
        await render(<Autoplay control={false} />)
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('AutoplayControl')
    })

    it('does not warn when the AutoplayControl is rendered', async () => {
      await expect(async () => {
        await render(<Autoplay />)
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).not.toWarnDev()
    })
  })

  describe('live region', () => {
    it('makes the Viewport aria-live="off" while rotating and "polite" once stopped', async () => {
      await render(<Autoplay />)
      expect(viewport()).toHaveAttribute('aria-live', 'off')
      await fireEvent.click(autoplayControl())
      expect(viewport()).toHaveAttribute('aria-live', 'polite')
      await fireEvent.click(autoplayControl())
      expect(viewport()).toHaveAttribute('aria-live', 'off')
    })
  })

  describe('initial state', () => {
    it('starts stopped with defaultPlaying={false}', async () => {
      await render(<Autoplay rootProps={{ defaultPlaying: false }} />)
      expect(root()).not.toHaveAttribute('data-playing')
      expect(autoplayControl()).toHaveAccessibleName('Start automatic slide show')
      expect(viewport()).toHaveAttribute('aria-live', 'polite')
    })

    it.each([
      { name: 'starts stopped under reduced motion', reduce: true },
      { name: 'starts rotating without reduced motion', reduce: false },
    ])('$name', async ({ reduce }) => {
      stubReducedMotion(reduce)
      await render(<Autoplay />)
      expect(root().hasAttribute('data-playing')).toBe(!reduce)
      expect(autoplayControl()).toHaveAccessibleName(
        reduce ? 'Start automatic slide show' : 'Stop automatic slide show',
      )
      expect(viewport()).toHaveAttribute('aria-live', reduce ? 'polite' : 'off')
    })

    it('follows a controlled playing', async () => {
      const onPlayingChange = vi.fn()
      const { setProps } = await render(
        <Autoplay rootProps={{ playing: false, onPlayingChange }} />,
      )
      expect(root()).not.toHaveAttribute('data-playing')
      await fireEvent.click(autoplayControl())
      expect(values(onPlayingChange)).toEqual([true])
      expect(root()).not.toHaveAttribute('data-playing')
      await setProps({ rootProps: { playing: true, onPlayingChange } })
      expect(root()).toHaveAttribute('data-playing')
    })
  })

  describe('holds and stops', () => {
    it('hover holds rotation: data-paused, playing unchanged, released on leave', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Autoplay rootProps={{ onPlayingChange }} />)
      expect(root()).not.toHaveAttribute('data-paused')
      await user.hover(root())
      expect(root()).toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')
      expect(onPlayingChange).not.toHaveBeenCalled()
      await user.unhover(root())
      expect(root()).not.toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('a hidden page holds rotation until it is visible again', async () => {
      const onPlayingChange = vi.fn()
      await render(<Autoplay rootProps={{ onPlayingChange }} />)
      expect(root()).not.toHaveAttribute('data-paused')
      await setPageHidden(true)
      expect(root()).toHaveAttribute('data-paused')
      expect(root()).toHaveAttribute('data-playing')
      await setPageHidden(false)
      expect(root()).not.toHaveAttribute('data-paused')
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('keyboard focus entering the Root stops rotation with reason focus-in; focus leaving does not restart it', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Autoplay rootProps={{ onPlayingChange }} />)
      await act(async () => screen.getByTestId('before').focus())
      expect(root()).toHaveAttribute('data-playing')

      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(autoplayControl())
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['focus-in'])
      expect(root()).not.toHaveAttribute('data-playing')
      expect(autoplayControl()).toHaveAccessibleName('Start automatic slide show')

      await user.keyboard('{Shift>}{Tab}{/Shift}')
      expect(document.activeElement).toBe(screen.getByTestId('before'))
      expect(values(onPlayingChange)).toEqual([false])
      expect(root()).not.toHaveAttribute('data-playing')
    })

    it('after the AutoplayControl restarts rotation, hover and focus no longer hold or stop it', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Autoplay rootProps={{ onPlayingChange }} />)
      await act(async () => screen.getByTestId('before').focus())
      await user.keyboard('{Tab}')
      expect(values(onPlayingChange)).toEqual([false])

      await user.keyboard('{Enter}')
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['focus-in', 'autoplay-press'])
      expect(root()).toHaveAttribute('data-playing')

      await user.hover(root())
      expect(root()).not.toHaveAttribute('data-paused')
      await user.keyboard('{Shift>}{Tab}{/Shift}')
      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(autoplayControl())
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(root()).toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-paused')
    })

    it('actionsRef stop() and play() change playing with reason imperative-action', async () => {
      const onPlayingChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Autoplay rootProps={{ onPlayingChange, actionsRef }} />)
      await act(async () => {
        actionsRef.current.stop()
      })
      expect(root()).not.toHaveAttribute('data-playing')
      await act(async () => {
        actionsRef.current.play()
      })
      expect(root()).toHaveAttribute('data-playing')
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['imperative-action', 'imperative-action'])
    })
  })

  describe.skipIf(isJSDOM)('user navigation', () => {
    it('a pointer press on Next stops rotation with reason next-press', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Autoplay rootProps={{ onPlayingChange }} />)
      await untilMeasured()
      expect(root()).toHaveAttribute('data-playing')
      await user.click(next())
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['next-press'])
      expect(root()).not.toHaveAttribute('data-playing')
    })

    it('a user scroll stops rotation with reason scroll', async () => {
      const onPlayingChange = vi.fn()
      await render(<Autoplay rootProps={{ onPlayingChange }} />)
      await untilMeasured()
      viewport().scrollTo({ left: SINGLE.slide, behavior: 'instant' })
      await waitFor(() => expect(onPlayingChange).toHaveBeenCalled())
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['scroll'])
    })
  })

  describe.skipIf(isJSDOM)('timing', () => {
    useRotationTimers()

    it('advances like Next every autoplayInterval with reason autoplay', async () => {
      const onValueChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange }} />)
      await untilMeasured()
      await tick(INTERVAL - 1)
      expect(onValueChange).not.toHaveBeenCalled()
      await tick(1)
      expect(values(onValueChange)).toEqual([1])
      expect(reasons(onValueChange)).toEqual(['autoplay'])
      expect(slide(1)).toHaveAttribute('data-active')
      await tick(INTERVAL)
      expect(values(onValueChange)).toEqual([1, 2])
      expect(reasons(onValueChange)).toEqual(['autoplay', 'autoplay'])
    })

    it('waits autoplayInterval between slides', async () => {
      const onValueChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange, autoplayInterval: 1000 }} />)
      await untilMeasured()
      await tick(999)
      expect(onValueChange).not.toHaveBeenCalled()
      await tick(1)
      expect(values(onValueChange)).toEqual([1])
    })

    it('holds the timer while hovered and resumes with the remaining time on leave', async () => {
      const onValueChange = vi.fn()
      const onPlayingChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange, onPlayingChange }} />)
      await untilMeasured()
      await tick(2000)
      await act(async () => enterWithMouse(root()))
      expect(root()).toHaveAttribute('data-paused')
      await tick(3 * INTERVAL)
      expect(onValueChange).not.toHaveBeenCalled()

      await fireEvent.pointerLeave(root(), { pointerType: 'mouse' })
      await fireEvent.mouseLeave(root())
      expect(root()).not.toHaveAttribute('data-paused')
      await tick(INTERVAL - 2000 - 1)
      expect(onValueChange).not.toHaveBeenCalled()
      await tick(1)
      expect(values(onValueChange)).toEqual([1])
      expect(onPlayingChange).not.toHaveBeenCalled()
    })

    it('freezes the timer while the page is hidden', async () => {
      const onValueChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange }} />)
      await untilMeasured()
      await setPageHidden(true)
      await tick(3 * INTERVAL)
      expect(onValueChange).not.toHaveBeenCalled()
      await setPageHidden(false)
      await tick(INTERVAL)
      expect(values(onValueChange)).toEqual([1])
    })

    it('does not advance once stopped', async () => {
      const onValueChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange }} />)
      await untilMeasured()
      await fireEvent.click(autoplayControl())
      expect(root()).not.toHaveAttribute('data-playing')
      await tick(3 * INTERVAL)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not advance under reduced motion', async () => {
      stubReducedMotion(true)
      const onValueChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange }} />)
      await untilMeasured()
      await tick(3 * INTERVAL)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('stops at the last page without loop, with reason autoplay', async () => {
      const onValueChange = vi.fn()
      const onPlayingChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange, onPlayingChange }} />)
      await untilMeasured()
      await tick(INTERVAL)
      await tick(INTERVAL)
      expect(values(onValueChange)).toEqual([1, 2])
      await tick(INTERVAL)
      await tick(INTERVAL)
      expect(values(onValueChange)).toEqual([1, 2])
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['autoplay'])
      expect(root()).not.toHaveAttribute('data-playing')
      expect(viewport()).toHaveAttribute('aria-live', 'polite')
    })

    it('wraps to the first page with loop', async () => {
      const onValueChange = vi.fn()
      const onPlayingChange = vi.fn()
      await render(<Autoplay rootProps={{ onValueChange, onPlayingChange, loop: true }} />)
      await untilMeasured()
      await tick(INTERVAL)
      await tick(INTERVAL)
      await tick(INTERVAL)
      expect(values(onValueChange)).toEqual([1, 2, 0])
      expect(reasons(onValueChange)).toEqual(['autoplay', 'autoplay', 'autoplay'])
      expect(onPlayingChange).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-playing')
    })
  })
})
