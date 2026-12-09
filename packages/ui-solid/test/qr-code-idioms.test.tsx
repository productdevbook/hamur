import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { QrCode } from '../src/qr-code'

const SVG = 'http://www.w3.org/2000/svg'

describe('QrCode idioms', () => {
  it('creates the Frame and the Pattern in the SVG namespace', async () => {
    const { container } = render(() => (
      <QrCode.Root value="https://base-ui.com">
        <QrCode.Frame data-testid="frame">
          <QrCode.Pattern data-testid="pattern" />
        </QrCode.Frame>
      </QrCode.Root>
    ))
    flush()
    const frame = container.querySelector('[data-testid="frame"]')!
    const pattern = container.querySelector('[data-testid="pattern"]')!
    expect(frame.namespaceURI).toBe(SVG)
    expect(pattern.namespaceURI).toBe(SVG)
    expect(pattern.parentElement).toBe(frame)
    expect(pattern.getAttribute('d')).toMatch(/^M4 4h7v1H4z/)
  })
})
