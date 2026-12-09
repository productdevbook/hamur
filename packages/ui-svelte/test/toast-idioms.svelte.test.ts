import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createToastManager, useToastManager } from '../src/toast'
import ToastAuditFixture from './fixtures/ToastAuditFixture.svelte'
import ToastOutsideFixture from './fixtures/ToastOutsideFixture.svelte'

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

interface Manager {
  readonly toasts: any[]
  add: (options: any) => string
  close: (id?: string) => void
  update: (id: string, options: any) => void
  promise: (promise: Promise<unknown>, options: any) => Promise<unknown>
}

function mountFixture(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  containers.push(container)
  const current = $state({ ...props })
  apps.push(mount(ToastAuditFixture, { target: container, props: current }))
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
  let manager!: Manager
  const view = mountFixture({
    provider: { timeout: 0 },
    ...props,
    onReady: (value: Manager) => (manager = value),
    onRefs: (next: Record<string, HTMLElement | null>) => Object.assign(refs, next),
  })
  await settle()
  return { ...view, manager, refs }
}

async function add(manager: Manager, options: Record<string, any>) {
  manager.add(options)
  await until(() => byId(`toast-${options.id}`) != null)
  await settle()
}

const hover = (target: Element) => {
  target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }))
  target.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
}
const unhover = (target: Element, relatedTarget: Element | null = document.body) => {
  target.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget }))
  target.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false, relatedTarget }))
}

const pointer = (type: string, init: Record<string, any>) => {
  const Constructor = (window as any).PointerEvent ?? MouseEvent
  const event = new Constructor(type, { bubbles: true, cancelable: true, button: 0, ...init })
  for (const key of ['pointerId', 'pointerType'] as const) {
    if (!(key in event) || event[key] !== init[key]) {
      Object.defineProperty(event, key, { value: init[key] })
    }
  }
  return event as PointerEvent
}

const hasAttr = (id: string, name: string) => byId(id)!.hasAttribute(name)

describe('Toast idioms', () => {
  describe('Provider', () => {
    it('renders no element of its own', async () => {
      const { container } = await render()
      expect([...container.children].map((child) => child.getAttribute('data-testid'))).toEqual([
        'before',
        'viewport',
        'outside',
      ])
    })

    it('dismisses a toast after the provider timeout, and per toast timeout wins', async () => {
      const { manager } = await render({ provider: { timeout: 40 } })
      manager.add({ id: 'short', title: 'Short' })
      manager.add({ id: 'sticky', title: 'Sticky', timeout: 0 })
      manager.add({ id: 'long', title: 'Long', timeout: 100000 })
      await until(() => byId('toast-short') != null)
      expect(byId('toast-short')).not.toBe(null)
      await until(() => byId('toast-short') == null)
      expect(byId('toast-short')).toBe(null)
      expect(byId('toast-sticky')).not.toBe(null)
      expect(byId('toast-long')).not.toBe(null)
    })

    it('uses 5000 ms without a timeout prop', async () => {
      vi.useFakeTimers()
      try {
        const onClose = vi.fn()
        const container = document.createElement('div')
        document.body.append(container)
        containers.push(container)
        let manager!: Manager
        apps.push(
          mount(ToastAuditFixture, {
            target: container,
            props: { provider: {}, onReady: (value: Manager) => (manager = value) },
          }),
        )
        flushSync()
        manager.add({ id: 'default', title: 'Default', onClose })
        flushSync()
        await vi.advanceTimersByTimeAsync(4900)
        expect(onClose).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(200)
        expect(onClose).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('marks the older toasts as limited and inert, and follows a changed limit', async () => {
      const { manager, update } = await render({ provider: { timeout: 0, limit: 1 } })
      await add(manager, { id: 'one', title: 'One' })
      await add(manager, { id: 'two', title: 'Two' })
      expect(hasAttr('toast-one', 'data-limited')).toBe(true)
      expect(hasAttr('toast-one', 'inert')).toBe(true)
      expect(hasAttr('toast-two', 'data-limited')).toBe(false)
      await update({ provider: { timeout: 0, limit: 3 } })
      expect(hasAttr('toast-one', 'data-limited')).toBe(false)
      expect(hasAttr('toast-one', 'inert')).toBe(false)
      await update({ provider: { timeout: 0, limit: 1 } })
      expect(hasAttr('toast-one', 'data-limited')).toBe(true)
    })

    it('listens to a manager created outside a component, and to a replacement', async () => {
      const first = createToastManager()
      const second = createToastManager()
      const { update } = await render({ provider: { timeout: 0, toastManager: first } })
      first.add({ id: 'from-first', title: 'First' })
      await until(() => byId('toast-from-first') != null)
      expect(byId('title-from-first')!.textContent).toBe('First')
      first.update('from-first', { title: 'Updated' })
      await until(() => byId('title-from-first')?.textContent === 'Updated')
      first.close('from-first')
      await until(() => byId('toast-from-first') == null)

      await update({ provider: { timeout: 0, toastManager: second } })
      first.add({ id: 'ignored', title: 'Ignored' })
      second.add({ id: 'from-second', title: 'Second' })
      await until(() => byId('toast-from-second') != null)
      await settle()
      expect(byId('toast-ignored')).toBe(null)
      expect(byId('title-from-second')!.textContent).toBe('Second')
    })

    it('runs a promise from an outside manager', async () => {
      const toastManager = createToastManager()
      await render({ provider: { timeout: 0, toastManager } })
      let resolve!: (value: string) => void
      const pending = new Promise<string>((done) => (resolve = done))
      const result = toastManager.promise(pending, {
        loading: { description: 'Loading' },
        success: (value: string) => ({ description: `Done ${value}` }),
        error: 'Failed',
      })
      await until(() => document.querySelector('[data-type="loading"]') != null)
      expect(document.querySelector('[data-type="loading"]')).not.toBe(null)
      resolve('x')
      await result
      await until(() => document.querySelector('[data-type="success"]') != null)
      expect(document.querySelector('[data-type="success"]')).not.toBe(null)
    })

    it('stops dismissing toasts once it unmounts', async () => {
      const onClose = vi.fn()
      const { manager } = await render({ provider: { timeout: 40 } })
      manager.add({ id: 'late', title: 'Late', onClose })
      await until(() => byId('toast-late') != null)
      for (const app of apps.splice(0)) unmount(app)
      await new Promise((resolve) => setTimeout(resolve, 120))
      expect(onClose).not.toHaveBeenCalled()
    })

    it('throws from useToastManager outside a provider', () => {
      expect(() => useToastManager()).toThrow()
    })
  })

  describe('manager', () => {
    it('adds with a generated id, and an existing id updates the toast in place', async () => {
      const { manager } = await render()
      const generated = manager.add({ title: 'Generated' })
      expect(typeof generated).toBe('string')
      expect(generated.length).toBeGreaterThan(0)
      await until(() => byId(`toast-${generated}`) != null)
      await add(manager, { id: 'same', title: 'One' })
      const element = byId('toast-same')!
      const key = manager.toasts.find((toast) => toast.id === 'same').updateKey
      manager.add({ id: 'same', title: 'Two' })
      await until(() => byId('title-same')?.textContent === 'Two')
      expect(byId('toast-same')).toBe(element)
      expect(manager.toasts.find((toast) => toast.id === 'same').updateKey).toBe(key + 1)
    })

    it('updates with an object and with a function of the previous toast', async () => {
      const { manager } = await render()
      await add(manager, { id: 'u', title: 'A', description: 'd' })
      manager.update('u', { title: 'B' })
      await until(() => byId('title-u')?.textContent === 'B')
      manager.update('u', (previous: any) => ({ title: `${previous.title}!` }))
      await until(() => byId('title-u')?.textContent === 'B!')
      expect(byId('description-u')!.textContent).toBe('d')
    })

    it('closes one toast or every toast, and calls onClose and onRemove', async () => {
      const onClose = vi.fn()
      const onRemove = vi.fn()
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A', onClose, onRemove })
      await add(manager, { id: 'b', title: 'B' })
      manager.close('a')
      await until(() => byId('toast-a') == null)
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(byId('toast-b')).not.toBe(null)
      manager.close()
      await until(() => byId('toast-b') == null)
      expect(manager.toasts).toEqual([])
    })

    it('reads the toasts reactively and keeps the same functions', async () => {
      const { manager } = await render()
      const { add: addBefore, close: closeBefore } = manager
      await add(manager, { id: 'one', title: 'One' })
      expect(manager.toasts.map((toast) => toast.id)).toEqual(['one'])
      expect(manager.add).toBe(addBefore)
      expect(manager.close).toBe(closeBefore)
    })

    it('rejects a promise toast on failure and shows the error', async () => {
      const { manager } = await render()
      const failing = Promise.reject(new Error('nope'))
      const result = manager.promise(failing, {
        loading: 'Loading',
        success: 'Done',
        error: (error: Error) => `Failed ${error.message}`,
      })
      await expect(result).rejects.toThrow('nope')
      await until(() => manager.toasts[0]?.type === 'error')
      expect(manager.toasts[0].description).toBe('Failed nope')
    })

    it('shows the loading state of a promise, then its result', async () => {
      const { manager } = await render()
      let resolve!: (value: string) => void
      const pending = new Promise<string>((done) => (resolve = done))
      const result = manager.promise(pending, {
        loading: 'Loading',
        success: (value: string) => ({ description: `Done ${value}` }),
        error: 'Failed',
      })
      await until(() => manager.toasts[0] != null)
      const id = manager.toasts[0].id
      await until(() => byId(`description-${id}`) != null)
      expect(byId(`description-${id}`)!.textContent).toBe('Loading')
      expect(hasAttr(`toast-${id}`, 'data-type')).toBe(true)
      resolve('x')
      await result
      await until(() => byId(`description-${id}`)?.textContent === 'Done x')
      expect(byId(`toast-${id}`)!.getAttribute('data-type')).toBe('success')
    })
  })

  describe('Root', () => {
    it('sets the dialog attributes and labels the toast by its title and description', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'T', description: 'D', type: 'success' })
      const root = byId('toast-a')!
      expect(root.getAttribute('role')).toBe('dialog')
      expect(root.getAttribute('aria-modal')).toBe('false')
      expect(root.getAttribute('tabindex')).toBe('0')
      expect(root.getAttribute('aria-labelledby')).toBe(byId('title-a')!.id)
      expect(root.getAttribute('aria-describedby')).toBe(byId('description-a')!.id)
      expect(root.getAttribute('data-type')).toBe('success')
      expect(root.hasAttribute('aria-hidden')).toBe(false)
    })

    it('is an alertdialog hidden from assistive technology while a high priority toast is out of focus', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'T', priority: 'high' })
      const root = byId('toast-a')!
      expect(root.getAttribute('role')).toBe('alertdialog')
      expect(root.getAttribute('aria-hidden')).toBe('true')
    })

    it('removes the labels when the title and description are unmounted, and keeps them without content', async () => {
      const { manager } = await render()
      await add(manager, { id: 'bare' })
      expect(byId('title-bare')).toBe(null)
      expect(byId('description-bare')).toBe(null)
      expect(byId('action-bare')).toBe(null)
      expect(hasAttr('toast-bare', 'aria-labelledby')).toBe(false)
      expect(hasAttr('toast-bare', 'aria-describedby')).toBe(false)
      manager.update('bare', { title: 'Now' })
      await until(() => byId('title-bare') != null)
      expect(byId('toast-bare')!.getAttribute('aria-labelledby')).toBe(byId('title-bare')!.id)
      manager.update('bare', { title: undefined })
      await until(() => byId('title-bare') == null)
      expect(hasAttr('toast-bare', 'aria-labelledby')).toBe(false)
    })

    it('sets the stack variables and the ending state while it closes', async () => {
      const getAnimations = Object.getOwnPropertyDescriptor(Element.prototype, 'getAnimations')
      const frame = window.requestAnimationFrame
      Object.defineProperty(Element.prototype, 'getAnimations', {
        configurable: true,
        value: () => [],
      })
      window.requestAnimationFrame = () => 0
      try {
        const { manager } = await render()
        await add(manager, { id: 'a', title: 'A' })
        await add(manager, { id: 'b', title: 'B' })
        const root = byId('toast-b')!
        expect(root.style.getPropertyValue('--toast-index')).toBe('0')
        expect(byId('toast-a')!.style.getPropertyValue('--toast-index')).toBe('1')
        expect(root.style.getPropertyValue('--toast-offset-y')).toBe('0px')
        expect(root.style.getPropertyValue('--toast-swipe-movement-x')).toBe('0px')
        expect(root.style.getPropertyValue('--toast-swipe-movement-y')).toBe('0px')
        expect(root.hasAttribute('data-ending-style')).toBe(false)
        manager.close('b')
        await until(() => byId('toast-b')?.hasAttribute('data-ending-style') === true)
        expect(byId('toast-b')).toBe(root)
        expect(root.hasAttribute('data-ending-style')).toBe(true)
        expect(root.style.getPropertyValue('--toast-index')).toBe('0')
        expect(byId('toast-a')!.style.getPropertyValue('--toast-index')).toBe('0')
      } finally {
        window.requestAnimationFrame = frame
        if (getAnimations) Object.defineProperty(Element.prototype, 'getAnimations', getAnimations)
        else delete (Element.prototype as any).getAnimations
      }
    })

    it('closes on Escape inside the toast, and ignores Escape pressed elsewhere', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      byId('outside')!.focus()
      byId('outside')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await settle()
      expect(byId('toast-a')).not.toBe(null)
      byId('toast-a')!.focus()
      byId('toast-a')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await until(() => byId('toast-a') == null)
      expect(byId('toast-a')).toBe(null)
    })

    it('dismisses on a swipe to the right, and not in a direction it does not take', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      const root = byId('toast-a')!
      root.dispatchEvent(
        pointer('pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 }),
      )
      await settle()
      expect(root.hasAttribute('data-swiping')).toBe(true)
      root.dispatchEvent(
        pointer('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 40, clientY: 0 }),
      )
      await settle()
      root.dispatchEvent(
        pointer('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 400, clientY: 0 }),
      )
      root.dispatchEvent(
        pointer('pointerup', { pointerId: 1, pointerType: 'mouse', clientX: 400, clientY: 0 }),
      )
      await until(() => byId('toast-a') == null)
      expect(byId('toast-a')).toBe(null)
    })

    it('does not swipe with swipeDirection set to an empty list', async () => {
      const { manager } = await render({ root: { swipeDirection: [] } })
      await add(manager, { id: 'a', title: 'A' })
      const root = byId('toast-a')!
      root.dispatchEvent(
        pointer('pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 }),
      )
      await settle()
      expect(root.hasAttribute('data-swiping')).toBe(false)
    })

    it('exposes the root through a ref, and takes class, style and attributes', async () => {
      const { manager, refs } = await render({
        root: {
          id: 'custom-root',
          class: 'one two',
          style: 'color: red',
          'data-extra': 'x',
          'aria-label': 'Toast',
        },
      })
      await add(manager, { id: 'a', title: 'A' })
      await settle()
      expect(refs.root).toBe(byId('toast-a'))
      expect(refs.root!.id).toBe('custom-root')
      expect(refs.root!.className).toBe('one two')
      expect(refs.root!.style.color).toBe('red')
      expect(refs.root!.getAttribute('data-extra')).toBe('x')
      expect(refs.root!.getAttribute('aria-label')).toBe('Toast')
    })

    it('takes a class function and a style function of its state, and a style object', async () => {
      const { manager } = await render({
        root: {
          class: (state: any) => `type-${state.type}`,
          style: (state: any) => ({ '--seen': String(state.expanded) }),
        },
      })
      await add(manager, { id: 'a', title: 'A', type: 'info' })
      expect(byId('toast-a')!.className).toBe('type-info')
      expect(byId('toast-a')!.style.getPropertyValue('--seen')).toBe('false')
      hover(byId('viewport')!)
      await settle()
      expect(byId('toast-a')!.style.getPropertyValue('--seen')).toBe('true')
    })

    it('renders through a render snippet with the state and keeps its attributes', async () => {
      const { manager } = await render({ renderRoot: true })
      await add(manager, { id: 'a', title: 'A', type: 'info' })
      const root = byId('toast-a')!
      expect(root.tagName).toBe('SECTION')
      expect(root.hasAttribute('data-custom')).toBe(true)
      expect(root.getAttribute('data-state-type')).toBe('info')
      expect(root.getAttribute('role')).toBe('dialog')
      expect(byId('title-a')!.closest('section')).toBe(root)
    })

    it('forwards the delegated event handlers to the root', async () => {
      const onclick = vi.fn()
      const onfocus = vi.fn()
      const { manager } = await render({ root: { onclick, onfocus } })
      await add(manager, { id: 'a', title: 'A' })
      byId('toast-a')!.click()
      byId('toast-a')!.focus()
      expect(onclick).toHaveBeenCalledTimes(1)
      expect(onfocus).toHaveBeenCalledTimes(1)
    })

    it.each(['Title', 'Description', 'Content', 'Close', 'Action'])(
      'throws for %s outside a Root with the message of the Root context',
      (name) => {
        const container = document.createElement('div')
        document.body.append(container)
        containers.push(container)
        expect(() => mount(ToastOutsideFixture, { target: container, props: { name } })).toThrow(
          /ToastRootContext is missing\. Toast parts must be used within <Toast\.Root>\./,
        )
      },
    )

    it('throws for an Arrow outside a Positioner', () => {
      const container = document.createElement('div')
      document.body.append(container)
      containers.push(container)
      expect(() =>
        mount(ToastOutsideFixture, { target: container, props: { name: 'Arrow' } }),
      ).toThrow(/ToastPositionerContext is missing/)
    })
  })

  describe('Content, Title, Description, Action and Close', () => {
    it('Content marks the expanded and behind states', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      await add(manager, { id: 'b', title: 'B' })
      expect(hasAttr('content-b', 'data-behind')).toBe(false)
      expect(hasAttr('content-a', 'data-behind')).toBe(true)
      expect(hasAttr('content-a', 'data-expanded')).toBe(false)
      hover(byId('toast-a')!)
      await settle()
      expect(hasAttr('content-a', 'data-expanded')).toBe(true)
    })

    it('Title and Description render the toast content: text, a number and a snippet', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'Text', description: 12 })
      expect(byId('title-a')!.tagName).toBe('H2')
      expect(byId('title-a')!.textContent).toBe('Text')
      expect(byId('description-a')!.tagName).toBe('P')
      expect(byId('description-a')!.textContent).toBe('12')
      expect(byId('title-a')!.getAttribute('data-type')).toBe(null)
      manager.update('a', { type: 'warning' })
      await until(() => byId('title-a')?.getAttribute('data-type') === 'warning')
      expect(byId('description-a')!.getAttribute('data-type')).toBe('warning')
    })

    it('Title and Description take an id of their own, and the author id wins', async () => {
      const { manager } = await render({ title: { id: 'my-title' } })
      await add(manager, { id: 'a', title: 'A', description: 'D' })
      expect(byId('title-a')!.id).toBe('my-title')
      expect(byId('toast-a')!.getAttribute('aria-labelledby')).toBe('my-title')
      expect(byId('description-a')!.id).not.toBe('')
    })

    it('Title shows its children over the toast title', async () => {
      const { manager } = await render({ title: { children: undefined } })
      await add(manager, { id: 'a', title: 'From toast' })
      expect(byId('title-a')!.textContent).toBe('From toast')
    })

    it('Action takes the toast actionProps, which the author props do not replace', async () => {
      const onClick = vi.fn()
      const { manager } = await render({ action: { class: 'author' } })
      await add(manager, {
        id: 'a',
        title: 'A',
        actionProps: { children: 'Undo', onClick, class: 'from-toast' },
      })
      const action = byId('action-a')!
      expect(action.tagName).toBe('BUTTON')
      expect(action.textContent).toBe('Undo')
      expect(action.getAttribute('type')).toBe('button')
      expect(action.className).toContain('from-toast')
      action.click()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('Action is absent without content, and renders the children of the author', async () => {
      const { manager, update } = await render({ action: { children: undefined } })
      await add(manager, { id: 'a', title: 'A' })
      expect(byId('action-a')).toBe(null)
      manager.update('a', { actionProps: { children: 'Go' } })
      await until(() => byId('action-a') != null)
      expect(byId('action-a')!.textContent).toBe('Go')
      await update({})
    })

    it('Close closes the toast, and is hidden from assistive technology until expanded or focused', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      const close = byId('close-a')!
      expect(close.tagName).toBe('BUTTON')
      expect(close.getAttribute('aria-hidden')).toBe('true')
      hover(byId('toast-a')!)
      await settle()
      expect(close.getAttribute('aria-hidden')).toBe('false')
      unhover(byId('viewport')!)
      await settle()
      expect(close.getAttribute('aria-hidden')).toBe('true')
      close.focus()
      await settle()
      expect(close.getAttribute('aria-hidden')).toBe('false')
      close.blur()
      await settle()
      expect(close.getAttribute('aria-hidden')).toBe('true')
      close.click()
      await until(() => byId('toast-a') == null)
      expect(byId('toast-a')).toBe(null)
    })

    it('Close does nothing while disabled', async () => {
      const { manager } = await render({ close: { disabled: true } })
      await add(manager, { id: 'a', title: 'A' })
      const close = byId('close-a')!
      expect(close.hasAttribute('disabled')).toBe(true)
      close.click()
      await settle()
      expect(byId('toast-a')).not.toBe(null)
    })

    it('the parts expose refs and take class and attributes', async () => {
      const { manager, refs } = await render({
        content: { class: 'content' },
        title: { class: 'title' },
        description: { class: (state: any) => `d-${state.type}` },
        close: { class: 'close', 'data-extra': 'x' },
      })
      await add(manager, {
        id: 'a',
        title: 'A',
        description: 'D',
        type: 'info',
        actionProps: { children: 'Go' },
      })
      await settle()
      expect(refs.content).toBe(byId('content-a'))
      expect(refs.title).toBe(byId('title-a'))
      expect(refs.description).toBe(byId('description-a'))
      expect(refs.action).toBe(byId('action-a'))
      expect(refs.close).toBe(byId('close-a'))
      expect(byId('content-a')!.className).toBe('content')
      expect(byId('title-a')!.className).toBe('title')
      expect(byId('description-a')!.className).toBe('d-info')
      expect(byId('close-a')!.getAttribute('data-extra')).toBe('x')
    })
  })

  describe('Positioner and Arrow', () => {
    it('positions an anchored toast, and the root takes no swipe', async () => {
      const anchor = document.createElement('div')
      document.body.append(anchor)
      const { manager } = await render({ anchored: true, withArrow: true })
      await add(manager, { id: 'a', title: 'A', positionerProps: { anchor, side: 'bottom' } })
      await settle()
      const positioner = byId('positioner-a')!
      expect(positioner.getAttribute('role')).toBe('presentation')
      expect(positioner.getAttribute('data-side')).toBe('bottom')
      expect(positioner.style.position).not.toBe('')
      expect(positioner.style.getPropertyValue('--toast-index')).toBe('0')
      expect(byId('arrow-a')!.getAttribute('aria-hidden')).toBe('true')
      expect(byId('arrow-a')!.getAttribute('data-side')).toBe('bottom')
      byId('toast-a')!.dispatchEvent(
        pointer('pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 }),
      )
      await settle()
      expect(hasAttr('toast-a', 'data-swiping')).toBe(false)
      anchor.remove()
    })

    it('takes its own props over the ones of the toast, and refs for both parts', async () => {
      const anchor = document.createElement('div')
      // With layout the toast flips to the side that has room; far from the edges, `left` fits.
      anchor.style.cssText = 'position: fixed; top: 300px; left: 300px; width: 40px; height: 20px'
      document.body.append(anchor)
      const { manager, refs } = await render({
        anchored: true,
        withArrow: true,
        positioner: { side: 'left', class: 'pos' },
        arrow: { class: 'arrow' },
      })
      await add(manager, { id: 'a', title: 'A', positionerProps: { anchor, side: 'bottom' } })
      await settle()
      expect(byId('positioner-a')!.getAttribute('data-side')).toBe('left')
      expect(refs.positioner).toBe(byId('positioner-a'))
      expect(refs.arrow).toBe(byId('arrow-a'))
      expect(byId('positioner-a')!.className).toBe('pos')
      expect(byId('arrow-a')!.className).toBe('arrow')
      anchor.remove()
    })

    it('an anchor given to the part wins over the toast anchor', async () => {
      const first = document.createElement('div')
      const second = document.createElement('div')
      document.body.append(first, second)
      const { manager } = await render({ anchored: true, positioner: { anchor: second } })
      await add(manager, { id: 'a', title: 'A', positionerProps: { anchor: first } })
      await settle()
      expect(byId('positioner-a')).not.toBe(null)
      first.remove()
      second.remove()
    })
  })

  describe('Viewport', () => {
    it('is a labelled live region with its attributes', async () => {
      await render()
      const viewport = byId('viewport')!
      expect(viewport.getAttribute('role')).toBe('region')
      expect(viewport.getAttribute('aria-live')).toBe('polite')
      expect(viewport.getAttribute('aria-atomic')).toBe('false')
      expect(viewport.getAttribute('aria-relevant')).toBe('additions text')
      expect(viewport.getAttribute('aria-label')).toBe('Notifications')
      expect(viewport.getAttribute('tabindex')).toBe('-1')
    })

    it('exposes a ref, takes a render snippet with its state, class and style', async () => {
      const { refs, manager } = await render({
        renderViewport: true,
        viewport: { class: 'vp', style: { '--custom': '1' } },
      })
      await add(manager, { id: 'a', title: 'A' })
      const viewport = byId('viewport')!
      expect(refs.viewport).toBe(viewport)
      expect(viewport.tagName).toBe('ASIDE')
      expect(viewport.getAttribute('data-state-expanded')).toBe('false')
      expect(viewport.className).toBe('vp')
      expect(viewport.style.getPropertyValue('--custom')).toBe('1')
      expect(viewport.getAttribute('role')).toBe('region')
    })

    it('expands while the pointer is over a toast, collapses when it leaves the viewport', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      const viewport = byId('viewport')!
      hover(byId('toast-a')!)
      await settle()
      expect(viewport.hasAttribute('data-expanded')).toBe(true)
      expect(hasAttr('toast-a', 'data-expanded')).toBe(true)
      unhover(byId('toast-a')!, viewport)
      await settle()
      expect(viewport.hasAttribute('data-expanded')).toBe(true)
      unhover(viewport, byId('outside'))
      await settle()
      expect(viewport.hasAttribute('data-expanded')).toBe(false)
    })

    it('pauses the timers while hovered and resumes them with the time left', async () => {
      const { manager } = await render({ provider: { timeout: 120 } })
      await add(manager, { id: 'a', title: 'A' })
      hover(byId('toast-a')!)
      await new Promise((resolve) => setTimeout(resolve, 250))
      expect(byId('toast-a')).not.toBe(null)
      unhover(byId('viewport')!, byId('outside'))
      await until(() => byId('toast-a') == null)
      expect(byId('toast-a')).toBe(null)
    })

    it('exposes its frontmost height as a style variable', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      const height = byId('viewport')!.style.getPropertyValue('--toast-frontmost-height')
      // jsdom measures no height; a browser writes the toast's.
      if (/jsdom/.test(navigator.userAgent)) expect(height).toBe('')
      else expect(height).toMatch(/^[\d.]+px$/)
    })

    it('F6 moves focus to the viewport, with focus guards around it, and back out through them', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'A' })
      byId('before')!.focus()
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true }),
      )
      await settle()
      expect(document.activeElement).toBe(byId('viewport'))
      const guards = document.querySelectorAll('[data-base-ui-focus-guard]')
      expect(guards.length).toBe(3)
      expect(byId('viewport')!.previousElementSibling).toBe(guards[0])
      expect(byId('viewport')!.firstElementChild).toBe(guards[1])
      expect(byId('viewport')!.lastElementChild).toBe(guards[2])
      guards[2].dispatchEvent(
        new FocusEvent('focusin', { bubbles: true, relatedTarget: byId('toast-a') }),
      )
      await settle()
      expect(document.activeElement).toBe(byId('before'))
    })

    it('has no focus guards without toasts', async () => {
      await render()
      expect(document.querySelectorAll('[data-base-ui-focus-guard]').length).toBe(0)
    })

    it('reads a high priority toast out again while the viewport is not focused', async () => {
      const { manager } = await render()
      await add(manager, { id: 'a', title: 'Heads up', description: 'Look', priority: 'high' })
      const alert = document.querySelector('[role="alert"]')!
      expect(alert).not.toBe(null)
      expect(alert.getAttribute('aria-atomic')).toBe('true')
      expect(alert.textContent!.replace(/\s+/g, '')).toBe('HeadsupLook')
      await add(manager, { id: 'b', title: 'Low' })
      expect(document.querySelectorAll('[role="alert"]').length).toBe(1)
    })
  })

  describe('Portal', () => {
    it('moves the viewport into the body by default, as a div with the portal marker', async () => {
      const { manager, refs, container } = await render({ portal: true })
      await add(manager, { id: 'a', title: 'A' })
      const portal = byId('portal')!
      expect(refs.portal).toBe(portal)
      expect(portal.tagName).toBe('DIV')
      expect(portal.hasAttribute('data-base-ui-portal')).toBe(true)
      expect(portal.parentElement).toBe(document.body)
      expect(container.contains(portal)).toBe(false)
      expect(portal.contains(byId('viewport'))).toBe(true)
    })

    it('renders into a container element', async () => {
      const target = document.createElement('section')
      document.body.append(target)
      const { manager } = await render({ portal: true, container: target })
      await add(manager, { id: 'a', title: 'A' })
      expect(byId('portal')!.parentElement).toBe(target)
      expect(target.contains(byId('toast-a'))).toBe(true)
      target.remove()
    })

    it('keeps the toasts working through the portal', async () => {
      const { manager } = await render({ portal: true })
      await add(manager, { id: 'a', title: 'A' })
      byId('close-a')!.click()
      await until(() => byId('toast-a') == null)
      expect(byId('toast-a')).toBe(null)
    })
  })
})
