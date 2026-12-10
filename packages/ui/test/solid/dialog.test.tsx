import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../solid/dialog.tsx'
import { dialogContentClassName, dialogOverlayClassName } from '../../styles/dialog.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { showCloseButton?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger>Edit profile</DialogTrigger>
      <DialogContent class="sm:max-w-sm" showCloseButton={props.showCloseButton}>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Make changes to your profile.</DialogDescription>
        </DialogHeader>
        <input aria-label="Name" />
        <DialogFooter showCloseButton>
          <DialogClose>Cancel</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

async function open() {
  await render(() => <Example />)
  const trigger = slot('dialog-trigger')!
  await interact(() => trigger.click())
  return trigger
}

function pressEscape() {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
}

describe('Dialog', () => {
  it('renders nothing but the trigger while closed', async () => {
    await render(() => <Example />)
    expect(slot('dialog-trigger')!.getAttribute('aria-expanded')).toBe('false')
    expect(slot('dialog-content')).toBe(null)
    expect(slot('dialog-overlay')).toBe(null)
  })

  it('gives every part its data-slot', async () => {
    await open()
    for (const name of [
      'dialog-trigger',
      'dialog-portal',
      'dialog-overlay',
      'dialog-content',
      'dialog-header',
      'dialog-title',
      'dialog-description',
      'dialog-footer',
      'dialog-close',
    ]) {
      expect(slot(name), name).not.toBe(null)
    }
  })

  it('sets data-open on the popup and the backdrop when opened', async () => {
    const trigger = await open()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('dialog-content')!.hasAttribute('data-open')).toBe(true)
    expect(slot('dialog-overlay')!.hasAttribute('data-open')).toBe(true)
    expect(slot('dialog-content')!.getAttribute('role')).toBe('dialog')
  })

  it('labels the popup with the title and the description', async () => {
    await open()
    const popup = slot('dialog-content')!
    expect(popup.getAttribute('aria-labelledby')).toBe(slot('dialog-title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(slot('dialog-description')!.id)
  })

  it('styles the popup and the backdrop with the shared classes, class last', async () => {
    await open()
    const popup = slot('dialog-content')!
    expect(popup.classList).toContain('data-open:zoom-in-95')
    expect(popup.classList).toContain('sm:max-w-sm')
    expect(popup.classList).not.toContain('sm:max-w-md')
    expect(slot('dialog-overlay')!.className).toBe(dialogOverlayClassName)
    expect(dialogContentClassName).toContain('sm:max-w-md')
  })

  it('has a corner close button named "Close" with a hidden icon', async () => {
    await open()
    const close = slot('dialog-content')!.querySelector<HTMLElement>(
      ':scope > [data-slot="dialog-close"]',
    )!
    expect(close.tagName).toBe('BUTTON')
    expect(close.hasAttribute('aria-label')).toBe(false)
    expect(close.textContent!.trim()).toBe('Close')
    expect(close.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(close.classList).toContain('size-8')
    expect(close.classList).toContain('absolute')
  })

  it('leaves the corner close button out with showCloseButton={false}', async () => {
    await render(() => <Example showCloseButton={false} />)
    await interact(() => slot('dialog-trigger')!.click())
    const popup = slot('dialog-content')!
    expect(popup.querySelector(':scope > [data-slot="dialog-close"]')).toBe(null)
  })

  it('moves focus into the popup on open and back to the trigger on Escape', async () => {
    await render(() => <Example />)
    const trigger = slot('dialog-trigger')!
    trigger.focus()
    expect(document.activeElement).toBe(trigger)
    await interact(() => trigger.click())
    await vi.waitFor(() =>
      expect(slot('dialog-content')!.contains(document.activeElement)).toBe(true),
    )

    await interact(pressEscape)
    expect(slot('dialog-content')).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('closes from the corner close button and from the footer close button', async () => {
    await open()
    const corner = slot('dialog-content')!.querySelector<HTMLElement>(
      ':scope > [data-slot="dialog-close"]',
    )!
    await interact(() => corner.click())
    expect(slot('dialog-content')).toBe(null)

    await interact(() => slot('dialog-trigger')!.click())
    const footerClose = [...slot('dialog-footer')!.querySelectorAll('button')].find(
      (button) => button.textContent === 'Close',
    )!
    expect(footerClose.classList).toContain('border-border')
    await interact(() => footerClose.click())
    expect(slot('dialog-content')).toBe(null)
  })
})
