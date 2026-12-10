// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AnchoredPosition } from '../../src/popups/anchoredPosition'
import type { AnchoredPositionParams } from '../../src/popups/anchoredPosition'

const VIEWPORT = 1000

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function box(element: HTMLElement, size: { width: number; height: number }) {
  for (const [name, key] of [
    ['offsetWidth', 'width'],
    ['offsetHeight', 'height'],
    ['clientWidth', 'width'],
    ['clientHeight', 'height'],
  ] as const) {
    Object.defineProperty(element, name, { configurable: true, get: () => size[key] })
  }
  element.style.width = `${size.width}px`
  element.style.height = `${size.height}px`
}

describe('AnchoredPosition', () => {
  const cleanups: (() => void)[] = []

  beforeEach(() => {
    box(document.documentElement, { width: VIEWPORT, height: VIEWPORT })
  })

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup()
    delete (document.documentElement as Partial<HTMLElement>).offsetWidth
    delete (document.documentElement as Partial<HTMLElement>).offsetHeight
    delete (document.documentElement as Partial<HTMLElement>).clientWidth
    delete (document.documentElement as Partial<HTMLElement>).clientHeight
  })

  /** A popup below an anchor near the viewport's bottom edge: it flips while it is tall. */
  function place(lazyFlip: AnchoredPositionParams['lazyFlip']) {
    const size = { width: 100, height: 400 }
    const floating = document.createElement('div')
    box(floating, size)
    document.body.append(floating)
    const reference = {
      getBoundingClientRect: () => new DOMRect(100, 700, 50, 20),
    }
    const sides: string[] = []
    const position = new AnchoredPosition(
      () => ({
        props: { side: 'bottom', align: 'start' },
        collisionAvoidance: {},
        rtl: false,
        mounted: true,
        keepMounted: false,
        reference,
        domReference: null,
        floating,
        adaptiveOrigin: undefined,
        lazyFlip,
      }),
      (result) => sides.push(result.side),
      { rootStore: null, open: () => true },
    )
    cleanups.push(() => {
      position.dispose()
      floating.remove()
    })
    return {
      position,
      size,
      side: () => sides[sides.length - 1],
    }
  }

  it.each([
    { name: 'omitted', props: {}, side: 'bottom' },
    { name: 'top', props: { side: 'top' }, side: 'top' },
  ])('places the popup on the $side side when `side` is $name', async ({ props, side }) => {
    const floating = document.createElement('div')
    box(floating, { width: 100, height: 40 })
    document.body.append(floating)
    const sides: string[] = []
    const position = new AnchoredPosition(
      () => ({
        props,
        collisionAvoidance: {},
        rtl: false,
        mounted: true,
        keepMounted: false,
        reference: { getBoundingClientRect: () => new DOMRect(400, 480, 50, 20) },
        domReference: null,
        floating,
        adaptiveOrigin: undefined,
        lazyFlip: false,
      }),
      (result) => sides.push(result.side),
      { rootStore: null, open: () => true },
    )
    cleanups.push(() => {
      position.dispose()
      floating.remove()
    })
    position.sync()
    await settle()
    expect(sides[sides.length - 1]).toBe(side)
  })

  async function flipThenShrink(lazyFlip: AnchoredPositionParams['lazyFlip']) {
    const placed = place(lazyFlip)
    placed.position.sync()
    await settle()
    expect(placed.side()).toBe('top')
    placed.size.height = 40
    placed.position.update()
    await settle()
    return placed.side()
  }

  it('flips back to the requested side once the popup fits again without lazyFlip', async () => {
    expect(await flipThenShrink(false)).toBe('bottom')
  })

  it.each([
    { name: 'the side', lazyFlip: true as const },
    { name: 'the placement', lazyFlip: 'placement' as const },
  ])(
    'keeps the flipped side while the popup shrinks with lazyFlip locking $name',
    async ({ lazyFlip }) => {
      expect(await flipThenShrink(lazyFlip)).toBe('top')
    },
  )
})
