// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { renderReasoningDisclosure } from '../reasoning-disclosure-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

describe.skipIf(!isJSDOM)('reasoningDisclosurePrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/reasoning-disclosure')
  let warnings: ReturnType<typeof vi.spyOn>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/reasoning-disclosure')
  })
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(100000)
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const render = (
    options: Record<string, unknown> = {},
    given: Parameters<typeof renderReasoningDisclosure>[2] = {},
  ) => {
    const rendered = renderReasoningDisclosure(k, module, {
      ...given,
      options: { locale: 'en-US', ...options },
    })
    unmounts.push(rendered.unmount)
    return rendered
  }
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)
  const select = (node: Node) => {
    document.getSelection()!.selectAllChildren(node)
    document.dispatchEvent(new Event('selectionchange'))
  }
  /** An app that holds `open` and follows every request, unless `cancels` says no. */
  const control = (open: boolean, cancels: (reason: string) => boolean = () => false) => {
    const asked: [boolean, string][] = []
    const app = {
      asked,
      rendered: undefined as ReturnType<typeof render> | undefined,
      onOpenChange(next: boolean, details: { reason: string; cancel(): void }) {
        asked.push([next, details.reason])
        if (cancels(details.reason)) details.cancel()
        else queueMicrotask(() => app.rendered!.update({ open: next }))
      },
    }
    app.rendered = render({ open, onOpenChange: app.onOpenChange })
    return { asked, rendered: app.rendered }
  }

  describe('parts', () => {
    it('names the Panel by the Trigger while open and marks it for a log around it', () => {
      const { trigger, panel, root } = render({ status: 'running' })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe('panel-id')
      expect(trigger.getAttribute('type')).toBe('button')
      expect(panel.hasAttribute('data-log-ignore')).toBe(true)
      for (const part of [trigger, root]) expect(part.getAttribute('data-status')).toBe('running')
    })

    it('exposes the size of the Panel as its own variables', () => {
      const { panel } = render({ defaultOpen: true })
      expect(panel.getAttribute('style')).toBe(
        '--reasoning-disclosure-panel-height:auto;--reasoning-disclosure-panel-width:auto',
      )
    })

    it('has an empty polite, atomic status region', () => {
      const { status, said } = render({ status: 'running' })
      expect(status.getAttribute('role')).toBe('status')
      expect(status.getAttribute('aria-live')).toBe('polite')
      expect(status.getAttribute('aria-atomic')).toBe('true')
      expect(said()).toBe('')
    })

    it('ignores a press while disabled, and still opens for a run', () => {
      const { trigger, isOpen, update } = render({ disabled: true })
      trigger.click()
      expect(isOpen()).toBe(false)
      update({ disabled: true, status: 'running' })
      expect(isOpen()).toBe(true)
    })
  })

  describe('on the server', () => {
    const server = (options: Record<string, unknown>) => {
      const instance = k.kernel.createInstance(module.reasoningDisclosurePrimitive, {
        host: k.testHost.host('server'),
        options,
      })
      const panel = k.testHost.render(instance as never, 'panel').result
      return {
        present: panel.present,
        transitionStatus: (panel.state as { transitionStatus: unknown }).transitionStatus,
        override: module.getReasoningDisclosurePanelAnimationOverride(instance as never),
        text: module.reasoningDisclosureTimeText(instance.state, instance.options),
      }
    }

    it.each([
      { name: 'a finished', options: {}, present: false },
      { name: 'a finished, open by default,', options: { defaultOpen: true }, present: true },
      { name: 'a running', options: { status: 'running' }, present: true },
      {
        name: 'a running, not opening,',
        options: { status: 'running', openWhileRunning: false },
        present: false,
      },
      {
        name: 'a running, controlled closed,',
        options: { status: 'running', open: false },
        present: false,
      },
    ])('renders $name block with its panel present: $present', ({ options, present }) => {
      expect(server(options).present).toBe(present)
    })

    it('renders a running block open with no mount animation', () => {
      const { transitionStatus, override } = server({ status: 'running' })
      expect(transitionStatus).toBe('idle')
      expect(override).toEqual({ animationName: 'none' })
    })

    it('renders the time of `duration` and not one it would have to measure', () => {
      expect(server({ duration: 4200 }).text).toBe('5 seconds')
      expect(server({ status: 'running', startedAt: 0 }).text).toBe('')
    })
  })

  describe('a run', () => {
    it.each([{ deferred: false }, { deferred: true }])(
      'opens the block and closes it after the delay (deferred: $deferred)',
      async ({ deferred }) => {
        const onOpenChange = vi.fn()
        const { isOpen, update, panel } = render({ onOpenChange }, { deferred })
        await pass(0)
        expect(isOpen()).toBe(false)
        update({ status: 'running' })
        await pass(5000)
        expect(isOpen()).toBe(true)
        expect(panel.isConnected).toBe(true)
        update({ status: 'done' })
        await pass(990)
        expect(isOpen()).toBe(true)
        await pass(100)
        expect(isOpen()).toBe(false)
        expect(panel.isConnected).toBe(false)
        expect(onOpenChange.mock.calls.map(([open, { reason }]) => [open, reason])).toEqual([
          [true, 'run-start'],
          [false, 'run-end'],
        ])
      },
    )

    it('closes a block that mounted running, and says nothing of its opening', async () => {
      const onOpenChange = vi.fn()
      const { isOpen, update } = render({ status: 'running', onOpenChange })
      expect(isOpen()).toBe(true)
      expect(onOpenChange).not.toHaveBeenCalled()
      update({ status: 'done', closeDelay: 0 })
      await pass(0)
      expect(isOpen()).toBe(false)
    })

    it.each([
      { name: '`openWhileRunning={false}`', options: { openWhileRunning: false }, opens: false },
      { name: '`closeWhenDone={false}`', options: { closeWhenDone: false }, opens: true },
      { name: '`defaultOpen`', options: { defaultOpen: true }, opens: true },
    ])('with $name is open: $opens from its start on', async ({ options, opens }) => {
      const { isOpen, update } = render(options)
      update({ status: 'running' })
      expect(isOpen()).toBe(opens)
      update({ status: 'done' })
      await pass(5000)
      expect(isOpen()).toBe(opens)
    })

    it('leaves the block open on an error', async () => {
      const { isOpen, update } = render({ status: 'running' })
      update({ status: 'error' })
      await pass(5000)
      expect(isOpen()).toBe(true)
    })

    it('keeps the block open for another run within the delay', async () => {
      const { isOpen, update } = render({ status: 'running' })
      update({ status: 'done' })
      await pass(500)
      update({ status: 'running' })
      await pass(5000)
      expect(isOpen()).toBe(true)
      update({ status: 'done' })
      await pass(1000)
      expect(isOpen()).toBe(false)
    })

    it('does nothing for a block that mounts finished', async () => {
      const onOpenChange = vi.fn()
      const { isOpen, said, time } = render({ status: 'done', onOpenChange })
      await pass(5000)
      expect(isOpen()).toBe(false)
      expect(said()).toBe('')
      expect(time.textContent).toBe('')
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('the reader', () => {
    it('is not overridden after closing the block', async () => {
      const { isOpen, trigger, update } = render({ status: 'running' })
      trigger.click()
      expect(isOpen()).toBe(false)
      update({ status: 'done' })
      update({ status: 'running' })
      await pass(5000)
      expect(isOpen()).toBe(false)
    })

    it('is not overridden after opening the block', async () => {
      const { isOpen, trigger, update } = render({ status: 'running' })
      trigger.click()
      trigger.click()
      expect(isOpen()).toBe(true)
      update({ status: 'done' })
      await pass(5000)
      expect(isOpen()).toBe(true)
    })

    it('has chosen by a page search', async () => {
      const onOpenChange = vi.fn()
      const { isOpen, panel, update } = render(
        { onOpenChange },
        { panel: { hiddenUntilFound: true } },
      )
      panel.dispatchEvent(new Event('beforematch'))
      expect(isOpen()).toBe(true)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('none')
      update({ status: 'running' })
      update({ status: 'done' })
      await pass(5000)
      expect(isOpen()).toBe(true)
    })

    it('has not chosen by a press the app canceled', async () => {
      const { isOpen, trigger, update } = render({
        status: 'running',
        onOpenChange(_: boolean, details: { reason: string; cancel(): void }) {
          if (details.reason === 'trigger-press') details.cancel()
        },
      })
      trigger.click()
      expect(isOpen()).toBe(true)
      update({ status: 'done' })
      await pass(1000)
      expect(isOpen()).toBe(false)
    })

    describe.each([{ when: 'running' }, { when: 'done' }])('while $when', ({ when }) => {
      const use = async (act: (rendered: ReturnType<typeof render>) => void) => {
        const rendered = render({ status: 'running' })
        if (when === 'running') act(rendered)
        rendered.update({ status: 'done' })
        if (when === 'done') act(rendered)
        await pass(5000)
        return rendered.isOpen()
      }

      it.each([
        {
          name: 'focus that was in the panel',
          act: (rendered: ReturnType<typeof render>) => {
            rendered.link.focus()
            rendered.link.blur()
          },
        },
        {
          name: 'a selection that was in the panel',
          act: (rendered: ReturnType<typeof render>) => {
            select(rendered.viewport)
            select(document.head)
          },
        },
        {
          name: 'a selection that ran across the panel',
          act: (rendered: ReturnType<typeof render>) => {
            rendered.root.before('Question')
            rendered.root.after('Answer')
            select(document.body)
            select(document.head)
          },
        },
      ])('is not overridden after $name', async ({ act }) => {
        expect(await use(act)).toBe(true)
      })

      it.each([
        {
          name: 'focus on the trigger',
          act: (rendered: ReturnType<typeof render>) => rendered.trigger.focus(),
        },
        {
          name: 'a selection outside the panel',
          act: () => {
            const text = document.createElement('p')
            text.textContent = 'Outside'
            document.body.append(text)
            select(text)
          },
        },
      ])('has not chosen by $name', async ({ act }) => {
        expect(await use(act)).toBe(false)
      })
    })
  })

  describe('controlled', () => {
    it('asks for each change and follows the app', async () => {
      const { asked, rendered } = control(false)
      rendered.update({ status: 'running' })
      expect(rendered.isOpen()).toBe(false)
      await pass(0)
      expect(rendered.isOpen()).toBe(true)
      rendered.update({ status: 'done' })
      await pass(1000)
      expect(rendered.isOpen()).toBe(false)
      expect(asked).toEqual([
        [true, 'run-start'],
        [false, 'run-end'],
      ])
    })

    it('asks when it mounts running and closed', () => {
      const onOpenChange = vi.fn()
      render({ status: 'running', open: false, onOpenChange })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('run-start')
    })

    it('stops asking after a press', async () => {
      const { asked, rendered } = control(false)
      rendered.update({ status: 'running' })
      await pass(0)
      rendered.trigger.click()
      await pass(0)
      rendered.update({ status: 'done' })
      rendered.update({ status: 'running' })
      await pass(5000)
      expect(asked).toEqual([
        [true, 'run-start'],
        [false, 'trigger-press'],
      ])
      expect(rendered.isOpen()).toBe(false)
    })

    it('does not close what the app opened after it canceled the opening', async () => {
      const { asked, rendered } = control(false, () => true)
      rendered.update({ status: 'running' })
      await pass(0)
      expect(rendered.isOpen()).toBe(false)
      rendered.update({ open: true })
      rendered.update({ status: 'done' })
      await pass(5000)
      expect(asked).toEqual([[true, 'run-start']])
    })

    it('stays open when the app cancels the closing', async () => {
      const { asked, rendered } = control(false, (reason) => reason === 'run-end')
      rendered.update({ status: 'running' })
      await pass(0)
      rendered.update({ status: 'done' })
      await pass(5000)
      expect(asked.at(-1)).toEqual([false, 'run-end'])
      expect(asked).toHaveLength(2)
      expect(rendered.isOpen()).toBe(true)
    })
  })

  describe('the time', () => {
    it('counts the seconds of a run, hidden from assistive technology', async () => {
      const onDurationChange = vi.fn()
      const { time, update } = render({ onDurationChange })
      update({ status: 'running' })
      expect(time.textContent).toBe('1 second')
      expect(time.getAttribute('aria-hidden')).toBe('true')
      await pass(1000)
      expect(time.textContent).toBe('1 second')
      await pass(1)
      expect(time.textContent).toBe('2 seconds')
      await pass(1499)
      expect(time.textContent).toBe('3 seconds')
      expect(onDurationChange).not.toHaveBeenCalled()
      update({ status: 'done' })
      expect(time.hasAttribute('aria-hidden')).toBe(false)
      await pass(5000)
      expect(time.textContent).toBe('3 seconds')
      expect(onDurationChange).toHaveBeenCalledTimes(1)
      expect(onDurationChange.mock.calls[0][0]).toBe(2500)
      expect(onDurationChange.mock.calls[0][1].reason).toBe('run-end')
    })

    it('starts again for another run', async () => {
      const onDurationChange = vi.fn()
      const { time, update } = render({ status: 'running', onDurationChange })
      await pass(4000)
      update({ status: 'done' })
      update({ status: 'running' })
      expect(time.textContent).toBe('1 second')
      await pass(1500)
      update({ status: 'error' })
      expect(time.textContent).toBe('2 seconds')
      expect(onDurationChange.mock.calls.map(([duration]) => duration)).toEqual([4000, 1500])
    })

    it('is measured with no Time mounted, without ticking', async () => {
      const onDurationChange = vi.fn()
      const { instance, update } = render({ onDurationChange }, { time: false })
      update({ status: 'running' })
      await pass(3000)
      expect((instance.state as { measured?: number }).measured).toBe(undefined)
      update({ status: 'done' })
      expect(onDurationChange.mock.calls[0][0]).toBe(3000)
    })

    it('counts from `startedAt`, also when it comes during the run', async () => {
      const { time, update } = render({ status: 'running', startedAt: 100000 - 61000 })
      expect(time.textContent).toBe('1 minute, 1 second')
      update({ startedAt: 100000 - 5000 })
      expect(time.textContent).toBe('5 seconds')
      await pass(1001)
      expect(time.textContent).toBe('7 seconds')
    })

    it('does not follow the wall clock once it runs', async () => {
      const { time } = render({ status: 'running' })
      vi.setSystemTime(0)
      await pass(1500)
      expect(time.textContent).toBe('2 seconds')
    })

    it('is the `duration` when there is one', async () => {
      const { time, update, said } = render({ duration: 65000 })
      expect(time.textContent).toBe('1 minute, 5 seconds')
      update({ status: 'running', duration: undefined })
      await pass(1500)
      update({ status: 'done', duration: 8000 })
      expect(time.textContent).toBe('8 seconds')
      expect(said()).toBe('Finished after 8 seconds')
    })

    it('warns once about a time that cannot be', () => {
      const { update } = render({ duration: -1 })
      update({ duration: -2 })
      expect(warnings).toHaveBeenCalledTimes(1)
      expect(warnings.mock.calls[0][0]).toContain('`duration`')
    })
  })

  describe('the message', () => {
    it.each([
      { status: 'done', labels: undefined, message: 'Finished after 2 seconds' },
      { status: 'error', labels: undefined, message: 'Failed after 2 seconds' },
      {
        status: 'done',
        labels: { done: 'Searched for {time}' },
        message: 'Searched for 2 seconds',
      },
      { status: 'done', labels: { done: '' }, message: '' },
    ])('is "$message" once a run is $status', async ({ status, labels, message }) => {
      const { said, trigger, update } = render({ status: 'running', labels })
      await pass(1500)
      trigger.click()
      expect(said()).toBe('')
      update({ status })
      expect(said()).toBe(message)
      await pass(7000)
      expect(said()).toBe('')
      trigger.click()
      await pass(1000)
      expect(said()).toBe('')
    })

    it('goes when another run starts', () => {
      const { said, update } = render({ status: 'running' })
      update({ status: 'done' })
      expect(said()).toBe('Finished after 1 second')
      update({ status: 'running' })
      expect(said()).toBe('')
    })
  })

  describe('detached', () => {
    it('goes on with its run when it is attached again', async () => {
      const onOpenChange = vi.fn()
      const { attach, detach, isOpen, time, update } = render({ onOpenChange })
      update({ status: 'running' })
      await pass(1500)
      detach()
      attach()
      await pass(1000)
      expect(time.textContent).toBe('3 seconds')
      update({ status: 'done' })
      detach()
      attach()
      expect(isOpen()).toBe(true)
      await pass(1000)
      expect(isOpen()).toBe(false)
      expect(onOpenChange).toHaveBeenCalledTimes(2)
    })

    it('gives no time for a run that ended meanwhile', () => {
      const onDurationChange = vi.fn()
      const { attach, detach, said, time, update } = render({
        status: 'running',
        onDurationChange,
      })
      detach()
      update({ status: 'done' })
      attach()
      expect(time.textContent).toBe('')
      expect(said()).toBe('Finished')
      expect(onDurationChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'the tick of a run', status: 'running' },
      { name: 'the delay after a run', status: 'done' },
    ])('stops $name', async ({ status }) => {
      const onOpenChange = vi.fn()
      const { detach, update } = render({ status: 'running', onOpenChange })
      await pass(100)
      update({ status })
      await pass(100)
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      detach()
      expect(vi.getTimerCount()).toBe(0)
      await pass(5000)
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })
})
