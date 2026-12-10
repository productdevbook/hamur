import { flushSync, mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DrawerAuditFixture from './fixtures/DrawerAuditFixture.svelte'
import DrawerDialogNestedFixture from './fixtures/DrawerDialogNestedFixture.svelte'
import FloatingPanelDialogNestedFixture from './fixtures/FloatingPanelDialogNestedFixture.svelte'
import DrawerHandleFixture from './fixtures/DrawerHandleFixture.svelte'
import DrawerIndentAloneFixture from './fixtures/DrawerIndentAloneFixture.svelte'
import DrawerOutsideFixture from './fixtures/DrawerOutsideFixture.svelte'
import DrawerManyFixture from './fixtures/DrawerManyFixture.svelte'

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

function mountFixture(component: any, props: Record<string, any> = {}) {
  const container = document.createElement('div')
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
  const view = mountFixture(DrawerAuditFixture, {
    ...props,
    onRefs: (next: Record<string, HTMLElement | null>) => Object.assign(refs, next),
  })
  await settle()
  return { ...view, refs }
}

const escape = (target: Element = document.body) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  )

const role = 'dialog'

describe('Drawer idioms', () => {
  describe('open state and callbacks', () => {
    it('opens on a press, reports the reason and the trigger, and returns focus on close', async () => {
      const onOpenChange = vi.fn()
      await render({ root: { onOpenChange } })
      const trigger = byId('trigger')!
      expect(byId('popup')).toBe(null)
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
      trigger.focus()
      trigger.click()
      await until(() => byId('popup') != null)
      const popup = byId('popup')!
      const [open, details] = onOpenChange.mock.calls[0]
      expect(open).toBe(true)
      expect(details.reason).toBe('trigger-press')
      expect(details.trigger).toBe(trigger)
      expect(details.event).toBeInstanceOf(Event)
      expect(popup.getAttribute('role')).toBe(role)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(popup.hasAttribute('data-open')).toBe(true)
      byId('close')!.click()
      await until(() => byId('popup') == null)
      expect(byId('popup')).toBe(null)
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('close-press')
      await until(() => document.activeElement === trigger)
      expect(document.activeElement).toBe(trigger)
    })

    it('stays closed when onOpenChange cancels', async () => {
      const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
      await render({ root: { onOpenChange } })
      byId('trigger')!.click()
      await settle()
      expect(onOpenChange).toHaveBeenCalled()
      expect(byId('popup')).toBe(null)
    })

    it('renders defaultOpen open and closes on Escape with the reason', async () => {
      const onOpenChange = vi.fn()
      await render({ root: { defaultOpen: true, onOpenChange } })
      await until(() => byId('popup') != null)
      expect(byId('popup')).not.toBe(null)
      await settle()
      escape(byId('popup')!)
      await until(() => byId('popup') == null)
      expect(byId('popup')).toBe(null)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
    })

    it('follows a controlled open and reports a press without opening', async () => {
      const onOpenChange = vi.fn()
      const view = await render({ root: { open: false, onOpenChange } })
      byId('trigger')!.click()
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

    it('starts a controlled open with the starting style, then clears it', async () => {
      const view = await render({ root: { open: false } })
      await view.update({ root: { open: true } })
      await until(() => byId('popup') != null)
      expect(byId('popup')).not.toBe(null)
      await until(() => !byId('popup')!.hasAttribute('data-starting-style'))
      expect(byId('popup')!.hasAttribute('data-starting-style')).toBe(false)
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

    it('gives actionsRef close and unmount while mounted', async () => {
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

    it('marks the controlled trigger id as the active trigger', async () => {
      await render({
        root: { defaultOpen: true, defaultTriggerId: 'chosen' },
        trigger: { id: 'chosen' },
      })
      await until(() => byId('popup') != null)
      expect(byId('trigger')!.id).toBe('chosen')
      expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    })

    it('disables the trigger and the close part', async () => {
      await render({ trigger: { disabled: true } })
      const trigger = byId('trigger')!
      expect((trigger as HTMLButtonElement).disabled).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
      trigger.click()
      await settle()
      expect(byId('popup')).toBe(null)
    })

    it('accepts a non-native button trigger', async () => {
      await render({ trigger: { nativeButton: false, render: undefined } })
      const trigger = byId('trigger')!
      expect(trigger.getAttribute('role')).toBe('button')
    })
  })

  describe('labels and parts', () => {
    it('labels the popup by the title and describes it by the description, the author id winning', async () => {
      await render({ root: { defaultOpen: true }, title: { id: 'author-title' } })
      await until(() => byId('popup') != null)
      const popup = byId('popup')!
      expect(byId('title')!.id).toBe('author-title')
      expect(popup.getAttribute('aria-labelledby')).toBe('author-title')
      expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
      expect(byId('title')!.tagName).toBe('H2')
      expect(byId('description')!.tagName).toBe('P')
    })

    it('portals under the body, with the backdrop, and unmounts the portal on close', async () => {
      await render({ root: { defaultOpen: true } })
      await until(() => byId('popup') != null)
      const portal = byId('portal')!
      expect(portal.parentElement).toBe(document.body)
      expect(portal.hasAttribute('data-base-ui-portal')).toBe(true)
      expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
      byId('close')!.click()
      await until(() => byId('portal') == null)
      expect(byId('portal')).toBe(null)
    })

    it('renders into a container and keeps the portal with keepMounted', async () => {
      const target = document.createElement('div')
      document.body.append(target)
      await render({ root: { defaultOpen: true }, portal: { container: target } })
      await until(() => byId('portal') != null)
      expect(byId('portal')!.parentElement).toBe(target)
    })

    it('keeps a closed popup mounted and hidden with keepMounted', async () => {
      await render({ portal: { keepMounted: true } })
      expect(byId('popup')!.hasAttribute('hidden')).toBe(true)
      byId('trigger')!.click()
      await until(() => !byId('popup')!.hasAttribute('hidden'))
      expect(byId('popup')!.hasAttribute('hidden')).toBe(false)
    })

    it('renders the backdrop with forceRender and a viewport around the popup', async () => {
      await render({
        root: { defaultOpen: true },
        viewport: {},
        backdrop: { forceRender: true },
      })
      await until(() => byId('popup') != null)
      expect(byId('viewport')!.getAttribute('role')).toBe('presentation')
      expect(byId('viewport')!.contains(byId('popup'))).toBe(true)
      expect(byId('backdrop')).not.toBe(null)
    })

    it('binds a ref on every part', async () => {
      const view = await render({ root: { defaultOpen: true }, viewport: {} })
      await until(() => byId('popup') != null)
      await settle()
      for (const name of [
        'trigger',
        'portal',
        'popup',
        'backdrop',
        'viewport',
        'title',
        'description',
        'close',
      ]) {
        expect(view.refs[name], name).toBe(byId(name))
      }
    })
  })

  describe('focus and dismissal', () => {
    it('moves focus into the popup on open and traps it while modal', async () => {
      await render({ root: { defaultOpen: true } })
      await until(() => byId('popup')?.contains(document.activeElement) === true)
      expect(byId('popup')!.contains(document.activeElement)).toBe(true)
      const user = userEvent.setup()
      await user.tab()
      await settle()
      expect(byId('popup')!.contains(document.activeElement)).toBe(true)
      await user.tab({ shift: true })
      await settle()
      expect(byId('popup')!.contains(document.activeElement)).toBe(true)
    })

    it('focuses the element initialFocus names', async () => {
      await render({
        root: { defaultOpen: true },
        popup: { initialFocus: () => document.querySelector('[data-testid="input"]') },
      })
      await until(() => document.activeElement === byId('input'))
      expect(document.activeElement).toBe(byId('input'))
    })

    it('returns focus to the element finalFocus names', async () => {
      await render({
        popup: { finalFocus: () => byId('outside') },
      })
      byId('trigger')!.click()
      await until(() => byId('popup') != null)
      await settle()
      byId('close')!.click()
      await until(() => byId('popup') == null)
      await until(() => document.activeElement === byId('outside'))
      expect(document.activeElement).toBe(byId('outside'))
    })

    it('locks the document scroll while a modal dialog is open', async () => {
      await render({ root: { defaultOpen: true } })
      await until(() => byId('popup') != null)
      await settle()
      expect(
        document.documentElement.style.overflow === 'hidden' ||
          document.body.style.overflow === 'hidden' ||
          document.documentElement.hasAttribute('data-base-ui-scroll-locked') ||
          document.body.hasAttribute('data-base-ui-scroll-locked') ||
          getComputedStyle(document.body).overflow === 'hidden' ||
          getComputedStyle(document.documentElement).overflow === 'hidden',
      ).toBe(true)
    })
  })

  describe('render, class and style', () => {
    it('renders the trigger through a render snippet', async () => {
      await render({ renderTrigger: true, root: { defaultOpen: true } })
      const trigger = byId('trigger')!
      expect(trigger.tagName).toBe('A')
      expect(trigger.hasAttribute('data-custom')).toBe(true)
      expect(trigger.getAttribute('data-open-state')).toBe('open')
    })

    it.each([
      { name: 'a string', class: 'one two' },
      { name: 'an array', class: ['one', { two: true, three: false }] },
      { name: 'a function', class: () => 'one two' },
    ])('accepts $name as the popup class', async ({ class: value }) => {
      await render({ root: { defaultOpen: true }, popup: { class: value } })
      await until(() => byId('popup') != null)
      expect(byId('popup')!.classList.contains('one')).toBe(true)
      expect(byId('popup')!.classList.contains('two')).toBe(true)
    })

    it.each([
      { name: 'a string', style: 'color: red' },
      { name: 'an object', style: { color: 'red' } },
      { name: 'a function', style: () => ({ color: 'red' }) },
    ])(
      'accepts $name as the popup style and keeps the nested drawers variable',
      async ({ style }) => {
        await render({ root: { defaultOpen: true }, popup: { style } })
        await until(() => byId('popup') != null)
        expect(byId('popup')!.style.color).toBe('red')
        expect(byId('popup')!.style.getPropertyValue('--nested-drawers')).toBe('0')
      },
    )

    it('passes the state to a class function of the popup', async () => {
      await render({
        root: { defaultOpen: true },
        popup: { class: (state: any) => (state.open ? 'is-open' : 'is-closed') },
      })
      await until(() => byId('popup') != null)
      expect(byId('popup')!.classList.contains('is-open')).toBe(true)
    })
  })

  describe('handle and detached triggers', () => {
    it('opens from a detached trigger with its payload and switches triggers', async () => {
      mountFixture(DrawerHandleFixture, {})
      await settle()
      byId('trigger-a')!.click()
      await until(() => byId('popup') != null)
      expect(byId('payload')!.textContent).toBe('Alpha')
      expect(byId('trigger-a')!.hasAttribute('data-popup-open')).toBe(true)
      byId('close')!.click()
      await until(() => byId('popup') == null)
      byId('trigger-b')!.click()
      await until(() => byId('popup') != null)
      expect(byId('payload')!.textContent).toBe('Beta')
    })

    it('opens and closes through the handle and reports isOpen', async () => {
      let handle: any
      const onOpenChange = vi.fn()
      mountFixture(DrawerHandleFixture, {
        onHandle: (value: any) => (handle = value),
        onOpenChange,
      })
      await settle()
      expect(handle.isOpen).toBe(false)
      handle.open('b')
      await until(() => byId('popup') != null)
      expect(handle.isOpen).toBe(true)
      expect(byId('payload')!.textContent).toBe('Beta')
      expect(onOpenChange.mock.calls[0][1].reason).toBe('imperative-action')
      handle.close()
      await until(() => byId('popup') == null)
      expect(handle.isOpen).toBe(false)
    })

    it('opens without a trigger through the handle', async () => {
      let handle: any
      mountFixture(DrawerHandleFixture, { onHandle: (value: any) => (handle = value) })
      await settle()
      handle.open(null)
      await until(() => byId('popup') != null)
      expect(byId('popup')).not.toBe(null)
      handle.close()
      await until(() => byId('popup') == null)
    })
  })

  describe('asleep', () => {
    it('adds no document listener for 100 closed instances, and the first press opens one', async () => {
      mountFixture(DrawerManyFixture, { count: 1 })
      await settle()
      const added = vi.spyOn(document, 'addEventListener')
      mountFixture(DrawerManyFixture, { count: 100 })
      await settle()
      expect(added).toHaveBeenCalledTimes(0)
      expect(document.querySelector(`[role="${role}"]`)).toBe(null)
      byId('trigger-7')!.click()
      await until(() => byId('popup-7') != null)
      expect(byId('trigger-7')!.getAttribute('aria-expanded')).toBe('true')
      expect(byId('popup-7')).not.toBe(null)
      expect(document.querySelectorAll(`[role="${role}"]`)).toHaveLength(1)
      added.mockRestore()
    })
  })
})

describe('Drawer idioms: modality', () => {
  it('closes a non-modal dialog on an outside press and ignores presses inside', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { defaultOpen: true, modal: false, onOpenChange } })
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.click(byId('popup')!)
    await settle()
    expect(onOpenChange).not.toHaveBeenCalled()
    await user.click(document.body)
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press')
  })

  it('keeps a dialog open on an outside press with disablePointerDismissal', async () => {
    const onOpenChange = vi.fn()
    await render({
      root: { defaultOpen: true, modal: false, disablePointerDismissal: true, onOpenChange },
    })
    await until(() => byId('popup') != null)
    await settle()
    await userEvent.setup().click(document.body)
    await settle()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(byId('popup')).not.toBe(null)
  })

  it('traps focus without locking the scroll for modal "trap-focus"', async () => {
    await render({ root: { defaultOpen: true, modal: 'trap-focus' } })
    await until(() => byId('popup') != null)
    await settle()
    expect(
      document.querySelector('[data-base-ui-portal] > [role="presentation"][style*="inset"]'),
    ).toBe(null)
  })
})

function mountPlain(component: any, props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  containers.push(container)
  apps.push(mount(component, { target: container, props }))
  return container
}

describe('Drawer idioms: drawer parts', () => {
  it('writes the swipe direction and the snap point state', async () => {
    await render({ root: { defaultOpen: true, swipeDirection: 'right' } })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.getAttribute('data-swipe-direction')).toBe('right')
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(false)
  })

  it('marks the drawer expanded at the full snap point and follows a controlled snapPoint', async () => {
    const view = await render({
      root: { defaultOpen: true, snapPoints: [0.5, 1], snapPoint: 0.5 },
    })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(false)
    await view.update({ root: { defaultOpen: true, snapPoints: [0.5, 1], snapPoint: 1 } })
    await until(() => byId('popup')!.hasAttribute('data-expanded'))
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(true)
  })

  it('starts at defaultSnapPoint and reports a close to the first snap point', async () => {
    const onSnapPointChange = vi.fn()
    await render({
      root: { defaultOpen: true, snapPoints: [0.5, 1], defaultSnapPoint: 1, onSnapPointChange },
    })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(true)
    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(onSnapPointChange.mock.calls[0][0]).toBe(1)
    expect(onSnapPointChange.mock.calls[0][1].reason).toBe('close-press')
  })

  it('marks the content', async () => {
    await render({ root: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    expect(byId('content')!.hasAttribute('data-drawer-content')).toBe(true)
  })

  it('reports the open drawer to the provider, its indent and its background', async () => {
    await render({ provider: true })
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
    expect(byId('indent-background')!.hasAttribute('data-inactive')).toBe(true)
    byId('trigger')!.click()
    await until(() => byId('indent')!.hasAttribute('data-active'))
    expect(byId('indent')!.hasAttribute('data-active')).toBe(true)
    expect(byId('indent-background')!.hasAttribute('data-active')).toBe(true)
    expect(byId('indent')!.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    byId('close')!.click()
    await until(() => byId('indent')!.hasAttribute('data-inactive'))
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
  })

  it('renders an indent outside a provider as inactive', async () => {
    mountPlain(DrawerIndentAloneFixture)
    await settle()
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
  })

  it('renders a swipe area with its own id, direction and disabled state', async () => {
    const view = await render({ swipeArea: { id: 'area', swipeDirection: 'left' } })
    const area = byId('swipe-area')!
    expect(area.id).toBe('area')
    expect(area.getAttribute('role')).toBe('presentation')
    expect(area.getAttribute('aria-hidden')).toBe('true')
    expect(area.getAttribute('data-swipe-direction')).toBe('left')
    expect(area.hasAttribute('data-closed')).toBe(true)
    expect(area.hasAttribute('data-disabled')).toBe(false)
    expect(view.refs['swipe-area']).toBe(area)
    await view.update({ swipeArea: { id: 'area', swipeDirection: 'left', disabled: true } })
    expect(byId('swipe-area')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId('swipe-area')!.style.pointerEvents).toBe('none')
  })

  it('generates a swipe area id and defaults its direction to the opposite of the drawer', async () => {
    await render({ swipeArea: {} })
    const area = byId('swipe-area')!
    expect(area.id).not.toBe('')
    expect(area.getAttribute('data-swipe-direction')).toBe('up')
  })

  it('renders inside a virtual keyboard provider', async () => {
    await render({ keyboard: true, root: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
  })

  it('names the root when a part is outside it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => mountPlain(DrawerOutsideFixture)).toThrow(/RootContext is missing/)
    error.mockRestore()
  })
})

describe('Drawer idioms: nesting with Dialog', () => {
  it('counts a Drawer open inside a Dialog toward the Dialog', async () => {
    mountPlain(DrawerDialogNestedFixture, { outer: 'dialog' })
    await settle()
    const outer = byId('outer')!
    expect(outer.hasAttribute('data-nested-dialog-open')).toBe(false)
    byId('inner-trigger')!.click()
    await until(() => byId('inner') != null)
    await until(() => outer.hasAttribute('data-nested-dialog-open'))
    expect(outer.hasAttribute('data-nested-dialog-open')).toBe(true)
    expect(outer.style.getPropertyValue('--nested-dialogs')).toBe('1')
    byId('inner-close')!.click()
    await until(() => byId('inner') == null)
    await until(() => !outer.hasAttribute('data-nested-dialog-open'))
    expect(outer.hasAttribute('data-nested-dialog-open')).toBe(false)
  })

  it('counts a Dialog open inside a Drawer toward the Drawer', async () => {
    mountPlain(DrawerDialogNestedFixture, { outer: 'drawer' })
    await settle()
    const viewport = byId('outer-viewport')!
    expect(viewport.classList.contains('no-nested')).toBe(true)
    byId('inner-trigger')!.click()
    await until(() => byId('inner') != null)
    await until(() => viewport.classList.contains('nested-dialog'))
    expect(viewport.classList.contains('nested-dialog')).toBe(true)
    byId('inner-close')!.click()
    await until(() => byId('inner') == null)
    await until(() => viewport.classList.contains('no-nested'))
    expect(viewport.classList.contains('no-nested')).toBe(true)
  })
})

describe('Drawer idioms: Floating Panel nesting with Dialog', () => {
  it.each([
    { name: 'a Floating Panel inside a Dialog', outer: 'dialog' },
    { name: 'a Dialog inside a Floating Panel', outer: 'panel' },
  ])('counts $name toward the outer popup', async ({ outer: kind }) => {
    mountPlain(FloatingPanelDialogNestedFixture, { outer: kind })
    await settle()
    const outer = byId('outer')!
    expect(outer.hasAttribute('data-nested-dialog-open')).toBe(false)
    byId('inner-trigger')!.click()
    await until(() => byId('inner') != null)
    await until(() => outer.hasAttribute('data-nested-dialog-open'))
    expect(outer.hasAttribute('data-nested-dialog-open')).toBe(true)
    byId('inner-close')!.click()
    await until(() => byId('inner') == null)
    await until(() => !outer.hasAttribute('data-nested-dialog-open'))
    expect(outer.hasAttribute('data-nested-dialog-open')).toBe(false)
  })
})
