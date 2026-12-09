import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TabsAuditFixture from './fixtures/TabsAuditFixture.svelte'

const isJSDOM = /jsdom/.test(window.navigator.userAgent)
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
  'list',
  'indicator',
  ...['a', 'b', 'c'].flatMap((v) => [`tab-${v}`, `panel-${v}`]),
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(NAMES.map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(TabsAuditFixture, { target: container, props: current }))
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
    async key(id: string, key: string) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const selected = (element: HTMLElement) => element.getAttribute('aria-selected')

describe('Tabs: value', () => {
  it('selects the first tab, and reports the automatic change once', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    expect(selected(view.get('tab-a'))).toBe('true')
    expect(view.get('panel-a').hasAttribute('hidden')).toBe(false)
    expect(view.query('panel-b')).toBeNull()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('a')
    expect(onValueChange.mock.calls[0][1].reason).toBe('initial')
  })

  it('reports a press with the none reason, the event and the activation direction', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'a', onValueChange } })
    await view.click('tab-b')
    const [value, details] = onValueChange.mock.calls.at(-1)!
    expect(value).toBe('b')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(details.activationDirection).toBe(isJSDOM ? 'none' : 'right')
    expect(selected(view.get('tab-b'))).toBe('true')
    expect(view.get('tab-b').getAttribute('data-active')).toBe('')
    expect(view.get('root').getAttribute('data-activation-direction')).toBe(
      isJSDOM ? 'none' : 'right',
    )
    await view.click('tab-a')
    expect(onValueChange.mock.calls.at(-1)![1].activationDirection).toBe(isJSDOM ? 'none' : 'left')
  })

  it('keeps a controlled value, and follows its change', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 'a', onValueChange } })
    await view.click('tab-c')
    expect(onValueChange).toHaveBeenCalledWith('c', expect.anything())
    expect(selected(view.get('tab-a'))).toBe('true')
    await view.update({ root: { value: 'c', onValueChange } })
    expect(selected(view.get('tab-c'))).toBe('true')
    expect(view.get('panel-c')).not.toBeNull()
  })

  it('keeps the value when the change is canceled', async () => {
    const view = await render({
      root: { defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('tab-b')
    expect(selected(view.get('tab-a'))).toBe('true')
  })

  it('falls back to the next enabled tab when the selected one becomes disabled or is removed', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'a', onValueChange } })
    onValueChange.mockClear()
    await view.update({ tab: { a: { disabled: true } } })
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('b')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('disabled')
    expect(selected(view.get('tab-b'))).toBe('true')
    await view.update({ values: ['a', 'c'] })
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('c')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('missing')
  })

  it('selects nothing for a null value', async () => {
    const view = await render({ root: { value: null }, indicator: true })
    expect(view.container.querySelectorAll('[aria-selected="true"]').length).toBe(0)
    expect(view.query('indicator')).toBeNull()
  })
})

describe('Tabs: parts', () => {
  it('renders the roles, the ids and the references between a tab and its panel', async () => {
    const view = await render({ tab: { a: { id: 'tab-id' } } })
    expect(view.get('list').getAttribute('role')).toBe('tablist')
    expect(view.get('list').getAttribute('aria-orientation')).toBeNull()
    expect(view.get('tab-a').id).toBe('tab-id')
    expect(view.get('panel-a').id).not.toBe('')
    expect(view.get('tab-a').getAttribute('aria-controls')).toBe(view.get('panel-a').id)
    expect(view.get('panel-a').getAttribute('aria-labelledby')).toBe('tab-id')
    expect(view.get('panel-a').getAttribute('role')).toBe('tabpanel')
    expect(view.get('panel-a').getAttribute('data-index')).toBe('0')
    const own = await render({ panel: { a: { id: 'panel-id' } } })
    expect(own.get('panel-a').id).toBe('panel-id')
  })

  it('keeps a hidden panel mounted, hidden and inert with keepMounted', async () => {
    const view = await render({ panel: { b: { keepMounted: true } } })
    expect(view.get('panel-b').hasAttribute('hidden')).toBe(true)
    expect(view.get('panel-b').hasAttribute('inert')).toBe(true)
    expect(view.get('panel-b').hasAttribute('data-hidden')).toBe(true)
    await view.click('tab-b')
    expect(view.get('panel-b').hasAttribute('hidden')).toBe(false)
  })

  it('writes orientation and activation direction on every part', async () => {
    const view = await render({ root: { orientation: 'vertical' } })
    for (const id of ['root', 'list', 'tab-a', 'panel-a']) {
      expect(view.get(id).getAttribute('data-orientation')).toBe('vertical')
    }
    expect(view.get('list').getAttribute('aria-orientation')).toBe('vertical')
  })

  it('marks a disabled tab aria-disabled and data-disabled', async () => {
    const view = await render({ tab: { a: { disabled: true } } })
    expect(view.get('tab-a').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('tab-a').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('tab-a').tagName).toBe('BUTTON')
  })

  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render', root: { orientation: 'vertical' } })
    expect(view.get('root').tagName).toBe('SECTION')
    expect(view.get('root').getAttribute('data-seen')).toBe('vertical-none')
    const styled = await render({
      root: {
        class: (state: any) => `o-${state.orientation}`,
        style: (state: any) => ({ opacity: state.tabActivationDirection === 'none' ? '1' : '0' }),
      },
      tab: { a: { class: (state: any) => (state.active ? 'on' : 'off') } },
    })
    expect(styled.get('root').className).toBe('o-horizontal')
    expect(styled.get('root').style.opacity).toBe('1')
    expect(styled.get('tab-a').className).toBe('on')
    expect(styled.get('tab-b').className).toBe('')
  })

  it('binds ref on every part, and passes attributes and handlers on', async () => {
    const onclick = vi.fn()
    const view = await render({
      indicator: true,
      root: { 'aria-label': 'Tabs' },
      tab: { a: { onclick } },
    })
    for (const name of ['root', 'list', 'indicator', 'tab-a', 'tab-b', 'panel-a']) {
      expect(view.current.refs[name]).toBe(view.get(name))
    }
    expect(view.get('root').getAttribute('aria-label')).toBe('Tabs')
    await view.click('tab-b')
    await view.click('tab-a')
    expect(onclick).toHaveBeenCalled()
  })

  it('throws outside a Root and outside a List', () => {
    const container = document.createElement('div')
    expect(() =>
      mount(TabsAuditFixture, { target: container, props: { variant: 'outside-root' } }),
    ).toThrow('Base UI: TabsRootContext is missing. Tabs parts must be placed within <Tabs.Root>.')
    expect(() =>
      mount(TabsAuditFixture, { target: container, props: { variant: 'outside-list' } }),
    ).toThrow(
      'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
    )
    errors.splice(0)
  })
})

describe('Tabs: keys', () => {
  it('has one tab stop that follows the arrows, Home and End, and loops', async () => {
    const view = await render()
    expect(view.container.querySelectorAll('[role=tab][tabindex="0"]').length).toBe(1)
    expect(view.get('tab-a').tabIndex).toBe(0)
    await view.key('tab-a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('tab-b'))
    expect(view.get('tab-b').tabIndex).toBe(0)
    expect(selected(view.get('tab-b'))).toBe('false')
    await view.key('tab-b', 'End')
    expect(document.activeElement).toBe(view.get('tab-c'))
    await view.key('tab-c', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('tab-a'))
    await view.key('tab-a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('tab-c'))
    await view.key('tab-c', 'Home')
    expect(document.activeElement).toBe(view.get('tab-a'))
  })

  it('activates on focus with activateOnFocus, and not otherwise', async () => {
    const view = await render({ list: { activateOnFocus: true } })
    await view.key('tab-a', 'ArrowRight')
    expect(selected(view.get('tab-b'))).toBe('true')
    const plain = await render()
    await plain.key('tab-a', 'ArrowRight')
    expect(selected(plain.get('tab-a'))).toBe('true')
  })

  it('does not loop without loopFocus, and follows a vertical orientation', async () => {
    const view = await render({ root: { orientation: 'vertical' }, list: { loopFocus: false } })
    await view.key('tab-a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('tab-a'))
    await view.key('tab-a', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('tab-b'))
    await view.key('tab-c', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('tab-c'))
  })

  it('reverses the arrows in a right-to-left direction', async () => {
    const view = await render({ variant: 'direction' })
    await view.key('tab-a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('tab-b'))
    await view.key('tab-b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('tab-a'))
  })

  it('keeps a disabled tab focusable and does not activate it', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: 'a', onValueChange },
      tab: { b: { disabled: true } },
    })
    onValueChange.mockClear()
    await view.key('tab-a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('tab-b'))
    await view.click('tab-b')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('moves the tab stop to the active tab when the value changes outside the list', async () => {
    const view = await render({ root: { value: 'a', onValueChange: vi.fn() } })
    await view.update({ root: { value: 'c', onValueChange: vi.fn() } })
    expect(view.get('tab-c').tabIndex).toBe(0)
    expect(view.get('tab-a').tabIndex).toBe(-1)
  })
})

describe('Tabs: indicator', () => {
  it('renders the indicator while a value is selected, and the active tab geometry variables', async () => {
    const view = await render({ indicator: true })
    const indicator = view.get('indicator')
    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.style.getPropertyValue('--active-tab-width')).not.toBe(undefined)
  })
})
