// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { agentTools, createAgent, registerTools } from '../src/agent/index'
import type { Agent } from '../src/agent/index'

interface Registered {
  tool: {
    name: string
    description: string
    inputSchema: object
    annotations: Record<string, boolean>
    execute: (input: object, options: { signal: AbortSignal }) => Promise<unknown>
  }
  options: { signal: AbortSignal }
}

const allow = () => true
let agent: Agent | undefined

function fakeContext(on: 'document' | 'navigator', result = Promise.resolve<unknown>(undefined)) {
  const calls: Registered[] = []
  const context = {
    registerTool: vi.fn((tool: Registered['tool'], options: Registered['options']) => {
      calls.push({ tool, options })
      return result
    }),
  }
  Object.defineProperty(on === 'document' ? document : navigator, 'modelContext', {
    value: context,
    configurable: true,
  })
  return { calls, context }
}

const newAgent = () => (agent = createAgent({ allow }))

afterEach(() => {
  agent?.destroy()
  agent = undefined
  delete (document as { modelContext?: unknown }).modelContext
  delete (navigator as { modelContext?: unknown }).modelContext
  reset()
})

describe('registerTools', () => {
  it('throws without allow, saying what to pass', () => {
    expect(() => registerTools(newAgent(), {} as never)).toThrow(
      "Base UI: registerTools needs an `allow` function. The browser's agent is not one the app wrote, so the app must decide every step it asks for. Pass `allow: (request) => ...` returning true for the steps that may run.",
    )
  })

  it('registers ui.snapshot, ui.query and ui.act with the schemas of agentTools and their hints', () => {
    const { calls } = fakeContext('document')
    registerTools(newAgent(), { allow })
    const tools = agentTools()
    expect(calls.map(({ tool }) => [tool.name, tool.inputSchema, tool.annotations])).toEqual([
      [
        'ui.snapshot',
        tools.snapshot.inputSchema,
        { readOnlyHint: true, consequentialHint: false, untrustedContentHint: true },
      ],
      [
        'ui.query',
        tools.query.inputSchema,
        { readOnlyHint: true, consequentialHint: false, untrustedContentHint: true },
      ],
      [
        'ui.act',
        tools.act.inputSchema,
        { readOnlyHint: false, consequentialHint: true, untrustedContentHint: true },
      ],
    ])
    expect(calls[2].tool.description).toBe(tools.act.description)
  })

  it('aborts the one signal passed to the three tools when unregistered', () => {
    const { calls } = fakeContext('document')
    const unregister = registerTools(newAgent(), { allow })
    const signals = new Set(calls.map(({ options }) => options.signal))
    expect(signals.size).toBe(1)
    const [signal] = signals
    expect(signal.aborted).toBe(false)
    unregister()
    expect(signal.aborted).toBe(true)
  })

  it('puts the prefix before each name', () => {
    const { calls } = fakeContext('document')
    registerTools(newAgent(), { allow, prefix: 'shop.' })
    expect(calls.map(({ tool }) => tool.name)).toEqual(['shop.snapshot', 'shop.query', 'shop.act'])
  })

  it.each([
    { name: 'a space', prefix: 'my shop.' },
    { name: 'a non-ASCII letter', prefix: 'café.' },
    { name: 'a name over 128 characters', prefix: 'p'.repeat(121) },
  ])('throws in development before any call on a prefix with $name', ({ prefix }) => {
    const { context } = fakeContext('document')
    expect(() => registerTools(newAgent(), { allow, prefix })).toThrow(
      `Base UI: registerTools got the prefix "${prefix}", which makes tool names WebMCP rejects: a name is 1 to 128 ASCII letters, digits, "_", "-" or ".". Pass a prefix of at most 120 of those characters, such as "shop.".`,
    )
    expect(context.registerTool).not.toHaveBeenCalled()
  })

  it('takes a prefix of 120 characters', () => {
    const { calls } = fakeContext('document')
    registerTools(newAgent(), { allow, prefix: 'p'.repeat(120) })
    expect(calls[0].tool.name).toHaveLength(128)
  })

  it('makes no call through navigator.modelContext', () => {
    const { context } = fakeContext('navigator')
    const unregister = registerTools(newAgent(), { allow })
    expect(context.registerTool).not.toHaveBeenCalled()
    expect(unregister).toBeTypeOf('function')
  })

  it('returns an unregister and does nothing else without WebMCP', () => {
    expect('modelContext' in document).toBe(false)
    const unregister = registerTools(newAgent(), { allow })
    expect(unregister).toBeTypeOf('function')
    expect(() => unregister()).not.toThrow()
  })

  it.each([{ name: 'NotAllowedError' }, { name: 'AbortError' }])(
    'is silent when registerTool rejects with $name',
    async ({ name }) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      fakeContext('document', Promise.reject(new DOMException('No', name)))
      registerTools(newAgent(), { allow })
      await new Promise((resolve) => setTimeout(resolve))
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    },
  )

  it('warns in development when registerTool rejects with another error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    fakeContext('document', Promise.reject(new DOMException('Taken', 'InvalidStateError')))
    registerTools(newAgent(), { allow })
    await new Promise((resolve) => setTimeout(resolve))
    expect(warn.mock.calls.map((call) => call[0])).toEqual([
      "Base UI: registerTools could not register the tool `ui.snapshot`: InvalidStateError: Taken. A second registerTools call with the same prefix takes a name already registered: call the first one's unregister, or pass another `prefix`.",
      "Base UI: registerTools could not register the tool `ui.query`: InvalidStateError: Taken. A second registerTools call with the same prefix takes a name already registered: call the first one's unregister, or pass another `prefix`.",
      "Base UI: registerTools could not register the tool `ui.act`: InvalidStateError: Taken. A second registerTools call with the same prefix takes a name already registered: call the first one's unregister, or pass another `prefix`.",
    ])
    warn.mockRestore()
  })

  it('throws for an agent createAgent did not make', () => {
    const own = { snapshot: () => [], query: () => [], act: async () => ({ ok: true, steps: [] }) }
    expect(() => registerTools(own as never, { allow })).toThrow(
      'Base UI: registerTools got an agent that createAgent did not make, so it cannot ask `allow` before each step. Pass the agent createAgent returns.',
    )
  })
})

const register = (detail: string) =>
  document.dispatchEvent(new CustomEvent('hamur:webmcp-register', { cancelable: true, detail }))

it('withdraws the trio if a framework tool takes a name later', async () => {
  const { calls } = fakeContext('document')
  const off = registerTools(newAgent(), { allow })
  await off.ready
  expect(register('search')).toBe(true)
  expect(register('ui.act')).toBe(false)
  expect(calls.every(({ options }) => options.signal.aborted)).toBe(true)
  expect(register('ui.act')).toBe(true)
})

it('stops waiting for incomplete registration on teardown', async () => {
  const { calls } = fakeContext('document', new Promise(() => {}))
  const off = registerTools(newAgent(), { allow })
  off()
  await expect(off.ready).rejects.toMatchObject({ name: 'AbortError' })
  expect(calls.every(({ options }) => options.signal.aborted)).toBe(true)
})

it('publishes the output schemas and observes activity when available', async () => {
  const { calls, context } = fakeContext('document')
  const target = Object.assign(new EventTarget(), context, {
    ontoolactivated: null,
    ontoolcancel: null,
  })
  Object.defineProperty(document, 'modelContext', { configurable: true, value: target })
  const off = registerTools(newAgent(), { allow })
  await off.ready
  expect(calls.map((c) => (c.tool as { outputSchema?: object }).outputSchema)).toEqual(
    Object.values(agentTools()).map((t) => t.outputSchema),
  )
  const send = (type: string) =>
    target.dispatchEvent(Object.assign(new Event(type), { toolName: 'ui.snapshot' }))
  send('toolactivated')
  const pending = calls[0].tool.execute({}, {} as never)
  send('toolcancel')
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  const controller = new AbortController()
  controller.abort()
  await expect(calls[0].tool.execute({}, { signal: controller.signal })).rejects.toMatchObject({
    name: 'AbortError',
  })
  off()
})

it('cancels a call while the last registration is still outstanding', async () => {
  const { calls } = fakeContext('document', new Promise(() => {}))
  const off = registerTools(newAgent(), { allow })
  const controller = new AbortController()
  const pending = calls[0].tool.execute({}, { signal: controller.signal })
  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  off()
  await expect(off.ready).rejects.toMatchObject({ name: 'AbortError' })
})
