import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAgent, registerTools } from '../../../../packages/ui-dom/src/agent/index'
import type { Agent } from '../../../../packages/ui-dom/src/agent/index'

export function defineSafetySuite(
  mount: (fixture: string, root: Element | ShadowRoot) => Promise<() => void>,
) {
  describe('agent boundaries', () => {
    let agent: Agent
    let host: HTMLElement
    let clear: () => void
    async function setup(
      fixture: string,
      options: Partial<Parameters<typeof createAgent>[0]> = {},
    ) {
      host = document.body.appendChild(document.createElement('div'))
      agent = createAgent({ allow: () => true, ...options })
      clear = await mount(fixture, host)
    }
    afterEach(() => {
      agent?.destroy()
      clear?.()
      host?.remove()
    })
    const change = { label: 'Control', action: 'setChecked', args: { checked: true } }
    it('does not grant a shadow root control of the host’s light DOM', async () => {
      await setup('control')
      const shadow = host.attachShadow({ mode: 'open' })
      shadow.append(document.createElement('slot'))
      const scoped = createAgent({ root: shadow, allow: () => true })
      try {
        expect((await scoped.act({ steps: [change] })).ok).toBe(false)
        expect(scoped.snapshot().entries).toEqual([])
        expect(host.querySelector('[role=switch]')?.getAttribute('aria-checked')).toBe('false')
      } finally {
        scoped.destroy()
      }
    })
    it('goes on after a setter whose value is already set', async () => {
      await setup('control')
      const result = await agent.act({ steps: [{ ...change, args: { checked: false } }, change] })
      expect(result.ok).toBe(true)
      expect(result.steps).toHaveLength(2)
      expect(host.querySelector('[role=switch]')?.getAttribute('aria-checked')).toBe('true')
    })
    it('requires an app policy', () => {
      expect(() => createAgent({} as never)).toThrow(/allow/)
    })
    it.each(['readonly', 'controlled'])('rejects a %s switch', async (fixture) => {
      await setup(fixture)
      expect((await agent.act({ steps: [change] })).ok).toBe(false)
      expect(host.querySelector('[role=switch]')?.getAttribute('aria-checked')).toBe('false')
    })
    it.each([
      'data-agent-hidden',
      'data-agent-secret',
      'aria-disabled',
      'aria-readonly',
      'inert',
      'hidden',
      'aria-hidden',
    ])('checks %s again after approval', async (mark) => {
      await setup('control', {
        allow: async () => {
          host.querySelector('[role=switch]')!.setAttribute(mark, 'true')
          return true
        },
      })
      expect((await agent.act({ steps: [change] })).ok).toBe(false)
      expect(host.querySelector('[role=switch]')?.getAttribute('aria-checked')).toBe('false')
    })
    it('keeps secrets, linked labels and validation messages out of results', async () => {
      await setup('secrets')
      host.querySelector<HTMLInputElement>('#native')!.type = 'text'
      const page = agent.snapshot()
      expect(JSON.stringify(page)).not.toMatch(/canary|1234|payment-card|password-input|otp-field/i)
      expect(agent.query({ text: 'canary' }).entries).toEqual([])
      expect(page.entries.some((e) => e.label === 'Control')).toBe(true)
    })
    it('does not expose files, object options or media', async () => {
      await setup('objects')
      const page = agent.snapshot()
      expect(page.entries.map((e) => e.kind)).toContain('file-upload')
      for (const entry of page.entries) expect(entry.state).toEqual({})
    })
    it('paginates by bytes and entries and binds cursors to queries', async () => {
      await setup('large')
      const seen = new Set<string>()
      let page = agent.snapshot()
      expect(page.nextCursor).toBeTruthy()
      expect(agent.query({ text: 'other', cursor: page.nextCursor }).entries).toEqual([])
      for (;;) {
        expect(new TextEncoder().encode(JSON.stringify(page)).length).toBeLessThanOrEqual(8192)
        expect(page.entries.length).toBeLessThanOrEqual(25)
        for (const entry of page.entries) seen.add(entry.ref)
        if (!page.nextCursor) break
        page = agent.snapshot({ cursor: page.nextCursor })
      }
      expect(seen.size).toBe(61)
    })
    it('scopes names to the shadow tree and rejects a different document', async () => {
      await setup('control')
      const shadow = host.attachShadow({ mode: 'open' })
      const outside = document.createElement('span')
      outside.id = 'elsewhere'
      outside.textContent = 'canary'
      host.append(outside)
      const frame = document.createElement('iframe')
      shadow.append(frame)
      const unmount = await mount('shadow', shadow)
      const dispose = await mount('frame', frame.contentDocument!.body)
      try {
        const nested = createAgent({ root: frame.contentDocument!, allow: () => true })
        expect(nested.query({ text: 'frame' }).entries).toHaveLength(1)
        host.setAttribute('data-agent-secret', '')
        expect(nested.query({ text: 'frame' }).entries).toEqual([])
        host.removeAttribute('data-agent-secret')
        nested.destroy()
        const scoped = createAgent({ root: shadow, allow: () => true })
        expect(scoped.snapshot().entries.map((e) => e.label)).toEqual([''])
        expect(JSON.stringify(agent.snapshot())).not.toMatch(/canary|frame/)
        expect((await scoped.act({ steps: [{ ...change, label: '' }] })).ok).toBe(false)
        scoped.destroy()
      } finally {
        dispose()
        unmount()
      }
    })
    it('follows a long list across pages without losing an item', async () => {
      await setup('many-items')
      const items: string[] = []
      let page = agent.query({ text: 'City' })
      for (;;) {
        expect(new TextEncoder().encode(JSON.stringify(page)).length).toBeLessThanOrEqual(8192)
        items.push(...page.entries.flatMap((e) => e.items ?? []))
        if (!page.nextCursor) break
        page = agent.query({ text: 'City', cursor: page.nextCursor })
      }
      expect(items).toEqual(Array.from({ length: 200 }, (_, i) => 'City ' + i))
    })
    it('rejects a replacement under the same name during approval', async () => {
      await setup('control', {
        allow: async () => {
          clear()
          clear = await mount('control', host)
          return true
        },
      })
      expect((await agent.act({ steps: [change] })).ok).toBe(false)
      expect(host.querySelector('[role=switch]')?.getAttribute('aria-checked')).toBe('false')
    })
    it('releases the target on cancellation while awaiting approval', async () => {
      const controller = new AbortController()
      const allow = vi
        .fn()
        .mockImplementationOnce(() => new Promise(() => {}))
        .mockReturnValue(true)
      await setup('control', { allow })
      const pending = agent.act({ steps: [change] }, { signal: controller.signal })
      controller.abort()
      expect((await pending).ok).toBe(false)
      expect((await agent.act({ steps: [change] })).ok).toBe(true)
      expect(allow).toHaveBeenCalledTimes(2)
    })
    it('acts on a checkbox mounted after registration', async () => {
      await setup('control')
      const registerTool = vi.fn(
        async (_tool: { name: string; execute(input: unknown): Promise<{ ok: boolean }> }) => {},
      )
      Object.defineProperty(document, 'modelContext', {
        configurable: true,
        value: { registerTool },
      })
      try {
        const off = registerTools(agent, { allow: () => true })
        await off.ready
        clear()
        clear = await mount('late', host)
        const tool = registerTool.mock.calls.find(([t]) => t.name === 'ui.act')![0]
        expect((await tool.execute({ steps: [{ ...change, label: 'Late' }] })).ok).toBe(true)
        expect(host.querySelector('[role=checkbox]')?.getAttribute('aria-checked')).toBe('true')
      } finally {
        delete (document as { modelContext?: unknown }).modelContext
      }
    })
    it('withdraws every registration on conflict', async () => {
      const signals: AbortSignal[] = []
      const ready = vi.fn()
      Object.defineProperty(document, 'modelContext', {
        configurable: true,
        value: {
          waitForToolsUntil: ready,
          registerTool: async (tool: any, { signal }: { signal: AbortSignal }) => {
            signals.push(signal)
            if (tool.name === 'ui.query') throw new Error('taken')
          },
        },
      })
      const early = createAgent({ allow: () => true })
      try {
        const off = registerTools(early, { allow: () => true })
        await expect(off.ready).rejects.toThrow(/ui.query/)
        expect(signals).toHaveLength(3)
        expect(signals.every((s) => s.aborted)).toBe(true)
        expect(ready).toHaveBeenCalledOnce()
      } finally {
        early.destroy()
        delete (document as any).modelContext
      }
    })
    it('bounds async completion and stops after cancellation', async () => {
      await setup('pending', { timeout: 50 })
      const result = await agent.act({ steps: [change, change] })
      expect(result.steps).toHaveLength(1)
      expect(result.ok).toBe(false)
    })
    it('reads only public rendered items, with no press on a list', async () => {
      await setup('items')
      expect(agent.query({ text: 'Oslo' }).entries[0].items).toEqual(['Oslo'])
      expect(agent.query({ text: 'canary' }).entries).toEqual([])
      expect(agent.query({ kind: 'listbox' }).entries[0].press).toEqual([])
      expect(JSON.stringify(agent.snapshot())).not.toContain('canary')
    })
    it('keeps dates readable without writing, validation or virtual list side effects', async () => {
      await setup('form')
      expect(agent.query({ kind: 'date-field' }).entries[0].state.value).toBe('2024-02-29')
      expect(agent.query({ kind: 'form' }).entries[0].actions).toEqual(['validate'])
      expect(agent.query({ text: 'City 9999' }).entries).toEqual([])
      expect(agent.query({ kind: 'virtualizer' }).entries[0].actions).toEqual(['scrollToIndex'])
    })
  })
}
