import { expect, vi } from 'vitest'

export const label = 'Message'

export const minRows = 2

export const maxRows = 6

export const texts = [
  { name: 'two lines start at two rows', text: 'Hi Ada,\nthe draft is ready.', rows: 2 },
  { name: 'one line starts at minRows', text: 'Hi Ada,', rows: minRows },
  { name: 'eight lines start at maxRows', text: '1\n2\n3\n4\n5\n6\n7\n8', rows: maxRows },
]

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

/**
 * The textarea with `minRows` 2 and `maxRows` 6: its classes (as sets, since Angular writes them
 * one by one), named by the app, holding the text, and `rows` the text's line count clamped to
 * the two.
 */
export async function expectTextareaAutosize(className: string, text: string, rows: number) {
  const textarea = document.querySelector<HTMLTextAreaElement>('[data-slot="textarea-autosize"]')!
  expect(textarea.tagName).toBe('TEXTAREA')
  expect(sorted(textarea.getAttribute('class') ?? '')).toEqual(sorted(className))
  expect(textarea.getAttribute('aria-label')).toBe(label)
  await vi.waitFor(() => expect(textarea.value).toBe(text))
  expect(textarea.getAttribute('rows')).toBe(String(rows))
}
