import { describe, expect, it } from 'vitest'
import {
  CAROUSEL_CONTROL_REASONS,
  DEFAULT_CAROUSEL_LABELS,
  clampCarouselValue,
  createCarouselChangeDetails,
  createCarouselPlayingChangeDetails,
  formatCarouselLabel,
  getCarouselAutoplayControlName,
  getCarouselAutoplayStep,
  getCarouselControlState,
  getCarouselLabels,
  getCarouselModel,
  getCarouselPageOfSlide,
  getCarouselPageTarget,
  getCarouselRotationStatus,
  getCarouselScrollPosition,
  getCarouselSlideName,
  getCarouselSlidePosition,
  getCarouselSlidesInView,
  getCarouselSnapLayout,
  getCarouselSnapPosition,
  getCarouselTabKeyDownIndex,
  getCarouselTabName,
  getCarouselValueFromScroll,
  getCarouselValueText,
  getInitialCarouselRotationState,
  isCarouselAxisReversed,
  isCarouselSlideInert,
  measureCarouselSlide,
  normalizeCarouselScrollOffset,
  normalizeCarouselSlidesPerMove,
  reduceCarouselRotation,
} from '../src/carousel'
import type {
  CarouselAlign,
  CarouselInput,
  CarouselLayout,
  CarouselRotationEvent,
  CarouselRotationState,
  CarouselSlidesPerMove,
} from '../src/carousel'
import { REASONS } from '../src/events'

function row(sizes: number[], clientSize: number, gap = 0): CarouselLayout {
  let offset = 0
  const slides = sizes.map((size) => {
    const slide = { offset, size }
    offset += size + gap
    return slide
  })
  return { clientSize, scrollSize: Math.max(offset - gap, 0), slides }
}

/** Five slides of 40% in a 1000px Viewport: the example of the research note's 5.4. */
const FIVE = row([400, 400, 400, 400, 400], 1000)

function snap(
  layout: CarouselLayout | null,
  align: CarouselAlign = 'start',
  slidesPerMove: CarouselSlidesPerMove = 'auto',
  slideCount = layout?.slides.length ?? 0,
) {
  return getCarouselSnapLayout({ slideCount, layout, align, slidesPerMove })
}

function pages(
  layout: CarouselLayout,
  align: CarouselAlign = 'start',
  perMove: CarouselSlidesPerMove = 'auto',
) {
  return snap(layout, align, perMove).pages.map(
    (page) => `${page.start}-${page.end}@${page.position}`,
  )
}

function model(overrides: Partial<CarouselInput> = {}) {
  return getCarouselModel({
    value: 0,
    slideCount: FIVE.slides.length,
    layout: FIVE,
    align: 'start',
    slidesPerMove: 'auto',
    loop: false,
    ...overrides,
  })
}

function run(state: CarouselRotationState, ...events: CarouselRotationEvent[]) {
  let current = state
  const changes: unknown[] = []
  for (const event of events) {
    const result = reduceCarouselRotation(current, event)
    current = result.state
    if (result.change) {
      changes.push(result.change)
    }
  }
  return { state: current, changes }
}

function key(
  pressed: string,
  index: number,
  options: Partial<Parameters<typeof getCarouselTabKeyDownIndex>[0]> = {},
) {
  return getCarouselTabKeyDownIndex({
    key: pressed,
    index,
    count: 4,
    orientation: 'horizontal',
    rtl: false,
    loopFocus: true,
    ...options,
  })
}

describe('getCarouselSnapPosition', () => {
  it.each([
    { align: 'start' as const, expected: 400 },
    { align: 'center' as const, expected: 100 },
    { align: 'end' as const, expected: -200 },
  ])('aligns a slide to the $align edge', ({ align, expected }) => {
    expect(getCarouselSnapPosition({ offset: 400, size: 400 }, 1000, align)).toBe(expected)
  })
})

describe('getCarouselSnapLayout', () => {
  it('groups the slides that fit the Viewport and clamps the last page to the end', () => {
    expect(pages(FIVE)).toEqual(['0-1@0', '2-3@800', '4-4@1000'])
    expect(snap(FIVE).maxScroll).toBe(1000)
  })

  it('clamps every snap position into 0..max', () => {
    expect(snap(FIVE, 'start').snapPositions).toEqual([0, 400, 800, 1000, 1000])
    expect(snap(FIVE, 'center').snapPositions).toEqual([0, 100, 500, 900, 1000])
    expect(snap(FIVE, 'end').snapPositions).toEqual([0, 0, 200, 600, 1000])
  })

  it('shows a centered page at its middle slide, the lower one of two', () => {
    expect(pages(FIVE, 'center')).toEqual(['0-1@0', '2-3@500', '4-4@1000'])
  })

  it('shows an end-aligned page at its last slide', () => {
    expect(pages(FIVE, 'end')).toEqual(['0-1@0', '2-3@600', '4-4@1000'])
  })

  it('makes every slide a snap target with slidesPerMove auto', () => {
    expect(snap(FIVE).snaps).toEqual([true, true, true, true, true])
  })

  it('gives one page per slide when each slide fills the Viewport', () => {
    expect(pages(row([1000, 1000, 1000], 1000))).toEqual(['0-0@0', '1-1@1000', '2-2@2000'])
  })

  it('puts slides that all fit into one page at 0', () => {
    expect(pages(row([300, 300], 1000))).toEqual(['0-1@0'])
    expect(pages(row([300, 300], 1000), 'center')).toEqual(['0-1@0'])
    expect(pages(row([300, 300], 1000), 'end')).toEqual(['0-1@0'])
  })

  it('has one page for one slide and none for zero slides', () => {
    expect(pages(row([1000], 1000))).toEqual(['0-0@0'])
    expect(snap(row([], 1000))).toEqual({
      measured: true,
      maxScroll: 0,
      pages: [],
      snapPositions: [],
      snaps: [],
    })
  })

  it('makes a partial last page that scrolls to the end', () => {
    expect(pages(row([300, 300, 300, 300, 300, 300, 300], 900))).toEqual([
      '0-2@0',
      '3-5@900',
      '6-6@1200',
    ])
  })

  it('groups slides of different sizes by the room they take', () => {
    expect(pages(row([600, 300, 300, 800, 200], 1000))).toEqual(['0-1@0', '2-2@900', '3-4@1200'])
  })

  it('counts a peeking slide on the next page', () => {
    expect(pages(row([450, 450, 450, 450], 1000))).toEqual(['0-1@0', '2-3@800'])
  })

  it('counts the gaps between slides', () => {
    expect(pages(row([480, 480, 480, 480], 1000, 40))).toEqual(['0-1@0', '2-3@1040'])
    expect(pages(row([480, 480, 480, 480], 1000, 42))).toEqual([
      '0-0@0',
      '1-1@522',
      '2-2@1044',
      '3-3@1046',
    ])
  })

  it('lets a group overflow the Viewport by up to a pixel', () => {
    expect(pages(row([500.5, 500, 500], 1000))).toEqual(['0-1@0', '2-2@500.5'])
    expect(pages(row([501.5, 500, 500], 1000))).toEqual(['0-0@0', '1-2@501.5'])
  })

  it('gives a slide wider than the Viewport a page of its own', () => {
    expect(pages(row([1500, 300, 300], 1000))).toEqual(['0-0@0', '1-2@1100'])
  })

  it('merges pages whose positions are within a pixel', () => {
    expect(pages(FIVE, 'start', 1)).toEqual(['0-0@0', '1-1@400', '2-2@800', '3-4@1000'])
    expect(pages(row([400, 0.5, 400], 300), 'start', 1)).toEqual(['0-0@0', '1-2@400'])
    expect(pages(row([400, 2, 400], 300), 'start', 1)).toEqual(['0-0@0', '1-1@400', '2-2@402'])
  })

  it('moves N slides per page and makes only one slide of each N a snap target', () => {
    expect(pages(FIVE, 'start', 2)).toEqual(['0-1@0', '2-3@800', '4-4@1000'])
    expect(snap(FIVE, 'start', 2).snaps).toEqual([true, false, true, false, true])
    expect(pages(FIVE, 'end', 2)).toEqual(['0-1@0', '2-3@600', '4-4@1000'])
    expect(snap(FIVE, 'end', 2).snaps).toEqual([true, false, false, true, true])
    expect(snap(row([300, 300, 300, 300, 300, 300], 500), 'center', 3).snaps).toEqual([
      false,
      true,
      false,
      false,
      true,
      false,
    ])
  })

  it('has one page per slide before the slides are measured', () => {
    const layout = snap(null, 'start', 'auto', 3)
    expect(layout.measured).toBe(false)
    expect(layout.pages).toEqual([
      { index: 0, start: 0, end: 0, position: 0 },
      { index: 1, start: 1, end: 1, position: 0 },
      { index: 2, start: 2, end: 2, position: 0 },
    ])
    expect(layout.snaps).toEqual([true, true, true])
  })

  it('has one page per N slides before measuring, the anchor snapping by align', () => {
    expect(snap(null, 'start', 2, 5).pages.map((page) => [page.start, page.end])).toEqual([
      [0, 1],
      [2, 3],
      [4, 4],
    ])
    expect(snap(null, 'start', 2, 5).snaps).toEqual([true, false, true, false, true])
    expect(snap(null, 'end', 2, 5).snaps).toEqual([false, true, false, true, true])
    expect(snap(null, 'center', 3, 6).snaps).toEqual([false, true, false, false, true, false])
  })

  it('ignores a layout whose slide count differs', () => {
    expect(snap(FIVE, 'start', 'auto', 4).measured).toBe(false)
    expect(snap(FIVE, 'start', 'auto', 4).pages).toHaveLength(4)
  })
})

describe('normalizeCarouselSlidesPerMove', () => {
  it.each([
    { input: 'auto' as const, expected: 'auto' },
    { input: 3, expected: 3 },
    { input: 2.7, expected: 2 },
    { input: 0, expected: 1 },
    { input: -2, expected: 1 },
    { input: Number.NaN, expected: 1 },
  ])('reads $input as $expected', ({ input, expected }) => {
    expect(normalizeCarouselSlidesPerMove(input)).toBe(expected)
  })
})

describe('getCarouselValueFromScroll', () => {
  const layout = snap(FIVE)

  it.each([
    { offset: 0, expected: 0 },
    { offset: 400, expected: 1 },
    { offset: 800, expected: 2 },
    { offset: 1000, expected: 4 },
    { offset: 999.5, expected: 4 },
    { offset: 0.6, expected: 0 },
    { offset: 170, expected: 0 },
    { offset: 230, expected: 1 },
    { offset: 600, expected: 1 },
    { offset: -50, expected: 0 },
    { offset: 1200, expected: 4 },
  ])('settles on slide $expected at $offset', ({ offset, expected }) => {
    expect(getCarouselValueFromScroll(layout, offset)).toBe(expected)
  })

  it('keeps the current slide when its own position is the offset', () => {
    expect(getCarouselValueFromScroll(layout, 1000, 3)).toBe(3)
    expect(getCarouselValueFromScroll(layout, 1000, 1)).toBe(4)
    expect(getCarouselValueFromScroll(layout, 400, 1)).toBe(1)
  })

  it('takes the first slide of a page at the offset over a nearer slide snap', () => {
    const end = snap(FIVE, 'end')
    expect(getCarouselValueFromScroll(end, 600)).toBe(2)
    expect(getCarouselValueFromScroll(end, 200)).toBe(2)
    expect(getCarouselValueFromScroll(end, 300)).toBe(2)
  })

  it('considers only snap targets with a number of slides per move', () => {
    const perTwo = snap(FIVE, 'start', 2)
    expect(getCarouselValueFromScroll(perTwo, 390)).toBe(0)
    expect(getCarouselValueFromScroll(perTwo, 410)).toBe(2)
  })

  it('keeps the value before measuring and is 0 without slides', () => {
    expect(getCarouselValueFromScroll(snap(null, 'start', 'auto', 5), 800, 3)).toBe(3)
    expect(getCarouselValueFromScroll(snap(row([], 1000)), 0)).toBe(0)
    expect(getCarouselValueFromScroll(snap(row([], 1000)), 0, 2)).toBe(0)
  })
})

describe('getCarouselSlidePosition', () => {
  it('scrolls to the page for a first slide, to its snap for another snap target', () => {
    const layout = snap(FIVE, 'end')
    expect(getCarouselSlidePosition(layout, 2)).toBe(600)
    expect(getCarouselSlidePosition(layout, 3)).toBe(600)
    expect(getCarouselSlidePosition(layout, 1)).toBe(0)
    expect(getCarouselSlidePosition(snap(FIVE), 1)).toBe(400)
  })

  it('scrolls to the page for a slide that is not a snap target', () => {
    expect(getCarouselSlidePosition(snap(FIVE, 'start', 2), 3)).toBe(800)
  })

  it('is 0 without pages', () => {
    expect(getCarouselSlidePosition(snap(row([], 1000)), 0)).toBe(0)
  })
})

describe('getCarouselPageOfSlide', () => {
  it('finds the page that holds a slide, 0 when none does', () => {
    const { pages: list } = snap(FIVE)
    expect([0, 1, 2, 3, 4].map((index) => getCarouselPageOfSlide(list, index))).toEqual([
      0, 0, 1, 1, 2,
    ])
    expect(getCarouselPageOfSlide([], 3)).toBe(0)
  })
})

describe('getCarouselModel', () => {
  it.each([
    { value: 0, slideCount: 5, expected: 0, adjusted: false },
    { value: 4, slideCount: 5, expected: 4, adjusted: false },
    { value: 5, slideCount: 5, expected: 4, adjusted: true },
    { value: -1, slideCount: 5, expected: 0, adjusted: true },
    { value: 1.5, slideCount: 5, expected: 1, adjusted: true },
    { value: Number.NaN, slideCount: 5, expected: 0, adjusted: true },
    { value: 0, slideCount: 0, expected: 0, adjusted: false },
    { value: 2, slideCount: 0, expected: 0, adjusted: true },
    { value: 0, slideCount: 1, expected: 0, adjusted: false },
  ])(
    'clamps $value with $slideCount slides to $expected',
    ({ value, slideCount, expected, adjusted }) => {
      const result = getCarouselModel({
        value,
        slideCount,
        align: 'start',
        slidesPerMove: 'auto',
        loop: false,
      })
      expect(result.value).toBe(expected)
      expect(result.adjusted).toBe(adjusted)
      expect(clampCarouselValue(value, slideCount)).toBe(expected)
    },
  )

  it('gives the page of the current slide and the page count', () => {
    expect(model({ value: 1 })).toMatchObject({ page: 0, pageCount: 3, slideCount: 5 })
    expect(model({ value: 3 })).toMatchObject({ page: 1, pageCount: 3 })
    expect(model({ value: 4 })).toMatchObject({ page: 2, pageCount: 3 })
  })

  it('has no pages and page 0 without slides', () => {
    expect(model({ slideCount: 0, layout: null })).toMatchObject({
      page: 0,
      pageCount: 0,
      value: 0,
    })
  })

  it('merges the labels', () => {
    expect(model({ labels: { next: 'Weiter' } }).labels).toEqual({
      ...DEFAULT_CAROUSEL_LABELS,
      next: 'Weiter',
    })
  })
})

describe('getCarouselControlState', () => {
  it('disables Previous on the first slide and moves Next to the next page', () => {
    const current = model({ value: 0 })
    expect(getCarouselControlState('previous', current)).toEqual({
      disabled: true,
      page: 0,
      value: 0,
      position: 0,
    })
    expect(getCarouselControlState('next', current)).toEqual({
      disabled: false,
      page: 1,
      value: 2,
      position: 800,
    })
  })

  it('disables Next on the last page and moves Previous to the page before', () => {
    const current = model({ value: 4 })
    expect(getCarouselControlState('next', current).disabled).toBe(true)
    expect(getCarouselControlState('previous', current)).toEqual({
      disabled: false,
      page: 1,
      value: 2,
      position: 800,
    })
  })

  it('takes Previous back to the start of the current page from a slide past it', () => {
    const current = model({ value: 1 })
    expect(current.page).toBe(0)
    expect(getCarouselControlState('previous', current)).toEqual({
      disabled: false,
      page: 0,
      value: 0,
      position: 0,
    })
    expect(getCarouselControlState('next', current).value).toBe(2)
  })

  it('takes Previous back by value before measuring', () => {
    const current = model({ layout: null, slidesPerMove: 2, value: 1 })
    expect(getCarouselControlState('previous', current)).toMatchObject({ disabled: false, page: 0 })
    expect(
      getCarouselControlState('previous', model({ layout: null, slidesPerMove: 2, value: 2 })),
    ).toMatchObject({ disabled: false, page: 0, value: 0 })
  })

  it('does not take Previous to the same position on a merged page', () => {
    const current = model({ slidesPerMove: 1, value: 4 })
    expect(current.page).toBe(3)
    expect(getCarouselControlState('previous', current)).toMatchObject({ page: 2, value: 2 })
  })

  it('rewinds across the ends with loop', () => {
    expect(getCarouselControlState('previous', model({ loop: true, value: 0 }))).toEqual({
      disabled: false,
      page: 2,
      value: 4,
      position: 1000,
    })
    expect(getCarouselControlState('next', model({ loop: true, value: 4 }))).toEqual({
      disabled: false,
      page: 0,
      value: 0,
      position: 0,
    })
  })

  it.each([
    { name: 'one slide', overrides: { slideCount: 1, layout: row([1000], 1000) } },
    { name: 'one page of two slides', overrides: { slideCount: 2, layout: row([300, 300], 1000) } },
    { name: 'no slides', overrides: { slideCount: 0, layout: null } },
  ])('disables both with $name, even with loop', ({ overrides }) => {
    for (const loop of [false, true]) {
      const current = model({ ...overrides, loop })
      expect(getCarouselControlState('previous', current).disabled).toBe(true)
      expect(getCarouselControlState('next', current).disabled).toBe(true)
    }
  })

  it('moves N slides with a number of slides per move', () => {
    const current = model({ slidesPerMove: 1, value: 1 })
    expect(getCarouselControlState('next', current).value).toBe(2)
    expect(getCarouselControlState('previous', current).value).toBe(0)
  })

  it('names the reasons of the controls', () => {
    expect(CAROUSEL_CONTROL_REASONS).toEqual({ previous: 'previous-press', next: 'next-press' })
  })
})

describe('getCarouselPageTarget', () => {
  it('goes to the first slide of a page and is null for a page that does not exist', () => {
    expect(getCarouselPageTarget(model(), 1)).toEqual({
      disabled: false,
      page: 1,
      value: 2,
      position: 800,
    })
    expect(getCarouselPageTarget(model(), 3)).toBe(null)
    expect(getCarouselPageTarget(model(), -1)).toBe(null)
  })
})

describe('getCarouselSlidesInView', () => {
  it('counts any visible part beyond a pixel', () => {
    expect(getCarouselSlidesInView(FIVE, 0)).toEqual([true, true, true, false, false])
    expect(getCarouselSlidesInView(FIVE, 400)).toEqual([false, true, true, true, false])
    expect(getCarouselSlidesInView(FIVE, 1000)).toEqual([false, false, true, true, true])
    const halves = row([500, 500, 500, 500], 1000)
    expect(getCarouselSlidesInView(halves, 0)).toEqual([true, true, false, false])
    expect(getCarouselSlidesInView(halves, 1)).toEqual([true, true, false, false])
    expect(getCarouselSlidesInView(halves, 2)).toEqual([true, true, true, false])
    expect(getCarouselSlidesInView(halves, 498)).toEqual([true, true, true, false])
    expect(getCarouselSlidesInView(halves, 499)).toEqual([false, true, true, false])
    expect(getCarouselSlidesInView(halves, 500)).toEqual([false, true, true, false])
  })

  it('does not count a slide without size', () => {
    expect(getCarouselSlidesInView(row([0, 500], 1000), 0)).toEqual([false, true])
  })
})

describe('isCarouselSlideInert', () => {
  it.each([
    { inView: false, focused: false, offscreenSlides: 'inert' as const, expected: true },
    { inView: true, focused: false, offscreenSlides: 'inert' as const, expected: false },
    { inView: false, focused: true, offscreenSlides: 'inert' as const, expected: false },
    { inView: undefined, focused: false, offscreenSlides: 'inert' as const, expected: false },
    { inView: false, focused: false, offscreenSlides: 'interactive' as const, expected: false },
  ])(
    'is $expected in view $inView, focused $focused, $offscreenSlides',
    ({ expected, ...options }) => {
      expect(isCarouselSlideInert(options)).toBe(expected)
    },
  )
})

describe('scroll axis', () => {
  it('reverses only a horizontal axis in RTL', () => {
    expect(isCarouselAxisReversed('horizontal', true)).toBe(true)
    expect(isCarouselAxisReversed('horizontal', false)).toBe(false)
    expect(isCarouselAxisReversed('vertical', true)).toBe(false)
  })

  it.each([
    { scroll: -300, orientation: 'horizontal' as const, rtl: true, expected: 300 },
    { scroll: 300, orientation: 'horizontal' as const, rtl: false, expected: 300 },
    { scroll: -300, orientation: 'horizontal' as const, rtl: false, expected: 0 },
    { scroll: 300, orientation: 'vertical' as const, rtl: true, expected: 300 },
    { scroll: -999.4, orientation: 'horizontal' as const, rtl: true, expected: 1000 },
    { scroll: -0.4, orientation: 'horizontal' as const, rtl: true, expected: 0 },
  ])(
    'normalizes $scroll ($orientation, rtl $rtl) to $expected',
    ({ scroll, orientation, rtl, expected }) => {
      expect(normalizeCarouselScrollOffset(scroll, { max: 1000, orientation, rtl })).toBe(expected)
    },
  )

  it('turns a position back into scrollLeft, negative in RTL', () => {
    expect(getCarouselScrollPosition(800, { orientation: 'horizontal', rtl: true })).toBe(-800)
    expect(getCarouselScrollPosition(800, { orientation: 'horizontal', rtl: false })).toBe(800)
    expect(getCarouselScrollPosition(800, { orientation: 'vertical', rtl: true })).toBe(800)
    expect(
      Object.is(getCarouselScrollPosition(0, { orientation: 'horizontal', rtl: true }), 0),
    ).toBe(true)
  })

  it('measures a slide from the start edge, the right one in RTL', () => {
    expect(
      measureCarouselSlide({
        slideStart: 450,
        slideEnd: 850,
        viewportStart: 50,
        viewportEnd: 1050,
        scrollOffset: 400,
        reversed: false,
      }),
    ).toEqual({ offset: 800, size: 400 })
    expect(
      measureCarouselSlide({
        slideStart: 250,
        slideEnd: 650,
        viewportStart: 50,
        viewportEnd: 1050,
        scrollOffset: 400,
        reversed: true,
      }),
    ).toEqual({ offset: 800, size: 400 })
  })
})

describe('texts', () => {
  it('uses the pattern example wording', () => {
    expect(DEFAULT_CAROUSEL_LABELS).toEqual({
      root: 'carousel',
      slide: 'slide',
      slideName: '{index} of {count}',
      previous: 'Previous slide',
      next: 'Next slide',
      autoplayStart: 'Start automatic slide show',
      autoplayStop: 'Stop automatic slide show',
      tabList: 'Choose slide to display',
      tab: 'Slide {index}',
      tabRange: 'Slides {start} to {end}',
      value: '{page} of {pageCount}',
    })
  })

  it('ignores an undefined override', () => {
    expect(getCarouselLabels({ previous: undefined, tab: 'Folie {index}' })).toEqual({
      ...DEFAULT_CAROUSEL_LABELS,
      tab: 'Folie {index}',
    })
    expect(getCarouselLabels(undefined)).toEqual(DEFAULT_CAROUSEL_LABELS)
    expect(getCarouselLabels(undefined)).not.toBe(DEFAULT_CAROUSEL_LABELS)
  })

  it('names a slide "N of M", 1-based', () => {
    expect(getCarouselSlideName(DEFAULT_CAROUSEL_LABELS, 1, 5)).toBe('2 of 5')
    expect(getCarouselSlideName(DEFAULT_CAROUSEL_LABELS, 0, 1)).toBe('1 of 1')
  })

  it('names a tab by its slide or its range of slides', () => {
    const [first, , last] = snap(FIVE).pages
    expect(getCarouselTabName(DEFAULT_CAROUSEL_LABELS, first)).toBe('Slides 1 to 2')
    expect(getCarouselTabName(DEFAULT_CAROUSEL_LABELS, last)).toBe('Slide 5')
  })

  it('writes the value as page of page count, empty without pages', () => {
    expect(getCarouselValueText(DEFAULT_CAROUSEL_LABELS, 1, 3)).toBe('2 of 3')
    expect(getCarouselValueText(DEFAULT_CAROUSEL_LABELS, 0, 0)).toBe('')
  })

  it('names the AutoplayControl after what pressing it does', () => {
    expect(getCarouselAutoplayControlName(DEFAULT_CAROUSEL_LABELS, true)).toBe(
      'Stop automatic slide show',
    )
    expect(getCarouselAutoplayControlName(DEFAULT_CAROUSEL_LABELS, false)).toBe(
      'Start automatic slide show',
    )
  })

  it('leaves an unknown placeholder as written', () => {
    expect(formatCarouselLabel('{index} / {total}', { index: 2 })).toBe('2 / {total}')
  })
})

describe('reduceCarouselRotation', () => {
  const playing = getInitialCarouselRotationState(true)
  const stopped = getInitialCarouselRotationState(false)

  it('runs the timer while playing with autoplay and no hold', () => {
    expect(getCarouselRotationStatus(playing, true)).toEqual({
      rotating: true,
      paused: false,
      ariaLive: 'off',
    })
    expect(getCarouselRotationStatus(playing, false)).toEqual({
      rotating: false,
      paused: false,
      ariaLive: 'polite',
    })
    expect(getCarouselRotationStatus(stopped, true).rotating).toBe(false)
  })

  it.each([
    { name: 'hover', hold: 'hover-start', release: 'hover-end' },
    { name: 'a hidden page', hold: 'page-hidden', release: 'page-visible' },
    { name: 'a drag', hold: 'drag-start', release: 'drag-end' },
  ] as const)('holds rotation during $name without changing playing', ({ hold, release }) => {
    const held = run(playing, { type: hold })
    expect(held.changes).toEqual([])
    expect(held.state.playing).toBe(true)
    expect(getCarouselRotationStatus(held.state, true)).toEqual({
      rotating: false,
      paused: true,
      ariaLive: 'polite',
    })
    const released = run(held.state, { type: release })
    expect(released.changes).toEqual([])
    expect(getCarouselRotationStatus(released.state, true).rotating).toBe(true)
  })

  it('stops on keyboard focus and does not restart when focus leaves', () => {
    const result = run(playing, { type: 'focus-visible-in' })
    expect(result.changes).toEqual([{ playing: false, reason: 'focus-in' }])
    expect(result.state.playing).toBe(false)
  })

  it('toggles with the control, which then ignores hover and keyboard focus', () => {
    const started = run(stopped, { type: 'control-press' })
    expect(started.changes).toEqual([{ playing: true, reason: 'autoplay-press' }])
    expect(started.state.userStarted).toBe(true)
    const hovered = run(started.state, { type: 'hover-start' }, { type: 'focus-visible-in' })
    expect(hovered.changes).toEqual([])
    expect(getCarouselRotationStatus(hovered.state, true).rotating).toBe(true)
    const hidden = run(hovered.state, { type: 'page-hidden' })
    expect(getCarouselRotationStatus(hidden.state, true).paused).toBe(true)
    const stoppedAgain = run(hovered.state, { type: 'control-press' })
    expect(stoppedAgain.changes).toEqual([{ playing: false, reason: 'autoplay-press' }])
    expect(stoppedAgain.state.userStarted).toBe(false)
    expect(
      run(stoppedAgain.state, { type: 'control-press' }, { type: 'hover-start' }).changes,
    ).toEqual([{ playing: true, reason: 'autoplay-press' }])
  })

  it('starts rotation from a stop by focus with the control', () => {
    const result = run(playing, { type: 'focus-visible-in' }, { type: 'control-press' })
    expect(result.state.playing).toBe(true)
    expect(result.state.userStarted).toBe(true)
  })

  it.each([
    REASONS.previousPress,
    REASONS.nextPress,
    REASONS.itemPress,
    REASONS.keyboard,
    REASONS.scroll,
    REASONS.drag,
  ] as const)('stops on user navigation with reason %s', (reason) => {
    expect(run(playing, { type: 'user-navigation', reason }).changes).toEqual([
      { playing: false, reason },
    ])
    expect(run(stopped, { type: 'user-navigation', reason }).changes).toEqual([])
  })

  it('stops on navigation even after the control started it', () => {
    const result = run(
      stopped,
      { type: 'control-press' },
      { type: 'user-navigation', reason: 'next-press' },
    )
    expect(result.state).toMatchObject({ playing: false, userStarted: false })
  })

  it('starts stopped under reduced motion with reason initial', () => {
    expect(run(playing, { type: 'reduced-motion' }).changes).toEqual([
      { playing: false, reason: 'initial' },
    ])
    expect(run(stopped, { type: 'reduced-motion' }).changes).toEqual([])
  })

  it('stops at the end with reason autoplay', () => {
    expect(run(playing, { type: 'reached-end' }).changes).toEqual([
      { playing: false, reason: 'autoplay' },
    ])
  })

  it('plays and stops imperatively without ignoring holds', () => {
    const started = run(stopped, { type: 'play' })
    expect(started.changes).toEqual([{ playing: true, reason: 'imperative-action' }])
    expect(started.state.userStarted).toBe(false)
    expect(run(started.state, { type: 'stop' }).changes).toEqual([
      { playing: false, reason: 'imperative-action' },
    ])
    expect(run(started.state, { type: 'play' }).changes).toEqual([])
  })

  it('takes a controlled playing without a change', () => {
    const result = run(stopped, { type: 'control-press' }, { type: 'sync', playing: false })
    expect(result.changes).toEqual([{ playing: true, reason: 'autoplay-press' }])
    expect(result.state).toMatchObject({ playing: false, userStarted: false })
    expect(run(stopped, { type: 'sync', playing: true }).state.playing).toBe(true)
  })
})

describe('getCarouselAutoplayStep', () => {
  it('advances to the next page', () => {
    expect(getCarouselAutoplayStep(model({ value: 0 }))).toEqual({
      type: 'advance',
      target: { disabled: false, page: 1, value: 2, position: 800 },
    })
  })

  it('stops on the last page without loop and wraps with it', () => {
    expect(getCarouselAutoplayStep(model({ value: 4 }))).toEqual({ type: 'stop' })
    expect(getCarouselAutoplayStep(model({ value: 4, loop: true }))).toMatchObject({
      type: 'advance',
      target: { page: 0, value: 0 },
    })
  })

  it('does nothing with fewer than two pages', () => {
    expect(getCarouselAutoplayStep(model({ slideCount: 1, layout: row([1000], 1000) }))).toEqual({
      type: 'none',
    })
    expect(getCarouselAutoplayStep(model({ slideCount: 0, layout: null, loop: true }))).toEqual({
      type: 'none',
    })
  })
})

describe('getCarouselTabKeyDownIndex', () => {
  it.each([
    { pressed: 'ArrowRight', index: 1, expected: 2 },
    { pressed: 'ArrowLeft', index: 1, expected: 0 },
    { pressed: 'ArrowRight', index: 3, expected: 0 },
    { pressed: 'ArrowLeft', index: 0, expected: 3 },
    { pressed: 'Home', index: 2, expected: 0 },
    { pressed: 'End', index: 1, expected: 3 },
    { pressed: 'Home', index: 0, expected: null },
    { pressed: 'ArrowDown', index: 1, expected: null },
    { pressed: 'ArrowUp', index: 1, expected: null },
    { pressed: 'Enter', index: 1, expected: null },
  ])('moves from $index on $pressed to $expected', ({ pressed, index, expected }) => {
    expect(key(pressed, index)).toBe(expected)
  })

  it('mirrors Left and Right in RTL', () => {
    expect(key('ArrowLeft', 1, { rtl: true })).toBe(2)
    expect(key('ArrowRight', 1, { rtl: true })).toBe(0)
    expect(key('ArrowRight', 0, { rtl: true })).toBe(3)
  })

  it('uses Up and Down when vertical, not mirrored in RTL', () => {
    expect(key('ArrowDown', 1, { orientation: 'vertical' })).toBe(2)
    expect(key('ArrowUp', 1, { orientation: 'vertical', rtl: true })).toBe(0)
    expect(key('ArrowRight', 1, { orientation: 'vertical' })).toBe(null)
    expect(key('ArrowLeft', 1, { orientation: 'vertical' })).toBe(null)
  })

  it('stops at the ends without loopFocus', () => {
    expect(key('ArrowRight', 3, { loopFocus: false })).toBe(null)
    expect(key('ArrowLeft', 0, { loopFocus: false })).toBe(null)
    expect(key('End', 0, { loopFocus: false })).toBe(3)
  })

  it('skips disabled tabs', () => {
    const disabled = [true, false, true, false]
    expect(key('ArrowRight', 1, { disabled })).toBe(3)
    expect(key('ArrowRight', 3, { disabled })).toBe(1)
    expect(key('Home', 3, { disabled })).toBe(1)
    expect(key('End', 1, { disabled: [false, false, false, true] })).toBe(2)
  })

  it('does not move with one tab or none', () => {
    expect(key('ArrowRight', 0, { count: 1 })).toBe(null)
    expect(key('End', 0, { count: 0 })).toBe(null)
  })
})

describe('change details', () => {
  it('carries the page and the page count', () => {
    const details = createCarouselChangeDetails(REASONS.scroll, { page: 1, pageCount: 3 })
    expect(details).toMatchObject({ reason: 'scroll', page: 1, pageCount: 3, isCanceled: false })
    details.cancel()
    expect(details.isCanceled).toBe(true)
  })

  it('carries a playing reason', () => {
    expect(createCarouselPlayingChangeDetails(REASONS.focusIn).reason).toBe('focus-in')
  })
})

describe('REASONS', () => {
  it('has the carousel reasons', () => {
    expect(REASONS).toMatchObject({
      scroll: 'scroll',
      autoplay: 'autoplay',
      autoplayPress: 'autoplay-press',
      focusIn: 'focus-in',
    })
  })
})
