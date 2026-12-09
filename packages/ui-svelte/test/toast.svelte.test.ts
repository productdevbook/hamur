import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import { createToastManager } from '../src/toast'
import ToastAnchoredFixture from './fixtures/ToastAnchoredFixture.svelte'
import ToastFixture from './fixtures/ToastFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render<Props extends Record<string, any>>(
  component: Component<Props>,
  props: Props = {} as Props,
) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
}

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

async function renderWithManager(props: Record<string, any> = {}) {
  let manager: any
  await render(ToastFixture, { ...props, onReady: (value: any) => (manager = value) })
  return manager as {
    toasts: any[]
    add: (options: any) => string
    close: (id?: string) => void
    update: (id: string, options: any) => void
    promise: (promise: Promise<unknown>, options: any) => Promise<unknown>
  }
}

describe('Svelte Toast', () => {
  it('adds a toast with its title, description, action and ARIA, and closes it', async () => {
    const onClose = vi.fn()
    const onAction = vi.fn()
    const manager = await renderWithManager()

    const id = manager.add({
      id: 'saved',
      title: 'Saved',
      description: 'Your file was saved',
      type: 'success',
      onClose,
      actionProps: { children: 'Undo', onClick: onAction },
    })
    await until(() => byId('toast-saved') != null)

    const root = byId('toast-saved')!
    expect(id).toBe('saved')
    expect(root.getAttribute('role')).toBe('dialog')
    expect(root.getAttribute('data-type')).toBe('success')
    expect(byId('title-saved')!.textContent).toBe('Saved')
    expect(root.getAttribute('aria-labelledby')).toBe(byId('title-saved')!.id)
    expect(root.getAttribute('aria-describedby')).toBe(byId('description-saved')!.id)
    expect(byId('viewport')!.getAttribute('role')).toBe('region')

    byId('action-saved')!.click()
    expect(onAction).toHaveBeenCalledTimes(1)

    byId('close-saved')!.click()
    await until(() => byId('toast-saved') == null)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(byId('toast-saved')).toBe(null)
  })

  it('leaves out the action and the labels a toast has no content for', async () => {
    const manager = await renderWithManager()

    manager.add({ id: 'bare' })
    await until(() => byId('toast-bare') != null)

    expect(byId('title-bare')).toBe(null)
    expect(byId('description-bare')).toBe(null)
    expect(byId('action-bare')).toBe(null)
    expect(byId('toast-bare')!.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('auto-dismisses after the timeout', async () => {
    const manager = await renderWithManager({ timeout: 40 })

    manager.add({ id: 'short', title: 'Short' })
    await until(() => byId('toast-short') != null)
    expect(byId('toast-short')).not.toBe(null)

    await until(() => byId('toast-short') == null)
    expect(byId('toast-short')).toBe(null)
  })

  it('limits the toasts added back-to-back in one task, keeping the elements of the rest', async () => {
    const manager = await renderWithManager({ limit: 2 })

    // No await between the calls: each one must see the list the previous one left.
    manager.add({ id: 'one', title: 'One' })
    manager.add({ id: 'two', title: 'Two' })
    manager.add({ id: 'three', title: 'Three' })
    await until(() => byId('toast-three') != null)
    await settle()

    expect(manager.toasts.map((toast) => toast.id)).toEqual(['three', 'two', 'one'])
    expect(byId('toast-one')!.hasAttribute('data-limited')).toBe(true)
    expect(byId('toast-two')!.hasAttribute('data-limited')).toBe(false)
    expect(byId('toast-three')!.hasAttribute('data-limited')).toBe(false)
    expect(byId('toast-one')!.hasAttribute('inert')).toBe(true)
  })

  it('closes a toast added in the same task', async () => {
    const onClose = vi.fn()
    const manager = await renderWithManager()

    manager.add({ id: 'gone', title: 'Gone', onClose })
    manager.close('gone')
    // The toast is created closing; it leaves once its exit animations have finished.
    await until(() => byId('toast-gone') != null)
    await until(() => byId('toast-gone') == null)

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(byId('toast-gone')).toBe(null)
  })

  it('shows the loading state of a promise until it settles', async () => {
    const manager = await renderWithManager()
    let resolve!: (value: string) => void
    const pending = new Promise<string>((done) => (resolve = done))

    const result = manager.promise(pending, {
      loading: 'Loading',
      success: (value: string) => `Done ${value}`,
      error: 'Failed',
    })
    await until(() => byId('description-' + manager.toasts[0]?.id) != null)
    const id = manager.toasts[0].id
    expect(byId(`description-${id}`)!.textContent).toBe('Loading')
    expect(byId(`toast-${id}`)!.getAttribute('data-type')).toBe('loading')

    resolve('value')
    await result
    await until(() => byId(`description-${id}`)?.textContent === 'Done value')
    expect(byId(`description-${id}`)!.textContent).toBe('Done value')
    expect(byId(`toast-${id}`)!.getAttribute('data-type')).toBe('success')
  })

  it('ignores Escape pressed outside the toast, and closes the toast on Escape inside it', async () => {
    const manager = await renderWithManager()
    manager.add({ id: 'escape', title: 'Escape' })
    await until(() => byId('toast-escape') != null)

    byId('outside')!.focus()
    byId('outside')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    expect(byId('toast-escape')).not.toBe(null)

    const root = byId('toast-escape')!
    root.focus()
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => byId('toast-escape') == null)
    expect(byId('toast-escape')).toBe(null)
  })

  it('expands the viewport while the pointer is over a toast and collapses when it leaves', async () => {
    const manager = await renderWithManager()
    manager.add({ id: 'hover', title: 'Hover' })
    await until(() => byId('toast-hover') != null)
    const viewport = byId('viewport')!

    // A pointer entering an element fires `mouseover` (which bubbles) and `mouseenter`.
    byId('toast-hover')!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    byId('toast-hover')!.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await settle()
    expect(viewport.hasAttribute('data-expanded')).toBe(true)

    // Moving to another element of the viewport is not leaving it.
    byId('toast-hover')!.dispatchEvent(
      new MouseEvent('mouseout', { bubbles: true, relatedTarget: viewport }),
    )
    byId('toast-hover')!.dispatchEvent(
      new MouseEvent('mouseleave', { bubbles: false, relatedTarget: viewport }),
    )
    await settle()
    expect(viewport.hasAttribute('data-expanded')).toBe(true)

    viewport.dispatchEvent(
      new MouseEvent('mouseout', { bubbles: true, relatedTarget: byId('outside') }),
    )
    viewport.dispatchEvent(
      new MouseEvent('mouseleave', { bubbles: false, relatedTarget: byId('outside') }),
    )
    await settle()
    expect(viewport.hasAttribute('data-expanded')).toBe(false)
  })

  it('takes toasts from a manager created outside of a component', async () => {
    const toastManager = createToastManager()
    await render(ToastFixture, { toastManager })

    const id = toastManager.add({ id: 'outside-manager', title: 'From outside' })
    await until(() => byId('toast-outside-manager') != null)
    expect(id).toBe('outside-manager')
    expect(byId('title-outside-manager')!.textContent).toBe('From outside')

    toastManager.update('outside-manager', { title: 'Updated' })
    await until(() => byId('title-outside-manager')?.textContent === 'Updated')
    expect(byId('title-outside-manager')!.textContent).toBe('Updated')

    toastManager.close('outside-manager')
    await until(() => byId('toast-outside-manager') == null)
    expect(byId('toast-outside-manager')).toBe(null)
  })

  it('keeps the limited state of a toast that is upserted', async () => {
    const manager = await renderWithManager({ limit: 1 })

    manager.add({ id: 'save', title: 'Saving', timeout: 0 })
    await until(() => byId('toast-save') != null)
    const saving = byId('toast-save')!
    expect(saving.hasAttribute('data-limited')).toBe(false)

    manager.add({ id: 'other', title: 'Other', timeout: 0 })
    await until(() => byId('toast-other') != null)
    // The element of the first toast is kept when another one is added before it.
    expect(byId('toast-save')).toBe(saving)
    expect(saving.hasAttribute('data-limited')).toBe(true)
    expect(byId('toast-other')!.hasAttribute('data-limited')).toBe(false)

    manager.add({ id: 'save', title: 'Saved', timeout: 0 })
    await until(() => byId('title-save')?.textContent === 'Saved')
    expect(byId('toast-save')).toBe(saving)
    expect(saving.hasAttribute('data-limited')).toBe(true)
    expect(byId('toast-other')!.hasAttribute('data-limited')).toBe(false)
  })

  describe('while a closing toast waits for its exit animation', () => {
    // A toast leaves the list once its animations finish; with a frame that never comes, a closed
    // toast stays in the list as `ending`.
    const getAnimations = Object.getOwnPropertyDescriptor(Element.prototype, 'getAnimations')
    const requestAnimationFrame = window.requestAnimationFrame

    function holdExitAnimations() {
      Object.defineProperty(Element.prototype, 'getAnimations', {
        configurable: true,
        value: () => [],
      })
      window.requestAnimationFrame = () => 0
      cleanups.push(() => {
        window.requestAnimationFrame = requestAnimationFrame
        if (getAnimations) {
          Object.defineProperty(Element.prototype, 'getAnimations', getAnimations)
        } else {
          delete (Element.prototype as any).getAnimations
        }
      })
    }

    it('keeps the DOM index of the closing toast in the positioner', async () => {
      holdExitAnimations()
      const toastManager = createToastManager()
      await render(ToastAnchoredFixture, { toastManager })

      toastManager.add({ id: 'oldest', title: 'oldest' })
      await until(() => byId('positioner-oldest') != null)
      toastManager.add({ id: 'newest', title: 'newest' })
      await until(() => byId('positioner-newest') != null)

      const newest = byId('positioner-newest')!
      const oldest = byId('positioner-oldest')!
      expect(newest.style.getPropertyValue('--toast-index')).toBe('0')
      expect(oldest.style.getPropertyValue('--toast-index')).toBe('1')

      toastManager.close('newest')
      await until(() => byId('toast-newest')?.hasAttribute('data-ending-style') === true)

      // The closing toast leaves the visible stack but keeps a real index.
      expect(byId('positioner-newest')).toBe(newest)
      expect(newest.style.getPropertyValue('--toast-index')).toBe('0')
      expect(oldest.style.getPropertyValue('--toast-index')).toBe('0')
    })

    // The toast list manages focus that is visible; a script focus in a browser is not.
    it.skipIf(!/jsdom/.test(navigator.userAgent))(
      'moves focus past toasts that are animating out when the focused toast closes',
      async () => {
        holdExitAnimations()
        const toastManager = createToastManager()
        await render(ToastFixture, { toastManager })

        toastManager.add({ id: 'oldest', title: 'oldest' })
        toastManager.add({ id: 'middle', title: 'middle' })
        toastManager.add({ id: 'newest', title: 'newest' })
        await until(() => byId('toast-newest') != null)

        byId('toast-newest')!.focus()
        expect(document.activeElement).toBe(byId('toast-newest'))

        // The middle toast is still animating out while the focused one closes, so focus skips it.
        toastManager.close('middle')
        toastManager.close('newest')
        await until(() => byId('toast-middle')?.hasAttribute('data-ending-style') === true)

        expect(byId('toast-middle')!.hasAttribute('data-ending-style')).toBe(true)
        expect(document.activeElement).toBe(byId('toast-oldest'))
      },
    )
  })
})
