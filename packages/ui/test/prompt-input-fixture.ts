import { expect, vi } from 'vitest'

export const label = 'Message'

export type PromptInputClassNames = Record<'root' | 'input' | 'submit', string>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

function field() {
  return slot('prompt-input-input') as HTMLTextAreaElement
}

/**
 * The empty composer: a `<form>` around a `<textarea>` named by the app and a submit button that
 * sends but has nothing to send, so it is `aria-disabled` and not natively disabled. Its arrow and
 * its stop square are both in the page; `data-action` decides which shows.
 */
export function expectComposer(classNames: PromptInputClassNames) {
  const root = slot('prompt-input')!
  const input = field()
  const submit = slot('prompt-input-submit')!
  expect(root.tagName).toBe('FORM')
  expect(classesOf(root)).toEqual(sorted(classNames.root))
  expect(root.contains(input)).toBe(true)
  expect(input.tagName).toBe('TEXTAREA')
  expect(classesOf(input)).toEqual(sorted(classNames.input))
  expect(input.getAttribute('aria-label')).toBe(label)
  expect(submit.tagName).toBe('BUTTON')
  expect(classesOf(submit)).toEqual(sorted(classNames.submit))
  expect(submit.getAttribute('data-action')).toBe('send')
  expect(submit.getAttribute('aria-disabled')).toBe('true')
  expect(submit.hasAttribute('disabled')).toBe(false)
  expect(submit.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2)
}

/** Types "Hello" as a key would, and waits for the submit to become available. */
export async function typeMessage(act: (action: () => void) => unknown = (a) => a()) {
  const input = field()
  await act(() => {
    input.focus()
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    setter.call(input, 'Hello')
    input.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'o' }),
    )
  })
  await vi.waitFor(() =>
    expect(slot('prompt-input-submit')!.getAttribute('aria-disabled')).not.toBe('true'),
  )
}

/** Pressing the submit sends the text to `submitAction` and empties the field. */
export async function expectSubmits(
  submitAction: ReturnType<typeof vi.fn>,
  act: (action: () => void) => unknown = (a) => a(),
) {
  await act(() => slot('prompt-input-submit')!.click())
  await vi.waitFor(() => expect(submitAction).toHaveBeenCalledTimes(1))
  expect(submitAction.mock.calls[0][0].text).toBe('Hello')
  await vi.waitFor(() => expect(field().value).toBe(''))
}
