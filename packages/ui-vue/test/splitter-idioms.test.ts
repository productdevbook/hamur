import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Splitter } from '../src/splitter'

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

const quiet = () => {
  for (const log of logs)
    (log as { mockImplementation(fn: () => void): void }).mockImplementation(() => {})
}
const clearLogs = () => {
  for (const log of logs) (log as { mockClear(): void }).mockClear()
}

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
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const splitter = (
  rootProps: Record<string, unknown> = {},
  panels: Record<string, Record<string, unknown>> = {},
  separator: Record<string, unknown> = {},
) =>
  h(
    Splitter.Root,
    { 'data-testid': 'root', style: { width: '600px', height: '200px' }, ...rootProps },
    () => [
      h(
        Splitter.Panel,
        { 'data-testid': 'a', value: 'a', 'aria-label': 'Primary', ...panels.a },
        () => 'A',
      ),
      h(Splitter.Separator, { 'data-testid': 'separator', ...separator }),
      h(Splitter.Panel, { 'data-testid': 'b', value: 'b', ...panels.b }, () => 'B'),
    ],
  )

const serverSplitter = () => splitter({ defaultValue: { a: 30, b: 70 } })

describe('Splitter: the idioms of the Splitter before the primitive', () => {
  it('lays the Root out on its axis and renders the Panels and the Separator', async () => {
    const container = mount(() => splitter({ defaultValue: { a: 30, b: 70 } }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.style.display).toBe('flex')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-dragging')).toBe(false)
    expect(byId(container, 'a').getAttribute('data-orientation')).toBe('horizontal')
    expect(byId(container, 'a').id).not.toBe('')
    expect(byId(container, 'a').id).not.toBe(byId(container, 'b').id)
    const separator = byId(container, 'separator')
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('aria-orientation')).toBe('vertical')
    expect(separator.getAttribute('data-orientation')).toBe('vertical')
    expect(separator.getAttribute('tabindex')).toBe('0')
    expect(separator.getAttribute('aria-controls')).toBe(byId(container, 'a').id)
    expect(separator.style.touchAction).toBe('none')
  })

  it('sizes each Panel from the value, then defaultSize and an even share', async () => {
    const sizes: Record<string, number> = {}
    const record = (name: string) => (state: any) => {
      sizes[name] = state.size
      return ''
    }
    mount(() =>
      h(Splitter.Root, { style: { width: '600px', height: '200px' } }, () => [
        h(Splitter.Panel, { value: 'a', className: record('a'), defaultSize: 25 }),
        h(Splitter.Separator, { 'aria-label': 'First' }),
        h(Splitter.Panel, { value: 'b', className: record('b') }),
        h(Splitter.Separator, { 'aria-label': 'Second' }),
        h(Splitter.Panel, { value: 'c', className: record('c') }),
      ]),
    )
    await settle()
    expect(sizes.a).toBe(25)
    expect(sizes.b).toBeCloseTo(37.5)
    expect(sizes.c).toBeCloseTo(37.5)
  })

  it('reports the values of a Separator with aria attributes', async () => {
    const container = mount(() => splitter({ defaultValue: { a: 30, b: 70 } }))
    await settle()
    const separator = byId(container, 'separator')
    expect(separator.getAttribute('aria-valuenow')).toBe('30')
    expect(separator.hasAttribute('aria-valuemin')).toBe(true)
    expect(separator.hasAttribute('aria-valuemax')).toBe(true)
    expect(separator.hasAttribute('aria-valuetext')).toBe(true)
  })

  it('names the Separator from its primary Panel and from its own label', async () => {
    const container = mount(() =>
      splitter({ defaultValue: { a: 30, b: 70 } }, { a: { 'aria-label': 'Sidebar' } }),
    )
    await settle()
    expect(byId(container, 'separator').getAttribute('aria-label')).toBe('Sidebar')
    expect(byId(container, 'a').getAttribute('aria-label')).toBe('Sidebar')

    const own = mount(() =>
      splitter(
        { defaultValue: { a: 30, b: 70 } },
        { a: { 'aria-label': 'Sidebar' } },
        { 'aria-label': 'Resize sidebar' },
      ),
    )
    await settle()
    expect(byId(own, 'separator').getAttribute('aria-label')).toBe('Resize sidebar')
  })

  it('resizes with the arrow keys, reporting the value and the reason, then update:value', async () => {
    const calls: [Record<string, number>, string][] = []
    const model = vi.fn()
    const container = mount(() =>
      splitter({
        defaultValue: { a: 30, b: 70 },
        onValueChange: (value: Record<string, number>, details: any) =>
          calls.push([value, details.reason]),
        'onUpdate:value': model,
      }),
    )
    await settle()
    const separator = byId(container, 'separator')
    separator.focus()
    await key(separator, 'ArrowRight')
    expect(calls).toEqual([[{ a: 31, b: 69 }, 'keyboard']])
    expect(model.mock.calls).toEqual([[{ a: 31, b: 69 }]])
    expect(separator.getAttribute('aria-valuenow')).toBe('31')
    await key(separator, 'ArrowLeft', { shiftKey: true })
    expect(calls[1][0]).toEqual({ a: 21, b: 79 })
  })

  it('uses step and largeStep', async () => {
    const calls: Record<string, number>[] = []
    const container = mount(() =>
      splitter({
        defaultValue: { a: 30, b: 70 },
        step: 5,
        largeStep: 20,
        onValueChange: (value: Record<string, number>) => calls.push(value),
      }),
    )
    await settle()
    const separator = byId(container, 'separator')
    await key(separator, 'ArrowRight')
    await key(separator, 'PageUp')
    expect(calls).toEqual([
      { a: 35, b: 65 },
      { a: 55, b: 45 },
    ])
  })

  it('keeps a controlled value until the parent changes it', async () => {
    const value = ref({ a: 30, b: 70 })
    const model = vi.fn()
    const container = mount(() => splitter({ value: value.value, 'onUpdate:value': model }))
    await settle()
    const separator = byId(container, 'separator')
    await key(separator, 'ArrowRight')
    expect(model.mock.calls).toEqual([[{ a: 31, b: 69 }]])
    expect(separator.getAttribute('aria-valuenow')).toBe('30')
    value.value = { a: 60, b: 40 }
    await settle()
    expect(separator.getAttribute('aria-valuenow')).toBe('60')
  })

  it('does not resize a canceled change', async () => {
    const container = mount(() =>
      splitter({
        defaultValue: { a: 30, b: 70 },
        onValueChange: (_: unknown, details: any) => details.cancel(),
      }),
    )
    await settle()
    await key(byId(container, 'separator'), 'ArrowRight')
    expect(byId(container, 'separator').getAttribute('aria-valuenow')).toBe('30')
  })

  it('does not resize when the Root or the Separator is disabled', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      splitter({ defaultValue: { a: 30, b: 70 }, disabled: true, onValueChange }),
    )
    await settle()
    const separator = byId(container, 'separator')
    expect(separator.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    await key(separator, 'ArrowRight')
    expect(onValueChange).not.toHaveBeenCalled()

    const single = mount(() =>
      splitter({ defaultValue: { a: 30, b: 70 }, onValueChange }, {}, { disabled: true }),
    )
    await settle()
    expect(byId(single, 'separator').hasAttribute('data-disabled')).toBe(true)
    await key(byId(single, 'separator'), 'ArrowRight')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('stands the Separator across a vertical layout and moves it with the vertical arrows', async () => {
    const calls: Record<string, number>[] = []
    const container = mount(() =>
      splitter({
        orientation: 'vertical',
        defaultValue: { a: 30, b: 70 },
        onValueChange: (value: Record<string, number>) => calls.push(value),
      }),
    )
    await settle()
    const separator = byId(container, 'separator')
    expect(byId(container, 'root').getAttribute('data-orientation')).toBe('vertical')
    expect(separator.getAttribute('aria-orientation')).toBe('horizontal')
    await key(separator, 'ArrowDown')
    expect(calls).toEqual([{ a: 31, b: 69 }])
  })

  it('runs resize, collapse, expand and reset from actionsRef', async () => {
    const actions = { current: null as any }
    const calls: [Record<string, number>, string][] = []
    const container = mount(() =>
      splitter(
        {
          defaultValue: { a: 30, b: 70 },
          actionsRef: actions,
          onValueChange: (value: Record<string, number>, details: any) =>
            calls.push([value, details.reason]),
        },
        { a: { collapsible: true, minSize: 10 } },
      ),
    )
    await settle()
    expect(Object.keys(actions.current).toSorted()).toEqual([
      'collapse',
      'expand',
      'reset',
      'resize',
    ])
    actions.current.resize('a', 50)
    await settle()
    expect(calls[0]).toEqual([{ a: 50, b: 50 }, 'imperative-action'])
    actions.current.collapse('a')
    await settle()
    expect(byId(container, 'a').hasAttribute('data-collapsed')).toBe(true)
    expect(byId(container, 'a').hasAttribute('inert')).toBe(true)
    actions.current.expand('a')
    await settle()
    expect(byId(container, 'a').hasAttribute('data-collapsed')).toBe(false)
    actions.current.reset()
    await settle()
    expect(byId(container, 'separator').getAttribute('aria-valuenow')).toBe('30')
  })

  it('passes the state to the className, style and render functions', async () => {
    const container = mount(() =>
      splitter(
        {
          defaultValue: { a: 30, b: 70 },
          className: (state: any) =>
            `root-${state.orientation}-${state.dragging}-${state.disabled}`,
        },
        {
          a: {
            className: (state: any) => `panel-${state.size}-${state.collapsed}`,
            style: (state: any) => ({ opacity: state.size > 20 ? '1' : '0.5' }),
          },
        },
        {
          className: (state: any) => `sep-${state.orientation}-${state.atMin}-${state.atMax}`,
          render: (props: any, state: any) =>
            h('hr', { ...props, 'data-at-min': String(state.atMin) }),
        },
      ),
    )
    await settle()
    expect(byId(container, 'root').className).toBe('root-horizontal-false-false')
    expect(byId(container, 'a').className).toBe('panel-30-false')
    expect(byId(container, 'a').style.opacity).toBe('1')
    expect(byId(container, 'separator').tagName).toBe('HR')
    expect(byId(container, 'separator').className).toBe('sep-vertical-false-false')
  })

  it('exposes the Root element as $el', async () => {
    const instance = ref<{ $el: Element } | null>(null)
    const container = mount(() => splitter({ ref: instance }))
    await settle()
    expect(instance.value!.$el).toBe(byId(container, 'root'))
  })

  it('throws for a Panel outside a Root', () => {
    quiet()
    const container = document.createElement('div')
    const app = createApp({ render: () => h(Splitter.Panel) })
    expect(() => app.mount(container)).toThrow(/SplitterRootContext is missing/)
    clearLogs()
  })

  it('renders the sizes on the server and hydrates with no mismatch', async () => {
    const render = serverSplitter
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('data-orientation="horizontal"')
    expect(html).toMatch(/flex:[^;"]*30/)
    expect(html).toMatch(/flex:[^;"]*70/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'separator').getAttribute('aria-valuenow')).toBe('30')
  })
})
