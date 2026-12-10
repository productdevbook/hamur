import { expect, vi } from 'vitest'

export const label = 'Comment'

export const listLabel = 'People'

export const people = ['Alice', 'Alan', 'Bob']

export type MentionInputClassNames = Record<
  'input' | 'positioner' | 'popup' | 'list' | 'item' | 'empty',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function field() {
  return slot('mention-input-input') as HTMLTextAreaElement
}

/**
 * The closed field: a `<textarea>` with the Input's classes (as sets, since Angular writes them one
 * by one), named by the app, that announces a listbox popup; no popup is mounted yet.
 */
export function expectField(classNames: MentionInputClassNames) {
  const textarea = field()
  expect(textarea.tagName).toBe('TEXTAREA')
  expect(classesOf(textarea)).toEqual(sorted(classNames.input))
  expect(textarea.getAttribute('aria-label')).toBe(label)
  expect(textarea.getAttribute('aria-autocomplete')).toBe('list')
  expect(textarea.getAttribute('aria-haspopup')).toBe('listbox')
  expect(document.querySelector('[role="listbox"]')).toBeNull()
}

/** Types "Hi @al" as the last key of it would: the text, the caret after it, an `insertText`. */
export async function typeQuery(act: (action: () => void) => unknown = (a) => a()) {
  const textarea = field()
  await act(() => {
    textarea.focus()
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    setter.call(textarea, 'Hi @al')
    textarea.setSelectionRange(6, 6)
    textarea.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'l' }),
    )
  })
  await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull())
}

/**
 * The open popup after "Hi @al": the Positioner around the Popup around the List and the Empty,
 * each with its classes; the List a listbox named by the app holding the two people who match,
 * Alice highlighted and the field's active descendant.
 */
export function expectPopup(classNames: MentionInputClassNames) {
  const positioner = slot('mention-input-positioner')!
  const popup = slot('mention-input-popup')!
  const list = slot('mention-input-list')!
  const empty = slot('mention-input-empty')!
  expect(classesOf(positioner)).toEqual(sorted(classNames.positioner))
  expect(classesOf(popup)).toEqual(sorted(classNames.popup))
  expect(classesOf(list)).toEqual(sorted(classNames.list))
  expect(classesOf(empty)).toEqual(sorted(classNames.empty))
  expect(popup.parentElement).toBe(positioner)
  expect(popup.contains(list)).toBe(true)
  expect(list.getAttribute('role')).toBe('listbox')
  expect(list.getAttribute('aria-label')).toBe(listLabel)
  const items = [...document.querySelectorAll<HTMLElement>('[data-slot="mention-input-item"]')]
  expect(items.map((item) => item.textContent?.trim())).toEqual(['Alice', 'Alan'])
  expect(items.map(classesOf)).toEqual(items.map(() => sorted(classNames.item)))
  expect(items.map((item) => item.getAttribute('role'))).toEqual(['option', 'option'])
  expect(items.map((item) => item.hasAttribute('data-highlighted'))).toEqual([true, false])
  expect(field().getAttribute('aria-activedescendant')).toBe(items[0].id)
}

/** Enter inserts the highlighted person with the trigger and a space, and closes the popup. */
export async function expectEnterInserts(act: (action: () => void) => unknown = (a) => a()) {
  const textarea = field()
  await act(() => {
    textarea.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
  })
  await vi.waitFor(() => expect(textarea.value).toBe('Hi @Alice '))
  await vi.waitFor(() => expect(textarea.hasAttribute('aria-activedescendant')).toBe(false))
  expect(textarea.selectionStart).toBe('Hi @Alice '.length)
}
