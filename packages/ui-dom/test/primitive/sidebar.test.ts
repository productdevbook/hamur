// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadSidebar() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/sidebar')
  return { ...k, kernel, ...module }
}

const key = (target: Element, init: KeyboardEventInit) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))

/** A `matchMedia` whose query matches while `matches` is set. */
function mockMedia(initial: boolean) {
  const listeners = new Set<() => void>()
  const list = {
    matches: initial,
    media: '',
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  vi.stubGlobal('matchMedia', () => list)
  return (matches: boolean) => {
    list.matches = matches
    for (const fn of listeners) fn()
  }
}

describe('sidebarPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadSidebar>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSidebar()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    document.cookie = 'sb=; max-age=0; path=/'
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.sidebarPrimitive, { host: s.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const shell = (options: Record<string, unknown> = {}) => {
    const instance = create({ drawerQuery: null, ...options })
    const root = render(instance, 'root', { tag: 'div' }).element
    const trigger = render(instance, 'trigger', { tag: 'button', props: { id: 'trigger' } }).element
    const panel = render(instance, 'panel', { tag: 'div', props: { id: 'panel' } }).element
    const handle = render(instance, 'resizeHandle', { tag: 'div' }).element
    return { instance, root, trigger, panel, handle }
  }

  it('expands and collapses to the rail from the trigger', () => {
    const { instance, root, trigger, panel } = shell()
    expect(root.getAttribute('data-open')).toBe('')
    expect(root.getAttribute('style')).toBe('--sidebar-width: 256px;')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe('panel')
    expect(trigger.getAttribute('aria-label')).toBe('Sidebar')
    expect(panel.hasAttribute('role')).toBe(false)
    trigger.click()
    expect(instance.state.open).toBe(false)
    expect(root.getAttribute('data-collapsed')).toBe('rail')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(panel.hasAttribute('inert')).toBe(false)
  })

  it('makes a hidden panel inert, and moves focus out of it to the trigger first', () => {
    const { trigger, panel } = shell({ collapsedTo: 'hidden' })
    const inside = document.createElement('button')
    panel.append(inside)
    inside.focus()
    expect(document.activeElement).toBe(inside)
    trigger.click()
    expect(panel.getAttribute('inert')).toBe('')
    expect(panel.getAttribute('data-collapsed')).toBe('hidden')
    expect(document.activeElement).toBe(trigger)
  })

  it('reports and moves the width from the resize handle`s keys', () => {
    const onWidthChange = vi.fn()
    const onWidthCommitted = vi.fn()
    const { instance, handle, root } = shell({ onWidthChange, onWidthCommitted })
    expect(handle.getAttribute('role')).toBe('separator')
    expect(handle.getAttribute('aria-orientation')).toBe('vertical')
    expect(handle.getAttribute('aria-valuenow')).toBe('256')
    expect(handle.getAttribute('aria-valuemin')).toBe('192')
    expect(handle.getAttribute('aria-valuetext')).toBe('256 pixels')
    expect(handle.getAttribute('aria-controls')).toBe('panel')
    expect(handle.getAttribute('tabindex')).toBe('0')
    key(handle, { key: 'ArrowRight' })
    expect(instance.state.width).toBe(264)
    expect(onWidthChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onWidthCommitted).toHaveBeenCalledWith(264, expect.anything())
    key(handle, { key: 'ArrowLeft', shiftKey: true })
    expect(instance.state.width).toBe(200)
    key(handle, { key: 'Home' })
    expect(instance.state.width).toBe(192)
    expect(root.getAttribute('style')).toBe('--sidebar-width: 192px;')
    key(handle, { key: 'Enter' })
    expect(instance.state.open).toBe(false)
    expect(handle.getAttribute('aria-valuetext')).toBe('Collapsed')
    key(handle, { key: 'Enter' })
    expect(instance.state.open).toBe(true)
  })

  it('moves the end side`s edge the other way', () => {
    const { instance, handle } = shell({ side: 'end' })
    key(handle, { key: 'ArrowLeft' })
    expect(instance.state.width).toBe(264)
  })

  it('stores the state in a cookie when a change is committed', () => {
    const { trigger, handle } = shell({ storageKey: 'sb' })
    key(handle, { key: 'ArrowRight' })
    expect(decodeURIComponent(document.cookie)).toContain(
      'sb={"open":true,"collapsedTo":"rail","width":264}',
    )
    trigger.click()
    expect(decodeURIComponent(document.cookie)).toContain('"open":false')
  })

  it('applies the stored state in the client stage', () => {
    document.cookie = `sb=${encodeURIComponent('{"open":false,"width":300}')}; path=/`
    const { instance, root } = shell({ storageKey: 'sb' })
    expect(instance.state.open).toBe(true)
    instance.hydrated()
    expect(instance.state.open).toBe(false)
    expect(root.getAttribute('style')).toBe('--sidebar-width: 300px;')
  })

  it('applies a stored `collapsedTo` in the client stage and keeps it in what it stores', () => {
    document.cookie = `sb=${encodeURIComponent('{"open":false,"collapsedTo":"hidden"}')}; path=/`
    const { instance, root, panel, trigger } = shell({ storageKey: 'sb' })
    expect(root.hasAttribute('data-collapsed')).toBe(false)
    instance.hydrated()
    expect(root.getAttribute('data-collapsed')).toBe('hidden')
    expect(panel.getAttribute('inert')).toBe('')
    trigger.click()
    trigger.click()
    expect(decodeURIComponent(document.cookie)).toContain(
      'sb={"open":false,"collapsedTo":"hidden","width":256}',
    )
  })

  it('ignores a malformed stored `collapsedTo` and keeps the other values', () => {
    document.cookie = `sb=${encodeURIComponent('{"open":false,"collapsedTo":"none"}')}; path=/`
    const { instance, root, panel } = shell({ storageKey: 'sb', collapsedTo: 'hidden' })
    instance.hydrated()
    expect(instance.state.open).toBe(false)
    expect(root.getAttribute('data-collapsed')).toBe('hidden')
    expect(panel.getAttribute('inert')).toBe('')
  })

  it('stores a `collapsedTo` the app changes, over the stored one', () => {
    document.cookie = `sb=${encodeURIComponent('{"open":false,"collapsedTo":"hidden"}')}; path=/`
    const { instance, root } = shell({ storageKey: 'sb' })
    instance.hydrated()
    expect(root.getAttribute('data-collapsed')).toBe('hidden')
    instance.update({ drawerQuery: null, storageKey: 'sb', collapsedTo: 'hidden' })
    instance.update({ drawerQuery: null, storageKey: 'sb', collapsedTo: 'rail' })
    expect(root.getAttribute('data-collapsed')).toBe('rail')
    expect(decodeURIComponent(document.cookie)).toContain(
      'sb={"open":false,"collapsedTo":"rail","width":256}',
    )
  })

  it('drops the stored `collapsedTo` when the app changes the prop while the Root is detached', () => {
    document.cookie = `sb=${encodeURIComponent('{"open":false,"collapsedTo":"rail"}')}; path=/`
    const instance = create({ drawerQuery: null, storageKey: 'sb', collapsedTo: 'hidden' })
    const root = mount(instance, 'root', { tag: 'div' })
    render(instance, 'panel', { tag: 'div' })
    instance.hydrated()
    expect(root.element.getAttribute('data-collapsed')).toBe('rail')
    root.unmount()
    instance.update({ drawerQuery: null, storageKey: 'sb', collapsedTo: 'rail' })
    render(instance, 'root', { tag: 'div' })
    expect(instance.state.storedCollapsedTo).toBe(null)
  })

  it.each([
    { name: 'open', options: { open: true } },
    { name: 'width', options: { width: 300 } },
  ])('neither stores nor reads the state while $name is controlled', ({ options }) => {
    document.cookie = `sb=${encodeURIComponent('{"open":false,"width":320}')}; path=/`
    const { instance, root, trigger, handle } = shell({ storageKey: 'sb', ...options })
    instance.hydrated()
    expect(root.hasAttribute('data-open')).toBe(true)
    expect(root.getAttribute('style')).not.toBe('--sidebar-width: 320px;')
    document.cookie = 'sb=; max-age=0; path=/'
    key(handle, { key: 'ArrowRight' })
    trigger.click()
    expect(document.cookie).not.toContain('sb=')
  })

  it('toggles on Mod+B and names the shortcut on the trigger', () => {
    const { instance, trigger } = shell()
    expect(trigger.getAttribute('aria-keyshortcuts')).toBe('Control+B')
    key(document.body, { key: 'b', code: 'KeyB', ctrlKey: true })
    expect(instance.state.open).toBe(false)
  })

  it('is a modal dialog under the drawer query, and leaves it as an inline panel', () => {
    const setMatches = mockMedia(true)
    const onDrawerOpenChange = vi.fn()
    const instance = create({ onDrawerOpenChange })
    const root = render(instance, 'root', { tag: 'div' }).element
    const trigger = render(instance, 'trigger', { tag: 'button', props: { id: 'trigger' } }).element
    const panel = render(instance, 'panel', { tag: 'div', props: { id: 'panel' } }).element
    render(instance, 'close', { tag: 'button', container: () => panel })
    expect(root.getAttribute('data-drawer')).toBe('')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(panel.hasAttribute('hidden')).toBe(true)
    trigger.click()
    expect(onDrawerOpenChange.mock.calls[0][0]).toBe(true)
    expect(onDrawerOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-modal')).toBe('true')
    expect(panel.getAttribute('aria-label')).toBe('Sidebar')
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    setMatches(false)
    expect(onDrawerOpenChange.mock.calls[1][1].reason).toBe('window-resize')
    expect(root.hasAttribute('data-drawer')).toBe(false)
    expect(panel.hasAttribute('role')).toBe(false)
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(panel.hasAttribute('popover')).toBe(false)
  })

  it('closes the drawer on a link press with `closeOnNavigate`', () => {
    mockMedia(true)
    const instance = create()
    render(instance, 'root', { tag: 'div' })
    const trigger = render(instance, 'trigger', { tag: 'button' }).element
    const panel = render(instance, 'panel', { tag: 'div' }).element
    render(instance, 'close', { tag: 'button', container: () => panel })
    const item = s.kernel.createInstance(s.sidebarMenuItemPrimitive, {
      host: s.testHost.host(),
      options: { sidebar: instance },
    })
    render(item, 'root', { tag: 'li', container: () => panel })
    const link = render(item, 'button', { tag: 'a', container: () => panel }).element
    link.setAttribute('href', '#home')
    trigger.click()
    expect(instance.state.drawerOpenState).toBe(true)
    link.click()
    expect(instance.state.drawerOpenState).toBe(false)
  })
})

describe('sidebar sections', () => {
  let s: Awaited<ReturnType<typeof loadSidebar>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSidebar()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
  })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const sidebar = (options: Record<string, unknown> = {}) => {
    const instance = s.kernel.createInstance(s.sidebarPrimitive, {
      host: s.testHost.host(),
      options: { drawerQuery: null, ...options },
    })
    render(instance, 'root', { tag: 'div' })
    return instance
  }

  it('names a group by its label and hides its trigger in the rail', () => {
    const root = sidebar({ defaultOpen: false })
    const group = s.kernel.createInstance(s.sidebarGroupPrimitive, {
      host: s.testHost.host(),
      options: { sidebar: root },
    })
    const element = render(group, 'root', { tag: 'div' }).element
    render(group, 'label', { tag: 'div', props: { id: 'label' } })
    const trigger = render(group, 'trigger', { tag: 'button' }).element
    expect(element.getAttribute('role')).toBe('group')
    expect(element.getAttribute('aria-labelledby')).toBe('label')
    expect(trigger.hasAttribute('hidden')).toBe(true)
  })

  it('marks the active item`s button as the current page, named by its label', () => {
    const root = sidebar()
    const item = s.kernel.createInstance(s.sidebarMenuItemPrimitive, {
      host: s.testHost.host(),
      options: { sidebar: root },
    })
    const li = render(item, 'root', { tag: 'li' }).element
    const button = render(item, 'button', { tag: 'a', props: { active: true } }).element
    render(item, 'label', { tag: 'span', props: { id: 'label' } })
    render(item, 'badge', { tag: 'span', props: { id: 'badge' } })
    expect(button.getAttribute('aria-current')).toBe('page')
    expect(button.getAttribute('aria-labelledby')).toBe('label')
    expect(button.getAttribute('aria-describedby')).toBe('badge')
    expect(li.getAttribute('data-active')).toBe('')
  })

  it('shows a submenu inline when expanded and as a flyout in the rail', () => {
    const root = sidebar()
    const item = s.kernel.createInstance(s.sidebarMenuItemPrimitive, {
      host: s.testHost.host(),
      options: { sidebar: root },
    })
    const li = render(item, 'root', { tag: 'li' }).element
    const trigger = render(item, 'submenuTrigger', {
      tag: 'button',
      container: () => li,
    }).element
    const submenu = render(item, 'submenu', { tag: 'div', container: () => li })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    trigger.click()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(item.state.open).toBe(true)
    expect(submenu.element.hasAttribute('data-flyout')).toBe(false)
    ;(root.api as { setOpen(open: boolean, details: unknown): void }).setOpen(false, {
      reason: 'imperative-action',
    })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    trigger.click()
    expect(submenu.element.getAttribute('data-flyout')).toBe('')
    key(trigger, { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(item.state.open).toBe(true)
  })
})
