import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TOUR_LABELS,
  createTourStepChangeDetails,
  getAdjacentTourStepIndex,
  getSpotlightBorderRadius,
  getSpotlightCssVars,
  getSpotlightHolePath,
  getSpotlightPath,
  getSpotlightRect,
  getTourBlocker,
  getTourDirection,
  getTourDuplicateStepIds,
  getTourKeyAction,
  getTourLabels,
  getTourNextText,
  getTourProgressText,
  getTourStartStepId,
  getTourStepLabel,
  getTourStepAfterListChange,
  getTourStepInfo,
  getTourStepValue,
  isTourBoxEmpty,
  resolveSpotlightRadii,
  resolveTourMissingTarget,
} from '../src/tour'
import type { TourHole } from '../src/tour'
import { REASONS } from '../src/events'

const steps = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const viewport = { width: 1000, height: 800 }
const noKeyContext = {
  editable: false,
  composite: false,
  defaultPrevented: false,
  composing: false,
}

describe('reasons', () => {
  it('adds complete, skip-press and target-missing', () => {
    expect(REASONS.complete).toBe('complete')
    expect(REASONS.skipPress).toBe('skip-press')
    expect(REASONS.targetMissing).toBe('target-missing')
  })

  it('creates cancelable step change details with the index and count', () => {
    const details = createTourStepChangeDetails(REASONS.nextPress, 1, 3)
    expect(details.reason).toBe('next-press')
    expect(details.index).toBe(1)
    expect(details.count).toBe(3)
    expect(details.isCanceled).toBe(false)
    details.cancel()
    expect(details.isCanceled).toBe(true)
  })
})

describe('step model', () => {
  it('reports index, count, first and last', () => {
    expect(getTourStepInfo(steps, 'a')).toEqual({ index: 0, count: 3, first: true, last: false })
    expect(getTourStepInfo(steps, 'c')).toEqual({ index: 2, count: 3, first: false, last: true })
    expect(getTourStepInfo(steps, null)).toEqual({ index: -1, count: 3, first: false, last: false })
    expect(getTourStepInfo([], 'x')).toEqual({ index: -1, count: 0, first: false, last: false })
  })

  it('finds the adjacent step and stops at the ends', () => {
    expect(getAdjacentTourStepIndex(steps, 0, 1)).toBe(1)
    expect(getAdjacentTourStepIndex(steps, 2, 1)).toBe(-1)
    expect(getAdjacentTourStepIndex(steps, 0, -1)).toBe(-1)
    expect(getAdjacentTourStepIndex(steps, 2, -1)).toBe(1)
  })

  it.each([
    {
      name: 'the requested id first',
      options: { requested: 'c', controlled: 'b', defaultStep: 'a' },
      expected: 'c',
    },
    {
      name: 'the controlled step next',
      options: { controlled: 'b', defaultStep: 'c' },
      expected: 'b',
    },
    { name: 'defaultStep next', options: { defaultStep: 'c' }, expected: 'c' },
    { name: 'the first step last', options: {}, expected: 'a' },
    {
      name: 'an unknown id falls through',
      options: { requested: 'x', defaultStep: 'b' },
      expected: 'b',
    },
  ])('starts an opening at $name', ({ options, expected }) => {
    expect(getTourStartStepId(steps, options)).toBe(expected)
  })

  it('starts nowhere without steps', () => {
    expect(getTourStartStepId([], { requested: 'a' })).toBe(null)
  })

  it('keeps the shown id when the list changes and it is still listed', () => {
    expect(getTourStepAfterListChange(steps, [{ id: 'c' }, { id: 'b' }], 'b')).toBe('b')
  })

  it('moves to the next remaining step when the shown one is removed', () => {
    expect(getTourStepAfterListChange(steps, [{ id: 'a' }, { id: 'c' }], 'b')).toBe('c')
  })

  it('moves to the previous remaining step when no step after the shown one remains', () => {
    expect(getTourStepAfterListChange(steps, [{ id: 'a' }], 'b')).toBe('a')
    expect(getTourStepAfterListChange(steps, [{ id: 'a' }, { id: 'b' }], 'c')).toBe('b')
  })

  it('has no step when the list is empty', () => {
    expect(getTourStepAfterListChange(steps, [], 'a')).toBe(null)
  })

  it('gives the direction between two steps', () => {
    expect(getTourDirection(steps, 'a', 'c')).toBe('next')
    expect(getTourDirection(steps, 'c', 'b')).toBe('previous')
    expect(getTourDirection(steps, null, 'b')).toBe(undefined)
    expect(getTourDirection(steps, 'b', 'b')).toBe(undefined)
  })

  it("prefers a step's value over the Root's", () => {
    expect(getTourStepValue(4, 8)).toBe(4)
    expect(getTourStepValue(0, 8)).toBe(0)
    expect(getTourStepValue(undefined, 8)).toBe(8)
  })

  it('lists duplicate ids once', () => {
    expect(getTourDuplicateStepIds([{ id: 'a' }, { id: 'b' }, { id: 'a' }, { id: 'a' }])).toEqual([
      'a',
    ])
    expect(getTourDuplicateStepIds(steps)).toEqual([])
  })
})

describe('missing target', () => {
  it('skips forward and closes past the last step', () => {
    expect(resolveTourMissingTarget(steps, 0, 1, 'skip')).toEqual({ type: 'skip', index: 1 })
    expect(resolveTourMissingTarget(steps, 2, 1, 'skip')).toEqual({ type: 'close' })
  })

  it('skips backward and keeps the shown step past the first', () => {
    expect(resolveTourMissingTarget(steps, 2, -1, 'skip')).toEqual({ type: 'skip', index: 1 })
    expect(resolveTourMissingTarget(steps, 0, -1, 'skip')).toEqual({ type: 'keep' })
  })

  it('centers or closes as asked', () => {
    expect(resolveTourMissingTarget(steps, 1, 1, 'center')).toEqual({ type: 'center' })
    expect(resolveTourMissingTarget(steps, 1, -1, 'close')).toEqual({ type: 'close' })
  })
})

describe('labels', () => {
  it('merges overrides and ignores undefined ones', () => {
    const labels = getTourLabels({ next: 'Weiter', skip: undefined })
    expect(labels.next).toBe('Weiter')
    expect(labels.skip).toBe(DEFAULT_TOUR_LABELS.skip)
  })

  it('fills the progress and step templates 1-based', () => {
    expect(getTourProgressText(DEFAULT_TOUR_LABELS, 1, 5)).toBe('2 of 5')
    expect(getTourStepLabel(DEFAULT_TOUR_LABELS, 0, 3)).toBe('Step 1 of 3')
  })

  it('reads Done on the last step', () => {
    expect(getTourNextText(DEFAULT_TOUR_LABELS, false)).toBe('Next')
    expect(getTourNextText(DEFAULT_TOUR_LABELS, true)).toBe('Done')
  })
})

describe('geometry', () => {
  it('grows the box by the padding and clamps it to the viewport', () => {
    expect(getSpotlightRect({ left: 100, top: 50, right: 200, bottom: 90 }, 8, viewport)).toEqual({
      x: 92,
      y: 42,
      width: 116,
      height: 56,
    })
    expect(getSpotlightRect({ left: 2, top: -20, right: 1100, bottom: 30 }, 8, viewport)).toEqual({
      x: 0,
      y: 0,
      width: 1000,
      height: 38,
    })
  })

  it('treats a zero-size box as empty', () => {
    expect(isTourBoxEmpty({ left: 10, top: 10, right: 10, bottom: 10 })).toBe(true)
    expect(isTourBoxEmpty({ left: 10, top: 10, right: 11, bottom: 10 })).toBe(false)
  })

  const rect = { x: 0, y: 0, width: 100, height: 40 }

  it('sets four corners from a number', () => {
    expect(resolveSpotlightRadii(6, rect, 8)).toEqual({
      topLeft: 6,
      topRight: 6,
      bottomRight: 6,
      bottomLeft: 6,
    })
  })

  it('sets the named corners of an object and 0 for the others', () => {
    expect(resolveSpotlightRadii({ topLeft: 4, bottomRight: 10 }, rect, 8)).toEqual({
      topLeft: 4,
      topRight: 0,
      bottomRight: 10,
      bottomLeft: 0,
    })
  })

  it("adds the padding to each corner read for 'auto'", () => {
    expect(
      resolveSpotlightRadii('auto', rect, 8, {
        topLeft: 2,
        topRight: 4,
        bottomRight: 0,
        bottomLeft: 6,
      }),
    ).toEqual({ topLeft: 10, topRight: 12, bottomRight: 8, bottomLeft: 14 })
  })

  it('clamps each corner to half of the smaller side', () => {
    expect(resolveSpotlightRadii(50, rect, 8)).toEqual({
      topLeft: 20,
      topRight: 20,
      bottomRight: 20,
      bottomLeft: 20,
    })
    expect(resolveSpotlightRadii(-3, rect, 8).topLeft).toBe(0)
  })

  const hole: TourHole = {
    rect: { x: 10, y: 20, width: 100, height: 40 },
    radii: { topLeft: 4, topRight: 6, bottomRight: 8, bottomLeft: 10 },
  }

  it('draws the viewport and the hole with four arcs in an even-odd path', () => {
    expect(getSpotlightPath(hole, viewport)).toBe(
      'path(evenodd, "M0 0H1000V800H0Z' +
        'M14 20H104A6 6 0 0 1 110 26V52A8 8 0 0 1 102 60H20A10 10 0 0 1 10 50V24A4 4 0 0 1 14 20Z")',
    )
  })

  it('draws the hole alone', () => {
    expect(getSpotlightHolePath(hole)).toBe(
      'path("M14 20H104A6 6 0 0 1 110 26V52A8 8 0 0 1 102 60H20A10 10 0 0 1 10 50V24A4 4 0 0 1 14 20Z")',
    )
  })

  it('writes the CSS variables', () => {
    expect(getSpotlightBorderRadius(hole.radii)).toBe('4px 6px 8px 10px')
    expect(getSpotlightCssVars(hole)).toEqual({
      '--spotlight-x': '10px',
      '--spotlight-y': '20px',
      '--spotlight-width': '100px',
      '--spotlight-height': '40px',
      '--spotlight-radius': '4px 6px 8px 10px',
    })
  })

  it.each([
    {
      name: 'modal with a hole',
      modal: true,
      disable: false,
      withHole: true,
      render: true,
      cut: 'evenodd',
    },
    {
      name: 'modal without a hole',
      modal: true,
      disable: false,
      withHole: false,
      render: true,
      cut: null,
    },
    {
      name: 'modal, target blocked',
      modal: true,
      disable: true,
      withHole: true,
      render: true,
      cut: null,
    },
    {
      name: 'trap-focus',
      modal: 'trap-focus' as const,
      disable: false,
      withHole: true,
      render: false,
      cut: null,
    },
    {
      name: 'not modal, target blocked',
      modal: false,
      disable: true,
      withHole: true,
      render: true,
      cut: 'hole',
    },
  ])('places the internal blocker: $name', ({ modal, disable, withHole, render, cut }) => {
    const blocker = getTourBlocker({
      modal,
      disableTargetInteraction: disable,
      hole: withHole ? hole : null,
      viewport,
    })
    expect(blocker.render).toBe(render)
    if (cut === 'evenodd') {
      expect(blocker.clipPath).toBe(getSpotlightPath(hole, viewport))
    } else if (cut === 'hole') {
      expect(blocker.clipPath).toBe(getSpotlightHolePath(hole))
    } else {
      expect(blocker.clipPath).toBe(undefined)
    }
  })
})

describe('keyboard', () => {
  it('maps the arrows and swaps them in rtl', () => {
    expect(getTourKeyAction('ArrowRight', 'ltr', noKeyContext)).toBe('next')
    expect(getTourKeyAction('ArrowLeft', 'ltr', noKeyContext)).toBe('previous')
    expect(getTourKeyAction('ArrowRight', 'rtl', noKeyContext)).toBe('previous')
    expect(getTourKeyAction('ArrowLeft', 'rtl', noKeyContext)).toBe('next')
    expect(getTourKeyAction('ArrowDown', 'ltr', noKeyContext)).toBe(null)
  })

  it.each([
    { name: 'editable', context: { ...noKeyContext, editable: true } },
    { name: 'composite', context: { ...noKeyContext, composite: true } },
    { name: 'defaultPrevented', context: { ...noKeyContext, defaultPrevented: true } },
    { name: 'composing', context: { ...noKeyContext, composing: true } },
  ])('ignores a $name event', ({ context }) => {
    expect(getTourKeyAction('ArrowRight', 'ltr', context)).toBe(null)
  })
})
