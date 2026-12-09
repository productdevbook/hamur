import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Collapsible } from '../src/collapsible'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function mount(render: () => VNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
  }
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

type Props = Record<string, any>
function view(root: Props = {}, panel: Props = {}, trigger: Props = {}) {
  return h(Collapsible.Root, { 'data-testid': 'root', ...root }, () => [
    h(Collapsible.Trigger, { 'data-testid': 'trigger', ...trigger }, () => 'Toggle'),
    h(Collapsible.Panel, { 'data-testid': 'panel', ...panel }, () => 'Content'),
  ])
}

describe('Collapsible: the idioms of the Collapsible before the primitive', () => {
  it('opens and closes through the trigger and reports each change with its reason', async () => {
    const onOpenChange = vi.fn()
    const container = mount(() => view({ onOpenChange }))
    const trigger = byId(container, 'trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    expect(byId(container, 'panel')).toBe(null)
    trigger.click()
    await settle()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-panel-open')).toBe(true)
    const panel = byId(container, 'panel')!
    expect(trigger.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.hasAttribute('data-open')).toBe(true)
    expect(byId(container, 'root')!.hasAttribute('data-open')).toBe(true)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onOpenChange.mock.calls[0][1].event.type).toBe('click')
    trigger.click()
    await settle()
    expect(byId(container, 'panel')).toBe(null)
    expect(onOpenChange.mock.calls[1][0]).toBe(false)
  })

  it('starts open with defaultOpen and follows a controlled open', async () => {
    const open = ref(true)
    const onOpenChange = vi.fn()
    const container = mount(() => view({ open: open.value, onOpenChange }))
    expect(byId(container, 'panel')).not.toBe(null)
    byId(container, 'trigger')!.click()
    await settle()
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
    expect(byId(container, 'panel')).not.toBe(null)
    open.value = false
    await settle()
    expect(byId(container, 'panel')).toBe(null)
    const other = mount(() => view({ defaultOpen: true }))
    expect(byId(other, 'panel')).not.toBe(null)
  })

  it('emits update:open after an uncanceled change, so v-model:open works', async () => {
    const model = ref(false)
    const container = mount(() =>
      view({ open: model.value, 'onUpdate:open': (value: boolean) => (model.value = value) }),
    )
    byId(container, 'trigger')!.click()
    await settle()
    expect(model.value).toBe(true)
    expect(byId(container, 'panel')).not.toBe(null)
  })

  it('keeps the state when the change is canceled', async () => {
    const update = vi.fn()
    const container = mount(() =>
      view({
        onOpenChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
        'onUpdate:open': update,
      }),
    )
    byId(container, 'trigger')!.click()
    await settle()
    expect(byId(container, 'panel')).toBe(null)
    expect(update).not.toHaveBeenCalled()
  })

  it('keeps a closed panel hidden in the DOM with keepMounted', async () => {
    const container = mount(() => view({}, { keepMounted: true }))
    const panel = byId(container, 'panel')!
    expect(panel.hasAttribute('hidden')).toBe(true)
    expect(panel.hasAttribute('data-closed')).toBe(true)
    expect(byId(container, 'trigger')!.hasAttribute('aria-controls')).toBe(false)
    byId(container, 'trigger')!.click()
    await settle()
    expect(byId(container, 'panel')).toBe(panel)
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(panel.hasAttribute('data-open')).toBe(true)
  })

  it('hides a closed panel until found and opens it on beforematch', async () => {
    const onOpenChange = vi.fn()
    const container = mount(() => view({ onOpenChange }, { hiddenUntilFound: true }))
    const panel = byId(container, 'panel')!
    expect(panel.getAttribute('hidden')).toBe('until-found')
    panel.dispatchEvent(new Event('beforematch', { bubbles: true }))
    await settle()
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('none')
    expect(byId(container, 'trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(panel.hasAttribute('hidden')).toBe(false)
  })

  it('ignores presses when the root or the trigger is disabled', async () => {
    const onOpenChange = vi.fn()
    const root = mount(() => view({ disabled: true, onOpenChange }))
    const trigger = byId(root, 'trigger') as HTMLButtonElement
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    expect(byId(root, 'root')!.hasAttribute('data-disabled')).toBe(true)
    trigger.click()
    const own = mount(() => view({ onOpenChange }, {}, { disabled: true }))
    const ownTrigger = byId(own, 'trigger') as HTMLButtonElement
    expect(ownTrigger.hasAttribute('data-disabled')).toBe(true)
    ownTrigger.click()
    await settle()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('works with a non-native trigger', async () => {
    const onOpenChange = vi.fn()
    const container = mount(() =>
      view({ onOpenChange }, {}, { nativeButton: false, render: h('span') }),
    )
    const trigger = byId(container, 'trigger')!
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.getAttribute('role')).toBe('button')
    expect(trigger.getAttribute('tabindex')).toBe('0')
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
  })

  it('renders through render as an element or a function of props and state', async () => {
    const seen = vi.fn()
    const container = mount(() =>
      view(
        { render: (props: Props, state: any) => (seen(state), h('section', props)) },
        { render: h('article') },
        { render: h('a') },
      ),
    )
    expect(byId(container, 'root')!.tagName).toBe('SECTION')
    expect(byId(container, 'trigger')!.tagName).toBe('A')
    expect(seen.mock.calls[0][0].open).toBe(false)
    expect(seen.mock.calls[0][0].disabled).toBe(false)
    byId(container, 'trigger')!.click()
    await settle()
    expect(byId(container, 'panel')!.tagName).toBe('ARTICLE')
  })

  it('takes class, className and style as strings, objects and functions of the state', async () => {
    const container = mount(() =>
      view(
        { className: (state: any) => (state.open ? 'is-open' : 'is-closed') },
        {
          className: (state: any) => `panel-${state.open}`,
          style: (state: any) => ({ color: state.open ? 'red' : 'blue' }),
        },
        { class: 'a', style: { color: 'green' } },
      ),
    )
    const root = byId(container, 'root')!
    expect(byId(container, 'trigger')!.className).toContain('a')
    expect(root.className).toContain('is-closed')
    expect(byId(container, 'trigger')!.style.color).toBe('green')
    byId(container, 'trigger')!.click()
    await settle()
    expect(root.className).toContain('is-open')
    expect(root.className).not.toContain('is-closed')
    const panel = byId(container, 'panel')!
    expect(panel.className).toContain('panel-true')
    expect(panel.style.color).toBe('red')
  })

  it('writes animation-name: none over the author style on an initially open panel', async () => {
    const container = mount(() => view({ defaultOpen: true }, { style: { animationName: 'spin' } }))
    expect(byId(container, 'panel')!.style.animationName).toBe('none')
  })

  it('exposes the elements as refs', async () => {
    const root = ref<any>(null)
    const panel = ref<any>(null)
    const container = mount(() => view({ defaultOpen: true, ref: root }, { ref: panel }))
    expect(root.value.$el ?? root.value).toBe(byId(container, 'root'))
    expect(panel.value.$el ?? panel.value).toBe(byId(container, 'panel'))
  })

  it('names the panel from the trigger on the server and hydrates without a warning', async () => {
    const App = defineComponent({
      render: () => view({ defaultOpen: true }, { keepMounted: true }),
    })
    const html = await renderToString(createSSRApp(App))
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const panel = byId(container, 'panel')!
    expect(byId(container, 'trigger')!.getAttribute('aria-controls')).toBe(panel.id)
    expect(byId(container, 'trigger')!.getAttribute('aria-expanded')).toBe('true')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createSSRApp(App)
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('throws outside a root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => mount(() => h(Collapsible.Trigger))).toThrow(/CollapsibleRootContext is missing/)
    error.mockRestore()
    warn.mockRestore()
  })
})
