import {
  encodeQrCode,
  getQrCodeCapacity,
  getQrCodeQuietZone,
  getQrCodeRuns,
  getQrCodeSVG,
} from '@hamur/ui-core'
import type {
  QrCodeErrorCorrection,
  QrCodeExportOptions,
  QrCodeLabels,
  QrCodeMatrix,
  QrCodeState,
} from '@hamur/ui-core'
import { isClipboardTriggerNamed } from '@hamur/ui-core/clipboard'
import { definePrimitive, defineOptions, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import {
  getQrCodeByteLength,
  getQrCodeDownloadTriggerLabelling,
  getQrCodeFrameLabel,
  getQrCodeFrameProps,
  getQrCodeLabels,
  getQrCodeLayout,
  getQrCodeMinVersion,
  getQrCodeRootStyle,
  getQrCodeState,
} from '@hamur/ui-core/qr-code'
import { error } from '@hamur/ui-utils/error'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { warn } from '@hamur/ui-utils/warn'
import { observeTriggerText } from './clipboard'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export interface QrCodeRasterOptions extends QrCodeExportOptions {
  /** CSS pixels per module, an integer of at least 1. Default `10`. */
  scale?: number | undefined
  /** The window whose document draws the canvas; the global one by default. */
  win?: Window | undefined
}

export type QrCodeDownloadType = 'image/png' | 'image/svg+xml'

export interface QrCodeColors {
  color: string
  background: string
}

export interface QrCodeDownloadOptions extends QrCodeColors {
  fileName: string
  type: QrCodeDownloadType
  scale: number
  quietZone: number
}

const DEFAULT_COLOR = '#000000'
const DEFAULT_BACKGROUND = '#ffffff'

function getScale(scale: number | undefined) {
  if (scale === undefined) {
    return 10
  }
  return Number.isFinite(scale) && scale >= 1 ? Math.floor(scale) : 1
}

function getDocument(win: Window | undefined) {
  if (win) {
    return win.document
  }
  return typeof document === 'undefined' ? null : document
}

/** The matrix drawn into a canvas of `doc` at `scale`: the light colour over it, then each run. */
function drawQrCode(
  doc: Document,
  matrix: QrCodeMatrix,
  options: { quietZone: number; scale: number; color: string; background: string },
) {
  const { quietZone, scale } = options
  const side = (matrix.size + 2 * quietZone) * scale
  const canvas = doc.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const context = canvas.getContext('2d')
  if (!context) {
    return null
  }
  context.fillStyle = options.background
  context.fillRect(0, 0, side, side)
  context.fillStyle = options.color
  for (const run of getQrCodeRuns(matrix)) {
    context.fillRect(
      (run.x + quietZone) * scale,
      (run.y + quietZone) * scale,
      run.width * scale,
      scale,
    )
  }
  return canvas
}

function drawQrCodeValue(value: string, options: QrCodeRasterOptions) {
  const matrix = encodeQrCode(value, options)
  const doc = getDocument(options.win)
  if (!matrix || !doc) {
    return null
  }
  return drawQrCode(doc, matrix, {
    quietZone: getQrCodeQuietZone(options.quietZone ?? 4),
    scale: getScale(options.scale),
    color: options.color ?? DEFAULT_COLOR,
    background: options.background ?? DEFAULT_BACKGROUND,
  })
}

/** A PNG `data:` URL of `value`; `null` past capacity or without a canvas. */
export function qrCodeToDataURL(value: string, options: QrCodeRasterOptions = {}): string | null {
  const canvas = drawQrCodeValue(value, options)
  return canvas ? canvas.toDataURL('image/png') : null
}

/** A PNG `Blob` of `value`; `null` past capacity or without a canvas. */
export function qrCodeToBlob(
  value: string,
  options: QrCodeRasterOptions = {},
): Promise<Blob | null> {
  const canvas = drawQrCodeValue(value, options)
  if (!canvas) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png')
  })
}

function isTransparent(color: string) {
  const value = color.trim().toLowerCase()
  if (value === '' || value === 'transparent') {
    return true
  }
  const alpha = /^rgba\(.*,\s*([\d.]+)\s*\)$/.exec(value)
  return alpha !== null && Number(alpha[1]) === 0
}

/**
 * The file's colours: the Pattern's computed `fill` (its `color` for `currentColor`), and the
 * Frame's computed `background-color`, else the Root's, else `#ffffff`.
 */
export function getQrCodeExportColors(
  pattern: Element | null,
  frame: Element | null,
  root: Element | null,
): QrCodeColors {
  let color = DEFAULT_COLOR
  if (pattern) {
    const style = ownerWindow(pattern).getComputedStyle(pattern)
    const fill = style.fill.trim()
    if (fill !== '' && fill !== 'none' && fill.toLowerCase() !== 'currentcolor') {
      color = fill
    } else if (style.color.trim() !== '') {
      color = style.color
    }
  }
  let background = DEFAULT_BACKGROUND
  for (const element of [frame, root]) {
    if (element) {
      const value = ownerWindow(element).getComputedStyle(element).backgroundColor
      if (!isTransparent(value)) {
        background = value
        break
      }
    }
  }
  return { color, background }
}

function getFileName(fileName: string, type: QrCodeDownloadType) {
  const extension = type === 'image/svg+xml' ? '.svg' : '.png'
  return fileName.toLowerCase().endsWith(extension) ? fileName : `${fileName}${extension}`
}

/**
 * Downloads the matrix as a file, synchronously: the PNG or SVG is built, and a temporary
 * `<a download>` in the trigger's document is clicked and removed.
 */
export function downloadQrCode(
  trigger: Element,
  matrix: QrCodeMatrix,
  options: QrCodeDownloadOptions,
) {
  const doc = ownerDocument(trigger)
  const colors = { color: options.color, background: options.background }
  let href: string
  if (options.type === 'image/svg+xml') {
    const svg = getQrCodeSVG(matrix, { quietZone: options.quietZone, ...colors })
    href = `data:image/svg+xml,${encodeURIComponent(svg)}`
  } else {
    const canvas = drawQrCode(doc, matrix, {
      quietZone: options.quietZone,
      scale: getScale(options.scale),
      ...colors,
    })
    if (!canvas) {
      return
    }
    href = canvas.toDataURL('image/png')
  }
  const anchor = doc.createElement('a')
  anchor.href = href
  anchor.download = getFileName(options.fileName, options.type)
  anchor.style.display = 'none'
  doc.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

/** Logs once per message (development only) that the value does not fit a version 40 symbol. */
export function warnQrCodeOverflow(byteLength: number, errorCorrection: QrCodeErrorCorrection) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  error(
    `QR Code cannot encode a value of ${byteLength} bytes at error correction level ` +
      `${errorCorrection}. A version 40 symbol holds at most ${getQrCodeCapacity(errorCorrection)} ` +
      'bytes at that level, so nothing is drawn and the code cannot be scanned. Shorten the ' +
      'value or lower `errorCorrection`.',
  )
}

/** Warns once (development only) that an Overlay covers a symbol below level Q. */
export function warnQrCodeOverlayLevel(errorCorrection: QrCodeErrorCorrection) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (errorCorrection !== 'L' && errorCorrection !== 'M') {
    return
  }
  warn(
    `A QR Code overlay covers modules of a symbol encoded at error correction level ` +
      `${errorCorrection}. Covered modules must be recovered by error correction, and below ` +
      "level Q a centred logo often makes the code unreadable. Set `errorCorrection` to `'Q'` " +
      "or `'H'`, or remove the Overlay.",
  )
}

const qrCodeOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({ required: true, doc: 'The text encoded in the symbol.' }),
  errorCorrection: /* @__PURE__ */ opt.enum(['L', 'M', 'Q', 'H'], {
    default: 'M',
    doc: 'The error correction level requested: `L`, `M`, `Q` or `H`.',
  }),
  boostErrorCorrection: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the level is raised to the highest one that fits the same version.',
  }),
  quietZone: /* @__PURE__ */ opt.number({
    default: 4,
    doc: 'The modules of light margin on each side, drawn inside the Frame.',
  }),
  minVersion: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The smallest version used, 1 to 40.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<QrCodeLabels>>({
    doc: "The texts, in English by default: the Frame's name and the DownloadTrigger's.",
  }),
})

type QrCodeOptions = ResolvedOptions<typeof qrCodeOptions>

interface QrCodeSymbol {
  readonly matrix: QrCodeMatrix | null
  readonly quietZone: number
  readonly viewBox: string
  readonly d: string
  readonly style: string
  readonly state: QrCodeState
}

const matrices = new Map<string, QrCodeMatrix | null>()
const symbols = new Map<string, QrCodeSymbol>()

function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  if (cache.has(key)) return cache.get(key)!
  const value = make()
  if (cache.size >= 16) cache.delete(cache.keys().next().value!)
  cache.set(key, value)
  return value
}

/**
 * The encoded symbol of the options, kept for the last few values (every part reads it); a new
 * `quietZone` lays the same matrix out again.
 */
function symbolOf(options: QrCodeOptions): QrCodeSymbol {
  const { value, errorCorrection, boostErrorCorrection, minVersion } = options
  const key = `${errorCorrection}|${boostErrorCorrection}|${minVersion}|${value}`
  return cached(symbols, `${options.quietZone}|${key}`, () => {
    const matrix = cached(matrices, key, () =>
      encodeQrCode(value, { errorCorrection, boostErrorCorrection, minVersion }),
    )
    const quietZone = getQrCodeQuietZone(options.quietZone)
    const layout = getQrCodeLayout(matrix, quietZone, getQrCodeMinVersion(minVersion))
    return {
      matrix,
      quietZone,
      viewBox: layout.viewBox,
      d: layout.d,
      style: styleToString(getQrCodeRootStyle(layout.moduleCount, quietZone)),
      state: getQrCodeState(matrix, errorCorrection, layout.moduleCount),
    }
  })
}

const overflows = (options: QrCodeOptions) => symbolOf(options).matrix === null

const overflowAttr = {
  'data-overflow': (_: unknown, options: QrCodeOptions) => (overflows(options) ? '' : undefined),
}

const partState = (_: unknown, options: QrCodeOptions) => symbolOf(options).state

interface LabelledProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
}

/** The DownloadTrigger's props as the renderer passes them, without the defaults. */
interface DownloadProps {
  fileName?: string | undefined
  type?: QrCodeDownloadType | undefined
  scale?: number | undefined
}

const frameProps = (options: QrCodeOptions, props: LabelledProps) =>
  getQrCodeFrameProps({
    overflow: overflows(options),
    ariaLabel: props['aria-label'],
    ariaLabelledBy: props['aria-labelledby'],
    label: getQrCodeFrameLabel(getQrCodeLabels(options.labels), options.value),
  })

const triggerLabelling = (
  state: { triggerText: string | null },
  options: QrCodeOptions,
  props: LabelledProps,
) =>
  getQrCodeDownloadTriggerLabelling({
    named: isClipboardTriggerNamed({
      label: props['aria-label'],
      labelledBy: props['aria-labelledby'],
      text: state.triggerText ?? props.text ?? '',
    }),
    ariaLabel: props['aria-label'],
    ariaLabelledBy: props['aria-labelledby'],
    labels: getQrCodeLabels(options.labels),
  })

const labelling = {
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
}

type QrCodePart = 'root' | 'frame' | 'pattern'

// One per instance: a renderer that keeps a destroyed instance (StrictMode) builds the api again.
const boundElements = new WeakMap<object, Partial<Record<QrCodePart, Element>>>()

export interface QrCodeApi {
  /** A part the download reads its colours from (its `bind`); returns the detach. */
  attach(part: QrCodePart, element: Element): () => void
  /** The DownloadTrigger's element (its `bind`): its text is observed; returns the stop. */
  attachTrigger(element: Element): () => void
  /** A DownloadTrigger press: downloads the symbol in the colours it is shown in. */
  download(trigger: Element, props: DownloadProps): void
  /**
   * Logs in development, again on each change, that the value does not fit, or (with `overlay`)
   * that an Overlay covers a symbol below level Q; returns the stop.
   */
  warn(overlay: boolean): () => void
}

/**
 * QR Code as a primitive (01 · The primitive, decision 57): the root encodes `value` into its
 * symbol (`encodeQrCode`, kept per options) and every part's state and `data-overflow` follow it.
 * The Frame is the `img` named by `labels.frame` (hidden while the value does not fit), the Pattern
 * its dark modules, the Overlay is hidden from assistive technology, and the DownloadTrigger
 * (`pressable`, disabled while the value does not fit) downloads the symbol in the colours the
 * bound Pattern, Frame and Root are shown in. The Root and the Overlay log the development
 * warnings once bound.
 */
export const qrCodePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'qr-code',
  options: qrCodeOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'downloadTrigger',
      disabled: (_: unknown, options: QrCodeOptions) => overflows(options),
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        Boolean(props.focusableWhenDisabled),
    }),
  ],
  state: () => ({ triggerText: null as string | null }),
  api: (context): QrCodeApi => {
    const { instance } = context
    let elements = boundElements.get(instance)
    if (!elements) boundElements.set(instance, (elements = {}))
    const bound = elements
    return {
      attach(part, element) {
        bound[part] = element
        return () => {
          if (bound[part] === element) delete bound[part]
        }
      },
      attachTrigger(element) {
        const stop = observeTriggerText(element, (text) => context.set('triggerText', text))
        return () => {
          stop()
          context.set('triggerText', null)
        }
      },
      download(trigger, props) {
        const options = context.options as QrCodeOptions
        const { matrix, quietZone } = symbolOf(options)
        if (!matrix) return
        downloadQrCode(trigger, matrix, {
          fileName: props.fileName ?? 'qr-code',
          type: props.type ?? 'image/png',
          scale: props.scale ?? 10,
          quietZone,
          ...getQrCodeExportColors(bound.pattern ?? null, bound.frame ?? null, bound.root ?? null),
        })
      },
      warn(overlay) {
        if (process.env.NODE_ENV === 'production') return () => {}
        return instance.watch((tracker) => {
          const options = instance.view(tracker).options as QrCodeOptions
          const { matrix } = symbolOf(options)
          if (overlay) {
            if (matrix) warnQrCodeOverlayLevel(matrix.errorCorrection)
          } else if (!matrix) {
            warnQrCodeOverflow(getQrCodeByteLength(options.value), options.errorCorrection)
          }
        })
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: { style: (_, options) => symbolOf(options).style, ...overflowAttr },
      bind: (el, part) => {
        const detach = part.api.attach('root', el)
        const stop = part.api.warn(false)
        return () => {
          stop()
          detach()
        }
      },
      state: partState,
    }),
    frame: slot({
      props: labelling,
      attrs: {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: (_, options) => symbolOf(options).viewBox,
        role: (_, options, props) => frameProps(options, props).role,
        'aria-label': (_, options, props) => frameProps(options, props)['aria-label'],
        'aria-labelledby': (_, options, props) => frameProps(options, props)['aria-labelledby'],
        'aria-hidden': (_, options) => (overflows(options) ? 'true' : undefined),
        ...overflowAttr,
      },
      bind: (el, part) => part.api.attach('frame', el),
      state: partState,
    }),
    pattern: slot({
      attrs: {
        d: (_, options) => symbolOf(options).d,
        fill: 'currentColor',
        'shape-rendering': 'crispEdges',
        ...overflowAttr,
      },
      bind: (el, part) => part.api.attach('pattern', el),
      state: partState,
    }),
    overlay: slot({
      attrs: { 'aria-hidden': 'true', ...overflowAttr },
      bind: (_, part) => part.api.warn(true),
      state: partState,
    }),
    downloadTrigger: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        fileName: /* @__PURE__ */ opt.string({
          default: 'qr-code',
          doc: 'The name of the downloaded file; the extension of `type` is added when missing.',
        }),
        type: /* @__PURE__ */ opt.enum(['image/png', 'image/svg+xml'], {
          default: 'image/png',
          doc: 'The file format.',
        }),
        scale: /* @__PURE__ */ opt.number({
          default: 10,
          doc: 'The CSS pixels per module of a PNG, an integer of at least 1.',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the button stays focusable when disabled.',
        }),
        ...labelling,
        /** The text of the children, which names the DownloadTrigger until it is bound. */
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          triggerLabelling(state, options, props)['aria-label'],
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'data-disabled': (_, options) => (overflows(options) ? '' : undefined),
        ...overflowAttr,
      },
      press: ({ el, api, props }) => api.download(el, props),
      bind: (el, part) => part.api.attachTrigger(el),
      state: (state, options) => ({ ...partState(state, options), disabled: overflows(options) }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const qrCodeTags = {
  root: 'div',
  frame: 'svg',
  pattern: 'path',
  overlay: 'div',
  downloadTrigger: 'button',
} as const

const OVERFLOW = { 'data-overflow': 'Present while the value does not fit a version 40 symbol.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const qrCodeDocs = {
  component: 'QrCode',
  source: 'packages/ui-dom/src/qr-code.ts',
  parts: {
    DownloadTrigger: {
      slot: 'downloadTrigger',
      export: 'QrCodeDownloadTrigger',
      description:
        'A button that downloads the symbol as a PNG or SVG file, in the colours the code is shown in.\nDisabled while the value does not fit.\nRenders a `<button>` element.',
      props: { type: { type: 'QrCodeDownloadType' } },
      attributes: {
        ...OVERFLOW,
        'data-disabled': 'Present when the button is disabled, while the value does not fit.',
      },
      accepted: ['aria-label', 'aria-labelledby'],
    },
    Frame: {
      slot: 'frame',
      export: 'QrCodeFrame',
      description:
        'The image of the code, named "QR code: " and the value unless given a name. Holds the Pattern;\nCSS sizes it, and its `background-color` is the light colour.\nRenders an `<svg>` element.',
      attributes: OVERFLOW,
      accepted: ['aria-label', 'aria-labelledby'],
    },
    Overlay: {
      slot: 'overlay',
      export: 'QrCodeOverlay',
      description:
        'A logo or other content over the code, hidden from assistive technology. The modules under it\nstay drawn, so use level `Q` or `H` with it.\nRenders a `<div>` element.',
      attributes: OVERFLOW,
    },
    Pattern: {
      slot: 'pattern',
      export: 'QrCodePattern',
      description:
        'The dark modules, filled with `currentColor`. Place it inside the Frame.\nRenders a `<path>` element.',
      attributes: OVERFLOW,
    },
    Root: {
      slot: 'root',
      export: 'QrCodeRoot',
      description:
        'Groups all parts of the QR code and encodes the value into its symbol.\nRenders a `<div>` element.',
      options: true,
      props: {
        errorCorrection: { type: 'QrCodeErrorCorrection' },
        labels: { type: 'Partial<QrCodeLabels>' },
      },
      attributes: OVERFLOW,
    },
  },
  others: [
    {
      name: 'encodeQrCode',
      description:
        'The symbol of `value`: one segment (numeric, alphanumeric, else UTF-8 bytes), the smallest\nversion from `minVersion` that fits, the level raised while the version stays the same unless\n`boostErrorCorrection` is `false`. `null` when the value does not fit a version 40 symbol.',
    },
    {
      name: 'qrCodeToBlob',
      description: 'A PNG `Blob` of `value`; `null` past capacity or without a canvas.',
    },
    {
      name: 'qrCodeToDataURL',
      description: 'A PNG `data:` URL of `value`; `null` past capacity or without a canvas.',
    },
    {
      name: 'qrCodeToSVG',
      description:
        'The SVG file of `value`, black on white with a quiet zone of 4 by default; `null` past capacity.',
    },
  ],
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const qrCodeSamples = {
  value: ['https://example.com', /* @__PURE__ */ 'x'.repeat(3000)],
  quietZone: [undefined, 0],
  labels: [undefined, { frame: 'Code: {value}' }],
}

export const qrCodeTree: PartTree = {
  component: 'QrCode',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Frame', children: [{ part: 'Pattern' }] },
      { part: 'Overlay', when: 'overlay' },
      { part: 'DownloadTrigger', when: 'download', children: ['Download'] },
    ],
  },
}
