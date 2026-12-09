import { tryEncodeQRSymbol } from 'etiket/qr'
import type { QRSymbolOptions } from 'etiket/qr'
import type { StateAttributesMapping } from './props'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of QR Code (decision 58, `docs/design/log/qr-code.md`): the encoder behind
 * `encodeQrCode`, the layout and path of the symbol, the Frame's name, the Root's CSS variables
 * and the SVG export. The PNG export, the download and the warnings are dom's.
 */

export type QrCodeErrorCorrection = 'L' | 'M' | 'Q' | 'H'

export interface QrCodeEncodeOptions {
  errorCorrection?: QrCodeErrorCorrection | undefined
  boostErrorCorrection?: boolean | undefined
  minVersion?: number | undefined
  /** 0 to 7; omitted chooses the mask with the lowest penalty. */
  mask?: number | undefined
}

export interface QrCodeMatrix {
  version: number
  /** The level used, after the boost. */
  errorCorrection: QrCodeErrorCorrection
  mask: number
  /** Modules per side, without the quiet zone: 4 × version + 17. */
  size: number
  /** `size * size` modules, row-major, `true` dark. */
  modules: boolean[]
}

export interface QrCodeExportOptions extends QrCodeEncodeOptions {
  quietZone?: number | undefined
  /** Default `'#000000'`. */
  color?: string | undefined
  /** Default `'#ffffff'`. */
  background?: string | undefined
}

export interface QrCodeLabels {
  /** The Frame's `aria-label`; `{value}` is replaced by the value. */
  frame: string
  /** The DownloadTrigger's `aria-label` when its content has no text. */
  download: string
}

export interface QrCodeState {
  version: number | null
  errorCorrection: QrCodeErrorCorrection
  moduleCount: number
  overflow: boolean
}

export interface QrCodeRun {
  x: number
  y: number
  width: number
}

export interface QrCodeLayout {
  /** Modules per side, the quiet zone included. */
  moduleCount: number
  viewBox: string
  d: string
}

export const DEFAULT_QR_CODE_LABELS: QrCodeLabels = {
  frame: 'QR code: {value}',
  download: 'Download QR code',
}

const CAPACITY: Record<QrCodeErrorCorrection, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
}

const NUMERIC = /^[0-9]+$/
const ALPHANUMERIC = /^[0-9A-Z $%*+\-./:]+$/

function getMode(value: string): 'numeric' | 'alphanumeric' | 'byte' {
  if (NUMERIC.test(value)) {
    return 'numeric'
  }
  return ALPHANUMERIC.test(value) ? 'alphanumeric' : 'byte'
}

/** Modules of quiet zone: `Math.floor` of the value; negative, `NaN` or infinite → `0`. */
export function getQrCodeQuietZone(value: number | undefined) {
  return value !== undefined && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** `minVersion` rounded and clamped to 1 to 40; `NaN` → `1`. */
export function getQrCodeMinVersion(value: number | undefined) {
  if (value === undefined || Number.isNaN(value)) {
    return 1
  }
  return Math.min(40, Math.max(1, Math.round(value)))
}

/** The UTF-8 bytes of `value`, a lone surrogate counted as U+FFFD. */
export function getQrCodeByteLength(value: string) {
  return new TextEncoder().encode(value).length
}

/** The bytes a version 40 symbol holds in byte mode at `errorCorrection`. */
export function getQrCodeCapacity(errorCorrection: QrCodeErrorCorrection) {
  return CAPACITY[errorCorrection]
}

/**
 * The symbol of `value`: one segment (numeric, alphanumeric, else UTF-8 bytes), the smallest
 * version from `minVersion` that fits, the level raised while the version stays the same unless
 * `boostErrorCorrection` is `false`. `null` when the value does not fit a version 40 symbol.
 */
export function encodeQrCode(
  value: string,
  options: QrCodeEncodeOptions = {},
): QrCodeMatrix | null {
  const symbolOptions: QRSymbolOptions = {
    ecLevel: options.errorCorrection ?? 'M',
    boostEcc: options.boostErrorCorrection ?? true,
    minVersion: getQrCodeMinVersion(options.minVersion),
    mode: getMode(value),
  }
  if (options.mask !== undefined) {
    symbolOptions.mask = options.mask as QRSymbolOptions['mask']
  }
  const symbol = tryEncodeQRSymbol(value, symbolOptions)
  if (!symbol) {
    return null
  }
  return {
    version: symbol.version,
    errorCorrection: symbol.ecLevel,
    mask: symbol.mask,
    size: symbol.size,
    modules: symbol.modules.flat(),
  }
}

/** The horizontal runs of dark modules, row-major, without the quiet zone. */
export function getQrCodeRuns(matrix: QrCodeMatrix): QrCodeRun[] {
  const { size, modules } = matrix
  const runs: QrCodeRun[] = []
  for (let y = 0; y < size; y += 1) {
    let x = 0
    while (x < size) {
      if (modules[y * size + x]) {
        const start = x
        while (x < size && modules[y * size + x]) {
          x += 1
        }
        runs.push({ x: start, y, width: x - start })
      } else {
        x += 1
      }
    }
  }
  return runs
}

/** The Pattern's `d`: one `M{x} {y}h{w}v1H{x}z` per run, offset by the quiet zone. */
export function getQrCodePatternPath(matrix: QrCodeMatrix, quietZone: number) {
  let d = ''
  for (const run of getQrCodeRuns(matrix)) {
    const x = run.x + quietZone
    d += `M${x} ${run.y + quietZone}h${run.width}v1H${x}z`
  }
  return d
}

/**
 * The Frame's `viewBox` and the Pattern's `d`; without a matrix (overflow) the size of a
 * `minVersion` symbol and no path.
 */
export function getQrCodeLayout(
  matrix: QrCodeMatrix | null,
  quietZone: number,
  minVersion: number,
): QrCodeLayout {
  const size = matrix ? matrix.size : 4 * minVersion + 17
  const moduleCount = size + 2 * quietZone
  return {
    moduleCount,
    viewBox: `0 0 ${moduleCount} ${moduleCount}`,
    d: matrix ? getQrCodePatternPath(matrix, quietZone) : '',
  }
}

/** `labels` over the English defaults; an `undefined` override is ignored. */
export function getQrCodeLabels(labels: Partial<QrCodeLabels> | undefined): QrCodeLabels {
  return mergeTagListLabels(DEFAULT_QR_CODE_LABELS, labels)
}

/** `labels.frame` with every `{value}` replaced by the value as it is. */
export function getQrCodeFrameLabel(labels: QrCodeLabels, value: string) {
  return labels.frame.split('{value}').join(value)
}

/**
 * The Frame's role and name: `img` named by `aria-labelledby`, else the `aria-label` prop, else
 * `label`; while overflowing no role or name and `aria-hidden`.
 */
export function getQrCodeFrameProps(options: {
  overflow: boolean
  ariaLabel: string | undefined
  ariaLabelledBy: string | undefined
  label: string
}) {
  if (options.overflow) {
    return {
      role: undefined,
      'aria-label': undefined,
      'aria-labelledby': undefined,
      'aria-hidden': true as const,
    }
  }
  return {
    role: 'img',
    'aria-label':
      options.ariaLabelledBy !== undefined ? undefined : (options.ariaLabel ?? options.label),
    'aria-labelledby': options.ariaLabelledBy,
    'aria-hidden': undefined,
  }
}

/**
 * The DownloadTrigger's `aria-label` and `aria-labelledby`, the same while overflowing: an
 * `aria-labelledby` prop wins and drops the label; else the `aria-label` prop; else
 * `labels.download` unless `named` by its text.
 */
export function getQrCodeDownloadTriggerLabelling(options: {
  named: boolean
  ariaLabel: string | undefined
  ariaLabelledBy: string | undefined
  labels: QrCodeLabels
}) {
  const { named, ariaLabel, ariaLabelledBy, labels } = options
  if (ariaLabelledBy !== undefined) {
    return { 'aria-label': undefined, 'aria-labelledby': ariaLabelledBy }
  }
  return {
    'aria-label': ariaLabel ?? (named ? undefined : labels.download),
    'aria-labelledby': undefined,
  }
}

/** The Root's CSS variables, unitless. */
export function getQrCodeRootStyle(moduleCount: number, quietZone: number) {
  return {
    '--qr-code-module-count': moduleCount,
    '--qr-code-quiet-zone': quietZone,
  } as Record<string, number>
}

/** The state of every part. */
export function getQrCodeState(
  matrix: QrCodeMatrix | null,
  errorCorrection: QrCodeErrorCorrection,
  moduleCount: number,
): QrCodeState {
  return {
    version: matrix ? matrix.version : null,
    errorCorrection: matrix ? matrix.errorCorrection : errorCorrection,
    moduleCount,
    overflow: matrix === null,
  }
}

/** `overflow` as `data-overflow`; the version, the level and the module count write nothing. */
export const qrCodeStateAttributesMapping: StateAttributesMapping<QrCodeState> = {
  version: () => null,
  errorCorrection: () => null,
  moduleCount: () => null,
  overflow: (overflow) => (overflow ? { 'data-overflow': '' } : null),
}

function escapeAttribute(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/** The SVG file of a matrix: a background `rect` of the whole symbol, then the dark runs. */
export function getQrCodeSVG(
  matrix: QrCodeMatrix,
  options: { quietZone: number; color: string; background: string },
) {
  const { moduleCount, viewBox, d } = getQrCodeLayout(matrix, options.quietZone, matrix.version)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">` +
    `<rect width="${moduleCount}" height="${moduleCount}" fill="${escapeAttribute(options.background)}"/>` +
    `<path d="${d}" fill="${escapeAttribute(options.color)}" shape-rendering="crispEdges"/>` +
    '</svg>'
  )
}

/** The SVG file of `value`, black on white with a quiet zone of 4 by default; `null` past capacity. */
export function qrCodeToSVG(value: string, options: QrCodeExportOptions = {}): string | null {
  const matrix = encodeQrCode(value, options)
  if (!matrix) {
    return null
  }
  return getQrCodeSVG(matrix, {
    quietZone: getQrCodeQuietZone(options.quietZone ?? 4),
    color: options.color ?? '#000000',
    background: options.background ?? '#ffffff',
  })
}
