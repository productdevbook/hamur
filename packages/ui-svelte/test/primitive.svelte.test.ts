import { flushSync, hydrate, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'
import * as kernel from '@hamur/ui-core/primitive/index'
import Probe from './primitive/Probe.svelte'
import References, { primitive as referencesPrimitive } from './primitive/References.svelte'
import { defineReferences } from './primitive/references'
import { use } from './primitive/conformance'
import { renderOnServer } from './ssr/hydration'

const serverModules = import.meta.glob<{
  default: any
  primitive: typeof referencesPrimitive
}>('./primitive/References.svelte', { eager: true, query: '?bnssr' })
const { default: ServerReferences, primitive: serverReferencesPrimitive } =
  Object.values(serverModules)[0]

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(component: any, props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  apps.push(mount(component, { target: container, props }))
  flushSync()
  await tick()
  return container
}

const switchOf = (container: HTMLElement) =>
  container.querySelector('[role="switch"]') as HTMLElement

describe('generated parts on the Svelte renderer', () => {
  const primitive = defineConformancePrimitive(kernel)
  use(primitive)

  describe('controlled options', () => {
    it('writes a bound variable when the user toggles, and follows it when it is set', async () => {
      const props = $state({ checked: false })
      const container = await render(Probe, props)
      expect(switchOf(container).getAttribute('aria-checked')).toBe('false')
      switchOf(container).click()
      flushSync()
      expect(props.checked).toBe(true)
      expect(switchOf(container).getAttribute('aria-checked')).toBe('true')
      props.checked = false
      flushSync()
      expect(switchOf(container).getAttribute('aria-checked')).toBe('false')
    })

    it('keeps the old value when onCheckedChange cancels', async () => {
      const props = $state({
        checked: false,
        onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
      })
      const container = await render(Probe, props)
      switchOf(container).click()
      flushSync()
      expect(props.checked).toBe(false)
      expect(switchOf(container).getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('user handlers', () => {
    it("receive the browser's event, once", async () => {
      const onclick = vi.fn()
      const container = await render(Probe, { onclick })
      switchOf(container).click()
      expect(onclick).toHaveBeenCalledTimes(1)
      expect(onclick.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
    })

    it('follow a handler the parent swaps', async () => {
      const first = vi.fn()
      const second = vi.fn()
      const props = $state({ onclick: first })
      const container = await render(Probe, props)
      props.onclick = second
      flushSync()
      switchOf(container).click()
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
    })

    it('are not added to the element as attributes or listeners of their own', async () => {
      const onclick = vi.fn()
      const container = await render(Probe, { onclick })
      expect(switchOf(container).hasAttribute('onclick')).toBe(false)
    })
  })

  describe('render', () => {
    it('hands the snippet the merged props and the part state', async () => {
      const seen = vi.fn()
      const container = await render(Probe, { custom: true, checked: true, seen })
      const element = container.querySelector('em')!
      expect(element.getAttribute('data-custom')).toBe('yes')
      expect(element.getAttribute('role')).toBe('switch')
      expect(element.textContent?.trim()).toBe('text')
      expect(seen.mock.calls.at(-1)![0].state).toEqual({ checked: true, disabled: false, size: 0 })
    })

    it('gives class and style the state', async () => {
      const container = await render(Probe, {
        checked: true,
        class: (state: { checked: boolean }) => (state.checked ? 'on' : 'off'),
        style: (state: { checked: boolean }) => (state.checked ? 'color: red' : ''),
      })
      expect(switchOf(container).className).toBe('on')
      expect(switchOf(container).style.color).toBe('red')
    })

    it("passes the consumer's own attributes and attachments to the element", async () => {
      const attached = vi.fn()
      const container = await render(Probe, { id: 'mine', title: 'hello', 'data-x': '1' })
      expect(switchOf(container).id).toBe('mine')
      expect(switchOf(container).getAttribute('title')).toBe('hello')
      expect(attached).not.toHaveBeenCalled()
    })
  })

  describe('lifecycle', () => {
    it('destroys the instance when the root unmounts, and not before', async () => {
      const instances: kernel.AnyInstance[] = []
      const stop = kernel.watchInstances({ kept: (instance) => instances.push(instance) })
      const container = await render(Probe)
      stop()
      expect(instances).toHaveLength(1)
      expect(instances[0].destroyed).toBe(false)
      unmount(apps.pop()!)
      expect(instances[0].destroyed).toBe(true)
      container.remove()
    })
  })
})

const ids = (root: ParentNode) => {
  const query = (selector: string) => root.querySelector(selector) as HTMLElement
  return {
    label: query('label'),
    control: query('input'),
    trigger: query('button'),
    popup: query('[role="dialog"]'),
    options: Array.from(root.querySelectorAll('span')),
  }
}

describe('ids and references', () => {
  const references = defineReferences(kernel)
  referencesPrimitive.current = references
  serverReferencesPrimitive.current = references

  it('names a part that renders after its reference in the server HTML', () => {
    const html = renderOnServer(ServerReferences, { open: true })
    const container = document.createElement('div')
    container.innerHTML = html
    const { label, control, trigger, popup } = ids(container)
    expect(control.id).not.toBe('')
    expect(label.getAttribute('for')).toBe(control.id)
    expect(popup.id).not.toBe('')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
  })

  it('names a keyed part that renders before its reference in the server HTML', () => {
    const container = document.createElement('div')
    container.innerHTML = renderOnServer(ServerReferences, { open: false })
    const { options, trigger } = ids(container)
    expect(options[1].id).not.toBe('')
    expect(options[1].id).not.toBe(options[0].id)
    expect(trigger.getAttribute('aria-activedescendant')).toBe(options[1].id)
  })

  it('leaves a reference to an absent part out of the server HTML', () => {
    const container = document.createElement('div')
    container.innerHTML = renderOnServer(ServerReferences, { open: false })
    expect(ids(container).popup).toBe(null)
    expect(ids(container).trigger.hasAttribute('aria-controls')).toBe(false)
  })

  it('hydrates the server HTML without a warning and keeps its references', async () => {
    const container = document.createElement('div')
    container.innerHTML = renderOnServer(ServerReferences, { open: true })
    document.body.append(container)
    const before = ids(container)
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    apps.push(hydrate(References, { target: container, props: { open: true } }))
    flushSync()
    await tick()
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    const after = ids(container)
    expect(after.label).toBe(before.label)
    expect(after.label.getAttribute('for')).toBe(after.control.id)
    expect(after.trigger.getAttribute('aria-controls')).toBe(after.popup.id)
  })

  it('writes the same references in a client render', async () => {
    const container = await render(References, { open: true })
    const { label, control, trigger, popup } = ids(container)
    expect(label.getAttribute('for')).toBe(control.id)
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
  })
})
