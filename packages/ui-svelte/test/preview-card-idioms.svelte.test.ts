import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PreviewCardAuditFixture from './fixtures/PreviewCardAuditFixture.svelte'
import PreviewCardDetachedFixture from './fixtures/PreviewCardDetachedFixture.svelte'
import PreviewCardManyFixture from './fixtures/PreviewCardManyFixture.svelte'

const apps: Record<string, any>[] = []
const containers: HTMLElement[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  for (const container of containers.splice(0)) container.remove()
  document.body.innerHTML = ''
})

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

const mouse = (element: Element, type: string) =>
  element.dispatchEvent(
    new MouseEvent(type, { bubbles: true, composed: true, clientX: 5, clientY: 5 }),
  )
const pointer = (element: Element, type: string) =>
  element.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      pointerType: 'mouse',
      clientX: 5,
      clientY: 5,
    }),
  )
const hover = (element: Element) => {
  pointer(element, 'pointerenter')
  mouse(element, 'mouseenter')
  pointer(element, 'pointermove')
  mouse(element, 'mousemove')
}
const unhover = (element: Element) => {
  pointer(element, 'pointerleave')
  mouse(element, 'mouseleave')
  // The pointer leaves for a point far from the trigger and the popup, where a browser's layout puts them.
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 1, clientY: 1 }))
}

function mountFixture(component: any, props: Record<string, any> = {}) {
  const container = document.createElement('div')
  // Room on every side, so a popup keeps the side it asks for in a browser.
  container.style.cssText = 'position: fixed; top: 300px; left: 300px'
  document.body.append(container)
  containers.push(container)
  const current = $state({ ...props })
  apps.push(mount(component, { target: container, props: current }))
  flushSync()
  return {
    container,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

async function render(props: Record<string, any> = {}) {
  const refs: Record<string, HTMLElement | null> = {}
  const view = mountFixture(PreviewCardAuditFixture, {
    ...props,
    onRefs: (next: Record<string, HTMLElement | null>) => Object.assign(refs, next),
  })
  await settle()
  return { ...view, refs }
}

const fast = { delay: 0, closeDelay: 0 }

describe('PreviewCard: opening and callbacks', () => {
  it('opens on hover, reports the reason and the trigger, and closes on leave', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { onOpenChange }, trigger: fast })
    expect(byId('popup')).toBe(null)
    hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    const [open, details] = onOpenChange.mock.calls[0]
    expect(open).toBe(true)
    expect(details.reason).toBe('trigger-hover')
    expect(details.trigger).toBe(byId('trigger'))
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    unhover(byId('trigger')!)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
  })

  it('opens on keyboard focus', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { onOpenChange }, trigger: fast })
    byId('trigger')!.focus()
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-focus')
  })

  it('stays closed when onOpenChange cancels', async () => {
    const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
    await render({ root: { onOpenChange }, trigger: fast })
    hover(byId('trigger')!)
    await settle()
    await settle()
    expect(onOpenChange).toHaveBeenCalled()
    expect(byId('popup')).toBe(null)
  })

  it('renders defaultOpen open and closes it on Escape', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { defaultOpen: true, onOpenChange } })
    expect(byId('popup')).not.toBe(null)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
  })

  it('follows a controlled open', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { open: false, onOpenChange }, trigger: fast })
    hover(byId('trigger')!)
    await settle()
    await settle()
    expect(byId('popup')).toBe(null)
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
    await view.update({ root: { open: true, onOpenChange } })
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    await view.update({ root: { open: false, onOpenChange } })
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('reports onOpenChangeComplete after the open and the close', async () => {
    const onOpenChangeComplete = vi.fn()
    const view = await render({ root: { open: true, onOpenChangeComplete } })
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    await view.update({ root: { open: false, onOpenChangeComplete } })
    await until(() => onOpenChangeComplete.mock.calls.length > 1)
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('closes on an outside press', async () => {
    await render({ root: { defaultOpen: true } })
    byId('outside')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    byId('outside')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    byId('outside')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('gives actionsRef close and unmount while the root is mounted', async () => {
    const actionsRef = new (class {
      current: any = null
    })()
    await render({ root: { defaultOpen: true, actionsRef } })
    expect(typeof actionsRef.current.close).toBe('function')
    expect(typeof actionsRef.current.unmount).toBe('function')
    actionsRef.current.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('renders the trigger as an anchor and keeps its href', async () => {
    await render({ trigger: { href: '/somewhere' } })
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('A')
    expect(trigger.getAttribute('href')).toBe('/somewhere')
  })
})

describe('PreviewCard: handle and detached triggers', () => {
  it('opens from a detached trigger with its payload and switches triggers', async () => {
    mountFixture(PreviewCardDetachedFixture)
    await settle()
    hover(byId('trigger-a')!)
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toContain('Alpha')
    expect(byId('trigger-a')!.hasAttribute('data-popup-open')).toBe(true)
    unhover(byId('trigger-a')!)
    hover(byId('trigger-b')!)
    await until(() => byId('popup')?.textContent?.includes('Beta') === true)
    expect(byId('popup')!.textContent).toContain('Beta')
  })

  it('opens and closes through the handle', async () => {
    const onOpenChange = vi.fn()
    mountFixture(PreviewCardDetachedFixture, { onOpenChange })
    await settle()
    byId('open-b')!.click()
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toContain('Beta')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })
})

describe('PreviewCard: parts and refs', () => {
  it('renders the portal under the body with its backdrop, positioner and popup', async () => {
    await render({ root: { defaultOpen: true } })
    const portal = byId('portal')!
    expect(portal.parentElement).toBe(document.body)
    expect(portal.hasAttribute('data-base-ui-portal')).toBe(true)
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    expect(byId('positioner')!.getAttribute('role')).toBe('presentation')
    expect(byId('popup')!.hasAttribute('data-side')).toBe(true)
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders into a given container', async () => {
    const target = document.createElement('div')
    document.body.append(target)
    await render({ root: { defaultOpen: true }, portal: { container: target } })
    expect(byId('portal')!.parentElement).toBe(target)
  })

  it('keeps the closed card mounted with keepMounted', async () => {
    await render({ portal: { keepMounted: true } })
    expect(byId('portal')).not.toBe(null)
    expect(byId('positioner')!.hasAttribute('hidden')).toBe(true)
  })

  it('applies side props to the positioner', async () => {
    await render({ root: { defaultOpen: true }, positioner: { side: 'top', sideOffset: 12 } })
    expect(byId('positioner')!.getAttribute('data-side')).toBe('top')
  })

  it('binds a ref on every part', async () => {
    const view = await render({ root: { defaultOpen: true }, viewport: {} })
    await settle()
    for (const name of [
      'trigger',
      'portal',
      'positioner',
      'popup',
      'arrow',
      'backdrop',
      'viewport',
    ]) {
      expect(view.refs[name], name).toBe(byId(name))
    }
  })
})

describe('PreviewCard: render, class and style', () => {
  it('renders the trigger through a render snippet and keeps its state', async () => {
    await render({ renderTrigger: true, root: { defaultOpen: true } })
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.hasAttribute('data-custom')).toBe(true)
    expect(trigger.getAttribute('data-open-state')).toBe('open')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it.each([
    { name: 'a string', class: 'one two' },
    { name: 'an array', class: ['one', { two: true, three: false }] },
    { name: 'a function', class: () => 'one two' },
  ])('accepts $name as the popup class', async ({ class: value }) => {
    await render({ root: { defaultOpen: true }, popup: { class: value } })
    expect(byId('popup')!.classList.contains('one')).toBe(true)
    expect(byId('popup')!.classList.contains('two')).toBe(true)
  })

  it.each([
    { name: 'a string', style: 'color: red' },
    { name: 'an object', style: { color: 'red' } },
    { name: 'a function', style: () => ({ color: 'red' }) },
  ])('accepts $name as the popup style', async ({ style }) => {
    await render({ root: { defaultOpen: true }, popup: { style } })
    expect(byId('popup')!.style.color).toBe('red')
  })

  it('passes the state to a class function of the trigger', async () => {
    await render({
      root: { defaultOpen: true },
      trigger: { class: (state: any) => (state.open ? 'is-open' : 'is-closed') },
    })
    expect(byId('trigger')!.classList.contains('is-open')).toBe(true)
  })

  it('keeps an author attribute and handler on the trigger', async () => {
    const onclick = vi.fn()
    await render({ trigger: { 'aria-label': 'Label', onclick, 'data-x': '1' } })
    const trigger = byId('trigger')!
    expect(trigger.getAttribute('aria-label')).toBe('Label')
    expect(trigger.getAttribute('data-x')).toBe('1')
    trigger.click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })
})

describe('PreviewCard: asleep', () => {
  it('adds no document listener for 100 closed cards, and the first hover opens one', async () => {
    mountFixture(PreviewCardManyFixture, { count: 1 })
    await settle()
    const added = vi.spyOn(document, 'addEventListener')
    mountFixture(PreviewCardManyFixture, { count: 100 })
    await settle()
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelector('[data-testid^="popup-"]')).toBe(null)
    hover(byId('trigger-7')!)
    await until(() => byId('popup-7') != null)
    expect(byId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[data-testid^="popup-"]')).toHaveLength(1)
    added.mockRestore()
  })
})
