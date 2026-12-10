import { defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'
import {
  Toast,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  Toaster,
  createToastManager,
  toast,
  useToastManager,
} from '../../vue/toast'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

type Manager = ReturnType<typeof createToastManager>

async function show(manager: Manager, options: Parameters<Manager['add']>[0]) {
  manager.add(options)
  await vi.waitFor(() => expect(toasts().length).toBeGreaterThan(0))
}

function toasts() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="toast"]')]
}

async function close() {
  slot('toast-close')!.click()
  await vi.waitFor(() => expect(toasts()).toEqual([]))
}

// The parts composed by hand, each with a class. `toasts` is a getter, read while rendering.
const List = defineComponent(() => {
  const manager = useToastManager()
  return () =>
    manager.toasts.map((item) =>
      h(Toast, { key: item.id, toast: item, class: 'mt-7' }, () =>
        h(ToastContent, { class: 'mt-7' }, () => [
          h(ToastTitle, { class: 'mt-7' }),
          h(ToastDescription, { class: 'mt-7' }),
          h(ToastClose, { class: 'mt-7' }),
        ]),
      ),
    )
})

describe('Toast', () => {
  it('Toaster shows an added toast with its parts, data-slots and classes', async () => {
    const manager = createToastManager()
    await render(() => h(Toaster, { toastManager: manager }))
    expect(toasts()).toEqual([])

    await show(manager, { title: 'Saved', description: 'Your changes were saved.' })
    const [root] = toasts()
    expect(root.getAttribute('class')).toBe(styles.toastClassName)
    expect(slot('toast-viewport')!.getAttribute('class')).toBe(styles.toastViewportClassName)
    expect(slot('toast-viewport')!.contains(root)).toBe(true)
    expect(slot('toast-content')!.getAttribute('class')).toBe(styles.toastContentClassName)
    const title = slot('toast-title')!
    expect(title.textContent).toBe('Saved')
    expect(title.getAttribute('class')).toBe(styles.toastTitleClassName)
    expect(title.parentElement!.getAttribute('class')).toBe(styles.toastTextClassName)
    const description = slot('toast-description')!
    expect(description.textContent).toBe('Your changes were saved.')
    expect(description.getAttribute('class')).toBe(styles.toastDescriptionClassName)
  })

  it('renders the close button as a ghost icon-sm Button with a label and a hidden icon', async () => {
    const manager = createToastManager()
    await render(() => h(Toaster, { toastManager: manager }))
    await show(manager, { title: 'Saved' })
    const button = slot('toast-close')!
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('aria-label')).toBe('Close toast')
    expect(button.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.toastCloseClassName),
    )
    expect(button.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it("renders the toast's action as an outline sm Button", async () => {
    const manager = createToastManager()
    await render(() => h(Toaster, { toastManager: manager }))
    await show(manager, { title: 'Saved' })
    expect(slot('toast-action')).toBe(null)
    await show(manager, { title: 'Deleted', actionProps: { children: 'Undo' } })
    await vi.waitFor(() => expect(slot('toast-action')).not.toBe(null))
    const action = slot('toast-action')!
    expect(action.textContent).toBe('Undo')
    expect(action.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.toastActionClassName),
    )
  })

  it.each([
    { type: 'success', iconClass: null },
    { type: 'info', iconClass: null },
    { type: 'warning', iconClass: null },
    { type: 'error', iconClass: styles.toastIconErrorClassName },
    { type: 'loading', iconClass: styles.toastIconLoadingClassName },
  ])('shows the $type icon before the text', async ({ type, iconClass }) => {
    const manager = createToastManager()
    await render(() => h(Toaster, { toastManager: manager }))
    await show(manager, { title: 'Hi', type })
    const icon = slot('toast-icon')!
    expect(icon.getAttribute('class')).toBe(styles.toastIconClassName)
    expect(icon.nextElementSibling!.getAttribute('class')).toBe(styles.toastTextClassName)
    const svg = icon.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('class')).toBe(iconClass)
  })

  it('shows no icon for a toast without a known type', async () => {
    const manager = createToastManager()
    await render(() => h(Toaster, { toastManager: manager }))
    await show(manager, { title: 'Hi', type: 'custom' })
    expect(slot('toast-title')).not.toBe(null)
    expect(slot('toast-icon')).toBe(null)
  })

  it('dismisses a toast from its close button', async () => {
    const manager = createToastManager()
    await render(() => h(Toaster, { toastManager: manager }))
    await show(manager, { title: 'Saved' })
    expect(toasts()).toHaveLength(1)
    await close()
  })

  it('Toaster uses the exported toast manager by default', async () => {
    await render(() => h(Toaster))
    await show(toast, { title: 'From anywhere' })
    expect(slot('toast-title')!.textContent).toBe('From anywhere')
    await close()
  })

  it('merges class last on the parts an app composes itself', async () => {
    const manager = createToastManager()
    await render(() =>
      h(ToastProvider, { toastManager: manager }, () =>
        h(ToastPortal, null, () => h(ToastViewport, { class: 'mt-7' }, () => h(List))),
      ),
    )
    await show(manager, { title: 'Saved', description: 'Done' })
    await nextTick()
    expect(slot('toast-portal')).not.toBe(null)
    for (const [name, className] of [
      ['toast-viewport', styles.toastViewportClassName],
      ['toast', styles.toastClassName],
      ['toast-content', styles.toastContentClassName],
      ['toast-title', styles.toastTitleClassName],
      ['toast-description', styles.toastDescriptionClassName],
      [
        'toast-close',
        cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.toastCloseClassName),
      ],
    ]) {
      expect(slot(name)!.getAttribute('class'), name).toBe(cn(className, 'mt-7'))
    }
  })
})
