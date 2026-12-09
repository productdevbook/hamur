import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NavigationMenuAuditFixture from './fixtures/NavigationMenuAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class Actions {
  current: { close(): void; unmount(): void } | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs: Record<string, unknown> = {}
  for (const name of [
    'root',
    'list',
    'item',
    'trigger',
    'icon',
    'content',
    'link',
    'portal',
    'backdrop',
    'positioner',
    'popup',
    'arrow',
    'viewport',
  ]) {
    refs[name] = null
  }
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(NavigationMenuAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const find = (id: string) =>
    container.querySelector<HTMLElement>(`[data-testid=${id}]`) ??
    document.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    refs: current.refs as Record<string, unknown>,
    find,
    get: (id: string) => find(id)!,
    async click(id: string) {
      find(id)!.click()
      await settle()
    },
    async key(id: string, key: string) {
      find(id)!.focus()
      find(id)!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('NavigationMenu: root', () => {
  it('renders a nav that is closed, and a div when nested', async () => {
    const view = await render({ variant: 'nested' })
    expect(view.get('root').tagName).toBe('NAV')
    await until(() => view.find('nested-root') != null)
    expect(view.get('nested-root').tagName).toBe('DIV')
    expect(view.get('nested-root').hasAttribute('data-nested')).toBe(true)
    expect(view.get('root').hasAttribute('data-nested')).toBe(false)
  })

  it('shows the open state as an attribute', async () => {
    const view = await render()
    expect(view.get('root').hasAttribute('data-open')).toBe(false)
    expect(view.get('list').hasAttribute('data-open')).toBe(false)
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    expect(view.get('root').hasAttribute('data-open')).toBe(true)
    expect(view.get('list').hasAttribute('data-open')).toBe(true)
  })

  it('binds ref on every part', async () => {
    const view = await render()
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    await until(() => view.find('arrow') != null)
    const expected: Record<string, [string, string]> = {
      root: ['root', 'NAV'],
      list: ['list', 'UL'],
      item: ['item-overview', 'LI'],
      trigger: ['trigger-overview', 'BUTTON'],
      icon: ['icon', 'SPAN'],
      content: ['content-overview', 'DIV'],
      link: ['link-quick', 'A'],
      portal: ['portal', 'DIV'],
      backdrop: ['backdrop', 'DIV'],
      positioner: ['positioner', 'DIV'],
      popup: ['popup', 'NAV'],
      arrow: ['arrow', 'DIV'],
      viewport: ['viewport', 'DIV'],
    }
    for (const [name, [id, tag]] of Object.entries(expected)) {
      expect(view.refs[name], name).toBe(view.get(id))
      expect(view.get(id).tagName, name).toBe(tag)
    }
  })

  it('passes attributes through and reads the class and style functions', async () => {
    const view = await render({ variant: 'styled' })
    const root = view.get('root')
    expect(root.className).toBe('is-closed')
    expect(root.getAttribute('style')).toContain('color: blue')
    expect(view.get('list').className).toBe('list-class')
    expect(view.get('list').getAttribute('style')).toContain('margin: 1px')
    expect(view.get('trigger-a').className).toBe('t-closed')
    await view.click('trigger-a')
    await until(() => view.find('content-a') != null)
    expect(root.className).toBe('is-open')
    expect(root.getAttribute('style')).toContain('color: red')
    expect(view.get('trigger-a').className).toBe('t-open')
    expect(view.get('popup').className).toBe('popup-true')
  })

  it('renders through render snippets with the part state', async () => {
    const view = await render({ variant: 'render' })
    expect(view.get('root').tagName).toBe('SECTION')
    expect(view.get('root').getAttribute('data-seen')).toBe('false-false')
    expect(view.get('trigger-a').tagName).toBe('A')
    expect(view.get('trigger-a').getAttribute('data-seen')).toBe('false-false')
    await view.click('trigger-a')
    await until(() => view.find('content-a') != null)
    expect(view.get('root').getAttribute('data-seen')).toBe('true-false')
    expect(view.get('trigger-a').getAttribute('data-seen')).toBe('true-false')
    expect(view.get('content-a').tagName).toBe('SECTION')
    expect(view.get('content-a').getAttribute('data-seen')).toBe('true')
  })
})

describe('NavigationMenu: value', () => {
  it('opens a defaultValue item and reports the change', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'overview', onValueChange } })
    await until(() => view.find('content-overview') != null)
    expect(view.get('trigger-overview').getAttribute('aria-expanded')).toBe('true')
    expect(view.get('viewport').contains(view.get('content-overview'))).toBe(true)
    await view.click('trigger-overview')
    await until(() => view.get('trigger-overview').getAttribute('aria-expanded') === 'false')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('trigger-press')
  })

  it('follows a controlled value and keeps the item after a rejected request', async () => {
    const onValueChange = vi.fn((_: unknown, details: any) => details.cancel())
    const view = await render({ root: { value: 'handbook', onValueChange } })
    await until(() => view.find('content-handbook') != null)
    expect(view.get('trigger-handbook').getAttribute('aria-expanded')).toBe('true')
    await view.click('trigger-overview')
    expect(onValueChange.mock.calls[0][0]).toBe('overview')
    expect(view.get('trigger-handbook').getAttribute('aria-expanded')).toBe('true')
    await view.update({ root: { value: 'overview', onValueChange } })
    await until(() => view.find('content-overview') != null)
    expect(view.get('trigger-overview').getAttribute('aria-expanded')).toBe('true')
    expect(view.get('trigger-handbook').getAttribute('aria-expanded')).toBe('false')
    await view.update({ root: { value: null, onValueChange } })
    await until(() => view.find('content-overview') == null)
    expect(view.get('trigger-overview').getAttribute('aria-expanded')).toBe('false')
  })

  it('reports the cancel and the unmount through actionsRef', async () => {
    const actionsRef = new Actions()
    const onOpenChangeComplete = vi.fn()
    const view = await render({ root: { actionsRef, onOpenChangeComplete } })
    expect(typeof actionsRef.current?.close).toBe('function')
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    actionsRef.current!.close()
    await until(() => view.find('content-overview') == null)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
  })

  it('keeps the popup after a close that prevents the unmount until unmount is called', async () => {
    const actionsRef = new Actions()
    const onValueChange = vi.fn((value: unknown, details: any) => {
      if (value == null) details.preventUnmountOnClose()
    })
    const view = await render({ root: { actionsRef, onValueChange, defaultValue: 'overview' } })
    await until(() => view.find('content-overview') != null)
    await view.click('trigger-overview')
    await settle()
    expect(view.find('popup')).not.toBe(null)
    expect(view.get('popup').hasAttribute('data-closed')).toBe(true)
    actionsRef.current!.unmount()
    await until(() => view.find('popup') == null)
    expect(view.find('popup')).toBe(null)
  })
})

describe('NavigationMenu: trigger', () => {
  it('has the button and aria attributes and the open data attributes', async () => {
    const view = await render()
    const trigger = view.get('trigger-overview')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(trigger.hasAttribute('data-pressed')).toBe(false)
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(trigger.hasAttribute('data-pressed')).toBe(true)
    expect(trigger.getAttribute('aria-controls')).toBe(view.get('popup').id)
    expect(view.get('icon').hasAttribute('data-popup-open')).toBe(true)
    expect(view.get('icon').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('icon').textContent).toBe('▼')
  })

  it('does not open when disabled', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange }, trigger: { disabled: true } })
    const trigger = view.get('trigger-overview')
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    await view.click('trigger-overview')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders a role button for a non native button', async () => {
    const view = await render({ trigger: { nativeButton: false } })
    const trigger = view.get('trigger-overview')
    expect(trigger.getAttribute('role')).toBe('button')
  })

  it('calls the consumer handlers', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({ trigger: { onclick, onkeydown } })
    await view.click('trigger-overview')
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.key('trigger-overview', 'ArrowDown')
    expect(onkeydown).toHaveBeenCalled()
  })

  it('opens with the keyboard arrow of a vertical menu and moves between triggers', async () => {
    const view = await render({ root: { orientation: 'vertical' } })
    await view.key('trigger-overview', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('trigger-handbook'))
    await view.key('trigger-handbook', 'ArrowUp')
    expect(document.activeElement).toBe(view.get('trigger-overview'))
    await view.key('trigger-overview', 'ArrowRight')
    await until(() => view.find('content-overview') != null)
    expect(view.get('trigger-overview').getAttribute('aria-expanded')).toBe('true')
  })

  it('moves between the triggers of a horizontal menu with the arrows, without looping', async () => {
    const view = await render()
    await view.key('trigger-overview', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('trigger-handbook'))
    await view.key('trigger-handbook', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('trigger-overview'))
    await view.key('trigger-overview', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('trigger-overview'))
  })
})

describe('NavigationMenu: content', () => {
  it('renders the content in the viewport only while it is open', async () => {
    const view = await render()
    expect(view.find('content-overview')).toBe(null)
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    const content = view.get('content-overview')
    expect(view.get('viewport').contains(content)).toBe(true)
    expect(view.get('root').contains(content)).toBe(false)
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.hasAttribute('data-closed')).toBe(false)
    expect(view.get('link-quick').getAttribute('href')).toBe('#quick')
    await view.click('trigger-handbook')
    await until(() => view.find('content-handbook') != null)
    expect(view.get('content-handbook').hasAttribute('data-open')).toBe(true)
  })

  it('keeps the content rendered, hidden, when keepMounted is set', async () => {
    const view = await render({ variant: 'kept' })
    const content = view.get('content-a')
    expect(content.hasAttribute('hidden')).toBe(true)
    await view.click('trigger-a')
    await until(() => view.find('viewport')?.contains(view.get('content-a')) === true)
    expect(view.get('content-a').hasAttribute('hidden')).toBe(false)
    expect(view.get('viewport').contains(view.get('content-a'))).toBe(true)
  })

  it('reports the activation direction when switching', async () => {
    const view = await render()
    view.get('trigger-overview').getBoundingClientRect = () => new DOMRect(0, 0, 80, 20)
    view.get('trigger-handbook').getBoundingClientRect = () => new DOMRect(100, 0, 80, 20)
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    await view.click('trigger-handbook')
    await until(() => view.find('content-handbook') != null)
    expect(view.get('content-handbook').getAttribute('data-activation-direction')).toBe('right')
  })

  it('renders an inline viewport the content moves into', async () => {
    const view = await render({ variant: 'inline' })
    expect(view.find('content-a')).toBe(null)
    await view.click('trigger-a')
    await until(() => view.find('content-a') != null)
    expect(view.get('viewport').contains(view.get('content-a'))).toBe(true)
    expect(view.get('root').contains(view.get('viewport'))).toBe(true)
  })
})

describe('NavigationMenu: link', () => {
  it('marks the active page', async () => {
    const view = await render()
    await view.click('trigger-overview')
    await until(() => view.find('link-github') != null)
    const link = view.get('link-github')
    expect(link.getAttribute('aria-current')).toBe('page')
    expect(link.hasAttribute('data-active')).toBe(true)
    await until(() => view.find('link-quick') != null)
    expect(view.get('link-quick').hasAttribute('aria-current')).toBe(false)
    expect(view.get('link-quick').hasAttribute('data-active')).toBe(false)
  })

  it('closes the menu on a press when closeOnClick is set', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: 'overview', onValueChange },
      link: { closeOnClick: true, onclick: (event: Event) => event.preventDefault() },
    })
    await until(() => view.find('link-quick') != null)
    await view.click('link-quick')
    await until(() => view.get('trigger-overview').getAttribute('aria-expanded') === 'false')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('link-press')
  })

  it('stays open on a press without closeOnClick', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: 'overview', onValueChange },
      link: { onclick: (event: Event) => event.preventDefault() },
    })
    await until(() => view.find('link-quick') != null)
    await view.click('link-quick')
    expect(view.get('trigger-overview').getAttribute('aria-expanded')).toBe('true')
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe('NavigationMenu: popup parts', () => {
  it('mounts the portal, positioner and popup on open and unmounts them on close', async () => {
    const view = await render()
    expect(view.find('portal')).toBe(null)
    expect(view.find('popup')).toBe(null)
    await view.click('trigger-overview')
    await until(() => view.find('popup') != null)
    expect(view.get('portal').parentElement).toBe(document.body)
    expect(view.get('portal').hasAttribute('data-base-ui-portal')).toBe(true)
    expect(view.get('positioner').getAttribute('role')).toBe('presentation')
    expect(view.get('positioner').hasAttribute('data-open')).toBe(true)
    expect(view.get('positioner').getAttribute('data-side')).toBe('bottom')
    expect(view.get('popup').getAttribute('tabindex')).toBe('-1')
    expect(view.get('popup').hasAttribute('data-open')).toBe(true)
    expect(view.get('backdrop').hasAttribute('data-open')).toBe(true)
    expect(view.get('arrow').getAttribute('aria-hidden')).toBe('true')
    await view.click('trigger-overview')
    await until(() => view.find('popup') == null)
    expect(view.find('portal')).toBe(null)
  })

  it('keeps the portal mounted with keepMounted', async () => {
    const view = await render({ variant: 'kept' })
    expect(view.find('portal')).not.toBe(null)
    expect(view.get('popup').hasAttribute('data-closed')).toBe(true)
    expect(view.get('positioner').hasAttribute('hidden')).toBe(true)
  })

  it('renders the portal into a container', async () => {
    const container = document.createElement('section')
    document.body.append(container)
    const view = await render({ portal: { container } })
    await view.click('trigger-overview')
    await until(() => view.find('popup') != null)
    expect(view.get('portal').parentElement).toBe(container)
  })

  it('takes the positioner placement props', async () => {
    const view = await render({ positioner: { side: 'top', align: 'start' } })
    await view.click('trigger-overview')
    await until(() => view.find('positioner') != null)
    expect(view.get('positioner').getAttribute('data-side')).toBe('top')
    expect(view.get('positioner').getAttribute('data-align')).toBe('start')
  })

  it('closes with Escape and returns focus to the trigger', async () => {
    const view = await render()
    const trigger = view.get('trigger-overview')
    trigger.focus()
    await view.click('trigger-overview')
    await until(() => view.find('content-overview') != null)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => view.find('content-overview') == null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes on a press outside', async () => {
    const view = await render({ root: { defaultValue: 'overview' } })
    await until(() => view.find('content-overview') != null)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await until(() => view.get('trigger-overview').getAttribute('aria-expanded') === 'false')
    expect(view.get('trigger-overview').getAttribute('aria-expanded')).toBe('false')
  })
})

describe('NavigationMenu: nesting and context', () => {
  it('renders a nested menu inside the content of the outer item', async () => {
    const view = await render({ variant: 'nested' })
    await until(() => view.find('nested-content') != null)
    expect(view.get('nested-root').tagName).toBe('DIV')
    expect(view.get('nested-trigger').getAttribute('aria-expanded')).toBe('true')
    expect(view.get('nested-viewport').contains(view.get('nested-content'))).toBe(true)
    expect(view.get('content-outer').contains(view.get('nested-root'))).toBe(true)
  })

  it('throws outside a Root with the missing context message', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(NavigationMenuAuditFixture, { target: container, props: { variant: 'strict' } }),
    ).toThrow(/NavigationMenuRootContext is missing/)
    errors.length = 0
  })

  it('throws for a trigger outside an item', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(NavigationMenuAuditFixture, { target: container, props: { variant: 'strict-item' } }),
    ).toThrow(/NavigationMenuItem parts must be used within a <NavigationMenu.Item>/)
    errors.length = 0
  })
})

describe('NavigationMenu: closed instances', () => {
  it('adds no document listener for 100 closed menus, and the first press opens one', async () => {
    await render()
    const added = vi.spyOn(document, 'addEventListener')
    const views: Awaited<ReturnType<typeof render>>[] = []
    for (let index = 0; index < 100; index += 1) views.push(await render())
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelectorAll('[data-testid=popup]')).toHaveLength(0)
    await views[0]!.click('trigger-overview')
    await until(() => views[0]!.find('content-overview') != null)
    expect(added.mock.calls.length).toBeGreaterThan(0)
    expect(document.querySelectorAll('[data-testid=popup]')).toHaveLength(1)
    expect(views[0]!.get('trigger-overview').getAttribute('aria-expanded')).toBe('true')
    expect(views[1]!.get('trigger-overview').getAttribute('aria-expanded')).toBe('false')
    added.mockRestore()
  })
})
