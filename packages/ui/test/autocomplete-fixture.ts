import { expect, vi } from 'vitest'

export const label = 'Tag'

export const listLabel = 'Tags'

export const tags = ['feature', 'fix', 'bug', 'docs']

export type AutocompleteClassNames = Record<
  'inputGroup' | 'input' | 'trigger' | 'clear' | 'positioner' | 'popup' | 'list' | 'item' | 'empty',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function field() {
  return slot('autocomplete-input') as HTMLInputElement
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

/**
 * The closed field: an `<input>` with the Input's classes in the Input Group, named by the app,
 * that announces a list; the Trigger is a ghost icon button with a hidden name; no popup is
 * mounted yet.
 */
export function expectField(classNames: AutocompleteClassNames) {
  const group = slot('autocomplete-input-group')!
  const input = field()
  expect(classesOf(group)).toEqual(sorted(classNames.inputGroup))
  expect(input.tagName).toBe('INPUT')
  expect(group.contains(input)).toBe(true)
  expect(classesOf(input)).toEqual(sorted(classNames.input))
  expect(input.getAttribute('aria-label')).toBe(label)
  expect(input.getAttribute('aria-autocomplete')).toBe('list')
  expect(document.querySelector('[role="listbox"]')).toBeNull()
  const trigger = slot('autocomplete-trigger')!
  expect(trigger.tagName).toBe('BUTTON')
  expect(classesOf(trigger)).toEqual(sorted(classNames.trigger))
  expect(trigger.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  expect(trigger.querySelector('span')!.textContent).toBe('Show suggestions')
}

/** Types "f" as a key would: the text, an `insertText` input event. */
export async function typeQuery(act: (action: () => void) => unknown = (a) => a()) {
  const input = field()
  await act(() => {
    input.focus()
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, 'f')
    input.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'f' }),
    )
  })
  await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull())
}

/**
 * The open popup after "f": the Positioner around the Popup around the List and the Empty, each
 * with its classes; the List a listbox named by the app holding the two tags that match, none
 * highlighted yet; the Clear shown now that the field has text.
 */
export function expectPopup(classNames: AutocompleteClassNames) {
  const positioner = slot('autocomplete-positioner')!
  const popup = slot('autocomplete-popup')!
  const list = slot('autocomplete-list')!
  const empty = slot('autocomplete-empty')!
  expect(classesOf(positioner)).toEqual(sorted(classNames.positioner))
  expect(classesOf(popup)).toEqual(sorted(classNames.popup))
  expect(classesOf(list)).toEqual(sorted(classNames.list))
  expect(classesOf(empty)).toEqual(sorted(classNames.empty))
  expect(popup.parentElement).toBe(positioner)
  expect(popup.contains(list)).toBe(true)
  expect(list.getAttribute('role')).toBe('listbox')
  expect(list.getAttribute('aria-label')).toBe(listLabel)
  const items = [...document.querySelectorAll<HTMLElement>('[data-slot="autocomplete-item"]')]
  expect(items.map((item) => item.textContent?.trim())).toEqual(['feature', 'fix'])
  expect(items.map(classesOf)).toEqual(items.map(() => sorted(classNames.item)))
  expect(items.map((item) => item.getAttribute('role'))).toEqual(['option', 'option'])
  expect(items.map((item) => item.hasAttribute('data-highlighted'))).toEqual([false, false])
  const clear = slot('autocomplete-clear')!
  expect(classesOf(clear)).toEqual(sorted(classNames.clear))
  expect(clear.querySelector('span')!.textContent).toBe('Clear')
}

/** ArrowDown highlights the first tag; Enter puts it in the field and closes the popup. */
export async function expectEnterFills(act: (action: () => void) => unknown = (a) => a()) {
  const input = field()
  await act(() => press(input, 'ArrowDown'))
  await vi.waitFor(() =>
    expect(slot('autocomplete-item')!.hasAttribute('data-highlighted')).toBe(true),
  )
  await act(() => press(input, 'Enter'))
  await vi.waitFor(() => expect(input.value).toBe('feature'))
  await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).toBeNull())
}
