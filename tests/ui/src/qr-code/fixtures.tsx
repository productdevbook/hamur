import * as React from 'react'
import { onTestFinished, vi } from 'vitest'
import { QrCode } from '@base-ui/react/qr-code'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the QR Code suite. Upstream has no QR code component: decision 58
 * (`docs/design/log/qr-code.md`) is the spec, and `golden.ts` holds the expected symbols.
 *
 * Elements are found by `data-testid`: `root`, `frame`, `pattern`, `overlay`, `trigger`, each with
 * an optional suffix (`Two`).
 */

export type QrCodeErrorCorrection = 'L' | 'M' | 'Q' | 'H'

export const URL_VALUE = 'https://example.com/r/42'
/** 1,274 bytes: one more than a version 40 symbol holds at H. */
export const OVERFLOW_VALUE = 'x'.repeat(1274)
export const DEFAULT_FRAME_LABEL = `QR code: ${URL_VALUE}`
export const DOWNLOAD_LABEL = 'Download QR code'

export interface CodeProps {
  rootProps?: Record<string, any>
  frameProps?: Record<string, any>
  patternProps?: Record<string, any>
  overlayProps?: Record<string, any>
  triggerProps?: Record<string, any>
  /** Renders an Overlay holding a logo `img` after the Frame. */
  overlay?: boolean
  /** Renders a DownloadTrigger: `true` holds only an `aria-hidden` arrow, a string is its text. */
  trigger?: boolean | string
  /** Suffixes every `data-testid`, for `Two`. */
  suffix?: string
}

/** A Root with a Frame holding a Pattern, then the optional Overlay and DownloadTrigger. */
export function Code(props: CodeProps) {
  const suffix = props.suffix ?? ''
  return (
    <QrCode.Root data-testid={`root${suffix}`} value={URL_VALUE} {...props.rootProps}>
      <QrCode.Frame data-testid={`frame${suffix}`} {...props.frameProps}>
        <QrCode.Pattern data-testid={`pattern${suffix}`} {...props.patternProps} />
      </QrCode.Frame>
      {props.overlay ? (
        <QrCode.Overlay data-testid={`overlay${suffix}`} {...props.overlayProps}>
          <img
            data-testid={`logo${suffix}`}
            alt=""
            src="data:image/gif;base64,R0lGODlhAQABAAAAACw="
          />
        </QrCode.Overlay>
      ) : null}
      {props.trigger ? (
        <QrCode.DownloadTrigger data-testid={`trigger${suffix}`} {...props.triggerProps}>
          {typeof props.trigger === 'string' ? (
            props.trigger
          ) : (
            <span data-testid={`icon${suffix}`} aria-hidden="true">
              ↓
            </span>
          )}
        </QrCode.DownloadTrigger>
      ) : null}
    </QrCode.Root>
  )
}

/** `value="https://example.com/r/42"`: a Frame with a Pattern. */
export function Basic(props: CodeProps) {
  return <Code {...props} />
}

/** An Overlay holding an `img`. */
export function WithOverlay(props: CodeProps) {
  return <Code overlay {...props} />
}

/** A DownloadTrigger holding an `aria-hidden` icon and no text. */
export function Download(props: CodeProps) {
  return <Code trigger {...props} />
}

/** A DownloadTrigger with the text "Save". */
export function DownloadText(props: CodeProps) {
  return <Code trigger="Save" {...props} />
}

/** `errorCorrection` and `boostErrorCorrection` from props. */
export function Levels(
  props: CodeProps & { errorCorrection?: QrCodeErrorCorrection; boostErrorCorrection?: boolean },
) {
  const { errorCorrection, boostErrorCorrection, ...rest } = props
  return <Code {...rest} rootProps={{ errorCorrection, boostErrorCorrection, ...rest.rootProps }} />
}

export function QuietZone(props: CodeProps & { quietZone: number }) {
  const { quietZone, ...rest } = props
  return <Code {...rest} rootProps={{ quietZone, ...rest.rootProps }} />
}

export function MinVersion(props: CodeProps & { minVersion: number }) {
  const { minVersion, ...rest } = props
  return <Code {...rest} rootProps={{ minVersion, ...rest.rootProps }} />
}

/** 1,274 bytes at H, with an Overlay and an icon-only DownloadTrigger. */
export function Overflow(props: CodeProps) {
  return (
    <Code
      overlay
      trigger
      {...props}
      rootProps={{ value: OVERFLOW_VALUE, errorCorrection: 'H', ...props.rootProps }}
    />
  )
}

export function Empty(props: CodeProps) {
  return <Code {...props} rootProps={{ value: '', ...props.rootProps }} />
}

/** A `value` from the parent's state, which the "Change" button sets to `next`. */
export function Controlled(props: CodeProps & { initial?: string; next: string }) {
  const { initial = URL_VALUE, next, ...rest } = props
  const [value, setValue] = React.useState(initial)
  return (
    <div>
      <button type="button" data-testid="change" onClick={() => setValue(next)}>
        Change
      </button>
      <Code {...rest} rootProps={{ ...rest.rootProps, value }} />
    </div>
  )
}

/** A caption with id `caption` before the code, for `aria-labelledby`. */
export function Named(props: CodeProps) {
  return (
    <div>
      <p id="caption">Scan to open the event page</p>
      <Code {...props} />
    </div>
  )
}

/** Two Roots: testids without a suffix, then with `-2`. */
export function Two(props: {
  first?: string
  second?: string
  triggerProps?: Record<string, any>
}) {
  return (
    <div>
      <Code
        trigger
        triggerProps={props.triggerProps}
        rootProps={{ value: props.first ?? URL_VALUE }}
      />
      <Code
        trigger
        suffix="-2"
        triggerProps={props.triggerProps}
        rootProps={{ value: props.second ?? 'second' }}
      />
    </div>
  )
}

export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const frame = (suffix = '') =>
  screen.getByTestId(`frame${suffix}`) as unknown as SVGSVGElement
export const pattern = (suffix = '') =>
  screen.getByTestId(`pattern${suffix}`) as unknown as SVGPathElement
export const overlay = (suffix = '') => screen.getByTestId(`overlay${suffix}`)
export const trigger = (suffix = '') => screen.getByTestId(`trigger${suffix}`) as HTMLButtonElement
export const pathData = (suffix = '') => pattern(suffix).getAttribute('d')

export const PARTS = ['root', 'frame', 'pattern', 'overlay', 'trigger'] as const
export const part = (name: (typeof PARTS)[number]) => screen.getByTestId(name)

export const ariaAttributes = (element: Element) =>
  element
    .getAttributeNames()
    .filter((name) => name.startsWith('aria-') || name === 'role')
    .toSorted()
/** The state data attributes: not the test's id, nor `data-slot`, which names the part (decision 90). */
export const dataAttributes = (element: Element) =>
  element
    .getAttributeNames()
    .filter((name) => name.startsWith('data-') && name !== 'data-testid' && name !== 'data-slot')
    .toSorted()

/**
 * The Pattern's `d` for module rows of `0`/`1` (row 14): one `M{x} {y}h{w}v1H{x}z` per horizontal
 * run of dark modules, row-major, offset by the quiet zone.
 */
export function runsPath(rows: readonly string[], quietZone: number) {
  let d = ''
  for (const run of runs(rows)) {
    const x = run.x + quietZone
    const y = run.y + quietZone
    d += `M${x} ${y}h${run.width}v1H${x}z`
  }
  return d
}

/** The horizontal runs of dark modules, row-major. */
export function runs(rows: readonly string[]) {
  const result: Array<{ x: number; y: number; width: number }> = []
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] === '1') {
        let end = x
        while (row[end] === '1') {
          end += 1
        }
        result.push({ x, y, width: end - x })
        x = end
      } else {
        x += 1
      }
    }
  })
  return result
}

/** The rows of a matrix's `modules`, as strings of `0`/`1`. */
export function matrixRows(matrix: { size: number; modules: readonly boolean[] }) {
  const rows: string[] = []
  for (let y = 0; y < matrix.size; y += 1) {
    rows.push(
      matrix.modules
        .slice(y * matrix.size, (y + 1) * matrix.size)
        .map((dark) => (dark ? '1' : '0'))
        .join(''),
    )
  }
  return rows
}

/** A colour as `rgb(r, g, b)` or `rgba(r, g, b, a)`, from that form or `#rgb` / `#rrggbb`. */
export function normalizeColor(color: string | null) {
  const value = (color ?? '').trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value)
  if (hex) {
    const digits =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map((digit) => digit + digit)
            .join('')
        : hex[1]
    const channel = (index: number) => parseInt(digits.slice(index, index + 2), 16)
    return `rgb(${channel(0)}, ${channel(2)}, ${channel(4)})`
  }
  return value.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ')
}

export function decodeDataURL(url: string) {
  const comma = url.indexOf(',')
  const header = url.slice(0, comma)
  const body = url.slice(comma + 1)
  return header.endsWith(';base64') ? atob(body) : decodeURIComponent(body)
}

export function parseSVG(text: string) {
  return new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
}

export interface CapturedDownload {
  download: string
  href: string
  connected: boolean
  ownerDocument: Document
  anchor: HTMLAnchorElement
}

/**
 * Records every `click()` on an `a` element until the test ends, without following it (a browser
 * would start a download).
 */
export function captureDownloads() {
  const downloads: CapturedDownload[] = []
  const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function record(
    this: HTMLAnchorElement,
  ) {
    downloads.push({
      download: this.download,
      href: this.href,
      connected: this.isConnected,
      ownerDocument: this.ownerDocument,
      anchor: this,
    })
  })
  onTestFinished(() => spy.mockRestore())
  return downloads
}

export const STUB_PNG_URL = 'data:image/png;base64,c3R1Yg=='

export interface FakeCanvas {
  canvas: HTMLCanvasElement
  /** Every `fillRect` with the `fillStyle` it was drawn with, in order. */
  rects: Array<{ x: number; y: number; width: number; height: number; fillStyle: string }>
  /** The `type` of each `toDataURL` call. */
  types: Array<string | undefined>
}

/**
 * Replaces the 2D context and `toDataURL` of every canvas until the test ends: the context records
 * `fillRect` with its `fillStyle`, and `toDataURL` returns `STUB_PNG_URL`. jsdom has no canvas,
 * and a browser's pixels do not say which rectangles were drawn.
 */
export function stubCanvas() {
  const canvases: FakeCanvas[] = []
  const find = (canvas: HTMLCanvasElement) => {
    let entry = canvases.find((candidate) => candidate.canvas === canvas)
    if (!entry) {
      entry = { canvas, rects: [], types: [] }
      canvases.push(entry)
    }
    return entry
  }
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(function context(this: HTMLCanvasElement) {
      const entry = find(this)
      const fake: Record<string, any> = {
        canvas: this,
        fillStyle: '#000000',
        fillRect(x: number, y: number, width: number, height: number) {
          entry.rects.push({ x, y, width, height, fillStyle: String(fake.fillStyle) })
        },
        clearRect() {},
        save() {},
        restore() {},
        scale() {},
        setTransform() {},
        beginPath() {},
        rect() {},
        fill() {},
        imageSmoothingEnabled: false,
      }
      return fake as any
    })
  const toDataURL = vi
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockImplementation(function dataURL(this: HTMLCanvasElement, type?: string) {
      find(this).types.push(type)
      return STUB_PNG_URL
    })
  onTestFinished(() => {
    getContext.mockRestore()
    toDataURL.mockRestore()
  })
  return canvases
}

/**
 * Presses `target` with a script click and returns how many downloads had been clicked when the
 * click reached the document, after the component's own handler.
 */
export async function pressAndCount(target: HTMLElement, downloads: readonly unknown[]) {
  const seen = { count: -1 }
  const listener = () => {
    seen.count = downloads.length
  }
  document.addEventListener('click', listener)
  try {
    await act(async () => {
      await fireEvent.click(target)
    })
  } finally {
    document.removeEventListener('click', listener)
  }
  return seen.count
}

/** Decodes a raster data URL in the browser and reads its size and one pixel. */
export async function readImage(url: string, x: number, y: number) {
  const image = new Image()
  await new Promise((resolve, reject) => {
    image.addEventListener('load', resolve)
    image.addEventListener('error', reject)
    image.src = url
  })
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const pixel = Array.from(context.getImageData(x, y, 1, 1).data)
  return { width: image.naturalWidth, height: image.naturalHeight, pixel }
}

export const stateClass = (state: any) =>
  `version-${state.version} level-${state.errorCorrection} count-${state.moduleCount} overflow-${state.overflow}`

/** The message of row 18 for a value of `bytes` bytes at `level`. */
export const overflowMessage = (bytes: number, level: QrCodeErrorCorrection, capacity: number) =>
  `Base UI: QR Code cannot encode a value of ${bytes} bytes at error correction level ${level}. ` +
  `A version 40 symbol holds at most ${capacity} bytes at that level, so nothing is drawn and the ` +
  'code cannot be scanned. Shorten the value or lower `errorCorrection`.'

/** The message of row 28 for `level`. */
export const overlayMessage = (level: QrCodeErrorCorrection) =>
  `Base UI: A QR Code overlay covers modules of a symbol encoded at error correction level ${level}. ` +
  'Covered modules must be recovered by error correction, and below level Q a centred logo often ' +
  "makes the code unreadable. Set `errorCorrection` to `'Q'` or `'H'`, or remove the Overlay."
