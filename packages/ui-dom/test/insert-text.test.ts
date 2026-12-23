// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { insertText } from '../src/insert-text'

const isJSDOM = /jsdom/.test(navigator.userAgent)

function field(value: string, tag: 'textarea' | 'input' = 'textarea') {
  const element = document.createElement(tag)
  element.value = value
  document.body.append(element)
  const events: InputEvent[] = []
  element.addEventListener('input', (event) => events.push(event as InputEvent))
  return { element, events }
}

describe('insertText', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it.each(['textarea', 'input'] as const)('types at the caret of a %s and focuses it', (tag) => {
    const { element, events } = field('ac', tag)
    expect(document.activeElement).not.toBe(element)
    insertText(element, 'b', 1, 1)
    expect(document.activeElement).toBe(element)
    expect(element.value).toBe('abc')
    expect(element.selectionStart).toBe(2)
    expect(element.selectionEnd).toBe(2)
    expect(events.map((event) => event.inputType)).toEqual(['insertText'])
  })

  it('replaces the range', () => {
    const { element, events } = field('hello world')
    insertText(element, 'there', 6, 11)
    expect(element.value).toBe('hello there')
    expect(events).toHaveLength(1)
  })

  it('deletes the range for an empty text, and nothing when it is empty', () => {
    const { element, events } = field('hello world')
    insertText(element, '', 5, 5)
    expect(element.value).toBe('hello world')
    expect(events).toHaveLength(0)
    insertText(element, '', 5, 11)
    expect(element.value).toBe('hello')
    expect(events).toHaveLength(1)
  })

  it.runIf(isJSDOM)('writes the input type it is given where the browser cannot type', () => {
    const { element, events } = field('a')
    insertText(element, 'b', 1, 1, 'insertReplacementText')
    expect(element.value).toBe('ab')
    expect(events[0]).toMatchObject({ inputType: 'insertReplacementText', data: 'b' })
  })

  it.skipIf(isJSDOM)('is taken back by undo, text with line breaks too', () => {
    const { element } = field('')
    element.focus()
    document.execCommand('insertText', false, 'Dear')
    insertText(element, ' all,\n\nthank you', 4, 4)
    expect(element.value).toBe('Dear all,\n\nthank you')
    document.execCommand('undo')
    expect(element.value).toBe('Dear')
  })
})
