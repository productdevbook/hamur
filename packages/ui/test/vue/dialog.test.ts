import '@testing-library/jest-dom/vitest'
import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import {
  dialogContentClassName,
  dialogContentCloseClassName,
  dialogDescriptionClassName,
  dialogFooterClassName,
  dialogHeaderClassName,
  dialogOverlayClassName,
  dialogTitleClassName,
} from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../vue/dialog'
import { mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

interface Options {
  root?: Record<string, unknown>
  content?: Record<string, unknown>
  footer?: Record<string, unknown>
}

function renderDialog({ root = {}, content = {}, footer = {} }: Options = {}) {
  return mount(() =>
    h(Dialog, root, () => [
      h(DialogTrigger, { 'data-testid': 'trigger' }, () => 'Open'),
      h(DialogContent, { 'data-testid': 'content', ...content }, () => [
        h(DialogHeader, { 'data-testid': 'header' }, () => [
          h(DialogTitle, null, () => 'Edit profile'),
          h(DialogDescription, null, () => 'Make changes to your profile.'),
        ]),
        h(DialogFooter, { 'data-testid': 'footer', ...footer }, () =>
          h(DialogClose, { 'data-testid': 'cancel' }, () => 'Cancel'),
        ),
      ]),
    ]),
  )
}

const query = (selector: string) => document.querySelector<HTMLElement>(selector)
const get = (selector: string) => {
  const element = query(selector)
  expect(element).not.toBeNull()
  return element!
}

async function open() {
  const trigger = get('[data-testid="trigger"]')
  trigger.focus()
  trigger.click()
  await vi.waitFor(() => get('[data-slot="dialog-content"]'))
  await nextTick()
  return trigger
}

describe('Dialog', () => {
  it('renders the trigger with data-slot and no popup while closed', async () => {
    renderDialog()
    await nextTick()
    const trigger = get('[data-testid="trigger"]')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger).toHaveAttribute('data-slot', 'dialog-trigger')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(query('[data-slot="dialog-content"]')).toBeNull()
  })

  it('opens from the trigger with the parts, their data-slot and classes', async () => {
    renderDialog()
    const trigger = await open()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const content = get('[data-slot="dialog-content"]')
    expect(content).toHaveAttribute('data-testid', 'content')
    expect(content).toHaveAttribute('role', 'dialog')
    expect(content).toHaveAttribute('data-open', '')
    expect(content.className).toBe(dialogContentClassName)

    const portal = get('[data-slot="dialog-portal"]')
    expect(portal).toContainElement(content)
    const overlay = get('[data-slot="dialog-overlay"]')
    expect(portal).toContainElement(overlay)
    expect(overlay).toHaveAttribute('data-open', '')
    expect(overlay.className).toBe(dialogOverlayClassName)

    const title = get('[data-slot="dialog-title"]')
    expect(title.tagName).toBe('H2')
    expect(title.className).toBe(dialogTitleClassName)
    expect(content).toHaveAttribute('aria-labelledby', title.id)
    const description = get('[data-slot="dialog-description"]')
    expect(description.tagName).toBe('P')
    expect(description.className).toBe(dialogDescriptionClassName)
    expect(content).toHaveAttribute('aria-describedby', description.id)

    expect(get('[data-slot="dialog-header"]')).toHaveAttribute('data-testid', 'header')
    expect(get('[data-slot="dialog-header"]').className).toBe(dialogHeaderClassName)
    expect(get('[data-slot="dialog-footer"]').className).toBe(dialogFooterClassName)
  })

  it('renders open and closed without a Vue warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderDialog({ footer: { showCloseButton: true } })
    await open()
    get('[data-testid="cancel"]').click()
    await vi.waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    expect(warn).not.toHaveBeenCalled()
  })

  it('renders the corner close button as a ghost icon Button with a hidden label', async () => {
    renderDialog()
    await open()
    const content = get('[data-slot="dialog-content"]')
    const close = content.querySelector<HTMLElement>(':scope > [data-slot="dialog-close"]')!
    expect(close).not.toBeNull()
    expect(close.tagName).toBe('BUTTON')
    expect(close.className).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), dialogContentCloseClassName),
    )
    expect(close.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(close.querySelector('span')).toHaveClass('sr-only')
    expect(close).toHaveTextContent('Close')
  })

  it('leaves the corner close button out with showCloseButton false', async () => {
    renderDialog({ content: { showCloseButton: false } })
    await open()
    const content = get('[data-slot="dialog-content"]')
    expect(content.querySelector(':scope > [data-slot="dialog-close"]')).toBeNull()
  })

  it('adds an outline close Button to the footer with showCloseButton', async () => {
    renderDialog({ footer: { showCloseButton: true } })
    await open()
    const footer = get('[data-slot="dialog-footer"]')
    const close = footer.lastElementChild as HTMLElement
    expect(close).toHaveTextContent('Close')
    expect(close).toHaveAttribute('data-slot', 'button')
    expect(close.className).toBe(cn(buttonVariants({ variant: 'outline' })))
    close.click()
    await vi.waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
  })

  it('merges a class on the content with cn', async () => {
    renderDialog({ content: { class: 'sm:max-w-sm p-4' } })
    await open()
    const content = get('[data-slot="dialog-content"]')
    expect(content).toHaveClass('sm:max-w-sm', 'p-4', 'fixed')
    expect(content).not.toHaveClass('sm:max-w-md', 'p-6')
  })

  it('moves focus into the popup and back to the trigger when the close button closes it', async () => {
    renderDialog()
    const trigger = await open()
    const content = get('[data-slot="dialog-content"]')
    await vi.waitFor(() => expect(content).toContainElement(document.activeElement as HTMLElement))

    get('[data-testid="cancel"]').click()
    await vi.waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    await vi.waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    renderDialog()
    const trigger = await open()
    const content = get('[data-slot="dialog-content"]')
    await vi.waitFor(() => expect(content).toContainElement(document.activeElement as HTMLElement))
    expect(trigger).not.toHaveFocus()
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    await vi.waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await vi.waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes from the corner close button and reports the change', async () => {
    const onOpenChange = vi.fn()
    renderDialog({ root: { onOpenChange } })
    await open()
    expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything())
    get('[data-slot="dialog-content"] > [data-slot="dialog-close"]').click()
    await vi.waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
  })

  it('follows v-model:open', async () => {
    const isOpen = shallowRef(false)
    mount(() =>
      h(
        Dialog,
        {
          open: isOpen.value,
          'onUpdate:open': (value: boolean) => {
            isOpen.value = value
          },
        },
        () => [
          h(DialogTrigger, null, () => 'Open'),
          h(DialogContent, null, () => h(DialogTitle, null, () => 'Title')),
        ],
      ),
    )
    await nextTick()
    expect(query('[data-slot="dialog-content"]')).toBeNull()
    isOpen.value = true
    await vi.waitFor(() => get('[data-slot="dialog-content"]'))
    get('[data-slot="dialog-content"] > [data-slot="dialog-close"]').click()
    await vi.waitFor(() => expect(isOpen.value).toBe(false))
    await vi.waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    get('[data-slot="dialog-trigger"]').click()
    await vi.waitFor(() => expect(isOpen.value).toBe(true))
  })
})
