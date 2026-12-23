// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { loadInlineCompletion, press, renderInlineCompletion } from './inline-completion-fixture'
import type { Loaded } from './inline-completion-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)
const frames = async (count = 3) => {
  for (let index = 0; index < count; index += 1) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  }
}

const LONG = 'The quick brown fox jumps over the lazy dog and then it goes on for a while hel'
const HEBREW = 'שלום עולם זה טקסט ארוך מאוד שנשבר על כמה שורות'
const FIELD = 'width:180px;margin:0;resize:none;font:16px sans-serif;'

type Position = { offset: number; offsetNode: Node } | null
const reader = document as Document & {
  caretPositionFromPoint?: (x: number, y: number) => Position
}
const canRead = typeof reader.caretPositionFromPoint === 'function'

const offsetAt = (input: Element, x: number, y: number) => {
  const position = reader.caretPositionFromPoint!(x, y)
  return position?.offsetNode === input ? position.offset : null
}

describe.skipIf(isJSDOM)('Inline Completion layout', () => {
  let s: Loaded
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await loadInlineCompletion(loadKernel)
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup()
    document.body.innerHTML = ''
  })

  const render = async (
    value: string,
    suggestion: string,
    { css = '', ...more }: Parameters<typeof renderInlineCompletion>[2] = {},
  ) => {
    const actionsRef: { current: any } = { current: null }
    const rendered = renderInlineCompletion(
      s,
      { actionsRef, suggestionAction: () => suggestion },
      { value, css: FIELD + css, ...more },
    )
    cleanups.push(rendered.unmount)
    rendered.element.style.padding = '9px'
    rendered.element.style.border = '4px solid'
    rendered.input.focus()
    rendered.input.setSelectionRange(value.length, value.length)
    rendered.input.scrollTop = rendered.input.scrollHeight
    await frames()
    const height = rendered.input.offsetHeight
    actionsRef.current.request()
    await frames()
    expect(rendered.ghost.textContent).toBe(suggestion)
    return { ...rendered, height, actionsRef }
  }
  const glyph = (ghost: Element, index: number) => {
    const range = document.createRange()
    range.setStart(ghost.lastChild!, index)
    range.setEnd(ghost.lastChild!, index + 1)
    return range.getBoundingClientRect()
  }

  it.skipIf(!canRead).each([
    { name: 'plain text', value: 'hel', css: '' },
    { name: 'wrapped text', value: LONG, css: '' },
    {
      name: 'a border and padding',
      value: LONG,
      css: 'box-sizing:border-box;border:3px solid;padding:7px 11px;',
    },
    {
      name: 'a content box',
      value: LONG,
      css: 'box-sizing:content-box;border:3px solid;padding:7px 11px;',
    },
    {
      name: 'letter spacing and a line height',
      value: LONG,
      css: 'letter-spacing:1.3px;word-spacing:3px;line-height:27px;',
    },
    {
      name: 'a normal line height',
      value: LONG,
      css: 'line-height:normal;font:italic 17px serif;',
    },
    { name: 'text aligned to the start in rtl', value: HEBREW, css: 'direction:rtl;', rtl: true },
    { name: 'a scrolled field', value: LONG, css: 'padding:5px;', field: { maxRows: 2 } },
    {
      name: 'a scrolled border box',
      value: LONG,
      css: 'box-sizing:border-box;padding:5px;border:2px solid;',
      field: { maxRows: 2 },
    },
    {
      name: 'a single line',
      value: 'hel',
      css: 'height:50px;padding:3px 8px;',
      tag: 'input' as const,
    },
  ])('puts the text where the field will have it: $name', async ({ value, rtl, ...more }) => {
    const suggestion = rtl ? ' אבג' : 'p'
    const index = suggestion.length - 1
    const { ghost, input } = await render(value, suggestion, more)
    const rect = glyph(ghost, index)
    const field = input.getBoundingClientRect()
    expect(rect.width).toBeGreaterThan(2)
    expect(rect.top).toBeGreaterThan(field.top - 1)
    expect(rect.bottom).toBeLessThan(field.bottom + 1)
    const { scrollTop } = input
    press(input, 'Tab')
    expect(input.value).toBe(value + suggestion)
    input.scrollTop = scrollTop
    await frames()
    const y = rect.top + rect.height / 2
    const at = (share: number) =>
      offsetAt(input, rtl ? rect.right - rect.width * share : rect.left + rect.width * share, y)
    expect(at(0.2)).toBe(value.length + index)
    expect(at(0.8)).toBe(value.length + index + 1)
  })

  it.skipIf(!canRead)('keeps the place of the lines after the first', async () => {
    const suggestion = 'p and some more words that go on over the lines'
    const { ghost, input } = await render('hel', suggestion)
    const places = Array.from(suggestion, (_, index) => glyph(ghost, index))
    press(input, 'Tab')
    await frames()
    const lines = new Set(places.map((rect) => Math.round(rect.top)))
    expect(lines.size).toBeGreaterThan(1)
    const wrong = places.flatMap((rect, index) => {
      if (suggestion[index] === ' ') return []
      const found = offsetAt(input, rect.left + rect.width * 0.2, rect.top + rect.height / 2)
      return found === 3 + index ? [] : [{ index, found }]
    })
    expect(wrong).toEqual([])
  })

  it('moves the rest of a word that does not fit to the next line whole', async () => {
    const { element, ghost, input } = await render('aaaaaaaaaaaaaaaaaaa', 'WWWWWW next')
    const caret = Number.parseFloat(element.style.getPropertyValue('--inline-completion-caret-x'))
    const field = input.getBoundingClientRect()
    expect(caret + glyph(ghost, 0).width * 6).toBeGreaterThan(field.width)
    expect(glyph(ghost, 0).top).toBeGreaterThan(field.top + 15)
    expect(glyph(ghost, 0).top).toBeCloseTo(glyph(ghost, 5).top, 0)
    expect(glyph(ghost, 0).left).toBeLessThan(field.left + 10)
  })

  it('writes the place of the caret on the Root, and removes it', async () => {
    const { element, ghost, input } = await render('hel', 'p')
    const read = (name: string) =>
      element.style.getPropertyValue(`--inline-completion-caret-${name}`)
    const box = element.getBoundingClientRect()
    const rect = glyph(ghost, 0)
    expect(Number.parseFloat(read('x'))).toBeCloseTo(rect.left - box.left - 4, 0)
    expect(Number.parseFloat(read('y'))).toBeCloseTo(rect.top - box.top - 4, 0)
    expect(Number.parseFloat(read('height'))).toBeGreaterThan(10)
    press(input, 'Escape')
    expect(read('x')).toBe('')
    expect(ghost.getBoundingClientRect().height).toBe(0)
  })

  it.each([
    { path: 'by the browser', css: '' },
    { path: 'by a copy', css: 'width:auto;' },
  ])('grows a field sized $path for the suggestion, and gives the room back', async ({ css }) => {
    const { ghost, height, input } = await render(
      'hel',
      'p and some more words that go on over the lines of the field and then some more again',
      { css },
    )
    expect(input.offsetHeight).toBeGreaterThan(height + 15)
    const last = glyph(ghost, ghost.textContent!.length - 1)
    expect(last.bottom).toBeLessThan(input.getBoundingClientRect().bottom + 1)
    press(input, 'Escape')
    await frames()
    expect(input.offsetHeight).toBe(height)
  })

  it('grows no further than `maxRows`, and clips the text at the field', async () => {
    const { ghost, input } = await render('hel', 'p\nq\nr\ns\nt', { field: { maxRows: 2 } })
    expect(input.offsetHeight).toBeLessThan(60)
    expect(ghost.getBoundingClientRect().bottom).toBeLessThan(
      input.getBoundingClientRect().bottom + 1,
    )
  })

  it('follows a font size that changes and a field that scrolls', async () => {
    const { ghost, input } = await render(LONG, 'p', { field: { maxRows: 3 } })
    const before = glyph(ghost, 0)
    input.scrollTop -= 10
    await frames()
    expect(glyph(ghost, 0).top).toBeCloseTo(before.top + 10, 0)
    const { height } = glyph(ghost, 0)
    input.style.fontSize = '24px'
    input.style.width = '240px'
    await frames(5)
    expect(glyph(ghost, 0).height).toBeGreaterThan(height + 5)
  })

  it('follows a class that changes the font of a field that keeps its size', async () => {
    const sheet = document.createElement('style')
    sheet.textContent = '.large { font-size: 30px !important }'
    document.head.append(sheet)
    cleanups.push(() => sheet.remove())
    const { element, ghost, input } = await render('hel', 'p', {
      css: 'height:50px;',
      tag: 'input',
    })
    const caret = () =>
      Number.parseFloat(element.style.getPropertyValue('--inline-completion-caret-x'))
    const before = { caret: caret(), glyph: glyph(ghost, 0).width, width: input.offsetWidth }
    input.classList.add('large')
    await frames()
    expect(input.offsetWidth).toBe(before.width)
    expect(glyph(ghost, 0).width).toBeGreaterThan(before.glyph * 1.5)
    expect(caret()).toBeGreaterThan(before.caret * 1.5)
  })

  it('takes back only what was accepted', async () => {
    const { actionsRef, input } = await render('Dear', ' all')
    press(input, 'Escape')
    document.execCommand('insertText', false, ' friends')
    actionsRef.current.request()
    press(input, 'Tab')
    expect(input.value).toBe('Dear friends all')
    document.execCommand('undo')
    expect(input.value).toBe('Dear friends')
  })
})
