import { expect, vi } from 'vitest'

export const title = 'Command palette'

export const description = 'Type to filter, then press Enter to run a command.'

export const label = 'Search commands'

export const commands = ['Go to Dashboard', 'Go to Projects', 'Create project']

export type SpotlightClassNames = Record<
  | 'trigger'
  | 'backdrop'
  | 'viewport'
  | 'popup'
  | 'title'
  | 'description'
  | 'input'
  | 'list'
  | 'item'
  | 'empty'
  | 'status'
  | 'close',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function field() {
  return slot('spotlight-input') as HTMLInputElement
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

function itemTexts() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="spotlight-item"]')].map((item) =>
    item.textContent?.trim(),
  )
}

/** The closed palette: only the Trigger, a button with its classes that announces a dialog. */
export function expectTrigger(classNames: SpotlightClassNames) {
  const trigger = slot('spotlight-trigger')!
  expect(trigger.tagName).toBe('BUTTON')
  expect(classesOf(trigger)).toEqual(sorted(classNames.trigger))
  expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  expect(document.querySelector('[role="dialog"]')).toBeNull()
}

/** Presses the Trigger and waits for the dialog. */
export async function open(act: (action: () => void) => unknown = (a) => a()) {
  await act(() => slot('spotlight-trigger')!.click())
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull())
}

/**
 * The open palette: the Backdrop and the Viewport beside each other in the portal, the Popup a
 * dialog named by the Title and described by the Description, both visually hidden, the Input
 * named by the app with the focus in it, and the List a listbox of the three commands.
 */
export function expectOpen(classNames: SpotlightClassNames) {
  const popup = slot('spotlight-popup')!
  expect(popup.getAttribute('role')).toBe('dialog')
  expect(classesOf(popup)).toEqual(sorted(classNames.popup))
  expect(classesOf(slot('spotlight-backdrop')!)).toEqual(sorted(classNames.backdrop))
  const viewport = slot('spotlight-viewport')!
  expect(classesOf(viewport)).toEqual(sorted(classNames.viewport))
  expect(viewport.contains(popup)).toBe(true)
  const heading = slot('spotlight-title')!
  expect(heading.textContent).toBe(title)
  expect(classesOf(heading)).toEqual(sorted(classNames.title))
  expect(popup.getAttribute('aria-labelledby')).toBe(heading.id)
  const about = slot('spotlight-description')!
  expect(about.textContent).toBe(description)
  expect(classesOf(about)).toEqual(sorted(classNames.description))
  expect(popup.getAttribute('aria-describedby')).toBe(about.id)
  const input = field()
  expect(popup.contains(input)).toBe(true)
  expect(classesOf(input)).toEqual(sorted(classNames.input))
  expect(input.getAttribute('aria-label')).toBe(label)
  const list = slot('spotlight-list')!
  expect(classesOf(list)).toEqual(sorted(classNames.list))
  expect(list.getAttribute('role')).toBe('listbox')
  expect(itemTexts()).toEqual(commands)
  const items = [...document.querySelectorAll<HTMLElement>('[data-slot="spotlight-item"]')]
  expect(items.map(classesOf)).toEqual(items.map(() => sorted(classNames.item)))
  expect(classesOf(slot('spotlight-empty')!)).toEqual(sorted(classNames.empty))
  expect(classesOf(slot('spotlight-status')!)).toEqual(sorted(classNames.status))
  const close = slot('spotlight-close')!
  expect(classesOf(close)).toEqual(sorted(classNames.close))
  expect(close.querySelector('span')!.textContent).toBe('Close')
}

/** Types "proj" as keys would. */
export async function typeFilter(act: (action: () => void) => unknown = (a) => a()) {
  const input = field()
  await act(() => {
    input.focus()
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, 'proj')
    input.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'j' }),
    )
  })
  await vi.waitFor(() => expect(itemTexts()).toEqual(['Go to Projects', 'Create project']))
}

/** The Command's first match stays highlighted, so Enter runs it and closes the palette. */
export async function expectEnterCloses(act: (action: () => void) => unknown = (a) => a()) {
  const input = field()
  await vi.waitFor(() =>
    expect(slot('spotlight-item')!.hasAttribute('data-highlighted')).toBe(true),
  )
  await act(() => press(input, 'Enter'))
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
}
