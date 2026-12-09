import { describe, expect, it } from 'vitest'
import {
  COLOR_FORMATS,
  DEFAULT_COLOR_NAME_LABELS,
  areColorsEqual,
  convertColor,
  formatColor,
  getColorAreaBackground,
  getColorChannelGradient,
  getColorChannelRange,
  getColorChannelValue,
  getColorDescription,
  getColorSpaceChannels,
  getColorWheelGradient,
  getDisplayColor,
  getNamedColors,
  isColorChannelInSpace,
  isColorInGamut,
  mapColorToGamut,
  parseColor,
  reconcileWorkingColor,
  reduceChromaToGamut,
  setColorChannelValue,
  toWorkingColor,
} from '../src/color'
import type { Color, ColorChannel, ColorSpaceName, WorkingColor } from '../src/color'

function parsed(text: string) {
  const color = parseColor(text)
  if (!color) {
    throw new Error(`${text} did not parse`)
  }
  return color
}

function expectCoords(actual: readonly number[], expected: readonly number[], digits = 4) {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((value, i) => {
    expect(actual[i]).toBeCloseTo(value, digits)
  })
}

function deltaE(a: Color, b: Color) {
  const [l1, a1, b1] = convertColor(a, 'oklab').coords
  const [l2, a2, b2] = convertColor(b, 'oklab').coords
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

function hueDistance(a: number, b: number) {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

describe('parseColor', () => {
  it.each([
    { name: 'hex 3', text: '#F00', space: 'srgb', coords: [1, 0, 0], alpha: 1 },
    { name: 'hex 4', text: '#f008', space: 'srgb', coords: [1, 0, 0], alpha: 0x88 / 255 },
    { name: 'hex 6', text: '#336699', space: 'srgb', coords: [0.2, 0.4, 0.6], alpha: 1 },
    { name: 'hex 8', text: '#FF000080', space: 'srgb', coords: [1, 0, 0], alpha: 128 / 255 },
    { name: 'rgb modern', text: 'rgb(255 0 0)', space: 'srgb', coords: [1, 0, 0], alpha: 1 },
    { name: 'rgb legacy', text: 'RGB(255,0,0)', space: 'srgb', coords: [1, 0, 0], alpha: 1 },
    {
      name: 'rgba legacy',
      text: 'rgba(255, 0, 0, 0.5)',
      space: 'srgb',
      coords: [1, 0, 0],
      alpha: 0.5,
    },
    {
      name: 'rgb percentages',
      text: 'rgb(100% 0% 50% / 50%)',
      space: 'srgb',
      coords: [1, 0, 0.5],
      alpha: 0.5,
    },
    { name: 'rgb mixed modern', text: 'rgb(255 0% 51)', space: 'srgb', coords: [1, 0, 0.2] },
    { name: 'rgb none', text: 'rgb(255 none 0)', space: 'srgb', coords: [1, 0, 0], alpha: 1 },
    { name: 'rgb clamped', text: 'rgb(300 -5 0 / 2)', space: 'srgb', coords: [1, 0, 0], alpha: 1 },
    { name: 'rgb exponent', text: 'rgb(2.55e2 0 0)', space: 'srgb', coords: [1, 0, 0], alpha: 1 },
    { name: 'hsl modern', text: 'hsl(120 100% 50%)', space: 'hsl', coords: [120, 100, 50] },
    { name: 'hsl legacy', text: 'hsl(120deg, 100%, 50%)', space: 'hsl', coords: [120, 100, 50] },
    {
      name: 'hsla turn numbers',
      text: 'hsla(0.5turn 100 50 / .5)',
      space: 'hsl',
      coords: [180, 100, 50],
      alpha: 0.5,
    },
    { name: 'hsl grad', text: 'hsl(200grad 50% 50%)', space: 'hsl', coords: [180, 50, 50] },
    { name: 'hsl rad', text: 'hsl(3.14159265rad 50% 50%)', space: 'hsl', coords: [180, 50, 50] },
    { name: 'hsl negative hue', text: 'hsl(-90 50% 50%)', space: 'hsl', coords: [270, 50, 50] },
    { name: 'hsl 360', text: 'hsl(360 50% 50%)', space: 'hsl', coords: [360, 50, 50] },
    { name: 'hsl 720', text: 'hsl(720 50% 50%)', space: 'hsl', coords: [0, 50, 50] },
    { name: 'hsl none hue', text: 'hsl(none 50% 50%)', space: 'hsl', coords: [0, 50, 50] },
    { name: 'hwb', text: 'hwb(90 10% 20%)', space: 'hwb', coords: [90, 10, 20] },
    { name: 'lab', text: 'lab(50% 40 -20)', space: 'lab', coords: [50, 40, -20] },
    { name: 'lab percent ab', text: 'lab(50 100% -100%)', space: 'lab', coords: [50, 125, -125] },
    { name: 'lch', text: 'lch(50 30 270deg)', space: 'lch', coords: [50, 30, 270] },
    { name: 'lch percent', text: 'lch(50% 100% 10)', space: 'lch', coords: [50, 150, 10] },
    { name: 'oklab', text: 'oklab(0.5 0.1 -0.1)', space: 'oklab', coords: [0.5, 0.1, -0.1] },
    {
      name: 'oklab percent',
      text: 'oklab(50% 25% -25%)',
      space: 'oklab',
      coords: [0.5, 0.1, -0.1],
    },
    { name: 'oklch', text: 'oklch(70% 0.1 200)', space: 'oklch', coords: [0.7, 0.1, 200] },
    { name: 'oklch percent', text: 'OKLCH(0.7 25% 200)', space: 'oklch', coords: [0.7, 0.1, 200] },
    { name: 'oklch L clamped', text: 'oklch(1.5 0.1 200)', space: 'oklch', coords: [1, 0.1, 200] },
    {
      name: 'color display-p3',
      text: 'color(display-p3 1 0 0)',
      space: 'display-p3',
      coords: [1, 0, 0],
    },
    {
      name: 'color srgb percent',
      text: 'color(srgb 100% 0% 0% / 0.5)',
      space: 'srgb',
      coords: [1, 0, 0],
      alpha: 0.5,
    },
    {
      name: 'color unclamped',
      text: 'color(srgb-linear 1.2 -0.1 none)',
      space: 'srgb-linear',
      coords: [1.2, -0.1, 0],
    },
    {
      name: 'color xyz',
      text: 'color(xyz 0.5 0.5 0.5)',
      space: 'xyz-d65',
      coords: [0.5, 0.5, 0.5],
    },
    {
      name: 'color xyz-d50',
      text: 'color(xyz-d50 0.1 0.2 0.3)',
      space: 'xyz-d50',
      coords: [0.1, 0.2, 0.3],
    },
    {
      name: 'color a98-rgb',
      text: 'color(a98-rgb 0.5 0.5 0.5)',
      space: 'a98-rgb',
      coords: [0.5, 0.5, 0.5],
    },
    {
      name: 'color prophoto-rgb',
      text: 'color(prophoto-rgb 0.5 0.5 0.5)',
      space: 'prophoto-rgb',
      coords: [0.5, 0.5, 0.5],
    },
    {
      name: 'color rec2020',
      text: 'color(rec2020 0.5 0.5 0.5)',
      space: 'rec2020',
      coords: [0.5, 0.5, 0.5],
    },
    {
      name: 'color display-p3-linear',
      text: 'color(display-p3-linear 0.5 0.5 0.5)',
      space: 'display-p3-linear',
      coords: [0.5, 0.5, 0.5],
    },
    { name: 'named', text: 'RebeccaPurple', space: 'srgb', coords: [0.4, 0.2, 0.6] },
    { name: 'named with spaces', text: '  red  ', space: 'srgb', coords: [1, 0, 0] },
    { name: 'transparent', text: 'transparent', space: 'srgb', coords: [0, 0, 0], alpha: 0 },
  ])('parses $name', ({ text, space, coords, alpha }) => {
    const color = parsed(text)
    expect(color.space).toBe(space)
    expectCoords(color.coords, coords)
    expect(color.alpha).toBeCloseTo(alpha ?? 1, 6)
  })

  it.each([
    '',
    'red1',
    '#12',
    '#12345',
    '#1234567',
    '#ggg',
    'rgb(1 2)',
    'rgb(1 2 3 4)',
    'rgb(1, 2 3)',
    'rgb(1,2,3,4,5)',
    'rgb(1, 2, 3,)',
    'rgb(none, 0, 0)',
    'hsl(none, 50%, 50%)',
    'rgb(10%, 0, 0)',
    'rgb(1 2 3 / 0.5 / 1)',
    'rgb(1 2 3 /)',
    'rgb(1deg 0 0)',
    'hsl(0 50% 50%',
    'hsl(10px 50% 50%)',
    'hsl(0, 50, 50)',
    'hwb(0, 0%, 0%)',
    'lab(50, 0, 0)',
    'oklch(0.5 0.1 1px)',
    'color(foo 1 0 0)',
    'color(srgb 1 0)',
    'color(srgb, 1, 0, 0)',
    'color()',
    'currentcolor',
    'canvas',
    'var(--x)',
    'color-mix(in srgb, red, blue)',
    'rgb(from red r g b)',
    'light-dark(red, blue)',
    'notacolor(1 2 3)',
  ])('returns null for %j', (text) => {
    expect(parseColor(text)).toBe(null)
  })

  it('returns null for a value that is not a string', () => {
    expect(parseColor(null)).toBe(null)
    expect(parseColor(undefined)).toBe(null)
  })

  it('knows the 148 named colors', () => {
    const names = getNamedColors()
    expect(names.size).toBe(148)
    expect(names.get('grey')).toBe(names.get('gray'))
    expect(names.get('rebeccapurple')).toBe('663399')
    for (const [name, hex] of names) {
      expect(parseColor(name)).toEqual(parseColor(`#${hex}`))
    }
  })

  it('lowercases ASCII only', () => {
    expect(parseColor('RED')).not.toBe(null)
    // U+212A KELVIN SIGN lowercases to an ASCII "k" in Unicode.
    expect(parseColor('blac\u212A')).toBe(null)
  })
})

describe('convertColor', () => {
  it.each([
    { space: 'oklch', coords: [0.62796, 0.25768, 29.2339] },
    { space: 'oklab', coords: [0.62796, 0.22486, 0.12585] },
    { space: 'lab', coords: [54.2905, 80.8049, 69.891] },
    { space: 'lch', coords: [54.2905, 106.8372, 40.8577] },
    { space: 'display-p3', coords: [0.91749, 0.20029, 0.13856] },
    { space: 'rec2020', coords: [0.79198, 0.23098, 0.07376] },
    { space: 'a98-rgb', coords: [0.85859, 0, 0] },
    { space: 'prophoto-rgb', coords: [0.70225, 0.27572, 0.10355] },
    { space: 'xyz-d65', coords: [0.41239, 0.21264, 0.01933] },
    { space: 'xyz-d50', coords: [0.43607, 0.22249, 0.01392] },
    { space: 'srgb-linear', coords: [1, 0, 0] },
    { space: 'hsl', coords: [0, 100, 50] },
    { space: 'hsv', coords: [0, 100, 100] },
    { space: 'hwb', coords: [0, 0, 0] },
  ] as { space: ColorSpaceName; coords: number[] }[])(
    'converts sRGB red to $space',
    ({ space, coords }) => {
      expectCoords(convertColor(parsed('#ff0000'), space).coords, coords, 3)
    },
  )

  it('converts white to Oklab lightness 1 and Lab lightness 100 with no chroma', () => {
    expectCoords(convertColor(parsed('white'), 'oklab').coords, [1, 0, 0], 6)
    expectCoords(convertColor(parsed('white'), 'lab').coords, [100, 0, 0], 4)
  })

  it('converts rebeccapurple to the Lab of CSS Color 4', () => {
    expectCoords(convertColor(parsed('rebeccapurple'), 'lab').coords, [32.39, 38.43, -47.69], 1)
  })

  it.each([
    'srgb',
    'srgb-linear',
    'display-p3',
    'display-p3-linear',
    'a98-rgb',
    'prophoto-rgb',
    'rec2020',
    'xyz-d50',
    'xyz-d65',
    'hsl',
    'hwb',
    'hsv',
    'lab',
    'lch',
    'oklab',
    'oklch',
  ] as ColorSpaceName[])('converts to %s and back without loss', (space) => {
    for (const text of ['#336699', '#f0a', '#7fffd4', '#ffffff80']) {
      const color = parsed(text)
      const back = convertColor(convertColor(color, space), 'srgb')
      expectCoords(back.coords, color.coords, 6)
      expect(back.alpha).toBe(color.alpha)
    }
  })

  it('converts hwb with white and black adding past 100% to a gray', () => {
    expectCoords(convertColor(parsed('hwb(0 60% 60%)'), 'srgb').coords, [0.5, 0.5, 0.5])
  })
})

describe('formatColor', () => {
  const blue = parsed('#336699')
  const halfBlue = parsed('rgb(51 102 153 / 50%)')

  it.each([
    { format: 'hex', opaque: '#336699', translucent: '#33669980' },
    { format: 'rgb', opaque: 'rgb(51 102 153)', translucent: 'rgb(51 102 153 / 0.5)' },
    { format: 'hsl', opaque: 'hsl(210 50% 40%)', translucent: 'hsl(210 50% 40% / 0.5)' },
    { format: 'hwb', opaque: 'hwb(210 20% 40%)', translucent: 'hwb(210 20% 40% / 0.5)' },
    {
      format: 'oklch',
      opaque: 'oklch(49.93% 0.0987 250.43)',
      translucent: 'oklch(49.93% 0.0987 250.43 / 0.5)',
    },
    {
      format: 'oklab',
      opaque: 'oklab(49.93% -0.033 -0.093)',
      translucent: 'oklab(49.93% -0.033 -0.093 / 0.5)',
    },
    {
      format: 'lab',
      opaque: 'lab(41.52 -4.57 -33.49)',
      translucent: 'lab(41.52 -4.57 -33.49 / 0.5)',
    },
    {
      format: 'lch',
      opaque: 'lch(41.52 33.8 262.23)',
      translucent: 'lch(41.52 33.8 262.23 / 0.5)',
    },
    {
      format: 'srgb',
      opaque: 'color(srgb 0.2 0.4 0.6 / 1)',
      translucent: 'color(srgb 0.2 0.4 0.6 / 0.5)',
    },
    {
      format: 'display-p3',
      opaque: 'color(display-p3 0.2499 0.3952 0.584 / 1)',
      translucent: 'color(display-p3 0.2499 0.3952 0.584 / 0.5)',
    },
  ] as const)('writes $format', ({ format, opaque, translucent }) => {
    expect(formatColor(blue, format)).toBe(opaque)
    expect(formatColor(halfBlue, format)).toBe(translucent)
  })

  it('covers the ten formats', () => {
    expect(COLOR_FORMATS).toHaveLength(10)
  })

  it('rounds hex bytes half up at the .5 boundary', () => {
    const color: Color = {
      space: 'srgb',
      coords: [127.5 / 255, 0.5 / 255, 254.5 / 255],
      alpha: 0.5,
    }
    expect(formatColor(color, 'hex')).toBe('#8001ff80')
    const below: Color = {
      space: 'srgb',
      coords: [127.49 / 255, 0.49 / 255, 254.49 / 255],
      alpha: 1,
    }
    expect(formatColor(below, 'hex')).toBe('#7f00fe')
  })

  it('keeps the hue of a gray and hue 360 within the sRGB family', () => {
    const gray: Color = { space: 'hsv', coords: [210, 0, 50], alpha: 1 }
    expect(formatColor(gray, 'hsl')).toBe('hsl(210 0% 50%)')
    expect(formatColor(gray, 'hwb')).toBe('hwb(210 50% 50%)')
    const red: Color = { space: 'hsv', coords: [360, 100, 100], alpha: 1 }
    expect(formatColor(red, 'hsl')).toBe('hsl(360 100% 50%)')
  })

  it('does not carry the hue of one hue family into another', () => {
    const blueHsv: Color = { space: 'hsv', coords: [210, 66.67, 60], alpha: 1 }
    expect(formatColor(blueHsv, 'oklch')).toBe(formatColor(parsed('#336699'), 'oklch'))
  })

  it('maps a color outside sRGB into sRGB for the sRGB formats and into P3 for display-p3', () => {
    const wide = parsed('oklch(0.7 0.35 150)')
    for (const format of ['hex', 'rgb', 'hsl', 'hwb', 'srgb'] as const) {
      const out = parsed(formatColor(wide, format))
      expect(isColorInGamut(out, 'srgb')).toBe(true)
    }
    const p3 = parsed(formatColor(wide, 'display-p3'))
    expect(isColorInGamut(p3, 'display-p3')).toBe(true)
    expect(isColorInGamut(p3, 'srgb')).toBe(false)
  })

  it('maps the perceptual formats only when given a gamut', () => {
    const wide = parsed('oklch(0.7 0.35 150)')
    expect(formatColor(wide, 'oklch')).toBe('oklch(70% 0.35 150)')
    const reduced = reduceChromaToGamut(wide, 'srgb')
    expect(isColorInGamut(reduced, 'srgb')).toBe(true)
    expect(reduced.coords[0]).toBe(0.7)
    expect(reduced.coords[2]).toBe(150)
    expect(reduced.coords[1]).toBeLessThan(0.25)
    expect(formatColor(wide, 'oklch', { gamut: 'srgb' })).toBe(formatColor(reduced, 'oklch'))
    expect(formatColor(wide, 'oklch', { gamut: 'display-p3' })).not.toBe(
      formatColor(reduced, 'oklch'),
    )
  })

  const SAMPLES = [
    '#336699',
    '#ff0000',
    '#00ff00',
    '#0000ff',
    '#7fffd4',
    '#123456',
    '#fedcba',
    '#80808080',
  ]

  it.each(COLOR_FORMATS)('reads back what it writes in %s', (format) => {
    for (const text of SAMPLES) {
      const first = formatColor(parsed(text), format)
      expect(formatColor(parsed(first), format)).toBe(first)
    }
  })

  const PAIRS = COLOR_FORMATS.flatMap((from) => COLOR_FORMATS.map((to) => ({ from, to })))

  it.each(PAIRS)('keeps a color through $from then $to within the precision', ({ from, to }) => {
    for (const text of SAMPLES) {
      const color = parsed(text)
      const through = parsed(formatColor(parsed(formatColor(color, from)), to))
      expect(deltaE(through, color)).toBeLessThan(0.005)
      expect(Math.abs(through.alpha - color.alpha)).toBeLessThan(0.005)
    }
  })
})

describe('areColorsEqual', () => {
  it('compares within the precision of the format', () => {
    expect(areColorsEqual('#F00', '#ff0000')).toBe(true)
    expect(areColorsEqual('red', 'rgb(255 0 0)')).toBe(true)
    expect(areColorsEqual('hsl(0 100% 50%)', 'oklch(62.8% 0.2577 29.23)')).toBe(true)
    expect(areColorsEqual('#ff0000', '#fe0000')).toBe(false)
    expect(areColorsEqual('#ff0000', '#ff000080')).toBe(false)
    expect(areColorsEqual('rgb(255 0 0)', 'rgb(254.6 0 0)')).toBe(true)
    expect(areColorsEqual('rgb(255 0 0)', 'rgb(254.6 0 0)', 'srgb')).toBe(false)
  })

  it('equals nothing for a string that does not parse or null', () => {
    expect(areColorsEqual('nope', 'nope')).toBe(false)
    expect(areColorsEqual(null, '#000')).toBe(false)
  })
})

describe('gamut mapping', () => {
  it.each([
    { name: 'a vivid green', text: 'oklch(0.7 0.35 150)' },
    { name: 'a vivid blue', text: 'oklch(0.5 0.4 260)' },
    { name: 'a vivid red', text: 'oklch(0.6 0.35 25)' },
    { name: 'a light yellow', text: 'oklch(0.95 0.3 100)' },
    { name: 'a P3 red', text: 'color(display-p3 1 0 0)' },
    { name: 'a rec2020 green', text: 'color(rec2020 0 1 0)' },
  ])('maps $name into sRGB and P3, in gamut after, keeping lightness and hue', ({ text }) => {
    const color = parsed(text)
    const origin = convertColor(color, 'oklch').coords
    for (const gamut of ['srgb', 'display-p3'] as const) {
      const mapped = mapColorToGamut(color, gamut)
      expect(mapped.space).toBe(gamut)
      expect(isColorInGamut(mapped, gamut)).toBe(true)
      const [l, c, h] = convertColor(mapped, 'oklch').coords
      expect(Math.abs(l - origin[0])).toBeLessThan(0.03)
      expect(c).toBeLessThanOrEqual(origin[1] + 1e-6)
      expect(hueDistance(h, origin[2])).toBeLessThan(5)
    }
  })

  it('keeps more chroma in P3 than in sRGB', () => {
    const color = parsed('oklch(0.7 0.35 150)')
    const srgb = convertColor(mapColorToGamut(color, 'srgb'), 'oklch').coords[1]
    const p3 = convertColor(mapColorToGamut(color, 'display-p3'), 'oklch').coords[1]
    expect(p3).toBeGreaterThan(srgb + 0.03)
  })

  it('keeps a color already in gamut', () => {
    const color = parsed('#336699')
    expectCoords(mapColorToGamut(color, 'srgb').coords, [0.2, 0.4, 0.6], 9)
  })

  it('maps lightness at 1 to white and at 0 to black', () => {
    expect(mapColorToGamut(parsed('oklch(1 0.3 150)'), 'srgb').coords).toEqual([1, 1, 1])
    expect(mapColorToGamut(parsed('oklch(0 0.3 150)'), 'srgb').coords).toEqual([0, 0, 0])
  })

  it('shows an oklch working color mapped, keeping its hue, and leaves the working color', () => {
    const color: WorkingColor = { space: 'oklch', coords: [0.7, 0.35, 150], alpha: 1 }
    const shown = getDisplayColor(color, 'srgb')
    expect(isColorInGamut(shown, 'srgb')).toBe(true)
    expect(shown.coords[2]).toBe(150)
    expect(shown.coords[1]).toBeLessThan(0.35)
    expect(color.coords).toEqual([0.7, 0.35, 150])
    expect(
      getDisplayColor({ space: 'oklch', coords: [0.7, 0.1, 150], alpha: 1 }, 'srgb').coords,
    ).toEqual([0.7, 0.1, 150])
  })
})

describe('channels', () => {
  it.each([
    { channel: 'hue', min: 0, max: 360, step: 1, largeStep: 15 },
    { channel: 'saturation', min: 0, max: 100, step: 1, largeStep: 10 },
    { channel: 'brightness', min: 0, max: 100, step: 1, largeStep: 10 },
    { channel: 'lightness', min: 0, max: 100, step: 1, largeStep: 10 },
    { channel: 'chroma', min: 0, max: 0.4, step: 0.001, largeStep: 0.04 },
    { channel: 'red', min: 0, max: 255, step: 1, largeStep: 17 },
    { channel: 'green', min: 0, max: 255, step: 1, largeStep: 17 },
    { channel: 'blue', min: 0, max: 255, step: 1, largeStep: 17 },
    { channel: 'alpha', min: 0, max: 1, step: 0.01, largeStep: 0.1 },
  ] as const)(
    'ranges $channel from $min to $max by $step and $largeStep',
    ({ channel, ...range }) => {
      expect(getColorChannelRange(channel)).toEqual(range)
    },
  )

  it('lists the channels of each space', () => {
    expect(getColorSpaceChannels('hsv')).toEqual(['hue', 'saturation', 'brightness'])
    expect(getColorSpaceChannels('hsl')).toEqual(['hue', 'saturation', 'lightness'])
    expect(getColorSpaceChannels('oklch')).toEqual(['lightness', 'chroma', 'hue'])
  })

  it('allows red, green, blue and alpha in every space and the others in their own', () => {
    expect(isColorChannelInSpace('red', 'oklch')).toBe(true)
    expect(isColorChannelInSpace('alpha', 'hsl')).toBe(true)
    expect(isColorChannelInSpace('brightness', 'hsl')).toBe(false)
    expect(isColorChannelInSpace('chroma', 'oklch')).toBe(true)
    expect(isColorChannelInSpace('chroma', 'hsv')).toBe(false)
  })

  const blue: WorkingColor = { space: 'hsv', coords: [210, 66.67, 60], alpha: 0.5 }

  it.each([
    { channel: 'hue', value: 210 },
    { channel: 'saturation', value: 66.67 },
    { channel: 'brightness', value: 60 },
    { channel: 'red', value: 51 },
    { channel: 'green', value: 102 },
    { channel: 'blue', value: 153 },
    { channel: 'alpha', value: 0.5 },
    { channel: 'lightness', value: 0 },
  ] as { channel: ColorChannel; value: number }[])(
    'reads $channel of an hsv color',
    ({ channel, value }) => {
      expect(getColorChannelValue(blue, channel)).toBeCloseTo(value, 1)
    },
  )

  it('counts oklch lightness from 0 to 100', () => {
    const color: WorkingColor = { space: 'oklch', coords: [0.5, 0.1, 200], alpha: 1 }
    expect(getColorChannelValue(color, 'lightness')).toBe(50)
    expect(setColorChannelValue(color, 'lightness', 75).coords).toEqual([0.75, 0.1, 200])
  })

  it('sets a channel clamped to its range', () => {
    expect(setColorChannelValue(blue, 'saturation', 120).coords).toEqual([210, 100, 60])
    expect(setColorChannelValue(blue, 'hue', -5).coords).toEqual([0, 66.67, 60])
    expect(setColorChannelValue(blue, 'alpha', 2).alpha).toBe(1)
    expect(setColorChannelValue(blue, 'saturation', 33.335).coords[1]).toBe(33.335)
  })

  it('keeps hue 360 at the end of the hue range', () => {
    const red = setColorChannelValue(blue, 'hue', 360)
    expect(getColorChannelValue(red, 'hue')).toBe(360)
    expect(formatColor(red, 'hsl')).toBe('hsl(360 50% 40% / 0.5)')
    expect(parsed('hsl(360 66.67% 60%)').coords[0]).toBe(360)
  })

  it('sets red, green and blue through sRGB, keeping the hue of a gray', () => {
    const color = setColorChannelValue(blue, 'red', 255)
    expect(getColorChannelValue(color, 'red')).toBeCloseTo(255, 6)
    expect(getColorChannelValue(color, 'blue')).toBeCloseTo(153, 6)
    const black: WorkingColor = { space: 'hsv', coords: [210, 66.67, 0], alpha: 1 }
    const stillBlack = setColorChannelValue(black, 'green', 0)
    expect(stillBlack.coords).toEqual([210, 66.67, 0])
  })

  it('leaves a color alone for a channel its space does not have', () => {
    expect(setColorChannelValue(blue, 'chroma', 0.2)).toBe(blue)
    expect(getColorChannelValue(blue, 'chroma')).toBe(0)
  })
})

describe('working color', () => {
  const previous: WorkingColor = { space: 'hsv', coords: [210, 66.67, 60], alpha: 1 }

  it('keeps the previous hue and saturation at #000 in hsv', () => {
    expect(toWorkingColor(parsed('#000'), 'hsv', previous).coords).toEqual([210, 66.67, 0])
  })

  it('keeps the previous hue at #fff and #808080 in hsv', () => {
    expect(toWorkingColor(parsed('#fff'), 'hsv', previous).coords).toEqual([210, 0, 100])
    const gray = toWorkingColor(parsed('#808080'), 'hsv', previous).coords
    expect(gray[0]).toBe(210)
    expect(gray[1]).toBe(0)
    expect(gray[2]).toBeCloseTo(50.196, 3)
  })

  it('keeps the previous hue for hsl(120 0% 50%), whose hue is powerless', () => {
    const color = toWorkingColor(parsed('hsl(120 0% 50%)'), 'hsv', previous)
    expect(color.coords[0]).toBe(210)
    expect(color.coords[1]).toBe(0)
  })

  it('keeps the previous hue and saturation at black and white in hsl', () => {
    const before: WorkingColor = { space: 'hsl', coords: [210, 50, 40], alpha: 1 }
    expect(toWorkingColor(parsed('#000'), 'hsl', before).coords).toEqual([210, 50, 0])
    expect(toWorkingColor(parsed('#fff'), 'hsl', before).coords).toEqual([210, 50, 100])
    expect(toWorkingColor(parsed('#808080'), 'hsl', before).coords[0]).toBe(210)
  })

  it('keeps the previous hue at a gray and the chroma at black in oklch', () => {
    const before: WorkingColor = { space: 'oklch', coords: [0.5, 0.1, 250], alpha: 1 }
    const gray = toWorkingColor(parsed('#808080'), 'oklch', before).coords
    expect(gray[2]).toBe(250)
    expect(gray[1]).toBeLessThan(1e-4)
    const black = toWorkingColor(parsed('#000'), 'oklch', before).coords
    expect(black).toEqual([0, 0.1, 250])
  })

  it('gives a gray hue 0 without a previous color', () => {
    expect(toWorkingColor(parsed('#fff'), 'oklch').coords[2]).toBe(0)
    expect(toWorkingColor(parsed('#000'), 'hsv').coords).toEqual([0, 0, 0])
  })

  it('takes the hue of a chromatic color', () => {
    expectCoords(toWorkingColor(parsed('#336699'), 'hsv', previous).coords, [210, 66.667, 60], 2)
    expect(toWorkingColor(parsed('#ff0000'), 'hsv', previous).coords[0]).toBe(0)
  })
})

describe('reconcileWorkingColor', () => {
  const working: WorkingColor = { space: 'hsv', coords: [210.37, 66.671, 60.123], alpha: 1 }

  it('keeps the working color over 100 echoes of its own value', () => {
    let color = working
    for (let i = 0; i < 100; i += 1) {
      const value = formatColor(color, 'hex')
      color = reconcileWorkingColor({ value, previous: color, lastValue: value, space: 'hsv' })!
    }
    expect(color).toBe(working)
  })

  it('keeps the working color when a parent rewrites the value in another format', () => {
    let color = working
    for (let i = 0; i < 100; i += 1) {
      const value = formatColor(color, 'rgb')
      color = reconcileWorkingColor({
        value,
        previous: color,
        lastValue: formatColor(color, 'hex'),
        space: 'hsv',
        format: 'hex',
      })!
    }
    expect(color).toBe(working)
  })

  it('keeps the hue when a controlled parent echoes black', () => {
    const black: WorkingColor = { space: 'hsv', coords: [210, 66.67, 0], alpha: 1 }
    const color = reconcileWorkingColor({
      value: '#000000',
      previous: black,
      lastValue: '#111111',
      space: 'hsv',
    })
    expect(color?.coords).toEqual([210, 66.67, 0])
  })

  it('parses a value from elsewhere', () => {
    const color = reconcileWorkingColor({
      value: '#ff0000',
      previous: working,
      lastValue: '#336699',
      space: 'hsv',
      format: 'hex',
    })
    expect(color?.coords).toEqual([0, 100, 100])
  })

  it('is null for no value or one that does not parse', () => {
    expect(reconcileWorkingColor({ value: null, previous: working, space: 'hsv' })).toBe(null)
    expect(reconcileWorkingColor({ value: 'nope', previous: working, space: 'hsv' })).toBe(null)
  })

  it('does not keep a previous color of another space', () => {
    const value = formatColor(working, 'hex')
    const color = reconcileWorkingColor({
      value,
      previous: working,
      lastValue: value,
      space: 'hsl',
    })
    expect(color?.space).toBe('hsl')
  })
})

describe('getColorDescription', () => {
  it.each([
    ['#000000', 'black'],
    ['#ffffff', 'white'],
    ['#808080', 'gray'],
    ['#c0c0c0', 'light gray'],
    ['#333333', 'dark gray'],
    ['#111111', 'very dark gray'],
    ['#eeeeee', 'very light gray'],
    ['#ff0000', 'vibrant red'],
    ['#a52a2a', 'dark red'],
    ['#ffa500', 'vibrant orange'],
    ['#8b4513', 'dark vibrant brown'],
    ['#ffff00', 'vibrant yellow'],
    ['#f5f5dc', 'very light pale yellow'],
    ['#9acd32', 'vibrant yellow green'],
    ['#556b2f', 'dark yellow green'],
    ['#00ff00', 'vibrant green'],
    ['#00ffff', 'vibrant cyan'],
    ['#008080', 'dark vibrant cyan'],
    ['#336699', 'dark blue'],
    ['#4682b4', 'blue'],
    ['#0000ff', 'vibrant blue'],
    ['#000080', 'dark vibrant blue'],
    ['#663399', 'dark purple'],
    ['#8a2be2', 'vibrant purple'],
    ['#e6e6fa', 'very light purple'],
    ['#ff00ff', 'vibrant magenta'],
    ['#800080', 'dark vibrant magenta'],
    ['#ff69b4', 'vibrant pink'],
    ['#ff000080', 'vibrant red, 50% transparent'],
    ['transparent', 'black, 100% transparent'],
  ])('names %s "%s"', (text, name) => {
    expect(getColorDescription(parsed(text))).toBe(name)
  })

  it('uses the words and word order of the labels', () => {
    const labels = {
      colorName: '{hue} {chroma} {lightness}',
      dark: 'oscuro',
      colorBlue: 'azul',
      transparentColorName: '{color} ({percent})',
    }
    expect(getColorDescription(parsed('#336699'), labels)).toBe('azul oscuro')
    expect(getColorDescription(parsed('#33669980'), labels, 'de-DE')).toBe('azul oscuro (50 %)')
  })

  it('has about thirty strings', () => {
    expect(Object.keys(DEFAULT_COLOR_NAME_LABELS).length).toBe(27)
  })
})

describe('gradients', () => {
  const hsv: WorkingColor = { space: 'hsv', coords: [120, 50, 50], alpha: 1 }

  it('layers white and black over the hue color for hsv saturation by brightness', () => {
    expect(getColorAreaBackground(hsv, 'saturation', 'brightness')).toBe(
      'linear-gradient(to top, #000, rgb(0 0 0 / 0)), linear-gradient(to right, #fff, rgb(0 255 0))',
    )
    expect(getColorAreaBackground(hsv, 'saturation', 'brightness', { rtl: true })).toContain(
      'linear-gradient(to left, #fff, rgb(0 255 0))',
    )
  })

  it('layers white, black and gray for hsl saturation by lightness', () => {
    const hsl: WorkingColor = { space: 'hsl', coords: [240, 50, 50], alpha: 1 }
    expect(getColorAreaBackground(hsl, 'saturation', 'lightness')).toBe(
      'linear-gradient(to top, #000 0%, rgb(0 0 0 / 0) 50%, rgb(255 255 255 / 0) 50%, #fff 100%), ' +
        'linear-gradient(to right, #808080, rgb(0 0 255))',
    )
  })

  it('stacks sampled strips for any other pair, top row at the top of y', () => {
    const oklch: WorkingColor = { space: 'oklch', coords: [0.5, 0.1, 250], alpha: 1 }
    const background = getColorAreaBackground(oklch, 'chroma', 'lightness')
    const layers = background.split(/, (?=linear-gradient)/)
    expect(layers).toHaveLength(16)
    expect(layers[0]).toMatch(/^linear-gradient\(to right, rgb\(2\d\d 2\d\d 2\d\d\)/)
    expect(layers[0]).toMatch(/ 0 0% \/ 100% 6\.45% no-repeat$/)
    expect(layers[15]).toMatch(/^linear-gradient\(to right, rgb\([0-9] [0-9] [0-9]\)/)
  })

  it('draws a hue slider at full saturation every 60°', () => {
    expect(getColorChannelGradient(hsv, 'hue')).toBe(
      'linear-gradient(to right, rgb(255 0 0), rgb(255 255 0), rgb(0 255 0), rgb(0 255 255), rgb(0 0 255), rgb(255 0 255), rgb(255 0 0))',
    )
  })

  it('draws alpha from the transparent color to the opaque one, vertical upward', () => {
    expect(getColorChannelGradient(hsv, 'alpha', { orientation: 'vertical' })).toBe(
      'linear-gradient(to top, rgb(64 128 64 / 0), rgb(64 128 64))',
    )
  })

  it('mirrors a horizontal channel gradient in RTL', () => {
    expect(getColorChannelGradient(hsv, 'saturation', { rtl: true })).toBe(
      'linear-gradient(to left, rgb(128 128 128), rgb(0 128 0))',
    )
  })

  it('draws the wheel from the top, clockwise', () => {
    expect(getColorWheelGradient(hsv)).toBe(
      'conic-gradient(from 0deg, rgb(255 0 0) 0deg, rgb(255 255 0) 60deg, rgb(0 255 0) 120deg, rgb(0 255 255) 180deg, rgb(0 0 255) 240deg, rgb(255 0 255) 300deg, rgb(255 0 0) 360deg)',
    )
  })

  it('draws P3 colors for an oklch color with the display-p3 gamut', () => {
    const oklch: WorkingColor = { space: 'oklch', coords: [0.7, 0.3, 150], alpha: 1 }
    expect(getColorChannelGradient(oklch, 'hue', { gamut: 'display-p3' })).toMatch(
      /^linear-gradient\(to right, color\(display-p3 /,
    )
  })
})
