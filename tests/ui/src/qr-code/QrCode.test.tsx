import { describe, expect, it, vi } from 'vitest'
import { encodeQrCode, qrCodeToBlob, qrCodeToDataURL, qrCodeToSVG } from '@base-ui/react/qr-code'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  Basic,
  Controlled,
  DEFAULT_FRAME_LABEL,
  DOWNLOAD_LABEL,
  Download,
  DownloadText,
  Empty,
  Levels,
  MinVersion,
  Named,
  OVERFLOW_VALUE,
  Overflow,
  PARTS,
  QuietZone,
  STUB_PNG_URL,
  Two,
  URL_VALUE,
  WithOverlay,
  ariaAttributes,
  captureDownloads,
  dataAttributes,
  decodeDataURL,
  frame,
  matrixRows,
  normalizeColor,
  overflowMessage,
  overlay,
  overlayMessage,
  parseSVG,
  part,
  pathData,
  pattern,
  pressAndCount,
  readImage,
  root,
  runs,
  runsPath,
  stateClass,
  stubCanvas,
  trigger,
} from './fixtures'
import type { QrCodeErrorCorrection } from './fixtures'
import { CAPACITY, GOLDENS, MASK_GOLDENS, MIN_VERSION_GOLDENS, V7 } from './golden'
import type { QrCodeGolden } from './golden'

/**
 * The behavior tests of QR Code. Upstream has no QR code component, so this file is the spec
 * (decision 58, `docs/design/log/qr-code.md`: the rows, the API and the neutral suite plan, on top
 * of `qr-code-research.md`): it is written once in the neutral form and runs on every adapter and
 * on the React mirror.
 *
 * The expected symbols are `golden.ts`, generated outside the repo by encoders other than the
 * vendored one. Downloads are recorded by a spy on `HTMLAnchorElement.prototype.click`, so no test
 * follows a link; `stubCanvas` replaces the 2D context where a test asserts what was drawn.
 */

const ALL_GOLDENS = [...GOLDENS, ...MASK_GOLDENS, ...MIN_VERSION_GOLDENS]
const golden = (name: string): QrCodeGolden => {
  const found = ALL_GOLDENS.find((candidate) => candidate.name === name)
  if (!found) {
    throw new Error(`No golden named "${name}".`)
  }
  return found
}
const URL_M = golden('ascii at M')
const RUNS_FORMAT = /^(M\d+ \d+h\d+v1H\d+z)*$/
const PATH_PREFIX = 'M4 4h7v1H4zM12 4h3v1H12zM18 4h1v1H18z'
const LEVELS: QrCodeErrorCorrection[] = ['L', 'M', 'Q', 'H']

const utf8Length = (value: string) => new TextEncoder().encode(value).length

describe('<QrCode />', () => {
  const { render, renderToString } = createRenderer()

  describe('encoding', () => {
    it.each(GOLDENS)('$name gives its version, level, mask and modules', (expected) => {
      const matrix = encodeQrCode(expected.value, expected.options)

      expect(matrix).not.toBe(null)
      expect(matrix!.version).toBe(expected.version)
      expect(matrix!.errorCorrection).toBe(expected.errorCorrection)
      expect(matrix!.mask).toBe(expected.mask)
      expect(matrix!.size).toBe(4 * expected.version + 17)
      expect(matrix!.modules).toHaveLength(matrix!.size * matrix!.size)
      expect(matrixRows(matrix!)).toEqual(expected.rows)
    })

    it.each(MASK_GOLDENS)('$name: a fixed mask gives that mask', (expected) => {
      const matrix = encodeQrCode(expected.value, expected.options)!

      expect(matrix.mask).toBe(expected.options.mask)
      expect(matrixRows(matrix)).toEqual(expected.rows)
    })

    it.each(MIN_VERSION_GOLDENS)('$name gives that version for a short value', (expected) => {
      const matrix = encodeQrCode(expected.value, expected.options)!

      expect(matrix.version).toBe(expected.options.minVersion)
      expect(matrix.errorCorrection).toBe(expected.errorCorrection)
      expect(matrixRows(matrix)).toEqual(expected.rows)
    })

    it('omits the mask option to choose by penalty, the same as no options', () => {
      expect(encodeQrCode(URL_VALUE)).toEqual(encodeQrCode(URL_VALUE, {}))
      expect(encodeQrCode(URL_VALUE)!.mask).toBe(URL_M.mask)
    })

    it('defaults to level M with the boost on and minVersion 1', () => {
      expect(encodeQrCode(URL_VALUE)).toEqual(
        encodeQrCode(URL_VALUE, {
          errorCorrection: 'M',
          boostErrorCorrection: true,
          minVersion: 1,
        }),
      )
      expect(encodeQrCode(V7)!.errorCorrection).toBe('M')
    })

    it('raises L to M at version 2 for a 24-byte value, and keeps L without the boost', () => {
      const boosted = encodeQrCode(URL_VALUE, { errorCorrection: 'L' })!
      const kept = encodeQrCode(URL_VALUE, { errorCorrection: 'L', boostErrorCorrection: false })!

      expect(boosted.version).toBe(2)
      expect(boosted.errorCorrection).toBe('M')
      expect(kept.version).toBe(2)
      expect(kept.errorCorrection).toBe('L')
    })

    it('clamps minVersion 0 to 1 and 41 to 40', () => {
      expect(encodeQrCode(URL_VALUE, { minVersion: 0 })).toEqual(encodeQrCode(URL_VALUE))
      const clamped = encodeQrCode(URL_VALUE, { minVersion: 41 })!

      expect(clamped.version).toBe(40)
      expect(matrixRows(clamped)).toEqual(golden('ascii, minVersion 40').rows)
    })

    it('rounds minVersion', () => {
      expect(encodeQrCode(URL_VALUE, { minVersion: 4.6 })!.version).toBe(5)
      expect(encodeQrCode(URL_VALUE, { minVersion: 5.4 })!.version).toBe(5)
    })

    it('encodes a lone surrogate as U+FFFD without throwing', () => {
      const surrogate = encodeQrCode('a\uD800')!

      expect(surrogate).toEqual(encodeQrCode('a�'))
      expect(matrixRows(surrogate)).toEqual(golden('lone surrogate at M').rows)
    })

    it('encodes the empty string as a symbol of minVersion', () => {
      expect(encodeQrCode('')!.version).toBe(1)
      expect(encodeQrCode('', { minVersion: 3 })!.version).toBe(3)
    })

    it.each(LEVELS)('returns null past the version 40 capacity at %s', (level) => {
      const full = encodeQrCode('x'.repeat(CAPACITY[level]), { errorCorrection: level })

      expect(full!.version).toBe(40)
      expect(full!.errorCorrection).toBe(level)
      expect(encodeQrCode('x'.repeat(CAPACITY[level] + 1), { errorCorrection: level })).toBe(null)
    })

    it('gives the same matrix for the same arguments and reads no clock or randomness', () => {
      const random = vi.spyOn(Math, 'random')
      const now = vi.spyOn(Date, 'now')
      const performanceNow = vi.spyOn(performance, 'now')
      try {
        const first = encodeQrCode(URL_VALUE, { errorCorrection: 'Q' })
        const second = encodeQrCode(URL_VALUE, { errorCorrection: 'Q' })

        expect(second).toEqual(first)
        expect(random).not.toHaveBeenCalled()
        expect(now).not.toHaveBeenCalled()
        expect(performanceNow).not.toHaveBeenCalled()
      } finally {
        random.mockRestore()
        now.mockRestore()
        performanceNow.mockRestore()
      }
    })
  })

  describe('markup', () => {
    it('renders the Root as a div with no role and no ARIA', async () => {
      await render(<Download overlay rootProps={{ errorCorrection: 'Q' }} />)

      expect(root().tagName).toBe('DIV')
      expect(ariaAttributes(root())).toEqual([])
    })

    it('renders the Frame as an svg img named "QR code: <value>"', async () => {
      await render(<Basic />)

      expect(frame().tagName.toLowerCase()).toBe('svg')
      expect(frame().namespaceURI).toBe('http://www.w3.org/2000/svg')
      expect(frame()).toHaveAttribute('role', 'img')
      expect(frame()).toHaveAttribute('aria-label', DEFAULT_FRAME_LABEL)
      expect(screen.getByRole('img', { name: DEFAULT_FRAME_LABEL })).toBe(frame())
    })

    it('writes xmlns on the Frame', async () => {
      const { container } = await renderToString(<Basic />)

      expect(container.querySelector('[data-testid="frame"]')).toHaveAttribute(
        'xmlns',
        'http://www.w3.org/2000/svg',
      )
    })

    it('gives the Frame a viewBox of the symbol plus the quiet zone, in modules', async () => {
      await render(<Basic />)

      expect(frame().getAttribute('viewBox')).toBe('0 0 33 33')
    })

    it('writes no width, height, tabindex or title on the Frame', async () => {
      await render(<Basic />)

      expect(frame()).not.toHaveAttribute('width')
      expect(frame()).not.toHaveAttribute('height')
      expect(frame()).not.toHaveAttribute('tabindex')
      expect(frame().querySelector('title')).toBe(null)
    })

    it('renders the Pattern as a path inside the Frame, filled with currentColor, crisp, unnamed', async () => {
      await render(<Basic />)

      expect(pattern().tagName.toLowerCase()).toBe('path')
      expect(pattern().parentElement).toBe(frame())
      expect(pattern()).toHaveAttribute('fill', 'currentColor')
      expect(pattern()).toHaveAttribute('shape-rendering', 'crispEdges')
      expect(ariaAttributes(pattern())).toEqual([])
    })

    it('renders the Overlay as an aria-hidden div with no inline style, holding its children', async () => {
      await render(<WithOverlay rootProps={{ errorCorrection: 'Q' }} />)

      expect(overlay().tagName).toBe('DIV')
      expect(overlay()).toHaveAttribute('aria-hidden', 'true')
      expect(overlay()).not.toHaveAttribute('style')
      expect(overlay().contains(screen.getByTestId('logo'))).toBe(true)
      expect(overlay().previousElementSibling).toBe(frame())
    })

    it('sets --qr-code-module-count and --qr-code-quiet-zone on the Root', async () => {
      await render(<Basic />)

      expect(root().style.getPropertyValue('--qr-code-module-count').trim()).toBe('33')
      expect(root().style.getPropertyValue('--qr-code-quiet-zone').trim()).toBe('4')
    })

    it('keeps the Root’s own style next to the variables', async () => {
      await render(<Basic rootProps={{ style: { position: 'relative' } }} />)

      expect(root().style.position).toBe('relative')
      expect(root().style.getPropertyValue('--qr-code-module-count').trim()).toBe('33')
    })

    it('renders the DownloadTrigger as a type="button" button', async () => {
      await render(<Download />)

      expect(trigger().tagName).toBe('BUTTON')
      expect(trigger()).toHaveAttribute('type', 'button')
      expect(trigger()).not.toHaveAttribute('disabled')
    })
  })

  describe('path', () => {
    it('draws the golden rows as runs offset by the quiet zone', async () => {
      await render(<Basic />)

      expect(pathData()).toBe(runsPath(URL_M.rows, 4))
    })

    it('starts with the runs the decision computed for the value', async () => {
      await render(<Basic />)

      expect(pathData()!.startsWith(PATH_PREFIX)).toBe(true)
    })

    it('writes integers only', async () => {
      await render(<Levels errorCorrection="H" />)

      expect(pathData()).toMatch(RUNS_FORMAT)
      expect(pathData()).not.toBe('')
    })

    it.each([
      { name: '0', quietZone: 0, offset: 0 },
      { name: '2', quietZone: 2, offset: 2 },
      { name: '2.7', quietZone: 2.7, offset: 2 },
      { name: '-1', quietZone: -1, offset: 0 },
      { name: 'NaN', quietZone: Number.NaN, offset: 0 },
    ])('quietZone $name offsets the runs by $offset', async ({ quietZone, offset }) => {
      await render(<QuietZone quietZone={quietZone} />)
      const count = URL_M.rows.length + 2 * offset

      expect(pathData()).toBe(runsPath(URL_M.rows, offset))
      expect(frame().getAttribute('viewBox')).toBe(`0 0 ${count} ${count}`)
      expect(root().style.getPropertyValue('--qr-code-module-count').trim()).toBe(String(count))
      expect(root().style.getPropertyValue('--qr-code-quiet-zone').trim()).toBe(String(offset))
    })

    it('starts at M0 0 with quietZone 0', async () => {
      await render(<QuietZone quietZone={0} />)

      expect(pathData()!.startsWith('M0 0h7v1H0z')).toBe(true)
    })

    it.each(LEVELS)('draws the golden symbol for errorCorrection %s', async (level) => {
      const expected = golden(`ascii at ${level}`)
      await render(<Levels errorCorrection={level} />)
      const count = expected.rows.length + 8

      expect(pathData()).toBe(runsPath(expected.rows, 4))
      expect(frame().getAttribute('viewBox')).toBe(`0 0 ${count} ${count}`)
    })

    it('draws the unboosted symbol with boostErrorCorrection false', async () => {
      await render(<Levels errorCorrection="Q" boostErrorCorrection={false} />)

      expect(pathData()).toBe(runsPath(golden('ascii at Q, no boost').rows, 4))
    })

    it.each([
      { name: '5', minVersion: 5, count: 45 },
      { name: '0', minVersion: 0, count: 33 },
      { name: '41', minVersion: 41, count: 185 },
    ])('minVersion $name gives a viewBox of $count', async ({ minVersion, count }) => {
      await render(<MinVersion minVersion={minVersion} />)

      expect(frame().getAttribute('viewBox')).toBe(`0 0 ${count} ${count}`)
    })

    it('draws the golden symbol for minVersion 5', async () => {
      await render(<MinVersion minVersion={5} />)

      expect(pathData()).toBe(runsPath(golden('ascii, minVersion 5').rows, 4))
    })

    it('encodes the empty value as given, with no warning', async () => {
      await expect(async () => {
        await expect(async () => {
          await render(<Empty />)
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(pathData()).toBe(runsPath(golden('empty at M').rows, 4))
      expect(frame().getAttribute('viewBox')).toBe('0 0 29 29')
      expect(frame()).toHaveAttribute('role', 'img')
      expect(frame()).toHaveAttribute('aria-label', 'QR code: ')
      expect(root()).not.toHaveAttribute('data-overflow')
    })

    it('encodes a lone surrogate in the value as U+FFFD', async () => {
      await render(<Basic rootProps={{ value: 'a\uD800' }} />)

      expect(pathData()).toBe(runsPath(golden('lone surrogate at M').rows, 4))
    })
  })

  describe('accessible name', () => {
    it('replaces the label with an aria-label prop on the Frame', async () => {
      await render(<Basic frameProps={{ 'aria-label': 'QR code for the event page' }} />)

      expect(frame()).toHaveAttribute('aria-label', 'QR code for the event page')
      expect(screen.getByRole('img', { name: 'QR code for the event page' })).toBe(frame())
    })

    it('names the Frame by aria-labelledby, with no aria-label', async () => {
      await render(<Named frameProps={{ 'aria-labelledby': 'caption' }} />)

      expect(frame()).toHaveAttribute('aria-labelledby', 'caption')
      expect(frame()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('img', { name: 'Scan to open the event page' })).toBe(frame())
    })

    it('lets aria-labelledby win over an aria-label prop', async () => {
      await render(
        <Named frameProps={{ 'aria-labelledby': 'caption', 'aria-label': 'Event page' }} />,
      )

      expect(frame()).toHaveAttribute('aria-labelledby', 'caption')
      expect(frame()).not.toHaveAttribute('aria-label')
    })

    it('uses labels.frame with {value} replaced', async () => {
      await render(<Basic rootProps={{ labels: { frame: 'Scan for {value}' } }} />)

      expect(frame()).toHaveAttribute('aria-label', `Scan for ${URL_VALUE}`)
    })

    it('uses labels.frame without a placeholder as it is', async () => {
      await render(<Basic rootProps={{ labels: { frame: 'Ticket code' } }} />)

      expect(frame()).toHaveAttribute('aria-label', 'Ticket code')
    })

    it('inserts a value holding $ patterns as it is', async () => {
      await render(<Basic rootProps={{ value: 'A$&B$1' }} />)

      expect(frame()).toHaveAttribute('aria-label', 'QR code: A$&B$1')
    })

    it('ignores an undefined labels.frame', async () => {
      await render(<Basic rootProps={{ labels: { frame: undefined } }} />)

      expect(frame()).toHaveAttribute('aria-label', DEFAULT_FRAME_LABEL)
    })

    it('follows the value', async () => {
      const { user } = await render(<Controlled next="https://example.com/r/43" />)
      expect(frame()).toHaveAttribute('aria-label', DEFAULT_FRAME_LABEL)

      await user.click(screen.getByTestId('change'))

      expect(frame()).toHaveAttribute('aria-label', 'QR code: https://example.com/r/43')
    })
  })

  describe('overflow', () => {
    it('renders without throwing, with an empty path', async () => {
      await expect(async () => {
        await render(<Overflow />)
      }).toErrorDev(overflowMessage(1274, 'H', CAPACITY.H))

      expect(pattern()).toHaveAttribute('d', '')
    })

    it('keeps the viewBox of minVersion’s size plus the quiet zone', async () => {
      await expect(async () => {
        await render(<Overflow />)
      }).toErrorDev('Base UI:')
      expect(frame().getAttribute('viewBox')).toBe('0 0 29 29')
    })

    it('keeps the viewBox of minVersion 5 while overflowing', async () => {
      await expect(async () => {
        await render(<Overflow rootProps={{ minVersion: 5, quietZone: 2 }} />)
      }).toErrorDev('Base UI:')
      expect(frame().getAttribute('viewBox')).toBe('0 0 41 41')
      expect(root().style.getPropertyValue('--qr-code-module-count').trim()).toBe('41')
    })

    it('hides the Frame: aria-hidden, no role and no name, also with a name given', async () => {
      await expect(async () => {
        await render(<Overflow frameProps={{ 'aria-label': 'Event page' }} />)
      }).toErrorDev('Base UI:')

      expect(frame()).toHaveAttribute('aria-hidden', 'true')
      expect(frame()).not.toHaveAttribute('role')
      expect(frame()).not.toHaveAttribute('aria-label')
      expect(screen.queryByRole('img')).toBe(null)
    })

    it('drops aria-labelledby from the Frame', async () => {
      await expect(async () => {
        await render(
          <Named
            overlay
            trigger
            rootProps={{ value: OVERFLOW_VALUE, errorCorrection: 'H' }}
            frameProps={{ 'aria-labelledby': 'caption' }}
          />,
        )
      }).toErrorDev('Base UI:')

      expect(frame()).not.toHaveAttribute('aria-labelledby')
      expect(frame()).toHaveAttribute('aria-hidden', 'true')
    })

    it('sets data-overflow on every part', async () => {
      await expect(async () => {
        await render(<Overflow />)
      }).toErrorDev('Base UI:')

      for (const name of PARTS) {
        expect(part(name)).toHaveAttribute('data-overflow')
      }
    })

    it('disables the DownloadTrigger, which downloads nothing', async () => {
      const downloads = captureDownloads()
      stubCanvas()
      let user: any
      await expect(async () => {
        user = (await render(<Overflow />)).user
      }).toErrorDev('Base UI:')

      expect(trigger()).toHaveAttribute('disabled')
      await user.click(trigger())
      expect(downloads).toHaveLength(0)
    })

    it.each(LEVELS)('names the bytes and the capacity at %s', async (level) => {
      const value = 'x'.repeat(CAPACITY[level] + 1)

      await expect(async () => {
        await render(<Basic rootProps={{ value, errorCorrection: level }} />)
      }).toErrorDev(overflowMessage(CAPACITY[level] + 1, level, CAPACITY[level]))
    })

    it('counts UTF-8 bytes, not characters', async () => {
      const value = '東'.repeat(425)
      expect(utf8Length(value)).toBe(1275)

      await expect(async () => {
        await render(<Basic rootProps={{ value, errorCorrection: 'H' }} />)
      }).toErrorDev(overflowMessage(1275, 'H', CAPACITY.H))
    })

    it('logs once, not again on a rerender', async () => {
      let setProps: any
      await expect(async () => {
        setProps = (await render(<Overflow />)).setProps
      }).toErrorDev('Base UI:')

      await expect(async () => {
        await setProps({ triggerProps: { className: 'again' } })
      }).not.toErrorDev()
      expect(trigger()).toHaveClass('again')
    })

    it('logs again for a value of another length', async () => {
      let user: any
      await expect(async () => {
        user = (
          await render(
            <Controlled
              initial={OVERFLOW_VALUE}
              next={`${OVERFLOW_VALUE}x`}
              rootProps={{ errorCorrection: 'H' }}
            />,
          )
        ).user
      }).toErrorDev(overflowMessage(1274, 'H', CAPACITY.H))

      await expect(async () => {
        await user.click(screen.getByTestId('change'))
      }).toErrorDev(overflowMessage(1275, 'H', CAPACITY.H))
    })

    it('clears it all for a value that fits', async () => {
      let user: any
      await expect(async () => {
        user = (
          await render(
            <Controlled
              overlay
              trigger
              initial={OVERFLOW_VALUE}
              next={URL_VALUE}
              rootProps={{ errorCorrection: 'H' }}
            />,
          )
        ).user
      }).toErrorDev('Base UI:')
      expect(pattern()).toHaveAttribute('d', '')

      await user.click(screen.getByTestId('change'))

      expect(pathData()).toBe(runsPath(golden('ascii at H').rows, 4))
      expect(frame()).toHaveAttribute('role', 'img')
      expect(frame()).toHaveAttribute('aria-label', DEFAULT_FRAME_LABEL)
      expect(frame()).not.toHaveAttribute('aria-hidden')
      expect(trigger()).not.toHaveAttribute('disabled')
      for (const name of PARTS) {
        expect(part(name)).not.toHaveAttribute('data-overflow')
      }
    })

    it('reports a null version, the requested level and the module count in the state', async () => {
      await expect(async () => {
        await render(
          <Overflow
            overlay={false}
            rootProps={{ errorCorrection: 'M', value: 'x'.repeat(CAPACITY.M + 1) }}
            frameProps={{ className: stateClass }}
          />,
        )
      }).toErrorDev('Base UI:')

      expect(frame()).toHaveClass('version-null level-M count-29 overflow-true')
    })
  })

  describe('value changes', () => {
    it('re-encodes a new value', async () => {
      const next = 'https://example.com/r/43'
      const { user } = await render(<Controlled next={next} />)
      expect(pathData()).toBe(runsPath(URL_M.rows, 4))

      await user.click(screen.getByTestId('change'))

      expect(pathData()).toBe(runsPath(matrixRows(encodeQrCode(next)!), 4))
      expect(pathData()).not.toBe(runsPath(URL_M.rows, 4))
    })

    it('re-encodes for a new errorCorrection', async () => {
      const { setProps } = await render(<Levels errorCorrection="L" />)
      expect(pathData()).toBe(runsPath(golden('ascii at L').rows, 4))

      await setProps({ errorCorrection: 'H' })

      expect(pathData()).toBe(runsPath(golden('ascii at H').rows, 4))
    })

    it('redraws the runs for a new quietZone', async () => {
      const { setProps } = await render(<QuietZone quietZone={4} />)

      await setProps({ quietZone: 1 })

      expect(pathData()).toBe(runsPath(URL_M.rows, 1))
      expect(frame().getAttribute('viewBox')).toBe('0 0 27 27')
    })
  })

  describe('download', () => {
    it('names an icon-only DownloadTrigger "Download QR code"', async () => {
      await render(<Download />)

      expect(trigger()).toHaveAttribute('aria-label', DOWNLOAD_LABEL)
      expect(screen.getByRole('button', { name: DOWNLOAD_LABEL })).toBe(trigger())
    })

    it('names a DownloadTrigger with text by its text, with no aria-label', async () => {
      await render(<DownloadText />)

      expect(trigger()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('button', { name: 'Save' })).toBe(trigger())
    })

    it('uses labels.download', async () => {
      await render(<Download rootProps={{ labels: { download: 'Save the code' } }} />)

      expect(trigger()).toHaveAttribute('aria-label', 'Save the code')
    })

    it('ignores an undefined labels.download', async () => {
      await render(<Download rootProps={{ labels: { download: undefined } }} />)

      expect(trigger()).toHaveAttribute('aria-label', DOWNLOAD_LABEL)
    })

    it('replaces the label with an aria-label prop', async () => {
      await render(<Download triggerProps={{ 'aria-label': 'Save ticket' }} />)

      expect(trigger()).toHaveAttribute('aria-label', 'Save ticket')
    })

    it('lets aria-labelledby win and removes aria-label', async () => {
      await render(
        <Named trigger triggerProps={{ 'aria-labelledby': 'caption', 'aria-label': 'Save' }} />,
      )

      expect(trigger()).toHaveAttribute('aria-labelledby', 'caption')
      expect(trigger()).not.toHaveAttribute('aria-label')
    })

    it('keeps its name for type="image/svg+xml" and while overflowing', async () => {
      await expect(async () => {
        await render(<Overflow triggerProps={{ type: 'image/svg+xml' }} />)
      }).toErrorDev('Base UI:')

      expect(trigger()).toHaveAttribute('aria-label', DOWNLOAD_LABEL)
    })

    it('clicks a temporary a with download "qr-code.png" and a PNG data URL, then removes it', async () => {
      const downloads = captureDownloads()
      stubCanvas()
      const { user } = await render(<Download />)

      await user.click(trigger())

      expect(downloads).toHaveLength(1)
      expect(downloads[0].download).toBe('qr-code.png')
      expect(downloads[0].href.startsWith('data:image/png')).toBe(true)
      expect(downloads[0].connected).toBe(true)
      expect(downloads[0].ownerDocument).toBe(document)
      expect(downloads[0].anchor.isConnected).toBe(false)
      expect(document.querySelector('a[download]')).toBe(null)
    })

    it('downloads in the click itself', async () => {
      const downloads = captureDownloads()
      stubCanvas()
      await render(<Download />)

      expect(await pressAndCount(trigger(), downloads)).toBe(1)
    })

    it('draws the PNG from the matrix at scale 10: the light colour over the canvas, one rect per run', async () => {
      const downloads = captureDownloads()
      const canvases = stubCanvas()
      const { user } = await render(
        <Download
          patternProps={{ style: { fill: 'rgb(17, 34, 51)' } }}
          frameProps={{ style: { backgroundColor: 'rgb(250, 240, 230)' } }}
        />,
      )

      await user.click(trigger())

      expect(downloads[0].href).toBe(STUB_PNG_URL)
      const drawn = canvases.find((entry) => entry.types.length > 0)!
      expect(drawn.types).toEqual(['image/png'])
      expect(drawn.canvas.width).toBe(330)
      expect(drawn.canvas.height).toBe(330)
      const [background, ...modules] = drawn.rects
      expect(background).toEqual({
        x: 0,
        y: 0,
        width: 330,
        height: 330,
        fillStyle: expect.any(String),
      })
      expect(normalizeColor(background.fillStyle)).toBe('rgb(250, 240, 230)')
      expect(modules.map(({ x, y, width, height }) => ({ x, y, width, height }))).toEqual(
        runs(URL_M.rows).map((run) => ({
          x: (run.x + 4) * 10,
          y: (run.y + 4) * 10,
          width: run.width * 10,
          height: 10,
        })),
      )
      expect(new Set(modules.map((rect) => normalizeColor(rect.fillStyle)))).toEqual(
        new Set(['rgb(17, 34, 51)']),
      )
    })

    it('draws at scale 4 a canvas of N × 4', async () => {
      captureDownloads()
      const canvases = stubCanvas()
      const { user } = await render(<Download triggerProps={{ scale: 4 }} />)

      await user.click(trigger())

      const drawn = canvases.find((entry) => entry.types.length > 0)!
      expect(drawn.canvas.width).toBe(132)
      expect(drawn.canvas.height).toBe(132)
    })

    it('downloads "qr-code.svg" as an SVG with the Pattern’s fill and the Frame’s background', async () => {
      const downloads = captureDownloads()
      const { user } = await render(
        <Download
          triggerProps={{ type: 'image/svg+xml' }}
          patternProps={{ style: { fill: 'rgb(17, 34, 51)' } }}
          frameProps={{ style: { backgroundColor: 'rgb(250, 240, 230)' } }}
        />,
      )

      await user.click(trigger())

      expect(downloads).toHaveLength(1)
      expect(downloads[0].download).toBe('qr-code.svg')
      expect(downloads[0].href.startsWith('data:image/svg+xml')).toBe(true)
      const svg = parseSVG(decodeDataURL(downloads[0].href))
      expect(svg.getAttribute('viewBox')).toBe('0 0 33 33')
      const rect = svg.querySelector('rect')!
      expect(normalizeColor(rect.getAttribute('fill'))).toBe('rgb(250, 240, 230)')
      expect(rect.getAttribute('width')).toBe('33')
      expect(rect.getAttribute('height')).toBe('33')
      const path = svg.querySelector('path')!
      expect(normalizeColor(path.getAttribute('fill'))).toBe('rgb(17, 34, 51)')
      expect(path.getAttribute('d')).toBe(runsPath(URL_M.rows, 4))
    })

    it('takes the Root’s background when the Frame has none', async () => {
      const downloads = captureDownloads()
      const { user } = await render(
        <Download
          triggerProps={{ type: 'image/svg+xml' }}
          rootProps={{ style: { backgroundColor: 'rgb(250, 240, 230)' } }}
        />,
      )

      await user.click(trigger())

      const svg = parseSVG(decodeDataURL(downloads[0].href))
      expect(normalizeColor(svg.querySelector('rect')!.getAttribute('fill'))).toBe(
        'rgb(250, 240, 230)',
      )
    })

    it.each([
      { name: 'none', style: undefined },
      { name: 'transparent', style: { backgroundColor: 'transparent' } },
    ])('writes #ffffff for a light colour of $name', async ({ style }) => {
      const downloads = captureDownloads()
      const { user } = await render(
        <Download triggerProps={{ type: 'image/svg+xml' }} frameProps={{ style }} />,
      )

      await user.click(trigger())

      const svg = parseSVG(decodeDataURL(downloads[0].href))
      expect(normalizeColor(svg.querySelector('rect')!.getAttribute('fill'))).toBe(
        'rgb(255, 255, 255)',
      )
    })

    it.each([
      { name: 'ticket', type: undefined, expected: 'ticket.png' },
      { name: 'ticket.png', type: undefined, expected: 'ticket.png' },
      { name: 'ticket', type: 'image/svg+xml', expected: 'ticket.svg' },
      { name: 'ticket.svg', type: 'image/svg+xml', expected: 'ticket.svg' },
    ])('fileName "$name" with $type downloads "$expected"', async ({ name, type, expected }) => {
      const downloads = captureDownloads()
      stubCanvas()
      const { user } = await render(<Download triggerProps={{ fileName: name, type }} />)

      await user.click(trigger())

      expect(downloads[0].download).toBe(expected)
    })

    it('runs the app’s onClick first, then downloads', async () => {
      const downloads = captureDownloads()
      stubCanvas()
      const seen: number[] = []
      const onClick = vi.fn(() => {
        seen.push(downloads.length)
      })
      const { user } = await render(<Download triggerProps={{ onClick }} />)

      await user.click(trigger())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(seen).toEqual([0])
      expect(downloads).toHaveLength(1)
    })

    it('skips the download when onClick calls preventBaseUIHandler', async () => {
      const downloads = captureDownloads()
      stubCanvas()
      const onClick = vi.fn((event: any) => event.preventBaseUIHandler())
      const { user } = await render(<Download triggerProps={{ onClick }} />)

      await user.click(trigger())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(downloads).toHaveLength(0)
    })

    it.each(['{Enter}', ' '])(
      'downloads on %s and keeps focus on the DownloadTrigger',
      async (key) => {
        const downloads = captureDownloads()
        stubCanvas()
        const { user } = await render(<Download />)
        await user.tab()
        expect(trigger()).toHaveFocus()

        await user.keyboard(key)

        expect(downloads).toHaveLength(1)
        expect(trigger()).toHaveFocus()
      },
    )

    it('follows the Button rules with nativeButton false', async () => {
      const downloads = captureDownloads()
      stubCanvas()
      const { user } = await render(
        <Download triggerProps={{ nativeButton: false, render: <span /> }} />,
      )

      expect(trigger().tagName).toBe('SPAN')
      expect(trigger()).toHaveAttribute('role', 'button')
      expect(trigger()).toHaveAttribute('tabindex', '0')
      await user.tab()
      await user.keyboard('{Enter}')
      expect(downloads).toHaveLength(1)
    })

    it.skipIf(isJSDOM)(
      'downloads a PNG of N × 4 pixels at scale 4, white quiet zone, black modules',
      async () => {
        const downloads = captureDownloads()
        const { user } = await render(<Download triggerProps={{ scale: 4 }} />)

        await user.click(trigger())

        const image = await readImage(downloads[0].href, 1, 1)
        expect(image.width).toBe(132)
        expect(image.height).toBe(132)
        expect(image.pixel).toEqual([255, 255, 255, 255])
        expect((await readImage(downloads[0].href, 17, 17)).pixel).toEqual([0, 0, 0, 255])
      },
    )
  })

  describe('exports', () => {
    it('qrCodeToSVG draws the symbol with the quiet zone, black on white by default', () => {
      const svg = parseSVG(qrCodeToSVG(URL_VALUE)!)

      expect(svg.getAttribute('viewBox')).toBe('0 0 33 33')
      expect(normalizeColor(svg.querySelector('rect')!.getAttribute('fill'))).toBe(
        'rgb(255, 255, 255)',
      )
      const path = svg.querySelector('path')!
      expect(normalizeColor(path.getAttribute('fill'))).toBe('rgb(0, 0, 0)')
      expect(path.getAttribute('d')).toBe(runsPath(URL_M.rows, 4))
    })

    it('qrCodeToSVG takes quietZone, color, background and the encoding options', () => {
      const svg = parseSVG(
        qrCodeToSVG(URL_VALUE, {
          quietZone: 1,
          color: '#112233',
          background: '#faf0e6',
          errorCorrection: 'H',
        })!,
      )
      const size = golden('ascii at H').rows.length + 2

      expect(svg.getAttribute('viewBox')).toBe(`0 0 ${size} ${size}`)
      expect(normalizeColor(svg.querySelector('rect')!.getAttribute('fill'))).toBe(
        'rgb(250, 240, 230)',
      )
      const path = svg.querySelector('path')!
      expect(normalizeColor(path.getAttribute('fill'))).toBe('rgb(17, 34, 51)')
      expect(path.getAttribute('d')).toBe(runsPath(golden('ascii at H').rows, 1))
    })

    it('qrCodeToSVG returns null past capacity', () => {
      expect(qrCodeToSVG(OVERFLOW_VALUE, { errorCorrection: 'H' })).toBe(null)
    })

    it('qrCodeToDataURL draws a PNG at scale', () => {
      const canvases = stubCanvas()
      const url = qrCodeToDataURL(URL_VALUE, { scale: 3 })

      expect(url).toBe(STUB_PNG_URL)
      const drawn = canvases.find((entry) => entry.types.length > 0)!
      expect(drawn.types).toEqual(['image/png'])
      expect(drawn.canvas.width).toBe(99)
      expect(drawn.rects).toHaveLength(runs(URL_M.rows).length + 1)
    })

    it('qrCodeToDataURL and qrCodeToBlob return null past capacity', async () => {
      stubCanvas()

      expect(qrCodeToDataURL(OVERFLOW_VALUE, { errorCorrection: 'H', scale: 3 })).toBe(null)
      expect(await qrCodeToBlob(OVERFLOW_VALUE, { errorCorrection: 'H', scale: 3 })).toBe(null)
    })

    it.skipIf(isJSDOM)('qrCodeToDataURL renders a real PNG of N × scale pixels', async () => {
      const image = await readImage(qrCodeToDataURL(URL_VALUE, { scale: 3 })!, 13, 13)

      expect(image.width).toBe(99)
      expect(image.pixel).toEqual([0, 0, 0, 255])
    })

    it.skipIf(isJSDOM)('qrCodeToBlob resolves a PNG Blob', async () => {
      const blob = await qrCodeToBlob(URL_VALUE, { scale: 2 })

      expect(blob).toBeInstanceOf(Blob)
      expect(blob!.type).toBe('image/png')
      const bitmap = await createImageBitmap(blob!)
      expect(bitmap.width).toBe(66)
    })
  })

  describe('warnings', () => {
    it('warns once for an Overlay at level M', async () => {
      let setProps: any
      await expect(async () => {
        setProps = (await render(<WithOverlay />)).setProps
      }).toWarnDev(overlayMessage('M'))

      await expect(async () => {
        await setProps({ overlayProps: { className: 'again' } })
      }).not.toWarnDev()
    })

    it('names the level used: L boosted to M', async () => {
      await expect(async () => {
        await render(<Levels overlay errorCorrection="L" />)
      }).toWarnDev(overlayMessage('M'))
    })

    it('warns for an Overlay at level L', async () => {
      await expect(async () => {
        await render(<Levels overlay errorCorrection="L" boostErrorCorrection={false} />)
      }).toWarnDev(overlayMessage('L'))
    })

    it.each(['Q', 'H'] as const)('does not warn for an Overlay at level %s', async (level) => {
      await expect(async () => {
        await render(<Levels overlay errorCorrection={level} />)
      }).not.toWarnDev()
    })

    it('does not warn at level M without an Overlay', async () => {
      await expect(async () => {
        await render(<Download />)
      }).not.toWarnDev()
    })
  })

  describe('data attributes and state', () => {
    it('writes no state data attribute while the value fits', async () => {
      await render(<Download overlay rootProps={{ errorCorrection: 'Q' }} />)

      for (const name of PARTS) {
        expect(dataAttributes(part(name))).toEqual([])
      }
    })

    it('writes only data-overflow while overflowing, and data-disabled on the DownloadTrigger', async () => {
      await expect(async () => {
        await render(<Overflow />)
      }).toErrorDev('Base UI:')

      for (const name of ['root', 'frame', 'pattern', 'overlay'] as const) {
        expect(dataAttributes(part(name))).toEqual(['data-overflow'])
      }
      expect(dataAttributes(trigger())).toEqual(['data-disabled', 'data-overflow'])
    })

    it('gives every part the version, the level used, the module count and overflow', async () => {
      await expect(async () => {
        await render(
          <Levels
            overlay
            trigger
            errorCorrection="L"
            rootProps={{ className: stateClass }}
            frameProps={{ className: stateClass }}
            patternProps={{ className: stateClass }}
            overlayProps={{ className: stateClass }}
            triggerProps={{ className: stateClass }}
          />,
        )
      }).toWarnDev(overlayMessage('M'))

      for (const name of PARTS) {
        expect(part(name)).toHaveClass('version-2 level-M count-33 overflow-false')
      }
    })

    it('counts the quiet zone in moduleCount', async () => {
      await render(<QuietZone quietZone={0} frameProps={{ className: stateClass }} />)

      expect(frame()).toHaveClass('version-2 level-M count-25 overflow-false')
    })
  })

  describe('keyboard and focus', () => {
    it('reaches only the DownloadTrigger with Tab', async () => {
      const { user } = await render(
        <div>
          <button type="button" data-testid="before">
            Before
          </button>
          <Download overlay rootProps={{ errorCorrection: 'Q' }} />
        </div>,
      )
      screen.getByTestId('before').focus()

      await user.tab()

      expect(trigger()).toHaveFocus()
      for (const element of [frame(), pattern(), overlay()]) {
        expect(element).not.toHaveAttribute('tabindex')
      }
    })
  })

  describe('several Roots', () => {
    it('encodes each Root’s own value', async () => {
      await render(<Two />)

      expect(pathData()).toBe(runsPath(URL_M.rows, 4))
      expect(pathData('-2')).toBe(runsPath(matrixRows(encodeQrCode('second')!), 4))
      expect(frame('-2')).toHaveAttribute('aria-label', 'QR code: second')
    })

    it('gives the same path for the same value', async () => {
      await render(<Two second={URL_VALUE} />)

      expect(pathData('-2')).toBe(pathData())
    })

    it('downloads the pressed Root’s symbol', async () => {
      const downloads = captureDownloads()
      const { user } = await render(<Two triggerProps={{ type: 'image/svg+xml' }} />)

      await user.click(trigger('-2'))

      expect(downloads).toHaveLength(1)
      const svg = parseSVG(decodeDataURL(downloads[0].href))
      expect(svg.querySelector('path')!.getAttribute('d')).toBe(
        runsPath(matrixRows(encodeQrCode('second')!), 4),
      )
    })
  })

  describe('server rendering', () => {
    it('renders the full path, the name and the CSS variables on the server', async () => {
      const { container } = await renderToString(
        <Download overlay rootProps={{ errorCorrection: 'Q' }} />,
      )
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

      expect(server('pattern').getAttribute('d')).toBe(runsPath(golden('ascii at Q').rows, 4))
      expect(server('frame')).toHaveAttribute('role', 'img')
      expect(server('frame')).toHaveAttribute('aria-label', DEFAULT_FRAME_LABEL)
      expect(server('frame').getAttribute('viewBox')).toBe('0 0 37 37')
      expect(server('root').style.getPropertyValue('--qr-code-module-count').trim()).toBe('37')
      expect(server('root').style.getPropertyValue('--qr-code-quiet-zone').trim()).toBe('4')
      expect(server('overlay')).toHaveAttribute('aria-hidden', 'true')
      expect(server('trigger')).toHaveAttribute('aria-label', DOWNLOAD_LABEL)
    })

    it('writes no aria-label on a DownloadTrigger with text', async () => {
      const { container } = await renderToString(<DownloadText />)

      expect(container.querySelector('[data-testid="trigger"]')).not.toHaveAttribute('aria-label')
    })

    it('hydrates without an error or a warning, keeping the Frame and its path', async () => {
      const { container, hydrate } = await renderToString(
        <Download overlay rootProps={{ errorCorrection: 'Q' }} />,
      )
      const serverFrame = container.querySelector('[data-testid="frame"]')
      const serverPath = container.querySelector('[data-testid="pattern"]')!.getAttribute('d')

      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()

      expect(container.querySelector('[data-testid="frame"]')).toBe(serverFrame)
      expect(container.querySelector('[data-testid="pattern"]')!.getAttribute('d')).toBe(serverPath)
    })

    it('renders an overflowing value on the server without throwing', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      let rendered: any
      try {
        rendered = await renderToString(<Overflow />)
      } finally {
        error.mockRestore()
      }
      const server = (testId: string) =>
        rendered.container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(server('pattern')).toHaveAttribute('d', '')
      expect(server('frame')).toHaveAttribute('aria-hidden', 'true')
      expect(server('frame')).not.toHaveAttribute('role')
      expect(server('trigger')).toHaveAttribute('disabled')
      for (const name of PARTS) {
        expect(server(name)).toHaveAttribute('data-overflow')
      }
    })
  })
})
