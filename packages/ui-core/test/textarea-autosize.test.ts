import { describe, expect, it } from 'vitest'
import * as core from '../src'

const {
  getTextareaAutosizeBounds,
  getTextareaAutosizeExtra,
  getTextareaAutosizeInitialRows,
  getTextareaAutosizeMeasureText,
  getTextareaAutosizeOwnedStyle,
  normalizeTextareaAutosizeRows,
} = core as Record<string, any>

const ported = typeof normalizeTextareaAutosizeRows === 'function'

const BORDER_BOX = {
  boxSizing: 'border-box',
  paddingTop: '8px',
  paddingBottom: '8px',
  borderTopWidth: '1px',
  borderBottomWidth: '1px',
}

describe.skipIf(!ported)('textarea-autosize', () => {
  describe('normalizeTextareaAutosizeRows', () => {
    it.each([
      {
        name: 'valid bounds',
        minRows: 2,
        maxRows: 4,
        expected: { minRows: 2, maxRows: 4, minRowsInvalid: false, maxRowsRaised: false },
      },
      {
        name: 'the defaults',
        minRows: 1,
        maxRows: Infinity,
        expected: { minRows: 1, maxRows: Infinity, minRowsInvalid: false, maxRowsRaised: false },
      },
      {
        name: 'minRows 0',
        minRows: 0,
        maxRows: Infinity,
        expected: { minRows: 1, maxRows: Infinity, minRowsInvalid: true, maxRowsRaised: false },
      },
      {
        name: 'a negative minRows',
        minRows: -3,
        maxRows: 4,
        expected: { minRows: 1, maxRows: 4, minRowsInvalid: true, maxRowsRaised: false },
      },
      {
        name: 'minRows 1.5',
        minRows: 1.5,
        maxRows: Infinity,
        expected: { minRows: 1, maxRows: Infinity, minRowsInvalid: true, maxRowsRaised: false },
      },
      {
        name: 'minRows 2.7',
        minRows: 2.7,
        maxRows: 4,
        expected: { minRows: 2, maxRows: 4, minRowsInvalid: true, maxRowsRaised: false },
      },
      {
        name: 'minRows NaN',
        minRows: Number.NaN,
        maxRows: 4,
        expected: { minRows: 1, maxRows: 4, minRowsInvalid: true, maxRowsRaised: false },
      },
      {
        name: 'a non-integer maxRows',
        minRows: 2,
        maxRows: 4.7,
        expected: { minRows: 2, maxRows: 4, minRowsInvalid: false, maxRowsRaised: false },
      },
      {
        name: 'maxRows below minRows',
        minRows: 3,
        maxRows: 2,
        expected: { minRows: 3, maxRows: 3, minRowsInvalid: false, maxRowsRaised: true },
      },
      {
        name: 'a maxRows that floors below minRows',
        minRows: 3,
        maxRows: 2.5,
        expected: { minRows: 3, maxRows: 3, minRowsInvalid: false, maxRowsRaised: true },
      },
      {
        name: 'maxRows equal to minRows',
        minRows: 3,
        maxRows: 3,
        expected: { minRows: 3, maxRows: 3, minRowsInvalid: false, maxRowsRaised: false },
      },
    ])('normalizes $name', ({ minRows, maxRows, expected }) => {
      expect(normalizeTextareaAutosizeRows(minRows, maxRows)).toEqual(expected)
    })
  })

  describe('getTextareaAutosizeInitialRows', () => {
    it.each([
      { name: 'an empty value under minRows 2', value: '', minRows: 2, maxRows: 6, expected: 2 },
      {
        name: 'three lines under maxRows 2',
        value: 'a\nb\nc',
        minRows: 1,
        maxRows: 2,
        expected: 2,
      },
      { name: 'a CRLF line break', value: 'a\r\nb', minRows: 1, maxRows: Infinity, expected: 2 },
      {
        name: 'five lines with no maxRows',
        value: 'a\nb\nc\nd\ne',
        minRows: 1,
        maxRows: Infinity,
        expected: 5,
      },
      { name: 'two lines under minRows 3', value: 'a\nb', minRows: 3, maxRows: 6, expected: 3 },
      { name: 'a trailing line break', value: 'a\n', minRows: 1, maxRows: Infinity, expected: 2 },
      {
        name: 'a long line, counted as one',
        value: 'x'.repeat(500),
        minRows: 1,
        maxRows: Infinity,
        expected: 1,
      },
    ])('counts $name', ({ value, minRows, maxRows, expected }) => {
      expect(getTextareaAutosizeInitialRows(value, minRows, maxRows)).toBe(expected)
    })
  })

  describe('getTextareaAutosizeMeasureText', () => {
    it.each([
      { name: 'the value', value: 'hello', placeholder: 'Write a message', expected: 'hello' },
      {
        name: 'the placeholder of an empty value',
        value: '',
        placeholder: 'Write a message',
        expected: 'Write a message',
      },
      { name: 'x with no placeholder', value: '', placeholder: undefined, expected: 'x' },
      { name: 'x with an empty placeholder', value: '', placeholder: '', expected: 'x' },
      {
        name: 'a space after a trailing line break',
        value: 'one\n',
        placeholder: undefined,
        expected: 'one\n ',
      },
      {
        name: 'a value with an inner line break unchanged',
        value: 'one\ntwo',
        placeholder: undefined,
        expected: 'one\ntwo',
      },
    ])('measures $name', ({ value, placeholder, expected }) => {
      expect(getTextareaAutosizeMeasureText(value, placeholder)).toBe(expected)
    })
  })

  describe('getTextareaAutosizeExtra', () => {
    it('adds vertical padding and border for border-box', () => {
      expect(getTextareaAutosizeExtra(BORDER_BOX)).toBe(18)
    })

    it('is 0 for content-box', () => {
      expect(getTextareaAutosizeExtra({ ...BORDER_BOX, boxSizing: 'content-box' })).toBe(0)
    })

    it('reads fractional widths', () => {
      expect(
        getTextareaAutosizeExtra({
          ...BORDER_BOX,
          paddingTop: '4.5px',
          borderBottomWidth: '0.5px',
        }),
      ).toBe(14)
    })
  })

  describe('getTextareaAutosizeBounds', () => {
    it.each([
      {
        name: 'lh with the extra term',
        input: { minRows: 2, maxRows: 4, extra: 18, rowHeight: null },
        expected: { minHeight: 'calc(2lh + 18px)', maxHeight: 'calc(4lh + 18px)' },
      },
      {
        name: 'lh alone with no extra',
        input: { minRows: 2, maxRows: 4, extra: 0, rowHeight: null },
        expected: { minHeight: '2lh', maxHeight: '4lh' },
      },
      {
        name: 'px with a row height',
        input: { minRows: 2, maxRows: 4, extra: 18, rowHeight: 24 },
        expected: { minHeight: '66px', maxHeight: '114px' },
      },
      {
        name: 'px with a row height and no extra',
        input: { minRows: 2, maxRows: 4, extra: 0, rowHeight: 24 },
        expected: { minHeight: '48px', maxHeight: '96px' },
      },
      {
        name: 'no minimum for minRows 1',
        input: { minRows: 1, maxRows: 4, extra: 18, rowHeight: 24 },
        expected: { minHeight: null, maxHeight: '114px' },
      },
      {
        name: 'no maximum for an infinite maxRows',
        input: { minRows: 2, maxRows: Infinity, extra: 18, rowHeight: null },
        expected: { minHeight: 'calc(2lh + 18px)', maxHeight: null },
      },
      {
        name: 'no bounds for the defaults',
        input: { minRows: 1, maxRows: Infinity, extra: 18, rowHeight: 24 },
        expected: { minHeight: null, maxHeight: null },
      },
    ])('gives $name', ({ input, expected }) => {
      expect(getTextareaAutosizeBounds(input)).toEqual(expected)
    })
  })

  describe('getTextareaAutosizeOwnedStyle', () => {
    it.each([
      {
        name: 'height, always',
        style: { height: 10 },
        rows: { minRows: 1, maxRows: Infinity },
        expected: ['height'],
      },
      {
        name: 'fieldSizing, always',
        style: { fieldSizing: 'fixed' },
        rows: { minRows: 1, maxRows: Infinity },
        expected: ['fieldSizing'],
      },
      {
        name: 'maxHeight when maxRows is finite',
        style: { maxHeight: 10 },
        rows: { minRows: 1, maxRows: 4 },
        expected: ['maxHeight'],
      },
      {
        name: 'no maxHeight when maxRows is infinite',
        style: { maxHeight: 10 },
        rows: { minRows: 1, maxRows: Infinity },
        expected: [],
      },
      {
        name: 'minHeight when minRows is above 1',
        style: { minHeight: 10 },
        rows: { minRows: 2, maxRows: Infinity },
        expected: ['minHeight'],
      },
      {
        name: 'no minHeight when minRows is 1',
        style: { minHeight: 10 },
        rows: { minRows: 1, maxRows: Infinity },
        expected: [],
      },
      {
        name: 'nothing for the properties it does not own',
        style: { width: '100%', color: 'red', overflow: 'auto' },
        rows: { minRows: 2, maxRows: 4 },
        expected: [],
      },
      {
        name: 'nothing for no style',
        style: undefined,
        rows: { minRows: 2, maxRows: 4 },
        expected: [],
      },
    ])('names $name', ({ style, rows, expected }) => {
      expect(getTextareaAutosizeOwnedStyle(style, rows)).toEqual(expected)
    })
  })
})
