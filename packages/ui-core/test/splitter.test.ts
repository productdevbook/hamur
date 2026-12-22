import { describe, expect, it } from 'vitest'
import {
  REASONS,
  areSplitterValuesEqual,
  createSplitterChangeDetails,
  formatSplitterValueText,
  getSplitterDragLayout,
  getSplitterExpandSize,
  getSplitterInitialLayout,
  getSplitterKeyDownLayout,
  getSplitterLayoutAtSize,
  getSplitterPanelStyle,
  getSplitterPendingKeys,
  getSplitterPrimaryPanelIndex,
  getSplitterRootStyle,
  getSplitterSeparatorOrientation,
  getSplitterSeparatorValues,
  getSplitterSizeCss,
  getSplitterSizes,
  getSplitterValue,
  isSplitterPanelCollapsed,
  isSplitterSizeAbsolute,
  moveSplitterSeparator,
  parseSplitterSize,
  reconcileSplitterLayout,
  rememberSplitterExpandSizes,
  resizeSplitterPanel,
  resolveSplitterPanelConstraints,
  resolveSplitterPendingLayout,
  resolveSplitterSize,
  roundSplitterSize,
  toggleSplitterPanel,
  validateSplitterLayout,
} from '../src'
import type { SplitterMetrics, SplitterPanelInput } from '../src'

function metrics(size: number, extra: Partial<SplitterMetrics> = {}): SplitterMetrics {
  return {
    size,
    rootFontSize: 16,
    fontSize: 20,
    viewportWidth: 1200,
    viewportHeight: 800,
    ...extra,
  }
}

function panels(...inputs: Partial<SplitterPanelInput>[]): SplitterPanelInput[] {
  return inputs.map((input, index) => ({ key: String.fromCharCode(97 + index), ...input }))
}

function constraintsOf(inputs: SplitterPanelInput[], at: SplitterMetrics | null = null) {
  return inputs.map((panel) => resolveSplitterPanelConstraints(panel, at))
}

function plain(count: number) {
  return constraintsOf(panels(...Array.from({ length: count }, () => ({}))))
}

function close(actual: readonly number[], expected: readonly number[]) {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 6))
}

const key = (name: string, shiftKey = false) => ({ key: name, shiftKey })

describe('units', () => {
  it.each([
    { size: 25, expected: { value: 25, unit: '%' } },
    { size: '25', expected: { value: 25, unit: '%' } },
    { size: '25%', expected: { value: 25, unit: '%' } },
    { size: '240px', expected: { value: 240, unit: 'px' } },
    { size: '1.5rem', expected: { value: 1.5, unit: 'rem' } },
    { size: '.5em', expected: { value: 0.5, unit: 'em' } },
    { size: '10vw', expected: { value: 10, unit: 'vw' } },
    { size: '10vh', expected: { value: 10, unit: 'vh' } },
    { size: ' 12px ', expected: { value: 12, unit: 'px' } },
  ])('parses $size', ({ size, expected }) => {
    expect(parseSplitterSize(size)).toEqual(expected)
  })

  it.each([
    { size: 'abc' },
    { size: '10 px' },
    { size: '10pt' },
    { size: '' },
    { size: Number.NaN },
    { size: Infinity },
    { size: undefined },
    { size: null },
  ])('rejects $size', ({ size }) => {
    expect(parseSplitterSize(size)).toBe(null)
    expect(resolveSplitterSize(size, metrics(1000))).toBe(null)
  })

  it.each([
    { size: '200px', expected: 20 },
    { size: '2rem', expected: 3.2 },
    { size: '5em', expected: 10 },
    { size: '10vw', expected: 12 },
    { size: '25vh', expected: 20 },
    { size: '30%', expected: 30 },
    { size: 30, expected: 30 },
  ])('converts $size to percent of the shared space', ({ size, expected }) => {
    expect(resolveSplitterSize(size, metrics(1000))).toBeCloseTo(expected, 9)
  })

  it('resolves only percent sizes without metrics or with a zero size', () => {
    expect(resolveSplitterSize('200px', null)).toBe(null)
    expect(resolveSplitterSize('200px', metrics(0))).toBe(null)
    expect(resolveSplitterSize('40%', null)).toBe(40)
    expect(resolveSplitterSize(40, metrics(0))).toBe(40)
  })

  it('tells absolute units apart and writes them as CSS lengths', () => {
    expect(isSplitterSizeAbsolute('2rem')).toBe(true)
    expect(isSplitterSizeAbsolute('20%')).toBe(false)
    expect(isSplitterSizeAbsolute(20)).toBe(false)
    expect(isSplitterSizeAbsolute('bad')).toBe(false)
    expect(getSplitterSizeCss('200px')).toBe('200px')
    expect(getSplitterSizeCss(' 1.5rem')).toBe('1.5rem')
    expect(getSplitterSizeCss('20%')).toBe(undefined)
    expect(getSplitterSizeCss(20)).toBe(undefined)
    expect(getSplitterSizeCss(undefined)).toBe(undefined)
    expect(getSplitterSizeCss('bad')).toBe(undefined)
  })
})

describe('resolveSplitterPanelConstraints', () => {
  it('applies the defaults of the spec', () => {
    expect(resolveSplitterPanelConstraints({ key: 'a' }, null)).toEqual({
      key: 'a',
      minSize: 0,
      maxSize: 100,
      collapsible: false,
      collapsedSize: 0,
      collapseThreshold: 0,
      resizeBehavior: 'preserve-relative-size',
      disabled: false,
    })
  })

  it('defaults the collapse threshold to half the distance from collapsedSize to minSize', () => {
    const panel = { key: 'a', minSize: 30, collapsible: true, collapsedSize: 10 }
    expect(resolveSplitterPanelConstraints(panel, null).collapseThreshold).toBe(10)
    expect(
      resolveSplitterPanelConstraints({ ...panel, collapseThreshold: '50px' }, metrics(1000))
        .collapseThreshold,
    ).toBe(5)
    expect(
      resolveSplitterPanelConstraints({ ...panel, collapseThreshold: 90 }, null).collapseThreshold,
    ).toBe(20)
  })

  it('keeps maxSize at least minSize and collapsedSize at most minSize, within 0..100', () => {
    const resolved = resolveSplitterPanelConstraints(
      { key: 'a', minSize: '600px', maxSize: 40, collapsedSize: 80 },
      metrics(500),
    )
    expect(resolved.minSize).toBe(100)
    expect(resolved.maxSize).toBe(100)
    expect(resolved.collapsedSize).toBe(80)
    expect(
      resolveSplitterPanelConstraints({ key: 'a', minSize: 30, collapsedSize: 50 }, null)
        .collapsedSize,
    ).toBe(30)
  })

  it('carries px constraints to the defaults without metrics, so nothing is NaN', () => {
    const resolved = resolveSplitterPanelConstraints(
      { key: 'a', minSize: '200px', maxSize: '400px', collapsible: true, collapsedSize: '40px' },
      null,
    )
    expect(resolved).toMatchObject({ minSize: 0, maxSize: 100, collapsedSize: 0 })
    expect(resolved.collapseThreshold).toBe(0)
  })
})

describe('getSplitterInitialLayout', () => {
  it.each([
    {
      name: 'value for every panel',
      inputs: [{}, {}],
      value: { a: 30, b: 70 },
      defaultValue: { a: 50, b: 50 },
      expected: [30, 70],
    },
    {
      name: 'defaultValue for every panel',
      inputs: [{}, {}],
      value: undefined,
      defaultValue: { a: 25, b: 75 },
      expected: [25, 75],
    },
    {
      name: 'defaultSize for every panel',
      inputs: [{ defaultSize: 20 }, { defaultSize: '80%' }],
      value: undefined,
      defaultValue: undefined,
      expected: [20, 80],
    },
    {
      name: 'even shares',
      inputs: [{}, {}, {}, {}],
      value: undefined,
      defaultValue: undefined,
      expected: [25, 25, 25, 25],
    },
    {
      name: 'value, then defaultValue, then defaultSize, then an even share of what is left',
      inputs: [{ defaultSize: 50 }, { defaultSize: 50 }, { defaultSize: 10 }, {}, {}],
      value: { a: 20 },
      defaultValue: { a: 40, b: 30 },
      expected: [20, 30, 10, 20, 20],
    },
    {
      name: 'nothing left for the even shares',
      inputs: [{ defaultSize: 60 }, { defaultSize: 40 }, {}],
      value: undefined,
      defaultValue: undefined,
      expected: [60, 40, 0],
    },
  ])('takes $name', ({ inputs, value, defaultValue, expected }) => {
    const list = panels(...inputs)
    close(
      getSplitterInitialLayout({
        panels: list,
        constraints: constraintsOf(list),
        value,
        defaultValue,
        metrics: null,
      }),
      expected,
    )
  })

  it('resolves a px defaultSize with metrics, and shares evenly without them', () => {
    const list = panels({ defaultSize: '250px' }, {})
    const at = metrics(1000)
    close(
      getSplitterInitialLayout({ panels: list, constraints: constraintsOf(list, at), metrics: at }),
      [25, 75],
    )
    close(
      getSplitterInitialLayout({ panels: list, constraints: constraintsOf(list), metrics: null }),
      [50, 50],
    )
  })

  it('validates the result', () => {
    const list = panels({ minSize: 40 }, { maxSize: 50 })
    close(
      getSplitterInitialLayout({
        panels: list,
        constraints: constraintsOf(list),
        defaultValue: { a: 10, b: 90 },
        metrics: null,
      }),
      [50, 50],
    )
  })
})

describe('validateSplitterLayout', () => {
  it('scales sizes that do not sum to 100 and shares evenly when they sum to 0', () => {
    close(validateSplitterLayout([10, 30], plain(2)), [25, 75])
    close(validateSplitterLayout([0, 0, 0], plain(3)), [100 / 3, 100 / 3, 100 / 3])
    close(validateSplitterLayout([Number.NaN, 50], plain(2)), [0, 100])
  })

  it('clamps to min and max and spreads the difference over the panels in order', () => {
    const list = panels({ minSize: 30 }, { maxSize: 40 }, {})
    close(validateSplitterLayout([10, 50, 40], constraintsOf(list)), [30, 30, 40])
  })

  it('collapses a collapsible panel below its threshold, and lifts it to minSize above', () => {
    const list = panels({ minSize: 20, collapsible: true }, {})
    close(validateSplitterLayout([9, 91], constraintsOf(list)), [0, 100])
    close(validateSplitterLayout([11, 89], constraintsOf(list)), [20, 80])
  })

  it('spreads over enabled, expanded panels first', () => {
    const list = panels({ disabled: true }, { collapsible: true, minSize: 10 }, { maxSize: 50 })
    close(validateSplitterLayout([40, 0, 60], constraintsOf(list)), [50, 0, 50])
  })

  it('always sums to 100, the last panel taking what no panel can', () => {
    const list = panels({ maxSize: 20 }, { maxSize: 20 })
    const result = validateSplitterLayout([50, 50], constraintsOf(list))
    close(result, [20, 80])
    expect(validateSplitterLayout([], [])).toEqual([])
  })
})

describe('moveSplitterSeparator', () => {
  it('moves a separator between two panels and stops at their constraints', () => {
    const list = constraintsOf(panels({ maxSize: 70 }, { minSize: 20 }))
    close(moveSplitterSeparator([50, 50], list, 0, 10), [60, 40])
    close(moveSplitterSeparator([50, 50], list, 0, 40), [70, 30])
    close(moveSplitterSeparator([50, 50], list, 0, -60), [0, 100])
  })

  it('returns the sizes unchanged for no move or a separator that does not exist', () => {
    close(moveSplitterSeparator([50, 50], plain(2), 0, 0), [50, 50])
    close(moveSplitterSeparator([50, 50], plain(2), 1, 10), [50, 50])
    close(moveSplitterSeparator([50, 50], plain(2), -1, 10), [50, 50])
  })

  it('cascades forward over three panels, nearest first', () => {
    const list = constraintsOf(panels({}, { minSize: 10 }, { minSize: 10 }))
    close(moveSplitterSeparator([30, 40, 30], list, 0, 20), [50, 20, 30])
    close(moveSplitterSeparator([30, 40, 30], list, 0, 40), [70, 10, 20])
    close(moveSplitterSeparator([30, 40, 30], list, 0, 70), [80, 10, 10])
  })

  it('cascades backward over four panels, nearest first', () => {
    const list = constraintsOf(panels({ minSize: 5 }, { minSize: 10 }, { minSize: 10 }, {}))
    close(moveSplitterSeparator([25, 25, 25, 25], list, 2, -20), [25, 20, 10, 45])
    close(moveSplitterSeparator([25, 25, 25, 25], list, 2, -40), [15, 10, 10, 65])
    close(moveSplitterSeparator([25, 25, 25, 25], list, 2, -60), [5, 10, 10, 75])
  })

  it('grows the nearest panel to its max, then the next one', () => {
    const list = constraintsOf(panels({ maxSize: 30 }, { maxSize: 30 }, {}))
    close(moveSplitterSeparator([20, 20, 60], list, 1, 30), [30, 30, 40])
  })

  it('skips disabled panels on both sides', () => {
    const list = constraintsOf(panels({}, { disabled: true }, {}))
    close(moveSplitterSeparator([30, 30, 40], list, 1, 10), [40, 30, 30])
    close(moveSplitterSeparator([30, 30, 40], list, 0, 10), [40, 30, 30])
    const fixed = constraintsOf(panels({ disabled: true }, {}))
    close(moveSplitterSeparator([30, 70], fixed, 0, 10), [30, 70])
  })

  describe('collapse threshold', () => {
    const list = constraintsOf(panels({ minSize: 20, collapsible: true }, {}))

    it('stops a shrinking panel at minSize until the move reaches the threshold', () => {
      close(moveSplitterSeparator([30, 70], list, 0, -15), [20, 80])
      close(moveSplitterSeparator([30, 70], list, 0, -19.9), [20, 80])
    })

    it('collapses it once the move reaches the threshold', () => {
      close(moveSplitterSeparator([30, 70], list, 0, -20), [0, 100])
      close(moveSplitterSeparator([30, 70], list, 0, -25), [0, 100])
    })

    it('keeps a collapsed panel until the move reaches the threshold, then expands to minSize', () => {
      close(moveSplitterSeparator([0, 100], list, 0, 9), [0, 100])
      close(moveSplitterSeparator([0, 100], list, 0, 10), [20, 80])
      close(moveSplitterSeparator([0, 100], list, 0, 35), [35, 65])
    })

    it('collapses to collapsedSize, not to minSize', () => {
      const rail = constraintsOf(panels({ minSize: 20, collapsible: true, collapsedSize: 4 }, {}))
      close(moveSplitterSeparator([30, 70], rail, 0, -30), [4, 96])
      close(moveSplitterSeparator([4, 96], rail, 0, 7), [4, 96])
      close(moveSplitterSeparator([4, 96], rail, 0, 8), [20, 80])
    })

    it('does not collapse when the other side cannot take the space', () => {
      const tight = constraintsOf(panels({ minSize: 20, collapsible: true }, { maxSize: 75 }))
      close(moveSplitterSeparator([30, 70], tight, 0, -25), [25, 75])
    })

    it('does not expand when the other side cannot give minSize', () => {
      const tight = constraintsOf(panels({ minSize: 20, collapsible: true }, { minSize: 85 }))
      close(moveSplitterSeparator([0, 100], tight, 0, 15), [0, 100])
    })

    it('collapses a panel past the nearest one in the cascade at its own threshold', () => {
      const three = constraintsOf(panels({ minSize: 20, collapsible: true }, { minSize: 10 }, {}))
      close(moveSplitterSeparator([30, 30, 40], three, 1, -25), [25, 10, 65])
      close(moveSplitterSeparator([30, 30, 40], three, 1, -45), [0, 10, 90])
    })
  })
})

describe('resizeSplitterPanel', () => {
  it('moves the separator after the panel, or before the last one', () => {
    close(resizeSplitterPanel([30, 40, 30], plain(3), 0, 50), [50, 20, 30])
    close(resizeSplitterPanel([30, 40, 30], plain(3), 2, 50), [30, 20, 50])
    close(resizeSplitterPanel([30, 40, 30], plain(3), 1, 50, 0), [20, 50, 30])
  })

  it('ignores a panel that does not exist or a size that is not finite', () => {
    close(resizeSplitterPanel([30, 70], plain(2), 2, 50), [30, 70])
    close(resizeSplitterPanel([30, 70], plain(2), 0, Number.NaN), [30, 70])
  })
})

describe('getSplitterSeparatorValues', () => {
  it('reports each separator of a four-panel group from its own primary panel', () => {
    const list = constraintsOf(
      panels({ minSize: 10 }, { minSize: 10, maxSize: 40 }, { minSize: 5 }, { minSize: 20 }),
    )
    const sizes = [25, 25, 25, 25]
    const values = [0, 1, 2].map((index) =>
      getSplitterSeparatorValues({ sizes, constraints: list, index, primaryPanel: 'before' }),
    )
    expect(values.map(({ panel, size, min, max }) => ({ panel, size, min, max }))).toEqual([
      { panel: 0, size: 25, min: 10, max: 65 },
      { panel: 1, size: 25, min: 10, max: 40 },
      { panel: 2, size: 25, min: 5, max: 30 },
    ])
  })

  it('reports the panel after the separator with primaryPanel "after"', () => {
    const list = constraintsOf(panels({}, { minSize: 15, maxSize: 60 }))
    const values = getSplitterSeparatorValues({
      sizes: [70, 30],
      constraints: list,
      index: 0,
      primaryPanel: 'after',
    })
    expect(values).toMatchObject({ panel: 1, size: 30, min: 15, max: 60 })
    expect(getSplitterPrimaryPanelIndex(0, 'after')).toBe(1)
    expect(getSplitterPrimaryPanelIndex(0, 'before')).toBe(0)
  })

  it('reports collapsedSize as the minimum of a collapsible panel, and the edges', () => {
    const list = constraintsOf(panels({ minSize: 20, collapsible: true, collapsedSize: 5 }, {}))
    const at = (sizes: number[]) =>
      getSplitterSeparatorValues({ sizes, constraints: list, index: 0, primaryPanel: 'before' })
    expect(at([30, 70])).toMatchObject({ min: 5, max: 100, atMin: false, atMax: false })
    expect(at([5, 95])).toMatchObject({ atMin: true, atMax: false })
    expect(at([100, 0])).toMatchObject({ atMin: false, atMax: true })
  })

  it('rounds a size to the decimals of the step', () => {
    expect(roundSplitterSize(20.0401, 1)).toBe(20)
    expect(roundSplitterSize(20.0461, 0.1)).toBe(20)
    expect(roundSplitterSize(20.0561, 0.01)).toBe(20.06)
    expect(roundSplitterSize(20.6, 0)).toBe(21)
    expect(roundSplitterSize(20.66, '0.5%')).toBe(20.7)
  })

  it('rounds to a whole percent for a step with a unit other than percent', () => {
    expect(roundSplitterSize(20.6, '10px')).toBe(21)
    expect(roundSplitterSize(20.6, '0.5rem')).toBe(21)
  })

  it('gives no size in px with change details made without a measurement', () => {
    expect(createSplitterChangeDetails(REASONS.drag).getSizeInPixels('a')).toBe(null)
    const details = createSplitterChangeDetails(REASONS.drag, undefined, undefined, () => 120)
    expect(details.getSizeInPixels('a')).toBe(120)
  })
})

describe('the note’s example', () => {
  const list = panels(
    { key: 'nav', minSize: '200px', collapsible: true },
    { key: 'main' },
    { key: 'aside', maxSize: 40 },
  )
  const at = metrics(998)
  const constraints = constraintsOf(list, at)
  const sizes = getSplitterInitialLayout({
    panels: list,
    constraints,
    defaultValue: { nav: 20, main: 60, aside: 20 },
    metrics: at,
  })
  const keyDown = (name: string) =>
    getSplitterKeyDownLayout({
      ...key(name),
      orientation: 'horizontal',
      rtl: false,
      step: 1,
      largeStep: 10,
      primaryPanel: 'before',
      sizes,
      constraints,
      index: 0,
      expandSize: 20,
    })

  it('resolves the px minimum into the layout at the first measurement', () => {
    close(sizes, [20000 / 998, 60 - (20000 / 998 - 20), 20])
    expect(constraints[0].collapseThreshold).toBeCloseTo(10000 / 998, 9)
  })

  it('reports the separator after nav from 0 (collapsible) to 100 (the cascade)', () => {
    const values = getSplitterSeparatorValues({
      sizes,
      constraints,
      index: 0,
      primaryPanel: 'before',
    })
    expect(roundSplitterSize(values.size, 1)).toBe(20)
    expect(values.min).toBe(0)
    expect(values.max).toBe(100)
  })

  it('refuses ArrowLeft at minSize and collapses nav with Home', () => {
    close(keyDown('ArrowLeft')!, sizes)
    close(keyDown('Home')!, [0, sizes[1] + sizes[0], 20])
  })
})

describe('getSplitterKeyDownLayout', () => {
  const base = {
    shiftKey: false,
    orientation: 'horizontal' as const,
    rtl: false,
    step: 1,
    largeStep: 10,
    primaryPanel: 'before' as const,
    sizes: [50, 50],
    constraints: plain(2),
    index: 0,
    expandSize: 30,
  }

  it.each([
    { name: 'ArrowRight', options: {}, expected: [51, 49] },
    { name: 'ArrowLeft', options: {}, expected: [49, 51] },
    { name: 'ArrowRight', options: { shiftKey: true }, expected: [60, 40] },
    { name: 'ArrowLeft', options: { shiftKey: true }, expected: [40, 60] },
    { name: 'ArrowRight', options: { rtl: true }, expected: [49, 51] },
    { name: 'ArrowLeft', options: { rtl: true }, expected: [51, 49] },
    { name: 'ArrowDown', options: { orientation: 'vertical' }, expected: [51, 49] },
    { name: 'ArrowUp', options: { orientation: 'vertical' }, expected: [49, 51] },
    { name: 'ArrowUp', options: { orientation: 'vertical', rtl: true }, expected: [49, 51] },
    { name: 'ArrowDown', options: { orientation: 'vertical', shiftKey: true }, expected: [60, 40] },
    { name: 'PageUp', options: {}, expected: [60, 40] },
    { name: 'PageDown', options: {}, expected: [40, 60] },
    { name: 'PageUp', options: { primaryPanel: 'after' }, expected: [40, 60] },
    { name: 'PageDown', options: { primaryPanel: 'after' }, expected: [60, 40] },
    { name: 'Home', options: {}, expected: [0, 100] },
    { name: 'End', options: {}, expected: [100, 0] },
    { name: 'Home', options: { primaryPanel: 'after' }, expected: [100, 0] },
    { name: 'End', options: { primaryPanel: 'after' }, expected: [0, 100] },
    { name: 'ArrowRight', options: { step: 2.5 }, expected: [52.5, 47.5] },
  ])('$name with $options', ({ name, options, expected }) => {
    close(getSplitterKeyDownLayout({ ...base, ...options, key: name })!, expected)
  })

  it.each([
    { name: 'ArrowUp', orientation: 'horizontal' as const },
    { name: 'ArrowDown', orientation: 'horizontal' as const },
    { name: 'ArrowLeft', orientation: 'vertical' as const },
    { name: 'ArrowRight', orientation: 'vertical' as const },
    { name: 'Escape', orientation: 'horizontal' as const },
    { name: 'F6', orientation: 'horizontal' as const },
    { name: 'Enter', orientation: 'horizontal' as const },
  ])(
    'does not handle $name in a $orientation Root (or a panel that is not collapsible)',
    ({ name, orientation }) => {
      expect(getSplitterKeyDownLayout({ ...base, key: name, orientation })).toBe(null)
    },
  )

  it('takes Home and End to the reachable bounds, not past the other side', () => {
    const constraints = constraintsOf(panels({ minSize: 10, maxSize: 70 }, { minSize: 20 }))
    close(getSplitterKeyDownLayout({ ...base, constraints, key: 'Home' })!, [10, 90])
    close(getSplitterKeyDownLayout({ ...base, constraints, key: 'End' })!, [70, 30])
  })

  describe('Enter', () => {
    const constraints = constraintsOf(panels({ minSize: 20, collapsible: true }, {}))
    const enter = (sizes: number[], expandSize: number, primaryPanel: 'before' | 'after') =>
      getSplitterKeyDownLayout({
        ...base,
        constraints: primaryPanel === 'after' ? [constraints[1], constraints[0]] : constraints,
        sizes: primaryPanel === 'after' ? [sizes[1], sizes[0]] : sizes,
        primaryPanel,
        key: 'Enter',
        expandSize,
      })!

    it('collapses a collapsible primary panel to collapsedSize', () => {
      close(enter([45, 55], 30, 'before'), [0, 100])
      close(enter([45, 55], 30, 'after'), [100, 0])
    })

    it('restores a collapsed primary panel to the expand size', () => {
      close(enter([0, 100], 45, 'before'), [45, 55])
      close(enter([0, 100], 45, 'after'), [55, 45])
    })
  })
})

describe('collapse and expand', () => {
  const constraints = constraintsOf(panels({ minSize: 20, collapsible: true, maxSize: 60 }, {}))

  it('expands to the size before collapsing, else defaultSize, else minSize', () => {
    const panel = constraints[0]
    expect(getSplitterExpandSize({ constraints: panel, previousSize: 45, defaultSize: 30 })).toBe(
      45,
    )
    expect(getSplitterExpandSize({ constraints: panel, defaultSize: 30 })).toBe(30)
    expect(getSplitterExpandSize({ constraints: panel, previousSize: 0, defaultSize: 0 })).toBe(20)
    expect(getSplitterExpandSize({ constraints: panel })).toBe(20)
    expect(getSplitterExpandSize({ constraints: panel, previousSize: 90 })).toBe(60)
  })

  it('toggles a collapsible panel and ignores one that is not', () => {
    close(
      toggleSplitterPanel({ sizes: [40, 60], constraints, panelIndex: 0, expandSize: 30 })!,
      [0, 100],
    )
    close(
      toggleSplitterPanel({ sizes: [0, 100], constraints, panelIndex: 0, expandSize: 30 })!,
      [30, 70],
    )
    expect(
      toggleSplitterPanel({ sizes: [40, 60], constraints, panelIndex: 1, expandSize: 30 }),
    ).toBe(null)
  })

  it('remembers the size a panel had before it collapsed', () => {
    const memory = rememberSplitterExpandSizes({
      keys: ['a', 'b'],
      constraints,
      previous: [40, 60],
      next: [0, 100],
      memory: { b: 10 },
    })
    expect(memory).toEqual({ a: 40, b: 10 })
    const unchanged = { a: 40 }
    expect(
      rememberSplitterExpandSizes({
        keys: ['a', 'b'],
        constraints,
        previous: [0, 100],
        next: [30, 70],
        memory: unchanged,
      }),
    ).toBe(unchanged)
  })

  it('counts a panel as collapsed only when collapsible and at collapsedSize', () => {
    expect(isSplitterPanelCollapsed(0, constraints[0])).toBe(true)
    expect(isSplitterPanelCollapsed(20, constraints[0])).toBe(false)
    expect(isSplitterPanelCollapsed(0, constraints[1])).toBe(false)
  })
})

describe('getSplitterDragLayout', () => {
  const options = {
    sizes: [50, 50],
    constraints: plain(2),
    index: 0,
    size: 400,
    orientation: 'horizontal' as const,
    rtl: false,
  }

  it('converts the offset since the press to percent of the shared space', () => {
    close(getSplitterDragLayout({ ...options, offset: 40 }), [60, 40])
    close(getSplitterDragLayout({ ...options, offset: -100 }), [25, 75])
  })

  it('flips the sign in RTL for a horizontal Root only', () => {
    close(getSplitterDragLayout({ ...options, offset: 40, rtl: true }), [40, 60])
    close(
      getSplitterDragLayout({ ...options, offset: 40, rtl: true, orientation: 'vertical' }),
      [60, 40],
    )
  })

  it('does not move without a size', () => {
    close(getSplitterDragLayout({ ...options, offset: 40, size: 0 }), [50, 50])
  })
})

describe('reconcileSplitterLayout', () => {
  const list = panels({}, {}, {})

  it('builds the initial layout when nothing was rendered', () => {
    const result = reconcileSplitterLayout({
      previousKeys: [],
      panels: list,
      constraints: constraintsOf(list),
      value: undefined,
      defaultValue: { a: 50 },
      remembered: {},
      metrics: null,
    })
    expect(result.value).toEqual({ a: 50, b: 25, c: 25 })
    expect(result.reason).toBe(REASONS.initial)
  })

  it('gives a removed panel’s size to the panel before it and remembers it', () => {
    const next = panels({}, {})
    next[1].key = 'c'
    const result = reconcileSplitterLayout({
      previousKeys: ['a', 'b', 'c'],
      panels: next,
      constraints: constraintsOf(next),
      value: { a: 20, b: 30, c: 50 },
      remembered: {},
      metrics: null,
    })
    expect(result.value).toEqual({ a: 50, c: 50 })
    expect(result.remembered).toEqual({ b: 30 })
    expect(result.reason).toBe(REASONS.missing)
  })

  it('gives the first panel’s size to the panel after it', () => {
    const next = panels({ key: 'b' }, { key: 'c' })
    const result = reconcileSplitterLayout({
      previousKeys: ['a', 'b', 'c'],
      panels: next,
      constraints: constraintsOf(next),
      value: { a: 20, b: 30, c: 50 },
      remembered: {},
      metrics: null,
    })
    expect(result.value).toEqual({ b: 50, c: 50 })
  })

  it('gives a returning panel its remembered size back from the others', () => {
    const result = reconcileSplitterLayout({
      previousKeys: ['a', 'c'],
      panels: list,
      constraints: constraintsOf(list),
      value: { a: 50, c: 50 },
      remembered: { b: 30 },
      metrics: null,
    })
    expect(result.value).toEqual({ a: 35, b: 30, c: 35 })
    expect(result.remembered).toEqual({})
    expect(result.reason).toBe(REASONS.initial)
  })

  it('prefers the value’s entry for a returning panel, then defaultValue, defaultSize, a share', () => {
    const inputs = panels({}, { defaultSize: 40 }, {})
    const run = (value: Record<string, number>, defaultValue?: Record<string, number>) =>
      reconcileSplitterLayout({
        previousKeys: ['a', 'c'],
        panels: inputs,
        constraints: constraintsOf(inputs),
        value,
        defaultValue,
        remembered: { b: 30 },
        metrics: null,
      }).value.b
    expect(run({ a: 50, b: 10, c: 50 })).toBe(10)
    expect(run({ a: 50, c: 50 })).toBe(30)
    const fresh = (defaultValue?: Record<string, number>, defaultSize?: number) => {
      const own = panels({}, { defaultSize }, {})
      return reconcileSplitterLayout({
        previousKeys: ['a', 'c'],
        panels: own,
        constraints: constraintsOf(own),
        value: { a: 50, c: 50 },
        defaultValue,
        remembered: {},
        metrics: null,
      }).value.b
    }
    expect(fresh({ b: 20 }, 40)).toBe(20)
    expect(fresh(undefined, 40)).toBe(40)
    expect(fresh()).toBeCloseTo(100 / 3, 9)
  })

  it('keeps keys of the value that were never rendered', () => {
    const result = reconcileSplitterLayout({
      previousKeys: ['a', 'b', 'c'],
      panels: list,
      constraints: constraintsOf(list),
      value: { a: 20, b: 30, c: 50, hidden: 15 },
      remembered: {},
      metrics: null,
    })
    expect(result.value).toEqual({ hidden: 15, a: 20, b: 30, c: 50 })
    expect(result.reason).toBe(null)
  })
})

describe('getSplitterLayoutAtSize', () => {
  it('keeps the requested layout where px constraints allow it and restores it when room comes back', () => {
    const list = panels({ minSize: '200px' }, {})
    const requested = [25, 75]
    const at = (size: number) =>
      getSplitterLayoutAtSize({
        sizes: requested,
        constraints: constraintsOf(list, metrics(size)),
        requestedSize: 1000,
        size,
      })
    close(at(1000), [25, 75])
    close(at(500), [40, 60])
    close(at(1200), [25, 75])
  })

  it('keeps a preserve-pixel-size panel at its px size while the others share the change', () => {
    const list = panels({ resizeBehavior: 'preserve-pixel-size' }, {}, {})
    const constraints = constraintsOf(list)
    const at = (size: number) =>
      getSplitterLayoutAtSize({ sizes: [20, 40, 40], constraints, requestedSize: 1000, size })
    close(at(500), [40, 30, 30])
    close(at(2000), [10, 45, 45])
    close(at(1000), [20, 40, 40])
  })

  it('validates the requested layout without sizes', () => {
    const list = panels({ resizeBehavior: 'preserve-pixel-size', minSize: 30 }, {})
    close(
      getSplitterLayoutAtSize({
        sizes: [10, 90],
        constraints: constraintsOf(list),
        requestedSize: null,
        size: null,
      }),
      [30, 70],
    )
  })
})

describe('pending px default sizes', () => {
  const list = panels({ defaultSize: '240px' }, { defaultSize: 50 }, {})

  it('lists panels whose defaultSize is in a unit other than percent', () => {
    expect(getSplitterPendingKeys({ panels: list })).toEqual(['a'])
    expect(getSplitterPendingKeys({ panels: list, defaultValue: { a: 10 } })).toEqual([])
    expect(getSplitterPendingKeys({ panels: list, value: { a: 10 } })).toEqual([])
  })

  it('resolves them at the first measurement, the others keeping their proportions', () => {
    const at = metrics(1000)
    const sizes = getSplitterInitialLayout({
      panels: list,
      constraints: constraintsOf(list),
      metrics: null,
    })
    close(sizes, [25, 50, 25])
    close(
      resolveSplitterPendingLayout({
        panels: list,
        constraints: constraintsOf(list, at),
        sizes,
        pendingKeys: ['a'],
        metrics: at,
      }),
      [24, (50 / 75) * 76, (25 / 75) * 76],
    )
  })
})

describe('values', () => {
  it('converts between sizes and keyed values', () => {
    expect(getSplitterSizes(['a', 'b', 'c'], { a: 20, b: Number.NaN })).toEqual([20, null, null])
    expect(getSplitterValue(['a', 'b'], [30, 70], { a: 1, z: 5 })).toEqual({ z: 5, a: 30, b: 70 })
  })

  it('compares values by key within a millionth', () => {
    expect(areSplitterValuesEqual({ a: 30, b: 70 }, { b: 70, a: 30 + 1e-9 })).toBe(true)
    expect(areSplitterValuesEqual({ a: 30, b: 70 }, { a: 31, b: 69 })).toBe(false)
    expect(areSplitterValuesEqual({ a: 30, b: 70 }, { a: 30, c: 70 })).toBe(false)
    expect(areSplitterValuesEqual({ a: 30 }, { a: 30, b: 70 })).toBe(false)
    expect(areSplitterValuesEqual(undefined, { a: 30 })).toBe(false)
  })

  it('formats the value text as a percent with no fraction digits', () => {
    expect(formatSplitterValueText(25.4, 'en-US')).toBe('25%')
    expect(formatSplitterValueText(25.4, 'de-DE')).toBe(
      new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 0 }).format(0.254),
    )
  })

  it('creates change details with the reason', () => {
    const trigger = {} as Element
    const details = createSplitterChangeDetails(REASONS.containerResize, undefined, trigger)
    expect(details.reason).toBe('container-resize')
    expect(details.trigger).toBe(trigger)
    details.cancel()
    expect(details.isCanceled).toBe(true)
  })
})

describe('styles', () => {
  it('renders a Panel as flex-grow from its size, with px constraints as CSS', () => {
    expect(
      getSplitterPanelStyle({
        size: 25,
        orientation: 'horizontal',
        panel: { key: 'a', minSize: '200px', maxSize: 60 },
        collapsed: false,
        pending: false,
      }),
    ).toEqual({ flex: '25 1 0px', minWidth: '200px', maxWidth: undefined })
    expect(
      getSplitterPanelStyle({
        size: 40,
        orientation: 'vertical',
        panel: { key: 'a', maxSize: '20rem' },
        collapsed: false,
        pending: false,
      }),
    ).toEqual({ flex: '40 1 0px', minHeight: '0', maxHeight: '20rem' })
  })

  it('renders a pending px defaultSize as a fixed basis', () => {
    expect(
      getSplitterPanelStyle({
        size: 33,
        orientation: 'horizontal',
        panel: { key: 'a', defaultSize: '240px' },
        collapsed: false,
        pending: true,
      }).flex,
    ).toBe('0 0 240px')
  })

  it('lets a collapsed Panel go below its px minimum, to its collapsedSize', () => {
    expect(
      getSplitterPanelStyle({
        size: 0,
        orientation: 'horizontal',
        panel: { key: 'a', minSize: '200px', maxSize: '400px', collapsedSize: '48px' },
        collapsed: true,
        pending: false,
      }),
    ).toEqual({ flex: '0 1 0px', minWidth: '48px', maxWidth: undefined })
  })

  it('renders the Root as a flex container that blocks selection while dragging', () => {
    expect(getSplitterRootStyle({ orientation: 'horizontal', dragging: false })).toEqual({
      display: 'flex',
      flexDirection: 'row',
      userSelect: undefined,
      WebkitUserSelect: undefined,
    })
    expect(getSplitterRootStyle({ orientation: 'vertical', dragging: true })).toEqual({
      display: 'flex',
      flexDirection: 'column',
      userSelect: 'none',
      WebkitUserSelect: 'none',
    })
  })

  it('draws the separator line across the layout axis', () => {
    expect(getSplitterSeparatorOrientation('horizontal')).toBe('vertical')
    expect(getSplitterSeparatorOrientation('vertical')).toBe('horizontal')
  })
})
