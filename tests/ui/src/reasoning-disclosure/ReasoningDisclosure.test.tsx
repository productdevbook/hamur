import * as React from 'react'
import { act } from '@mui/internal-test-utils'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { frames, reasons, settle, tick, values } from '../neutral/timing'
import {
  Block,
  InLog,
  ReasoningDisclosure,
  byTestId,
  distance,
  expanded,
  focus,
  panel,
  ported,
  press,
  reveal,
  root,
  scrollTo,
  select,
  spoken,
  status,
  time,
  trigger,
  useRunClock,
  viewport,
} from './fixtures'

/**
 * The behavior tests of ReasoningDisclosure. Upstream has no such part, so this file is the spec: it
 * is written once in the neutral form and runs on every adapter and on the React mirror.
 */

// A custom element takes no `render` prop and no function as `className`.
const customElementParts = customElements.get('hamur-reasoning-disclosure') != null

describe.skipIf(!ported)('<ReasoningDisclosure />', () => {
  const renderer = createRenderer()
  const { renderToString } = renderer
  /** `setProps` here adds to the props given before, not only to the ones first rendered. */
  const render = async (...args: Parameters<typeof renderer.render>) => {
    const result = await renderer.render(...args)
    let current = {}
    const setProps = async (next: object) => {
      await result.setProps((current = { ...current, ...next }))
      await settle()
    }
    return { ...result, setProps }
  }

  describe('on a clock', () => {
    useRunClock()

    describe('markup', () => {
      it('renders a button, a time, a panel, a viewport and a hidden status region', async () => {
        await render(<Block rootProps={{ defaultOpen: true }} />)

        expect(trigger().tagName).toBe('BUTTON')
        expect(trigger()).toHaveAttribute('type', 'button')
        expect(trigger()).toContainElement(time())
        expect(panel()).toContainElement(viewport())
        expect(status()).toHaveAttribute('role', 'status')
        expect(status()).toHaveAttribute('aria-live', 'polite')
        expect(status()).toHaveAttribute('aria-atomic', 'true')
        expect(['absolute', 'fixed']).toContain(status().style.position)
        expect(spoken()).toBe('')
        expect(trigger()).not.toContainElement(status())
      })

      it('names the Panel by the Trigger only while open', async () => {
        await render(<Block />)
        expect(expanded()).toBe(false)
        expect(trigger()).not.toHaveAttribute('aria-controls')
        expect(panel()).toBe(null)

        await press()

        expect(expanded()).toBe(true)
        expect(panel()!.id).not.toBe('')
        expect(trigger()).toHaveAttribute('aria-controls', panel()!.id)
        expect(trigger()).toHaveAttribute('data-panel-open', '')
        expect(panel()).toHaveAttribute('data-open', '')
        expect(panel()).toHaveAttribute('data-log-ignore')
        expect(root()).toHaveAttribute('data-open', '')
        expect(root()).not.toHaveAttribute('data-closed')
      })

      it.each(['running', 'done', 'error'] as const)(
        'says the status "%s" on the Root, the Trigger and the Time',
        async (run) => {
          await render(<Block status={run} />)

          for (const element of [root(), trigger(), time()]) {
            expect(element).toHaveAttribute('data-status', run)
          }
          expect(time().getAttribute('aria-hidden')).toBe(run === 'running' ? 'true' : null)
        },
      )

      it('ignores a press while disabled, and still opens for a run', async () => {
        const { setProps } = await render(<Block rootProps={{ disabled: true }} />)
        expect(root()).toHaveAttribute('data-disabled', '')
        expect(trigger()).toHaveAttribute('data-disabled', '')

        await press()
        expect(expanded()).toBe(false)

        await setProps({ status: 'running' })
        expect(expanded()).toBe(true)
      })

      it.skipIf(customElementParts)('hands each part its state', async () => {
        const name =
          (...keys: string[]) =>
          (state: Record<string, unknown>) =>
            keys.map((key) => String(state[key])).join('-')
        await render(
          <Block
            status="running"
            rootProps={{ className: name('status', 'open', 'disabled') }}
            triggerProps={{ className: name('status', 'open', 'disabled') }}
            timeProps={{ className: name('status') }}
            panelProps={{ className: name('status', 'open') }}
          />,
        )

        expect(root()).toHaveAttribute('class', 'running-true-false')
        expect(trigger()).toHaveAttribute('class', 'running-true-false')
        expect(time()).toHaveAttribute('class', 'running')
        expect(panel()).toHaveAttribute('class', 'running-true')
      })

      it.skipIf(customElementParts)(
        'keeps the attributes of a part rendered through render',
        async () => {
          await render(<Block status="running" rootProps={{ render: <section /> }} />)

          expect(root().tagName).toBe('SECTION')
          expect(root()).toHaveAttribute('data-status', 'running')
        },
      )
    })

    describe('a run', () => {
      it('opens the block, and closes it the delay after it is done', async () => {
        const onOpenChange = vi.fn()
        const { setProps } = await render(<Block rootProps={{ onOpenChange }} />)
        expect(expanded()).toBe(false)

        await setProps({ status: 'running' })
        await tick(5000)
        expect(expanded()).toBe(true)

        await setProps({ status: 'done' })
        await tick(900)
        expect(expanded()).toBe(true)
        await tick(200)

        expect(expanded()).toBe(false)
        expect(values(onOpenChange)).toEqual([true, false])
        expect(reasons(onOpenChange)).toEqual(['run-start', 'run-end'])
      })

      it.each([
        { name: 'by default', rootProps: {}, during: true, after: false },
        {
          name: 'without openWhileRunning',
          rootProps: { openWhileRunning: false },
          during: false,
          after: false,
        },
        {
          name: 'without closeWhenDone',
          rootProps: { closeWhenDone: false },
          during: true,
          after: true,
        },
        { name: 'with defaultOpen', rootProps: { defaultOpen: true }, during: true, after: true },
      ])(
        'is open during: $during, and after: $after, $name',
        async ({ rootProps, during, after }) => {
          const { setProps } = await render(<Block rootProps={rootProps} />)

          await setProps({ status: 'running' })
          await tick(100)
          expect(expanded()).toBe(during)

          await setProps({ status: 'done' })
          await tick(5000)
          expect(expanded()).toBe(after)
        },
      )

      it('takes `closeDelay`', async () => {
        const { setProps } = await render(
          <Block status="running" rootProps={{ closeDelay: 3000 }} />,
        )

        await setProps({ status: 'done' })
        await tick(2900)
        expect(expanded()).toBe(true)
        await tick(200)
        expect(expanded()).toBe(false)
      })

      it('stays open on an error', async () => {
        const { setProps } = await render(<Block status="running" />)

        await setProps({ status: 'error' })
        await tick(5000)

        expect(expanded()).toBe(true)
      })

      it('is open in the first render of a block mounted running, and closes it', async () => {
        const onOpenChange = vi.fn()
        const { setProps } = await render(<Block status="running" rootProps={{ onOpenChange }} />)
        expect(expanded()).toBe(true)
        expect(onOpenChange).not.toHaveBeenCalled()

        await setProps({ status: 'done' })
        await tick(1100)

        expect(expanded()).toBe(false)
      })

      it('waits for a second run that starts within the delay', async () => {
        const { setProps } = await render(<Block status="running" />)

        await setProps({ status: 'done' })
        await tick(500)
        await setProps({ status: 'running' })
        await tick(2000)
        expect(expanded()).toBe(true)

        await setProps({ status: 'done' })
        await tick(1100)
        expect(expanded()).toBe(false)
      })

      it.each(['done', 'error'] as const)(
        'does nothing for a block mounted "%s": closed, silent and untimed',
        async (run) => {
          const onOpenChange = vi.fn()
          const onDurationChange = vi.fn()
          await render(<Block status={run} rootProps={{ onOpenChange, onDurationChange }} />)
          await tick(5000)

          expect(expanded()).toBe(false)
          expect(spoken()).toBe('')
          expect(time().textContent).toBe('')
          expect(onOpenChange).not.toHaveBeenCalled()
          expect(onDurationChange).not.toHaveBeenCalled()
        },
      )
    })

    describe('the reader', () => {
      it('is not overridden after closing the block', async () => {
        const { setProps } = await render(<Block status="running" />)
        await press()
        expect(expanded()).toBe(false)

        await setProps({ status: 'done' })
        await setProps({ status: 'running' })
        await tick(100)

        expect(expanded()).toBe(false)
      })

      it('is not overridden after opening the block', async () => {
        const { setProps } = await render(<Block />)
        await press()

        await setProps({ status: 'running' })
        await setProps({ status: 'done' })
        await tick(5000)

        expect(expanded()).toBe(true)
      })

      it.each([
        { name: 'focus in the panel', use: () => focus(byTestId('source')), open: true },
        { name: 'focus outside the panel', use: () => focus(byTestId('next')), open: false },
        { name: 'a selection in the panel', use: () => select(byTestId('line-1')), open: true },
        {
          name: 'a selection outside the panel',
          use: () => select(byTestId('outside')),
          open: false,
        },
      ])('leaves the block open: $open, after $name during the run', async ({ use, open }) => {
        const { setProps } = await render(<Block status="running" />)

        await use()
        await setProps({ status: 'done' })
        await tick(5000)

        expect(expanded()).toBe(open)
      })

      it('keeps the choice of focus in the panel after the focus has left', async () => {
        const { setProps } = await render(<Block status="running" />)
        await focus(byTestId('source'))
        await focus(byTestId('next'))

        await setProps({ status: 'done' })
        await tick(5000)

        expect(expanded()).toBe(true)
      })

      it('keeps the block open after focus in the panel during the delay', async () => {
        const { setProps } = await render(<Block status="running" />)
        await setProps({ status: 'done' })
        await tick(500)

        await focus(byTestId('source'))
        await tick(5000)

        expect(expanded()).toBe(true)
        expect(document.activeElement).toBe(byTestId('source'))
      })

      it.each([
        { name: 'a page search', found: true, asked: ['none'] },
        { name: 'no page search', found: false, asked: ['run-start'] },
      ])('asks for $asked on the next run after $name', async ({ found, asked }) => {
        const onOpenChange = vi.fn()
        const { setProps } = await render(
          <Block
            panelProps={{ hiddenUntilFound: true }}
            rootProps={{ open: false, onOpenChange }}
          />,
        )

        if (found) await reveal()
        await setProps({ status: 'running' })
        await tick(100)

        expect(reasons(onOpenChange)).toEqual(asked)
      })
    })

    describe('prop: open', () => {
      it('asks for each change and follows the app', async () => {
        const onOpenChange = vi.fn()
        const { setProps } = await render(<Block rootProps={{ open: false, onOpenChange }} />)

        await setProps({ status: 'running' })
        expect(reasons(onOpenChange)).toEqual(['run-start'])
        expect(expanded()).toBe(false)

        await setProps({ rootProps: { open: true, onOpenChange } })
        expect(expanded()).toBe(true)

        await setProps({ status: 'done' })
        await tick(1100)

        expect(values(onOpenChange)).toEqual([true, false])
        expect(reasons(onOpenChange)).toEqual(['run-start', 'run-end'])
        expect(expanded()).toBe(true)
      })

      it('asks for nothing after a press', async () => {
        const onOpenChange = vi.fn()
        const { setProps } = await render(<Block rootProps={{ open: false, onOpenChange }} />)
        await press()

        await setProps({ status: 'running' })
        await setProps({ status: 'done' })
        await tick(5000)

        expect(reasons(onOpenChange)).toEqual(['trigger-press'])
      })

      it.each([
        { canceled: 'run-start', open: false, asked: ['run-start'] },
        { canceled: 'run-end', open: true, asked: ['run-start', 'run-end'] },
        { canceled: 'nothing', open: false, asked: ['run-start', 'run-end'] },
      ])('honors cancel() of $canceled', async ({ canceled, open, asked }) => {
        const onOpenChange = vi.fn((next: boolean, details: any) => {
          if (details.reason === canceled) details.cancel()
        })
        const { setProps } = await render(<Block rootProps={{ onOpenChange }} />)

        await setProps({ status: 'running' })
        await tick(100)
        await setProps({ status: 'done' })
        await tick(5000)

        expect(expanded()).toBe(open)
        expect(reasons(onOpenChange)).toEqual(asked)
      })
    })

    describe('the time', () => {
      it('counts the seconds of a run and keeps the last one', async () => {
        const onDurationChange = vi.fn()
        const { setProps } = await render(<Block rootProps={{ onDurationChange }} />)
        expect(time().textContent).toBe('')

        await setProps({ status: 'running' })
        await tick(200)
        expect(time().textContent).toBe('1 second')
        await tick(2000)
        expect(time().textContent).toBe('3 seconds')

        await setProps({ status: 'done' })
        await tick(5000)

        expect(time().textContent).toBe('3 seconds')
        expect(onDurationChange).toHaveBeenCalledTimes(1)
        expect(onDurationChange.mock.calls[0][0]).toBe(2200)
        expect(onDurationChange.mock.calls[0][1].reason).toBe('run-end')
      })

      it('starts again for another run', async () => {
        const { setProps } = await render(<Block status="running" />)
        await tick(4000)
        await setProps({ status: 'done' })

        await setProps({ status: 'running' })
        await tick(200)

        expect(time().textContent).toBe('1 second')
      })

      it('counts from `startedAt`', async () => {
        await render(<Block status="running" rootProps={{ startedAt: Date.now() - 60_000 }} />)
        await tick(1500)

        expect(time().textContent).toBe('1 minute, 2 seconds')
      })

      it('shows `duration` over the measured time, which is still reported', async () => {
        const onDurationChange = vi.fn()
        const { setProps } = await render(
          <Block status="running" rootProps={{ duration: 65_000, onDurationChange }} />,
        )
        await tick(2000)
        expect(time().textContent).toBe('1 minute, 5 seconds')

        await setProps({ status: 'done' })

        expect(time().textContent).toBe('1 minute, 5 seconds')
        expect(spoken()).toBe('Finished after 1 minute, 5 seconds')
        expect(values(onDurationChange)).toEqual([2000])
      })

      it('shows the `duration` of a stored message', async () => {
        await render(<Block rootProps={{ duration: 4200 }} />)

        expect(time().textContent).toBe('5 seconds')
        expect(spoken()).toBe('')
      })

      it('writes the time in `locale`', async () => {
        await render(<Block rootProps={{ duration: 5000, locale: 'de-DE' }} />)

        expect(time().textContent).toBe('5 Sekunden')
      })
    })

    describe('the message', () => {
      /** Every text the Status is given from here on. */
      const listen = () => {
        const written: string[] = []
        const observer = new MutationObserver(() => {
          const text = spoken()
          if (text && written.at(-1) !== text) written.push(text)
        })
        observer.observe(status(), { childList: true, characterData: true, subtree: true })
        onTestFinished(() => observer.disconnect())
        return written
      }

      it('is written once per run, and for nothing else', async () => {
        const { setProps } = await render(<Block />)
        const written = listen()

        await press()
        await press()
        await setProps({ status: 'running' })
        await tick(3000)
        await setProps({ lines: 5 })
        await press()
        await press()
        expect(written).toEqual([])

        await setProps({ status: 'done' })
        await tick(8000)

        expect(written).toEqual(['Finished after 3 seconds'])
        expect(spoken()).toBe('')
      })

      it.each([
        { run: 'done', labels: undefined, text: 'Finished after 2 seconds' },
        { run: 'error', labels: undefined, text: 'Failed after 2 seconds' },
        { run: 'done', labels: { done: 'Searched for {time}' }, text: 'Searched for 2 seconds' },
        { run: 'done', labels: { done: '' }, text: '' },
      ] as const)('says "$text" when a run ends as $run', async ({ run, labels, text }) => {
        const { setProps } = await render(<Block status="running" rootProps={{ labels }} />)
        await tick(2000)

        await setProps({ status: run })
        await tick(50)

        expect(spoken()).toBe(text)
      })

      it('goes when another run starts', async () => {
        const { setProps } = await render(<Block status="running" />)
        await setProps({ status: 'done' })
        await tick(50)
        expect(spoken()).not.toBe('')

        await setProps({ status: 'running' })

        expect(spoken()).toBe('')
      })

      it('works without a Status part', async () => {
        const onDurationChange = vi.fn()
        const { setProps } = await render(
          <Block status="running" withStatus={false} rootProps={{ onDurationChange }} />,
        )

        await setProps({ status: 'done' })
        await tick(1100)

        expect(expanded()).toBe(false)
        expect(onDurationChange).toHaveBeenCalledTimes(1)
      })

      it('leaves the trace out of what a Log around the block announces', async () => {
        const { setProps } = await render(<InLog run="running" />)
        await tick(1000)

        await setProps({ run: 'done' })
        await tick(150)

        const said = byTestId('log-status').textContent
        expect(said).toContain('The answer')
        expect(said).not.toContain('Private trace')
      })
    })
  })

  describe.skipIf(isJSDOM)('the Viewport', () => {
    const tabStop = () =>
      ['role', 'tabindex', 'aria-labelledby'].map((name) => viewport().getAttribute(name))

    it('has a role, a name and a tab stop only while it overflows', async () => {
      const { setProps } = await render(<Block status="running" lines={1} />)
      await frames(4)
      expect(tabStop()).toEqual([null, null, null])

      await setProps({ lines: 20 })
      await frames(4)

      expect(tabStop()).toEqual(['group', '0', trigger().id])
      expect(trigger().id).not.toBe('')
    })

    it('stays at its end while running, until the reader scrolls back', async () => {
      const { setProps } = await render(<Block status="running" lines={20} />)
      await frames(4)
      expect(distance()).toBeLessThan(1)
      expect(viewport()).toHaveAttribute('data-following')

      await setProps({ lines: 30 })
      await frames(4)
      expect(distance()).toBeLessThan(1)

      await scrollTo(50)
      expect(viewport()).not.toHaveAttribute('data-following')
      await setProps({ lines: 40 })
      await frames(4)
      expect(viewport().scrollTop).toBe(50)

      await scrollTo(viewport().scrollHeight)
      expect(viewport()).toHaveAttribute('data-following')
    })

    it.each([
      { name: 'a scroll back', back: true, open: true },
      { name: 'no scroll', back: false, open: false },
    ])('leaves the block open: $open, after $name', async ({ back, open }) => {
      const { setProps } = await render(
        <Block status="running" lines={20} rootProps={{ closeDelay: 200 }} />,
      )
      await frames(4)
      if (back) await scrollTo(50)

      await setProps({ status: 'done' })

      await vi.waitFor(() => expect(status().textContent).not.toBe(''))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 500))
      })
      await frames(4)
      expect(expanded()).toBe(open)
    })

    it('shows the output that ends a run, and follows nothing after it', async () => {
      const { setProps } = await render(
        <Block status="running" lines={20} rootProps={{ closeWhenDone: false }} />,
      )
      await frames(4)

      await setProps({ status: 'done', lines: 30 })
      await frames(4)
      expect(distance()).toBeLessThan(1)
      expect(viewport()).not.toHaveAttribute('data-following')

      const { scrollTop } = viewport()
      await setProps({ lines: 40 })
      await frames(4)
      expect(viewport().scrollTop).toBe(scrollTop)
    })

    it('follows another run whose first output comes with it', async () => {
      const { setProps } = await render(
        <Block status="running" lines={20} rootProps={{ closeWhenDone: false }} />,
      )
      await setProps({ status: 'done' })
      await frames(4)
      expect(distance()).toBeLessThan(1)

      await setProps({ status: 'running', lines: 30 })
      await frames(4)

      expect(distance()).toBeLessThan(1)
      expect(viewport()).toHaveAttribute('data-following')
    })

    it('opens a finished block at its start', async () => {
      await render(<Block lines={20} />)

      await press()
      await frames(4)

      expect(viewport().scrollTop).toBe(0)
      expect(viewport()).toHaveAttribute('data-at-start')
    })
  })

  describe('server rendering', () => {
    const part = (container: HTMLElement, id: string) =>
      container.querySelector<HTMLElement>(`[data-testid="${id}"]`)

    it.each([
      { run: 'running', open: 'true' },
      { run: 'done', open: 'false' },
      { run: 'error', open: 'false' },
    ] as const)('renders a $run block with aria-expanded="$open"', async ({ run, open }) => {
      const { container } = await renderToString(<Block status={run} />)

      expect(part(container, 'trigger')).toHaveAttribute('aria-expanded', open)
      expect(part(container, 'panel') === null).toBe(open === 'false')
      expect(part(container, 'status')!.textContent).toBe('')
      expect(part(container, 'time')!.textContent).toBe('')
    })

    it('renders the time only from `duration`', async () => {
      const { container } = await renderToString(<Block rootProps={{ duration: 4200 }} />)

      expect(part(container, 'time')!.textContent).toBe('5 seconds')
    })

    it.skipIf(isJSDOM).each([
      { name: 'scrolled', top: 50, end: false },
      { name: 'did not scroll', top: 0, end: true },
    ])('is at its end: $end, for a reader who $name before hydration', async ({ top, end }) => {
      const { container, hydrate } = await renderToString(<Block status="running" lines={20} />)
      part(container, 'viewport')!.scrollTop = top

      await hydrate()
      await frames(4)

      if (!end) expect(viewport().scrollTop).toBe(top)
      expect(distance() < 1).toBe(end)
    })

    it.each(['running', 'done'] as const)(
      'hydrates a %s block without a warning or an error',
      async (run) => {
        const { hydrate } = await renderToString(<Block status={run} />)

        await expect(async () => {
          await expect(async () => {
            await hydrate()
          }).not.toErrorDev()
        }).not.toWarnDev()
        await settle()

        expect(expanded()).toBe(run === 'running')
      },
    )
  })
})

describe.skipIf(!ported)('<ReasoningDisclosure /> exports', () => {
  it('has the six parts', () => {
    for (const name of ['Root', 'Trigger', 'Time', 'Panel', 'Viewport', 'Status']) {
      expect(ReasoningDisclosure[name]).toBeDefined()
    }
  })
})
