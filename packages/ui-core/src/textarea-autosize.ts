export interface TextareaAutosizeActions {
  updateHeight(): void
}

export interface TextareaAutosizeRows {
  minRows: number
  maxRows: number
  minRowsInvalid: boolean
  maxRowsRaised: boolean
}

export interface TextareaAutosizeBoxStyle {
  boxSizing: string
  paddingTop: string
  paddingBottom: string
  borderTopWidth: string
  borderBottomWidth: string
}

export interface TextareaAutosizeBoundsInput {
  minRows: number
  maxRows: number
  extra: number
  rowHeight: number | null
}

export interface TextareaAutosizeBounds {
  minHeight: string | null
  maxHeight: string | null
}

export function normalizeTextareaAutosizeRows(
  minRowsProp: number,
  maxRowsProp: number,
): TextareaAutosizeRows {
  const minRowsInvalid = !(Number.isInteger(minRowsProp) && minRowsProp >= 1)
  const minRows = Number.isFinite(minRowsProp) ? Math.max(1, Math.floor(minRowsProp)) : 1
  let maxRows = Number.isNaN(maxRowsProp)
    ? Infinity
    : Number.isFinite(maxRowsProp)
      ? Math.floor(maxRowsProp)
      : maxRowsProp
  const maxRowsRaised = maxRows < minRows
  if (maxRowsRaised) {
    maxRows = minRows
  }
  return { minRows, maxRows, minRowsInvalid, maxRowsRaised }
}

export function getTextareaAutosizeInitialRows(value: string, minRows: number, maxRows: number) {
  const count = value.replace(/\r\n/g, '\n').split('\n').length
  return Math.min(Math.max(count, minRows), maxRows)
}

export function getTextareaAutosizeMeasureText(value: string, placeholder?: string | null) {
  if (value === '') {
    return placeholder || 'x'
  }
  return value.endsWith('\n') ? `${value} ` : value
}

export function getTextareaAutosizeExtra(style: TextareaAutosizeBoxStyle) {
  if (style.boxSizing !== 'border-box') {
    return 0
  }
  return (
    (parseFloat(style.paddingTop) || 0) +
    (parseFloat(style.paddingBottom) || 0) +
    (parseFloat(style.borderTopWidth) || 0) +
    (parseFloat(style.borderBottomWidth) || 0)
  )
}

function lineHeightBound(rows: number, extra: number) {
  return extra ? `calc(${rows}lh + ${extra}px)` : `${rows}lh`
}

export function getTextareaAutosizeBounds(
  input: TextareaAutosizeBoundsInput,
): TextareaAutosizeBounds {
  const { minRows, maxRows, extra, rowHeight } = input
  const bound = (rows: number) =>
    rowHeight == null ? lineHeightBound(rows, extra) : `${rows * rowHeight + extra}px`
  return {
    minHeight: minRows > 1 ? bound(minRows) : null,
    maxHeight: Number.isFinite(maxRows) ? bound(maxRows) : null,
  }
}

const ALWAYS_OWNED = ['height', 'fieldSizing', 'field-sizing']
const MIN_OWNED = ['minHeight', 'min-height']
const MAX_OWNED = ['maxHeight', 'max-height']

export function getTextareaAutosizeOwnedStyle(
  style: Readonly<Record<string, unknown>> | null | undefined,
  rows: { minRows: number; maxRows: number },
): string[] {
  if (!style) {
    return []
  }
  const owned = [
    ...ALWAYS_OWNED,
    ...(rows.minRows > 1 ? MIN_OWNED : []),
    ...(Number.isFinite(rows.maxRows) ? MAX_OWNED : []),
  ]
  return Object.keys(style).filter((key) => owned.includes(key) && style[key] != null)
}
