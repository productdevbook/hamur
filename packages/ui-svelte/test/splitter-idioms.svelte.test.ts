import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SplitterAuditFixture from './fixtures/SplitterAuditFixture.svelte'
import SplitterOutsideFixture from './fixtures/SplitterOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: Record<string, any> | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ...props })
  apps.push(mount(SplitterAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return {
    container,
    get,
    root: () => get('root'),
    separator: () => get('sep'),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async key(id: string, key: string, init: KeyboardEventInit = {}) {
      get(id).focus()
      get(id).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

const flexOf = (element: HTMLElement) => element.style.getPropertyValue('flex')

describe('Splitter: structure', () => {
  it('lays the Root out as a row of Panels and a Separator', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('data-orientation')).toBe('horizontal')
    expect(view.root().style.display).toBe('flex')
    expect(view.get('a').getAttribute('data-orientation')).toBe('horizontal')
    expect(flexOf(view.get('a'))).toContain('50')
    expect(flexOf(view.get('b'))).toContain('50')
  })

  it('renders a focusable separator with the values of its primary Panel', async () => {
    const view = await render()
    const separator = view.separator()
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('tabindex')).toBe('0')
    expect(separator.getAttribute('aria-orientation')).toBe('vertical')
    expect(separator.getAttribute('data-orientation')).toBe('vertical')
    expect(separator.getAttribute('aria-valuenow')).toBe('50')
    expect(separator.getAttribute('aria-valuemin')).toBe('0')
    expect(separator.getAttribute('aria-valuemax')).toBe('100')
    expect(separator.getAttribute('aria-controls')).toBe(view.get('a').id)
    expect(view.get('a').id).not.toBe('')
    expect(separator.getAttribute('aria-label')).toBe('Files')
    expect(separator.style.touchAction).toBe('none')
  })

  it('turns the layout around with orientation', async () => {
    const view = await render({ root: { orientation: 'vertical' } })
    expect(view.root().getAttribute('data-orientation')).toBe('vertical')
    expect(view.separator().getAttribute('aria-orientation')).toBe('horizontal')
    expect(view.separator().getAttribute('data-orientation')).toBe('horizontal')
  })

  it('names the Separator by its own aria-label over its Panel', async () => {
    const view = await render({ separator: { 'aria-label': 'Resize' } })
    expect(view.separator().getAttribute('aria-label')).toBe('Resize')
  })

  it('names the Separator after the Panel it controls with primaryPanel after', async () => {
    const view = await render({ separator: { primaryPanel: 'after' } })
    expect(view.separator().getAttribute('aria-controls')).toBe(view.get('b').id)
    expect(view.separator().getAttribute('aria-label')).toBe('Editor')
  })

  it('formats aria-valuetext with getAriaValueText', async () => {
    const view = await render({
      separator: { getAriaValueText: (formatted: string) => `files ${formatted}` },
    })
    expect(view.separator().getAttribute('aria-valuetext')).toMatch(/^files /)
  })

  it('writes data-at-min and data-at-max at the limits', async () => {
    const view = await render({
      root: { defaultValue: { a: 40, b: 60 } },
      first: { minSize: 40 },
      second: { minSize: 60 },
    })
    expect(view.separator().hasAttribute('data-at-min')).toBe(true)
    expect(view.separator().hasAttribute('data-at-max')).toBe(true)
  })

  it('writes the disabled state on the Root, a Panel and the Separator', async () => {
    const view = await render({ root: { disabled: true }, first: { disabled: true } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    expect(view.separator().hasAttribute('data-disabled')).toBe(true)
  })

  it('marks a Panel collapsed to 0 as collapsed and inert', async () => {
    const view = await render({
      root: { defaultValue: { a: 0, b: 100 } },
      first: { collapsible: true, minSize: 20 },
    })
    expect(view.get('a').hasAttribute('data-collapsed')).toBe(true)
    expect(view.get('a').hasAttribute('inert')).toBe(true)
    expect(view.get('b').hasAttribute('data-collapsed')).toBe(false)
  })
})

describe('Splitter: value', () => {
  it('moves the line with the arrow keys, reporting the layout and a keyboard reason', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({ root: { onValueChange, onValueCommitted } })
    await view.key('sep', 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ a: 51, b: 49 })
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueCommitted.mock.calls[0][0]).toEqual({ a: 51, b: 49 })
    expect(view.separator().getAttribute('aria-valuenow')).toBe('51')
    expect(flexOf(view.get('a'))).toContain('51')
  })

  it('moves by largeStep with Shift and answers the keys of a vertical Root', async () => {
    const view = await render({ root: { orientation: 'vertical' } })
    await view.key('sep', 'ArrowDown', { shiftKey: true })
    expect(view.separator().getAttribute('aria-valuenow')).toBe('60')
    await view.key('sep', 'ArrowRight')
    expect(view.separator().getAttribute('aria-valuenow')).toBe('60')
  })

  it('moves to the bounds with Home and End', async () => {
    const view = await render()
    await view.key('sep', 'End')
    expect(view.separator().getAttribute('aria-valuenow')).toBe('100')
    await view.key('sep', 'Home')
    expect(view.separator().getAttribute('aria-valuenow')).toBe('0')
  })

  it('keeps the layout when a change is canceled', async () => {
    const view = await render({ root: { onValueChange: (_: unknown, d: any) => d.cancel() } })
    await view.key('sep', 'ArrowRight')
    expect(view.separator().getAttribute('aria-valuenow')).toBe('50')
  })

  it('follows a controlled value and keeps it when the parent does not write the change', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { value: { a: 30, b: 70 }, defaultValue: undefined, onValueChange },
    })
    expect(view.separator().getAttribute('aria-valuenow')).toBe('30')
    await view.key('sep', 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.separator().getAttribute('aria-valuenow')).toBe('30')
    await view.update({ root: { value: { a: 70, b: 30 }, defaultValue: undefined, onValueChange } })
    expect(view.separator().getAttribute('aria-valuenow')).toBe('70')
  })

  it('collapses a collapsible Panel with Enter and restores it', async () => {
    const view = await render({ first: { collapsible: true, minSize: 20 } })
    await view.key('sep', 'Enter')
    expect(view.get('a').hasAttribute('data-collapsed')).toBe(true)
    await view.key('sep', 'Enter')
    expect(view.get('a').hasAttribute('data-collapsed')).toBe(false)
    expect(view.separator().getAttribute('aria-valuenow')).toBe('50')
  })

  it('collapses a collapsible Panel with a double-click', async () => {
    const view = await render({ first: { collapsible: true, minSize: 20 } })
    view.separator().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(view.get('a').hasAttribute('data-collapsed')).toBe(true)
  })

  it('does not move a disabled Separator', async () => {
    const view = await render({ separator: { disabled: true } })
    expect(view.separator().hasAttribute('tabindex')).toBe(false)
    expect(view.separator().getAttribute('aria-valuenow')).toBeNull()
  })

  it('lays out a Panel added later and takes its defaultSize', async () => {
    const view = await render({ root: { defaultValue: { a: 40, b: 40, c: 20 } } })
    await view.update({ third: true })
    expect(view.get('c')).toBeTruthy()
    expect(flexOf(view.get('c'))).toContain('20')
    expect(view.container.querySelectorAll('[role=separator]')).toHaveLength(2)
  })

  it('resizes, collapses, expands and resets through actionsRef', async () => {
    const actionsRef = new ActionsRef()
    const onValueChange = vi.fn()
    const view = await render({
      root: { actionsRef, onValueChange },
      first: { collapsible: true, minSize: 20 },
    })
    actionsRef.current!.resize('a', 70)
    await settle()
    expect(view.separator().getAttribute('aria-valuenow')).toBe('70')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('imperative-action')
    actionsRef.current!.collapse('a')
    await settle()
    expect(view.get('a').hasAttribute('data-collapsed')).toBe(true)
    actionsRef.current!.expand('a')
    await settle()
    expect(view.get('a').hasAttribute('data-collapsed')).toBe(false)
    actionsRef.current!.reset()
    await settle()
    expect(view.separator().getAttribute('aria-valuenow')).toBe('50')
  })
})

describe('Splitter: Svelte idioms', () => {
  it('binds ref on the Root, a Panel and a Separator', async () => {
    const records: Record<string, any> = {}
    const view = await render({ record: (name: string, value: unknown) => (records[name] = value) })
    expect(records.root).toBe(view.root())
    expect(records.panel).toBe(view.get('a'))
    expect(records.separator).toBe(view.separator())
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        class: (state: { orientation: string }) => `o-${state.orientation}`,
        style: { color: 'red' },
      },
      first: { class: (state: { collapsed: boolean }) => (state.collapsed ? 'closed' : 'open') },
      separator: {
        class: (state: { atMin: boolean }) => (state.atMin ? 'min' : 'free'),
        style: (state: { orientation: string }) => `--o: ${state.orientation}`,
      },
    })
    expect(view.root().className).toBe('o-horizontal')
    expect(view.root().style.color).toBe('red')
    expect(view.root().style.display).toBe('flex')
    expect(view.get('a').className).toBe('open')
    expect(view.separator().className).toBe('free')
    expect(view.separator().style.getPropertyValue('--o')).toBe('vertical')
    expect(view.separator().style.touchAction).toBe('none')
  })

  it('renders a Separator through a render snippet with props and state', async () => {
    const view = await render({ renderSeparator: true })
    const separator = view.separator()
    expect(separator.getAttribute('data-rendered-dragging')).toBe('false')
    expect(separator.getAttribute('data-rendered-orientation')).toBe('vertical')
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('aria-valuenow')).toBe('50')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({
      root: { id: 'layout', 'data-x': '1' },
      first: { title: 'files', onclick },
      separator: { onkeydown },
    })
    expect(view.root().id).toBe('layout')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.get('a').title).toBe('files')
    view.get('a').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.key('sep', 'ArrowRight')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(view.separator().getAttribute('aria-valuenow')).toBe('51')
  })

  it('keeps an author id on a Panel', async () => {
    const view = await render({ first: { id: 'mine' } })
    expect(view.get('a').id).toBe('mine')
    expect(view.separator().getAttribute('aria-controls')).toBe('mine')
  })

  it('runs an attachment on the Root', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attach: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.root()])
  })

  it.each([{ part: 'panel' }, { part: 'separator' }])(
    'throws a named error for a $part outside a Root',
    ({ part }) => {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() => mount(SplitterOutsideFixture, { target: container, props: { part } })).toThrow(
        /SplitterRootContext is missing/,
      )
      errors.splice(0)
    },
  )
})
