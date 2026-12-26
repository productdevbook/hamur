import { createApp, createSSRApp, h, KeepAlive, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FocusTrap } from '../src/focus-trap'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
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
  await nextTick()
  await nextTick()
}
const flush = async () => {
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await settle()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const guards = (container: Element) =>
  [...container.querySelectorAll('[data-base-ui-focus-guard]')] as HTMLElement[]
const escape = async (target: Element) => {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  )
  await flush()
}

const trap = (props: Record<string, unknown> = {}) =>
  h(FocusTrap, { 'data-testid': 'trap', ...props }, () => [
    h('button', { 'data-testid': 'first' }, 'first'),
    h('button', { 'data-testid': 'second' }, 'second'),
  ])

const serverTrap = () => trap()

describe('FocusTrap: the idioms of the FocusTrap before the primitive', () => {
  it('renders a region with a tab stop, its state attribute and the two guards while active', async () => {
    const container = mount(() => trap())
    await flush()
    const region = byId(container, 'trap')
    expect(region.tagName).toBe('DIV')
    expect(region.getAttribute('tabindex')).toBe('-1')
    expect(region.hasAttribute('data-active')).toBe(true)
    const around = guards(container)
    expect(around).toHaveLength(2)
    expect(around[0].tagName).toBe('SPAN')
    expect(around[0].getAttribute('tabindex')).toBe('0')
    expect(region.firstElementChild).toBe(around[0])
    expect(region.lastElementChild).toBe(around[1])
  })

  it('renders no tab stop, state attribute or guard while inactive', async () => {
    const container = mount(() => trap({ active: false }))
    await flush()
    const region = byId(container, 'trap')
    expect(region.hasAttribute('tabindex')).toBe(false)
    expect(region.hasAttribute('data-active')).toBe(false)
    expect(guards(container)).toHaveLength(0)
  })

  it('moves focus to the first tabbable element when it activates', async () => {
    const container = mount(() => trap())
    await flush()
    expect(document.activeElement).toBe(byId(container, 'first'))
  })

  it('does not move focus with initialFocus false', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    cleanups.push(() => outside.remove())
    mount(() => trap({ initialFocus: false, modal: false }))
    await flush()
    expect(document.activeElement).toBe(outside)
  })

  it('focuses a Vue ref, a function result or a component instance given as initialFocus', async () => {
    const target = ref<HTMLElement | null>(null)
    const container = mount(() =>
      h(FocusTrap, { initialFocus: target }, () => [
        h('button', { 'data-testid': 'first' }),
        h('button', { 'data-testid': 'second', ref: target }),
      ]),
    )
    await flush()
    expect(document.activeElement).toBe(byId(container, 'second'))

    const types: string[] = []
    const second = mount(() =>
      h(
        FocusTrap,
        {
          initialFocus: (type: string) => {
            types.push(type)
            return document.querySelectorAll('[data-testid="last"]')[0] as HTMLElement
          },
        },
        () => [h('button', { 'data-testid': 'first' }), h('button', { 'data-testid': 'last' })],
      ),
    )
    await flush()
    expect(types.length).toBeGreaterThan(0)
    expect(document.activeElement).toBe(byId(second, 'last'))
  })

  it('returns focus where it was when it deactivates', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    cleanups.push(() => outside.remove())
    const active = ref(true)
    mount(() => trap({ active: active.value }))
    await flush()
    expect(document.activeElement).not.toBe(outside)
    active.value = false
    await flush()
    expect(document.activeElement).toBe(outside)
  })

  it('moves focus to a finalFocus ref when it deactivates', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    cleanups.push(() => outside.remove())
    const target = { current: outside }
    const active = ref(true)
    mount(() => trap({ active: active.value, finalFocus: target }))
    await flush()
    active.value = false
    await flush()
    expect(document.activeElement).toBe(outside)
  })

  it('releases the page while cached by KeepAlive and traps again on return', async () => {
    const visible = ref(true)
    const page = { render: () => trap({ modal: true }) }
    const container = mount(() => [
      h('button', { 'data-testid': 'outside' }),
      h(KeepAlive, null, () => (visible.value ? h(page) : null)),
    ])
    await flush()
    const outside = byId(container, 'outside')
    expect(outside.hasAttribute('inert')).toBe(true)
    visible.value = false
    await flush()
    expect(outside.hasAttribute('inert')).toBe(false)
    visible.value = true
    await flush()
    expect(outside.hasAttribute('inert')).toBe(true)
    expect(document.activeElement).toBe(byId(container, 'first'))
  })

  it('makes the rest of the page inert while modal, and leaves it alone with modal false', async () => {
    const sibling = document.createElement('div')
    document.body.append(sibling)
    cleanups.push(() => sibling.remove())
    const modal = ref(true)
    mount(() => trap({ modal: modal.value }))
    await flush()
    expect(sibling.hasAttribute('inert')).toBe(true)
    modal.value = false
    await flush()
    expect(sibling.hasAttribute('inert')).toBe(false)
  })

  it('keeps the elements of inside out of inert', async () => {
    const toolbar = document.createElement('div')
    const other = document.createElement('div')
    document.body.append(toolbar, other)
    cleanups.push(() => {
      toolbar.remove()
      other.remove()
    })
    mount(() => trap({ inside: [{ current: toolbar }] }))
    await flush()
    expect(other.hasAttribute('inert')).toBe(true)
    expect(toolbar.hasAttribute('inert')).toBe(false)
  })

  it('wraps focus from a guard to the other end', async () => {
    const container = mount(() => trap())
    await flush()
    const [before, after] = guards(container)
    after.focus()
    await flush()
    expect(document.activeElement).toBe(byId(container, 'first'))
    before.focus()
    await flush()
    expect(document.activeElement).toBe(byId(container, 'second'))
  })

  it('reports an Escape as active false with the escape-key reason, then update:active', async () => {
    const calls: [boolean, string][] = []
    const model = vi.fn()
    const active = ref(true)
    const container = mount(() =>
      trap({
        active: active.value,
        onActiveChange: (next: boolean, details: any) => calls.push([next, details.reason]),
        'onUpdate:active': model,
      }),
    )
    await flush()
    await escape(byId(container, 'first'))
    expect(calls).toEqual([[false, 'escape-key']])
    expect(model.mock.calls).toEqual([[false]])
    expect(guards(container)).toHaveLength(2)
  })

  it('deactivates by itself when uncontrolled', async () => {
    const container = mount(() => trap({ defaultActive: true }))
    await flush()
    await escape(byId(container, 'first'))
    expect(guards(container)).toHaveLength(0)
    expect(byId(container, 'trap').hasAttribute('data-active')).toBe(false)
  })

  it('stays active and emits no update:active when the change is canceled', async () => {
    const model = vi.fn()
    const container = mount(() =>
      trap({
        onActiveChange: (_: boolean, details: any) => details.cancel(),
        'onUpdate:active': model,
      }),
    )
    await flush()
    await escape(byId(container, 'first'))
    expect(model).not.toHaveBeenCalled()
    expect(guards(container)).toHaveLength(2)
  })

  it('passes the state to the className, style and render functions', async () => {
    const states: unknown[] = []
    const container = mount(() =>
      trap({
        modal: false,
        className: (state: any) => {
          states.push({ ...state })
          return `modal-${state.modal}`
        },
        style: (state: any) => ({ outline: state.active ? '1px solid' : 'none' }),
      }),
    )
    await flush()
    const region = byId(container, 'trap')
    expect(region.className).toBe('modal-false')
    expect(region.style.outline.split(' ').sort()).toEqual(['1px', 'solid'])
    expect(states).toContainEqual({ active: true, modal: false })

    const rendered = mount(() =>
      h(
        FocusTrap,
        {
          'data-testid': 'rendered',
          render: (props: any, state: any) =>
            h('section', { ...props, 'data-modal': String(state.modal) }),
        },
        () => h('button'),
      ),
    )
    await flush()
    expect(byId(rendered, 'rendered').tagName).toBe('SECTION')
    expect(byId(rendered, 'rendered').getAttribute('data-modal')).toBe('true')
  })

  it('exposes the region as $el', async () => {
    const instance = ref<{ $el: Element } | null>(null)
    const container = mount(() => trap({ ref: instance }))
    await flush()
    expect(instance.value!.$el).toBe(byId(container, 'trap'))
  })

  it('renders on the server and hydrates with no mismatch', async () => {
    const render = serverTrap
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toMatch(/<div[^>]* tabindex="-1"/)
    expect(html.match(/data-base-ui-focus-guard/g)).toHaveLength(2)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await flush()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(guards(container)).toHaveLength(2)
  })
})
