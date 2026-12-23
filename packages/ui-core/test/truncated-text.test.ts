import { describe, expect, it } from 'vitest'
import {
  canTruncateText,
  getTruncatedTextLines,
  getTruncatedTextStyle,
  isBlockOverflowing,
  isInlineOverflowing,
  splitTruncatedText,
} from '../src/truncated-text'

describe('isInlineOverflowing', () => {
  const measure = (textSize: number, contentSize: number, scrollSize = 100, clientSize = 100) =>
    isInlineOverflowing({ textSize, contentSize, scrollSize, clientSize })

  it.each([
    { name: 'text that fits', text: 90, content: 100, cut: false },
    { name: 'text as wide as its box', text: 100, content: 100, cut: false },
    { name: 'a difference inside the tolerance', text: 100.005, content: 100, cut: false },
    { name: 'a cut of one layout unit', text: 100 + 1 / 64, content: 100, cut: true },
    { name: 'a sub-pixel cut the integer sizes hide', text: 100.4, content: 100, cut: true },
    { name: 'text far wider than its box', text: 300, content: 100, cut: true },
  ])('is $cut for $name', ({ text, content, cut }) => {
    expect(measure(text, content)).toBe(cut)
  })

  it('does not read a cut from integer sizes one apart', () => {
    expect(measure(99.6, 99.6, 101, 100)).toBe(false)
    expect(measure(99.6, 99.6, 102, 100)).toBe(true)
  })
})

describe('isBlockOverflowing', () => {
  it.each([
    { name: 'text that fits', scroll: 40, client: 40, line: 20, cut: false },
    { name: 'a font taller than its line', scroll: 44, client: 40, line: 20, cut: false },
    { name: 'one hidden line', scroll: 60, client: 40, line: 20, cut: true },
    { name: 'a hidden line with no known line height', scroll: 42, client: 40, line: 0, cut: true },
    { name: 'a rounding difference', scroll: 41, client: 40, line: 0, cut: false },
    { name: 'an element with no box', scroll: 0, client: 0, line: 20, cut: false },
  ])('is $cut for $name', ({ scroll, client, line, cut }) => {
    expect(isBlockOverflowing({ scrollSize: scroll, clientSize: client, lineHeight: line })).toBe(
      cut,
    )
  })
})

describe('splitTruncatedText', () => {
  it.each([
    {
      name: 'the last eight characters',
      text: 'src/components/Button.tsx',
      count: undefined,
      end: 'tton.tsx',
    },
    { name: 'a given count', text: 'src/components/Button.tsx', count: 4, end: '.tsx' },
    { name: 'an emoji of several code points as one', text: 'family 👨‍👩‍👧‍👦!', count: 2, end: '👨‍👩‍👧‍👦!' },
    {
      name: 'a letter with its combining mark',
      text: 'a long cafe\u0301',
      count: 1,
      end: 'e\u0301',
    },
    { name: 'a space at the split', text: 'report final.pdf', count: 10, end: ' final.pdf' },
    { name: 'nothing for zero', text: 'report.pdf', count: 0, end: '' },
    { name: 'nothing for a count that is not finite', text: 'report.pdf', count: NaN, end: '' },
    { name: 'nothing when the text is no longer than the end', text: 'a.pdf', count: 5, end: '' },
  ])('keeps $name', ({ text, count, end }) => {
    const runs = splitTruncatedText(text, count)
    expect(runs.end).toBe(end)
    expect(runs.start + runs.end).toBe(text)
  })

  it('shows a line break as one space, so offsets stay those of the text', () => {
    const text = 'first\r\nsecond\tthird line'
    const { start, end } = splitTruncatedText(text, 4)
    expect(start + end).toBe('first  second third line')
    expect(start.length + end.length).toBe(text.length)
  })
})

describe('getTruncatedTextStyle', () => {
  it('cuts one line with an ellipsis', () => {
    expect(getTruncatedTextStyle(false, 1)).toContain('text-overflow: ellipsis')
    expect(getTruncatedTextStyle(false, 1)).toContain('white-space: nowrap')
  })

  it('clamps more than one line', () => {
    expect(getTruncatedTextStyle(false, 3)).toContain('-webkit-line-clamp: 3;')
    expect(getTruncatedTextStyle(false, 3)).toContain('white-space: normal;')
    expect(getTruncatedTextStyle(false, 3)).not.toContain('nowrap')
  })

  it('lays the two runs out in one row, whatever `lines` is', () => {
    expect(getTruncatedTextStyle(true, 3)).toContain('display: flex')
    expect(getTruncatedTextStyle(true, 3)).not.toContain('line-clamp')
  })
})

describe('getTruncatedTextLines', () => {
  it.each([
    { lines: undefined, count: 1 },
    { lines: 0, count: 1 },
    { lines: NaN, count: 1 },
    { lines: 1.9, count: 1 },
    { lines: 2.5, count: 2 },
  ])('reads $lines as $count', ({ lines, count }) => {
    expect(getTruncatedTextLines(lines)).toBe(count)
  })
})

describe('canTruncateText', () => {
  const style = {
    display: 'block',
    overflowX: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineClamp: 'none',
  }

  it.each([
    { name: 'the single-line style', over: {}, lines: 1, can: true },
    { name: 'an inline element', over: { display: 'inline' }, lines: 1, can: false },
    { name: 'visible overflow', over: { overflowX: 'visible' }, lines: 1, can: false },
    { name: 'wrapping text', over: { whiteSpace: 'normal' }, lines: 1, can: false },
    { name: 'clipped text', over: { textOverflow: 'clip' }, lines: 1, can: false },
    { name: 'a clamp', over: { whiteSpace: 'normal', lineClamp: '2' }, lines: 2, can: true },
    { name: 'lines without a clamp', over: { whiteSpace: 'normal' }, lines: 2, can: false },
  ])('is $can for $name', ({ over, lines, can }) => {
    expect(canTruncateText({ ...style, ...over }, lines)).toBe(can)
  })
})
