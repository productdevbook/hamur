import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, waitFor } from '@mui/internal-test-utils'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/warn'
import { frames, tick } from '../neutral/timing'
import {
  EXITING,
  FOCUS_WARNING,
  HIDDEN,
  Nested,
  OPEN,
  Presence,
  STARTING,
  Scene,
  Toggled,
  addStyles,
  byTestId,
  keyframesCss,
  names,
  ported,
  queryTestId,
  sampleFrames,
  snapshot,
  stateOf,
  transitionCss,
  watch,
} from './fixtures'

/** Long enough that a test finishes or pauses the animation itself instead of racing it. */
const LONG = 600

/** One animation frame of the faked clock. */
const frame = () => tick(16)

/** The commit, then every frame the part needs when nothing animates (rows 8, 10 and 11). */
async function settle() {
  await tick(0)
  await frame()
  await frame()
  await frame()
}

function useFrameClock() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

const focusOn = (id: string) =>
  act(async () => {
    byTestId(id).focus()
  })

/** An element that has entered and finished its enter animation. */
async function shown(
  render: ReturnType<typeof createRenderer>['render'],
  props: Record<string, unknown>,
) {
  const view = await render(<Scene present {...props} />)
  await frames(3)
  for (const animation of byTestId('presence').getAnimations()) {
    animation.finish()
  }
  await frames(2)
  return view
}

describe.skipIf(!ported)('<Presence />', () => {
  const { render, renderToString } = createRenderer()

  describe('with the frames under the test', () => {
    useFrameClock()

    describe('markup', () => {
      it('renders a div with data-open, data-slot and the children, with no role, ARIA or tabindex', async () => {
        await render(<Scene present />)
        await settle()

        const element = byTestId('presence')
        expect(element.tagName).toBe('DIV')
        expect(names(element)).toEqual(OPEN)
        expect(element.getAttribute('data-slot')).toBe('presence')
        expect(element).toHaveTextContent('Saved.')
        expect(byTestId('inner-button').parentElement).toBe(element)
      })

      it('renders the element that render gives', async () => {
        await render(<Scene present render={<section />} />)
        await settle()

        const element = byTestId('presence')
        expect(element.tagName).toBe('SECTION')
        expect(names(element)).toEqual(OPEN)
        expect(byTestId('inner-button').parentElement).toBe(element)
      })

      it('gives className and style the state of each stage', async () => {
        const { setProps } = await render(
          <Scene
            present
            className={(state: any) => `s-${state.present}-${state.transitionStatus ?? 'none'}`}
            style={(state: any) => ({
              color: state.transitionStatus === 'ending' ? 'red' : 'blue',
            })}
          />,
        )
        await tick(0)
        expect(byTestId('presence')).toHaveClass('s-true-starting')

        await frame()
        expect(byTestId('presence')).toHaveClass('s-true-none')
        expect(byTestId('presence').style.color).toBe('blue')

        await setProps({ present: false })
        await tick(0)
        expect(byTestId('presence')).toHaveClass('s-false-ending')
        expect(byTestId('presence').style.color).toBe('red')
      })

      it('passes the app attributes to the element', async () => {
        await render(<Scene present id="banner" lang="tr" />)

        expect(byTestId('presence')).toHaveAttribute('id', 'banner')
        expect(byTestId('presence')).toHaveAttribute('lang', 'tr')
      })

      it('gives the ref the element', async () => {
        let node: unknown = null
        await render(
          <Presence
            present
            data-testid="presence"
            ref={(element: unknown) => {
              if (element) {
                node = element
              }
            }}
          />,
        )

        expect(node).toBe(byTestId('presence'))
      })
    })

    describe('when not present', () => {
      it('renders nothing, not even the children', async () => {
        await render(<Scene present={false} />)
        await settle()

        expect(queryTestId('presence')).toBeNull()
        expect(queryTestId('inner-button')).toBeNull()
        expect(byTestId('scene').children).toHaveLength(1)
      })

      it('keeps the element, hidden and closed, with keepMounted', async () => {
        await render(<Scene present={false} keepMounted />)
        await settle()

        expect(names(byTestId('presence'))).toEqual(HIDDEN)
        expect(byTestId('presence')).toContainElement(byTestId('inner-button'))
      })

      it('calls no completion for the first render', async () => {
        const complete = vi.fn()
        await render(<Scene present={false} keepMounted onPresentChangeComplete={complete} />)
        await settle()

        expect(complete).not.toHaveBeenCalled()
      })
    })

    describe('enter', () => {
      it('mounts with data-starting-style in the mounting commit and removes it on the next frame', async () => {
        const log = watch()
        await render(<Scene present />)
        await tick(0)

        expect(stateOf()).toEqual(STARTING)
        await frame()
        expect(stateOf()).toEqual(OPEN)
        expect(log.lifecycle()).toEqual([null, STARTING, OPEN])
      })

      it('shows the element in one commit when present turns true', async () => {
        const { setProps } = await render(<Scene present={false} />)
        await settle()
        const log = watch()

        await setProps({ present: true })
        await tick(0)
        expect(stateOf()).toEqual(STARTING)
        await settle()

        expect(log.lifecycle()).toEqual([null, STARTING, OPEN])
      })

      it('removes hidden and writes the starting style in one commit with keepMounted', async () => {
        const { setProps } = await render(<Scene present={false} keepMounted />)
        await settle()
        const log = watch()

        await setProps({ present: true })
        await settle()

        expect(log.lifecycle()).toEqual([HIDDEN, STARTING, OPEN])
        const hidden = log.changesOf('hidden')
        const starting = log.changesOf('data-starting-style')
        expect(hidden.map((change) => change.kind)).toEqual(['removed'])
        expect(starting.map((change) => change.kind)).toEqual(['added', 'removed'])
        expect(hidden[0].batch).toBe(starting[0].batch)
      })

      it('calls the completion with true once, after the frames and not at the commit', async () => {
        const complete = vi.fn()
        const { setProps } = await render(
          <Scene present={false} onPresentChangeComplete={complete} />,
        )
        await settle()

        await setProps({ present: true })
        await tick(0)
        expect(complete).not.toHaveBeenCalled()
        await settle()
        await settle()

        expect(complete.mock.calls).toEqual([[true]])
      })

      it('calls no completion for a client mount', async () => {
        const complete = vi.fn()
        await render(<Scene present onPresentChangeComplete={complete} />)
        await settle()
        await settle()

        expect(complete).not.toHaveBeenCalled()
      })
    })

    describe('exit', () => {
      it('writes the closed, ending and inert state in one commit, then removes the element', async () => {
        const { setProps } = await render(<Scene present />)
        await settle()
        const log = watch()

        await setProps({ present: false })
        await settle()

        expect(log.lifecycle()).toEqual([OPEN, EXITING, null])
      })

      it('keeps the element until a frame has passed', async () => {
        const { setProps } = await render(<Scene present />)
        await settle()

        await setProps({ present: false })
        await tick(0)

        expect(stateOf()).toEqual(EXITING)
        expect(byTestId('presence').isConnected).toBe(true)
        await settle()
        expect(queryTestId('presence')).toBeNull()
      })

      it('calls the completion with false once after the exit', async () => {
        const complete = vi.fn()
        const { setProps } = await render(<Scene present onPresentChangeComplete={complete} />)
        await settle()

        await setProps({ present: false })
        await tick(0)
        expect(complete).not.toHaveBeenCalled()
        await settle()
        await settle()

        expect(complete.mock.calls).toEqual([[false]])
      })

      it('hides the element and drops the ending style and inert in the same write with keepMounted', async () => {
        const { setProps } = await render(<Scene present keepMounted />)
        await settle()
        const log = watch()

        await setProps({ present: false })
        await settle()

        expect(log.lifecycle()).toEqual([OPEN, EXITING, HIDDEN])
        const hidden = log.changesOf('hidden')
        const ending = log.changesOf('data-ending-style')
        const inert = log.changesOf('inert')
        expect(hidden.map((change) => change.kind)).toEqual(['added'])
        expect(ending.map((change) => change.kind)).toEqual(['added', 'removed'])
        expect(inert.map((change) => change.kind)).toEqual(['added', 'removed'])
        expect(ending[1].batch).toBe(hidden[0].batch)
        expect(inert[1].batch).toBe(hidden[0].batch)
      })

      it('enters and exits again after each change', async () => {
        const complete = vi.fn()
        const { setProps } = await render(<Scene present onPresentChangeComplete={complete} />)
        await settle()
        const log = watch()

        await setProps({ present: false })
        await settle()
        await setProps({ present: true })
        await settle()
        await setProps({ present: false })
        await settle()
        await settle()

        expect(log.lifecycle()).toEqual([OPEN, EXITING, null, STARTING, OPEN, EXITING, null])
        expect(complete.mock.calls).toEqual([[false], [true], [false]])
      })

      it('calls the callback given with the render that changed present', async () => {
        const first = vi.fn()
        const second = vi.fn()
        const { setProps } = await render(<Scene present onPresentChangeComplete={first} />)
        await settle()

        await setProps({ present: false, onPresentChangeComplete: second })
        await settle()
        await settle()

        expect(second.mock.calls).toEqual([[false]])
        expect(first).not.toHaveBeenCalled()
      })

      it('calls no completion for a change of another prop', async () => {
        const complete = vi.fn()
        const { setProps } = await render(<Scene present onPresentChangeComplete={complete} />)
        await settle()

        await setProps({ className: 'other' })
        await settle()

        expect(complete).not.toHaveBeenCalled()
      })
    })

    describe('reversal', () => {
      it('cancels an exit when present turns true: no starting style, same element, only true completes', async () => {
        const complete = vi.fn()
        const { setProps } = await render(<Scene present onPresentChangeComplete={complete} />)
        await settle()
        const element = byTestId('presence')
        const log = watch()

        await setProps({ present: false })
        await tick(0)
        expect(stateOf()).toEqual(EXITING)
        await setProps({ present: true })
        await settle()
        await settle()

        expect(log.lifecycle()).toEqual([OPEN, EXITING, OPEN])
        expect(byTestId('presence')).toBe(element)
        expect(complete.mock.calls).toEqual([[true]])
      })

      it('starts the exit when present turns false during the enter: only false completes', async () => {
        const complete = vi.fn()
        const { setProps } = await render(
          <Scene present={false} onPresentChangeComplete={complete} />,
        )
        await settle()
        const log = watch()

        await setProps({ present: true })
        await tick(0)
        expect(stateOf()).toEqual(STARTING)
        await setProps({ present: false })
        await settle()
        await settle()

        expect(log.lifecycle()).toEqual([null, STARTING, EXITING, null])
        expect(complete.mock.calls).toEqual([[false]])
      })

      it('never completes an enter that an exit cancels after its starting style is gone', async () => {
        const complete = vi.fn()
        const { setProps } = await render(
          <Scene present={false} onPresentChangeComplete={complete} />,
        )
        await settle()

        await setProps({ present: true })
        await tick(0)
        await frame()
        expect(stateOf()).toEqual(OPEN)
        await setProps({ present: false })
        await settle()
        await settle()

        expect(queryTestId('presence')).toBeNull()
        expect(complete.mock.calls).toEqual([[false]])
      })

      it('completes only the final direction after several changes in one frame', async () => {
        const complete = vi.fn()
        const { setProps } = await render(<Scene present onPresentChangeComplete={complete} />)
        await settle()
        const log = watch()

        await setProps({ present: false })
        await setProps({ present: true })
        await setProps({ present: false })
        await settle()
        await settle()

        expect(queryTestId('presence')).toBeNull()
        expect(complete.mock.calls).toEqual([[false]])
        expect(log.lifecycle().filter((state) => state?.includes('data-starting-style'))).toEqual(
          [],
        )
      })
    })

    describe('keepMounted', () => {
      it('keeps the children, with the state of an input, through an exit and a new enter', async () => {
        const { setProps } = await render(<Scene present keepMounted withInput />)
        await settle()
        const input = byTestId('input') as HTMLInputElement
        input.value = 'typed'

        await setProps({ present: false })
        await settle()
        expect(names(byTestId('presence'))).toEqual(HIDDEN)
        expect(byTestId('input')).toBe(input)

        await setProps({ present: true })
        await settle()
        expect(names(byTestId('presence'))).toEqual(OPEN)
        expect(byTestId('input')).toBe(input)
        expect(input.value).toBe('typed')
      })

      it('has data-closed and no data-open while hidden', async () => {
        await render(<Scene present={false} keepMounted />)
        await settle()

        expect(byTestId('presence')).toHaveAttribute('data-closed')
        expect(byTestId('presence')).not.toHaveAttribute('data-open')
      })
    })

    describe('inert', () => {
      it('keeps an inert the app wrote through the exit, after it and through the next enter', async () => {
        const { setProps } = await render(<Scene present keepMounted />)
        await settle()
        byTestId('presence').setAttribute('inert', '')

        await setProps({ present: false })
        await tick(0)
        expect(names(byTestId('presence'))).toEqual(EXITING)
        await settle()
        expect(names(byTestId('presence'))).toEqual([...HIDDEN, 'inert'])

        await setProps({ present: true })
        await settle()
        expect(names(byTestId('presence'))).toEqual(['data-open', 'inert'])
      })

      it('writes no inert while present', async () => {
        await render(<Scene present />)
        await settle()

        expect(byTestId('presence')).not.toHaveAttribute('inert')
      })
    })

    describe('focus inside', () => {
      it.each([
        { name: 'inside', target: 'inner-button', warns: true },
        { name: 'outside', target: 'outside-button', warns: false },
      ])(
        'moves no focus to the page when the exit starts with focus $name the element (warns: $warns)',
        async ({ target, warns }) => {
          const { setProps } = await render(<Scene present />)
          await settle()
          await focusOn(target)
          expect(document.activeElement).toBe(byTestId(target))

          const exit = async () => {
            await setProps({ present: false })
            await tick(0)
          }
          if (warns) {
            await expect(exit).toWarnDev(FOCUS_WARNING)
            expect(document.activeElement).not.toBe(byTestId('outside-button'))
          } else {
            await expect(exit).not.toWarnDev()
            expect(document.activeElement).toBe(byTestId('outside-button'))
          }
        },
      )

      it('warns once for a part that exits twice with focus inside', async () => {
        const { setProps } = await render(<Scene present keepMounted />)
        await settle()
        await focusOn('inner-button')

        await expect(async () => {
          await setProps({ present: false })
          await tick(0)
        }).toWarnDev(FOCUS_WARNING)
        await settle()
        await setProps({ present: true })
        await settle()
        await focusOn('inner-button')
        expect(document.activeElement).toBe(byTestId('inner-button'))
        resetLoggedWarnings()

        await expect(async () => {
          await setProps({ present: false })
          await settle()
        }).not.toWarnDev()
      })

      it('does not warn when the exit starts with focus elsewhere in the document', async () => {
        const { setProps } = await render(<Scene present />)
        await settle()
        expect(document.activeElement).toBe(document.body)

        await expect(async () => {
          await setProps({ present: false })
          await settle()
        }).not.toWarnDev()
      })
    })

    describe('nested', () => {
      it('removes the inner part with the outer one and never completes it', async () => {
        const onOuter = vi.fn()
        const onInner = vi.fn()
        const { setProps } = await render(
          <Nested present onOuterComplete={onOuter} onInnerComplete={onInner} />,
        )
        await settle()
        const log = watch(['outer', 'inner'])

        await setProps({ present: false })
        await tick(0)
        expect(stateOf('outer')).toEqual(EXITING)
        expect(stateOf('inner')).toEqual(OPEN)
        await settle()
        await settle()

        expect(queryTestId('outer')).toBeNull()
        expect(queryTestId('inner')).toBeNull()
        expect(log.lifecycle('inner')).toEqual([OPEN, null])
        expect(onOuter.mock.calls).toEqual([[false]])
        expect(onInner).not.toHaveBeenCalled()
      })

      it('exits an inner part that turns false on its own and leaves the outer one', async () => {
        const onOuter = vi.fn()
        const onInner = vi.fn()
        const { setProps } = await render(
          <Nested present onOuterComplete={onOuter} onInnerComplete={onInner} />,
        )
        await settle()

        await setProps({ innerPresent: false })
        await settle()
        await settle()

        expect(queryTestId('inner')).toBeNull()
        expect(stateOf('outer')).toEqual(OPEN)
        expect(onInner.mock.calls).toEqual([[false]])
        expect(onOuter).not.toHaveBeenCalled()
      })
    })

    describe('server', () => {
      it.each([
        { name: 'a present part', props: { present: true }, server: OPEN },
        {
          name: 'a kept-mounted part that is not present',
          props: { present: false, keepMounted: true },
          server: HIDDEN,
        },
        { name: 'a part that is not present', props: { present: false }, server: null },
      ])(
        'writes $name on the server as the client settles it, with no starting style',
        async ({ props, server }) => {
          const { container } = await renderToString(<Scene {...props} />)
          const element = container.querySelector('[data-testid="presence"]')
          expect(names(element)).toEqual(server)
          const markup = element && snapshot(element)
          container.remove()

          await render(<Scene {...props} />)
          await settle()

          const client = queryTestId('presence')
          expect(names(client)).toEqual(server)
          expect(client && snapshot(client)).toEqual(markup)
        },
      )

      it('hydrates a present part without a starting style, a completion, a warning or an error', async () => {
        const complete = vi.fn()
        const { container, hydrate } = await renderToString(
          <Scene present onPresentChangeComplete={complete} />,
        )
        const before = snapshot(container.querySelector('[data-testid="presence"]') as Element)
        const log = watch()

        await expect(async () => {
          await expect(async () => {
            await hydrate()
          }).not.toErrorDev()
        }).not.toWarnDev()
        await settle()
        await settle()

        expect(log.lifecycle()).toEqual([OPEN])
        expect(snapshot(byTestId('presence'))).toEqual(before)
        expect(complete).not.toHaveBeenCalled()
      })

      it('hydrates a hidden kept-mounted part as it was', async () => {
        const { hydrate } = await renderToString(<Scene present={false} keepMounted />)
        const log = watch()

        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
        await settle()

        expect(log.lifecycle()).toEqual([HIDDEN])
      })

      it('exits and then enters with a starting style after it hydrated', async () => {
        const { hydrate } = await renderToString(<Toggled />)
        await hydrate()
        await settle()
        const log = watch()

        await act(async () => {
          fireEvent.click(byTestId('toggle'))
        })
        await settle()
        await act(async () => {
          fireEvent.click(byTestId('toggle'))
        })
        await settle()

        expect(log.lifecycle()).toEqual([OPEN, EXITING, null, STARTING, OPEN])
      })
    })
  })

  describe.skipIf(isJSDOM)('with real animations', () => {
    // The upstream setup disables animations before each test (row 11: the wait ends at once).
    beforeEach(() => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false
    })

    it('enters with a CSS transition that starts after the starting style is gone, then completes once', async () => {
      addStyles(transitionCss(LONG))
      const complete = vi.fn()
      const { setProps } = await render(
        <Scene present={false} className="fade" onPresentChangeComplete={complete} />,
      )
      const log = watch()

      await setProps({ present: true })
      await waitFor(() => expect(stateOf()).toEqual(OPEN))
      const [transition] = byTestId('presence').getAnimations() as CSSTransition[]
      expect(transition).toBeInstanceOf(CSSTransition)
      expect(transition.transitionProperty).toBe('opacity')

      transition.pause()
      await frames(4)
      expect(complete).not.toHaveBeenCalled()
      transition.finish()
      await waitFor(() => expect(complete).toHaveBeenCalledTimes(1))
      await frames(3)

      expect(complete.mock.calls).toEqual([[true]])
      expect(log.lifecycle()).toEqual([null, STARTING, OPEN])
    })

    it('enters with a keyframe animation on data-open and completes once it finishes', async () => {
      addStyles(keyframesCss(LONG))
      const complete = vi.fn()
      const { setProps } = await render(
        <Scene present={false} className="kf" onPresentChangeComplete={complete} />,
      )

      await setProps({ present: true })
      await frames(2)
      const [animation] = byTestId('presence').getAnimations() as CSSAnimation[]
      expect(animation).toBeInstanceOf(CSSAnimation)
      expect(animation.animationName).toBe('presence-in')

      animation.pause()
      await frames(4)
      expect(complete).not.toHaveBeenCalled()
      animation.finish()
      await waitFor(() => expect(complete).toHaveBeenCalledTimes(1))
      await frames(3)

      expect(complete.mock.calls).toEqual([[true]])
    })

    it('waits for a CSS transition on exit, then removes the element before the next paint', async () => {
      addStyles(transitionCss(LONG))
      const complete = vi.fn()
      const { setProps } = await shown(render, {
        className: 'fade',
        onPresentChangeComplete: complete,
      })
      complete.mockClear()
      const element = byTestId('presence')
      const log = watch()
      const sampler = sampleFrames()

      await setProps({ present: false })
      await frames(1)
      const [transition] = element.getAnimations() as CSSTransition[]
      expect(transition).toBeInstanceOf(CSSTransition)
      transition.pause()
      await frames(5)

      expect(element.isConnected).toBe(true)
      expect(names(element)).toEqual(EXITING)
      expect(complete).not.toHaveBeenCalled()

      transition.finish()
      await frames(2)

      expect(queryTestId('presence')).toBeNull()
      expect(log.lifecycle()).toEqual([OPEN, EXITING, null])
      expect(
        sampler.samples.every(
          (state) =>
            state === null ||
            JSON.stringify(state) === JSON.stringify(OPEN) ||
            JSON.stringify(state) === JSON.stringify(EXITING),
        ),
      ).toBe(true)
      expect(complete.mock.calls).toEqual([[false]])
    })

    it('waits for a keyframe animation on data-closed on exit', async () => {
      addStyles(keyframesCss(LONG))
      const complete = vi.fn()
      const { setProps } = await shown(render, {
        className: 'kf',
        onPresentChangeComplete: complete,
      })
      complete.mockClear()
      const element = byTestId('presence')

      await setProps({ present: false })
      await frames(1)
      const [animation] = element.getAnimations() as CSSAnimation[]
      expect(animation).toBeInstanceOf(CSSAnimation)
      expect(animation.animationName).toBe('presence-out')
      animation.pause()
      await frames(5)

      expect(element.isConnected).toBe(true)
      expect(complete).not.toHaveBeenCalled()
      animation.finish()
      await frames(2)

      expect(queryTestId('presence')).toBeNull()
      expect(complete.mock.calls).toEqual([[false]])
    })

    it('waits for a Web Animation the app starts when the exit begins', async () => {
      const complete = vi.fn()
      const { setProps } = await shown(render, { onPresentChangeComplete: complete })
      complete.mockClear()
      const element = byTestId('presence')
      let animation: Animation | undefined
      const starter = new MutationObserver(() => {
        if (!animation && element.hasAttribute('data-ending-style')) {
          animation = element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LONG })
          animation.pause()
        }
      })
      starter.observe(element, { attributes: true })
      onTestFinished(() => starter.disconnect())

      await setProps({ present: false })
      await frames(5)

      expect(animation).toBeDefined()
      expect(element.isConnected).toBe(true)
      expect(complete).not.toHaveBeenCalled()
      animation!.finish()
      await frames(2)

      expect(queryTestId('presence')).toBeNull()
      expect(complete.mock.calls).toEqual([[false]])
    })

    it('waits for the animation that replaces the one running when the exit began', async () => {
      addStyles(transitionCss(LONG))
      const complete = vi.fn()
      const { setProps } = await shown(render, {
        className: 'fade',
        onPresentChangeComplete: complete,
      })
      complete.mockClear()
      const element = byTestId('presence')

      await setProps({ present: false })
      await frames(1)
      const [first] = element.getAnimations()
      element.style.opacity = '0.5'
      await frames(2)
      const [second] = element.getAnimations()

      expect(second).toBeDefined()
      expect(second).not.toBe(first)
      second.pause()
      await frames(5)
      expect(element.isConnected).toBe(true)
      expect(complete).not.toHaveBeenCalled()
      second.finish()
      await frames(2)

      expect(queryTestId('presence')).toBeNull()
      expect(complete.mock.calls).toEqual([[false]])
    })

    it('reverses an exit when present turns true: same element, no starting style, only true completes', async () => {
      addStyles(transitionCss(LONG))
      const complete = vi.fn()
      const { setProps } = await shown(render, {
        className: 'fade',
        onPresentChangeComplete: complete,
      })
      complete.mockClear()
      const element = byTestId('presence')
      const log = watch()

      await setProps({ present: false })
      await frames(2)
      expect(names(element)).toEqual(EXITING)
      await setProps({ present: true })
      await waitFor(() => expect(complete).toHaveBeenCalledTimes(1), { timeout: 3000 })
      await frames(3)

      expect(byTestId('presence')).toBe(element)
      expect(log.lifecycle()).toEqual([OPEN, EXITING, OPEN])
      expect(complete.mock.calls).toEqual([[true]])
    })

    it('exits from where an enter is when present turns false: only false completes', async () => {
      addStyles(transitionCss(LONG))
      const complete = vi.fn()
      const { setProps } = await render(
        <Scene present={false} className="fade" onPresentChangeComplete={complete} />,
      )
      const log = watch()

      await setProps({ present: true })
      await frames(4)
      expect(names(byTestId('presence'))).toEqual(OPEN)
      expect(byTestId('presence').getAnimations()).not.toHaveLength(0)
      await setProps({ present: false })
      await waitFor(() => expect(complete).toHaveBeenCalledTimes(1), { timeout: 3000 })
      await frames(3)

      expect(queryTestId('presence')).toBeNull()
      expect(log.lifecycle()).toEqual([null, STARTING, OPEN, EXITING, null])
      expect(complete.mock.calls).toEqual([[false]])
    })

    it('hides with keepMounted after the exit in one write, keeps the input, and enters again with a transition', async () => {
      addStyles(transitionCss(LONG))
      const { setProps } = await shown(render, {
        className: 'fade',
        keepMounted: true,
        withInput: true,
      })
      const element = byTestId('presence')
      const input = byTestId('input') as HTMLInputElement
      input.value = 'typed'
      const log = watch()

      await setProps({ present: false })
      await frames(1)
      const [exit] = element.getAnimations()
      exit.pause()
      await frames(3)
      expect(names(element)).toEqual(EXITING)
      exit.finish()
      await frames(2)

      expect(names(element)).toEqual(HIDDEN)
      const hidden = log.changesOf('hidden')
      const ending = log.changesOf('data-ending-style')
      const inert = log.changesOf('inert')
      expect(ending.at(-1)?.kind).toBe('removed')
      expect(ending.at(-1)?.batch).toBe(hidden[0].batch)
      expect(inert.at(-1)?.batch).toBe(hidden[0].batch)
      expect(input.value).toBe('typed')

      await setProps({ present: true })
      await waitFor(() => expect(names(element)).toEqual(OPEN))
      const [enter] = element.getAnimations()
      expect(enter).toBeInstanceOf(CSSTransition)
      expect(log.lifecycle()).toEqual([OPEN, EXITING, HIDDEN, STARTING, OPEN])
      expect(log.changesOf('hidden').map((change) => change.kind)).toEqual(['added', 'removed'])
      expect(log.changesOf('hidden')[1].batch).toBe(log.changesOf('data-starting-style')[0].batch)
      expect(input.value).toBe('typed')
    })

    it('does not start a transition for markup that was hydrated', async () => {
      addStyles(transitionCss(LONG))
      const { container, hydrate } = await renderToString(<Scene present className="fade" />)
      const log = watch()
      expect(container.querySelector('[data-testid="presence"]')).not.toBeNull()

      await hydrate()
      await frames(5)

      expect(byTestId('presence').getAnimations()).toEqual([])
      expect(log.lifecycle()).toEqual([OPEN])
    })

    it('ends an exit after one frame when the element is not rendered', async () => {
      addStyles(transitionCss(1000))
      const complete = vi.fn()
      const { setProps } = await render(
        <Scene present hiddenAncestor className="fade" onPresentChangeComplete={complete} />,
      )
      await frames(3)
      expect(byTestId('presence').getAnimations()).toEqual([])

      await setProps({ present: false })

      await waitFor(() => expect(queryTestId('presence')).toBeNull(), { timeout: 500 })
      expect(complete.mock.calls).toEqual([[false]])
    })

    it.each([
      {
        name: 'an infinite animation on the element',
        css: `@keyframes presence-spin { to { translate: 10px 0; } }
              .fade.spin { animation: presence-spin 100ms linear infinite; }`,
        className: 'fade spin',
      },
      {
        name: 'a long transition on a descendant',
        css: `.fade button { transition: translate 4000ms linear; }
              .fade[data-ending-style] button { translate: 100px 0; }`,
        className: 'fade',
      },
    ])('is not held by $name', async ({ css, className }) => {
      addStyles(`${transitionCss(150)} ${css}`)
      const complete = vi.fn()
      const { setProps } = await render(
        <Scene present className={className} onPresentChangeComplete={complete} />,
      )
      await frames(3)
      for (const animation of byTestId('presence').getAnimations()) {
        if (animation.effect?.getComputedTiming().endTime !== Infinity) {
          animation.finish()
        }
      }
      await frames(2)
      complete.mockClear()

      await setProps({ present: false })

      await waitFor(() => expect(queryTestId('presence')).toBeNull(), { timeout: 2000 })
      expect(complete.mock.calls).toEqual([[false]])
    })

    it('cannot be focused inside during the exit, while it can before', async () => {
      addStyles(transitionCss(LONG))
      const { setProps } = await shown(render, { className: 'fade' })
      const inner = byTestId('inner-button')

      inner.focus()
      expect(document.activeElement).toBe(inner)
      inner.blur()

      await setProps({ present: false })
      await frames(1)
      const [transition] = byTestId('presence').getAnimations()
      transition.pause()
      inner.focus()

      expect(names(byTestId('presence'))).toEqual(EXITING)
      expect(document.activeElement).not.toBe(inner)
    })
  })
})
