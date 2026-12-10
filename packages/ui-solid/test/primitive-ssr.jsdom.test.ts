import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { closeServer, loadSolid, serverModule, settle } from './primitiveHarness'
import type { Loaded } from './primitiveHarness'
import { defineOwnPrimitive, OWN_TAGS } from './primitiveOwn'

afterAll(closeServer)

describe('the Solid renderer on the server', () => {
  let loaded: Loaded
  beforeAll(async () => {
    loaded = await loadSolid()
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  const children: [string, Record<string, unknown>][] = [
    ['Popup', {}],
    ['Trigger', {}],
    ['Label', { tone: 'loud' }],
  ]
  const root = { defaultOpen: true, disabled: true }
  const seen = () => ({ bound: [], unbound: 0, evaluated: new Map<string, number>() })

  it("writes the parts' attributes and the references that resolve in the server's HTML", async () => {
    const primitive = defineOwnPrimitive(loaded.kernel, seen())
    const { html } = (await serverModule()).renderPageOnServer(primitive, OWN_TAGS, root, children)
    const container = document.createElement('div')
    container.innerHTML = html
    const popup = container.querySelector('[role="dialog"]')!
    expect(popup.id).not.toBe('')
    expect(popup.hasAttribute('hidden')).toBe(true)
    expect(container.querySelector('button')!.getAttribute('aria-controls')).toBe(popup.id)
    expect(container.querySelector('label')!.getAttribute('data-tone')).toBe('loud')
    expect(container.querySelector('label')!.hasAttribute('for')).toBe(true)
    expect(container.querySelector('[data-pointer]')).toBe(null)
  })

  it('hydrates the server HTML without a warning, keeps its nodes and its ids', async () => {
    const probe = seen()
    const primitive = defineOwnPrimitive(loaded.kernel, probe)
    const { html, script } = (await serverModule()).renderPageOnServer(
      primitive,
      OWN_TAGS,
      root,
      children,
    )
    // oxlint-disable-next-line no-underscore-dangle
    delete (globalThis as { _$HY?: unknown })._$HY
    new Function(/<script[^>]*>([\s\S]*)<\/script>/.exec(script)![1])()
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const ids = [...container.querySelectorAll('[id]')].map((el) => el.id)
    const popup = container.querySelector('[role="dialog"]')
    const errors = vi.spyOn(console, 'error')
    const warnings = vi.spyOn(console, 'warn')
    const Parts = loaded.renderer.createParts(primitive, OWN_TAGS) as never
    const dispose = loaded.web.hydrate(loaded.apps.page(Parts, root, children) as never, container)
    await settle(loaded)
    expect(probe.bound).toEqual([true])
    expect(errors).not.toHaveBeenCalled()
    expect(warnings).not.toHaveBeenCalled()
    expect(container.querySelector('[role="dialog"]')).toBe(popup)
    expect([...container.querySelectorAll('[id]')].map((el) => el.id)).toEqual(ids)
    expect(container.querySelector('button')!.getAttribute('aria-controls')).toBe(popup!.id)
    dispose()
  })
})
