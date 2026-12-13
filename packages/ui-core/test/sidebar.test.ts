import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SIDEBAR_LABELS,
  clampSidebarWidth,
  getSidebarCookie,
  getSidebarDragWidth,
  getSidebarLabels,
  getSidebarNavIndex,
  getSidebarResizeKeyAction,
  getSidebarSeparatorValues,
  getSidebarVisualState,
  getSidebarWidthBounds,
  parseSidebarStorage,
  readSidebarStorage,
  resolveSidebarLength,
  serializeSidebarStorage,
} from '../src/sidebar'

const metrics = { rootFontSize: 16, fontSize: 16, viewportWidth: 1000, viewportHeight: 800 }
const bounds = { min: 192, max: 480 }

describe('getSidebarVisualState', () => {
  it.each([
    {
      name: 'expanded',
      open: true,
      collapsedTo: 'rail',
      collapsed: undefined,
      rail: false,
      hidden: false,
    },
    {
      name: 'rail',
      open: false,
      collapsedTo: 'rail',
      collapsed: 'rail',
      rail: true,
      hidden: false,
    },
    {
      name: 'hidden',
      open: false,
      collapsedTo: 'hidden',
      collapsed: 'hidden',
      rail: false,
      hidden: true,
    },
  ] as const)('shows the $name wide sidebar', ({ open, collapsedTo, collapsed, rail, hidden }) => {
    expect(getSidebarVisualState({ open, collapsedTo, drawer: false, drawerOpen: false })).toEqual({
      open,
      collapsed,
      rail,
      hidden,
    })
  })

  it('follows the drawer in drawer mode, whatever the wide state', () => {
    expect(
      getSidebarVisualState({ open: false, collapsedTo: 'rail', drawer: true, drawerOpen: true }),
    ).toEqual({ open: true, collapsed: undefined, rail: false, hidden: false })
    expect(
      getSidebarVisualState({ open: true, collapsedTo: 'rail', drawer: true, drawerOpen: false }),
    ).toEqual({ open: false, collapsed: undefined, rail: false, hidden: true })
  })
})

describe('widths', () => {
  it.each([
    { length: 240, expected: 240 },
    { length: '240px', expected: 240 },
    { length: '15rem', expected: 240 },
    { length: '25%', expected: 250 },
    { length: '20vw', expected: 200 },
    { length: 'wide', expected: 99 },
  ])('resolves $length', ({ length, expected }) => {
    expect(resolveSidebarLength(length, metrics, 99)).toBe(expected)
  })

  it('falls back for a relative length without metrics', () => {
    expect(resolveSidebarLength('15rem', null, 192)).toBe(192)
    expect(resolveSidebarLength('200', null, 192)).toBe(200)
  })

  it('caps the largest width by the viewport and keeps it over the smallest', () => {
    expect(getSidebarWidthBounds({ minWidth: 192, maxWidth: 480, metrics: null })).toEqual(bounds)
    expect(
      getSidebarWidthBounds({
        minWidth: 192,
        maxWidth: 480,
        metrics: { ...metrics, viewportWidth: 300 },
      }),
    ).toEqual({ min: 192, max: 300 })
    expect(
      getSidebarWidthBounds({
        minWidth: 192,
        maxWidth: 480,
        metrics: { ...metrics, viewportWidth: 100 },
      }),
    ).toEqual({ min: 192, max: 192 })
  })

  it('clamps and rounds a width', () => {
    expect(clampSidebarWidth(100, bounds)).toBe(192)
    expect(clampSidebarWidth(600, bounds)).toBe(480)
    expect(clampSidebarWidth(250.6, bounds)).toBe(251)
    expect(clampSidebarWidth(Number.NaN, bounds)).toBe(192)
  })
})

describe('getSidebarSeparatorValues', () => {
  const labels = DEFAULT_SIDEBAR_LABELS
  it('is the width while expanded', () => {
    expect(
      getSidebarSeparatorValues({
        open: true,
        collapsedTo: 'rail',
        width: 300,
        bounds,
        railWidth: 48,
        labels,
      }),
    ).toEqual({ now: 300, min: 192, max: 480, text: '300 pixels' })
  })

  it('is the rail`s width, or 0 when hidden, while collapsed', () => {
    expect(
      getSidebarSeparatorValues({
        open: false,
        collapsedTo: 'rail',
        width: 300,
        bounds,
        railWidth: 48,
        labels,
      }),
    ).toEqual({ now: 48, min: 48, max: 480, text: 'Collapsed' })
    expect(
      getSidebarSeparatorValues({
        open: false,
        collapsedTo: 'hidden',
        width: 300,
        bounds,
        railWidth: 48,
        labels,
      }),
    ).toEqual({ now: 0, min: 0, max: 480, text: 'Collapsed' })
  })
})

describe('getSidebarResizeKeyAction', () => {
  const base = {
    shiftKey: false,
    side: 'start' as const,
    rtl: false,
    open: true,
    width: 256,
    bounds,
    step: 8,
    largeStep: 64,
  }
  it.each([
    { key: 'ArrowRight', shiftKey: false, side: 'start', rtl: false, width: 264 },
    { key: 'ArrowLeft', shiftKey: false, side: 'start', rtl: false, width: 248 },
    { key: 'ArrowRight', shiftKey: true, side: 'start', rtl: false, width: 320 },
    { key: 'ArrowLeft', shiftKey: false, side: 'end', rtl: false, width: 264 },
    { key: 'ArrowLeft', shiftKey: false, side: 'start', rtl: true, width: 264 },
    { key: 'ArrowRight', shiftKey: false, side: 'end', rtl: true, width: 264 },
    { key: 'PageUp', shiftKey: false, side: 'start', rtl: false, width: 320 },
    { key: 'PageDown', shiftKey: false, side: 'start', rtl: false, width: 192 },
    { key: 'Home', shiftKey: false, side: 'start', rtl: false, width: 192 },
    { key: 'End', shiftKey: false, side: 'start', rtl: false, width: 480 },
  ] as const)(
    '$key (shift $shiftKey) on the $side side, rtl $rtl',
    ({ key, shiftKey, side, rtl, width }) => {
      expect(getSidebarResizeKeyAction({ ...base, key, shiftKey, side, rtl })).toEqual({
        type: 'width',
        width,
      })
    },
  )

  it('toggles on Enter, and restores a collapsed sidebar on a key that widens it', () => {
    expect(getSidebarResizeKeyAction({ ...base, key: 'Enter' })).toEqual({ type: 'toggle' })
    expect(getSidebarResizeKeyAction({ ...base, open: false, key: 'ArrowRight' })).toEqual({
      type: 'toggle',
    })
    expect(getSidebarResizeKeyAction({ ...base, open: false, key: 'ArrowLeft' })).toBeNull()
  })

  it('does nothing at a bound or for another key', () => {
    expect(getSidebarResizeKeyAction({ ...base, width: 480, key: 'ArrowRight' })).toBeNull()
    expect(getSidebarResizeKeyAction({ ...base, key: 'a' })).toBeNull()
  })
})

describe('getSidebarDragWidth', () => {
  const drag = {
    startWidth: 256,
    side: 'start' as const,
    rtl: false,
    bounds,
    collapseThreshold: null,
  }
  it('widens toward the page', () => {
    expect(getSidebarDragWidth({ ...drag, deltaX: 40 })).toEqual({ width: 296, collapse: false })
    expect(getSidebarDragWidth({ ...drag, side: 'end', deltaX: 40 })).toEqual({
      width: 216,
      collapse: false,
    })
  })

  it('collapses under the threshold, and stops at the smallest width without one', () => {
    expect(getSidebarDragWidth({ ...drag, deltaX: -200 })).toEqual({ width: 192, collapse: false })
    expect(getSidebarDragWidth({ ...drag, collapseThreshold: 120, deltaX: -200 })).toEqual({
      width: 192,
      collapse: true,
    })
  })
})

describe('storage', () => {
  const state = { open: false, collapsedTo: 'hidden' as const, width: 300.4 }
  it('round-trips the state', () => {
    expect(serializeSidebarStorage(state)).toBe('{"open":false,"collapsedTo":"hidden","width":300}')
    expect(parseSidebarStorage(serializeSidebarStorage(state))).toEqual({
      open: false,
      collapsedTo: 'hidden',
      width: 300,
    })
  })

  it.each([
    { raw: null },
    { raw: '' },
    { raw: '{' },
    { raw: '[]' },
    { raw: '{"open":"yes","width":-1,"collapsedTo":"none"}' },
  ])('ignores the malformed value $raw', ({ raw }) => {
    expect(parseSidebarStorage(raw)).toBeNull()
  })

  it('drops a malformed `collapsedTo` and keeps the well-formed fields', () => {
    expect(parseSidebarStorage('{"open":false,"collapsedTo":"none","width":300}')).toEqual({
      open: false,
      width: 300,
    })
    expect(parseSidebarStorage('{"collapsedTo":"hidden"}')).toEqual({ collapsedTo: 'hidden' })
  })

  it('reads the state from a Cookie header', () => {
    const cookie = getSidebarCookie('sidebar', state)
    expect(cookie).toMatch(/; path=\/; max-age=31536000; SameSite=Lax$/)
    const header = `theme=dark; ${cookie.split(';')[0]}; other=1`
    expect(readSidebarStorage(header, 'sidebar')).toEqual({
      open: false,
      collapsedTo: 'hidden',
      width: 300,
    })
    expect(readSidebarStorage(header, 'missing')).toBeNull()
    expect(readSidebarStorage('sidebar=%E0%A4%A', 'sidebar')).toBeNull()
    expect(readSidebarStorage(undefined, 'sidebar')).toBeNull()
  })
})

describe('getSidebarNavIndex', () => {
  it.each([
    { key: 'ArrowDown', index: 0, expected: 1 },
    { key: 'ArrowDown', index: 2, expected: null },
    { key: 'ArrowUp', index: 1, expected: 0 },
    { key: 'ArrowUp', index: 0, expected: null },
    { key: 'Home', index: 2, expected: 0 },
    { key: 'End', index: 0, expected: 2 },
    { key: 'Tab', index: 0, expected: null },
  ])('moves $key from $index to $expected without wrapping', ({ key, index, expected }) => {
    expect(getSidebarNavIndex(key, index, 3)).toBe(expected)
  })
})

describe('getSidebarLabels', () => {
  it('keeps the defaults of the labels not given', () => {
    expect(getSidebarLabels({ close: 'Kapat' })).toEqual({
      ...DEFAULT_SIDEBAR_LABELS,
      close: 'Kapat',
    })
  })
})
