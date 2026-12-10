import { expect } from 'vitest'

export const link = 'https://example.com/r/42'

export const tooLong = 'a'.repeat(3000)

export const button = { variant: 'outline', size: 'default' } as const

const SVG = 'http://www.w3.org/2000/svg'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

const parts = ['root', 'frame', 'pattern', 'overlay', 'download-trigger'] as const

/**
 * The composed code for `link`: each part's classes (as sets, since Angular writes them one by
 * one), the Frame an `svg` named by the value around the Pattern's `path`, the hidden Overlay, and
 * the DownloadTrigger a button named by its text.
 */
export function expectQrCode(classNames: Record<(typeof parts)[number], string>) {
  for (const part of parts) {
    const element = slot(part === 'root' ? 'qr-code' : `qr-code-${part}`)
    expect(sorted(element.getAttribute('class') ?? '')).toEqual(sorted(classNames[part]))
  }
  const root = slot('qr-code')
  const frame = slot('qr-code-frame')
  const pattern = slot('qr-code-pattern')
  const overlay = slot('qr-code-overlay')
  const trigger = slot('qr-code-download-trigger')
  expect(root.style.getPropertyValue('--qr-code-module-count')).toBe('37')
  expect(frame.namespaceURI).toBe(SVG)
  expect(frame.getAttribute('viewBox')).toBe('0 0 37 37')
  expect(frame.getAttribute('role')).toBe('img')
  expect(frame.getAttribute('aria-label')).toBe(`QR code: ${link}`)
  expect(pattern.namespaceURI).toBe(SVG)
  expect(pattern.parentElement).toBe(frame)
  expect(pattern.getAttribute('d')).toMatch(/^M4 4h7v1H4z/)
  expect(pattern.getAttribute('fill')).toBe('currentColor')
  expect(overlay.getAttribute('aria-hidden')).toBe('true')
  expect(trigger.tagName).toBe('BUTTON')
  expect(trigger.getAttribute('type')).toBe('button')
  expect(trigger.textContent?.trim()).toBe('Download PNG')
  expect(trigger.hasAttribute('aria-label')).toBe(false)
  expect((trigger as HTMLButtonElement).disabled).toBe(false)
  expect(root.hasAttribute('data-overflow')).toBe(false)
}

/** Past capacity: `data-overflow` on every part, an empty hidden Frame and a disabled button. */
export function expectOverflow() {
  for (const part of parts) {
    const element = slot(part === 'root' ? 'qr-code' : `qr-code-${part}`)
    expect(element.hasAttribute('data-overflow')).toBe(true)
  }
  const frame = slot('qr-code-frame')
  expect(frame.getAttribute('aria-hidden')).toBe('true')
  expect(frame.hasAttribute('role')).toBe(false)
  expect(slot('qr-code-pattern').getAttribute('d')).toBe('')
  expect((slot('qr-code-download-trigger') as HTMLButtonElement).disabled).toBe(true)
}
