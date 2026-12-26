import { test, expect } from 'vitest'
import { createAgent, registerTools } from '../../../../packages/ui-dom/src/agent/index'
import '../../../../packages/ui-web/src/switch/index'

interface Tool {
  name: string
}

const { modelContext } = document as Document & {
  modelContext: {
    getTools(): Promise<Tool[]>
    executeTool(tool: Tool, input: object): Promise<unknown>
    registerTool(tool: object, options: { signal: AbortSignal }): Promise<void>
  }
}

test('registers, finds, invokes and removes the UI trio in Chromium', async () => {
  expect(modelContext).toBeTruthy()
  const agent = createAgent({ allow: () => true })
  const off = registerTools(agent, { allow: () => true })
  const el = document.createElement('hamur-switch')
  try {
    await off.ready
    const tools = await modelContext.getTools()
    expect(tools.map((t) => t.name).sort()).toEqual(['ui.act', 'ui.query', 'ui.snapshot'])
    el.setAttribute('aria-label', 'Late')
    document.body.append(el)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const invoke = async (name: string, input: object) => {
      const result = await modelContext.executeTool(
        tools.find((t) => t.name === name)!,
        input,
      )
      return typeof result === 'string' ? JSON.parse(result) : result
    }
    const snapshot = await invoke('ui.snapshot', {})
    expect(snapshot.entries).toMatchObject([{ label: 'Late' }])
    const steps = [{ label: 'Late', action: 'setChecked', args: { checked: true } }]
    expect(await invoke('ui.act', { steps })).toMatchObject({ ok: true })
    expect(el.getAttribute('aria-checked')).toBe('true')
    expect(await invoke('ui.query', { text: 'Late' })).toMatchObject({
      entries: [{ state: { checked: true } }],
    })
  } finally {
    off()
    agent.destroy()
    el.remove()
  }
  expect(await modelContext.getTools()).toHaveLength(0)
})

test('leaves only the original tool after a name conflict', async () => {
  const original = new AbortController()
  const agent = createAgent({ allow: () => true })
  try {
    await modelContext.registerTool(
      { name: 'ui.query', description: 'Original tool', execute: async () => ({}) },
      { signal: original.signal },
    )
    const off = registerTools(agent, { allow: () => true })
    await expect(off.ready).rejects.toThrow(/ui.query/)
    expect((await modelContext.getTools()).map((t) => t.name)).toEqual(['ui.query'])
  } finally {
    agent.destroy()
    original.abort()
  }
})
