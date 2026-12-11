import { clampValue, formatNumber } from './range'

/**
 * The color value model of ColorPicker, ColorSwatch and ColorSwatchPicker: parsing every CSS
 * Color 4 syntax, conversion between its color spaces (through xyz-d65), gamut mapping into sRGB
 * and Display P3 (CSS Color 4 §13.2, chroma reduction in Oklch), serialization in ten formats, the
 * working color the controls move (unrounded, with the hue kept where a gray makes it powerless),
 * the channels and their ranges, generated color names, and the gradients of the controls.
 * Written from the CSS Color 4 formulas, with no dependency. Nothing here reads the DOM.
 */

export type ColorSpaceName =
  | 'srgb'
  | 'srgb-linear'
  | 'display-p3'
  | 'display-p3-linear'
  | 'a98-rgb'
  | 'prophoto-rgb'
  | 'rec2020'
  | 'xyz-d50'
  | 'xyz-d65'
  | 'hsl'
  | 'hwb'
  | 'hsv'
  | 'lab'
  | 'lch'
  | 'oklab'
  | 'oklch'

export type ColorCoords = [number, number, number]

/**
 * A color in one space. Units: the RGB and XYZ spaces 0 to 1; `hsl`, `hwb` and `hsv` hue in
 * degrees and the other two 0 to 100; `lab` and `lch` lightness 0 to 100; `oklab` and `oklch`
 * lightness 0 to 1. `alpha` is 0 to 1. A missing (`none`) component is 0.
 */
export interface Color {
  space: ColorSpaceName
  coords: ColorCoords
  alpha: number
}

/** The spaces the Area, the channel sliders and the wheel move in. */
export type WorkingColorSpace = 'hsv' | 'hsl' | 'oklch'

/** The color the controls move: unrounded, in the picker's `colorSpace`. */
export interface WorkingColor extends Color {
  space: WorkingColorSpace
}

export type ColorGamut = 'srgb' | 'display-p3'

export type ColorFormat =
  | 'hex'
  | 'rgb'
  | 'hsl'
  | 'hwb'
  | 'oklch'
  | 'oklab'
  | 'lab'
  | 'lch'
  | 'srgb'
  | 'display-p3'

export const COLOR_FORMATS: readonly ColorFormat[] = [
  'hex',
  'rgb',
  'hsl',
  'hwb',
  'oklch',
  'oklab',
  'lab',
  'lch',
  'srgb',
  'display-p3',
]

export type ColorChannel =
  | 'hue'
  | 'saturation'
  | 'brightness'
  | 'lightness'
  | 'chroma'
  | 'red'
  | 'green'
  | 'blue'
  | 'alpha'

// ---------------------------------------------------------------------------------------------
// Matrices
// ---------------------------------------------------------------------------------------------

type Matrix = [ColorCoords, ColorCoords, ColorCoords]

function transform(m: Matrix, v: ColorCoords): ColorCoords {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ]
}

function multiply(a: Matrix, b: Matrix): Matrix {
  const column = (j: number): ColorCoords => [b[0][j], b[1][j], b[2][j]]
  const rows = a.map((row) =>
    [0, 1, 2].map((j) => {
      const c = column(j)
      return row[0] * c[0] + row[1] * c[1] + row[2] * c[2]
    }),
  )
  return rows as Matrix
}

function invert(m: Matrix): Matrix {
  const [[a, b, c], [d, e, f], [g, h, i]] = m
  const A = e * i - f * h
  const B = f * g - d * i
  const C = d * h - e * g
  const det = a * A + b * B + c * C
  return [
    [A / det, (c * h - b * i) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, (c * d - a * f) / det],
    [C / det, (b * g - a * h) / det, (a * e - b * d) / det],
  ]
}

/** The XYZ of a chromaticity with Y = 1. */
function chromaticity(x: number, y: number): ColorCoords {
  return [x / y, 1, (1 - x - y) / y]
}

const WHITE_D65 = chromaticity(0.3127, 0.329)
const WHITE_D50 = chromaticity(0.3457, 0.3585)

/** Linear RGB to XYZ from the primaries' chromaticities and the white point. */
function primariesToXyz(primaries: [number, number][], white: ColorCoords): Matrix {
  const [r, g, b] = primaries.map(([x, y]) => chromaticity(x, y))
  const columns: Matrix = [
    [r[0], g[0], b[0]],
    [r[1], g[1], b[1]],
    [r[2], g[2], b[2]],
  ]
  const scale = transform(invert(columns), white)
  return columns.map((row) => row.map((value, j) => value * scale[j])) as Matrix
}

const BRADFORD: Matrix = [
  [0.8951, 0.2664, -0.1614],
  [-0.7502, 1.7135, 0.0367],
  [0.0389, -0.0685, 1.0296],
]

function chromaticAdaptation(from: ColorCoords, to: ColorCoords): Matrix {
  const source = transform(BRADFORD, from)
  const destination = transform(BRADFORD, to)
  const gain: Matrix = [
    [destination[0] / source[0], 0, 0],
    [0, destination[1] / source[1], 0],
    [0, 0, destination[2] / source[2]],
  ]
  return multiply(invert(BRADFORD), multiply(gain, BRADFORD))
}

const D65_TO_D50 = chromaticAdaptation(WHITE_D65, WHITE_D50)
const D50_TO_D65 = invert(D65_TO_D50)

interface RgbSpace {
  toXyz: Matrix
  fromXyz: Matrix
  toLinear: (c: number) => number
  fromLinear: (c: number) => number
  /** Whether `toXyz` gives xyz-d50 (ProPhoto) rather than xyz-d65. */
  d50?: boolean
}

function signed(fn: (c: number) => number) {
  return (c: number) => (c < 0 ? -fn(-c) : fn(c))
}

const srgbToLinear = signed((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
const srgbFromLinear = signed((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
const identity = (c: number) => c

function rgbSpace(
  primaries: [number, number][],
  white: ColorCoords,
  toLinear: (c: number) => number,
  fromLinear: (c: number) => number,
  d50?: boolean,
): RgbSpace {
  const toXyz = primariesToXyz(primaries, white)
  return { toXyz, fromXyz: invert(toXyz), toLinear, fromLinear, d50 }
}

const SRGB_PRIMARIES: [number, number][] = [
  [0.64, 0.33],
  [0.3, 0.6],
  [0.15, 0.06],
]
const P3_PRIMARIES: [number, number][] = [
  [0.68, 0.32],
  [0.265, 0.69],
  [0.15, 0.06],
]

const REC2020_ALPHA = 1.09929682680944
const REC2020_BETA = 0.018053968510807

const RGB_SPACES: Partial<Record<ColorSpaceName, RgbSpace>> = {
  srgb: rgbSpace(SRGB_PRIMARIES, WHITE_D65, srgbToLinear, srgbFromLinear),
  'srgb-linear': rgbSpace(SRGB_PRIMARIES, WHITE_D65, identity, identity),
  'display-p3': rgbSpace(P3_PRIMARIES, WHITE_D65, srgbToLinear, srgbFromLinear),
  'display-p3-linear': rgbSpace(P3_PRIMARIES, WHITE_D65, identity, identity),
  'a98-rgb': rgbSpace(
    [
      [0.64, 0.33],
      [0.21, 0.71],
      [0.15, 0.06],
    ],
    WHITE_D65,
    signed((c) => c ** (563 / 256)),
    signed((c) => c ** (256 / 563)),
  ),
  'prophoto-rgb': rgbSpace(
    [
      [0.734699, 0.265301],
      [0.159597, 0.840403],
      [0.036598, 0.000105],
    ],
    WHITE_D50,
    signed((c) => (c <= 16 / 512 ? c / 16 : c ** 1.8)),
    signed((c) => (c >= 1 / 512 ? c ** (1 / 1.8) : c * 16)),
    true,
  ),
  rec2020: rgbSpace(
    [
      [0.708, 0.292],
      [0.17, 0.797],
      [0.131, 0.046],
    ],
    WHITE_D65,
    signed((c) =>
      c < REC2020_BETA * 4.5 ? c / 4.5 : ((c + REC2020_ALPHA - 1) / REC2020_ALPHA) ** (1 / 0.45),
    ),
    signed((c) => (c > REC2020_BETA ? REC2020_ALPHA * c ** 0.45 - (REC2020_ALPHA - 1) : c * 4.5)),
  ),
}

// Oklab's two matrices as CSS Color 4 defines them (xyz-d65 to LMS, then cube-rooted LMS to Lab).
const XYZ_TO_LMS: Matrix = [
  [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
  [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
  [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
]
const LMS_TO_OKLAB: Matrix = [
  [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
  [1.9779985324311684, -2.4285922420485799, 0.450593709617411],
  [0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
]
const LMS_TO_XYZ = invert(XYZ_TO_LMS)
const OKLAB_TO_LMS = invert(LMS_TO_OKLAB)

// ---------------------------------------------------------------------------------------------
// Conversion
// ---------------------------------------------------------------------------------------------

const LAB_KAPPA = 24389 / 27
const LAB_EPSILON = 216 / 24389

function normalizeHue(hue: number) {
  if (!Number.isFinite(hue)) {
    return 0
  }
  const h = hue % 360
  return h < 0 ? h + 360 : h
}

function toPolar([l, a, b]: ColorCoords): ColorCoords {
  return [l, Math.hypot(a, b), normalizeHue((Math.atan2(b, a) * 180) / Math.PI)]
}

function fromPolar([l, c, h]: ColorCoords): ColorCoords {
  const radians = (h * Math.PI) / 180
  return [l, c * Math.cos(radians), c * Math.sin(radians)]
}

function hslToSrgb([h, s, l]: ColorCoords): ColorCoords {
  const sat = s / 100
  const light = l / 100
  const a = sat * Math.min(light, 1 - light)
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    return light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [channel(0), channel(8), channel(4)]
}

function hsvToSrgb([h, s, v]: ColorCoords): ColorCoords {
  const sat = s / 100
  const value = v / 100
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return value - value * sat * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [channel(5), channel(3), channel(1)]
}

function hwbToSrgb([h, w, b]: ColorCoords): ColorCoords {
  const white = w / 100
  const black = b / 100
  if (white + black >= 1) {
    const gray = white / (white + black)
    return [gray, gray, gray]
  }
  return hslToSrgb([h, 100, 50]).map((c) => c * (1 - white - black) + white) as ColorCoords
}

/** The hue of an sRGB color, with the largest and smallest channels. */
function srgbHue([r, g, b]: ColorCoords) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let hue = 0
  if (d !== 0) {
    if (max === r) {
      hue = (g - b) / d + (g < b ? 6 : 0)
    } else if (max === g) {
      hue = (b - r) / d + 2
    } else {
      hue = (r - g) / d + 4
    }
    hue *= 60
  }
  return { hue, max, min, d }
}

function srgbToHsl(rgb: ColorCoords): ColorCoords {
  const { hue, max, min, d } = srgbHue(rgb)
  const l = (max + min) / 2
  const s = d === 0 || l <= 0 || l >= 1 ? 0 : (max - l) / Math.min(l, 1 - l)
  return [hue, s * 100, l * 100]
}

function srgbToHsv(rgb: ColorCoords): ColorCoords {
  const { hue, max, d } = srgbHue(rgb)
  return [hue, max === 0 ? 0 : (d / max) * 100, max * 100]
}

function srgbToHwb(rgb: ColorCoords): ColorCoords {
  const { hue, max, min } = srgbHue(rgb)
  return [hue, min * 100, (1 - max) * 100]
}

function xyzD50ToLab(xyz: ColorCoords): ColorCoords {
  const [fx, fy, fz] = xyz.map((value, i) => {
    const v = value / WHITE_D50[i]
    return v > LAB_EPSILON ? Math.cbrt(v) : (LAB_KAPPA * v + 16) / 116
  })
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

function labToXyzD50([l, a, b]: ColorCoords): ColorCoords {
  const fy = (l + 16) / 116
  const fx = a / 500 + fy
  const fz = fy - b / 200
  const x = fx ** 3 > LAB_EPSILON ? fx ** 3 : (116 * fx - 16) / LAB_KAPPA
  const y = l > LAB_KAPPA * LAB_EPSILON ? fy ** 3 : l / LAB_KAPPA
  const z = fz ** 3 > LAB_EPSILON ? fz ** 3 : (116 * fz - 16) / LAB_KAPPA
  return [x * WHITE_D50[0], y * WHITE_D50[1], z * WHITE_D50[2]]
}

function xyzToOklab(xyz: ColorCoords): ColorCoords {
  const lms = transform(XYZ_TO_LMS, xyz).map(Math.cbrt) as ColorCoords
  return transform(LMS_TO_OKLAB, lms)
}

function oklabToXyz(lab: ColorCoords): ColorCoords {
  const lms = transform(OKLAB_TO_LMS, lab).map((c) => c ** 3) as ColorCoords
  return transform(LMS_TO_XYZ, lms)
}

const SRGB_FAMILY = new Set<ColorSpaceName>(['srgb', 'hsl', 'hwb', 'hsv'])

function familyToSrgb(color: Color): ColorCoords {
  switch (color.space) {
    case 'hsl':
      return hslToSrgb(color.coords)
    case 'hsv':
      return hsvToSrgb(color.coords)
    case 'hwb':
      return hwbToSrgb(color.coords)
    default:
      return color.coords
  }
}

function srgbToFamily(rgb: ColorCoords, space: ColorSpaceName): ColorCoords {
  switch (space) {
    case 'hsl':
      return srgbToHsl(rgb)
    case 'hsv':
      return srgbToHsv(rgb)
    case 'hwb':
      return srgbToHwb(rgb)
    default:
      return rgb
  }
}

function toXyzD65(color: Color): ColorCoords {
  const { space, coords } = color
  if (space !== 'srgb' && SRGB_FAMILY.has(space)) {
    return toXyzD65({ space: 'srgb', coords: familyToSrgb(color), alpha: 1 })
  }
  const rgb = RGB_SPACES[space]
  if (rgb) {
    const xyz = transform(rgb.toXyz, coords.map(rgb.toLinear) as ColorCoords)
    return rgb.d50 ? transform(D50_TO_D65, xyz) : xyz
  }
  switch (space) {
    case 'xyz-d50':
      return transform(D50_TO_D65, coords)
    case 'lab':
      return transform(D50_TO_D65, labToXyzD50(coords))
    case 'lch':
      return transform(D50_TO_D65, labToXyzD50(fromPolar(coords)))
    case 'oklab':
      return oklabToXyz(coords)
    case 'oklch':
      return oklabToXyz(fromPolar(coords))
    default:
      return coords
  }
}

function fromXyzD65(xyz: ColorCoords, space: ColorSpaceName): ColorCoords {
  if (space !== 'srgb' && SRGB_FAMILY.has(space)) {
    return srgbToFamily(fromXyzD65(xyz, 'srgb'), space)
  }
  const rgb = RGB_SPACES[space]
  if (rgb) {
    const source = rgb.d50 ? transform(D65_TO_D50, xyz) : xyz
    return transform(rgb.fromXyz, source).map(rgb.fromLinear) as ColorCoords
  }
  switch (space) {
    case 'xyz-d50':
      return transform(D65_TO_D50, xyz)
    case 'lab':
      return xyzD50ToLab(transform(D65_TO_D50, xyz))
    case 'lch':
      return toPolar(xyzD50ToLab(transform(D65_TO_D50, xyz)))
    case 'oklab':
      return xyzToOklab(xyz)
    case 'oklch':
      return toPolar(xyzToOklab(xyz))
    default:
      return xyz
  }
}

/**
 * `color` in `space`. Within the sRGB family (`srgb`, `hsl`, `hwb`, `hsv`) and between the
 * polar and rectangular forms of Lab and Oklab no XYZ step is taken. The hue of a gray comes out
 * as 0; `toWorkingColor` keeps the previous one instead.
 */
export function convertColor<Space extends ColorSpaceName>(
  color: Color,
  space: Space,
): Color & { space: Space } {
  const { coords, alpha } = color
  if (color.space === space) {
    return { space, coords: [...coords], alpha }
  }
  let next: ColorCoords
  if (SRGB_FAMILY.has(color.space) && SRGB_FAMILY.has(space)) {
    next = srgbToFamily(familyToSrgb(color), space)
  } else if (color.space === 'oklab' && space === 'oklch') {
    next = toPolar(coords)
  } else if (color.space === 'oklch' && space === 'oklab') {
    next = fromPolar(coords)
  } else if (color.space === 'lab' && space === 'lch') {
    next = toPolar(coords)
  } else if (color.space === 'lch' && space === 'lab') {
    next = fromPolar(coords)
  } else {
    next = fromXyzD65(toXyzD65(color), space)
  }
  return { space, coords: next, alpha }
}

// ---------------------------------------------------------------------------------------------
// Gamut
// ---------------------------------------------------------------------------------------------

const GAMUT_TOLERANCE = 1e-5
// CSS Color 4 §13.2: a just noticeable difference in deltaE OK, and the search's resolution.
const GAMUT_JND = 0.02
const GAMUT_EPSILON = 0.0001

function inUnitRange(coords: ColorCoords) {
  return coords.every((c) => c >= -GAMUT_TOLERANCE && c <= 1 + GAMUT_TOLERANCE)
}

function clipToUnit(color: Color): Color {
  return {
    space: color.space,
    coords: color.coords.map((c) => clampValue(c, 0, 1)) as ColorCoords,
    alpha: color.alpha,
  }
}

/** Whether `color` lies inside `gamut`, within a small tolerance for rounding. */
export function isColorInGamut(color: Color, gamut: ColorGamut) {
  return inUnitRange(convertColor(color, gamut).coords)
}

function deltaEOK(a: Color, b: Color) {
  const [l1, a1, b1] = convertColor(a, 'oklab').coords
  const [l2, a2, b2] = convertColor(b, 'oklab').coords
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/**
 * `color` in the RGB space of `gamut`, mapped into it by CSS Color 4 §13.2: a color inside is
 * kept (clipped of rounding error); outside, its Oklch chroma is reduced at constant lightness and
 * hue, by binary search, until clipping the result moves it by less than a just noticeable
 * difference. Lightness at or past 1 is white, at or below 0 black.
 */
export function mapColorToGamut(color: Color, gamut: ColorGamut): Color {
  const direct = convertColor(color, gamut)
  if (inUnitRange(direct.coords)) {
    return clipToUnit(direct)
  }
  const origin = convertColor(color, 'oklch')
  const [lightness, chroma, hue] = origin.coords
  if (lightness >= 1) {
    return { space: gamut, coords: [1, 1, 1], alpha: color.alpha }
  }
  if (lightness <= 0) {
    return { space: gamut, coords: [0, 0, 0], alpha: color.alpha }
  }
  let clipped = clipToUnit(direct)
  if (deltaEOK(clipped, origin) < GAMUT_JND) {
    return clipped
  }
  let low = 0
  let high = chroma
  let lowInGamut = true
  while (high - low > GAMUT_EPSILON) {
    const middle = (low + high) / 2
    const current: Color = { space: 'oklch', coords: [lightness, middle, hue], alpha: color.alpha }
    const destination = convertColor(current, gamut)
    if (lowInGamut && inUnitRange(destination.coords)) {
      low = middle
      clipped = clipToUnit(destination)
      continue
    }
    clipped = clipToUnit(destination)
    const difference = deltaEOK(clipped, current)
    if (difference < GAMUT_JND) {
      if (GAMUT_JND - difference < GAMUT_EPSILON) {
        return clipped
      }
      lowInGamut = false
      low = middle
    } else {
      high = middle
    }
  }
  return clipped
}

const LMS_TO_LINEAR: Record<ColorGamut, Matrix> = {
  srgb: multiply(RGB_SPACES.srgb!.fromXyz, LMS_TO_XYZ),
  'display-p3': multiply(RGB_SPACES['display-p3']!.fromXyz, LMS_TO_XYZ),
}

/** Whether an Oklch color is in `gamut`, checked on linear RGB (the transfer keeps 0 and 1). */
function isOklchInGamut(lightness: number, chroma: number, hue: number, gamut: ColorGamut) {
  const lms = transform(OKLAB_TO_LMS, fromPolar([lightness, chroma, hue])).map(
    (v) => v ** 3,
  ) as ColorCoords
  // Linear light near 0 is 12.92 times smaller than encoded, so the tolerance shrinks with it.
  return transform(LMS_TO_LINEAR[gamut], lms).every(
    (c) => c >= -GAMUT_TOLERANCE / 13 && c <= 1 + GAMUT_TOLERANCE / 13,
  )
}

/** The largest chroma inside `gamut` at Oklch lightness `lightness` and hue `hue`. */
function getMaxChroma(lightness: number, hue: number, gamut: ColorGamut, limit = 0.5, steps = 16) {
  let low = 0
  let high = limit
  for (let i = 0; i < steps; i += 1) {
    const middle = (low + high) / 2
    if (isOklchInGamut(lightness, middle, hue, gamut)) {
      low = middle
    } else {
      high = middle
    }
  }
  return low
}

/**
 * `color` in Oklch with its chroma reduced, at constant lightness and hue, to the edge of
 * `gamut`: the form the perceptual outputs and the shown working color take, so the hue is kept
 * exactly. (The RGB outputs use `mapColorToGamut`, whose final clip may turn the hue slightly.)
 */
export function reduceChromaToGamut(color: Color, gamut: ColorGamut): Color & { space: 'oklch' } {
  const oklch = convertColor(color, 'oklch')
  if (isColorInGamut(oklch, gamut)) {
    return oklch
  }
  const [lightness, chroma, hue] = oklch.coords
  if (lightness >= 1 || lightness <= 0) {
    return { space: 'oklch', coords: [lightness >= 1 ? 1 : 0, 0, hue], alpha: color.alpha }
  }
  const reduced = getMaxChroma(lightness, hue, gamut, chroma, 24)
  return { space: 'oklch', coords: [lightness, reduced, hue], alpha: color.alpha }
}

const cuspCache = new Map<string, number>()

/** The Oklch lightness at which `hue` reaches its largest chroma in `gamut` (the cusp). */
function getCuspLightness(hue: number, gamut: ColorGamut) {
  const angle = Math.round(normalizeHue(hue) * 2) / 2
  const key = `${gamut} ${angle}`
  const cached = cuspCache.get(key)
  if (cached !== undefined) {
    return cached
  }
  let low = 0
  let high = 1
  for (let i = 0; i < 20; i += 1) {
    const a = low + (high - low) / 3
    const b = high - (high - low) / 3
    if (getMaxChroma(a, angle, gamut) < getMaxChroma(b, angle, gamut)) {
      low = a
    } else {
      high = b
    }
  }
  const cusp = (low + high) / 2
  cuspCache.set(key, cusp)
  return cusp
}

// ---------------------------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------------------------

// The 148 named colors of CSS Color 4 §6.1, as name and six hex digits.
const NAMED_COLOR_DATA =
  'aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc ' +
  'bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a ' +
  'burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 ' +
  'cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b ' +
  'darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 ' +
  'darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 ' +
  'darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f ' +
  'darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 ' +
  'darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 ' +
  'dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff ' +
  'gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 ' +
  'greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c ' +
  'indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 ' +
  'lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff ' +
  'lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 ' +
  'lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa ' +
  'lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 ' +
  'lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 ' +
  'mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db ' +
  'mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a ' +
  'mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa ' +
  'mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 ' +
  'olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 ' +
  'palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 ' +
  'papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 ' +
  'purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 ' +
  'saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee ' +
  'sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 ' +
  'slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 ' +
  'thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff ' +
  'whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32'

let namedColors: Map<string, string> | undefined

/** The named colors of CSS Color 4, by name, as six hex digits. */
export function getNamedColors(): ReadonlyMap<string, string> {
  if (!namedColors) {
    namedColors = new Map()
    const words = NAMED_COLOR_DATA.split(' ')
    for (let i = 0; i < words.length; i += 2) {
      namedColors.set(words[i], words[i + 1])
    }
  }
  return namedColors
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'percentage'; value: number }
  | { type: 'angle'; value: number }
  | { type: 'none' }
  | { type: 'comma' }
  | { type: 'slash' }

type Component = Exclude<Token, { type: 'comma' } | { type: 'slash' }>

const TOKEN = /\s*(?:([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%|[a-z]+)?|(none)|(,)|(\/))\s*/y

const ANGLE_UNITS: Record<string, number> = {
  deg: 1,
  grad: 0.9,
  rad: 180 / Math.PI,
  turn: 360,
}

function tokenize(body: string): Token[] | null {
  const tokens: Token[] = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < body.length) {
    const start = TOKEN.lastIndex
    const match = TOKEN.exec(body)
    if (!match || TOKEN.lastIndex === start) {
      return null
    }
    const [, number, unit, none, comma, slash] = match
    if (number !== undefined) {
      const value = Number(number)
      if (unit === undefined) {
        tokens.push({ type: 'number', value })
      } else if (unit === '%') {
        tokens.push({ type: 'percentage', value })
      } else if (unit in ANGLE_UNITS) {
        tokens.push({ type: 'angle', value: value * ANGLE_UNITS[unit] })
      } else {
        return null
      }
    } else if (none !== undefined) {
      tokens.push({ type: 'none' })
    } else if (comma !== undefined) {
      tokens.push({ type: 'comma' })
    } else if (slash !== undefined) {
      tokens.push({ type: 'slash' })
    }
  }
  return tokens
}

interface Arguments {
  components: Component[]
  alpha: Component | undefined
  legacy: boolean
}

/** Three components and an optional alpha, in the modern or (when `legacy`) the comma syntax. */
function splitArguments(tokens: Token[], allowLegacy: boolean): Arguments | null {
  if (tokens.some((token) => token.type === 'comma')) {
    if (!allowLegacy || tokens.some((token) => token.type === 'slash' || token.type === 'none')) {
      return null
    }
    const components: Component[] = []
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i]
      if (i % 2 === 1) {
        if (token.type !== 'comma') {
          return null
        }
      } else if (token.type === 'comma' || token.type === 'slash') {
        return null
      } else {
        components.push(token)
      }
    }
    if (tokens.length % 2 === 0 || (components.length !== 3 && components.length !== 4)) {
      return null
    }
    return { components: components.slice(0, 3), alpha: components[3], legacy: true }
  }
  const slash = tokens.findIndex((token) => token.type === 'slash')
  const main = (slash === -1 ? tokens : tokens.slice(0, slash)) as Component[]
  const rest = slash === -1 ? [] : (tokens.slice(slash + 1) as Token[])
  if (main.length !== 3 || (slash !== -1 && rest.length !== 1)) {
    return null
  }
  if (rest.some((token) => token.type === 'slash')) {
    return null
  }
  return { components: main, alpha: rest[0] as Component | undefined, legacy: false }
}

type Accepts = { number?: number; percentage?: number; angle?: boolean }

/** A component's value: a number times `number`, a percentage times `percentage` / 100. */
function read(component: Component, accepts: Accepts): number | null {
  switch (component.type) {
    case 'none':
      return 0
    case 'number':
      return accepts.number === undefined ? null : component.value * accepts.number
    case 'percentage':
      return accepts.percentage === undefined ? null : (component.value * accepts.percentage) / 100
    case 'angle':
      return accepts.angle ? component.value : null
    default:
      return null
  }
}

function readHue(component: Component) {
  const value = read(component, { number: 1, angle: true })
  if (value === null) {
    return null
  }
  return value === 360 ? 360 : normalizeHue(value)
}

function readAlpha(component: Component | undefined) {
  if (component === undefined) {
    return 1
  }
  const value = read(component, { number: 1, percentage: 1 })
  return value === null ? null : clampValue(value, 0, 1)
}

const COLOR_FUNCTION_SPACES = new Set<ColorSpaceName>([
  'srgb',
  'srgb-linear',
  'display-p3',
  'display-p3-linear',
  'a98-rgb',
  'prophoto-rgb',
  'rec2020',
  'xyz-d50',
  'xyz-d65',
])

function parseColorFunction(body: string): Color | null {
  const match = /^\s*([a-z0-9-]+)(?=[\s/]|$)(.*)$/.exec(body)
  if (!match) {
    return null
  }
  const name = match[1] === 'xyz' ? 'xyz-d65' : (match[1] as ColorSpaceName)
  const tokens = COLOR_FUNCTION_SPACES.has(name) ? tokenize(match[2]) : null
  const args = tokens && splitArguments(tokens, false)
  if (!args) {
    return null
  }
  const coords = args.components.map((c) => read(c, { number: 1, percentage: 1 }))
  const alpha = readAlpha(args.alpha)
  if (coords.some((c) => c === null) || alpha === null) {
    return null
  }
  return { space: name, coords: coords as ColorCoords, alpha }
}

function parseFunction(name: string, body: string): Color | null {
  if (name === 'color') {
    return parseColorFunction(body)
  }
  const tokens = tokenize(body)
  const legacyAllowed = name === 'rgb' || name === 'rgba' || name === 'hsl' || name === 'hsla'
  const args = tokens && splitArguments(tokens, legacyAllowed)
  if (!args) {
    return null
  }
  const {
    components: [c1, c2, c3],
    legacy,
  } = args
  const alpha = readAlpha(args.alpha)
  if (alpha === null) {
    return null
  }
  let coords: (number | null)[]
  let space: ColorSpaceName
  switch (name) {
    case 'rgb':
    case 'rgba': {
      if (legacy && !(c1.type === c2.type && c2.type === c3.type)) {
        return null
      }
      space = 'srgb'
      coords = [c1, c2, c3].map((c) => {
        const value = read(c, { number: 1 / 255, percentage: 1 })
        return value === null ? null : clampValue(value, 0, 1)
      })
      break
    }
    case 'hsl':
    case 'hsla': {
      const accepts: Accepts = legacy ? { percentage: 100 } : { number: 1, percentage: 100 }
      const s = read(c2, accepts)
      const l = read(c3, accepts)
      space = 'hsl'
      coords = [
        readHue(c1),
        s === null ? null : Math.max(0, s),
        l === null ? null : clampValue(l, 0, 100),
      ]
      break
    }
    case 'hwb': {
      const accepts: Accepts = { number: 1, percentage: 100 }
      const w = read(c2, accepts)
      const b = read(c3, accepts)
      space = 'hwb'
      coords = [
        readHue(c1),
        w === null ? null : clampValue(w, 0, 100),
        b === null ? null : clampValue(b, 0, 100),
      ]
      break
    }
    case 'lab':
    case 'oklab': {
      const scale = name === 'lab' ? { l: 100, ab: 125 } : { l: 1, ab: 0.4 }
      const l = read(c1, { number: 1, percentage: scale.l })
      space = name
      coords = [
        l === null ? null : clampValue(l, 0, scale.l),
        read(c2, { number: 1, percentage: scale.ab }),
        read(c3, { number: 1, percentage: scale.ab }),
      ]
      break
    }
    case 'lch':
    case 'oklch': {
      const scale = name === 'lch' ? { l: 100, c: 150 } : { l: 1, c: 0.4 }
      const l = read(c1, { number: 1, percentage: scale.l })
      const c = read(c2, { number: 1, percentage: scale.c })
      space = name
      coords = [
        l === null ? null : clampValue(l, 0, scale.l),
        c === null ? null : Math.max(0, c),
        readHue(c3),
      ]
      break
    }
    default:
      return null
  }
  if (coords.some((c) => c === null)) {
    return null
  }
  return { space, coords: coords as ColorCoords, alpha }
}

function parseHex(digits: string): Color | null {
  if (!/^[0-9a-f]+$/.test(digits)) {
    return null
  }
  let full: string
  if (digits.length === 3 || digits.length === 4) {
    full = Array.from(digits, (d) => d + d).join('')
  } else if (digits.length === 6 || digits.length === 8) {
    full = digits
  } else {
    return null
  }
  const bytes = [0, 2, 4, 6].map((i) =>
    i < full.length ? parseInt(full.slice(i, i + 2), 16) : 255,
  )
  return {
    space: 'srgb',
    coords: [bytes[0] / 255, bytes[1] / 255, bytes[2] / 255],
    alpha: bytes[3] / 255,
  }
}

function asciiLowerCase(text: string) {
  return text.replace(/[A-Z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 32))
}

/**
 * The color a CSS Color 4 string names: hex (3, 4, 6 or 8 digits), `rgb()`/`rgba()` and
 * `hsl()`/`hsla()` in the modern and the comma syntax, `hwb()`, `lab()`, `lch()`, `oklab()`,
 * `oklch()`, `color()` with the predefined spaces, the named colors and `transparent`; ASCII
 * case-insensitive, `none` as 0, angles in `deg`, `grad`, `rad` and `turn`. `null` for anything
 * else, including what needs a document to resolve (`currentcolor`, system colors, `var()`,
 * relative colors, `color-mix()`, `light-dark()`).
 */
export function parseColor(text: string | null | undefined): Color | null {
  if (typeof text !== 'string') {
    return null
  }
  const value = asciiLowerCase(text.trim())
  if (value.startsWith('#')) {
    return parseHex(value.slice(1))
  }
  if (value === 'transparent') {
    return { space: 'srgb', coords: [0, 0, 0], alpha: 0 }
  }
  const named = getNamedColors().get(value)
  if (named) {
    return parseHex(named)
  }
  const match = /^([a-z]+)\((.*)\)$/s.exec(value)
  return match ? parseFunction(match[1], match[2]) : null
}

// ---------------------------------------------------------------------------------------------
// Serialization
// ---------------------------------------------------------------------------------------------

/** `value` rounded half away from zero to `digits` decimals, without a negative zero. */
function round(value: number, digits: number) {
  const scale = 10 ** digits
  const rounded = (Math.sign(value) * Math.floor(Math.abs(value) * scale + 0.5 + 1e-9)) / scale
  return rounded === 0 ? 0 : rounded
}

/** An sRGB component as a byte, rounded half up (WebKit's rounding, whatwg/html#11491). */
function toByte(value: number) {
  return Math.floor(clampValue(value, 0, 1) * 255 + 0.5 + 1e-6)
}

function hexByte(value: number) {
  return toByte(value).toString(16).padStart(2, '0')
}

function withAlpha(body: string, alpha: number) {
  return alpha < 1 ? `${body} / ${round(alpha, 2)}` : body
}

const FORMAT_SPACES: Record<ColorFormat, ColorSpaceName> = {
  hex: 'srgb',
  rgb: 'srgb',
  hsl: 'hsl',
  hwb: 'hwb',
  oklch: 'oklch',
  oklab: 'oklab',
  lab: 'lab',
  lch: 'lch',
  srgb: 'srgb',
  'display-p3': 'display-p3',
}

const FORMAT_GAMUTS: Partial<Record<ColorFormat, ColorGamut>> = {
  hex: 'srgb',
  rgb: 'srgb',
  hsl: 'srgb',
  hwb: 'srgb',
  srgb: 'srgb',
  'display-p3': 'display-p3',
}

export interface FormatColorOptions {
  /**
   * The gamut the perceptual formats (`oklch`, `oklab`, `lab`, `lch`) are mapped into first; not
   * mapped when not given. The RGB formats are always mapped into their own gamut.
   */
  gamut?: ColorGamut | undefined
}

const HUE_FAMILIES: Partial<Record<ColorSpaceName, string>> = {
  hsl: 'srgb',
  hsv: 'srgb',
  hwb: 'srgb',
  lch: 'lch',
  oklch: 'oklch',
}

/**
 * The hue of `color` when `space` measures hue the same way (the sRGB family shares one; `lch`
 * and `oklch` each have their own), so a gray and hue 360 keep theirs through the conversion.
 */
function sharedHue(color: Color, space: ColorSpaceName): number | undefined {
  const family = HUE_FAMILIES[color.space]
  if (!family || family !== HUE_FAMILIES[space]) {
    return undefined
  }
  return color.space === 'lch' || color.space === 'oklch' ? color.coords[2] : color.coords[0]
}

/**
 * `color` as a string in `format`: `hex` lowercase `#rrggbb`, `#rrggbbaa` below alpha 1, each
 * byte rounded half up; `rgb(r g b)` integers; `hsl()` and `hwb()` to two decimals; `oklch()` and
 * `oklab()` lightness as a percentage to two decimals and the rest to four (hue to two); `lab()`
 * and `lch()` to two; `color(srgb ...)` and `color(display-p3 ...)` to four. Alpha, to two
 * decimals, is left out at 1 except in `color()`. The RGB formats map into their gamut first; a
 * gray in `hsl` or `hwb` keeps the hue `color` has.
 */
export function formatColor(
  color: Color,
  format: ColorFormat,
  options: FormatColorOptions = {},
): string {
  const gamut = FORMAT_GAMUTS[format] ?? options.gamut
  let source = color
  if (gamut && !isColorInGamut(color, gamut)) {
    source = FORMAT_GAMUTS[format]
      ? mapColorToGamut(color, gamut)
      : reduceChromaToGamut(color, gamut)
  }
  const space = FORMAT_SPACES[format]
  const converted = convertColor(source, space)
  const { alpha } = color
  const c = converted.coords
  const hue = sharedHue(color, space)
  if (hue !== undefined) {
    c[space === 'lch' || space === 'oklch' ? 2 : 0] = hue
  }
  switch (format) {
    case 'hex': {
      const body = `#${hexByte(c[0])}${hexByte(c[1])}${hexByte(c[2])}`
      return alpha < 1 ? `${body}${hexByte(alpha)}` : body
    }
    case 'rgb':
      return `rgb(${withAlpha(`${toByte(c[0])} ${toByte(c[1])} ${toByte(c[2])}`, alpha)})`
    case 'hsl':
    case 'hwb': {
      const [h, a, b] = c
      return `${format}(${withAlpha(`${round(h, 2)} ${round(a, 2)}% ${round(b, 2)}%`, alpha)})`
    }
    case 'oklch': {
      const [l, ch, h] = c
      return `oklch(${withAlpha(`${round(l * 100, 2)}% ${round(ch, 4)} ${round(h, 2)}`, alpha)})`
    }
    case 'oklab':
      return `oklab(${withAlpha(`${round(c[0] * 100, 2)}% ${round(c[1], 4)} ${round(c[2], 4)}`, alpha)})`
    case 'lab':
      return `lab(${withAlpha(`${round(c[0], 2)} ${round(c[1], 2)} ${round(c[2], 2)}`, alpha)})`
    case 'lch': {
      const [l, ch, h] = c
      return `lch(${withAlpha(`${round(l, 2)} ${round(ch, 2)} ${round(h, 2)}`, alpha)})`
    }
    case 'srgb':
    case 'display-p3':
      return `color(${format} ${c.map((v) => round(v, 4)).join(' ')} / ${round(alpha, 2)})`
    default:
      return formatColor(color, 'hex')
  }
}

/**
 * Whether two colors are the same within the precision of `format` (`hex` by default): their
 * strings in that format are equal. A string that does not parse equals nothing.
 */
export function areColorsEqual(
  a: Color | string | null | undefined,
  b: Color | string | null | undefined,
  format: ColorFormat = 'hex',
  options?: FormatColorOptions,
) {
  const first = typeof a === 'string' ? parseColor(a) : a
  const second = typeof b === 'string' ? parseColor(b) : b
  if (!first || !second) {
    return false
  }
  return formatColor(first, format, options) === formatColor(second, format, options)
}

// ---------------------------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------------------------

export interface ColorChannelRange {
  min: number
  max: number
  step: number
  largeStep: number
}

const CHANNEL_RANGES: Record<ColorChannel, ColorChannelRange> = {
  hue: { min: 0, max: 360, step: 1, largeStep: 15 },
  saturation: { min: 0, max: 100, step: 1, largeStep: 10 },
  brightness: { min: 0, max: 100, step: 1, largeStep: 10 },
  lightness: { min: 0, max: 100, step: 1, largeStep: 10 },
  chroma: { min: 0, max: 0.4, step: 0.001, largeStep: 0.04 },
  red: { min: 0, max: 255, step: 1, largeStep: 17 },
  green: { min: 0, max: 255, step: 1, largeStep: 17 },
  blue: { min: 0, max: 255, step: 1, largeStep: 17 },
  alpha: { min: 0, max: 1, step: 0.01, largeStep: 0.1 },
}

/** The range and steps of `channel`. Oklch lightness is counted 0 to 100, like the others. */
export function getColorChannelRange(channel: ColorChannel): ColorChannelRange {
  return { ...CHANNEL_RANGES[channel] }
}

const SPACE_CHANNELS: Record<WorkingColorSpace, [ColorChannel, ColorChannel, ColorChannel]> = {
  hsv: ['hue', 'saturation', 'brightness'],
  hsl: ['hue', 'saturation', 'lightness'],
  oklch: ['lightness', 'chroma', 'hue'],
}

/** The three channels of `space`, in its coordinate order. */
export function getColorSpaceChannels(space: WorkingColorSpace): readonly ColorChannel[] {
  return SPACE_CHANNELS[space]
}

const RGB_CHANNELS: readonly ColorChannel[] = ['red', 'green', 'blue']

/** Whether `channel` can be read and set in `space`: its own three, red, green, blue, alpha. */
export function isColorChannelInSpace(channel: ColorChannel, space: WorkingColorSpace) {
  return (
    channel === 'alpha' || RGB_CHANNELS.includes(channel) || SPACE_CHANNELS[space].includes(channel)
  )
}

function coordScale(space: WorkingColorSpace, channel: ColorChannel) {
  return space === 'oklch' && channel === 'lightness' ? 100 : 1
}

/**
 * The value of `channel` of a working color, unrounded, in the channel's units. Red, green and
 * blue read the color mapped into sRGB. A channel `space` does not have reads 0.
 */
export function getColorChannelValue(color: WorkingColor, channel: ColorChannel): number {
  if (channel === 'alpha') {
    return color.alpha
  }
  const rgbIndex = RGB_CHANNELS.indexOf(channel)
  if (rgbIndex !== -1) {
    return mapColorToGamut(color, 'srgb').coords[rgbIndex] * 255
  }
  const index = SPACE_CHANNELS[color.space].indexOf(channel)
  return index === -1 ? 0 : color.coords[index] * coordScale(color.space, channel)
}

/**
 * The working color with `channel` set to `value`, clamped to the channel's range. Setting red,
 * green or blue converts through sRGB and keeps the hue (and saturation) a gray would lose. A
 * channel `space` does not have changes nothing.
 */
export function setColorChannelValue(
  color: WorkingColor,
  channel: ColorChannel,
  value: number,
): WorkingColor {
  const range = CHANNEL_RANGES[channel]
  const next = clampValue(Number.isFinite(value) ? value : range.min, range.min, range.max)
  if (channel === 'alpha') {
    return { space: color.space, coords: [...color.coords], alpha: next }
  }
  const rgbIndex = RGB_CHANNELS.indexOf(channel)
  if (rgbIndex !== -1) {
    const rgb = mapColorToGamut(color, 'srgb')
    rgb.coords[rgbIndex] = next / 255
    return toWorkingColor(rgb, color.space, color)
  }
  const index = SPACE_CHANNELS[color.space].indexOf(channel)
  if (index === -1) {
    return color
  }
  const coords: ColorCoords = [...color.coords]
  coords[index] = next / coordScale(color.space, channel)
  return { space: color.space, coords, alpha: color.alpha }
}

// ---------------------------------------------------------------------------------------------
// Working color
// ---------------------------------------------------------------------------------------------

const POWERLESS_EPSILON = 1e-4

/** Opaque black in `space`. */
export function getDefaultWorkingColor(space: WorkingColorSpace): WorkingColor {
  return { space, coords: [0, 0, 0], alpha: 1 }
}

/**
 * `color` converted into the working `space`. Where the conversion makes a component powerless
 * (CSS Color 4 §4.4.1) the one of `previous` is kept: the hue of a gray (saturation or chroma at
 * 0, or black or white), the saturation at brightness 0 in `hsv` and at lightness 0 or 100 in
 * `hsl`, the chroma at lightness 0 or 100 in `oklch`. So dragging to black and back returns to
 * the same color.
 */
export function toWorkingColor(
  color: Color,
  space: WorkingColorSpace,
  previous?: WorkingColor | null,
): WorkingColor {
  const next = convertColor(color, space)
  const coords = next.coords
  const before = previous && previous.space === space ? previous.coords : undefined
  if (space === 'oklch') {
    coords[0] = clampValue(coords[0], 0, 1)
    const extreme = coords[0] <= POWERLESS_EPSILON || coords[0] >= 1 - POWERLESS_EPSILON
    if (before && extreme) {
      coords[1] = before[1]
    }
    if (extreme || coords[1] <= POWERLESS_EPSILON) {
      coords[2] = before ? before[2] : 0
    }
    return { space, coords, alpha: next.alpha }
  }
  const [, saturation, third] = coords
  const extreme =
    third <= POWERLESS_EPSILON || (space === 'hsl' && third >= 100 - POWERLESS_EPSILON)
  if (before && extreme) {
    coords[1] = before[1]
  }
  if (extreme || saturation <= POWERLESS_EPSILON) {
    coords[0] = before ? before[0] : 0
  }
  return { space, coords, alpha: next.alpha }
}

export interface ReconcileWorkingColorOptions {
  /** The value the application gives now. */
  value: string | null | undefined
  /** The working color before it. */
  previous: WorkingColor | null | undefined
  /** The string the component emitted last; an echo of it keeps `previous` as is. */
  lastValue?: string | null | undefined
  space: WorkingColorSpace
  /** With it, a value equal to `previous` within this format's precision keeps `previous`. */
  format?: ColorFormat | undefined
  gamut?: ColorGamut | undefined
}

/**
 * The working color for an incoming `value`: `previous` when the value is the component's own
 * last emitted string or, with `format`, equals `previous` within that format's precision (so an
 * echoing parent never moves a thumb or rounds the color); otherwise the parsed value converted
 * with `toWorkingColor`. `null` for no value or one that does not parse.
 */
export function reconcileWorkingColor(options: ReconcileWorkingColorOptions): WorkingColor | null {
  const { value, previous, space, format } = options
  if (value == null) {
    return null
  }
  const usable = previous && previous.space === space ? previous : null
  if (usable && options.lastValue != null && value === options.lastValue) {
    return usable
  }
  const parsed = parseColor(value)
  if (!parsed) {
    return null
  }
  if (usable && format) {
    const formatOptions = { gamut: options.gamut }
    if (formatColor(parsed, format, formatOptions) === formatColor(usable, format, formatOptions)) {
      return usable
    }
  }
  return toWorkingColor(parsed, space, usable)
}

/**
 * The working color as it is shown: an `oklch` color with its chroma reduced into `gamut`,
 * keeping lightness and hue (the unmapped color stays the working one); `hsv` and `hsl` as is.
 */
export function getDisplayColor(color: WorkingColor, gamut: ColorGamut): WorkingColor {
  if (color.space !== 'oklch' || isColorInGamut(color, gamut)) {
    return color
  }
  return reduceChromaToGamut(color, gamut)
}

/**
 * The color as a CSS value for `--color`: `rgb()` in sRGB, `color(display-p3 ...)` for an
 * `oklch` color with the `display-p3` gamut.
 */
export function getColorCss(color: Color, gamut: ColorGamut = 'srgb') {
  const wide = gamut === 'display-p3' && color.space === 'oklch'
  if (wide) {
    const body = mapColorToGamut(color, 'display-p3')
      .coords.map((v) => round(v, 4))
      .join(' ')
    return `color(display-p3 ${withAlpha(body, color.alpha)})`
  }
  return formatColor(color, 'rgb')
}

// ---------------------------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------------------------

/**
 * The words of a generated color name and the templates that order them. `colorName` takes
 * `{lightness}`, `{chroma}` and `{hue}` (empty words are dropped); `transparentColorName` takes
 * `{color}` and `{percent}`.
 */
export interface ColorNameLabels {
  colorName: string
  transparentColorName: string
  veryDark: string
  dark: string
  light: string
  veryLight: string
  grayish: string
  pale: string
  vibrant: string
  colorWhite: string
  colorBlack: string
  colorGray: string
  colorPink: string
  colorRed: string
  colorRedOrange: string
  colorOrange: string
  colorBrown: string
  colorYellowOrange: string
  colorYellow: string
  colorYellowGreen: string
  colorGreen: string
  colorBlueGreen: string
  colorCyan: string
  colorCyanBlue: string
  colorBlue: string
  colorPurple: string
  colorMagenta: string
}

export const DEFAULT_COLOR_NAME_LABELS: ColorNameLabels = {
  colorName: '{lightness} {chroma} {hue}',
  transparentColorName: '{color}, {percent} transparent',
  veryDark: 'very dark',
  dark: 'dark',
  light: 'light',
  veryLight: 'very light',
  grayish: 'grayish',
  pale: 'pale',
  vibrant: 'vibrant',
  colorWhite: 'white',
  colorBlack: 'black',
  colorGray: 'gray',
  colorPink: 'pink',
  colorRed: 'red',
  colorRedOrange: 'red orange',
  colorOrange: 'orange',
  colorBrown: 'brown',
  colorYellowOrange: 'yellow orange',
  colorYellow: 'yellow',
  colorYellowGreen: 'yellow green',
  colorGreen: 'green',
  colorBlueGreen: 'blue green',
  colorCyan: 'cyan',
  colorCyanBlue: 'cyan blue',
  colorBlue: 'blue',
  colorPurple: 'purple',
  colorMagenta: 'magenta',
}

type HueWord = keyof Pick<
  ColorNameLabels,
  | 'colorPink'
  | 'colorRed'
  | 'colorRedOrange'
  | 'colorOrange'
  | 'colorYellowOrange'
  | 'colorYellow'
  | 'colorYellowGreen'
  | 'colorGreen'
  | 'colorBlueGreen'
  | 'colorCyan'
  | 'colorCyanBlue'
  | 'colorBlue'
  | 'colorPurple'
  | 'colorMagenta'
>

// Oklch hue angles where each word starts; pink wraps around 0.
const HUE_WORDS: [number, HueWord][] = [
  [15, 'colorRed'],
  [38, 'colorRedOrange'],
  [50, 'colorOrange'],
  [75, 'colorYellowOrange'],
  [95, 'colorYellow'],
  [115, 'colorYellowGreen'],
  [135, 'colorGreen'],
  [165, 'colorBlueGreen'],
  [185, 'colorCyan'],
  [220, 'colorCyanBlue'],
  [245, 'colorBlue'],
  [280, 'colorPurple'],
  [315, 'colorMagenta'],
  [345, 'colorPink'],
]

function getHueWord(hue: number): HueWord {
  let word: HueWord = 'colorPink'
  for (const [start, name] of HUE_WORDS) {
    if (hue >= start) {
      word = name
    }
  }
  return word
}

const ACHROMATIC_CHROMA = 0.02

/** Lightness words of a gray, from its Oklch lightness. */
function getGrayLightnessWord(lightness: number): keyof ColorNameLabels | null {
  if (lightness < 0.3) {
    return 'veryDark'
  }
  if (lightness < 0.5) {
    return 'dark'
  }
  if (lightness < 0.75) {
    return null
  }
  return lightness < 0.9 ? 'light' : 'veryLight'
}

/**
 * The words of a color's name, in Oklch: white above lightness 0.999, black below 0.001, gray
 * (with a lightness word) below chroma 0.02; otherwise a hue word from the angle (brown for a dark
 * orange), a chroma word from the chroma relative to the largest in sRGB at that lightness and
 * hue (grayish or pale below 35%, vibrant from 85%), and a lightness word measured from the
 * lightness the hue is seen at: its cusp for a vibrant color, 0.6 for a gray one.
 */
function getColorNameWords(color: Color) {
  const [lightness, chroma, hue] = convertColor(color, 'oklch').coords
  if (lightness > 0.999) {
    return { lightness: null, chroma: null, hue: 'colorWhite' as const }
  }
  if (lightness < 0.001) {
    return { lightness: null, chroma: null, hue: 'colorBlack' as const }
  }
  if (chroma < ACHROMATIC_CHROMA) {
    return { lightness: getGrayLightnessWord(lightness), chroma: null, hue: 'colorGray' as const }
  }
  const maxChroma = getMaxChroma(lightness, hue, 'srgb')
  const relative = maxChroma > 0 ? Math.min(1, chroma / maxChroma) : 1
  const reference = 0.6 + (getCuspLightness(hue, 'srgb') - 0.6) * relative

  let lightnessWord: keyof ColorNameLabels | null = null
  if (lightness < reference) {
    const t = lightness / reference
    lightnessWord = t < 0.5 ? 'veryDark' : t < 0.8 ? 'dark' : null
  } else {
    const t = (lightness - reference) / (1 - reference)
    lightnessWord = t > 0.7 ? 'veryLight' : t > 0.35 ? 'light' : null
  }

  let chromaWord: keyof ColorNameLabels | null = null
  if (relative < 0.35) {
    chromaWord = lightness >= 0.7 ? 'pale' : 'grayish'
  } else if (relative >= 0.85) {
    chromaWord = 'vibrant'
  }

  let hueWord: keyof ColorNameLabels = getHueWord(hue)
  if (hue >= 38 && hue < 95 && lightness < 0.6) {
    hueWord = 'colorBrown'
  }
  return { lightness: lightnessWord, chroma: chromaWord, hue: hueWord }
}

function fillTemplate(template: string, values: Record<string, string>) {
  return template
    .replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim()
}

/**
 * The generated name of a color, from the words of `labels`: "dark vibrant blue", "light gray",
 * "white"; below alpha 1, `transparentColorName` adds the transparency ("red, 50% transparent"),
 * formatted with `locale`.
 */
export function getColorDescription(
  color: Color,
  labels?: Partial<ColorNameLabels>,
  locale?: Intl.LocalesArgument,
): string {
  const words = { ...DEFAULT_COLOR_NAME_LABELS }
  if (labels) {
    for (const key of Object.keys(words) as (keyof ColorNameLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        words[key] = value
      }
    }
  }
  const parts = getColorNameWords(color)
  const name = fillTemplate(words.colorName, {
    lightness: parts.lightness ? words[parts.lightness] : '',
    chroma: parts.chroma ? words[parts.chroma] : '',
    hue: words[parts.hue],
  })
  if (color.alpha >= 1) {
    return name
  }
  return fillTemplate(words.transparentColorName, {
    color: name,
    percent: formatNumber(1 - color.alpha, locale, { style: 'percent', maximumFractionDigits: 0 }),
  })
}

/**
 * The name of a color as the components state it: `getColorName`'s when given, else the
 * generated one (`getColorDescription`). Below alpha 1 a `getColorName` result gets the
 * transparency too ("Ocean, 75% transparent"), which a token name does not carry.
 */
export function getColorNameWithTransparency(
  color: Color,
  options: {
    labels?: Partial<ColorNameLabels> | undefined
    locale?: Intl.LocalesArgument | undefined
    getColorName?: ((color: Color) => string) | undefined
  } = {},
): string {
  if (!options.getColorName) {
    return getColorDescription(color, options.labels, options.locale)
  }
  const name = options.getColorName(color)
  if (color.alpha >= 1) {
    return name
  }
  return fillTemplate(
    options.labels?.transparentColorName ?? DEFAULT_COLOR_NAME_LABELS.transparentColorName,
    {
      color: name,
      percent: formatNumber(1 - color.alpha, options.locale, {
        style: 'percent',
        maximumFractionDigits: 0,
      }),
    },
  )
}

// ---------------------------------------------------------------------------------------------
// Gradients
// ---------------------------------------------------------------------------------------------

export interface ColorGradientOptions {
  gamut?: ColorGamut | undefined
  /** Mirrors a horizontal gradient: inline start is on the right. */
  rtl?: boolean | undefined
}

function stop(color: WorkingColor, gamut: ColorGamut) {
  return getColorCss(color, gamut)
}

function withChannel(color: WorkingColor, channel: ColorChannel, value: number) {
  return setColorChannelValue(color, channel, value)
}

function sampleCount(space: WorkingColorSpace, channel: ColorChannel) {
  if (channel === 'hue') {
    return space === 'oklch' ? 13 : 7
  }
  if (space === 'oklch' && (channel === 'lightness' || channel === 'chroma')) {
    return 11
  }
  if (space === 'hsl' && channel === 'lightness') {
    return 3
  }
  return 2
}

/** The color whose hue the hue-dependent gradients show: full saturation in `hsv` and `hsl`. */
function getPureHueColor(color: WorkingColor): WorkingColor {
  if (color.space === 'hsv') {
    return { space: 'hsv', coords: [color.coords[0], 100, 100], alpha: 1 }
  }
  if (color.space === 'hsl') {
    return { space: 'hsl', coords: [color.coords[0], 100, 50], alpha: 1 }
  }
  return { space: 'oklch', coords: [...color.coords], alpha: 1 }
}

/** The CSS color of the current hue at full saturation (`--hue-color`). */
export function getHueColor(color: WorkingColor, gamut: ColorGamut = 'srgb') {
  return stop(getPureHueColor(color), gamut)
}

/**
 * `--channel-gradient`: a `linear-gradient` of `channel` from its min to its max at the current
 * color (sampled where the channel is not linear in sRGB). The hue of `hsv` and `hsl` is shown at
 * full saturation, every 60°; alpha goes from the transparent color to the opaque one.
 */
export function getColorChannelGradient(
  color: WorkingColor,
  channel: ColorChannel,
  options: ColorGradientOptions & { orientation?: 'horizontal' | 'vertical' | undefined } = {},
) {
  const gamut = options.gamut ?? 'srgb'
  const range = CHANNEL_RANGES[channel]
  let base: WorkingColor = { space: color.space, coords: [...color.coords], alpha: 1 }
  if (channel === 'hue') {
    base = getPureHueColor(color)
  }
  const count = sampleCount(color.space, channel)
  const stops: string[] = []
  for (let i = 0; i < count; i += 1) {
    const value = range.min + ((range.max - range.min) * i) / (count - 1)
    stops.push(stop(withChannel(base, channel, value), gamut))
  }
  const direction =
    options.orientation === 'vertical' ? 'to top' : options.rtl ? 'to left' : 'to right'
  return `linear-gradient(${direction}, ${stops.join(', ')})`
}

/**
 * `--wheel-gradient`: a `conic-gradient` of hue starting at the top and going clockwise, at full
 * saturation in `hsv` and `hsl`, at the current lightness and chroma in `oklch`.
 */
export function getColorWheelGradient(color: WorkingColor, gamut: ColorGamut = 'srgb') {
  const base = getPureHueColor(color)
  const count = sampleCount(color.space, 'hue')
  const stops: string[] = []
  for (let i = 0; i < count; i += 1) {
    const hue = (360 * i) / (count - 1)
    stops.push(`${stop(withChannel(base, 'hue', hue), gamut)} ${round(hue, 2)}deg`)
  }
  return `conic-gradient(from 0deg, ${stops.join(', ')})`
}

const AREA_ROWS = 16
const AREA_COLUMNS = 9

/**
 * `--area-background`: the colors of the Area at the current value of the third channel, with
 * `xChannel` growing toward inline end and `yChannel` toward the top. Saturation by brightness in
 * `hsv` and saturation by lightness in `hsl` are exact layers (the hue color, white and black);
 * any other pair is a stack of horizontal strips, each a sampled `linear-gradient`.
 */
export function getColorAreaBackground(
  color: WorkingColor,
  xChannel: ColorChannel,
  yChannel: ColorChannel,
  options: ColorGradientOptions = {},
) {
  const gamut = options.gamut ?? 'srgb'
  const across = options.rtl ? 'to left' : 'to right'
  const hueColor = getHueColor(color, gamut)
  if (color.space === 'hsv' && xChannel === 'saturation' && yChannel === 'brightness') {
    return `linear-gradient(to top, #000, rgb(0 0 0 / 0)), linear-gradient(${across}, #fff, ${hueColor})`
  }
  if (color.space === 'hsl' && xChannel === 'saturation' && yChannel === 'lightness') {
    return (
      'linear-gradient(to top, #000 0%, rgb(0 0 0 / 0) 50%, rgb(255 255 255 / 0) 50%, #fff 100%), ' +
      `linear-gradient(${across}, #808080, ${hueColor})`
    )
  }
  const xRange = CHANNEL_RANGES[xChannel]
  const yRange = CHANNEL_RANGES[yChannel]
  const base: WorkingColor = { space: color.space, coords: [...color.coords], alpha: 1 }
  const height = 1 / AREA_ROWS + 0.002
  const layers: string[] = []
  for (let row = 0; row < AREA_ROWS; row += 1) {
    const y = yRange.max - ((yRange.max - yRange.min) * (row + 0.5)) / AREA_ROWS
    const stops: string[] = []
    for (let column = 0; column < AREA_COLUMNS; column += 1) {
      const x = xRange.min + ((xRange.max - xRange.min) * column) / (AREA_COLUMNS - 1)
      stops.push(stop(withChannel(withChannel(base, yChannel, y), xChannel, x), gamut))
    }
    const position = round(((row / AREA_ROWS) * 100) / (1 - height), 4)
    layers.push(
      `linear-gradient(${across}, ${stops.join(', ')}) 0 ${position}% / 100% ${round(height * 100, 4)}% no-repeat`,
    )
  }
  return layers.join(', ')
}
