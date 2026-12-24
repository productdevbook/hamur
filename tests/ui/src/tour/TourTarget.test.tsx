import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  RevealOnStep,
  STEPS,
  TourDemo,
  byId,
  closeButton,
  describedBy,
  description,
  next,
  openTour,
  popup,
  positioner,
  previous,
  progress,
  queryPopup,
  settle,
  steps,
  stubRect,
  tick,
  title,
  useScrollIntoViewSpy,
  useTargetTimers,
  virtualElement,
  waitForClosed,
  waitForStep,
} from './fixtures'

/**
 * The step's target: the target kinds, a selector inside a shadow root, the centered step, the
 * wait for a late target with `aria-busy` and `data-resolving`, `missingTarget` and
 * `targetTimeout`, the `aria-describedby` token on the target, the per-step `backdrop`,
 * `spotlight` and `scrollTarget`. Decisions 17, 22 to 25, 29 to 31 and 35, "The step", "Target
 * resolution and waiting", "Scroll into view", and groups 11, 12 and 13 of the Neutral test suite
 * in `docs/design/log/tour.md`.
 */
describe('Tour targets', () => {
  const { render } = createRenderer()

  describe('target kinds', () => {
    let external: HTMLElement | null = null
    afterEach(() => {
      external?.remove()
      external = null
    })

    it.each([
      { name: 'a selector', make: () => '#target-one' },
      { name: 'an element', make: () => document.getElementById('external')! },
      { name: 'a getter', make: () => () => document.getElementById('target-one') },
    ])('resolves $name and describes it', async ({ make }) => {
      external = document.createElement('button')
      external.id = 'external'
      document.body.append(external)
      const target = make()
      const { user } = await render(<TourDemo steps={steps({ one: { target } })} />)
      await openTour(user)
      expect(title()).toHaveTextContent('Welcome')
      expect(popup()).not.toHaveAttribute('aria-busy')
      const element =
        typeof target === 'string' || typeof target === 'function' ? byId('target-one') : external
      expect(describedBy(element)).toContain(description().id)
    })

    it('resolves a ref and describes its element', async () => {
      const targetRef = { current: null as Element | null }
      const { user } = await render(
        <TourDemo steps={steps({ one: { target: targetRef } })} pageProps={{ targetRef }} />,
      )
      await openTour(user)
      expect(title()).toHaveTextContent('Welcome')
      expect(describedBy(byId('target-one'))).toContain(description().id)
    })

    it('resolves a virtual element without a busy state', async () => {
      const { user } = await render(
        <TourDemo steps={steps({ one: { target: virtualElement() } })} />,
      )
      await openTour(user)
      expect(title()).toHaveTextContent('Welcome')
      expect(popup()).not.toHaveAttribute('aria-busy')
      expect(popup()).not.toHaveAttribute('data-resolving')
    })

    it("resolves a selector on the shadow root that holds the Portal's container", async () => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })
      const container = document.createElement('div')
      shadowRoot.append(container)
      try {
        const { user } = await render(<TourDemo portalProps={{ container: shadowRoot }} />, {
          container,
        })
        expect(document.getElementById('target-one')).toBe(null)
        await user.click(shadowRoot.querySelector<HTMLElement>('[data-testid="trigger"]')!)
        await waitFor(() => {
          expect(shadowRoot.querySelector('[data-testid="progress"]')).toHaveTextContent('1 of 3')
        })
        const shadowTarget = shadowRoot.getElementById('target-one')!
        const shadowDescription = shadowRoot.querySelector('[data-testid="description"]')!
        expect(describedBy(shadowTarget)).toContain(shadowDescription.id)
      } finally {
        host.remove()
      }
    })
  })

  describe('centered step', () => {
    it('centers a step with a null target: data-centered, a fixed Positioner, no Arrow, no Spotlight', async () => {
      const { user } = await render(
        <TourDemo steps={steps({ one: { target: null } })} pageProps={{ sized: true }} />,
      )
      await openTour(user)
      expect(popup()).toHaveAttribute('data-centered')
      expect(positioner()).toHaveAttribute('data-centered')
      expect(positioner().style.position).toBe('fixed')
      expect(positioner()).not.toHaveAttribute('data-side')
      expect(positioner()).not.toHaveAttribute('data-align')
      expect(byId('backdrop')).toHaveAttribute('data-centered')
      expect(screen.queryByTestId('arrow')).toBe(null)
      expect(screen.queryByTestId('spotlight')).toBe(null)
    })

    it('anchors a step with a measured target: no data-centered, an Arrow and a Spotlight', async () => {
      const { user } = await render(<TourDemo pageProps={{ sized: true }} />)
      await openTour(user)
      await waitFor(() => {
        expect(screen.getByTestId('arrow')).toBeInTheDocument()
      })
      expect(popup()).not.toHaveAttribute('data-centered')
      expect(positioner()).not.toHaveAttribute('data-centered')
      expect(screen.getByTestId('spotlight')).toBeInTheDocument()
    })

    it('centers a step whose target has display none, without a hole', async () => {
      const { user } = await render(<TourDemo pageProps={{ sized: true }} />)
      byId('target-one').style.display = 'none'
      stubRect(byId('target-one'), { x: 0, y: 0, width: 0, height: 0 })
      await openTour(user)
      expect(popup()).toHaveAttribute('data-centered')
      expect(screen.queryByTestId('spotlight')).toBe(null)
    })
  })

  describe('late and missing targets', () => {
    useTargetTimers()

    it('opens on the first step only when its target resolves', async () => {
      const { setProps } = await render(
        <TourDemo rootProps={{ defaultOpen: true }} pageProps={{ hidden: ['target-one'] }} />,
      )
      await tick(500)
      expect(queryPopup()).toBe(null)
      await setProps({ pageProps: {} })
      await tick(0)
      expect(progress()).toHaveTextContent('1 of 3')
      expect(popup()).not.toHaveAttribute('aria-busy')
    })

    it('keeps the shown step with aria-busy and data-resolving while the next target is late, then switches', async () => {
      const onStepChange = vi.fn()
      const { setProps } = await render(
        <TourDemo
          rootProps={{ defaultOpen: true, onStepChange }}
          pageProps={{ hidden: ['target-two'] }}
        />,
      )
      await tick(0)
      expect(progress()).toHaveTextContent('1 of 3')
      expect(popup()).not.toHaveAttribute('aria-busy')
      await fireEvent.click(next())
      expect(onStepChange).toHaveBeenCalledTimes(1)
      expect(onStepChange.mock.calls[0][0]).toBe('two')

      await tick(500)
      expect(popup()).toHaveAttribute('aria-busy', 'true')
      expect(popup()).toHaveAttribute('data-resolving')
      expect(title()).toHaveTextContent('Welcome')
      expect(progress()).toHaveTextContent('1 of 3')
      expect(describedBy(byId('target-one'))).toContain(description().id)

      await setProps({ pageProps: {} })
      await tick(0)
      expect(title()).toHaveTextContent('Search')
      expect(progress()).toHaveTextContent('2 of 3')
      expect(popup()).not.toHaveAttribute('aria-busy')
      expect(popup()).not.toHaveAttribute('data-resolving')
    })

    it('shows the step it waits for when the app gives it a target that is there', async () => {
      const { setProps } = await render(
        <TourDemo
          steps={steps({ two: { target: '#missing' } })}
          rootProps={{ defaultOpen: true }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(500)
      expect(popup()).toHaveAttribute('aria-busy', 'true')

      await setProps({ steps: steps({ two: { target: '#target-two' } }) })
      await tick(0)
      expect(title()).toHaveTextContent('Search')
      expect(progress()).toHaveTextContent('2 of 3')
      expect(popup()).not.toHaveAttribute('aria-busy')
    })

    it('never shows the busy state for a target found at once', async () => {
      await render(<TourDemo rootProps={{ defaultOpen: true }} />)
      await tick(0)
      const changes: Array<string | null> = []
      const observer = new MutationObserver((records) => {
        records.forEach((record) => changes.push(record.attributeName))
      })
      observer.observe(popup(), { attributeFilter: ['aria-busy', 'data-resolving'] })
      await fireEvent.click(next())
      await tick(0)
      expect(progress()).toHaveTextContent('2 of 3')
      changes.push(...observer.takeRecords().map((record) => record.attributeName))
      observer.disconnect()
      expect(changes).toEqual([])
    })

    it.each([
      {
        name: 'skip from the Root',
        rootProps: { missingTarget: 'skip' },
        step: {},
        shown: 'Settings',
        text: '3 of 3',
        centered: false,
      },
      {
        name: 'center from the Root',
        rootProps: { missingTarget: 'center' },
        step: {},
        shown: 'Search',
        text: '2 of 3',
        centered: true,
      },
      {
        name: 'skip from the step over the Root',
        rootProps: { missingTarget: 'close' },
        step: { missingTarget: 'skip' },
        shown: 'Settings',
        text: '3 of 3',
        centered: false,
      },
      {
        name: 'center from the step over the Root',
        rootProps: { missingTarget: 'close' },
        step: { missingTarget: 'center' },
        shown: 'Search',
        text: '2 of 3',
        centered: true,
      },
    ])(
      'applies missingTarget $name at the timeout',
      async ({ rootProps, step, shown, text, centered }) => {
        const onStepChange = vi.fn()
        await render(
          <TourDemo
            steps={steps({ two: { target: '#missing', ...step } })}
            rootProps={{ defaultOpen: true, onStepChange, ...rootProps }}
          />,
        )
        await tick(0)
        await fireEvent.click(next())
        await tick(2999)
        expect(popup()).toHaveAttribute('aria-busy', 'true')
        expect(title()).toHaveTextContent('Welcome')

        await tick(1)
        expect(title()).toHaveTextContent(shown)
        expect(progress()).toHaveTextContent(text)
        expect(popup()).not.toHaveAttribute('aria-busy')
        if (centered) {
          expect(popup()).toHaveAttribute('data-centered')
          expect(onStepChange).toHaveBeenCalledTimes(1)
        } else {
          expect(onStepChange).toHaveBeenCalledTimes(2)
          expect(onStepChange.mock.calls[1][0]).toBe('three')
          expect(onStepChange.mock.calls[1][1].reason).toBe('target-missing')
        }
      },
    )

    it.each([
      { name: 'from the Root', rootProps: { missingTarget: 'close' }, step: {} },
      { name: 'from the step', rootProps: {}, step: { missingTarget: 'close' } },
    ])(
      'closes with target-missing at the timeout with missingTarget close $name',
      async ({ rootProps, step }) => {
        const onOpenChange = vi.fn()
        await render(
          <TourDemo
            steps={steps({ two: { target: '#missing', ...step } })}
            rootProps={{ defaultOpen: true, onOpenChange, ...rootProps }}
          />,
        )
        await tick(0)
        await fireEvent.click(next())
        await tick(2999)
        expect(onOpenChange).not.toHaveBeenCalled()
        await tick(1)
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange.mock.calls[0][0]).toBe(false)
        expect(onOpenChange.mock.calls[0][1].reason).toBe('target-missing')
        await tick(0)
        expect(queryPopup()).toBe(null)
      },
    )

    it("uses a step's targetTimeout over the Root's", async () => {
      await render(
        <TourDemo
          steps={steps({ two: { target: '#missing', targetTimeout: 1000 } })}
          rootProps={{ defaultOpen: true, targetTimeout: 3000 }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(999)
      expect(title()).toHaveTextContent('Welcome')
      await tick(1)
      expect(title()).toHaveTextContent('Settings')
    })

    it("uses the Root's targetTimeout", async () => {
      await render(
        <TourDemo
          steps={steps({ two: { target: '#missing' } })}
          rootProps={{ defaultOpen: true, targetTimeout: 500 }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(499)
      expect(title()).toHaveTextContent('Welcome')
      await tick(1)
      expect(title()).toHaveTextContent('Settings')
    })

    it('does not wait with targetTimeout={0}', async () => {
      await render(
        <TourDemo
          steps={steps({ two: { target: '#missing' } })}
          rootProps={{ defaultOpen: true, targetTimeout: 0 }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(0)
      expect(title()).toHaveTextContent('Settings')
    })

    it('closes with target-missing when skipping forward passes the last step', async () => {
      const onOpenChange = vi.fn()
      await render(
        <TourDemo
          steps={steps({ three: { target: '#missing' } })}
          rootProps={{ defaultOpen: true, defaultStep: 'two', onOpenChange }}
        />,
      )
      await tick(0)
      expect(progress()).toHaveTextContent('2 of 3')
      await fireEvent.click(next())
      await tick(3000)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('target-missing')
    })

    it('keeps the shown step and ends the busy state when skipping backward passes the first step', async () => {
      const onOpenChange = vi.fn()
      await render(
        <TourDemo
          steps={steps({ one: { target: '#missing' } })}
          rootProps={{ defaultOpen: true, defaultStep: 'two', onOpenChange }}
        />,
      )
      await tick(0)
      expect(progress()).toHaveTextContent('2 of 3')
      await fireEvent.click(previous())
      await tick(0)
      expect(popup()).toHaveAttribute('aria-busy', 'true')
      await tick(3000)
      expect(title()).toHaveTextContent('Search')
      expect(progress()).toHaveTextContent('2 of 3')
      expect(popup()).not.toHaveAttribute('aria-busy')
      expect(popup()).not.toHaveAttribute('data-resolving')
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('resolves a target the app renders inside onStepChange without waiting for the timeout', async () => {
      const onStepChange = vi.fn()
      await render(<RevealOnStep reveal="two" rootProps={{ defaultOpen: true, onStepChange }} />)
      await tick(0)
      expect(screen.queryByTestId('target-two')).toBe(null)
      await fireEvent.click(next())
      expect(onStepChange).toHaveBeenCalledTimes(1)
      await tick(0)
      expect(byId('target-two')).toBeInTheDocument()
      expect(title()).toHaveTextContent('Search')
      expect(popup()).not.toHaveAttribute('aria-busy')
    })

    it('centers the missing step when onStepChange cancels the target-missing skip', async () => {
      const onStepChange = vi.fn((_id: string, details: any) => {
        if (details.reason === 'target-missing') {
          details.cancel()
        }
      })
      await render(
        <TourDemo
          steps={steps({ two: { target: '#missing' } })}
          rootProps={{ defaultOpen: true, onStepChange }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(3000)
      expect(onStepChange).toHaveBeenCalledTimes(2)
      expect(onStepChange.mock.calls[1][1].reason).toBe('target-missing')
      expect(title()).toHaveTextContent('Search')
      expect(popup()).toHaveAttribute('data-centered')
    })

    it('goes on from the shown step when the step it waits for is removed', async () => {
      const { setProps } = await render(
        <TourDemo
          rootProps={{ defaultOpen: true, targetTimeout: 1000, missingTarget: 'skip' }}
          pageProps={{ hidden: ['target-two'] }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(100)
      expect(popup()).toHaveAttribute('data-resolving')

      await setProps({ steps: [STEPS[0], STEPS[2]] })
      await tick(5000)
      expect(popup()).not.toHaveAttribute('data-resolving')
      expect(title()).toHaveTextContent('Welcome')
      expect(progress()).toHaveTextContent('1 of 2')

      await fireEvent.click(next())
      await tick(5000)
      expect(title()).toHaveTextContent('Settings')
    })

    it('applies missingTarget to the step it waits for after an earlier step is removed', async () => {
      const actionsRef = { current: null as any }
      const { setProps } = await render(
        <TourDemo
          rootProps={{
            defaultOpen: true,
            targetTimeout: 1000,
            missingTarget: 'center',
            actionsRef,
          }}
          pageProps={{ hidden: ['target-three'] }}
        />,
      )
      await tick(0)
      await act(async () => actionsRef.current.goTo('three'))
      await tick(100)
      expect(popup()).toHaveAttribute('data-resolving')

      await setProps({ steps: [STEPS[0], STEPS[2]] })
      await tick(2000)
      expect(title()).toHaveTextContent('Settings')
      expect(popup()).not.toHaveAttribute('data-resolving')
    })

    it('stops waiting when the tour closes', async () => {
      const onOpenChange = vi.fn()
      const onStepChange = vi.fn()
      await render(
        <TourDemo
          steps={steps({ two: { target: '#missing' } })}
          rootProps={{ defaultOpen: true, onOpenChange, onStepChange }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await fireEvent.click(closeButton())
      await tick(5000)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('close-press')
      expect(onStepChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('the aria-describedby token', () => {
    it('adds the Description id beside an existing token and removes only its own on step change and close', async () => {
      const { user } = await render(<TourDemo pageProps={{ describedBy: 'hint' }} />)
      expect(describedBy(byId('target-one'))).toEqual(['hint'])
      await openTour(user)
      const id = description().id
      expect(describedBy(byId('target-one'))).toEqual(['hint', id])
      expect(describedBy(byId('target-two'))).toEqual(['hint'])

      await user.click(next())
      await waitForStep('2 of 3')
      expect(describedBy(byId('target-one'))).toEqual(['hint'])
      expect(describedBy(byId('target-two'))).toEqual(['hint', description().id])

      await user.click(closeButton())
      await waitForClosed()
      expect(describedBy(byId('target-two'))).toEqual(['hint'])
    })

    it('removes the attribute it added to a target that had none', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(describedBy(byId('target-one'))).toEqual([description().id])
      await user.click(closeButton())
      await waitForClosed()
      expect(byId('target-one')).not.toHaveAttribute('aria-describedby')
    })

    it('keeps the token through two steps in a row on one target', async () => {
      const { user } = await render(
        <TourDemo
          steps={steps({ two: { target: '#target-one' } })}
          pageProps={{ describedBy: 'hint' }}
        />,
      )
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      expect(describedBy(byId('target-one'))).toEqual(['hint', description().id])
      await user.click(next())
      await waitForStep('3 of 3')
      expect(describedBy(byId('target-one'))).toEqual(['hint'])
    })

    it('adds no token without a Tour.Description', async () => {
      const { user } = await render(
        <TourDemo description={false} pageProps={{ describedBy: 'hint' }} />,
      )
      await openTour(user)
      await settle()
      expect(describedBy(byId('target-one'))).toEqual(['hint'])
    })

    it('adds no token with describeTarget={false}', async () => {
      const { user } = await render(
        <TourDemo rootProps={{ describeTarget: false }} pageProps={{ describedBy: 'hint' }} />,
      )
      await openTour(user)
      await settle()
      expect(describedBy(byId('target-one'))).toEqual(['hint'])
    })

    it('adds no token anywhere for a virtual target', async () => {
      const { user } = await render(
        <TourDemo steps={steps({ one: { target: virtualElement() } })} />,
      )
      await openTour(user)
      await settle()
      const id = description().id
      const described = Array.from(document.querySelectorAll('[aria-describedby]')).filter(
        (element) => describedBy(element).includes(id),
      )
      expect(described).toEqual([popup()])
    })
  })

  describe('per-step dim and scroll', () => {
    const scrollIntoView = useScrollIntoViewSpy()

    it('renders no Backdrop and keeps the Spotlight for a step with backdrop false', async () => {
      const { user } = await render(
        <TourDemo steps={steps({ two: { backdrop: false } })} pageProps={{ sized: true }} />,
      )
      await openTour(user)
      expect(byId('backdrop')).toBeInTheDocument()
      await user.click(next())
      await waitForStep('2 of 3')
      await waitFor(() => {
        expect(screen.getByTestId('spotlight')).toBeInTheDocument()
      })
      expect(screen.queryByTestId('backdrop')).toBe(null)
    })

    it('renders no Spotlight for a step with spotlight false', async () => {
      const { user } = await render(
        <TourDemo steps={steps({ two: { spotlight: false } })} pageProps={{ sized: true }} />,
      )
      await openTour(user)
      await waitFor(() => {
        expect(screen.getByTestId('spotlight')).toBeInTheDocument()
      })
      await user.click(next())
      await waitForStep('2 of 3')
      await settle()
      expect(screen.queryByTestId('spotlight')).toBe(null)
      expect(byId('backdrop')).toBeInTheDocument()
    })

    it('scrolls the target into view with the nearest options by default', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      await waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalled()
      })
      const call = scrollIntoView.mock.contexts.findIndex(
        (context) => context === byId('target-one'),
      )
      expect(call).not.toBe(-1)
      expect(scrollIntoView.mock.calls[call][0]).toEqual({ block: 'nearest', inline: 'nearest' })
    })

    it('passes a scrollTarget options object as given', async () => {
      const options = { block: 'center', inline: 'start' }
      const { user } = await render(<TourDemo steps={steps({ one: { scrollTarget: options } })} />)
      await openTour(user)
      await waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalledWith(options)
      })
    })

    it('calls a scrollTarget function with the target instead of scrolling', async () => {
      const scrollTarget = vi.fn()
      const { user } = await render(<TourDemo steps={steps({ two: { scrollTarget } })} />)
      await openTour(user)
      expect(scrollTarget).not.toHaveBeenCalled()
      await user.click(next())
      await waitForStep('2 of 3')
      expect(scrollTarget).toHaveBeenCalledTimes(1)
      expect(scrollTarget).toHaveBeenCalledWith(byId('target-two'))
      expect(scrollIntoView.mock.contexts).not.toContain(byId('target-two'))
    })

    it('scrolls nothing with scrollTarget false', async () => {
      const { user } = await render(
        <TourDemo steps={STEPS.map((step) => ({ ...step, scrollTarget: false }))} />,
      )
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      await settle()
      expect(scrollIntoView).not.toHaveBeenCalled()
    })

    it('scrolls nothing for a virtual target', async () => {
      const { user } = await render(
        <TourDemo steps={steps({ one: { target: virtualElement() } })} />,
      )
      await openTour(user)
      await settle()
      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })
})
