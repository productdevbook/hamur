import { expect, vi } from 'vitest'

export const label = 'Phone number'

export const mask = '(999) 999-9999'

export const defaultValue = '555123'

export type MaskedInputClassNames = Record<'root' | 'input' | 'guide', string>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

/**
 * The composed masked input with `555123` typed: each part's classes (as sets, since Angular
 * writes them one by one), the Input showing `(555) 123` and named by the app, the Guide after it
 * in the Root so the Input's `peer` classes reach it, hidden from assistive technology, its typed
 * span unseen and its remaining span drawing `-____`, and the hidden input holding the raw value.
 */
export async function expectMaskedInput(classNames: MaskedInputClassNames) {
  const root = slot('masked-input')
  expect(classesOf(root)).toEqual(sorted(classNames.root))

  const input = slot('masked-input-input') as HTMLInputElement
  expect(input.tagName).toBe('INPUT')
  expect(classesOf(input)).toEqual(sorted(classNames.input))
  expect(input.getAttribute('aria-label')).toBe(label)
  expect(input.getAttribute('inputmode')).toBe('numeric')
  await vi.waitFor(() => expect(input.value).toBe('(555) 123'))

  const guide = slot('masked-input-guide')
  expect(classesOf(guide)).toEqual(sorted(classNames.guide))
  expect(guide.getAttribute('aria-hidden')).toBe('true')
  expect(input.parentElement).toBe(root)
  expect(input.nextElementSibling).toBe(guide)

  const typed = guide.querySelector<HTMLElement>('[data-typed]')!
  expect(typed.textContent).toBe('(555) 123')
  expect(typed.style.visibility).toBe('hidden')
  expect(guide.querySelector('[data-remaining]')!.textContent).toBe('-____')

  const hidden = root.lastElementChild as HTMLInputElement
  expect(hidden.getAttribute('aria-hidden')).toBe('true')
  expect(hidden.value).toBe(defaultValue)
}

/** Typing `4` after `(555) 123` writes `(555) 123-4`, and the Guide's template draws `___`. */
export async function expectTypingMovesGuide(type: (action: () => void) => unknown = (a) => a()) {
  const input = slot('masked-input-input') as HTMLInputElement
  const guide = slot('masked-input-guide')
  await vi.waitFor(() => expect(input.value).toBe('(555) 123'))
  expect(guide.querySelector('[data-remaining]')!.textContent).toBe('-____')
  const event = new InputEvent('beforeinput', {
    bubbles: true,
    cancelable: true,
    inputType: 'insertText',
    data: '4',
  })
  await type(() => {
    input.focus()
    input.setSelectionRange(9, 9)
    input.dispatchEvent(event)
  })
  expect(event.defaultPrevented).toBe(true)
  await vi.waitFor(() => expect(input.value).toBe('(555) 123-4'))
  await vi.waitFor(() => expect(guide.querySelector('[data-remaining]')!.textContent).toBe('___'))
  expect(guide.querySelector('[data-typed]')!.textContent).toBe('(555) 123-4')
}
