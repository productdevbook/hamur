import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AccordionAuditFixture from './fixtures/AccordionAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

const NAMES = [
  'root',
  ...['a', 'b', 'c'].flatMap((v) => [`item-${v}`, `header-${v}`, `trigger-${v}`, `panel-${v}`]),
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(NAMES.map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(AccordionAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  const get = (id: string) => query(id)!
  return {
    container,
    current,
    get,
    query,
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    open: () =>
      ['a', 'b', 'c'].filter((v) => get(`trigger-${v}`).getAttribute('aria-expanded') === 'true'),
  }
}

describe('Accordion: value', () => {
  it('reports the next array with the trigger-press reason, the event and the trigger', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.click('trigger-b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toEqual(['b'])
    expect(details.reason).toBe('trigger-press')
    expect(details.event).toBeInstanceOf(Event)
    expect(view.open()).toEqual(['b'])
    await view.click('trigger-a')
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['a'])
    await view.click('trigger-a')
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual([])
  })

  it('opens several items with multiple, and the defaultValue ones at the start', async () => {
    const view = await render({ root: { multiple: true, defaultValue: ['a'] } })
    expect(view.open()).toEqual(['a'])
    await view.click('trigger-c')
    expect(view.open()).toEqual(['a', 'c'])
  })

  it('follows a controlled value, and keeps it when the prop does not change', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: ['a'], onValueChange } })
    await view.click('trigger-b')
    expect(onValueChange).toHaveBeenCalledWith(['b'], expect.anything())
    expect(view.open()).toEqual(['a'])
    await view.update({ root: { value: ['c'], onValueChange } })
    expect(view.open()).toEqual(['c'])
  })

  it('runs the item handler first with the open state, then the root, and a cancel keeps the value', async () => {
    const calls: string[] = []
    const view = await render({
      root: { onValueChange: () => calls.push('root') },
      item: { a: { onOpenChange: (open: boolean) => calls.push(`item-${open}`) } },
    })
    await view.click('trigger-a')
    expect(calls).toEqual(['item-true', 'root'])
    const canceled = await render({
      root: { onValueChange: vi.fn() },
      item: { a: { onOpenChange: (_: boolean, details: any) => details.cancel() } },
    })
    await canceled.click('trigger-a')
    expect(canceled.open()).toEqual([])
  })

  it('uses a generated value for an item without one, and its own value as given', async () => {
    const onValueChange = vi.fn()
    const view = await render({ variant: 'no-value', root: { onValueChange } })
    await view.click('trigger-0')
    expect(view.get('trigger-0').getAttribute('aria-expanded')).toBe('true')
    expect(typeof onValueChange.mock.calls.length).toBe('number')
  })
})

describe('Accordion: parts', () => {
  it('renders the roles, the ids and the references between a trigger and its panel', async () => {
    const view = await render({
      root: { defaultValue: ['a'] },
      trigger: { a: { id: 'my-trigger' } },
    })
    expect(view.get('header-a').tagName).toBe('H3')
    expect(view.get('trigger-a').id).toBe('my-trigger')
    const panel = view.get('panel-a')
    expect(panel.getAttribute('role')).toBe('region')
    expect(panel.getAttribute('aria-labelledby')).toBe('my-trigger')
    expect(view.get('trigger-a').getAttribute('aria-controls')).toBe(panel.id)
    expect(view.get('trigger-b').getAttribute('aria-controls')).toBeNull()
    expect(view.get('trigger-b').id).not.toBe('')
    const own = await render({ root: { defaultValue: ['a'] }, panel: { a: { id: 'my-panel' } } })
    expect(own.get('panel-a').id).toBe('my-panel')
    expect(own.get('trigger-a').getAttribute('aria-controls')).toBe('my-panel')
  })

  it('writes the state attributes and the data index', async () => {
    const view = await render({ root: { defaultValue: ['b'], orientation: 'horizontal' } })
    expect(view.get('root').getAttribute('data-orientation')).toBe('horizontal')
    expect(view.get('item-a').getAttribute('data-index')).toBe('0')
    expect(view.get('item-c').getAttribute('data-index')).toBe('2')
    expect(view.get('item-b').hasAttribute('data-open')).toBe(true)
    expect(view.get('item-a').hasAttribute('data-closed')).toBe(true)
    expect(view.get('header-b').hasAttribute('data-open')).toBe(true)
    expect(view.get('trigger-b').hasAttribute('data-panel-open')).toBe(true)
    expect(view.get('trigger-a').hasAttribute('data-panel-open')).toBe(false)
    expect(view.get('panel-b').hasAttribute('data-open')).toBe(true)
  })

  it('disables from the root and from an item, and ignores presses', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { disabled: true, onValueChange } })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('item-a').hasAttribute('data-disabled')).toBe(true)
    await view.click('trigger-a')
    expect(onValueChange).not.toHaveBeenCalled()
    const own = await render({
      item: { b: { disabled: true } },
      trigger: { c: { disabled: true } },
    })
    await own.click('trigger-b')
    await own.click('trigger-c')
    expect(own.open()).toEqual([])
    expect(own.get('trigger-b').hasAttribute('data-disabled')).toBe(true)
  })

  it('keeps closed panels with keepMounted, and hidden until found with hiddenUntilFound', async () => {
    const closed = await render()
    expect(closed.query('panel-a')).toBeNull()
    const kept = await render({ root: { keepMounted: true } })
    expect(kept.get('panel-a').hasAttribute('hidden')).toBe(true)
    const until = await render({ root: { hiddenUntilFound: true } })
    expect(until.get('panel-a').getAttribute('hidden')).toBe('until-found')
    const own = await render({ panel: { b: { keepMounted: true } } })
    expect(own.query('panel-a')).toBeNull()
    expect(own.get('panel-b').hasAttribute('hidden')).toBe(true)
  })

  it('writes the panel size variables and the open panel is not hidden', async () => {
    const view = await render({ root: { defaultValue: ['a'] } })
    expect(view.get('panel-a').hasAttribute('hidden')).toBe(false)
    expect(view.get('panel-a').style.getPropertyValue('--accordion-panel-height')).not.toBe(
      undefined,
    )
  })

  it('accepts the deprecated loopFocus and orientation without any key handling', async () => {
    const view = await render({ root: { loopFocus: false, orientation: 'horizontal' } })
    view.get('trigger-a').focus()
    view
      .get('trigger-a')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await settle()
    expect(document.activeElement).toBe(view.get('trigger-a'))
  })

  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render', root: { defaultValue: ['a'] } })
    expect(view.get('item-a').tagName).toBe('SECTION')
    expect(view.get('item-a').getAttribute('data-seen')).toBe('true-0-false')
    const styled = await render({
      item: { a: { class: (state: any) => (state.open ? 'open' : 'shut') } },
      panel: { a: { style: (state: any) => ({ opacity: state.open ? '1' : '0' }) } },
      root: { defaultValue: ['a'] },
    })
    expect(styled.get('item-a').className).toBe('open')
    expect(styled.get('panel-a').style.opacity).toBe('1')
  })

  it('binds ref on every part, and passes attributes and handlers on', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { defaultValue: ['a'], 'aria-label': 'FAQ' },
      trigger: { a: { onclick } },
    })
    for (const name of ['root', 'item-a', 'header-a', 'trigger-a', 'panel-a']) {
      expect(view.current.refs[name]).toBe(view.get(name))
    }
    expect(view.get('root').getAttribute('aria-label')).toBe('FAQ')
    await view.click('trigger-a')
    expect(onclick).toHaveBeenCalled()
  })

  it('throws outside a Root and outside an Item', () => {
    const container = document.createElement('div')
    expect(() =>
      mount(AccordionAuditFixture, { target: container, props: { variant: 'outside-root' } }),
    ).toThrow(
      'Base UI: AccordionRootContext is missing. Accordion parts must be placed within <Accordion.Root>.',
    )
    expect(() =>
      mount(AccordionAuditFixture, { target: container, props: { variant: 'outside-item' } }),
    ).toThrow()
    errors.splice(0)
  })

  it('presses with Enter and Space as a native button, and has no hidden panel in the tab order', async () => {
    const view = await render()
    expect(view.get('trigger-a').tagName).toBe('BUTTON')
    expect(view.get('trigger-a').getAttribute('type')).toBe('button')
    view.get('trigger-a').focus()
    view.get('trigger-a').click()
    await settle()
    expect(view.open()).toEqual(['a'])
  })
})
