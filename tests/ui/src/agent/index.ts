import { afterEach, describe, expect, it, vi } from 'vitest'
import { switchPrimitive } from '../../../../packages/ui-core/src/switch'
import { agentTools, createAgent, registerTools } from '../../../../packages/ui-dom/src/agent/index'
import type {
  Agent,
  AgentEntry,
  AgentResult,
  RegisterToolsOptions,
} from '../../../../packages/ui-dom/src/agent/index'
import { popoverPrimitive } from '../../../../packages/ui-dom/src/popover'

/** A label longer than the 200 characters the bridge keeps. */
export const LONG_LABEL = `Long ${'label '.repeat(50)}end`

export interface AgentCallbacks {
  /** The "Email updates" Switch's `onCheckedChange`, as `(checked, details)`. */
  onCheckedChange(checked: boolean, details: { reason: string; source?: string }): void
  /** The Popover's `onOpenChange`, as `(open, details)`. */
  onOpenChange(open: boolean, details: { reason: string; source?: string }): void
}

export interface AgentPage {
  readonly container: HTMLElement
  unmount(): void | Promise<void>
}

/**
 * Renders, in this order, in a container appended to the body:
 *
 * ```html
 * <Field.Root>
 *   <Field.Label>Email updates</Field.Label>
 *   <Switch.Root onCheckedChange />
 * </Field.Root>
 * <Switch.Root aria-label="Locked" disabled />
 * <div data-agent-secret><Switch.Root aria-label="Two-factor" defaultChecked /></div>
 * <div data-agent-hidden><Switch.Root aria-label="Internal flag" /></div>
 * <div data-agent-confirm="Deletes every message"><Switch.Root aria-label="Purge inbox" /></div>
 * <div data-agent-hiden><Switch.Root aria-label="Misspelled" /></div>
 * <Switch.Root aria-label="Twin" />
 * <Switch.Root aria-label="Twin" />
 * <Switch.Root aria-label={LONG_LABEL} />
 * <Popover.Root onOpenChange>
 *   <Popover.Trigger>Settings</Popover.Trigger>
 *   <Popover.Portal><Popover.Positioner><Popover.Popup aria-label="Settings panel">
 *     <Switch.Root aria-label="Dark mode" />
 *     <Popover.Close>Close</Popover.Close>
 *   </Popover.Popup></Popover.Positioner></Popover.Portal>
 * </Popover.Root>
 * ```
 *
 * Each Switch root is the package's default element (a `span`).
 */
export interface AgentHarness {
  mount(callbacks: AgentCallbacks): Promise<AgentPage>
  /** Lets the framework render a change made outside it (a person's click). */
  flush(): Promise<void>
}

const field = { kind: 'field', label: '', state: {}, actions: ['validate'], press: [], parts: [] }
const switchEntry = (ref: string, label: string, checked: unknown = false) => ({
  ref,
  kind: 'switch',
  label,
  state: { checked },
  actions: ['setChecked'],
  press: ['root'],
  parts: [{ slot: 'root', role: 'switch', aria: { checked: String(checked) } }],
})

/** The page's snapshot while the Popover is closed: one value for the five frameworks. */
export const CLOSED_SNAPSHOT: AgentEntry[] = [
  { ref: 'c1', ...field },
  switchEntry('c2', 'Email updates'),
  {
    ...switchEntry('c3', 'Locked'),
    actions: [],
    press: [],
    parts: [{ slot: 'root', role: 'switch', aria: { checked: 'false', disabled: 'true' } }],
  },
  { ref: 'c4', kind: 'switch', label: '', state: {}, parts: [], actions: [], press: [] },
  switchEntry('c5', 'Purge inbox'),
  switchEntry('c6', 'Misspelled'),
  switchEntry('c7', 'Twin'),
  switchEntry('c8', 'Twin'),
  switchEntry('c9', LONG_LABEL.slice(0, 200)),
  {
    ref: 'c10',
    kind: 'popover',
    label: 'Settings',
    state: { open: false },
    actions: ['setOpen'],
    press: ['trigger'],
    parts: [{ slot: 'trigger', aria: { haspopup: 'dialog', expanded: 'false' } }],
  },
]

const switchNamed = (label: string) =>
  document.querySelector(`[role="switch"][aria-label="${label}"]`) as HTMLElement

/**
 * The agent bridge across frameworks (BN-455): every package renders the same page, and the bridge
 * gives the same `snapshot()`, `query` and `act` results, with no per-framework branch.
 */
export function defineAgentSuite(name: string, harness: AgentHarness) {
  describe(`${name}: agent bridge`, () => {
    let page: AgentPage | undefined
    let created: Agent | undefined
    const onCheckedChange = vi.fn()
    const onOpenChange = vi.fn()

    afterEach(async () => {
      created?.destroy()
      created = undefined
      await page?.unmount()
      page?.container.remove()
      page = undefined
      onCheckedChange.mockReset()
      onOpenChange.mockReset()
    })

    async function setup(options?: Parameters<typeof createAgent>[0]) {
      page = await harness.mount({
        onCheckedChange: (checked, details) => onCheckedChange(checked, details.source),
        onOpenChange: (open, details) => onOpenChange(open, details.source),
      })
      created = createAgent(options ?? { allow: ({ text }) => text === undefined })
      return { page, agent: created }
    }
    const emailSwitch = () =>
      page!.container.querySelector('[role="switch"]:not([aria-label])') as HTMLElement

    // First: the development warning is written once per page load.
    it('warns in development about a misspelled mark', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { agent } = await setup()
      agent.snapshot()
      const marks = warn.mock.calls
        .map((call) => String(call[0]))
        .filter((text) => text.includes('data-agent'))
      expect(marks).toEqual([
        'Base UI: The attribute `data-agent-hiden` is not an agent mark, so the agent bridge ignores it. Use `data-agent-hidden`, `data-agent-secret` or `data-agent-confirm`.',
      ])
      warn.mockRestore()
    })

    it('lists the components on the page in document order', async () => {
      const { agent } = await setup()
      expect(agent.snapshot().entries).toEqual(CLOSED_SNAPSHOT)
    })

    it('keeps a ref while its component stays on the page', async () => {
      const { agent } = await setup()
      agent.snapshot()
      await agent.act({ steps: [{ ref: 'c10', action: 'setOpen', args: { open: true } }] })
      const open = agent.snapshot().entries
      expect(open.map((entry) => [entry.ref, entry.label])).toEqual([
        ...CLOSED_SNAPSHOT.map((entry) => [entry.ref, entry.label]),
        ['c11', 'Dark mode'],
      ])
      expect(open[9]).toEqual({
        ...CLOSED_SNAPSHOT[9],
        state: { open: true },
        press: ['trigger', 'close'],
        parts: [
          { slot: 'trigger', aria: { haspopup: 'dialog', expanded: 'true' } },
          { slot: 'positioner', role: 'presentation', aria: {} },
          { slot: 'popup', role: 'dialog', aria: {} },
        ],
      })
    })

    it('finds components by whole words of their label', async () => {
      const { agent } = await setup()
      expect(agent.query({ text: 'email' }).entries).toEqual([CLOSED_SNAPSHOT[1]])
      expect(agent.query({ text: 'mail' }).entries).toEqual([])
      expect(agent.query({ text: 'twin', kind: 'switch' }).entries).toEqual(
        CLOSED_SNAPSHOT.slice(6, 8),
      )
      expect(agent.query({ text: 'twin', kind: 'popover' }).entries).toEqual([])
      expect(agent.query({ text: 'internal flag' }).entries).toEqual([])
    })

    it('finds components within another', async () => {
      const { agent } = await setup()
      await agent.act({ steps: [{ label: 'Settings', action: 'setOpen', args: { open: true } }] })
      expect(agent.query({ text: 'dark', within: 'c10' }).entries).toEqual([
        switchEntry('c11', 'Dark mode'),
      ])
      expect(agent.query({ text: 'dark', within: 'c2' }).entries).toEqual([])
    })

    it('protects detached popup content through its trigger', async () => {
      const { agent } = await setup()
      expect(agent.query({ text: 'dark' }).entries).toEqual([])
      await agent.act({ steps: [{ label: 'Settings', action: 'setOpen', args: { open: true } }] })
      expect(agent.query({ text: 'dark' }).entries).toHaveLength(1)
      const trigger = page!.container.querySelector('[aria-haspopup="dialog"]')!
      for (const mark of ['data-agent-secret', 'data-agent-hidden']) {
        trigger.setAttribute(mark, '')
        expect(agent.query({ text: 'dark' }).entries).toEqual([])
        expect((await agent.act({ steps: [{ label: 'Dark mode', press: 'root' }] })).ok).toBe(false)
        trigger.removeAttribute(mark)
      }
    })
    it('sets a Switch through its action, with the agent as the source', async () => {
      const { agent } = await setup()
      expect(emailSwitch().getAttribute('aria-checked')).toBe('false')
      const result = await agent.act({
        steps: [{ label: 'Email updates', action: 'setChecked', args: { checked: true } }],
      })
      expect(result).toEqual({
        ok: true,
        steps: [{ ok: true, ref: 'c2', changed: { checked: true } }],
      })
      expect(emailSwitch().getAttribute('aria-checked')).toBe('true')
      expect(onCheckedChange.mock.calls).toEqual([[true, 'agent']])
    })

    it("reports a person's change with the user as the source", async () => {
      await setup()
      emailSwitch().click()
      await harness.flush()
      expect(onCheckedChange.mock.calls).toEqual([[true, 'user']])
      ;(document.querySelector('button[aria-haspopup="dialog"]') as HTMLElement).click()
      await harness.flush()
      expect(onOpenChange.mock.calls).toEqual([[true, 'user']])
    })

    it('presses a part through its declared press, with the agent as the source', async () => {
      const { agent } = await setup()
      const result = await agent.act({ steps: [{ ref: 'c2', press: 'root' }] })
      expect(result).toEqual({
        ok: true,
        steps: [{ ok: true, ref: 'c2', changed: { checked: true } }],
      })
      expect(onCheckedChange.mock.calls).toEqual([[true, 'agent']])
    })

    it('opens a Popover and closes it with its Close button, with no DOM click', async () => {
      const { agent } = await setup()
      const clicks: EventTarget[] = []
      const onClick = (event: Event) => clicks.push(event.target!)
      document.addEventListener('click', onClick, true)
      const result = await agent.act({
        steps: [
          { label: 'Settings', action: 'setOpen', args: { open: true } },
          { label: 'Settings', press: 'close' },
        ],
      })
      expect(result).toEqual({
        ok: true,
        steps: [
          { ok: true, ref: 'c10', changed: { open: true } },
          { ok: true, ref: 'c10', changed: { open: false } },
        ],
      })
      document.removeEventListener('click', onClick, true)
      expect(onOpenChange.mock.calls).toEqual([
        [true, 'agent'],
        [false, 'agent'],
      ])
      expect(clicks).toEqual([])
    })

    it('refuses a press on a part that is not on the page', async () => {
      const { agent } = await setup()
      expect(await agent.act({ steps: [{ ref: 'c10', press: 'close' }] })).toEqual({
        ok: false,
        steps: [
          {
            ok: false,
            ref: 'c10',
            reason: 'popover c10 has no part "close" to press now. Its parts: trigger',
          },
        ],
      })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('offers no action on a disabled Switch', async () => {
      const { agent } = await setup()
      expect(
        await agent.act({
          steps: [{ label: 'Locked', action: 'setChecked', args: { checked: true } }],
        }),
      ).toEqual({
        ok: false,
        steps: [
          {
            ok: false,
            ref: 'c3',
            reason: 'switch c3 has no action "setChecked" now. Its actions: none',
          },
        ],
      })
      expect(switchNamed('Locked').getAttribute('aria-checked')).toBe('false')
    })

    it('refuses an action the primitive does not list, with the actions it has', async () => {
      const { agent } = await setup()
      expect(await agent.act({ steps: [{ ref: 'c2', action: 'toggle', args: {} }] })).toEqual({
        ok: false,
        steps: [
          {
            ok: false,
            ref: 'c2',
            reason: 'switch c2 has no action "toggle" now. Its actions: setChecked',
          },
        ],
      })
    })

    it('checks the arguments before any api call', async () => {
      const { agent } = await setup()
      expect(
        await agent.act({ steps: [{ ref: 'c2', action: 'setChecked', args: { checked: 'yes' } }] }),
      ).toEqual({
        ok: false,
        steps: [{ ok: false, ref: 'c2', reason: 'setChecked: args.checked must be a boolean' }],
      })
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(emailSwitch().getAttribute('aria-checked')).toBe('false')
    })

    it('stops at the first step that fails', async () => {
      const { agent } = await setup()
      const result = await agent.act({
        steps: [
          { ref: 'c2', action: 'setChecked', args: { checked: true } },
          { ref: 'c99', action: 'setChecked', args: { checked: true } },
          { ref: 'c5', action: 'setChecked', args: { checked: true } },
        ],
      })
      expect(result).toEqual({
        ok: false,
        steps: [
          { ok: true, ref: 'c2', changed: { checked: true } },
          { ok: false, reason: 'Not found: c99' },
        ],
      })
      expect(switchNamed('Purge inbox').getAttribute('aria-checked')).toBe('false')
    })

    it('leaves out a component inside data-agent-hidden', async () => {
      const { agent } = await setup()
      expect(agent.snapshot().entries.some((entry) => entry.label === 'Internal flag')).toBe(false)
      expect(
        await agent.act({
          steps: [{ label: 'Internal flag', action: 'setChecked', args: { checked: true } }],
        }),
      ).toEqual({ ok: false, steps: [{ ok: false, reason: 'Not found: "Internal flag"' }] })
      expect(switchNamed('Internal flag').getAttribute('aria-checked')).toBe('false')
    })

    it('reads the values inside data-agent-secret as redacted', async () => {
      const { agent } = await setup()
      expect(agent.query({ text: 'two factor' }).entries).toEqual([])
      expect(agent.snapshot().entries[3]).toEqual(CLOSED_SNAPSHOT[3])
      expect(
        await agent.act({ steps: [{ ref: 'c4', action: 'setChecked', args: { checked: false } }] }),
      ).toEqual({
        ok: false,
        steps: [
          {
            ok: false,
            ref: 'c4',
            reason: 'switch c4 has no action "setChecked" now. Its actions: none',
          },
        ],
      })
      expect(switchNamed('Two-factor').getAttribute('aria-checked')).toBe('true')
    })

    const purge = { ref: 'c5', action: 'setChecked', args: { checked: true } } as const

    it('requires explicit approval for data-agent-confirm', async () => {
      const { agent } = await setup()
      agent.snapshot()
      expect(await agent.act({ steps: [purge] })).toEqual({
        ok: false,
        steps: [{ ok: false, ref: 'c5', reason: 'Refused by allow: Deletes every message' }],
      })
      expect(switchNamed('Purge inbox').getAttribute('aria-checked')).toBe('false')
    })

    it('waits for allow inside data-agent-confirm', async () => {
      const allow = vi.fn(async () => true)
      const { agent } = await setup({ allow })
      agent.snapshot()
      expect(await agent.act({ steps: [purge] })).toEqual({
        ok: true,
        steps: [{ ok: true, ref: 'c5', changed: { checked: true } }],
      })
      expect(allow.mock.calls).toEqual([
        [{ ref: 'c5', step: purge, text: 'Deletes every message' }],
      ])
    })

    it('refuses a step allow answers false', async () => {
      const { agent } = await setup({ allow: () => false })
      agent.snapshot()
      expect(await agent.act({ steps: [purge] })).toEqual({
        ok: false,
        steps: [{ ok: false, ref: 'c5', reason: 'Refused by allow: Deletes every message' }],
      })
      expect(switchNamed('Purge inbox').getAttribute('aria-checked')).toBe('false')
    })

    it('refuses a step allow does not answer in time', async () => {
      const { agent } = await setup({ allow: () => new Promise<boolean>(() => {}), timeout: 20 })
      agent.snapshot()
      expect(await agent.act({ steps: [purge] })).toEqual({
        ok: false,
        steps: [
          { ok: false, ref: 'c5', reason: 'No answer from allow in 20 ms: Deletes every message' },
        ],
      })
      expect(switchNamed('Purge inbox').getAttribute('aria-checked')).toBe('false')
    })

    it('cuts page text to 200 characters', async () => {
      const { agent } = await setup()
      expect(agent.snapshot().entries[8].label).toHaveLength(200)
    })

    it('refuses a step whose label names two components, with both refs', async () => {
      const { agent } = await setup()
      expect(
        await agent.act({
          steps: [{ label: 'Twin', action: 'setChecked', args: { checked: true } }],
        }),
      ).toEqual({
        ok: false,
        steps: [{ ok: false, reason: 'The label "Twin" names c7 and c8', refs: ['c7', 'c8'] }],
      })
    })

    interface FakeTool {
      name: string
      inputSchema: object
      execute(input: object, options: { signal: AbortSignal }): Promise<unknown>
    }
    it('does not cancel a running call when a second activation arrives', async () => {
      const tools: FakeTool[] = []
      const context = Object.assign(new EventTarget(), {
        ontoolactivated: null,
        ontoolcancel: null,
        registerTool: async (tool: FakeTool) => void tools.push(tool),
      })
      const { agent } = await setup({ allow: () => true })
      Object.defineProperty(document, 'modelContext', { configurable: true, value: context })
      try {
        const off = registerTools(agent, { allow: () => true })
        await off.ready
        const tool = tools.find((t) => t.name === 'ui.act')!
        const run = () => {
          context.dispatchEvent(Object.assign(new Event('toolactivated'), { toolName: 'ui.act' }))
          return tool.execute({ steps: [purge] }, {} as never)
        }
        const first = run()
        const second = run()
        await expect(first).resolves.toMatchObject({ ok: true })
        await expect(second).resolves.toMatchObject({ ok: false })
      } finally {
        delete (document as { modelContext?: unknown }).modelContext
      }
    })
    async function registered(
      options: Parameters<typeof createAgent>[0] | undefined,
      allow: RegisterToolsOptions['allow'],
    ) {
      const tools: FakeTool[] = []
      Object.defineProperty(document, 'modelContext', {
        configurable: true,
        value: { registerTool: async (tool: FakeTool) => void tools.push(tool) },
      })
      const { agent } = await setup(options ?? { allow: () => true })
      try {
        registerTools(agent, { allow })
      } finally {
        delete (document as { modelContext?: unknown }).modelContext
      }
      const act = tools.find((tool) => tool.name === 'ui.act')!
      return {
        tools,
        act: (steps: object[], signal = new AbortController().signal) =>
          act.execute({ steps }, { signal }) as Promise<AgentResult>,
      }
    }

    it('registers the three tools with stable schemas including unmounted components', async () => {
      const { tools } = await registered(undefined, () => true)
      const expected = agentTools()
      expect(JSON.stringify(tools[2].inputSchema)).toContain('checkbox setChecked')
      expect(tools.map((tool) => [tool.name, tool.inputSchema])).toEqual([
        ['ui.snapshot', expected.snapshot.inputSchema],
        ['ui.query', expected.query.inputSchema],
        ['ui.act', expected.act.inputSchema],
      ])
    })

    it("asks the agent's allow and then registerTools' allow for a step through ui.act", async () => {
      const asked: string[] = []
      const { act } = await registered(
        { allow: ({ text }) => (asked.push(`agent: ${text}`), true) },
        ({ ref, text }) => (asked.push(`tool: ${ref} ${text}`), true),
      )
      expect(await act([purge])).toEqual({
        ok: true,
        steps: [{ ok: true, ref: 'c5', changed: { checked: true } }],
      })
      expect(asked).toEqual(['agent: Deletes every message', 'tool: c5 Deletes every message'])
    })

    it("refuses a step through ui.act the agent's allow answers false", async () => {
      const toolAllow = vi.fn(() => true)
      const { act } = await registered({ allow: () => false }, toolAllow)
      expect(await act([purge])).toEqual({
        ok: false,
        steps: [{ ok: false, ref: 'c5', reason: 'Refused by allow: Deletes every message' }],
      })
      expect(toolAllow).not.toHaveBeenCalled()
      expect(switchNamed('Purge inbox').getAttribute('aria-checked')).toBe('false')
    })

    it("refuses a step through ui.act registerTools' allow answers false", async () => {
      const { act } = await registered(undefined, () => false)
      expect(await act([{ ref: 'c2', action: 'setChecked', args: { checked: true } }])).toEqual({
        ok: false,
        steps: [{ ok: false, ref: 'c2', reason: "Refused by registerTools' allow: c2" }],
      })
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(emailSwitch().getAttribute('aria-checked')).toBe('false')
    })

    it("aborts a pending step through ui.act with the tool's signal", async () => {
      let asked!: () => void
      const waiting = new Promise<void>((resolve) => (asked = resolve))
      const { act } = await registered(undefined, () => {
        asked()
        return new Promise<boolean>(() => {})
      })
      const controller = new AbortController()
      const result = act(
        [{ ref: 'c2', action: 'setChecked', args: { checked: true } }],
        controller.signal,
      )
      await waiting
      controller.abort()
      expect(await result).toEqual({
        ok: false,
        steps: [{ ok: false, ref: 'c2', reason: 'Cancelled by the caller' }],
      })
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(emailSwitch().getAttribute('aria-checked')).toBe('false')
    })

    it("types each action's arguments from its descriptors", () => {
      const tools = agentTools([switchPrimitive, popoverPrimitive])
      const steps = tools.act.inputSchema.properties.steps.items.anyOf as {
        title: string
        properties: { args?: unknown }
      }[]
      expect(steps.map((step) => step.title)).toEqual([
        'switch setChecked',
        'popover setOpen',
        'press',
      ])
      expect(steps[0].properties.args).toEqual({
        type: 'object',
        properties: { checked: { type: 'boolean' } },
        required: ['checked'],
        additionalProperties: false,
      })
      expect(steps[1].properties.args).toEqual({
        type: 'object',
        properties: { open: { type: 'boolean' } },
        required: ['open'],
        additionalProperties: false,
      })
    })
  })
}
